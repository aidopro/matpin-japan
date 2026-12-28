// Run from the project root with Node 22.13+ or 24. All network calls are stubbed.
import assert from 'node:assert/strict'
import {randomBytes,createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {build} from 'esbuild'

const sql=new DatabaseSync(':memory:')
for(const migration of readdirSync('drizzle').filter(file=>file.endsWith('.sql')).sort()){
 sql.exec(readFileSync('drizzle/'+migration,'utf8'))
}
const origin='https://food.example.test'
const secret=()=>randomBytes(32).toString('hex')
const env=globalThis.mockEnv={MATPIN_ORIGIN:origin,COMMUNITY_SECRET:secret(),
 GOOGLE_CLIENT_ID:secret(),GOOGLE_CLIENT_SECRET:secret(),MODERATOR_EMAIL:'owner@example.test',
 DB:{
  prepare(q){
   const stmt=sql.prepare(q)
   return {bind(...args){return {
    async all(){return {results:stmt.all(...args)}},
    async raw(){stmt.setReturnArrays(true);return stmt.all(...args)},
    async run(){return /^SELECT /i.test(q)?{results:stmt.all(...args)}:stmt.run(...args)}
   }}}
  },
  async batch(queries){
   sql.exec('BEGIN')
   try{
    const results=[]
    for(const stmt of queries)results.push(await stmt.run())
    sql.exec('COMMIT')
    return results
   }catch(error){sql.exec('ROLLBACK');throw error}
  }
 }}
const bundle=await build({
 stdin:{contents:'export * from "./app/api/community/route";export * from "./app/api/login/social";',resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'offline',setup(builder){
  builder.onResolve({filter:/^(cloudflare:workers|@\/app\/chatgpt-auth)$/},args=>({path:args.path,namespace:'offline'}))
  builder.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:'export const env=globalThis.mockEnv;export async function getChatGPTUser(){return globalThis.legacy}'}))
 }}]
})
const {POST,GET,begin,finish,signOut,disconnect}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
let browser=secret(),session='',sub='81612',bad='',current,called=0
const headers=()=>({origin,'content-type':'application/json','x-matpin-device':browser,cookie:session})
const post=(path,body,extra={})=>new Request(origin+path,{method:'POST',headers:{...headers(),...extra},body:JSON.stringify(body)})
async function snapshot(){
 const r=await GET(new Request(origin+'/api/community',{headers:headers()}))
 assert.equal(r.status,200)
 return r.json()
}
async function save(target){
 const r=await POST(post('/api/community',{action:'save',active:true,target}))
 assert.equal(r.status,200)
}
async function expectSaved(...expected){assert.deepEqual((await snapshot()).saved.sort(),expected.sort())}
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
const pub={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test',use:'sig',alg:'RS256'}
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
globalThis.fetch=async (url,options)=>{
 called++
 if(url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[pub]})
 const params=new URLSearchParams(options.body)
 assert.equal(params.get('client_id'),current.get('client_id'))
 assert.equal(params.get('redirect_uri'),current.get('redirect_uri'))
 assert.equal(url,'https://oauth2.googleapis.com/token')
 assert.equal(params.get('client_secret'),env.GOOGLE_CLIENT_SECRET)
 assert.equal(createHash('sha256').update(params.get('code_verifier')).digest('base64url'),current.get('code_challenge'))
 const now=Math.floor(Date.now()/1000)
 const claims={iss:'https://accounts.google.com',aud:bad==='aud'?'other':env.GOOGLE_CLIENT_ID,iat:now,exp:now+60,sub,nonce:bad==='nonce'?'other':current.get('nonce')}
 const input=b64({alg:'RS256',kid:'test'})+'.'+b64(claims)
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(input))
 return Response.json({id_token:input+'.'+(bad==='signature'?'AAAA':Buffer.from(sig).toString('base64url'))})
}
async function start(method,copyLegacy=false){
 const r=await begin(post('/api/login/'+method+'/start',{destination:'saved',copyLegacy}))
 assert.equal(r.status,200)
 const url=new URL((await r.json()).url)
 current=url.searchParams
 assert.equal(current.get('redirect_uri'),origin+'/api/login/'+method+'/callback')
 assert.equal(current.get('response_type'),'code')
 if(method==='google')assert.equal(current.get('scope'),'openid')
 const cookie=r.headers.get('Set-Cookie')
 assert.match(cookie,/Secure; HttpOnly; SameSite=Lax/)
 return {path:current.get('redirect_uri')+'?state='+current.get('state'),cookie:cookie.split(';')[0]}
}
async function complete(flow,expected='ok',result='code=sample'){
 const r=await finish(new Request(flow.path+'&'+result,{headers:{cookie:flow.cookie}}))
 assert.equal(r.status,303)
 assert.equal(r.headers.get('Location'),origin+'/?signin='+expected+'#saved')
 const issued=r.headers.getSetCookie().find(c=>c.startsWith('__Host-matpin-id='))
 if(expected==='ok'){
  assert.match(issued,/Secure; HttpOnly; SameSite=Lax/)
  session=issued.split(';')[0]
 }else assert.equal(issued,undefined)
}
async function logout(){
 const r=await signOut(post('/api/login/logout',{}))
 assert.equal(r.status,200)
 assert.match(r.headers.get('Set-Cookie'),/Max-Age=0/)
 assert.notEqual((await snapshot()).provider,'google')
  session=''
}
assert.equal((await begin(post('/api/login/google/start',{}, {origin:'https://other.example.test'}))).status,403)
const configured=env.GOOGLE_CLIENT_SECRET
delete env.GOOGLE_CLIENT_SECRET
assert.equal((await snapshot()).providers.google,false)
assert.equal((await begin(post('/api/login/google/start',{}))).status,503)
env.GOOGLE_CLIENT_SECRET=configured
async function view(target,status=200,extra={}){
 const r=await POST(post('/api/community',{action:'view',target,total:9999},extra))
 assert.equal(r.status,status)
 if(status!==200)return
 const data=await r.json()
 assert.deepEqual(Object.keys(data).sort(),['target','total'])
 assert.equal(data.target,target)
 return data.total
}
const initialViews=(await snapshot()).views
assert.equal(initialViews.p1,0)
assert.equal((await snapshot()).views.p1,0)
await view('missing',400)
await view('p1',403,{origin:'https://other.example.test'})
assert.equal(await view('p1'),1)
assert.equal(await view('p1'),1)
assert.equal(await view('p2'),1)
assert.equal((await snapshot()).views.p3,0)
assert.equal((await snapshot()).views.p1,1)
const originalBrowser=browser
browser=secret()
assert.equal(await view('p1'),2)
browser=originalBrowser
assert.equal(await view('p1'),2)
assert.equal(sql.prepare('SELECT count(*) AS n FROM place_views').get().n,2)
assert(!JSON.stringify(sql.prepare('SELECT * FROM abuse_windows').all()).includes(browser))
console.log('OK  Only valid detail views count. Repeated opens, shared totals, browser separation and forged counts verified.')
await save('p1')
await save('p2')
const first=await start('google')
await complete({...first,cookie:''},'expired')
await complete(first,'cancelled','error=access_denied')
await complete(first,'expired')
const stale=await start('google')
sql.exec('UPDATE sign_in_flows SET expires = 0')
await complete(stale,'expired')
assert.equal(called,0)
for(bad of ['nonce','aud','signature']){
 await complete(await start('google'),'error')
 await expectSaved('p1','p2')
}
bad=''
sql.exec("CREATE TRIGGER rollback_test BEFORE DELETE ON marks BEGIN SELECT RAISE(ABORT,'test'); END")
await complete(await start('google'),'error')
sql.exec('DROP TRIGGER rollback_test')
await expectSaved('p1','p2')
assert.equal(sql.prepare('SELECT count(*) AS n FROM social_sessions').get().n,0)
console.log('OK  Missing configuration, cancellation, stale or invalid identity and failed transactions preserve bookmarks.')
const success=await start('google')
await complete(success)
assert.equal(await view('p1'),2)
assert.equal((await snapshot()).views.p2,1)
await complete(success,'expired')
await expectSaved('p1','p2')
const user=await snapshot()
assert.equal(user.admin,false)
assert.equal(user.provider,'google')
await logout()
await expectSaved()
browser=secret()
await save('p2')
await save('p3')
await complete(await start('google'))
await expectSaved('p1','p2','p3')
assert.equal((await snapshot()).alias,user.alias)
await logout()
await expectSaved()
browser=secret()
await complete(await start('google'))
await expectSaved('p1','p2','p3')
await logout()
sub='97886'
await complete(await start('google'))
await expectSaved()
await logout()
console.log('OK  Guest saves merge once across browsers. Logout, distinct accounts stay isolated.')
globalThis.legacy={userId:'test-legacy',email:env.MODERATOR_EMAIL}
await save('p5')
assert.equal((await snapshot()).admin,true)
await complete(await start('google'))
assert.equal((await snapshot()).admin,false)
await expectSaved()
await logout()
await complete(await start('google',true))
assert.equal((await snapshot()).admin,false)
await expectSaved('p5')
await save('p6')
await logout()
await expectSaved('p5')
console.log('OK  Legacy copy requires opt-in, preserves originals and grants no moderation rights.')
globalThis.legacy=null
await complete(await start('google'))
await expectSaved('p5','p6')
const otherSession=session
session=''
await complete(await start('google'))
assert.equal((await disconnect(post('/api/login/disconnect',{}))).status,403)
await expectSaved('p5','p6')
assert.equal((await disconnect(post('/api/login/disconnect',{confirm:'remove-private-data'}))).status,200)
assert.equal((await snapshot()).member,false)
session=otherSession
assert.equal((await snapshot()).member,false)
session=''
await complete(await start('google'))
await expectSaved()
await logout()
sub='81612'
await complete(await start('google'))
await expectSaved('p1','p2','p3')
console.log('OK  Only a confirmed disconnect removes the current account data and revokes its sessions.')
const actualNow=Date.now
const when=actualNow()
Date.now=()=>when
assert.equal(await view('p20'),1)
Date.now=()=>when+30*60*1000-1
assert.equal(await view('p20'),1)
Date.now=()=>when+30*60*1000
assert.equal(await view('p20'),2)
Date.now=actualNow
sql.exec("CREATE TRIGGER interrupted BEFORE INSERT ON abuse_windows WHEN NEW.hits=1 AND NEW.expires>0 AND NEW.expires-strftime('%s','now')*1000>1200000 BEGIN SELECT RAISE(ABORT,'test'); END")
await view('p23',500)
sql.exec('DROP TRIGGER interrupted')
assert.equal((await snapshot()).views.p23,0)
assert.equal(await view('p23'),1)
console.log('OK  Login does not double count. The 30-minute window is fixed and rolled-back writes leave correct totals.')
sql.close()
