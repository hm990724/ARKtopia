'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {V10} from '@/lib/game-v10';
import {BACKUP_SAVE_KEY,canDeferSave,encodeSave,readGameSave,SAVE_KEY} from '@/lib/game-save';

const QUIET_MS=550;
const MAX_DELAY_MS=1600;

export function useGameSave(state:V10|null,ready:boolean,onLoad:(state:V10|null)=>void){
 const pending=useRef<V10|null>(null);
 const previous=useRef<V10|null>(null);
 const timer=useRef<number|undefined>(undefined);
 const firstPending=useRef(0);
 const [notice,setNotice]=useState('');
 const load=useRef(onLoad);
 load.current=onLoad;
 const cancel=useCallback(()=>{
  window.clearTimeout(timer.current);
  firstPending.current=0;
  pending.current=null;
 },[]);
 const flush=useCallback((checkpoint=false)=>{
  const snapshot=pending.current;
  if(!snapshot)return true;
  try{
   // Keep the live key readable by previous application versions and open tabs.
   localStorage.setItem(SAVE_KEY,JSON.stringify(snapshot));
   cancel();
   if(checkpoint){
    try{localStorage.setItem(BACKUP_SAVE_KEY,encodeSave(snapshot))}catch{/* The primary save already committed. */}
   }
   return true;
  }catch{
   setNotice('자동 저장에 실패했습니다. 설정에서 파일을 내보내 현재 기록을 보관할 수 있습니다.');
   return false;
  }
 },[cancel]);

 useEffect(()=>{
  try{
   const restored=readGameSave(localStorage);
   setNotice(restored.notice);
   load.current(restored.state);
  }catch{setNotice('브라우저 저장 공간을 사용할 수 없습니다.');load.current(null)}
 },[]);
 useLayoutEffect(()=>{
  if(!ready||!state)return;
  const earlier=previous.current;
  previous.current=state;
  pending.current=state;
  if(!earlier||!canDeferSave(earlier,state)){
   const checkpoint=!earlier||earlier.day!==state.day||!!earlier.run!==!!state.run||
    earlier.phase!==state.phase||earlier.pending!==state.pending||!!earlier.field?.combat!==!!state.field?.combat;
   flush(checkpoint);
   return;
  }
  const now=performance.now();
  firstPending.current||=now;
  window.clearTimeout(timer.current);
  timer.current=window.setTimeout(()=>flush(),Math.max(0,Math.min(QUIET_MS,MAX_DELAY_MS-(now-firstPending.current))));
 },[ready,state,flush]);
 useEffect(()=>{
  const onExit=()=>flush();
  const onVisibility=()=>{if(document.hidden)flush()};
  window.addEventListener('pagehide',onExit);
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{
   window.removeEventListener('pagehide',onExit);
   document.removeEventListener('visibilitychange',onVisibility);
   cancel();
  };
 },[flush,cancel]);
 return {notice,setNotice,cancel,flush};
}
