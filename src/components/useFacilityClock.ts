'use client';
import {useEffect,type Dispatch,type SetStateAction} from 'react';
import {advanceFacility,type FacilitySpeed} from '@/lib/facility-operations';
import type {V10} from '@/lib/game-v10';

export function useFacilityClock(speed:FacilitySpeed,active:boolean,setState:Dispatch<SetStateAction<V10|null>>){
 useEffect(()=>{
  if(!active||!speed)return;
  let timer:number|undefined;
  const syncVisibility=()=>{
   window.clearInterval(timer);
   if(document.hidden)return;
   timer=window.setInterval(()=>{
    if(!document.querySelector('[aria-modal="true"]'))setState(previous=>previous?advanceFacility(previous,5):previous);
   },2200/speed);
  };
  document.addEventListener('visibilitychange',syncVisibility);
  syncVisibility();
  return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',syncVisibility);};
 },[speed,active,setState]);
}
