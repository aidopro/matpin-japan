'use client'
import {useState} from 'react'
import {Bookmark,ChevronRight,MessagesSquare,LogOut} from 'lucide-react'
import {Modal} from './ui'
import {visitorHeaders,Nickname} from './account'
import type {Provider,Snapshot} from '@/lib/catalog'

export const providerName={google:'Google',legacy:'기존 계정'}
function GoogleLogo(){
 return <svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true">
 <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.87 2.69-6.62Z"/>
 <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.95-2.18l-2.91-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.95v2.33A9 9 0 0 0 9 18Z"/>
 <path fill="#FBBC05" d="M3.96 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.95a9.02 9.02 0 0 0 0 8.08Z"/>
 <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A8.63 8.63 0 0 0 9 0 9 9 0 0 0 .95 4.96l3.01 2.33C4.67 5.16 6.66 3.58 9 3.58Z"/></svg>
}
export function Account({state,page,close,saved,activity,logoutURL}:{state:Snapshot,page:string,close:()=>void,saved:()=>void,activity:()=>void,logoutURL:string}){
 const [working,setWorking]=useState(''),[error,setError]=useState(''),[copyLegacy,copy]=useState(false)
 const [removing,remove]=useState(false)
 const {provider,providers,alias}=state
 const count=state.saved.length
 const available=providers.google
 async function proceed(option:Provider|'logout'|'disconnect'){
  if(working)return
  setWorking(option);setError('')
  try{
   const logout=option!=='google'
   const req=await fetch('/api/login/'+(logout?option:option+'/start'),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...visitorHeaders()},body:JSON.stringify({destination:page,copyLegacy,confirm:option==='disconnect'?'remove-private-data':undefined})})
   const data=await req.json() as {error?:string,url:string}
   if(!req.ok){setError(data.error||'잠시 후 다시 시도해 주세요.');setWorking('');return}
   if(logout){location.replace('/?signin='+(option==='disconnect'?'removed':'out')+'#'+page);return}
   const url=new URL(data.url)
   if(url.origin!=='https://accounts.google.com')throw Error()
   location.assign(url.href)
  }catch{setError('연결하지 못했어요. 네트워크 상태를 확인해 주세요.');setWorking('')}
 }
 return <Modal title={provider?'내 계정':'간편 로그인'} onClose={close}>
  <div className="body authBox">
  {provider&&<div className="signedProfile"><Nickname alias={alias}/><span>{providerName[provider]} 로그인 중</span></div>}
  {(!provider||provider==='legacy')&&<>
    <div className="authIntro">
     <strong>{provider?'간편 로그인으로 옮기기':'저장한 맛집을 어디서나'}</strong>
     <p>{provider?count?'아래에서 복사를 선택하면 기존 목록을 유지하면서 Google 계정에도 저장할 수 있어요.':'같은 Google 계정으로 로그인하면 다른 기기에서도 목록을 확인할 수 있어요.':count?'로그인하면 이 브라우저에 저장한 '+count+'곳을 선택한 계정으로 옮겨요. 겹치는 맛집은 한 번만 담아요.':'같은 계정으로 로그인하면 휴대폰과 PC에서 저장한 맛집을 함께 볼 수 있어요.'}</p>
    </div>
    {provider==='legacy'&&count>0&&<label className="copyOption"><input type="checkbox" checked={copyLegacy} onChange={e=>copy(e.target.checked)}/>기존 계정에 저장한 {count}곳도 복사하기</label>}
    <div className="signOptions">
    <button className="signButton google" disabled={!!working||!available} onClick={()=>proceed('google')}>
     <GoogleLogo/>{working==='google'?'연결 중…':'Google 계정으로 로그인'}
     {!available&&<small>준비 중</small>}
    </button>
    </div>
    <p className="signHint">{!available?'Google 로그인을 준비하고 있어요. 지금도 맛집을 저장하고 글과 제보를 남길 수 있어요.':'Google 계정 식별자로 내 목록을 구분해요. 글과 제보는 작성 당시의 계정이나 비회원 활동에 남아요.'}</p>
  </>}
  {provider&&provider!=='legacy'&&<p className="signHint">다른 기기에서도 같은 {providerName[provider]} 계정으로 로그인해 주세요. 로그아웃하면 이 브라우저에서 사용하던 기존 계정이나 비회원 활동으로 돌아가요.</p>}
  {provider==='google'&&<div className="disconnect">
   {!removing?<button disabled={!!working} onClick={()=>remove(true)}>Google 계정 연결 및 저장 데이터 삭제</button>:<>
   <strong>이 계정의 비공개 데이터를 삭제할까요?</strong>
   <p>계정에 저장한 맛집 {count}곳, 공감, 비공개 제보를 삭제하고 모든 기기에서 로그아웃해요. 공개 글과 반영된 제보는 닉네임과 함께 남아요. 삭제한 내용은 복구할 수 없어요.</p>
   <div className="row"><button className="secondary" disabled={!!working} onClick={()=>remove(false)}>취소</button><button className="mainbtn" disabled={!!working} onClick={()=>proceed('disconnect')}>삭제하고 로그아웃</button></div>
   </>}
  </div>}
  {error&&<p className="authError" role="alert">{error}</p>}
  <div className="authMenu">
    <button onClick={saved} disabled={!!working}><Bookmark size={18}/>저장한 맛집 <b>{count}곳</b><ChevronRight size={17}/></button>
    <button onClick={activity} disabled={!!working}><MessagesSquare size={18}/>내 활동<ChevronRight size={17}/></button>
  </div>
  {!provider?<button className="guestMode" onClick={close} disabled={!!working}>비회원으로 계속 이용</button>:
    provider==='legacy'?<a className="guestMode" href={logoutURL} target="_top">기존 계정 로그아웃</a>:
    <button className="guestMode" onClick={()=>proceed('logout')} disabled={!!working}><LogOut size={16}/>{working?'처리 중…':'로그아웃'}</button>}
  <a className="privacyLink" href="/privacy" target="_blank" rel="noopener noreferrer">개인정보 처리방침</a>
  </div>
 </Modal>
}
