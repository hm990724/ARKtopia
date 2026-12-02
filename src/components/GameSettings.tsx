'use client';
import {useRef,useState} from 'react';
import {Download,HardDrive,SlidersHorizontal,Volume2} from 'lucide-react';
import InstrumentDialog from './InstrumentDialog';
import {audioChannels,type GamePreferences} from '@/lib/game-preferences';
import {decodeSave,encodeSave,MANUAL_SAVE_KEY,MAX_SAVE_FILE_BYTES} from '@/lib/game-save';
import type {V10} from '@/lib/game-v10';

const volumeLabels={master:'전체 음량',music:'배경음',effects:'효과음',ambient:'환경음',warning:'경고음'};
const qualities=[['auto','자동'],['low','낮음'],['standard','보통'],['high','높음']] as const;

export default function GameSettings({state,preferences,onPreferences,onSave,onRestore,onClose}:{
 state:V10|null;preferences:GamePreferences;onPreferences:(next:GamePreferences)=>void;onSave:()=>boolean;
 onRestore:(next:V10)=>boolean;onClose:()=>void;
}){
 const [message,setMessage]=useState('');
 const [candidate,setCandidate]=useState<{state:V10;name:string}|null>(null);
 const fileRef=useRef<HTMLInputElement>(null);
 const fileToken=useRef(0);
 async function inspectFile(file:File){
  const token=++fileToken.current;
  setCandidate(null);
  if(file.size>MAX_SAVE_FILE_BYTES){setMessage('저장 파일은 8 MB까지 불러올 수 있습니다.');return;}
  try{
   const restored=decodeSave(await file.text());
   if(token!==fileToken.current)return;
   setCandidate({state:restored,name:file.name});setMessage('');
  }catch(error){if(token===fileToken.current)setMessage(error instanceof Error&&!(error instanceof SyntaxError)?error.message:'저장 파일을 읽을 수 없습니다.')}
 }
 function inspectManual(){
  fileToken.current++;
  setCandidate(null);
  try{
   const manual=localStorage.getItem(MANUAL_SAVE_KEY);
   if(!manual){setMessage('수동 저장 기록이 없습니다.');return;}
   setCandidate({state:decodeSave(manual),name:'수동 저장 기록'});setMessage('');
  }catch{setMessage('수동 저장 기록을 읽을 수 없습니다. 내보낸 저장 파일을 선택해 주세요.')}
 }
 function download(){
  if(!state)return;
  const url=URL.createObjectURL(new Blob([encodeSave(state)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`ARKtopia-day-${state.day}.json`;
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <InstrumentDialog className="ark-instrument-shade ark-settings-shade" label="게임 설정" onCancel={onClose}>
  <section className="ark-task ark-settings-panel">
   <header><div><span>ARK / SYSTEM</span><h2>게임 설정</h2></div><button type="button" onClick={onClose}>게임으로 돌아가기</button></header>
   <div className="ark-settings-layout">
    <section><h3><SlidersHorizontal size={17}/> 화면</h3>
     <label>시각 효과 품질<select value={preferences.quality} onChange={event=>onPreferences({...preferences,quality:event.target.value as GamePreferences['quality']})}>
      {qualities.map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select></label>
     <p>조명과 장식 효과의 밀도를 조절합니다. 보이는 탐지 정보와 게임 규칙은 동일합니다.</p>
     <label><span>화면 흔들림</span><input type="checkbox" checked={preferences.shake} onChange={event=>onPreferences({...preferences,shake:event.target.checked})}/></label>
     <label><span>섬광 효과</span><input type="checkbox" checked={preferences.flashes} onChange={event=>onPreferences({...preferences,flashes:event.target.checked})}/></label>
    </section>
    <section><h3><Volume2 size={17}/> 소리</h3>
     {audioChannels.map(channel=><label key={channel} className="ark-volume-row">
      <span>{volumeLabels[channel]}</span>
      <input type="range" aria-label={volumeLabels[channel]} min={0} max={100} step={5} value={preferences.volume[channel]} onChange={event=>onPreferences({...preferences,volume:{...preferences.volume,[channel]:Number(event.target.value)}})}/>
      <span className="ark-volume-value" aria-hidden="true">{preferences.volume[channel]}</span>
     </label>)}
    </section>
   </div>
   <section className="ark-settings-save"><h3><HardDrive size={17}/> 저장 기록</h3>
    <p>{state?`현재 기록 · ${state.day}일 차`:'불러올 기록을 선택할 수 있습니다.'} · 내보낸 파일은 다른 브라우저에서도 열 수 있습니다.</p>
    <div className="ark-settings-actions">
     <button type="button" disabled={!state} onClick={()=>setMessage(onSave()?'수동 저장을 완료했습니다.':'브라우저 저장 공간을 사용할 수 없습니다. 파일 내보내기를 이용해 주세요.')}>수동 저장</button>
     <button type="button" onClick={inspectManual}>수동 저장 불러오기</button>
     <button type="button" disabled={!state} onClick={download}><Download size={14}/> 파일 내보내기</button>
     <button type="button" onClick={()=>fileRef.current?.click()}>파일 불러오기</button>
     <input type="file" ref={fileRef} accept=".json,application/json" hidden onChange={event=>{const file=event.target.files?.[0];if(file)void inspectFile(file);event.target.value='';}}/>
    </div>
    {candidate&&<div className="ark-save-preview">
     <strong>{candidate.name} · {candidate.state.day}일 차</strong>
     <p>이 기록을 열면 현재 자동 저장을 교체합니다.</p>
     <button type="button" className="v10-primary" onClick={()=>{if(!onRestore(candidate.state))setMessage('저장 공간 문제로 기록을 교체하지 못했습니다. 기존 진행을 계속할 수 있습니다.')}}>이 기록 불러오기</button>
     <button type="button" onClick={()=>setCandidate(null)}>취소</button>
    </div>}
    {message&&<p role="status" className="ark-settings-message">{message}</p>}
   </section>
  </section>
 </InstrumentDialog>;
}
