'use client';
import {useState} from 'react';
type Props={src:string;className?:string;fit?:'cover'|'contain';lazy?:boolean};
function Layer({src,className='',fit='cover',lazy=false}:Props){
 const [status,setStatus]=useState<'loading'|'ready'|'missing'>('loading');
 if(status==='missing')return null;
 return <img src={src} alt="" aria-hidden="true" draggable={false} decoding="async" loading={lazy?'lazy':'eager'} onLoad={()=>setStatus('ready')} onError={()=>setStatus('missing')} className={'ark-art-layer '+className+(status==='ready'?' is-ready':'')} style={{objectFit:fit}}/>;
}
export default function ArtSlot(props:Props){return <Layer key={props.src} {...props}/>;}
