'use client'

import {useState,useEffect,useRef} from 'react'
import {UserRound,Bookmark,Plus,MapPin,CalendarDays,ChevronDown,LayoutGrid,List,SlidersHorizontal,RotateCcw,Megaphone,Utensils,Video,Search,PenLine,X,ChevronsUp,Shuffle,Settings2} from 'lucide-react'
import {blankSnapshot,fmt,strip,listOf,mapped,videoId,statuses,type Snapshot,type Notice,type Place,type Entry} from '@/lib/catalog'
import {Hero,Brand,Restaurant,Modal,Dropdown,Rice,Chip,Yt,NoticeItem} from './ui'
import {Avatar,ChannelCards,DoproList} from './channels'
import {Account,providerName} from './sign-in'
import {visitorHeaders} from './account'
import {Detail,Report,Board,SheetImport,ReviewQueue} from './panels'

const accountChangeKey='matpin:account-change'
const tabs=[['map','맛집 지도'],['creators','유튜버별 맛집'],['community','커뮤니티'],['news','공지사항']]
const ranking=[61,33,23,50,12,74,77,8,67,54,70,16,27,21,1,47,64,76,4,9,68,57,5,10,28,37,69,75,29,56,49,79,52,78,38,80,6,20,63,17].map(i=>'p'+i)
const init={region:'',creator:'',category:'',query:'',date:'published',from:'',to:'',condition:'',watch:false}
const unique=(v:string[])=>Array.from(new Set(v.filter(Boolean)))
type Filter=typeof init
type Panel='account'|'detail'|'notice'|'report'|'date'|'more'|'import'|'queue'
const parseLocation=()=>typeof window==='undefined'?'map':(window.location.hash.slice(1)||'map')
export default function Home({loginURL,logoutURL}:{loginURL:string;logoutURL:string}){
 const [editing,setEditing]=useState<Entry|null>(null)
 const [backTo,rememberPanel]=useState<Panel|null>(null)
 const [state,setState]=useState<Snapshot>(blankSnapshot)
 const [page,setPage]=useState('map'),[filters,set]=useState<Filter>(init),[draft,edit]=useState<Filter>(init)
 const [modal,setModal]=useState<Panel|null>(null),[id,sel]=useState(''),[nid,noteSel]=useState(''),[kind,what]=useState('새 맛집')
 const [busy,wait]=useState(false),[spin,setSpin]=useState(false),[toast,say]=useState(''),[offline,flag]=useState(false)
 const [sort,order]=useState('추천순'),[list,view]=useState(false),[limit,more]=useState(12),[board,group]=useState('전체')
 const [ready,setReady]=useState(false)
 const clock=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const epoch=useRef(0),lock=useRef(false),slot=useRef<HTMLElement>(null)
 function notify(s:string){say(s);clearTimeout(clock.current);clock.current=setTimeout(()=>say(''),3300)}
 // A refresh or bookmark request can finish after a more recent view count.
 function accept(data:Snapshot){
   setState(current=>{
     const views={...data.views}
     for(const target of Object.keys(views))views[target]=Math.max(views[target],current.views[target]||0)
     return {...data,views}
   })
 }
 async function load(manual=false){
   if(lock.current)return
   const n=++epoch.current
   if(manual)setSpin(true)
   try{
     const r=await fetch('/api/community',{cache:'no-store',headers:visitorHeaders()})
     if(!r.ok)throw Error()
     const data:Snapshot=await r.json()
     if(n!==epoch.current)return
     accept(data);flag(false)
     const result=new URLSearchParams(location.search).get('signin')
     if(result){
       history.replaceState(null,'',location.pathname+location.hash)
       if(['ok','out','removed'].includes(result)){
        try{localStorage.setItem(accountChangeKey,String(Date.now()))}catch{}
       }
       if(result==='removed'&&data.provider!=='google')notify('계정 연결과 저장 데이터를 삭제했어요.')
       else if(result==='out'&&data.provider!=='google')notify('로그아웃했어요.')
       else if(result==='ok'&&data.provider==='google')notify(providerName[data.provider]+' 로그인 완료 · 저장한 맛집 '+data.saved.length+'곳')
       else if(result==='cancelled')notify('로그인을 취소했어요. 저장 목록은 그대로예요.')
       else if(result==='expired')notify('로그인 시간이 지났어요. 다시 시도해 주세요.')
       else notify('로그인을 확인하지 못했어요. 다시 시도해 주세요.')
     }
     if(!data.admin)setModal(current=>current==='import'?null:current)
     if(manual)notify('최신 목록을 확인했습니다. 마지막 반영일 '+fmt(data.updated))
   }catch{if(n===epoch.current){flag(true);if(manual)notify('새로고침에 실패했습니다. 기존 목록을 유지합니다.')}}
   finally{setSpin(false);setReady(true)}
 }
 useEffect(()=>{
  function navigate(){
    const tag=parseLocation()
    const dest=[...tabs.map(t=>t[0]),'saved'].includes(tag)?tag:'map'
    setPage(dest);setModal(null);set(init);group('전체')
    if(tag==='signin')setModal('account')
    if(tag.startsWith('p/')){sel(tag.slice(2));setModal('detail')}
    window.scrollTo({top:0})
  }
  navigate()
  const restored=(e:PageTransitionEvent)=>{if(e.persisted)window.location.reload()}
  const accountChange=(event:StorageEvent)=>{
    if(event.key!==accountChangeKey)return
    ++epoch.current
    setState(blankSnapshot())
    setReady(false)
    setModal(null)
    if(!lock.current)void load()
    else window.location.reload()
  }
  window.addEventListener('storage',accountChange)
  window.addEventListener('pageshow',restored)
  load()
  const timer=setInterval(()=>{if(!document.hidden)load()},60000)
  const focus=()=>{if(!document.hidden)load()}
  window.addEventListener('hashchange',navigate);document.addEventListener('visibilitychange',focus)
  return ()=>{window.removeEventListener('storage',accountChange);window.removeEventListener('pageshow',restored);clearInterval(timer);clearTimeout(clock.current);window.removeEventListener('hashchange',navigate);document.removeEventListener('visibilitychange',focus)}
 },[])
 useEffect(()=>{more(12)},[filters,page,sort])
 function go(dest:string){
  setModal(null);setPage(dest);group('전체');set(init);window.scrollTo({top:0})
  if(parseLocation()!==dest)history.pushState(null,'','#'+dest)
 }
 function close(){
   setModal(null)
   if(parseLocation().startsWith('p/')||parseLocation()==='signin')history.replaceState(null,'','#'+page)
 }
 const {places,queue,feed,notices,saved,member,admin}=state
 const place=places.find(p=>p.id===id),notice=notices.find(n=>n.id===nid)
 const visiblePlace=modal==='detail'?place?.id:undefined
 useEffect(()=>{
   if(!visiblePlace)return
   const target=visiblePlace
   function record(){
     if(document.hidden)return
     document.removeEventListener('visibilitychange',record)
     void fetch('/api/community',{
       method:'POST',keepalive:true,headers:{'Content-Type':'application/json',...visitorHeaders()},
       body:JSON.stringify({action:'view',target})
     }).then(async response=>{
       if(!response.ok)return
       const data=await response.json() as {target:string,total:number}
       if(data.target!==target||!Number.isSafeInteger(data.total)||data.total<1)return
       setState(current=>(current.views[target]||0)>=data.total?current:
         {...current,views:{...current.views,[target]:data.total}})
     }).catch(()=>{ /* The next catalog refresh will reconcile the count. */ })
   }
   if(document.hidden)document.addEventListener('visibilitychange',record)
   else record()
   return ()=>document.removeEventListener('visibilitychange',record)
 },[visiblePlace])
 function details(p:Place){sel(p.id);setModal('detail')}
 function news(n:Notice){noteSel(n.id);setModal('notice')}
 function connected(){
   if(!ready||offline){notify(offline?'연결 상태를 확인해 주세요.':'목록을 불러오고 있어요.');return false}
   return true
 }
 function viewSaved(){go('saved')}
 function report(kind='새 맛집',p?:Place){
   if(!connected())return
   setEditing(null);rememberPanel(null);what(kind);sel(p?.id||'');setModal('report')
 }
 function revise(e:Entry){
   if(!connected())return
   rememberPanel(modal);setEditing(e);what(e.kind);setModal('report')
 }
 function closeForm(){
   if(editing&&backTo)setModal(backTo)
   else close()
   setEditing(null);rememberPanel(null)
 }
 async function post(payload:Record<string,unknown>,msg=''){
   if(!connected()||lock.current)return false
   ++epoch.current;lock.current=true;wait(true)
   try{
    const r=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json',...visitorHeaders()},body:JSON.stringify(payload)})
    const data=await r.json() as Snapshot&{error?:string}
    if(!r.ok){notify(data.error||'저장하지 못했습니다.');return false}
    accept(data);if(msg)notify(msg)
    if(payload.action==='submit'&&page==='community'&&payload.kind!=='댓글')group('전체')
    return true
   }catch{notify('연결을 확인한 뒤 다시 시도해 주세요.');return false}
   finally{lock.current=false;wait(false)}
 }
 function toggle(p:Place){
   void post({action:'save',target:p.id,active:!saved.includes(p.id)},saved.includes(p.id)?'저장을 해제했어요.':'저장한 맛집에 담았어요.')
 }
 function change(v:Partial<Filter>){set(f=>({...f,...v}))}
 function scroll(){slot.current?.scrollIntoView({behavior:'smooth',block:'start'})}
 const {creator,category,region,query,condition,from,to,watch}=filters
 const source=page==='saved'?places.filter(p=>saved.includes(p.id)):places
 const areas=unique([...mapped,...places.map(p=>p.region)])
 const cats=unique(places.map(p=>p.category))
 const authors=unique(places.flatMap(p=>listOf(p.creator))).sort((a,b)=>places.filter(p=>listOf(p.creator).includes(b)).length-places.filter(p=>listOf(p.creator).includes(a)).length)
 const creators=authors.filter(a=>a!=='다수 가이드')
 const base=source.filter(p=>{
   const date=p[filters.date as 'published'|'visit'|'updated']
   if((creator&&!listOf(p.creator).includes(creator))||(category&&p.category!==category)||(condition&&p.status!==condition)||(watch&&!videoId(p.video)))return false
   if((from&&(!date||date<from))||(to&&(!date||date>to)))return false
   const text=strip([p.name,p.jp,p.region,p.category,p.address,p.creator,p.note,p.status,p.published,p.legacy?'스푸파 2018':'',p.creator.includes('또간집')?'풍자':'',p.creator.includes('마츠다')?'오사사 오사카에사는사람들':'',p.creator.includes('마츠시게')?'미친맛집 고로상':''].join(' '))
   return query.trim().split(/\s+/).every(q=>text.includes(strip(q)))
 })
 const counts=Object.fromEntries(areas.map(c=>[c,base.filter(p=>p.region===c).length]))
 const items=base.filter(p=>!region||region===p.region)
 const rank=(p:Place)=>ranking.includes(p.id)?ranking.indexOf(p.id):1000
 items.sort((a,b)=>sort==='조회순'?((state.views[b.id]||0)-(state.views[a.id]||0)||rank(a)-rank(b)):sort==='가나다순'?a.name.localeCompare(b.name,'ko'):sort==='영상 최신순'?b.published.localeCompare(a.published):sort==='영상 오래된순'?(a.published||'9999').localeCompare(b.published||'9999'):sort==='업데이트순'?b.updated.localeCompare(a.updated):rank(a)-rank(b))
 const changed=!!(creator||category||region||query||condition||watch||from||to)
 const dated=!!(from||to)
 const dateType=filters.date==='visit'?'방문일':filters.date==='updated'?'반영일':'영상 게시일'
 const pending=queue.filter(q=>q.state==='pending').length
 const detailsFromId=(target:string)=>{const p=places.find(p=>p.id===target);if(p)details(p)}
 function discover(c:string){go('map');set({...init,creator:c});setTimeout(scroll,100)}
 const sheet=page==='map'||page==='saved'
 const showTools=page!=='saved'||saved.length>0
 const boardProps={state,post,notify,busy,report,open:detailsFromId,revise}
 const submitBtn=<button className="mainbtn" onClick={()=>report()}><Plus size={19} strokeWidth={2.5}/>맛집 제보</button>
 return <>
 <header className="top"><div className="shell nav">
 <button className="homeButton" onClick={()=>go('map')} aria-label="맛핀 재팬 홈"><Brand/></button>
 <nav>{tabs.map(([key,title])=><a href={'#'+key} key={key} className={page===key?'here':''} aria-current={page===key?'page':undefined} onClick={e=>{e.preventDefault();go(key)}}>{title}</a>)}</nav>
 <div className="actions">
 <button className="loginTab" disabled={busy} onClick={()=>{if(connected())setModal('account')}}><UserRound size={19}/>{member?'내 계정':'로그인'}</button>
 <button className={'savedTab'+(page==='saved'?' selected':'')} onClick={viewSaved} aria-label="저장한 맛집"><Bookmark size={20} fill={page==='saved'?'currentColor':'none'}/><span>저장한 맛집</span>{saved.length>0&&<b>{saved.length}</b>}</button>{submitBtn}
 </div></div></header>
 <DoproList/>
 {offline&&<button className="offline" onClick={()=>load(true)}>최신 정보를 불러오지 못했어요. 다시 시도하기 <RotateCcw size={15}/></button>}
 <main>
 {page==='map'&&<Hero counts={counts} region={region} choose={v=>{change({region:v});if(window.innerWidth<760)setTimeout(scroll,90)}} query={query} setQuery={v=>change({query:v})} search={scroll} updated={state.updated} refresh={()=>load(true)} refreshing={spin}/>}
 <div className={'shell workspace'+(page==='map'?'':' internal')}>
 <section className="maincol" ref={slot}>
 {sheet&&<>
 <div className="heading"><h2>{page==='saved'?'저장한 맛집':'맛집 저장소'}{showTools&&<span className="qty">{items.length}</span>}</h2>
 {showTools&&<div className="order"><Dropdown simple label="정렬" value={sort} options={['추천순','조회순','영상 최신순','영상 오래된순','가나다순','업데이트순']} choose={order}/>
 <i/><button aria-label="카드 보기" aria-pressed={!list} onClick={()=>view(false)}><LayoutGrid size={20}/></button><button aria-label="목록 보기" aria-pressed={list} onClick={()=>view(true)}><List size={22}/></button></div>}</div>
 {page==='saved'&&ready&&<div className="savedMessage"><p>{state.provider==='legacy'?'기존 계정에 저장한 맛집이에요.':state.provider==='google'?'Google 계정에 저장한 맛집이에요.':'이 브라우저에서만 볼 수 있어요. 사이트 데이터를 지우면 다시 찾을 수 없어요.'}</p><button disabled={busy} onClick={()=>setModal('account')}>{state.provider==='google'?'내 계정':state.providers.google?state.provider==='legacy'?'Google로 복사하기':'로그인하고 연동하기':member?'내 계정':'로그인 안내'}</button></div>}
 {page==='saved'&&saved.length===0?<div className="empty"><Bookmark size={38}/><strong>{ready?'아직 저장한 맛집이 없어요':'목록을 불러오고 있어요'}</strong><p>사진 위 북마크를 누르면 여행할 때 다시 찾기 쉬워요.</p><button className="mainbtn" onClick={()=>go('map')}>맛집 둘러보기</button></div>:<>
 <div className="filters">
 <Dropdown label="지역" icon={<MapPin/>} value={region} options={areas} choose={region=>change({region})}/>
 <Dropdown label="유튜버" icon={<Video/>} value={creator} options={authors} choose={creator=>change({creator})}/>
 <Dropdown label="음식 종류" icon={<Utensils/>} value={category} options={cats} choose={category=>change({category})}/>
 <button className={'filter'+(dated?' active':'')} onClick={()=>{edit(filters);setModal('date')}}><CalendarDays/>날짜<ChevronDown size={16}/></button>
 <button className={'filter extra'+(watch||condition?' active':'')} title="상세 필터" onClick={()=>{edit(filters);setModal('more')}} aria-label="상세 필터"><SlidersHorizontal/><span>상세 필터</span></button>
 {changed&&<button className="reset" onClick={()=>set(init)} aria-label="필터 초기화"><RotateCcw size={16}/>초기화</button>}
 </div>
 {(query||watch||condition||dated)&&<div className="tags">{query&&<button onClick={()=>change({query:''})}>{query} <X/></button>}{condition&&<button onClick={()=>change({condition:''})}>{condition} <X/></button>}{watch&&<button onClick={()=>change({watch:false})}>영상 있는 곳 <X/></button>}{dated&&<button onClick={()=>change({from:'',to:''})}>{dateType} {from} ~ {to} <X/></button>}</div>}
 {items.length?<><div className={list?'grid list':'grid'}>{items.slice(0,limit).map((p,i)=><Restaurant key={p.id} p={p} views={state.views[p.id]} saved={saved.includes(p.id)} toggle={()=>toggle(p)} open={()=>details(p)} idx={i}/>)}</div>
 {limit<items.length&&<button className="loadMore secondary" onClick={()=>more(n=>n+12)}>맛집 더 보기 <span>{limit} / {items.length}</span><ChevronDown size={17}/></button>}
 <p className="imageDisclaimer">음식 사진은 메뉴를 설명하기 위한 AI 생성 예시입니다.</p></>:<div className="empty"><Search size={36}/><strong>조건에 맞는 맛집을 찾지 못했어요</strong><p>다른 지역이나 검색어로 찾아보세요.</p><button className="secondary" onClick={()=>set(init)}>필터 초기화</button></div>}
 </>}
 </>}
 {page==='creators'&&<ChannelCards creators={creators} places={places} discover={discover}/>}
 {page==='news'&&<>
 <div className="heading"><h2>공지사항</h2>{admin&&<button className="secondary" onClick={()=>report('공지')}><PenLine size={16}/>공지 작성</button>}</div>
 <p className="intro">새로 등록된 맛집과 달라진 정보를 알려드려요.</p>
 <div className="noticeList">{notices.map(n=><NoticeItem key={n.id} n={n} open={()=>news(n)} full/>)}</div></>}
 {page==='community'&&<Board {...boardProps} board={board} group={group} queue={()=>setModal('queue')}/>}
 </section>
 <aside>
 {page!=='news'&&<section className="box news"><div className="sidehead"><h3><Megaphone size={21}/>공지사항</h3><button onClick={()=>go('news')}>전체보기</button></div>
 {notices.slice(0,3).map(n=><NoticeItem key={n.id} n={n} open={()=>news(n)}/>)}</section>}
 <section className="callout"><strong>나만 아는 맛집이 있나요?</strong><p>새 맛집부터 이전·폐업 소식까지<br/>여행자들과 나눠 주세요.</p><button onClick={()=>report()}>맛집 제보하기</button><Rice/></section>
 {(admin||pending>0)&&<section className="box tools"><h3><Settings2 size={19}/>{admin?'운영 관리':'나의 제보'}</h3><button onClick={()=>setModal('queue')}>{admin?'제보 검토':'처리 내역'} <strong>{pending}건 대기</strong></button>{admin&&<><button onClick={()=>setModal('import')}>시트에서 맛집 업데이트</button><button onClick={()=>report('공지')}>공지 작성</button></>}</section>}
 {page!=='creators'&&<section className="box byauthor"><div className="sidehead"><h3><Yt size={22}/>유튜버별 맛집</h3><button onClick={()=>go('creators')}>전체보기</button></div>
 {creators.slice(0,5).map(c=><button className="person" key={c} onClick={()=>discover(c)}><Avatar name={c}/><span>{c}</span><b>{places.filter(p=>listOf(p.creator).includes(c)).length}곳</b></button>)}</section>}
 <button className="lucky secondary" onClick={()=>{const options=(items.length?items:places).filter(p=>!['임시휴업','폐업'].includes(p.status));if(options.length)details(options[Math.floor(Math.random()*options.length)]);else notify('영업 상태를 확인할 수 있는 가게가 없어요.')}}><Shuffle size={18}/>오늘의 랜덤 맛집</button>
 </aside>
 </div></main>
 <footer className="shell"><Brand/><span>매장 정보와 영업시간은 방문 전 다시 확인해 주세요.</span>
 <a className="legacyLink" href="/privacy">개인정보 처리방침</a>
 {!member||state.provider==='legacy'?<a className="legacyLink" href={member?logoutURL:loginURL} target="_top">{member?'기존 계정 로그아웃':'기존 계정 · 운영자 접속'}</a>:<button className="legacyLink" onClick={()=>setModal('account')}>내 계정</button>}<button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><ChevronsUp size={17}/>맨 위로</button></footer>
 {modal==='account'&&ready&&<Account state={state} page={page} close={close} saved={viewSaved} activity={()=>setModal('queue')} logoutURL={logoutURL}/>}
 {modal==='detail'&&place&&<Detail key={place.id} {...boardProps} p={place} close={close} toggle={()=>toggle(place)} discover={discover}/>}
 {modal==='detail'&&!place&&ready&&<Modal title="맛집을 찾지 못했어요" onClose={close}><div className="body">목록에서 다시 선택해 주세요.</div></Modal>}
 {modal==='notice'&&notice&&<Modal title="공지사항" onClose={close}><div className="body noticeDetail"><Chip text={notice.type}/> <time>{fmt(notice.date)}</time><h2>{notice.title}</h2><p>{notice.text}</p>
 {notice.targets.map(t=><button key={t} onClick={()=>detailsFromId(t)}><MapPin size={15}/>{places.find(p=>p.id===t)?.name}</button>)}
 {notice.id==='views'&&<button className="mainbtn" onClick={()=>{go('map');order('조회순');setTimeout(scroll,100)}}>조회순으로 보기</button>}
 {notice.id==='google'&&<button className="mainbtn" onClick={()=>setModal('account')}>{member?'내 계정':'Google 로그인'}</button>}
 {notice.id==='anonymous'&&<button className="mainbtn" onClick={()=>go('community')}>커뮤니티 열기</button>}
 {notice.id==='channels'&&<button className="mainbtn" onClick={()=>go('creators')}>유튜버별 맛집 열기</button>}
 {notice.id==='launch-report'&&<button className="mainbtn" onClick={()=>report()}>맛집 제보하기</button>}</div></Modal>}
 {modal==='report'&&<Report key={kind+(editing?.id||id)} {...boardProps} p={editing?places.find(v=>v.id===editing.target):place} entry={editing} initial={kind} close={closeForm}/>}
 {modal==='queue'&&<ReviewQueue {...boardProps} close={close}/>}
 {modal==='import'&&admin&&<SheetImport {...boardProps} close={close}/>}
 {(modal==='date'||modal==='more')&&<Modal title={modal==='date'?'날짜 선택':'상세 필터'} onClose={close}>
 <div className="body stack">{modal==='date'?<>
 <div className="pills">{[['published','영상 게시일'],['visit','방문일'],['updated','반영일']].map(([key,val])=><button key={key} className={draft.date===key?'on':''} onClick={()=>edit({...draft,date:key})}>{val}</button>)}</div>
 <div className="row"><label>시작일<input type="date" value={draft.from} max={draft.to||undefined} onChange={e=>edit({...draft,from:e.target.value})}/></label><label>종료일<input type="date" min={draft.from||undefined} value={draft.to} onChange={e=>edit({...draft,to:e.target.value})}/></label></div>
 <div className="pills">{unique(places.map(p=>p[draft.date as 'published'|'visit'|'updated'].slice(0,4))).sort().reverse().map(yr=><button key={yr} className={draft.from===yr+'-01-01'&&draft.to===yr+'-12-31'?'on':''} onClick={()=>edit({...draft,from:yr+'-01-01',to:yr+'-12-31'})}>{yr}년</button>)}</div>
 <p className="hint">{draft.date==='visit'?'유튜버가 실제로 방문한 날짜가 확인된 가게만 표시합니다.':draft.date==='published'?'영상이 유튜브에 공개된 날입니다. 실제 방문일과 다를 수 있어요.':'맛집이 등록되거나 정보가 변경된 날입니다.'} 날짜가 확인된 곳은 {places.filter(p=>p[draft.date as 'published'|'visit'|'updated']).length}곳입니다.</p></>:<>
 <strong>매장 상태</strong><div className="pills">{['',...statuses,'미확인'].map(s=><button className={draft.condition===s?'on':''} key={s} onClick={()=>edit({...draft,condition:s})}>{s||'전체'}</button>)}</div>
 <label className="inline"><input type="checkbox" checked={draft.watch} onChange={e=>edit({...draft,watch:e.target.checked})}/>영상 바로가기가 있는 곳만 보기</label></>}
 <div className="row"><button className="secondary" onClick={()=>{change(modal==='date'?{from:'',to:''}:{condition:'',watch:false});close()}}>초기화</button><button className="mainbtn" disabled={modal==='date'&&!!draft.to&&draft.from>draft.to} onClick={()=>{set(draft);close()}}>적용하기</button></div>
 </div></Modal>}
 {toast&&<div className="toast" role="status" popover="manual" ref={el=>{if(el&&!el.matches(":popover-open"))el.showPopover()}}>{toast}</div>}
 </>
}
