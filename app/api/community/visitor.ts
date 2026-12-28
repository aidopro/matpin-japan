import {env} from 'cloudflare:workers'
import {eq,lt,sql} from 'drizzle-orm'
import {limits} from '@/db/schema'
import {getDb} from '@/db'
import {getChatGPTUser} from '@/app/chatgpt-auth'

import {Invalid,enc,hex,key,digest,deviceOwner} from '../login/keys'
import {getSocial} from '../login/social'
export {Invalid}

export async function identity(req?:Request){
 const social=await getSocial(req)
 const user=social?null:await getChatGPTUser()
 const uid=social?.uid||user?.userId||await deviceOwner(req)
 const admin=!!user&&!!env.MODERATOR_EMAIL&&env.MODERATOR_EMAIL.trim().toLowerCase()===user.email.trim().toLowerCase()
 let alias=''
 if(uid){
  const value=await digest('nickname:'+uid)
  const mood=['설레는','배고픈','느긋한','신나는','다정한','든든한','행복한','용감한','들뜬','포근한','즐거운','부지런한','호기심 많은','여행하는','춤추는','웃는']
  const food=['초밥','라멘','주먹밥','푸딩','타코야키','모찌','새우튀김','우동','교자','당고','오니기리','돈카츠','붕어빵','멜론빵','말차','꼬치']
  alias=mood[parseInt(value[0],16)]+' '+food[parseInt(value[1],16)]+String(parseInt(value.slice(2,6),16)%1000).padStart(3,'0')
 }
 return {uid,admin,alias,member:!!(social||user),provider:social?.provider||(user?'legacy' as const:null)}
}
export function pinOf(value:unknown){
 if(typeof value!=='string'||!/^\d{4}$/.test(value))throw new Invalid('숫자 4자리 비밀번호를 입력해 주세요.')
 return value
}
async function slow(pin:string,salt:string){
 const base=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits'])
 return crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('matpin:pin:v1:'+salt),iterations:100000,hash:'SHA-256'},base,256)
}
export async function protect(pin:string){
 const salt=crypto.randomUUID()
 const signature=await crypto.subtle.sign('HMAC',await key(),await slow(pin,salt))
 return '1.'+salt+'.'+hex(signature)
}
async function charge(bucket:string,max:number,ms:number,blockOnLast=false){
 const db=getDb(),now=Date.now(),bucketKey=await digest('rate:'+bucket)
 const result=await db.insert(limits).values({key:bucketKey,hits:1,expires:now+ms}).onConflictDoUpdate({
  target:limits.key,
  set:{
   hits:sql`CASE WHEN ${limits.expires} <= ${now} THEN 1 ELSE ${limits.hits}+1 END`,
   expires:sql`CASE WHEN ${limits.expires} <= ${now} OR ${limits.hits} = ${blockOnLast?max-1:-1} THEN ${now+ms} ELSE ${limits.expires} END`
  }
 }).returning({hits:limits.hits,expires:limits.expires})
 if(result[0].hits>max){
   const minutes=Math.max(1,Math.ceil((result[0].expires-now)/60000))
   throw new Invalid('시도가 많아요. 약 '+minutes+'분 후 다시 시도해 주세요.',429)
 }
 return bucketKey
}
export async function gate(req:Request,uid:string,action:string){
 const db=getDb()
 await db.delete(limits).where(lt(limits.expires,Date.now()))
 const ip=req.headers.get('cf-connecting-ip')?.trim().toLowerCase()
 const edit=action==='edit'||action==='hide'
 const marking=action==='save'||action==='like'
 const reading=action==='view'
 const group=reading?'view':edit?'verify':marking?'mark':'write'
 await charge('browser:'+group+':'+uid,reading?120:edit?16:marking?60:8,edit?600000:60000)
 // Only a keyed counter reaches D1. Neither ownership nor a nickname depends on a network address.
 if(ip&&/^[\da-f.:]{3,45}$/.test(ip)&&ip!=='2a06:98c0:3600::103')
  await charge('network:'+group+':'+ip,reading?600:edit?35:marking?250:35,edit?600000:60000)
}
export async function verify(proof:string,pin:string,entry:string){
 const bucket=await charge('pin:'+entry,5,600000,true)
 const [v,salt,mac]=proof.split('.')
 if(v!=='1'||!salt||!/^[a-f0-9]{64}$/.test(mac))throw new Invalid('비밀번호를 확인하지 못했습니다.',403)
 const signature=Uint8Array.from(mac.match(/../g)!,b=>parseInt(b,16))
 const valid=await crypto.subtle.verify('HMAC',await key(),signature,await slow(pin,salt))
 if(!valid)throw new Invalid('비밀번호가 일치하지 않아요. 5회 틀리면 10분간 변경이 제한돼요.',403)
 await getDb().delete(limits).where(eq(limits.key,bucket))
}
