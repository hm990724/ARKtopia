'use client';
import {useState} from 'react';
import {firstNightLessonPending,getNightCircuitState,nightCircuitVoltage,type V10} from '@/lib/game-v10';

const colors=['#ff786e','#ffd277','#83e1a8','#79baff'];
const names=['빨강','노랑','초록','파랑'];
function shuffle(values:number[]){
 for(let i=values.length-1;i>0;i--){
  const other=Math.floor(Math.random()*(i+1));
  [values[i],values[other]]=[values[other],values[i]];
 }
 return values;
}

export default function NightCircuitPanel({state,onConnect,onSpare,onClose}:{state:V10;onConnect:(wire:number,socket:number)=>void;onSpare:()=>void;onClose:()=>void}){
 const [wires]=useState(()=>shuffle([0,1,2,3])),[sockets]=useState(()=>shuffle([1,2,3,4]));
 const [selected,setSelected]=useState<number|null>(null);
 const [mismatch,setMismatch]=useState(false);
 const circuit=getNightCircuitState(state);
 const guided=firstNightLessonPending(state);
 const locked=circuit.completed||!guided&&(circuit.faults>=3||state.mind<4);
 const voltage=(wire:number)=>nightCircuitVoltage(state.day,wire);
 return <div className="ark-night-wire-shade" role="dialog" aria-modal="true" aria-label="야간 보조회로 배선 연결">
  <section className="ark-task ark-night-wire-modal">
   <header className="ark-task-head"><div><small>NIGHT GRID / 야간 정비</small><h3>보조회로 배선 연결</h3></div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="ark-patch-terminal" data-energized={circuit.completed} src="/assets/gameplay/facility/patch-terminal.webp" alt="" decoding="async"/>
    <strong className="ark-task-badge">{circuit.order.length} / 4</strong></header>
   <p>왼쪽 선을 선택하고 오른쪽에서 같은 색 소켓을 누르세요. 네 쌍을 연결하면 전원을 넣을 수 있습니다.</p>
   <div className="ark-wire-board ark-patch-board" data-guided={guided}>
    <div className="ark-wire-inputs">{wires.map(wire=>{const color=voltage(wire);return <button key={wire} type="button" aria-label={names[color-1]+' 선'} data-connected={circuit.order.includes(wire)} aria-pressed={selected===wire} disabled={locked||circuit.order.includes(wire)} onClick={()=>setSelected(selected===wire?null:wire)}><i style={{background:colors[color-1]}}/>{names[color-1]} 선</button>;})}</div>
    <svg className="ark-wire-bridge" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">{circuit.order.map(wire=>{const color=voltage(wire),start=50+wires.indexOf(wire)*100,end=50+sockets.indexOf(color)*100;return <path key={wire} pathLength="100" d={`M0 ${start} C 38 ${start}, 58 ${end}, 100 ${end}`} stroke={colors[color-1]} strokeWidth="3" vectorEffect="non-scaling-stroke" fill="none"/>;})}</svg>
    <div className="ark-wire-inputs">{sockets.map(socket=><button key={socket} type="button" aria-label={names[socket-1]+' 소켓'} data-connected={circuit.order.some(wire=>voltage(wire)===socket)} data-guide-match={guided&&selected!==null&&voltage(selected)===socket} disabled={locked||selected===null||circuit.order.some(wire=>voltage(wire)===socket)} onClick={()=>{if(selected!==null){setMismatch(voltage(selected)!==socket);onConnect(selected,socket);}setSelected(null);}}><i style={{background:colors[socket-1]}}/>{names[socket-1]} 소켓</button>)}</div>
   </div>
   <div className="ark-task-steps" aria-label="배선 연결 진행">{[0,1,2,3].map(i=><i key={i} data-done={i<circuit.order.length}/>)}</div>
   <div className="ark-wire-status" role="status">연결 {circuit.order.length}/4 {!guided&&`· 오류 ${circuit.faults}/3`} {circuit.completed?'· 정비 완료':selected!==null?`· ${names[voltage(selected)-1]} 소켓을 선택하세요.`:guided&&mismatch?'· EVE가 보호 회로를 열었습니다. 같은 색으로 다시 연결하세요.':'· 왼쪽 선을 선택하세요.'}</div>
   <div className="ark-wire-actions ark-task-actions"><button type="button" data-action={circuit.completed?'primary':undefined} onClick={onClose}>{guided?(circuit.completed?'배선 확인 · 야간 운영으로':'일시 중단 · 야간 운영으로'):'야간 운영으로'}</button>{!guided&&<button type="button" disabled={state.parts<1||circuit.completed} onClick={onSpare}>예비 회로 장착 · 부품 1개</button>}</div>
  </section>
 </div>;
}
