import seed from './places.json'

export const startDay = '2026-12-28'
export const mapped = ['도쿄','오사카','후쿠오카','교토','고베']
export const categories = ['고기·구이','면류','해산물·스시','이자카야·꼬치','돈카츠·양식','오코노미·쿠시카츠','디저트·카페','중식·철판','기타']
export const statuses = ['영업 확인','임시휴업','폐업','이전','리뉴얼']
export const kinds = ['새 맛집',...statuses, '정보 수정','영상 추가','방문 후기']
export const boards = ['방문 후기','질문','여행 팁','댓글']
export const dateKR=(time=Date.now())=>new Date(time+32400000).toISOString().slice(0,10)
export const fmt=(s?:string)=>s?.replaceAll('-','.') || '미확인'
export const strip=(s:string)=>s.toLowerCase().replace(/[\s·.()／/\-]/g,'')
export const listOf=(s:string)=>s.split('·').map(t=>t.trim()).filter(Boolean)
export function videoId(url:string) {
  try {
    const u=new URL(url)
    if(u.protocol!=='https:'||u.username||u.password||u.port) return ''
    const v=u.hostname==='youtu.be'?u.pathname.slice(1):
    ['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)?(u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1]):''
    return /^[\w-]{11}$/.test(v||'') ? v! : ''
  }catch{return ''}
}
export function normalizeVideo(link:string) {
  const id=videoId(link)
  if(id) return 'https://www.youtube.com/watch?v='+id
  try{
    const u=new URL(link)
    if(['https://www.youtube.com','https://youtube.com','https://m.youtube.com'].includes(u.origin)&&u.pathname==='/results'&&u.searchParams.get('search_query'))return 'https://www.youtube.com/results?search_query='+encodeURIComponent(u.searchParams.get('search_query')!)
  }catch{}
  return ''
}
export function searchVideo(p:Pick<Place,'creator'|'name'|'region'>){
  return 'https://www.youtube.com/results?search_query='+encodeURIComponent([p.creator==='다수 가이드'?'':p.creator,p.region,p.name].join(' ').trim())
}
export const gmap=(p:Pick<Place,'jp'|'name'|'address'>)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.jp||p.name)+' '+p.address.replace(/〒\d{3}-\d{4}\s*/, ''))
export type Place={
  id:string;name:string;jp:string;region:string;category:string;creator:string;address:string;note:string;
  video:string;published:string;visit:string;status:string;checked:string;updated:string;image:number;
  source:string;extra?:string;legacy?:boolean;detail?:string
}
export type Change=Partial<Place>&{title?:string;when?:string;places?:Place[];subtitle?:string}
export type Entry={id:string;version:number;editable:boolean;edited:number|null;revisionOf:string|null;kind:string;target:string;alias:string;message:string;data:Change;state:string;created:number;reviewed:number|null;mine:boolean;likes:number}
export type Notice={id:string;type:string;title:string;text:string;date:string;targets:string[]}
export type Provider='google'
export type Snapshot={views:Record<string,number>;provider:Provider|'legacy'|null;providers:Record<Provider,boolean>;alias:string;places:Place[];notices:Notice[];updated:string;feed:Entry[];queue:Entry[];saved:string[];liked:string[];admin:boolean;member:boolean;sourceURL?:string}
export const picture=(cat:string)=>[5,1,3,7,6,4,18,16,32][categories.indexOf(cat)]||32
export const initial=seed as Place[]
export const allDates=(p:Place)=>[p.published,p.visit].filter(Boolean)
export function createPlace(id:string,p:Change,day:string):Place{
  const {region='',name='',jp='',creator='',address='',note='',category='기타',published='',visit='',video='',source='제보'}=p
  const base={region,name,jp,creator,address,note,category,video,published,visit,source}
  return {...base,id,video:video||searchVideo(base),status:'미확인',checked:'',updated:day,image:picture(category)}
}
export function currentCatalog(events:Entry[]){
  const places=new Map(initial.map(p=>[p.id,p]))
  const count=initial.filter(p=>videoId(p.video)).length
  const notices:Notice[]=[
    {id:'views',type:'안내',title:'많이 본 맛집을 조회순으로 찾아보세요',text:'사진 위 숫자는 맛핀 재팬에서 가게 상세 화면을 연 횟수예요. 12월 29일부터 집계하며 같은 브라우저에서 같은 가게를 30분 안에 다시 열면 한 번만 셉니다. 맛집 저장소의 정렬 메뉴에서 조회순을 선택해 보세요.',date:'2026-12-29',targets:[]},
    {id:'anonymous',type:'안내',title:'가입 없이 글쓰기와 맛집 제보',text:'랜덤 닉네임으로 참여해 보세요. 글이나 댓글마다 정한 숫자 4자리로 나중에 수정할 수 있어요. 내 활동에서 제보 진행 상황을 확인하고, 저장한 맛집에서 이 브라우저로 담아 둔 가게를 볼 수 있어요.',date:'2026-12-28',targets:[]},
    {id:'channels',type:'안내',title:'유튜버 채널과 Dopro 지도 추가',text:'유튜버별 맛집에서 배너를 누르면 채널이 열려요. 맛집 수를 누르면 가게 목록과 지역별 지도를 볼 수 있어요. 상단의 Dopro 목록은 구글 지도에서 열립니다. 마음에 드는 가게는 북마크로 저장해 보세요.',date:startDay,targets:[]},
    {id:'launch-video',type:'영상',title:'맛집 '+count+'곳에 유튜브 영상 추가',text:'가게 상세에서 영상과 게시일을 확인하세요. 원본 링크가 없는 곳은 유튜브 검색으로 연결됩니다. 당시 영상을 알고 계시면 ‘영상 추가’로 알려주세요.',date:startDay,targets:initial.filter(p=>videoId(p.video)).map(p=>p.id)},
    {id:'launch-db',type:'신규',title:'일본 5개 도시 맛집 80곳 등록',text:'도쿄 30곳, 오사카 28곳, 후쿠오카 14곳, 교토 6곳, 고베 2곳을 담았습니다. 2018년 방송에 소개된 두 곳도 별도로 표시했습니다. 음식 이미지는 메뉴 이해를 돕기 위한 AI 예시입니다.',date:startDay,targets:[]},
    {id:'launch-report',type:'안내',title:'맛집 제보 및 정보 수정 방법',text:'새로 발견한 맛집은 상단의 맛집 제보에서 등록해 주세요. 기존 매장은 상세 화면에서 영업, 휴업, 폐업, 이전, 리뉴얼과 영상 정보를 제보할 수 있습니다. 확인 날짜와 현장 상황을 적어주시면 운영자 검토 후 지도와 공지에 반영합니다. 게시일은 방문일과 다릅니다.',date:startDay,targets:[]},
  ]
  for (const e of [...events].sort((a,b)=>(a.reviewed||0)-(b.reviewed||0))){
    if(e.state!=='approved'||boards.includes(e.kind))continue
    const date=dateKR(Math.max(e.edited||0,e.reviewed||e.created))
    const {id,data:d,message,kind}=e
    let targets:string[]=[]
    let title='', type='변경', text=message
    if(kind==='공지'){
      title=d.title||'맛핀 재팬 소식'; type='공지'
    }else if(kind==='시트 반영'){
      for(const p of d.places||[]) {places.set(p.id,{...p,updated:date});targets.push(p.id)}
      type='추가'; title=d.title||'맛집 목록 업데이트'
    }else if(kind==='새 맛집'){
      const p=createPlace(id,d,date)
      places.set(id,p)
      type='신규'; title=p.region+' '+p.name+' 등록';targets=[id]
    }else{
      const p=places.get(e.target)
      if(!p)continue
      const next={...p,updated:date}
      for(const key of ['name','jp','category','region','creator','address','note','visit','published'] as const) if(d[key]) next[key]=d[key]
      if(d.category&&d.category!==p.category) next.image=picture(d.category)
      if(d.video){
        if(videoId(p.video)&&videoId(d.video)!==videoId(p.video)) next.extra=p.video
        if(d.video!==p.video){next.source='제보'; next.published=d.published||''}
        next.video=d.video
      }
      if(statuses.includes(kind)){next.status=kind;next.checked=d.when||date;next.detail=message}
      places.set(next.id,next)
      title=next.name+' '+kind;targets=[next.id];type=kind==='영상 추가'?'영상':kind==='폐업'?'폐업':'변경'
    }
    notices.unshift({id,type,title,text,date,targets})
  }
  notices.sort((a,b)=>b.date.localeCompare(a.date))
  return {places:[...places.values()],notices,updated:notices[0].date}
}
export function blankSnapshot():Snapshot{
  return {...currentCatalog([]),views:{},alias:'',feed:[],queue:[],saved:[],liked:[],admin:false,member:false,provider:null,providers:{google:false}}
}

