'use client';
import {useEffect,useState,type CSSProperties} from 'react';
import {AudioLines,ChevronRight,DoorClosed,DoorOpen,LockKeyhole,Radio,ScanEye,ShieldAlert,Volume2,VolumeX} from 'lucide-react';
import {gameplayArt} from '@/lib/gameplay-art';
import {playGameTone} from '@/lib/game-audio';
import type {CameraId} from '@/lib/security';
import type {VoiceEvent,VoiceProbe,VoiceRecord,VoiceVerdict,VoiceReading} from '@/lib/voice-breach';
import {voiceProbeNames,voiceSignal,voiceKnockPattern,voiceReception,voiceSite} from '@/lib/voice-breach';

type Props={event:VoiceEvent;history:VoiceRecord[];onProbe:(kind:VoiceProbe,reading?:VoiceReading,alignment?:number)=>void;onVerdict:(verdict:VoiceVerdict)=>void;soundEnabled:boolean;onToggleSound:()=>void};
const probes:{id:VoiceProbe;subtitle:string;symbol:string}[]=[
 {id:'eve',subtitle:'음성 파형·인증 주파수 대조',symbol:'01'},
 {id:'enclosure',subtitle:'우리 안의 개체 위치·생체 신호',symbol:'02'},
 {id:'personnel',subtitle:'직원 출입 태그·교대 기록',symbol:'03'},
 {id:'thermal',subtitle:'독립 열감지 표본과 잔류 체온',symbol:'04'},
 {id:'radio',subtitle:'외곽 중계기 수신 시각·반복 패턴',symbol:'05'}
];
export default function VoiceBreachPanel({event,history,onProbe,onVerdict,soundEnabled,onToggleSound}:Props){
 const muted=!soundEnabled;
 const [confirmation,setConfirmation]=useState<VoiceVerdict|null>(null);
 const [active,setActive]=useState<VoiceProbe|null>(null);
 const [frequency,setFrequency]=useState(88);
 const [camera,setCamera]=useState<CameraId>(event.camera);
 const site=voiceSite(event),cameras=Array.from(new Set<CameraId>(['CAM-01','CAM-02','CAM-03','CAM-04',event.camera]));
 const cameraName=(id:CameraId)=>id==='CAM-01'?'정문':id==='CAM-04'?'연구동':`격리실 ${Number(id.slice(4))-(Number(id.slice(4))>4?2:1)}`;
 const changeFrequency=(v:number)=>setFrequency(Math.round(Math.min(108,Math.max(88,v))*10)/10);
 const tuned=active?voiceReception(event,active,frequency):0;

 useEffect(()=>{setConfirmation(null);setActive(null);setFrequency(88);setCamera(event.camera)},[event.id]);
 function knock(){
  if(muted)return;
  let offset=0;
  voiceKnockPattern(event).forEach((delay,index)=>{
   if(index>0)offset+=delay;
   playGameTone(68+index*7,.105,'warning',{delay:offset,gain:.09});
  });
 }
 const done=event.checks.length;
 return <div className="v56-voice-backdrop" role="dialog" aria-modal="true" aria-label="미확인 음성 · 야간 CCTV 출입 판정">
  <div className="v56-voice-shell">
   <header className="v56-voice-head"><div><span className="v56-micro"><Radio size={14}/> ARK // NIGHT SURVEILLANCE · UNVERIFIED SIGNAL</span><h2>똑. 똑. 똑.</h2><p>{site==='enclosure'?'격리실에서 익숙한 울음소리와 낮은 목소리가 겹쳐 들린다.':site==='research'?'연구동의 통신 단말에서 익숙한 음성이 반복된다.':'정문에서 익숙한 목소리가 들려온다. 그러나 역광 속 형체의 정체는 알 수 없다.'}</p></div><button className="v56-sound" onClick={onToggleSound} aria-label={muted?'소리 활성화':'소리 끄기'}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>} {muted?'소리 꺼짐':'소리 켜짐'}</button></header>
   <div className="v56-voice-layout">
    <section className="v56-voice-monitor" aria-label="외곽 CCTV 신호"><div className="ark-cctv-channels" aria-label="감시 카메라 채널">{cameras.map(id=><button key={id} type="button" aria-pressed={camera===id} data-alert={id===event.camera} onClick={()=>setCamera(id)}><small>{id}</small><b>{cameraName(id)}</b></button>)}</div><div key={camera} className="v56-voice-screen ark-voice-camera" data-camera={camera} data-contact={camera===event.camera} style={{backgroundImage:`linear-gradient(0deg,#090e1788,#121b2a33),url('${gameplayArt.camera(camera)}')`}}><div className="v56-monitor-top"><span>● REC · {camera}</span><span>DAY {String(event.day).padStart(3,'0')} / 02:41</span></div>{camera===event.camera&&<svg className="ark-cctv-shadow" data-site={site} viewBox="0 0 100 180" aria-label="신원을 알 수 없는 어두운 실루엣"><defs><filter id="voice-shadow-blur"><feGaussianBlur stdDeviation="1.3"/></filter></defs><ellipse cx="50" cy="171" rx="41" ry="5" fill="#05050a" opacity=".8"/><g fill="#07070b" stroke="#15101b" strokeWidth="1" filter="url(#voice-shadow-blur)"><path d="M36 48Q26 56 23 84L15 121 25 125 36 93 34 133 29 170 44 171 51 133 57 171 72 171 65 125 66 93 77 125 86 120 76 79Q72 55 63 49L58 43H43Z"/><path d="M35 35Q32 10 50 8 69 9 66 34L60 47 42 48Z"/></g></svg>}<div className="ark-door-reticle"><i/><i/><i/><i/><span>{camera===event.camera?'MOTION DETECTED · ID UNKNOWN':'NO MOTION · MONITORING'}</span></div><div className="v56-monitor-bottom"><span>{cameraName(camera)} / LIVE</span><span>{camera===event.camera?'신원 미확인':'이상 반응 없음'}</span></div></div><div className="v56-voice-wave"><AudioLines size={18}/><div className="v56-wave-bars" aria-hidden="true">{Array.from({length:30},(_,i)=><i key={i} style={{height:`${12+Math.abs(Math.sin(i*1.29))*72}%`,animationDelay:`-${i*.073}s`}}/>)}</div><b>AUTH / UNKNOWN</b><button type="button" onClick={knock} disabled={muted}>노크 재생</button></div><div className="v56-voice-transcript"><span>외부 통신 · 실시간 음성</span><p>“{event.line}”</p><small>실루엣만으로는 신원을 확인할 수 없습니다. 다른 채널의 독립 센서 기록과 대조하십시오.</small></div></section>
    <section className="v56-voice-analysis"><div className="v56-analysis-head"><div><span className="v56-micro">EVE / IDENTITY PROTOCOL</span><h3>신원 확인 · 조사 기록</h3></div><div className="v56-charges"><b>{event.remaining}</b><small>/ 3회 남음</small></div></div><p className="v56-analysis-intro">카메라 전환은 자유롭습니다. 다섯 센서 중 세 곳의 기록을 수신할 수 있습니다. 직접 센서의 기록을 우선하고 중계 기록은 참고용으로 판단하세요.</p>
      <div className="v56-probe-list">{probes.map(p=>{const found=event.checks.find(c=>c.probe===p.id);return <button key={p.id} type="button" className={'v56-probe '+(found?'investigated':'')+(active===p.id?' selected':'')} disabled={!!found||event.remaining<1} onClick={()=>{setActive(p.id);setFrequency(88);knock();requestAnimationFrame(()=>document.querySelector('.ark-radio-tuning')?.scrollIntoView({block:'nearest',behavior:'smooth'}))}}><span className="v56-probe-count">{found?'✓':p.symbol}</span><span><strong>{voiceProbeNames[p.id]}</strong><small>{found?found.text:p.subtitle+' · '+voiceSignal(event,p.id).quality}</small></span><ChevronRight size={16}/></button>})}</div>
      {active&&event.remaining>0&&!event.checks.some(c=>c.probe===active)&&(()=>{const signal=voiceSignal(event,active);const locked=tuned>=92;return <section className="voice-deduction ark-radio-tuning" aria-label="라디오 주파수 조율"><header><b>{voiceProbeNames[active]}</b><small>다이얼을 돌려 수신 감도를 높이세요. 92% 이상이면 EVE가 자동 판독합니다. 조율 중에는 조사 횟수가 소모되지 않습니다.</small></header><div className="ark-radio-face"><div><small>FREQUENCY / MHz</small><strong>{frequency.toFixed(1)}</strong><meter min={0} max={100} value={tuned}/><span>{locked?'● 수신 잠금':'수신 감도 '+tuned+'%'}</span></div><button type="button" className="ark-radio-knob" role="slider" aria-label="라디오 주파수 다이얼" aria-valuemin={88} aria-valuemax={108} aria-valuenow={frequency} style={{'--dial-angle':((frequency-88)/20*270-135)+'deg'} as CSSProperties} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const rect=e.currentTarget.getBoundingClientRect(),angle=Math.atan2(e.clientX-rect.left-rect.width/2,-(e.clientY-rect.top-rect.height/2))*180/Math.PI;changeFrequency(88+(Math.max(-135,Math.min(135,angle))+135)/270*20)}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const rect=e.currentTarget.getBoundingClientRect(),angle=Math.atan2(e.clientX-rect.left-rect.width/2,-(e.clientY-rect.top-rect.height/2))*180/Math.PI;changeFrequency(88+(Math.max(-135,Math.min(135,angle))+135)/270*20)}} onKeyDown={e=>{if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){e.preventDefault();changeFrequency(frequency+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1))}}}><i/><span>MHz</span></button></div><div className="ark-radio-fine"><button type="button" onClick={()=>changeFrequency(frequency-.1)}>− 0.1</button><input type="range" min={88} max={108} step={.1} value={frequency} aria-label="주파수 미세 조절" onChange={e=>changeFrequency(Number(e.target.value))}/><button type="button" onClick={()=>changeFrequency(frequency+.1)}>+ 0.1</button></div><div className="ark-radio-noise" aria-hidden="true">{Array.from({length:32},(_,i)=><i key={i} style={{height:(8+Math.abs(Math.sin(i*.9+frequency))*((100-tuned)*.5+12))+'px'}}/>)}</div><p>{locked?'신호 수신 완료 · '+signal.quality:'잡음이 섞여 있습니다. 감도가 높아지는 방향으로 조절하세요.'}</p><button className="ark-radio-record" type="button" disabled={!locked} onClick={()=>{onProbe(active,signal.reading,signal.alignment);setActive(null)}}>수신 기록 확정 · 조사 1회</button></section>})()}
      <div className="v56-voice-hypothesis"><div className="v56-voice-hypothesis-head"><ScanEye size={16}/><b>현재까지의 증거</b><span>{done} / 3</span></div>{done===0?<p>아직 객관적인 증거가 없습니다. 누군가의 목소리라는 이유만으로 신뢰하지 마십시오.</p>:<p>{event.checks.map(c=>c.tone==='doubt'?'불일치':c.tone==='safe'?'일치':'판독 불가').join(' · ')}. 복제된 신호와 기록 오차가 섞일 수 있습니다. 직접 센서의 불일치는 신원 불일치의 강한 증거입니다. 중계 기록의 불일치는 단독 판단 근거가 아닙니다.</p>}</div>
      </section></div><div className="v56-voice-decision ark-voice-fixed-verdict"><span>최종 판정 · 선택은 되돌릴 수 없음</span><div className="v56-verdict-actions"><button type="button" onClick={()=>setConfirmation('seal')}><DoorClosed size={19}/><b>봉쇄한다</b><small>현재 신호 위치의 출입문을 봉쇄</small></button><button type="button" onClick={()=>setConfirmation('open')}><DoorOpen size={19}/><b>문을 연다</b><small>현재 신호 위치의 출입문 개방</small></button></div></div>
   <footer className="v56-voice-foot"><span><LockKeyhole size={14}/> 보안 기록 자동 저장 · 직책/동물 신분은 실제 합류 인원 기준</span><span>판정 누적 {history.length}건</span></footer>
  </div>
  {confirmation&&<div className="v56-verify-backdrop"><div className="v56-verify-dialog"><ShieldAlert size={27}/><h3>{confirmation==='open'?'해당 구역 개방을 승인할까요?':'해당 구역 봉쇄를 확정할까요?'}</h3><p>상대의 정체는 아직 확정되지 않았습니다. 결과와 피해는 되돌릴 수 없습니다.</p><div><button onClick={()=>setConfirmation(null)}>판정 취소 · 재검토</button><button className={confirmation==='open'?'v56-allow':'v56-deny'} onClick={()=>{setConfirmation(null);onVerdict(confirmation)}}>{confirmation==='open'?'개방 확정':'봉쇄 확정'}</button></div></div></div>}
 </div>
}
