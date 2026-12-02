'use client';
import {useEffect,type Dispatch,type RefObject,type SetStateAction} from 'react';
import {tickAutonomousSpores,tickFieldPursuit,type V10} from '@/lib/game-v10';

/** Logical patrol and environment clocks are independent of input and display refresh rates. */
export function useFieldClock(enabled:boolean,lastMove:RefObject<number>,setState:Dispatch<SetStateAction<V10|null>>){
 useEffect(()=>{
  if(!enabled)return;
  let environment:number|undefined,pursuit:number|undefined,lastEnvironment=performance.now();
  const uncovered=()=>!document.querySelector('.ark-field-event-result,[aria-modal="true"]');
  const stop=()=>{window.clearInterval(environment);window.clearInterval(pursuit)};
  const sync=()=>{
   stop();
   if(document.hidden)return;
   lastEnvironment=performance.now();
   environment=window.setInterval(()=>{
    if(!uncovered())return;
    lastEnvironment=performance.now();
    const wildlifeIdle=lastEnvironment-lastMove.current>1200;
    setState(previous=>previous?tickAutonomousSpores(previous,wildlifeIdle):previous);
   },4000);
   pursuit=window.setInterval(()=>{
    const now=performance.now();
    if(uncovered()&&now-lastMove.current>850&&now-lastEnvironment>400){
     setState(previous=>previous?tickFieldPursuit(previous):previous);
    }
   },800);
  };
  document.addEventListener('visibilitychange',sync);sync();
  return()=>{stop();document.removeEventListener('visibilitychange',sync)};
 },[enabled,lastMove,setState]);
}
