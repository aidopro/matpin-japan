import {env} from 'cloudflare:workers'
import {providers} from '../login/social'
import {and,eq,desc,inArray,count} from 'drizzle-orm'
import {getDb} from '@/db'
import {recordView} from './views'
import {activity,marks,placeViews} from '@/db/schema'
import {Invalid,identity,pinOf,protect,verify,gate} from './visitor'
import {initial,boards,kinds,statuses,dateKR,normalizeVideo,videoId,currentCatalog,strip,type Snapshot,type Change,type Entry} from '@/lib/catalog'
import {sheetDiff} from '@/lib/sheet'
export const dynamic='force-dynamic'
const response=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, X-Matpin-Device'}})
const fail=(error:string,code=400)=>response({error},code)
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Invalid(message)}
async function snapshot({uid,admin,alias,member,provider}:Awaited<ReturnType<typeof identity>>):Promise<Snapshot>{
  const db=getDb()
  const [publicActs,queue,mine,likes,counts]=await Promise.all([
    db.select().from(activity).where(eq(activity.state,'approved')).orderBy(desc(activity.reviewed)),
    uid?db.select().from(activity).where(and(inArray(activity.state,['pending','rejected']),admin?undefined:eq(activity.owner,uid))).orderBy(desc(activity.created)).limit(300):[],
    uid?db.select().from(marks).where(eq(marks.owner,uid)):[],
    db.select({target:marks.target,total:count()}).from(marks).where(eq(marks.kind,'like')).groupBy(marks.target),
    db.select().from(placeViews)
  ])
  const sums=new Map(likes.map(l=>[l.target,l.total]))
  function present(row:typeof activity.$inferSelect):Entry{
    const {payload,owner,proof,...other}=row
    return {...other,editable:!!proof,mine:!!uid&&uid===owner,likes:sums.get(row.id)||0,data:JSON.parse(payload)}
  }
  // A reviewed correction replaces its public record in place, preserving the place ID,
  // bookmarks and chronology of any subsequent changes. Pending edits stay private.
  const revisions=new Map<string,typeof activity.$inferSelect>()
  for(const row of publicActs)if(row.revisionOf&&!revisions.has(row.revisionOf))revisions.set(row.revisionOf,row)
  const entries=publicActs.filter(row=>!row.revisionOf).map(row=>{
    const revision=revisions.get(row.id)
    return present(revision?{...row,payload:revision.payload,message:revision.message,edited:revision.reviewed,version:revision.version}:row)
  })
  const archive=currentCatalog(entries)
  const totals=new Map(counts.map(row=>[row.target,row.total]))
  const views=Object.fromEntries(archive.places.map(p=>[p.id,totals.get(p.id)??0]))
  const options=providers()
  if(options.google){
   const date='2026-12-28'
   archive.notices.unshift({id:'google',type:'안내',title:'Google 계정으로 저장한 맛집 이어보기',date,targets:[],text:'로그인하면 이 브라우저에 저장한 맛집이 Google 계정의 목록과 합쳐져요. 다른 기기에서도 같은 계정으로 로그인해 보세요. 비회원 저장과 글쓰기, 제보는 계속 이용할 수 있어요.'})
   archive.notices.sort((a,b)=>b.date.localeCompare(a.date))
   archive.updated=archive.notices[0].date
  }
  return {...archive,views,feed:entries.filter(e=>!['시트 반영','공지'].includes(e.kind)),queue:queue.map(present),
    saved:mine.filter(m=>m.kind==='save').map(m=>m.target),liked:mine.filter(m=>m.kind==='like').map(m=>m.target),admin,member,alias,provider,providers:options,...(admin&&env.SOURCE_SHEET_URL?{sourceURL:env.SOURCE_SHEET_URL}:{})}
}
export async function GET(req?:Request){
  try{return response(await snapshot(await identity(req)))}
  catch{return fail('저장소와 연결이 끊겼습니다. 잠시 후 새로고침해 주세요.',503)}
}
function clean(v:unknown,max:number,min=0){
  const s=typeof v==='string'?v.trim():''
  check(s.length>=min&&s.length<=max,'입력 항목의 길이를 확인해 주세요.')
  return s
}
function validDay(value:unknown) {
  const v=clean(value,10)
  if(!v)return ''
  check(/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1990-01-01'&&v<=dateKR()&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'정확한 날짜를 확인해 주세요.')
  return v
}
function readChange(d:Record<string,unknown>,kind:string){
  const change:Change={}
  const limits={name:120,jp:120,category:40,region:35,creator:100,address:240,note:350,title:100}
  for(const k of Object.keys(limits) as (keyof typeof limits)[]){
    const val=clean(d[k],limits[k])
    if(val)change[k]=val
  }
  for(const k of ['when','visit','published'] as const){
    const day=validDay(d[k]);if(day)change[k]=day
  }
  if(d.video){
    const url=normalizeVideo(clean(d.video,600))
    check(videoId(url),'유튜브 영상 주소를 확인해 주세요.')
    change.video=url
  }
  if(kind==='새 맛집')check(change.name&&change.region&&change.category&&change.address,'지역, 음식 종류, 가게 이름, 주소가 필요해요.')
  if(kind==='영상 추가')check(change.video,'유튜브 영상 링크를 넣어 주세요.')
  if(statuses.includes(kind)||kind==='방문 후기')check(change.when,'직접 확인한 날짜를 알려 주세요.')
  if(kind==='이전')check(change.address,'새 주소가 필요해요.')
  if(kind==='공지')check(change.title,'제목을 적어 주세요.')
  return change
}
export async function POST(req:Request){
  try{
    const origin=req.headers.get('origin')
    if((origin&&origin!==new URL(req.url).origin)||req.headers.get('sec-fetch-site')==='cross-site'||!req.headers.get('content-type')?.startsWith('application/json'))return fail('올바른 요청이 아닙니다.',403)
    const who=await identity(req)
    const {uid,admin}=who
    if(!uid)return fail('브라우저를 새로고침한 뒤 다시 시도해 주세요.',400)
    const body=await req.text()
    check(body.length<=450000,'입력량이 너무 많습니다.')
    const input=JSON.parse(body)
    check(input&&typeof input==='object','입력 내용을 확인해 주세요.')
    const db=getDb()
    const now=Date.now()
    const action=clean(input.action,20,1), target=clean(input.target,90)
    if(action==='view'){
      if(origin!==new URL(req.url).origin)return fail('올바른 요청이 아닙니다.',403)
      // Seed IDs are permanent. Imported and community IDs must be in the approved catalog.
      check(target&&(initial.some(p=>p.id===target)||(await snapshot(who)).places.some(p=>p.id===target)),'등록된 맛집을 찾을 수 없어요.')
      return response(await recordView(req,target))
    }
    if(!admin&&['save','like','submit','edit','hide'].includes(action))await gate(req,uid,action)
    const state=await snapshot(who)
    const place=state.places.find(p=>p.id===target)
    const post=state.feed.find(p=>p.id===target)
    const result=async()=>response(await snapshot(who))
    if(action==='save'||action==='like'){
      check(action==='save'?place:post,'대상을 찾을 수 없어요.')
      if(input.active===true)await db.insert(marks).values({owner:uid,kind:action,target,created:now}).onConflictDoNothing()
      else if(input.active===false)await db.delete(marks).where(and(eq(marks.owner,uid),eq(marks.target,target),eq(marks.kind,action)))
      else return fail('동작을 확인해 주세요.')
      return result()
    }
    if(action==='approve'||action==='reject'){
      if(!admin)return fail('운영자만 처리할 수 있습니다.',403)
      const pending=state.queue.find(p=>p.id===target&&p.state==='pending')
      check(pending,'이미 처리된 제보입니다.')
      check(pending.version===input.version,'검토 중에 내용이 변경됐어요. 새로고침한 뒤 확인해 주세요.')
      if(action==='approve'&&pending.kind==='새 맛집')check(!state.places.some(p=>p.id!==pending.revisionOf&&strip(p.name+p.region)===strip((pending.data.name||'')+(pending.data.region||''))),'이미 등록된 가게입니다.')
      const updated=await db.update(activity).set({state:action==='approve'?'approved':'rejected',reviewed:now}).where(and(eq(activity.id,target),eq(activity.state,'pending'),eq(activity.version,pending.version))).returning({id:activity.id})
      check(updated.length,'제보가 변경됐어요. 최신 내용을 확인해 주세요.')
      return result()
    }
    const id=crypto.randomUUID()
    const editing=action==='edit'
    const entryId=editing?clean(input.entry,90,1):target
    const entry=(editing||action==='hide')?[...state.feed,...state.queue].find(row=>row.id===entryId):undefined
    let proof:string|null=null
    if(editing||action==='hide'){
      check(entry,'대상을 찾을 수 없어요.')
      check(input.version===entry.version,'내용이 변경됐어요. 새로고침 후 다시 확인해 주세요.')
      const publicReport=entry.state==='approved'&&!boards.includes(entry.kind)
      if(action==='hide'&&publicReport)return fail('반영된 제보는 수정 요청만 가능합니다.')
      if(!entry.editable){
        if(editing||!(admin||entry.mine))return fail('변경 권한이 없습니다.',403)
      }else if(!(action==='hide'&&admin&&input.moderate===true&&boards.includes(entry.kind))){
        const pin=pinOf(input.pin)
        const row=await db.select({proof:activity.proof}).from(activity).where(eq(activity.id,entryId))
        proof=row[0]?.proof
        check(proof,'비밀번호를 확인할 수 없어요.')
        await verify(proof,pin,entry.revisionOf||entry.id)
      }
      if(action==='hide'){
        const guard=and(eq(activity.id,entryId),eq(activity.state,entry.state),eq(activity.version,entry.version))
        const affected=await db.update(activity).set({state:'hidden'}).where(guard).returning({id:activity.id})
        check(affected.length,'처리 상태가 바뀌었어요. 새로고침 후 다시 확인해 주세요.')
        if(boards.includes(entry.kind)&&entry.kind!=='댓글')
          await db.update(activity).set({state:'hidden'}).where(and(eq(activity.kind,'댓글'),eq(activity.target,entryId)))
        return result()
      }
    }
    if(action==='import'){
      if(!admin)return fail('운영자 전용입니다.',403)
      let diff
      try{diff=sheetDiff(clean(input.raw,420000,1),state.places,dateKR())}catch(e){return fail((e as Error).message)}
      const {changed,added}=diff
      const places=[...added.map((p,i)=>({...p,id:id+'-'+i})),...changed]
      check(places.length>0,'변경된 맛집이 없어요.')
      check(places.length===input.expected,'목록이 변경됐어요. 다시 확인해 주세요.')
      const message=places.map(p=>p.region+' · '+p.name).join('\n')
      const payload=JSON.stringify({title:'맛집 '+[added.length?'신규 '+added.length+'곳':'',changed.length?'수정 '+changed.length+'곳':''].filter(Boolean).join(', '),places})
      await db.insert(activity).values({id,kind:'시트 반영',target:'',message,alias:'맛핀 재팬',payload,owner:uid,state:'approved',created:now,reviewed:now}).onConflictDoNothing()
      return result()
    }
    check(action==='submit'||editing,'동작을 확인해 주세요.')
    const kind=clean(input.kind,20,1)
    if(kind==='공지'&&!admin)return fail('운영자 전용입니다.',403)
    check([...kinds,...boards,'공지'].includes(kind),'유형을 선택해 주세요.')
    const isBoard=boards.includes(kind)
    if(editing){
      check(entry&&entry.kind===kind&&kind!=='공지','기존 유형으로만 수정할 수 있어요.')
      if(entry.state==='approved'||entry.revisionOf||kind==='댓글')check(entry.target===target,'원본 대상을 바꿀 수 없어요.')
    }
    if(kind==='댓글')check(post&&post.kind!=='댓글','글을 찾을 수 없어요.')
    else if(!['공지','새 맛집','질문','여행 팁'].includes(kind)||target)check(place,'맛집을 선택해 주세요.')
    const d=readChange(input.data||{},kind)
    if(kind==='새 맛집') check(!state.places.some(p=>p.id!==(entry?.revisionOf||entry?.id)&&strip(p.name+p.region)===strip((d.name||'')+(d.region||''))),'이미 등록된 가게입니다. 정보 수정을 이용해 주세요.')
    if(kind==='정보 수정')check(d.name||d.note||d.category||d.jp||d.region||d.creator||d.address||d.visit||d.published||d.video,'바꿀 내용을 한 항목 이상 입력해 주세요.')
    if(isBoard)for(const k of Object.keys(d))if(k!=='when')delete d[k as keyof Change]
    if(kind==='공지')for(const k of Object.keys(d))if(k!=='title')delete d[k as keyof Change]
    const message=clean(input.message,kind==='댓글'?500:900,kind==='댓글'?1:2)
    const payload=JSON.stringify(d)
    if(entry&&editing){
      if(entry.state==='approved'&&!isBoard){
        // One pending correction per approved version. A withdrawal can be submitted again.
        const changeId='rev-'+entry.id+'-'+entry.version
        const [source]=await db.select({owner:activity.owner}).from(activity).where(eq(activity.id,entry.id))
        check(source&&proof,'제보를 찾을 수 없어요.')
        const values={id:changeId,revisionOf:entry.id,kind,target,message,alias:entry.alias,payload,proof,
          owner:source.owner,state:'pending',created:now,reviewed:null,edited:now,version:entry.version+1}
        const put=await db.insert(activity).values(values).onConflictDoUpdate({
          target:activity.id,set:{message,payload,state:'pending',reviewed:null,edited:now,version:now},
          setWhere:inArray(activity.state,['hidden','rejected'])
        }).returning({id:activity.id})
        check(put.length,'이미 수정 요청을 검토 중이에요. 내 활동에서 확인해 주세요.')
      }else{
        const updated=await db.update(activity).set({message,payload,target,edited:now,version:entry.version+1,
          ...(!isBoard?{state:'pending',reviewed:null}:{})})
          .where(and(eq(activity.id,entry.id),eq(activity.state,entry.state),eq(activity.version,entry.version)))
          .returning({id:activity.id})
        check(updated.length,'내용이 변경됐어요. 새로고침한 뒤 다시 시도해 주세요.')
      }
      return result()
    }
    const alias=kind==='공지'?'맛핀 재팬':who.alias
    if(kind!=='공지')proof=await protect(pinOf(input.pin))
    const isPublic=isBoard||kind==='공지'
    await db.insert(activity).values({id,kind,target,alias,message,payload,proof,owner:uid,state:isPublic?'approved':'pending',created:now,reviewed:isPublic?now:null})
    return result()
  }catch(e){
    if(e instanceof Invalid)return fail(e.message,e.status)
    return fail('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',500)
  }
}
