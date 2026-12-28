import {createPlace,initial,normalizeVideo,searchVideo,strip,videoId,picture,type Place} from './catalog'

// Handles a quoted CSV export or tab-separated cells copied from the original worksheet.
function readRows(raw:string) {
  const text=raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')
  const separator=text.split('\n')[0].includes('\t')?'\t':','
  const rows:string[][]=[]
  let row:string[]=[], value='', quoted=false
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(c==='"'&&(!value||quoted)){
      if(quoted&&text[i+1]==='"'){value+='"';i++}
      else quoted=!quoted
    }else if(!quoted&&(c===separator||c==='\n')){
      row.push(value.trim());value=''
      if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
    }else value+=c
  }
  if(quoted)throw Error('닫히지 않은 따옴표가 있어요. CSV 파일을 다시 확인해 주세요.')
  row.push(value.trim());if(row.some(Boolean))rows.push(row)
  return rows
}
export function sheetDiff(raw:string,current:Place[],day:string){
  const rows=readRows(raw)
  if(rows[0]?.[0]?.toLowerCase()==='region')rows.shift()
  if(!rows.length||rows.length>500)throw Error('한 번에 1~500행을 넣어주세요.')
  const changed:Place[]=[], added:Place[]=[]
  const key=(p:Pick<Place,'region'|'name'>)=>strip(p.region+p.name)
  const seen=new Set<string>()
  for(let i=0;i<rows.length;i++){
    let [region,category,name,jp,creator,address,note,link]=rows[i]
    if(!region||!category||!name||!address||rows[i].length<6||rows[i].slice(0,8).some(v=>v.length>600)||region.length>35||name.length>120||category.length>40||creator?.length>100)
      throw Error((i+1)+'번째 데이터의 지역, 분류, 상호, 주소 또는 글자 수를 확인해 주세요.')
    const k=key({region,name})
    if(seen.has(k))throw Error('같은 지역과 이름이 중복됩니다. '+name)
    seen.add(k)
    const video=link?normalizeVideo(link):''
    if(link&&!video)throw Error(name+'의 유튜브 링크를 확인해 주세요.')
    const p=current.find(o=>key(o)===k)
    if(category.startsWith('레거시'))category=p?.category||'기타'
    const fields={region,category,name,jp,creator,address,note:note||''}
    if(!p){
      added.push(createPlace('s'+i,{...fields,video:video||searchVideo(fields),source:'원본 목록'},day))
    }else{
      const seed=initial.find(o=>o.id===p.id)
      const next={...p}
      for(const field of ['category','jp','creator','address','note'] as const){
        if(fields[field]&&fields[field]!==seed?.[field])next[field]=fields[field]
      }
      if(next.category!==p.category)next.image=picture(next.category)
      const incoming=videoId(video)
      if(incoming&&incoming!==videoId(p.video)&&incoming!==videoId(p.extra||'')&&incoming!==videoId(seed?.video||'')){
        if(videoId(p.video))next.extra=p.video
        next.video=video;next.published='';next.source='원본 목록'
      }
      if(JSON.stringify(next)!==JSON.stringify(p))changed.push(next)
    }
  }
  if(changed.length+added.length>100)throw Error('변경되는 맛집을 100곳 이하로 나눠 주세요.')
  return {changed,added,rows:rows.length}
}

