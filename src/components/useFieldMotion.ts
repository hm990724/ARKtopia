'use client';

import {useEffect,useRef,useState,type RefObject} from 'react';
import {adjacentField,fieldWidth,type Pace} from '@/lib/tactical-field';
import type {V10} from '@/lib/game-v10';
import type {WalkDirection} from '@/lib/character-art';

const keys:Record<string,readonly [number,number]>={
 KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],
 KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0],
};
const speed:Record<Pace,number>={quiet:2,normal:3.6,fast:5.7};
const signs=(v:number)=>Math.max(-1,Math.min(1,v));
type Point={x:number;y:number;cell:number};
type View={cellSize:number;width:number;height:number};
type Options={
 enabled:boolean; blocked:boolean; state:V10; pace:Pace; view:View;
 world:RefObject<HTMLDivElement|null>; route:RefObject<number[]>;
 onMove:(target:number,pace:Pace)=>V10|undefined;
};

export default function useFieldMotion(options:Options){
 const current=useRef(options);current.current=options;
 const [motion,setMotion]=useState<{moving:boolean;pace:Pace;facing:WalkDirection}>({moving:false,pace:'normal',facing:'down'});
 useEffect(()=>{
  if(!options.enabled)return;
  let frame=0,last=0,point:Point|undefined,waiting:V10|undefined;
  let recent:{direction:readonly [number,number];until:number}|undefined;
  let lastWall:number|undefined,drew=false,shift=false,paintedView:View|undefined;
  const held=new Set<string>();
  let previous=motion;
  const status=(moving:boolean,pace:Pace,facing:WalkDirection)=>{
   if(previous.moving===moving&&previous.pace===pace&&previous.facing===facing)return;
   previous={moving,pace,facing};setMotion(previous);
  };
  const reset=()=>{held.clear();recent=undefined;shift=false;lastWall=undefined;current.current.route.current=[];};
  const modal=()=>document.querySelector('[aria-modal="true"]');
  function down(event:KeyboardEvent){
   const direction=keys[event.code];
   if(!direction&&event.key!=='Shift'||event.ctrlKey||event.metaKey||event.altKey)return;
   if(current.current.blocked||modal()||event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable]'))return;
   if(!direction){shift=true;return;}
   event.preventDefault();
   if(!held.has(event.code))recent={direction,until:performance.now()+105};
   current.current.route.current=[];held.add(event.code);
  }
  function up(event:KeyboardEvent){held.delete(event.code);if(event.key==='Shift')shift=event.shiftKey;}
  function paint(body:Point,cols:number,rows:number,view:View,element:HTMLDivElement){
   const px=body.x*view.cellSize,py=body.y*view.cellSize;
   const cameraX=Math.max(0,Math.min(cols*view.cellSize-view.width,px-view.width/2));
   const cameraY=Math.max(0,Math.min(rows*view.cellSize-view.height,py-view.height/2));
   element.style.setProperty('--live-camera',`${-cameraX}px,${-cameraY}px`);
   element.style.setProperty('--live-ranger-x',`${px}px`);
   element.style.setProperty('--live-ranger-y',`${py+view.cellSize*.35}px`);
   element.style.setProperty('--v57-light-x-live',`${body.x/cols*100}%`);
   element.style.setProperty('--v57-light-y-live',`${body.y/rows*100}%`);
  }
  function loop(now:number){
   frame=requestAnimationFrame(loop);
   const dt=last?Math.min(.032,(now-last)/1000):0;last=now;
   const {state,blocked,world,view,route,pace,onMove}=current.current;
   const f=state.field,element=world.current;
   if(!f||!element)return;
   const cols=fieldWidth(f),rows=f.tiles.length/cols;
   if(waiting&&waiting!==state)waiting=undefined;
   if(waiting)return;
   if(!paintedView||paintedView.cellSize!==view.cellSize||paintedView.width!==view.width||paintedView.height!==view.height){paintedView=view;drew=false;}
   if(!point||f.position!==point.cell){point={x:f.position%cols+.5,y:Math.floor(f.position/cols)+.5,cell:f.position};drew=false;}
   const activePace=shift?'fast':pace;
   if(blocked||((held.size||recent||route.current.length)&&modal())){
    reset();status(false,pace,f.facing??previous.facing);
    if(!drew){paint(point,cols,rows,view,element);drew=true;}
    return;
   }
   let x=0,y=0;
   for(const key of held){x+=keys[key][0];y+=keys[key][1];}
   if(!held.size&&recent&&now<recent.until)[x,y]=recent.direction;
   if(recent&&now>=recent.until)recent=undefined;
   const cap=speed[activePace]*dt;
   let dx=0,dy=0;
   const target=route.current[0];
   if(held.size||x||y){
    x=signs(x);y=signs(y);
    const length=Math.hypot(x,y)||1;dx=x/length*cap;dy=y/length*cap;
   }else if(target!==undefined){
    x=target%cols+.5-point.x;y=Math.floor(target/cols)+.5-point.y;
    const length=Math.hypot(x,y);
    if(length<.001)route.current.shift();
    else{const travel=Math.min(length,cap)/length;dx=x*travel;dy=y*travel;}
   }
   const facing:WalkDirection=Math.abs(x)>=Math.abs(y)&&x!==0?(x<0?'left':'right'):y!==0?(y<0?'up':'down'):previous.facing;
   const startX=point.x,startY=point.y;
   for(const [axis,delta] of [['x',dx],['y',dy]] as const){
    if(!delta||waiting)continue;
    const value=point[axis]+delta;
    const cross=Math.floor(value)!==Math.floor(point[axis]);
    if(!cross){point[axis]=value;continue;}
    const horizontal=axis==='x',next=point.cell+Math.sign(delta)*(horizontal?1:cols);
    const valid=adjacentField(point.cell,next,cols,f.tiles.length);
    if(!valid||f.tiles[next]==='wall'){
     if(valid&&lastWall!==next&&state.run?.region==='rail'&&!f.discovered?.includes(next)&&onMove(next,activePace))waiting=state;
     lastWall=next;
     route.current=[];
     continue;
    }
    const after=onMove(next,activePace);
    if(!after)continue;
    waiting=state;lastWall=undefined;
    if(after.field?.position===next){point[axis]=value;point.cell=next;}
    if(!after.field||after.capture||after.pending||after.field.combat||after.field.choice)reset();
   }
   const moving=point.x!==startX||point.y!==startY;
   status(moving||Boolean(waiting&&previous.moving),activePace,facing);
   if(moving||!drew){paint(point,cols,rows,view,element);drew=true;}
  }
  function resize(){drew=false;}
  frame=requestAnimationFrame(loop);
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',reset);window.addEventListener('resize',resize);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',reset);window.removeEventListener('resize',resize);};
  // Motion reads the latest render through current and restarts only on mode changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[options.enabled]);
 return options.enabled?motion:{...motion,moving:false};
}
