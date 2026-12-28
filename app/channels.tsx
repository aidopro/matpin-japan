'use client'

import {MapPin,RefreshCw} from 'lucide-react'
import {Yt} from './ui'
import channels from '@/lib/channels.json'
import {listOf,type Place} from '@/lib/catalog'

function lookup(name:string){
  return Object.hasOwn(channels,name)?channels[name as keyof typeof channels]:undefined
}
function channelLabel(name:string) {
  const channel=lookup(name)
  if(!channel)return ''
  if(name==='마츠시게')return '미친맛집 · '+channel.title
  if(name==='또간집'||name==='마츠다 부장')return channel.title
  return channel.handle
}
export function Avatar({name}:{name:string}){
  const channel=lookup(name)
  return channel?<img className="channelAvatar" src={'/channels/'+channel.asset+'-avatar.jpg'} loading="lazy" alt="" width="52" height="52"/>:<span className="avatarFallback"><Yt/></span>
}
export function ChannelCards({creators,places,discover}:{creators:string[];places:Place[];discover:(value:string)=>void}){
 return <>
  <div className="heading"><h2>유튜버별 맛집<span className="qty">{creators.length}</span></h2></div>
  <p className="intro">배너를 누르면 유튜브 채널이 열려요. 맛집 수를 누르면 방문한 가게를 볼 수 있어요.</p>
  <div className="creators">{creators.map((name,index)=>{
   const selected=places.filter(p=>listOf(p.creator).includes(name))
   const areas=[...new Set(selected.map(p=>p.region))]
   const channel=lookup(name)
   return <article className="channelCard" key={name}>
     {channel?<a className="channelLink" href={channel.channel} target="_blank" rel="noopener noreferrer" aria-label={name+' · '+channel.title+' 유튜브 채널 새 탭에서 열기'}>
       <img className="channelBanner" alt={channel.title+' 채널 배너'} src={'/channels/'+channel.asset+'-banner.jpg'} width="1138" height="188" loading={index<6?'eager':'lazy'}/>
       <div className="channelBio">
        <Avatar name={name}/>
        <div className="channelId"><h3>{name}</h3><span>{channelLabel(name)}</span></div>
        <span className="channelBtn"><Yt size={18}/>채널 보기</span>
       </div>
     </a>:<div className="channelBio"><Avatar name={name}/><h3>{name}</h3></div>}
     <button className="channelEats" aria-label={name+' 맛집 '+selected.length+'곳 보기'} onClick={()=>discover(name)}>
      <MapPin size={16}/><span>{areas.join(' · ')}</span><b>맛집 {selected.length}곳</b>
     </button>
   </article>
  })}</div>
 </>
}
export function DoproList(){
 return <a className="doproList" href="https://maps.app.goo.gl/bWLmZ98hv1rGybZCA?g_st=i" target="_blank" rel="noopener noreferrer" aria-label="유투버 일본맛집(ver26.12) · Dopro 상시 업데이트 목록 구글 지도에서 열기">
  <div className="shell listInner">
    <img src="/google-maps.png" alt="" width="25" height="25"/>
    <div className="listName"><strong>유투버 일본맛집</strong><span>(ver26.12) · Dopro</span></div>
    <span className="listLive"><RefreshCw size={13}/>상시 업데이트</span>
    <span className="openMaps">구글 지도<span>에서</span> 열기</span>
  </div>
 </a>
}
