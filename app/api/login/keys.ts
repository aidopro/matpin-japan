import {env} from 'cloudflare:workers'

export class Invalid extends Error {
 constructor(message:string,readonly status=400){super(message)}
}
export const enc=new TextEncoder()
export const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')

export async function key(){
 const secret=env.COMMUNITY_SECRET
 if(!secret||secret.length<32)throw new Invalid('여행자 기능을 준비하고 있어요. 잠시 뒤 다시 시도해 주세요.',503)
 return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
export async function digest(value:string){
 return hex(await crypto.subtle.sign('HMAC',await key(),enc.encode(value)))
}

export async function deviceOwner(req?:Request){
 const device=req?.headers.get('x-matpin-device')||''
 return /^[a-f0-9]{64}$/.test(device)?'guest-'+await digest('device:'+device):''
}
