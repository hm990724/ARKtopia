'use client';
import {useEffect} from 'react';
export function revealInPane(node:HTMLElement){
 for(let parent=node.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
  if(!/(auto|scroll)/.test(getComputedStyle(parent).overflowY)||parent.scrollHeight<=parent.clientHeight)continue;
  const bounds=node.getBoundingClientRect(),frame=parent.getBoundingClientRect();
  if(bounds.top<frame.top)parent.scrollTop+=bounds.top-frame.top-8;
  else if(bounds.bottom>frame.bottom)parent.scrollTop+=bounds.bottom-frame.bottom+8;
  return;
 }
}

/** Keep the background at its current position while nested game dialogs open and close. */
export default function ViewportStability(){
 useEffect(()=>{
  const root=document.documentElement,body=document.body;
  const previousOverflow=body.style.overflow,previousGutter=root.style.scrollbarGutter;
  let locked=false,position={x:window.scrollX,y:window.scrollY};
  let frame=0;
  let interactionFrame=0;
  root.style.scrollbarGutter='stable';
  const record=()=>{if(!locked)position={x:window.scrollX,y:window.scrollY};};
  const update=()=>{
   const open=!!document.querySelector('[role="dialog"][aria-modal="true"]');
   if(open===locked)return;
   if(open){record();body.style.overflow='hidden';}
   else body.style.overflow=previousOverflow;
   locked=open;
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>window.scrollTo({left:position.x,top:position.y,behavior:'instant'}));
  };
  const observer=new MutationObserver(update);
  observer.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-modal']});
  window.addEventListener('scroll',record,{passive:true});
  const stabilize=(event:MouseEvent)=>{
   if(!(event.target instanceof Element)||!event.target.closest('button'))return;
   const page=document.querySelector<HTMLElement>('.v10-main'),route=page?.dataset.page;
   const saved={x:window.scrollX,y:window.scrollY};
   const panes:{element:HTMLElement;top:number;left:number}[]=[];
   for(let element=event.target.parentElement;element;element=element.parentElement){
    if(element.scrollHeight>element.clientHeight||element.scrollWidth>element.clientWidth)panes.push({element,top:element.scrollTop,left:element.scrollLeft});
   }
   cancelAnimationFrame(interactionFrame);
   interactionFrame=requestAnimationFrame(()=>{
    if(page?.dataset.page!==route)return;
    window.scrollTo({left:saved.x,top:saved.y,behavior:'instant'});
    if(document.querySelector('.v61-tour-overlay'))return;
    for(const pane of panes)if(pane.element.isConnected){pane.element.scrollTop=pane.top;pane.element.scrollLeft=pane.left;}
   });
  };
  document.addEventListener('click',stabilize,true);
  update();
  return()=>{observer.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(interactionFrame);document.removeEventListener('click',stabilize,true);window.removeEventListener('scroll',record);body.style.overflow=previousOverflow;root.style.scrollbarGutter=previousGutter;};
 },[]);
 return null;
}
