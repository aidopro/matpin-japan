'use client'
import {useState} from 'react'
import {Eye,EyeOff,UserRound,LockKeyhole} from 'lucide-react'

// Random key only. Never persist a PIN or any part of the form.
let temporary=''
export function visitorHeaders(){
 const key='matpin:browser-v1'
 function createKey(){
   return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
 }
 try{
  const existing=localStorage.getItem(key)
  if(existing&&/^[a-f0-9]{64}$/.test(existing))return {'X-Matpin-Device':existing}
  const generated=createKey()
  localStorage.setItem(key,generated)
  return {'X-Matpin-Device':generated}
 }catch{
  if(!temporary)temporary=createKey()
  return {'X-Matpin-Device':temporary}
 }
}
export function Nickname({alias}:{alias:string}){
 return <span className="nickname"><span className="nicknameIcon"><UserRound size={18}/></span><span><small>랜덤 닉네임</small><strong>{alias||'준비 중…'}</strong></span></span>
}
export function Pin({editing=false}:{editing?:boolean}){
 const [visible,show]=useState(false)
 return <label className="pinBox"><span><LockKeyhole size={15}/>{editing?'작성할 때 정한 비밀번호':'수정용 비밀번호'}</span>
 <span className="pinField">
 <input name="pin" aria-label="비밀번호 4자리" title="숫자 4자리를 입력해 주세요" type={visible?'text':'password'} inputMode="numeric" autoComplete="off" required minLength={4} maxLength={4} pattern="[0-9]{4}" placeholder="숫자 4자리" onInput={e=>{const el=e.currentTarget;el.value=el.value.replace(/[^0-9]/g,'').slice(0,4)}}/>
 <button type="button" onClick={()=>show(v=>!v)} aria-label={visible?'비밀번호 가리기':'비밀번호 보기'}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button>
 </span></label>
}
