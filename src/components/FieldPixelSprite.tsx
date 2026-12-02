'use client';
import {useEffect,useRef} from 'react';
const cache=new Map<string,Promise<HTMLCanvasElement|null>>();
const MAX_CACHE=48;

function drawSprite(ctx:CanvasRenderingContext2D,art:HTMLImageElement,resolution:number){
 const sample=document.createElement('canvas');
 const sampleScale=128/Math.max(art.naturalWidth,art.naturalHeight);
 sample.width=Math.max(1,Math.round(art.naturalWidth*sampleScale));
 sample.height=Math.max(1,Math.round(art.naturalHeight*sampleScale));
 const pixels=sample.getContext('2d',{willReadFrequently:true});
 if(!pixels)return;
 pixels.drawImage(art,0,0,sample.width,sample.height);
 const alpha=pixels.getImageData(0,0,sample.width,sample.height).data;
 let left=sample.width,top=sample.height,right=-1,bottom=-1;
 for(let y=0;y<sample.height;y++){
  for(let x=0;x<sample.width;x++){
   if(alpha[(y*sample.width+x)*4+3]<42)continue;
   left=Math.min(left,x);top=Math.min(top,y);
   right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
 }
 if(right<left)return;
 const sourceWidth=right-left+1,sourceHeight=bottom-top+1;
 const scale=(resolution-4)/Math.max(sourceWidth,sourceHeight);
 const width=Math.max(1,Math.round(sourceWidth*scale)),height=Math.max(1,Math.round(sourceHeight*scale));
 ctx.drawImage(sample,left,top,sourceWidth,sourceHeight,Math.floor((resolution-width)/2),resolution-height-2,width,height);
}

function getRaster(src:string,resolution:number){
 const key=src+':'+resolution;
 const existing=cache.get(key);
 if(existing){cache.delete(key);cache.set(key,existing);return existing;}
 const raster=new Promise<HTMLCanvasElement|null>(resolve=>{
  const art=new Image();
  art.onload=()=>{
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=resolution;
   const target=canvas.getContext('2d');
   if(!target){resolve(null);return;}
   target.imageSmoothingEnabled=false;
   drawSprite(target,art,resolution);resolve(canvas);
  };
  art.onerror=()=>resolve(null);
  art.src=src;
 });
 cache.set(key,raster);
 while(cache.size>MAX_CACHE)cache.delete(cache.keys().next().value!);
 return raster;
}

export default function FieldPixelSprite({src,label,resolution=40}:{src:string;label?:string;resolution?:number}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const ctx=canvas.current?.getContext('2d');
  if(!ctx)return;
  let active=true;
  ctx.clearRect(0,0,resolution,resolution);
  void getRaster(src,resolution).then(raster=>{
   if(!active)return;
   if(raster){ctx.drawImage(raster,0,0);return;}
   const middle=Math.floor(resolution/2);
   ctx.fillStyle='#d9a383';
   ctx.fillRect(middle-6,middle,12,2);
   ctx.fillRect(middle-1,middle-5,2,12);
  });
  return ()=>{active=false;};
 },[src,resolution]);
 return <canvas className="ark-field-pixel-sprite" ref={canvas} width={resolution} height={resolution} role={label?'img':undefined} aria-label={label} aria-hidden={label?undefined:true}/>;
}
