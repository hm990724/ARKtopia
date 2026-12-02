'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';

/** Keep a playable instrument focused without moving the underlying game screen. */
export default function InstrumentDialog({label,onCancel,children,className='ark-instrument-shade'}:{label:string;onCancel:()=>void;children:ReactNode;className?:string}){
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const previous=document.activeElement;
  root.current?.focus({preventScroll:true});
  return()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};
 },[]);
 return createPortal(<div ref={root} tabIndex={-1} className={className} role="dialog" aria-modal="true" aria-label={label} onKeyDown={event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onCancel();return;}
  if(event.key!=='Tab')return;
  const controls=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(node=>node.getClientRects().length>0);
  const first=controls[0],last=controls.at(-1);
  if(!first){event.preventDefault();return;}
  if(event.shiftKey&&(document.activeElement===first||document.activeElement===root.current)){event.preventDefault();last?.focus({preventScroll:true});}
  else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===root.current)){event.preventDefault();first.focus({preventScroll:true});}
 }}>{children}</div>,document.body);
}
