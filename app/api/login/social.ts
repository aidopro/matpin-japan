import {env} from 'cloudflare:workers'
import {and,eq,gt,lt} from 'drizzle-orm'
import {getDb} from '@/db'
import {signInFlows,socialSessions} from '@/db/schema'
import {getChatGPTUser} from '@/app/chatgpt-auth'
import {digest,deviceOwner} from './keys'
import type {Provider} from '@/lib/catalog'

const sessionCookie='__Host-matpin-id'
const flowCookie='__Host-matpin-once'
const days30=30*24*60*60
const enc=new TextEncoder()
function to64(bytes:Uint8Array){
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
function random(){return to64(crypto.getRandomValues(new Uint8Array(32)))}
const headers={'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const cookie=(name:string,value:string,ttl:number)=>name+'='+value+'; Max-Age='+ttl+'; Path=/; Secure; HttpOnly; SameSite=Lax'
function read(req:Request,name:string){
 const part=(req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(k=>k.startsWith(name+'='))
 const val=part?.slice(name.length+1)||''
 return /^[A-Za-z0-9_-]{43}$/.test(val)?val:''
}
function providerOf(req:Request){
 const segment=new URL(req.url).pathname.split('/')[3]
 return segment==='google'?segment:null
}
const destinations=['map','community','creators','saved','news']
const allowed=(req:Request)=>new URL(req.url).origin===env.MATPIN_ORIGIN
function localPost(req:Request){
 return req.method==='POST'&&req.headers.get('origin')===new URL(req.url).origin&&req.headers.get('sec-fetch-site')!=='cross-site'
}
function enabled(provider:Provider){
 if(!env.MATPIN_ORIGIN?.startsWith('https://'))return false
 return provider==='google'&&!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET)
}
export const providers=()=>({google:enabled('google')})
const clientId=()=>env.GOOGLE_CLIENT_ID!
const callback=(provider:Provider)=>env.MATPIN_ORIGIN+'/api/login/'+provider+'/callback'
const warning=(s:string,status:number)=>Response.json({error:s},{status,headers})
function back(status:string,page='saved',newSession=''){
 const h=new Headers(headers)
 h.set('Location',env.MATPIN_ORIGIN+'/?signin='+status+'#'+(destinations.includes(page)?page:'saved'))
 h.append('Set-Cookie',cookie(flowCookie,'',0))
 if(newSession)h.append('Set-Cookie',cookie(sessionCookie,newSession,days30))
 return new Response(null,{status:303,headers:h})
}
async function sessionId(req:Request){
 const raw=read(req,sessionCookie)
 return raw?digest('session:'+raw):''
}
export async function getSocial(req?:Request){
 if(!req||!allowed(req))return
 const id=await sessionId(req)
 if(!id)return
 const [session]=await getDb().select().from(socialSessions).where(and(eq(socialSessions.id,id),gt(socialSessions.expires,Date.now())))
 if(session&&session.provider==='google')
  return {uid:session.owner,provider:session.provider as Provider}
}

export async function begin(req:Request){
 if(!allowed(req)||!localPost(req)||!req.headers.get('content-type')?.startsWith('application/json'))return warning('요청 주소를 확인해 주세요.',403)
 const provider=providerOf(req)
 if(!provider||!enabled(provider))return warning('아직 연결되지 않은 로그인 방식입니다.',503)
 try{
  const body=await req.json() as {destination?:string,copyLegacy?:boolean}
  const destination=destinations.includes(body.destination||'')?body.destination!:'saved'
  const device=await deviceOwner(req)
  if(!device)return warning('브라우저 저장 설정을 확인해 주세요.',400)
  if(await getSocial(req))return warning('이미 로그인했어요. 새로고침해 주세요.',409)
  const legacy=await getChatGPTUser()
  const source=legacy?(body.copyLegacy?'legacy:'+legacy.userId:''):device
  const state=random(),client=random(),now=Date.now(),db=getDb()
  const id=await digest('state:'+state)
  const clientHash=await digest('agent:'+client)
  await db.delete(signInFlows).where(lt(signInFlows.expires,now))
  await db.delete(socialSessions).where(lt(socialSessions.expires,now))
  await db.insert(signInFlows).values({id,source,client:clientHash,destination,provider,expires:now+600000})
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search=new URLSearchParams({client_id:clientId(),redirect_uri:callback(provider),response_type:'code',state}).toString()
  {
   const verifier=await digest('pkce:'+client+':'+state)
   url.searchParams.set('scope','openid')
   url.searchParams.set('prompt','select_account')
   url.searchParams.set('nonce',await digest('nonce:'+client+':'+state))
   url.searchParams.set('code_challenge_method','S256')
   url.searchParams.set('code_challenge',to64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier)))))
  }
  return Response.json({url:url.href},{headers:{...headers,'Set-Cookie':cookie(flowCookie,client,600)}})
 }catch{return warning('로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.',503)}
}
async function json(url:string,options:RequestInit){
 const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('Provider declined')
 return await r.json() as Record<string,unknown>
}
function decode(s:string){
 const raw=atob(s.replace(/-/g,'+').replace(/_/g,'/'))
 return Uint8Array.from(raw,c=>c.charCodeAt(0))
}
const unpack=(s:string)=>JSON.parse(new TextDecoder().decode(decode(s)))
async function googleSubject(idToken:unknown,nonce:string){
 if(typeof idToken!=='string'||idToken.length>12000)throw Error('No token')
 const parts=idToken.split('.')
 if(parts.length!==3)throw Error('Invalid token')
 const header=unpack(parts[0])
 if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid algorithm')
 const jwks=await json('https://www.googleapis.com/oauth2/v3/certs',{})
 const key=Array.isArray(jwks.keys)&&jwks.keys.find(k=>k.kty==='RSA'&&k.kid===header.kid&&k.alg==='RS256'&&k.use==='sig')
 if(!key)throw Error('Missing verification key')
 const pub=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,decode(parts[2]),enc.encode(parts[0]+'.'+parts[1])))throw Error('Invalid signature')
 const claims=unpack(parts[1]),now=Math.floor(Date.now()/1000)
 if(!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||claims.aud!==clientId()||
   (claims.azp&&claims.azp!==clientId())||claims.nonce!==nonce||!Number.isInteger(claims.exp)||claims.exp<=now||
   !Number.isInteger(claims.iat)||claims.iat>now+60||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255)throw Error('Invalid identity')
 return claims.sub as string
}
async function subject(provider:Provider,code:string,client:string,state:string){
 const body=new URLSearchParams({grant_type:'authorization_code',client_id:clientId(),redirect_uri:callback(provider),
  client_secret:env.GOOGLE_CLIENT_SECRET!,code,code_verifier:await digest('pkce:'+client+':'+state)})
 const token=await json('https://oauth2.googleapis.com/token',
 {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=utf-8'},body:body.toString()})
 return googleSubject(token.id_token,await digest('nonce:'+client+':'+state))
}
export async function finish(req:Request){
 if(!allowed(req))return warning('등록된 사이트로 접속해 주세요.',400)
 const provider=providerOf(req)
 if(!provider||!enabled(provider))return back('unavailable')
 const query=new URL(req.url).searchParams,state=query.get('state')||'',client=read(req,flowCookie)
 if(!client||!(/^[A-Za-z0-9_-]{43}$/).test(state))return back('expired')
 let page='saved'
 try{
  const db=getDb()
  const [flow]=await db.delete(signInFlows).where(and(eq(signInFlows.id,await digest('state:'+state)),
   eq(signInFlows.provider,provider),eq(signInFlows.client,await digest('agent:'+client)),gt(signInFlows.expires,Date.now()))).returning()
  if(!flow)return back('expired')
  page=flow.destination
  const code=query.get('code')||''
  if(query.has('error')||!code||code.length>3000)return back('cancelled',page)
  const sub=await subject(provider,code,client,state)
  const member='social-'+await digest('member:'+provider+':'+sub)
  const token=random(),handle=await digest('session:'+token),now=Date.now()
  const conn=env.DB!
  const statements=[conn.prepare('INSERT INTO social_sessions (id,owner,provider,expires) VALUES (?,?,?,?)').bind(handle,member,provider,now+days30*1000)]
  // Only saved places are moved. Likes, anonymous posts, pending reports and staff rights never change owners.
  const anon=flow.source.startsWith('guest-')
  const legacy=flow.source.startsWith('legacy:')?await getChatGPTUser():null
  if(anon||legacy&&flow.source==='legacy:'+legacy.userId){
   const source=anon?flow.source:legacy!.userId
   statements.push(conn.prepare("INSERT OR IGNORE INTO marks(owner,target,kind,created) SELECT ?,target,kind,created FROM marks WHERE owner=? AND kind='save'").bind(member,source))
   if(anon)statements.push(conn.prepare("DELETE FROM marks WHERE owner=? AND kind='save'").bind(source))
  }
  const previous=await sessionId(req)
  if(previous)statements.push(conn.prepare('DELETE FROM social_sessions WHERE id=?').bind(previous))
  await conn.batch(statements)
  return back('ok',page,token)
 }catch{return back('error',page)}
}
export async function signOut(req:Request){
 if(!allowed(req)||!localPost(req))return warning('요청 주소를 확인해 주세요.',403)
 const id=await sessionId(req)
 if(id)await getDb().delete(socialSessions).where(eq(socialSessions.id,id))
 return Response.json({ok:true},{headers:{...headers,'Set-Cookie':cookie(sessionCookie,'',0)}})
}

// Remove only this signed-in account's private data. Keep published contributions detached
// from the account so that other travelers' replies and shared restaurant data stay intact.
export async function disconnect(req:Request){
 if(!allowed(req)||!localPost(req)||!req.headers.get('content-type')?.startsWith('application/json'))return warning('요청 주소를 확인해 주세요.',403)
 const account=await getSocial(req)
 const data=await req.json().catch(()=>null) as {confirm?:unknown}|null
 if(!account||data?.confirm!=='remove-private-data')return warning('Google 로그인과 삭제 확인이 필요해요.',403)
 const db=env.DB!,owner=account.uid
 const id=await sessionId(req)
 // All changes are conditional on a currently active session and apply in a single batch.
 const active=' AND EXISTS (SELECT 1 FROM social_sessions WHERE id=? AND owner=? AND expires>?)'
 const params=[owner,id,owner,Date.now()]
 await db.batch([
   db.prepare('DELETE FROM marks WHERE owner=?'+active).bind(...params),
   db.prepare("DELETE FROM activity WHERE state IN ('pending','rejected','hidden') AND owner=?"+active).bind(...params),
   db.prepare("UPDATE activity SET owner='unlinked-'||id WHERE owner=?"+active).bind(...params),
   db.prepare('DELETE FROM social_sessions WHERE owner=?'+active).bind(...params)
 ])
 return Response.json({ok:true},{headers:{...headers,'Set-Cookie':cookie(sessionCookie,'',0)}})
}
