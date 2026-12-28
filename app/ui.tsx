'use client'
import {useRef,useEffect,useState,useId,type ReactNode} from 'react'
import {Eye,X,ChevronDown,Check,MapPin,Bookmark,Search,RotateCw,CalendarDays} from 'lucide-react'
import {fmt,mapped,listOf,videoId,type Place,type Notice} from '@/lib/catalog'

export function Yt({size=18}:{size?:number}){
 return <svg aria-hidden="true" viewBox="0 0 24 18" width={size} height={size*.75}><rect x="0" y="1" width="24" height="16" rx="5.2" fill="#ff2424"/><path d="M9.8 5 16.5 9 9.8 13Z" fill="#fff"/></svg>
}
export function Brand(){
 return <span className="brand"><img src="/favicon.svg" width="42" height="45" alt=""/><span>맛핀<span>재팬</span></span></span>
}
export function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}){
 const dialog=useRef<HTMLDialogElement>(null)
 const id=useId()
 useEffect(()=>{const d=dialog.current;if(!d)return;d.showModal();const orig=document.body.style.overflow;document.body.style.overflow='hidden';return ()=>{d.close();document.body.style.overflow=orig}},[])
 return <dialog aria-labelledby={id} className={wide?'wide':''} ref={dialog} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}}><div className="modalWrap"><header><h2 id={id}>{title}</h2><button className="iconbtn" aria-label="닫기" onClick={onClose}><X/></button></header>{children}</div></dialog>
}
export function Dropdown({label,icon,value,options,choose,simple=false}:{label:string;icon?:ReactNode;value:string;options:string[];choose:(v:string)=>void;simple?:boolean}) {
 const [open,set]=useState(false)
 const box=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(!open)return;function out(e:PointerEvent){if(!box.current?.contains(e.target as Node))set(false)}document.addEventListener('pointerdown',out);return ()=>document.removeEventListener('pointerdown',out)},[open])
 return <div className={'dropdown'+(simple?' simple':'')} ref={box} onKeyDown={e=>{if(e.key==='Escape')set(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))set(false)}}>
 <button className={'filter'+(value&&!simple?' active':'')} aria-expanded={open} aria-label={label+(value?' '+value:'')} onClick={()=>set(!open)}>{icon}<span>{value||label}</span><ChevronDown size={16}/></button>
 {open&&<div className="menu">{(simple?options:['',...options]).map(o=><button className={value===o?'checked':''} key={o} onClick={()=>{choose(o);set(false)}}>{o||'전체'}{value===o&&<Check size={16}/>}</button>)}</div>}</div>
}
export function Chip({text}:{text:string}){
 const color=['신규','새 맛집','추가','폐업','공지'].includes(text)?'red':['영상','영상 추가','질문','이전','변경'].includes(text)?'blue':['방문 후기','영업 확인','리뉴얼','여행 팁'].includes(text)?'green':'gray'
 return <span className={'chip '+color}>{text}</span>
}
export function NoticeItem({n,open,full=false}:{n:Notice;open:()=>void;full?:boolean}){
 return <button className="noticeItem" onClick={open}><Chip text={n.type}/><span>{n.title}</span><time>{fmt(n.date).slice(full?0:5)}</time></button>
}
export function Rice(){
 return <svg width="123" viewBox="0 0 138 132" fill="none" aria-hidden="true">
 <g strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
 <path d="M111 33 118 9M121 37l12-10M103 27l-1-12" stroke="#ef6050" strokeWidth="4"/>
 <ellipse cx="74" cy="115" rx="56" ry="8" fill="#f9d1b6"/>
 <g transform="rotate(9 76 78)" stroke="#462a23">
 <path d="M47 71S21 73 16 59c-5-16 10-16 15-8l20 6M106 73c18 15 24-6 22-10-4-11-11-5-13-2l-9 2" fill="white"/>
 <path d="M53 95 50 112q-1 6-9 7c-8 0-11-5-5-10l7-12M95 95l11 9q5 4 11 1c5-5 0-12-7-13l-8-8" fill="#473833"/>
 <path d="M48 34Q64 5 86 29Q104 45 117 82Q126 109 98 109H43Q16 108 24 84Q33 54 48 34" fill="#fffef4"/>
 <path d="M46 40Q66 16 91 38L85 27Q64 7 46 40" fill="#f34336" stroke="none"/>
 <path d="M39 47Q63 25 99 44l-7-10Q62 15 43 39Z" fill="#fa5540"/>
 <path d="m91 33 10-18 5 4-2 12 12-6 3 7-18 11Z" fill="#fa5540"/>
 <ellipse cx="47" cy="72" rx="8" ry="4.5" fill="#ffb4a6" stroke="none"/><ellipse cx="94" cy="72" rx="8" ry="4.5" fill="#ffb4a6" stroke="none"/>
 <path d="M52 60q2-6 6 0M82 60q4-6 7 0M64 66q7 5 13 0-2 15-8 10-4-2-5-10" fill="#ff8378"/>
 <path d="m54 107 2-17q0-7 5-7h20q5 0 5 5l1 20Z" fill="#334f44"/><path d="m107 74 1 3M33 88l-1 4m70 4 2 3M65 52l1-2" stroke="#d8c7ac"/>
 </g><path d="m17 64-9-43M22 61l2-43" stroke="#58362b" strokeWidth="4"/><path d="M13 66q1-9 9-8 7 2 4 9-3 7-13-1" fill="white" stroke="#462a23"/></g></svg>
}
const pins=[['도쿄',83.8,42],['오사카',52.3,59.6],['후쿠오카',14.6,58],['교토',55.3,28],['고베',38.5,49.4]] as const
export function Hero({counts,region,choose,query,setQuery,search,updated,refresh,refreshing}:{counts:Record<string,number>;region:string;choose:(v:string)=>void;query:string;setQuery:(v:string)=>void;search:()=>void;updated:string;refresh:()=>void;refreshing:boolean}){
 return <section className="hero" aria-label="일본 맛집 지도">
 <div className="shell heroIn">
 <div className="heroCopy">
 <h1>유튜버가 다녀간<br/><strong>일본 맛집 지도<svg className="swash" viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true"><path d="M2 14Q120 -6 297 11Q300 16 290 15Q137 4 7 18Z" fill="#ffaf4a"/></svg><svg className="emph" viewBox="0 0 42 45" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="5" aria-hidden="true"><path d="m6 18 5-13m6 21L33 13m-9 25 14-1"/></svg></strong></h1>
 <form className="search" onSubmit={e=>{e.preventDefault();search()}}>
 <input aria-label="맛집 검색" placeholder="가게명, 음식, 유튜버로 검색" value={query} onChange={e=>setQuery(e.target.value)} maxLength={80}/>
 {query&&<button type="button" aria-label="검색어 지우기" className="iconbtn" onClick={()=>setQuery('')}><X size={18}/></button>}
 <button type="submit" aria-label="검색"><Search size={24} strokeWidth={2.5}/></button>
 </form>
 <div className="updated"><span>최근 업데이트</span> <time>{fmt(updated)}</time><button aria-label="최신 정보 새로고침" title="최신 정보 새로고침" disabled={refreshing} onClick={refresh}><RotateCw size={15} className={refreshing?'spin':''}/></button></div>
 </div>
 <div className="map" aria-label="도시별 맛집 선택">
 <img className="mapArt" src="/japan.webp" alt="후쿠오카에서 도쿄까지 일본의 성과 후지산, 라멘을 먹는 고양이가 그려진 일러스트 지도" fetchPriority="high"/>
 {pins.map(([city,x,y])=>{const count=counts[city]||0;return <button className={'placepin pin'+mapped.indexOf(city)+(region===city?' chosen':'')+(!count?' muted':'')} key={city} aria-pressed={region===city} aria-label={city+' 맛집 '+count+'곳'} onClick={()=>choose(region===city?'':city)} style={{left:x+'%',top:y+'%'}}>
 <span className="pinLabel">{city}<b>{count}</b></span>
 <svg viewBox="0 0 34 42" width="34" height="42" className="pinIcon" aria-hidden="true"><path d="M17 40S2 27 2 16a15 15 0 1 1 30 0C32 27 17 40 17 40Z" fill="#f44032" stroke="white" strokeWidth="2.4"/><circle cx="17" cy="16" r="5.9" fill="white"/></svg>
 </button>})}
 </div></div></section>
}
const fullNumber=new Intl.NumberFormat('ko-KR')
const smallNumber=new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:1,roundingMode:'trunc'})
export function ViewCount({count,id}:{count?:number;id?:string}){
 const number=count===undefined?'–':fullNumber.format(count)
 return <span id={id} className="viewBadge" title={count===undefined?'조회수 불러오는 중':'맛집 상세 조회 '+number+'회 · 같은 브라우저에서 30분에 한 번 집계'}>
   <Eye size={17} aria-hidden="true" strokeWidth={2.25}/>
   <span className="viewCaption">조회</span>
   <b className="viewExact">{number}</b>
   <b className="viewShort" aria-hidden="true">{count!==undefined&&count>=10000?smallNumber.format(count):number}</b>
 </span>
}
export function Restaurant({p,views,open,saved,toggle,idx}:{p:Place;views?:number;open:()=>void;saved:boolean;toggle:()=>void;idx:number}){
 const countId=useId()
 return <article className="restaurant">
 <button className="cardMain" onClick={open} aria-label={p.name+' 상세 보기'} aria-describedby={countId}>
 <span className="cover">
 <img loading={idx<3?'eager':'lazy'} src={'/food/'+p.image+'.webp'} alt="" />
 {p.creator&&<span className="videoBadge">{p.creator!=='다수 가이드'&&<Yt size={16}/>}{p.creator}</span>}
 <ViewCount id={countId} count={views}/>
 </span>
 <span className="cardText">
 <span className="spotMeta"><MapPin size={15}/>{p.region}<i/>{p.category}{p.status!=='미확인'&&<Chip text={p.status}/>}</span>
 <strong>{p.name}</strong>
 <span className="cardNote">{p.note||p.jp||p.address}</span>
 <span className="cardDate">{p.published?<><CalendarDays size={14}/>영상 {fmt(p.published)}</>:p.legacy?'2018년 방송':videoId(p.video)?'유튜브 영상':'유튜브 검색'}</span>
 </span>
 </button>
 <button className={'bookmark'+(saved?' saved':'')} aria-label={p.name+(saved?' 저장 해제':' 저장')} aria-pressed={saved} onClick={toggle}><Bookmark size={19} fill={saved?'currentColor':'none'}/></button>
 </article>
}
