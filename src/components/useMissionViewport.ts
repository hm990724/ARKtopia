'use client';
import {useLayoutEffect,useRef} from 'react';

/** A single mission frame, bounded by the real navigation and status bars. */
export default function useMissionViewport(){
 const ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current,content=document.querySelector('.v10-content');
  if(!node||!content)return;
  const header=document.querySelector('.v10-top'),footer=document.querySelector('.v10-bottom');
  const measure=()=>{
   const area=content.getBoundingClientRect(),nav=header?.getBoundingClientRect(),bar=footer?.getBoundingClientRect();
   const screen=window.visualViewport;
   const height=screen?.height??innerHeight,width=document.documentElement.clientWidth;
   const top=Math.max(4,Math.min(nav?.bottom??area.top,height-280));
   const bottom=Math.min(height-4,bar&&bar.top>top?bar.top:height-4);
   node.style.setProperty('--mission-top',`${top+6}px`);
   node.style.setProperty('--mission-left',`${Math.max(0,area.left)+6}px`);
   node.style.setProperty('--mission-right',`${Math.max(0,width-area.right)+6}px`);
   node.style.setProperty('--mission-bottom',`${Math.max(0,innerHeight-bottom)+6}px`);
   node.style.setProperty('--mission-height',`${bottom-top-12}px`);
  };
  const observer=new ResizeObserver(measure);observer.observe(content);if(header)observer.observe(header);if(footer)observer.observe(footer);
  window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);window.visualViewport?.addEventListener('resize',measure);
  measure();
  return()=>{observer.disconnect();window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);window.visualViewport?.removeEventListener('resize',measure);};
 },[]);
 return ref;
}
