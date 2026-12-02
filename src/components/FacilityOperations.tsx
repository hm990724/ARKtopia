'use client';
import {useState,type CSSProperties,type Dispatch,type ReactNode,type SetStateAction} from 'react';
import {Activity,ArrowRight,FastForward,FlaskConical,Pause,Play,Radio,Settings2,Zap} from 'lucide-react';
import type {V10} from '@/lib/game-v10';
import {FACILITY_POWER_LABEL,facilityCircuitEnabled,isFacilityPowered,normalizeFacilityPowerOrder,setFacilityPowerPriority} from '@/lib/facility-power';
import type {GameTab} from '@/lib/navigation';
import {CARE_ACTIONS,getCareScenario,type CareAction} from '@/lib/care-interactions';
import {CREW_IDS,CREW_PROFILES,type CrewId} from '@/lib/crew';
import {
 advanceFacility,assignFacilityJob,cancelFacilityJob,clockLabel,configureFacility,facilityJobBlock,
 facilityOperations,gridReadout,handleFacilityRequisition,jobDuration,JOBS,nextFacilityMilestone,operatingCrew,policyBlock,POLICIES,
 resolveFacilityTrace,setFacilityCircuit,setFeedThreshold,SHIFT_END,type FacilityJob,type FacilityJobKind,type FacilitySpeed,type FacilityStock,type Operator,type Policy
} from '@/lib/facility-operations';
import {isMutant} from '@/lib/sim';
import {concludeFirstShift,needsFirstShift} from '@/lib/first-shift';
import {SUPPLY_CATALOG} from '@/lib/supply-catalog';
import {FACILITY_HYPOTHESES} from '@/lib/facility-research';
import FieldPixelSprite from './FieldPixelSprite';

export type FacilityRoom='generator'|'control'|'lab'|'medical'|'airlock'|'q1'|'q2'|'q3';
type Room=FacilityRoom;
const ROOMS:Room[]=['generator','control','lab','medical','airlock','q1','q2','q3'];
const labels:Record<Room,string>={generator:'발전실',control:'관제실',lab:'연구실',medical:'의무실',airlock:'보급 · 출입구',q1:'격리실 01',q2:'격리실 02',q3:'격리실 03'};
const posts:Record<Operator,Room>={manager:'control',rabbit:'medical',fox:'airlock',wolf:'control',deer:'lab'};
const name=(id:Operator)=>id==='manager'?'담당자':CREW_PROFILES[id].post;
const sprite=(id:Operator)=>id==='manager'?'/assets/field/ranger.png':`/assets/staff/combat/${id}.png`;
type ShiftPose='north'|'south'|'work'|'rest'|'hurt';
const shiftPoses:Record<ShiftPose,number>={north:0,south:20,work:40,rest:80,hurt:100};
const specialistJobs:Record<CrewId,FacilityJobKind[]>={rabbit:['heal','medical','comfort','play'],fox:['feed','clean','repair'],wolf:['patrol'],deer:['study','observe']};
function ShiftSprite({id,pose,mirror}:{id:Operator;pose?:ShiftPose;mirror:boolean}){
 if(id==='manager'||!pose)return <FieldPixelSprite src={sprite(id)} resolution={36}/>;
 return <span aria-hidden="true" className="ark-shift-sprite" data-pose={pose}
  style={{'--sprite-x':`${CREW_IDS.indexOf(id)*100/3}%`,'--sprite-y':`${shiftPoses[pose]}%`,'--sprite-flip':mirror?-1:1} as CSSProperties}/>;
}
const stockLabels:Record<keyof FacilityStock,string>={food:'식량',medicine:'의약품',parts:'부품',fuel:'연료',filters:'필터',scrap:'고철',knowledge:'지식',credits:'CR',power:'전력'};
function position(room:Room){
 const index=ROOMS.indexOf(room);
 return {x:[13.2,37.9,62.6,87.3][index%4],y:index<4?33:86};
}
function routePosition(home:Room,target:Room,amount:number){
 const a=position(home),b=position(target);
 if(home===target||amount>=1)return b;
 const path=[a,{x:a.x,y:49.5},{x:b.x,y:49.5},b];
 const length=path.slice(1).map((to,i)=>Math.abs(to.x-path[i].x)+Math.abs(to.y-path[i].y));
 let distance=amount*length.reduce((sum,n)=>sum+n,0);
 for(let i=0;i<length.length;i++){
  if(distance<=length[i]&&length[i]>0)return {x:path[i].x+(path[i+1].x-path[i].x)*distance/length[i],y:path[i].y+(path[i+1].y-path[i].y)*distance/length[i]};
  distance-=length[i];
 }
 return b;
}
export default function FacilityOperations({state:s,setState,onNavigate,onNight,paused,telemetry,speed,setSpeed,initialFocus}:{
 state:V10;setState:Dispatch<SetStateAction<V10|null>>;onNavigate:(tab:GameTab)=>void;onNight:()=>void;
 paused:boolean;telemetry?:ReactNode;speed:FacilitySpeed;setSpeed:(speed:FacilitySpeed)=>void;
 initialFocus?:{room:FacilityRoom;deck:number};
}){
 const [room,setRoom]=useState<Room>(initialFocus?.room??'control');
 const [operator,setOperator]=useState<Operator>('manager');
 const [page,setPage]=useState(initialFocus?.deck??0);
 const [powerView,setPowerView]=useState(false);
 const [task,setTask]=useState<FacilityJobKind|null>(null);
 const [hypothesis,setHypothesis]=useState('sound');
 const [chosenOperator,setChosenOperator]=useState(false);
 const [trainingHidden,setTrainingHidden]=useState(false);
 const ops=facilityOperations(s),grid=gridReadout(s),crew=operatingCrew(s);
 const staffOnMap:Operator[]=['manager',...(s.crew?.members??[]).filter(member=>member.hp>0&&member.mind>0).map(member=>member.id)];
 const currentJob=ops.jobs.find(j=>j.operator===operator&&j.status==='active');
 const selectedIndex=ROOMS.indexOf(room);
 const roomNumber=selectedIndex>=5?page*3+selectedIndex-4:0;
 const held=s.animals.filter(a=>a.alive&&!s.security?.escapedIds.includes(a.id));
 const animal=held.find(a=>a.room===roomNumber);
 const firstJob=ops.jobs.find(job=>job.status==='active');
 const roomTraining=s.tutorialStep>=9&&ops.serial===0&&chosenOperator&&!animal&&held.length>0;
 const firstShift=needsFirstShift(s);
 const training=firstShift||s.tutorialStep>=9&&!trainingHidden&&ops.serial<=1&&!ops.archive&&!ops.jobs.some(job=>job.status==='done');
 const holdMax=Math.max(1,Math.ceil(s.rooms/3));
 function act(action:(before:V10)=>V10){
  setState(before=>before?action(before):before);
 }
 function chooseRoom(next:Room){
  setRoom(next);setTask(null);
 }
 function chooseOperator(id:Operator){setOperator(id);setChosenOperator(true);setTask(null);}
 function assign(kind:FacilityJobKind,method?:string){
  act(prev=>assignFacilityJob(prev,operator,kind,animal?.id,method));setTask(null);
 }
 function openAction(kind:FacilityJobKind){
  if(kind==='study'||kind==='feed'||kind==='heal'||kind==='comfort'){setTask(kind);return;}
  assign(kind);
 }
 function workRoom(job:FacilityJob|undefined,id:Operator):Room{
  if(!job)return posts[id];
  if(job.kind==='study')return 'lab';
  if(job.kind==='rest'||job.kind==='medical')return 'medical';
  if(job.kind==='repair')return 'generator';
  if(job.kind==='patrol')return 'q1';
  const subject=held.find(animal=>animal.id===job.subject);
  return subject?(['q1','q2','q3'] as const)[(subject.room-1)%3]:posts[id];
 }
 function jobButton(kind:FacilityJobKind){
  const reason=facilityJobBlock(s,operator,kind,animal?.id);
  const job=JOBS[kind];
  const resource=job.resource==='food'?'식량 1':job.resource==='medicine'?'의약품 1':job.resource==='parts'?'부품 1':null;
  return <div className="ark-ops-action" key={kind}><button type="button" disabled={!!reason} onClick={()=>openAction(kind)}
   data-guide={firstShift&&chosenOperator&&!firstJob&&kind==='patrol'}
   title={reason??undefined}><span>{job.label}</span><small>{jobDuration(s,operator,kind)+(operator==='manager'?5:10)}분{resource&&' · '+resource}</small></button>
   {reason&&<small>{reason}</small>}</div>;
 }
 const situation=s.security?.incident||s.voice?.pending?'격리 경보':ops.blackout?'격리 계통 차단':s.power<20?'감시망 전력 부족':'격리 계통 정상';
 const latest=ops.events.at(-1);
 const previous=ops.archive;
 const requisition=ops.requisition;
 const requestedItem=requisition?SUPPLY_CATALOG[requisition.kind]:null;
 const care=animal&&task&&(['feed','heal','comfort'] as FacilityJobKind[]).includes(task)?getCareScenario(animal,task as CareAction,s.day):null;
 return <section className="ark-facility" aria-label="시설 운영 지도">
  <header className="ark-facility-header">
   <div className="ark-shift-id"><span>ARK // FACILITY FLOOR</span><h2>시설 운영</h2></div>
   <div className="ark-shift-clock" aria-label="근무 시간"><small>DAY {String(s.day).padStart(3,'0')}</small><strong>{clockLabel(ops.minute)}</strong></div>
   <div className="ark-clock-controls" role="group" aria-label="시설 시간 조작">
    {([0,1,2,4] as const).map(value=><button type="button" key={value} aria-pressed={speed===value}
     aria-label={value===0?'시설 일시정지':`시설 배속 ${value}배`} onClick={()=>setSpeed(value)}>{value===0?<Pause size={15}/>:value===1?<Play size={14}/>:`×${value}`}</button>)}
    <button type="button" className="ark-clock-jump" data-guide={training&&!!firstJob} disabled={paused||ops.minute>=SHIFT_END} onClick={()=>act(before=>advanceFacility(before,nextFacilityMilestone(before)))}>
     <FastForward size={14}/>{ops.jobs.some(j=>j.status==='active')?'업무 완료까지':'한 시간 진행'}</button>
   </div>
   <button type="button" className="ark-grid-toggle" aria-pressed={powerView} onClick={()=>setPowerView(x=>!x)}><Zap size={15}/> 전력망</button>
  </header>
  {training&&<div className="ark-floor-training">
   <b>EVE · 첫 근무</b><span>{firstJob?'진행 속도를 올리거나 업무가 끝날 때까지 시간을 진행하세요. 이동과 작업 단계를 지도에서 확인할 수 있습니다.':
    !chosenOperator?'지도나 근무 목록에서 업무를 맡길 사람을 선택하세요.':
    firstShift?'관제실에서 「격리동 순찰」을 배정하세요. 순찰을 마치면 외곽 신호를 조사할 수 있습니다.':
    !held.length?'격리동 순찰을 맡겨 첫 근무를 시작하세요. 순찰을 마치면 외곽 위협이 낮아집니다.':
    !animal?'개체가 있는 격리실을 선택하세요.':'행동 관찰을 배정해 개체가 반응하는 방식을 기록하세요.'}</span>
   <button type="button" onClick={()=>firstShift?act(before=>concludeFirstShift(before,true)):setTrainingHidden(true)}>{firstShift?'첫 근무 실습 건너뛰기':'안내 접기'}</button>
  </div>}
  <div className="ark-facility-body">
   <div className="ark-floor-world">
    <div className="ark-floor-map" role="group" aria-label="격리 연구시설 평면도" data-grid={powerView} data-blackout={ops.blackout}>
     {/* eslint-disable-next-line @next/next/no-img-element */}
     <img className="ark-floor-art" src="/assets/gameplay/facility/operations-v2.webp" alt="" decoding="async"/>
     {powerView&&<svg className="ark-floor-conduits" viewBox="0 0 100 56.28" aria-hidden="true"><path d="M13.2 12V27.85H87.3M37.9 12V44M62.6 12V44M87.3 12V44M13.2 27.85V44"/></svg>}
     {ROOMS.map((id,i)=>{
      const slot=i>=5?page*3+i-4:0;
      const contained=held.find(a=>a.room===slot);
      const circuit=id==='lab'?'synthesis':id==='control'?'cctv':id==='medical'?'infirmary':slot?'containment':null;
      const dark=ops.blackout||(id==='control'&&s.power<=20)||!!(circuit&&s.facilities[circuit]&&!isFacilityPowered(s,circuit));
      const dangerous=!!contained&&(contained.stress>=65||isMutant(contained));
      return <button type="button" className="ark-floor-room" key={id} data-offline={dark} data-risk={dangerous}
       data-guide={training&&roomTraining&&!!contained}
       data-feeder={!!ops.policies.feeder&&s.power>=20&&!!contained&&latest?.text.includes('자동 급식기 · '+contained.name)&&latest.minute===ops.minute}
       aria-pressed={room===id} aria-label={slot?`격리실 ${slot}${contained?' · '+contained.name:''}`:labels[id]} onClick={()=>chooseRoom(id)}
       style={{left:`${(i%4)*25}%`,top:i<4?'0%':'60%'}}>
       {contained&&<span className="ark-floor-animal" data-agitated={dangerous}><FieldPixelSprite src={`/assets/animals/${contained.id}_${isMutant(contained)?'mutant':'uncanny'}.png`} resolution={34}/></span>}
       <span className="ark-floor-room-label"><i/>{slot?`Q${String(slot).padStart(2,'0')}`:labels[id]}{dangerous&&<b>경계</b>}</span>
      </button>;
     })}
     {staffOnMap.map((id,index)=>{
      const job=ops.jobs.find(j=>j.operator===id&&j.status==='active');
      const member=s.crew?.members.find(m=>m.id===id);
      const subject=held.find(a=>a.id===job?.subject);
      const previous=ops.jobs.filter(task=>task.operator===id&&task.status==='done').at(-1);
      const lastRoom=workRoom(previous,id);
      const roomTarget=workRoom(job??previous,id);
      if(subject&&job?.kind!=='study'&&Math.floor((subject.room-1)/3)!==page)return null;
      const moving=!!job&&ops.minute<job.arrives;
      const progress=job?Math.min(1,(ops.minute-job.started)/Math.max(1,job.arrives-job.started)):1;
      const point=routePosition(lastRoom,roomTarget,progress);
      const heading=routePosition(lastRoom,roomTarget,Math.min(1,progress+.05));
      const pose:ShiftPose|undefined=member&&member.hp<35&&!job?'hurt':moving?(heading.y<point.y?'north':'south'):
       job?.kind==='rest'?'rest':job&&id!=='manager'&&specialistJobs[id].includes(job.kind)?'work':undefined;
      return <button type="button" className="ark-floor-worker" data-moving={moving} data-working={!!job&&!moving} key={id}
       aria-label={`${name(id)} 위치`} aria-pressed={operator===id} onClick={()=>chooseOperator(id)}
       style={{left:`${point.x+(id==='wolf'?3:id==='manager'?-3:0)}%`,top:`${point.y-index*.45}%`}}>
       <ShiftSprite id={id} pose={pose} mirror={moving&&heading.x<point.x}/></button>;
     })}
    </div>
    <div className="ark-floor-status">
     <span data-alert={s.power<20||ops.blackout}><Activity size={14}/> {situation}</span>
     <span>전력 <b>{s.power}%</b> · 식량 <b>{s.food}</b> · 부품 <b>{s.parts}</b></span>
     {holdMax>1&&<label>격리동 <select value={page} onChange={e=>{setPage(Number(e.target.value));setTask(null);}}>{Array.from({length:holdMax},(_,i)=><option key={i} value={i}>{i+1} 구역</option>)}</select></label>}
    </div>
    <div className="ark-floor-crew" aria-label="근무 직원">
     {(['manager',...(s.crew?.members??[]).map(member=>member.id)] as Operator[]).map(id=>{
      const job=ops.jobs.find(j=>j.operator===id&&j.status==='active');
      const active=crew.includes(id);
      return <button type="button" key={id} aria-pressed={operator===id} disabled={!active} data-guide={training&&!chosenOperator&&ops.serial===0&&active} onClick={()=>chooseOperator(id)}>
       <FieldPixelSprite src={sprite(id)} resolution={26}/><span><b>{name(id)}</b><small>{!active?'근무 불가':job?ops.minute<job.arrives?'이동 중':JOBS[job.kind].label:'대기'}</small></span></button>;
     })}
    </div>
   </div>
   <aside className="ark-floor-console" aria-label="시설 제어">
    <header><span>{roomNumber?`QUARANTINE / Q${String(roomNumber).padStart(2,'0')}`:'ARK // '+room.toUpperCase()}</span>
     <h3>{animal?.name??(roomNumber?'격리실 '+roomNumber:labels[room])}</h3></header>
    {animal&&<div className="ark-floor-specimen">
     <dl><div><dt>건강</dt><dd>{animal.hp}</dd></div><div><dt>스트레스</dt><dd>{animal.stress}</dd></div><div><dt>허기</dt><dd>{animal.hunger??22}</dd></div></dl>
     <p>{getCareScenario(animal,'observe',s.day).cue}</p>
    </div>}
    {room==='generator'&&<>
     <div className="ark-grid-readout"><span>발전 <b>+{grid.output}</b></span><span>부하 <b>−{grid.demand}</b></span><span>연료 <b>{s.fuel}</b></span><span>예비 <b>{grid.reserve}/30</b></span></div>
     <p>30분당 전력 변동 · 발전기 상태 {ops.condition}%{grid.quarterHours!==null&&` · 약 ${grid.quarterHours*15}분 후 전력 소진`}</p>
     <button type="button" aria-pressed={ops.generator} onClick={()=>act(before=>configureFacility(before,'generator'))}><Zap size={15}/> 발전기 {ops.generator?'정지':'가동'}</button>
     <details className="ark-floor-policy"><summary><Zap size={14}/> 공통 배전 우선순위</summary>
      <p>낮과 밤에 같은 순서로 배전합니다. 예비 배터리는 격리와 감시를 지원합니다.</p>
      {normalizeFacilityPowerOrder(s.facilityPowerPriority).map((id,index)=>{
       const enabled=facilityCircuitEnabled(s,id);
       return <div className="ark-circuit-entry" key={id}><b>{FACILITY_POWER_LABEL[id]}</b>
        <small>{!s.facilities[id]?'시설 미복구':!enabled?'수동 차단':isFacilityPowered(s,id)?'전력 공급':'전력 대기'}</small>
        <div className="ark-circuit-actions">
         <button type="button" disabled={index===0} aria-label={FACILITY_POWER_LABEL[id]+' 배전 올리기'} onClick={()=>act(before=>setFacilityPowerPriority(before,id,-1))}>↑</button>
         <button type="button" disabled={index===3} aria-label={FACILITY_POWER_LABEL[id]+' 배전 내리기'} onClick={()=>act(before=>setFacilityPowerPriority(before,id,1))}>↓</button>
         <button type="button" disabled={!s.facilities[id]} aria-pressed={enabled} aria-label={FACILITY_POWER_LABEL[id]+(enabled?' 차단':' 연결')}
          onClick={()=>act(before=>setFacilityCircuit(before,id,!enabled))}>{enabled?'차단':'연결'}</button>
        </div>
       </div>;
      })}
     </details>
     {jobButton('repair')}
    </>}
    {room==='control'&&<><p>EVE · 직원을 선택한 뒤 격리실을 확인하세요. 업무를 배정하면 이동과 결과를 지도에서 볼 수 있습니다.</p>
     <button type="button" onClick={()=>onNavigate(s.facilities.cctv?'cctv':'upgrades')}><Radio size={15}/> {s.facilities.cctv?'CCTV 열기':'감시망 복구'}</button>
     {jobButton('patrol')}<button type="button" onClick={onNight}>야간 운영 <ArrowRight size={15}/></button></>}
    {room==='lab'&&<><p>현장 관찰을 기록하면 격리실에서 개체별 가설을 검증할 수 있습니다.</p>
     {ops.researchTrace&&<section className="ark-requisition" aria-label="신호 이상 연구">
      <b>비정상 반복 신호 · {s.animals.find(a=>a.id===ops.researchTrace?.subject)?.name??'개체 기록'}</b>
      <p>기록 당시 오염 {ops.researchTrace.contamination} · 스트레스 {ops.researchTrace.stress}</p>
      <button type="button" disabled={s.power<5||!isFacilityPowered(s,'synthesis')||!held.some(a=>a.id===ops.researchTrace?.subject)}
       onClick={()=>act(before=>resolveFacilityTrace(before,'compare'))}>이전 신호와 대조 · 전력 5</button>
      <button type="button" onClick={()=>act(before=>resolveFacilityTrace(before,'stabilize'))}>자극 중단 · 안정화</button>
     </section>}
     <button type="button" onClick={()=>onNavigate(s.facilities.synthesis?'research':'upgrades')}><FlaskConical size={15}/> {s.facilities.synthesis?'공명 연구 열기':'연구 설비 복구'}</button></>}
    {room==='medical'&&<><p>선택한 직원이 휴식합니다. 부상자는 다른 직원에게 처치를 맡길 수 있습니다.</p>{jobButton('rest')}
     {(s.crew?.members??[]).filter(member=>member.hp>0&&member.hp<100&&member.mind>0&&member.lastCareDay!==s.day).map(member=>
      <button type="button" key={member.id} disabled={!!facilityJobBlock(s,operator,'medical')} onClick={()=>act(before=>assignFacilityJob(before,operator,'medical',undefined,member.id))}>
       {name(member.id)} 처치 <small>건강 {member.hp} · 의약품 1</small></button>)}</>}
    {room==='airlock'&&<><button type="button" onClick={()=>onNavigate('expedition')}>출동 준비 <ArrowRight size={15}/></button>
     <button type="button" onClick={()=>onNavigate('supplies')}>보급 창고 <ArrowRight size={15}/></button>
     {requisition&&requestedItem&&<section className="ark-requisition" aria-label="EVE 보급 요청">
      <b>{requestedItem.name} {requestedItem.quantity}개 · {requestedItem.price} CR</b><p>{requisition.reason}</p>
      <button type="button" disabled={s.credits<requestedItem.price} onClick={()=>act(before=>handleFacilityRequisition(before,true))}>보급 요청 승인</button>
      <button type="button" onClick={()=>act(before=>handleFacilityRequisition(before,false))}>오늘 보류</button>
     </section>}</>}
    {animal&&<div className="ark-floor-commands">
     {(['observe','feed','heal','comfort','clean','play','study'] as const).map(jobButton)}
     <button type="button" onClick={()=>onNavigate('animals')}>개체 상세 기록 <ArrowRight size={14}/></button>
    </div>}
    {roomNumber>0&&!animal&&<p>{roomNumber>s.rooms?'아직 복구되지 않은 격리실입니다.':'현재 비어 있습니다. 구조한 개체를 이곳에 배정할 수 있습니다.'}</p>}
    {care&&task&&<div className="ark-floor-plan">
     <strong>{CARE_ACTIONS[care.kind].title} 방법</strong><p>{care.cue}</p>
     {care.options.map(option=><button type="button" key={option} onClick={()=>assign(task,option)}>{option}</button>)}
     <button type="button" onClick={()=>setTask(null)}>돌아가기</button>
    </div>}
    {task==='study'&&<div className="ark-floor-plan"><label>검증할 가설 <select value={hypothesis} onChange={e=>setHypothesis(e.target.value)}>
     {Object.entries(FACILITY_HYPOTHESES).map(([id,label])=><option value={id} key={id}>{label}</option>)}
    </select></label><button type="button" onClick={()=>assign('study',hypothesis)}>검증 배정 · 전력 3</button></div>}
    <div className="ark-current-duty"><span>{name(operator)} · 피로 {ops.fatigue[operator]??0}</span>
     {currentJob?<><b>{JOBS[currentJob.kind].label} · {ops.minute<currentJob.arrives?'이동 중':'작업 중'} · {clockLabel(currentJob.ends)} 종료</b>
      <progress value={ops.minute-currentJob.started} max={currentJob.ends-currentJob.started} aria-label="업무 진행"/>
      <button type="button" onClick={()=>act(before=>cancelFacilityJob(before,currentJob.id))}>업무 취소</button></>:<small>배정 대기</small>}</div>
    {room==='generator'&&<details className="ark-floor-policy"><summary><Settings2 size={14}/> 운영 자동화</summary>
     {(Object.entries(POLICIES) as [Policy,(typeof POLICIES)[Policy]][]).map(([id,p])=><div key={id}>
      <b>{p.name}</b><p>{p.explain}</p>
      <button type="button" disabled={!!policyBlock(s,id)} title={policyBlock(s,id)??undefined} aria-pressed={!!ops.policies[id]} onClick={()=>act(before=>configureFacility(before,id))}>
       {ops.installed[id]?(ops.policies[id]?'가동 중 · 정지':'대기 중 · 가동'):`설치 · 고철 ${p.scrap} · 부품 ${p.parts} · 지식 ${p.knowledge}${id==='reserve'?' · 전지 1':''}`}</button>
     </div>)}
     {ops.installed.feeder&&<label>자동 급식 허기 기준 <select value={ops.feedThreshold} onChange={e=>act(before=>setFeedThreshold(before,Number(e.target.value) as 45|60|75))}>
      <option value={45}>조기 배식</option><option value={60}>표준 배식</option><option value={75}>식량 절약</option>
     </select></label>}
    </details>}
   </aside>
  </div>
  <div className="ark-floor-log" aria-live="polite"><span>EVE</span>{latest?<><time>{clockLabel(latest.minute)}</time><b data-alert={latest.alert}>{latest.text}</b></>:<b>격리실 또는 발전실을 선택해 첫 근무를 시작하세요.</b>}
   {previous&&<details><summary>전일 운영 보고</summary><p>DAY {previous.day} · 완료 {previous.done}건 · 미완료 {previous.stopped}건 · 자동화 {previous.savedMinutes}분 절약</p>
    {previous.balance&&<div className="ark-floor-balance">{Object.entries(previous.balance).filter(([,amount])=>amount!==0).map(([id,amount])=>
     <span key={id} data-change={amount>0?'gain':'loss'}>{stockLabels[id as keyof FacilityStock]} <b>{amount>0?'+':''}{amount}</b></span>)}</div>}
    {previous.events.map((event,index)=><p key={index}>{clockLabel(event.minute)} · {event.text}</p>)}</details>}</div>
  {telemetry}
 </section>;
}
