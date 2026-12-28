'use client'

import {useState,useMemo,type FormEvent} from 'react'
import {Bookmark,MessageCircle,Heart,Copy,PenLine,MapPin,Check,Share2,Plus,Trash2,ChevronDown,FileSpreadsheet,ExternalLink} from 'lucide-react'
import {fmt,listOf,strip,dateKR,videoId,gmap,searchVideo,boards,kinds,statuses,categories,mapped,type Snapshot,type Entry,type Place,type Change} from '@/lib/catalog'
import {sheetDiff} from '@/lib/sheet'
import {Chip,Yt,Modal,Rice,ViewCount} from './ui'
import {Nickname,Pin} from './account'

export type Common={state:Snapshot;revise:(e:Entry)=>void;post:(p:Record<string,unknown>,msg?:string)=>Promise<boolean>;busy:boolean;notify:(s:string)=>void;open:(id:string)=>void;report:(kind?:string,p?:Place)=>void}
type Popup=Common&{close:()=>void}
export const entryName=(e:Entry,state:Snapshot)=>e.data.name||state.places.find(p=>p.id===e.target)?.name||''
const ext={target:'_blank',rel:'noopener noreferrer'}
const dayFields:Record<string,string>={name:'가게명',jp:'현지 상호',address:'주소',creator:'유튜버',note:'메뉴 및 특징',region:'지역',category:'음식 종류',visit:'유튜버 방문일',published:'영상 게시일',when:'확인일',video:'영상'}
function Thread({e,c,inside=false}:{e:Entry;c:Common;inside?:boolean}){
 const {state,post,busy,open,revise}=c
 const [reply,start]=useState(false),[deleting,remove]=useState('')
 const comments=state.feed.filter(v=>v.kind==='댓글'&&v.target===e.id).reverse()
 const liked=state.liked.includes(e.id)
 const name=entryName(e,state)
 function controls(row:Entry){
   const board=boards.includes(row.kind)
   const canModerate=board&&(state.admin||(!row.editable&&row.mine))
   return <div className="threadControls">
    {row.editable&&<button type="button" onClick={()=>revise(row)}>{board?'수정 · 삭제':'수정 요청'}</button>}
    {canModerate&&<button type="button" className="erase" onClick={async()=>{
      if(deleting!==row.id)remove(row.id)
      else if(await post({action:'hide',target:row.id,version:row.version,moderate:true},'삭제했습니다.'))remove('')
    }}>{deleting===row.id?'삭제 확인':state.admin?'운영자 삭제':'삭제'}</button>}
   </div>
 }
 function author(row:Entry){
  return <div className="byline"><b>{row.alias}</b>{row.mine&&<span className="mineTag">내 글</span>}
   <time>{fmt(dateKR(row.created))}</time>{row.edited&&<span>수정됨</span>}
   {row.data.when&&<span>{row.kind==='방문 후기'?'방문':'확인'} {fmt(row.data.when)}</span>}
  </div>
 }
 async function send(ev:FormEvent<HTMLFormElement>){
  ev.preventDefault()
  const el=ev.currentTarget
  const d=Object.fromEntries(new FormData(el))
  if(await post({...d,action:'submit',kind:'댓글',target:e.id},'댓글을 남겼어요.'))el.reset()
 }
 return <article className="thread">
   <div className="entryTop"><Chip text={e.kind}/>
    {!inside&&name&&<button onClick={()=>open(e.kind==='새 맛집'?e.id:e.target)}>{name}</button>}
    {controls(e)}
   </div>
   <p>{e.message}</p>{author(e)}
   <div className="postActions">
    <button aria-pressed={liked} disabled={busy} onClick={()=>post({action:'like',target:e.id,active:!liked})}><Heart size={16} fill={liked?'currentColor':'none'}/>공감 {e.likes}</button>
    <button aria-expanded={reply} onClick={()=>start(!reply)}><MessageCircle size={16}/>댓글 {comments.length}</button>
   </div>
   {reply&&<div className="reply">
     {comments.map(row=><div key={row.id}><div className="replyHead">{author(row)}{controls(row)}</div><p>{row.message}</p></div>)}
     <form className="replyForm" autoComplete="off" onSubmit={send}>
       <textarea name="message" aria-label="댓글 내용" required rows={2} placeholder="댓글을 남겨 주세요" maxLength={500}/>
       <div className="identityRow"><Nickname alias={state.alias}/><Pin/></div>
       <div className="replyFooter"><small>댓글은 공개돼요. 비밀번호는 수정과 삭제에 필요해요.</small><button className="mainbtn" disabled={busy||!state.alias}>댓글 등록</button></div>
     </form>
   </div>}
 </article>
}
export function Detail(c:Popup&{p:Place;toggle:()=>void;discover:(s:string)=>void}){
 const {state,p,notify,close,toggle,report,discover}=c
 const direct=!!videoId(p.video), saved=state.saved.includes(p.id)
 const chooOnly=['p12','p16'].includes(p.id)&&p.source==='유튜브'
 const twoVideos=p.id==='p74'&&p.source==='유튜브'
 const entries=state.feed.filter(e=>e.kind!=='댓글'&&(e.target===p.id||e.id===p.id))
 const [fallback,set]=useState('')
 async function copy(text:string){
   try{await navigator.clipboard.writeText(text);notify('복사했습니다.')}catch{set(text)}
 }
 return <Modal title="맛집 상세" onClose={close} wide>
 <div className="detail">
 <div className="detailHero"><img src={'/food/'+p.image+'.webp'} alt="메뉴 예시"/><ViewCount count={state.views[p.id]}/><small>AI 메뉴 예시</small></div>
 <div className="body">
 <div className="detailTools"><Chip text={p.status==='미확인'?'영업 여부 미확인':p.status}/>{p.checked&&<time>{fmt(p.checked)} 확인</time>}<div/>
 <button aria-label="맛집 링크 복사" className="iconbtn" onClick={()=>copy(window.location.origin+'/#p/'+p.id)}><Share2 size={19}/></button>
 <button className={'secondary'+(saved?' selected':'')} onClick={toggle}><Bookmark size={17} fill={saved?'currentColor':'none'}/>{saved?'저장됨':'저장'}</button></div>
 <h2>{p.name}</h2>{p.jp&&<p className="jp" lang="ja">{p.jp}</p>}
 <div className="spotMeta"><MapPin size={16}/>{p.region}<i/>{p.category}{p.legacy?' · 2018년 방송':''}</div>
 {p.note&&<p className="mnote">{p.note}</p>}
 {p.detail&&<p className="hint">{p.detail}</p>}
 <dl className="facts">
 {p.creator&&<><dt>소개</dt><dd>{listOf(p.creator).map(a=><button className="creatorbtn" key={a} onClick={()=>discover(a)}>{a==='다수 가이드'?null:<Yt size={16}/>}{a}</button>)}</dd></>}
 <dt>주소</dt><dd><button className="copy" onClick={()=>copy(p.address)} title="주소 복사">{p.address} <Copy size={15}/></button></dd>
 <dt>영상 게시일</dt><dd>{fmt(p.published)}{p.source==='공식 클립'?' · 공식 클립':p.source==='재방문 영상'?' · 재방문 영상':p.source==='원본 목록'?' · 원본 목록 링크':''}</dd>
 <dt>방문일</dt><dd>{fmt(p.visit)}</dd>
 </dl>
 {fallback&&<input aria-label="직접 복사" readOnly value={fallback} onFocus={e=>e.target.select()}/>}
 <div className="row links"><a className="secondary" href={p.video||searchVideo(p)} {...ext}><Yt size={21}/>{direct?p.source==='공식 클립'?'공식 클립 보기':chooOnly?'추성훈 영상':twoVideos?'또간집 영상':'유튜브 영상':'유튜브 검색'}</a>
 <a className="secondary" href={gmap(p)} {...ext}><MapPin size={19} color="#18885a"/>구글 지도</a></div>
 {chooOnly&&<a className="extraLink" href={searchVideo({...p,creator:'쯔양'})} {...ext}><Yt size={16}/>쯔양 영상 검색</a>}
 {p.extra&&<a className="extraLink" href={p.extra} {...ext}><Yt size={16}/>{twoVideos?'성시경·마츠시게 공식 클립 · 2025.07.10':'기존 유튜브 영상'}</a>}
 {!direct&&<p className="hint">당시 영상 링크가 확인되지 않아 유튜브 검색으로 연결합니다. <button className="txtLink" onClick={()=>report('영상 추가',p)}>영상 제보하기</button></p>}
 <p className="fineprint">정보 반영 {fmt(p.updated)} · 영업시간과 가격은 방문 전에 다시 확인해 주세요.</p>
 <div className="row"><button className="secondary" onClick={()=>report('정보 수정',p)}>변경 사항 제보</button><button className="mainbtn" onClick={()=>report('방문 후기',p)}><PenLine size={16}/>후기 작성</button></div>
 <h3 className="reviews">여행자 소식 {entries.length}</h3>
 {entries.map(e=><Thread key={e.id} e={e} c={c} inside/>)}{!entries.length&&<p className="hint">방금 다녀오셨나요? 메뉴나 대기 시간을 알려주세요.</p>}
 </div></div></Modal>
}
function SpotSelect({places,initial,required}:{places:Place[];initial?:Place;required:boolean}){
 const [value,set]=useState(initial?.id||'')
 return <label>맛집 선택{required?' *':''}<select name="target" value={value} onChange={e=>set(e.target.value)} required={required}><option value="">가게를 선택하세요</option>{[...places].sort((a,b)=>(a.region+a.name).localeCompare(b.region+b.name,'ko')).map(p=><option key={p.id} value={p.id}>[{p.region}] {p.name}</option>)}</select></label>
}
export function Report(c:Popup&{p?:Place;initial:string;entry:Entry|null}){
 const {initial,state,close,post,busy,p,entry}=c
 const [kind,set]=useState(initial)
 const [removing,confirm]=useState(false)
 const add=kind==='새 맛집',modify=kind==='정보 수정',news=kind==='공지',board=boards.includes(kind)
 const comment=kind==='댓글'
 const when=kind==='방문 후기'||statuses.includes(kind)
 const approvedReport=!!entry&&!board&&entry.state==='approved'
 const fixed=!!entry&&(entry.state==='approved'||!!entry.revisionOf)
 const options=news?['공지']:board?boards.filter(v=>v!=='댓글'):kinds.filter(v=>v!=='방문 후기')
 const fields=entry?.data||{}
 const typeName=comment?'댓글':board?'글':'제보'
 const title=removing?(board?typeName+' 삭제':'제보 취소'):entry?typeName+(approvedReport?' 수정 요청':' 수정'):news?'공지 작성':board?'커뮤니티 글쓰기':'맛집 제보'
 async function submit(ev:FormEvent<HTMLFormElement>){
  ev.preventDefault()
  const form=ev.currentTarget
  const {pin,target,message,...data}=Object.fromEntries(new FormData(form))
  let ok=false
  if(removing&&entry){
    ok=await post({action:'hide',target:entry.id,version:entry.version,pin},board?'삭제했습니다.':'제보를 취소했어요.')
  }else{
    const label=entry?(board?'수정했습니다.':'수정안을 접수했어요. 검토 후 반영됩니다.'):news?'공지를 등록했습니다.':board?'커뮤니티에 글을 올렸어요.':'제보를 접수했어요. 내 활동에서 확인해 주세요.'
    ok=await post({action:entry?'edit':'submit',entry:entry?.id,version:entry?.version,target:fixed?entry?.target:target,kind,pin,message,data},label)
  }
  if(ok)close()
  else if(entry){
    const pinInput=form.elements.namedItem('pin') as HTMLInputElement|null
    if(pinInput){pinInput.value='';pinInput.focus()}
  }
 }
 return <Modal title={title} onClose={close}>
 <form className="body stack posting" onSubmit={submit} autoComplete="off">
 {entry&&<div className="editingHead"><Chip text={kind}/><b>{p?.name||entry.data.name||entry.alias}</b></div>}
 {removing&&<p className="confirmText">{board?comment?'이 댓글을 삭제할까요?':'이 글과 달린 댓글을 삭제할까요?':'이 제보를 취소할까요?'}<span>{entry?.message}</span></p>}
 <fieldset hidden={removing} disabled={removing} className="writeFields">
 {!entry&&!news&&<div className="pills">{options.map(t=><button type="button" className={kind===t?'on':''} key={t} onClick={()=>set(t)}>{t}</button>)}</div>}
 {!fixed&&!add&&!news&&<SpotSelect places={state.places} initial={p} required={!board||kind==='방문 후기'}/>}
 {news&&<label>공지 제목 *<input required maxLength={100} name="title" placeholder="어떤 소식을 전할까요?"/></label>}
 {when&&<label>{kind==='방문 후기'?'방문일':'정보를 확인한 날짜'} *<input name="when" type="date" required max={dateKR()} defaultValue={fields.when||dateKR()}/></label>}
 {modify&&<p className="hint">변경할 항목만 입력해 주세요. 빈 항목은 기존 정보를 유지합니다.</p>}
 {(add||modify)&&<>
 <div className="row"><label>지역 {add&&'*'}<input name="region" list="cities" required={add} maxLength={35} defaultValue={fields.region} placeholder="도쿄"/><datalist id="cities">{mapped.map(c=><option key={c} value={c}/>)}</datalist></label>
 <label>음식 종류 {add&&'*'}<select name="category" required={add} defaultValue={fields.category||''}><option value="">선택</option>{categories.map(t=><option key={t}>{t}</option>)}</select></label></div>
 <label>가게명 {add&&'*'}<input name="name" maxLength={120} required={add} defaultValue={fields.name} placeholder="한글로 입력하세요"/></label>
 <label>일본어 상호<input name="jp" maxLength={120} defaultValue={fields.jp} placeholder="현지 간판에 적힌 이름"/></label></>}
 {(add||modify||kind==='이전')&&<label>{kind==='이전'?'새 주소 *':'주소'+(add?' *':'')}<input name="address" maxLength={240} required={!modify} defaultValue={fields.address} placeholder="구글 지도에서 복사한 주소"/></label>}
 {(add||modify)&&<label>대표 메뉴와 특징<input maxLength={350} name="note" defaultValue={fields.note} placeholder="예) 진한 돈코츠 라멘, 현금만 가능"/></label>}
 {(add||modify||kind==='영상 추가')&&<>
 <label>소개한 유튜버<input name="creator" maxLength={100} defaultValue={fields.creator} placeholder="여러 명이면 · 로 구분해 주세요"/></label>
 <label>유튜브 영상 {kind==='영상 추가'?'*':''}<input type="url" name="video" maxLength={600} required={kind==='영상 추가'} defaultValue={fields.video} placeholder="https://youtu.be/…"/></label>
 <div className="row"><label>영상 게시일<input type="date" name="published" max={dateKR()} defaultValue={fields.published}/></label><label>유튜버 방문일<input type="date" name="visit" max={dateKR()} defaultValue={fields.visit}/></label></div></>}
 <label>{news||board?'내용':'제보 내용'} *<textarea name="message" rows={comment?3:4} required minLength={comment?1:2} maxLength={comment?500:900} defaultValue={entry?.message} placeholder={news?'공지할 내용을 적어 주세요.':board?'메뉴나 대기 시간, 궁금한 점을 나눠 주세요.':'어떤 점을 확인하셨나요? 관련 안내나 출처가 있다면 함께 적어 주세요.'}/></label>
 </fieldset>
 {!news&&<div className="identityRow"><Nickname alias={entry?.alias||state.alias}/><Pin editing={!!entry}/></div>}
 {!removing&&<p className="hint">{board||news?'닉네임과 내용은 공개됩니다. 개인정보는 적지 마세요.':'닉네임과 제보 내용은 운영자 검토 후 공개됩니다.'}{!news&&!entry&&' 수정할 때 이 비밀번호가 필요해요. 잊어버리면 찾을 수 없어요.'}{approvedReport&&' 검토가 끝날 때까지 기존 정보가 유지됩니다.'}</p>}
 <div className="submitRow">
 {entry&&!approvedReport&&<button type="button" className="secondary" onClick={()=>confirm(v=>!v)}>{removing?'돌아가기':board?'삭제':'제보 취소'}</button>}
 <button type="submit" className="mainbtn" disabled={busy||(!state.alias&&!news)}>{busy?'처리 중…':removing?(board?'삭제 확인':'제보 취소 확인'):entry?(board?'수정 완료':'수정 요청 보내기'):news?'공지 등록':board?'글 올리기':'제보 보내기'}</button>
 </div>
 {!news&&<p className="dataUse">도배 방지를 위해 접속 IP를 변환한 값으로 최대 10분간 요청 횟수를 확인해요. IP 원문은 저장하지 않아요.</p>}
 </form></Modal>
}
export function Board(c:Common&{board:string;group:(s:string)=>void;queue:()=>void}){
 const {state,board,group,report,queue}=c
 const shown=state.feed.filter(e=>e.kind!=='댓글'&&(board==='전체'||e.kind===board||(board==='맛집 제보'&&!boards.includes(e.kind))))
 return <><div className="heading"><h2>커뮤니티</h2><button className="mainbtn" onClick={()=>report(board==='맛집 제보'?'새 맛집':board==='전체'?'방문 후기':board)}><PenLine size={17}/>{board==='맛집 제보'?'제보하기':'글쓰기'}</button></div>
 <div className="visitorIntro"><Nickname alias={state.alias}/><p>가입 없이 글을 남겨 보세요. <br/>수정할 때는 글마다 정한 숫자 4자리가 필요해요.</p><button onClick={queue}>내 활동</button></div>
 <div className="pills boardTabs">{['전체','방문 후기','질문','여행 팁','맛집 제보'].map(t=><button className={board===t?'on':''} onClick={()=>group(t)} key={t}>{t}</button>)}</div>
 {shown.length?shown.map(e=><Thread key={e.id} e={e} c={c}/>):<div className="empty"><Rice/><strong>첫 이야기를 기다리고 있어요</strong><p>일본 여행 중 기억에 남은 한 끼가 있나요?</p><button className="secondary" onClick={()=>report(board==='맛집 제보'?'새 맛집':board==='전체'?'방문 후기':board)}>첫 {board==='맛집 제보'?'제보 보내기':'글 남기기'}</button></div>}
 <p className="dataUse">글과 댓글은 모두에게 공개됩니다. 도배 방지를 위해 접속 IP를 변환한 값으로 최대 10분간 요청 횟수를 확인해요.</p></>
}
export function ReviewQueue(c:Popup){
 const {state,post,busy,close,revise,report}=c
 const mine=state.feed.filter(e=>e.mine&&boards.includes(e.kind))
 const pending=state.queue.filter(e=>e.state==='pending'&&(state.admin||e.mine)).length
 const [section,setSection]=useState(state.admin?'제보 검토':pending||!mine.length?'내 제보':mine[0].kind==='댓글'?'내 댓글':'내 글')
 const manage=section==='제보 검토'&&state.admin
 const sections=[...(state.admin?['제보 검토']:[]),'내 제보','내 글','내 댓글']
 const reviewed=state.feed.filter(e=>!boards.includes(e.kind)&&(manage||e.mine))
 const submissions=[...state.queue.filter(e=>manage||e.mine),...reviewed].sort((a,b)=>Number(b.state==='pending')-Number(a.state==='pending')||b.created-a.created)
 const entries=section==='내 글'?mine.filter(e=>e.kind!=='댓글'):section==='내 댓글'?mine.filter(e=>e.kind==='댓글'):submissions
 return <Modal title={state.admin?'내 활동과 제보 관리':'내 활동'} onClose={close}><div className="body stack activityPanel">
 <Nickname alias={state.alias}/>
 <p className="hint">{state.member?'이 계정으로 쓴 글과 제보예요. 비회원으로 쓴 글은 로그아웃한 뒤 작성한 브라우저에서 확인하세요.':'이 브라우저에서 쓴 글과 제보가 표시돼요. 사이트 데이터를 지우면 내 활동과 저장 목록에 다시 접근할 수 없어요.'}</p>
 <div className="pills">{sections.map(tab=><button className={section===tab?'on':''} key={tab} onClick={()=>setSection(tab)}>{tab}{(state.admin?tab==='제보 검토':tab==='내 제보')&&pending>0?' '+pending:''}</button>)}</div>
 {!entries.length&&<div className="nothing"><MessageCircle size={27}/><p>{manage?'접수된 제보가 없어요.':section==='내 제보'?'아직 제보한 내용이 없어요.':section==='내 글'?'아직 작성한 글이 없어요.':'아직 작성한 댓글이 없어요.'}</p>
 {!manage&&section!=='내 댓글'&&<button className="secondary" onClick={()=>report(section==='내 제보'?'새 맛집':'방문 후기')}>{section==='내 제보'?'맛집 제보하기':'글쓰기'}</button>}</div>}
 {entries.map(e=>{
   const board=boards.includes(e.kind)
   return <article className="queueItem" key={e.id}>
    <div className="entryTop"><Chip text={e.kind}/><b>{entryName(e,state)}</b>
     {!board&&<span>{e.revisionOf?'수정안 · ':''}{e.state==='pending'?'검토 중':e.state==='approved'?'반영 완료':'미반영'}</span>}
    </div>
    <div className="byline">{e.alias} · {fmt(dateKR(e.created))}{e.edited?' · 수정됨':''}</div><p>{e.message}</p>
    {Object.entries(e.data).map(([k,v])=><p className="hint" key={k}>{dayFields[k]||k}　{k==='video'?<a href={String(v)} {...ext}>유튜브 영상 확인</a>:String(v)}</p>)}
    {e.mine&&e.editable&&<button className="editLink" onClick={()=>revise(e)}><PenLine size={15}/>{board?'수정 · 삭제':e.state==='approved'?'수정 요청':'수정 · 취소'}</button>}
    {manage&&e.state==='pending'&&<div className="row">
    <button className="secondary" disabled={busy} onClick={()=>post({action:'reject',target:e.id,version:e.version},'미반영 처리했습니다.')}>미반영</button>
    <button className="mainbtn" disabled={busy} onClick={()=>post({action:'approve',target:e.id,version:e.version},'저장소와 공지에 반영했습니다.')}>승인 및 반영</button></div>}
   </article>
 })}
 </div></Modal>
}
export function SheetImport({state,close,post,busy}:Popup){
 const [raw,set]=useState('')
 const diff=useMemo(()=>{
 if(!raw.trim())return null
 try{return sheetDiff(raw,state.places,dateKR())}catch(e){return (e as Error).message}
 },[raw,state.places])
 const valid=diff&&typeof diff!=='string'?diff:null
 const expected=valid?valid.changed.length+valid.added.length:0
 return <Modal title="시트에서 맛집 업데이트" onClose={close}><div className="body stack">
 <a className="extraLink" href={state.sourceURL} {...ext}><FileSpreadsheet size={18}/>원본 Google 시트 열기<ExternalLink size={15}/></a>
 <p>시트의 A~H열을 복사해 붙여넣거나 CSV 파일을 선택하세요. 지역과 가게명이 같으면 변경된 정보를 반영하고 나머지는 신규 등록합니다.</p>
 <p className="hint">원본 시트와 자동 동기화되지 않습니다. 누락된 행은 삭제하지 않으며, 기존 영상 링크는 검색 링크로 덮어쓰지 않습니다. 이름이 바뀐 가게는 정보 수정으로 처리해 주세요.</p>
 <input aria-label="CSV 가져오기" type="file" accept=".csv,.tsv,text/csv" onChange={async e=>{const f=e.target.files?.[0];if(f)set(await f.text())}}/>
 <textarea aria-label="원본 시트 붙여넣기" rows={5} placeholder="Region, Category, Name_KO, Name_JP, Creator, Address, Note, YouTube_Link" value={raw} onChange={e=>set(e.target.value)}/>
 {typeof diff==='string'&&<p className="error">{diff}</p>}
 {valid&&<><strong>총 {valid.rows}행 · 추가 {valid.added.length}곳 · 변경 {valid.changed.length}곳</strong>
 {valid.added.map(p=><div key={p.id}><Chip text="신규"/> {p.region} · {p.name}<p>{p.address} {p.creator} {p.note}</p></div>)}
 {valid.changed.map(p=>{const prev=state.places.find(v=>v.id===p.id)!;return <div key={p.id}><Chip text="변경"/> {p.region} · {p.name}
 {Object.keys(dayFields).filter(k=>p[k as keyof Place]!==prev[k as keyof Place]).map(k=><p key={k}>{dayFields[k]}　{String(p[k as keyof Place]||'미확인')}</p>)}</div>})}</>}
 <button className="mainbtn" disabled={busy||expected===0} onClick={async()=>{if(await post({action:'import',raw,expected},expected+'곳을 반영했습니다.'))close()}}>목록과 공지에 {expected}곳 반영</button>
 </div></Modal>
}
