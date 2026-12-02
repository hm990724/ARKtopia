import {careDailyBlock,careMastery,getCareScenario,resolveCareChoice,type CareAction} from './care-interactions';
import {CREW_IDS,CREW_PROFILES,type CrewId} from './crew';
import type {FacilityId,V10} from './game-v10';
import {FACILITY_POWER_ORDER,facilityCircuitEnabled,facilityDayOutput,isFacilityPowered,previewFacilityPower,protectedPowerReserve,type FacilityPowerState} from './facility-power';
import {concludeFirstShift} from './first-shift';
import {habitatBlock,habitatState,manageHabitat} from './habitat-care';
import {buySupply,SUPPLY_CATALOG,type SupplyKind} from './supply-catalog';
import {FACILITY_HYPOTHESES,researchResponse,type FacilityHypothesis,type FacilityResearchTrace} from './facility-research';
import {noteCare,noteSpeciesTrait,recordCareResearch,recordSpecimen} from './specimen-archive';
import {cap,copy,isMutant,log,specs,type AnimalId} from './sim';

export const SHIFT_START=360;
export const SHIFT_END=1320;
export type FacilitySpeed=0|1|2|4;
export type Operator=CrewId|'manager';
export type FacilityJobKind=CareAction|'study'|'repair'|'patrol'|'rest'|'medical'|'clean'|'play';
export type Policy='feeder'|'sensor'|'reserve'|'triage'|'climate'|'logistics';
const OPERATING_POLICIES=['feeder','sensor','triage','climate','logistics'] as const;
const STOCK_KEYS=['food','medicine','parts','fuel','filters','scrap','knowledge','credits','power'] as const;
export type FacilityStock=Partial<Record<(typeof STOCK_KEYS)[number],number>>;
type Requisition={kind:SupplyKind;day:number;reason:string};
type JobStatus='active'|'done'|'stopped';
export type FacilityJob={
 id:number;kind:FacilityJobKind;operator:Operator;subject?:AnimalId;method?:string;
 started:number;arrives:number;ends:number;status:JobStatus;notice?:string;
};
type ShiftEntry={minute:number;text:string;alert?:boolean};
export type FacilityOperations={
 day:number;minute:number;serial:number;jobs:FacilityJob[];fatigue:Partial<Record<Operator,number>>;
 generator:boolean;burnLeft:number;condition:number;reserve:number;researchPower:boolean;
 disabledCircuits?:FacilityId[];dayDispatch?:FacilityPowerState;
 installed:Partial<Record<Policy,true>>;policies:Partial<Record<Policy,boolean>>;
 feedThreshold:45|60|75;events:ShiftEntry[];archive?:{day:number;done:number;stopped:number;savedMinutes:number;events:ShiftEntry[];balance?:FacilityStock};
 openingStock?:FacilityStock;requisition?:Requisition;requisitionHandledDay?:number;
 researchTrace?:FacilityResearchTrace;researchResolved?:AnimalId[];
 savedMinutes:number;blackout:boolean;
};
export const JOBS:Record<FacilityJobKind,{label:string;minutes:number;resource?:'food'|'medicine'|'parts'}>={
 feed:{label:'급식',minutes:20,resource:'food'},heal:{label:'치료',minutes:35,resource:'medicine'},
 comfort:{label:'안정화',minutes:25},observe:{label:'행동 관찰',minutes:30},
 study:{label:'반응 가설 검증',minutes:65},repair:{label:'설비 점검',minutes:45,resource:'parts'},
 patrol:{label:'격리동 순찰',minutes:40},rest:{label:'휴식',minutes:35},medical:{label:'직원 부상 처치',minutes:40,resource:'medicine'},
 clean:{label:'격리 환경 정비',minutes:30},play:{label:'환경 적응 활동',minutes:30}
};
export const POLICIES:Record<Policy,{name:string;explain:string;scrap:number;parts:number;knowledge:number}>={
 feeder:{name:'자동 급식기',explain:'급식법이 확인된 개체에게 허기 기준을 넘으면 배식합니다.',scrap:10,parts:2,knowledge:4},
 sensor:{name:'행동 센서',explain:'안정된 개체의 관찰을 기록합니다. 스트레스가 높으면 중지합니다.',scrap:16,parts:2,knowledge:8},
 reserve:{name:'예비 배터리',explain:'남는 발전량을 저장하고 부족할 때 격리 계통에 먼저 공급합니다.',scrap:13,parts:2,knowledge:4},
 triage:{name:'EVE 긴급 진료 예약',explain:'건강이 낮은 직원이 복귀하면 대기 중인 의무관에게 처치를 예약합니다.',scrap:22,parts:3,knowledge:14},
 climate:{name:'격리 환경 제어',explain:'설비가 있는 방의 청결이 떨어지면 전력 2를 써서 종에 맞게 정화합니다.',scrap:18,parts:3,knowledge:12},
 logistics:{name:'보급 재고 감시',explain:'재고가 부족하면 출입구에 공급 요청을 남깁니다. 승인할 때만 CR을 씁니다.',scrap:12,parts:2,knowledge:8}
};
const duty:Partial<Record<FacilityJobKind,CrewId>>={feed:'fox',heal:'rabbit',comfort:'rabbit',observe:'deer',study:'deer',patrol:'wolf',medical:'rabbit',clean:'fox',play:'rabbit'};
const specimenJobs=new Set<FacilityJobKind>(['feed','heal','comfort','observe','study','clean','play']);
const operatorName=(id:Operator)=>id==='manager'?'담당자':CREW_PROFILES[id].post;
export const clockLabel=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
const facilityStock=(s:V10):FacilityStock=>Object.fromEntries(STOCK_KEYS.map(key=>[key,s[key]]));
const stockChange=(s:V10,opening:FacilityStock|undefined):FacilityStock|undefined=>opening&&
 Object.fromEntries(STOCK_KEYS.flatMap(key=>typeof opening[key]==='number'?[[key,s[key]-opening[key]!]]:[]));
export function validatedFacilityOperations(value:unknown):FacilityOperations|undefined{
 if(!value||typeof value!=='object')return;
 const o=value as FacilityOperations;
 if(!Number.isSafeInteger(o.day)||!Number.isSafeInteger(o.serial)||!Number.isInteger(o.minute)||o.minute<SHIFT_START||o.minute>SHIFT_END||
  !Number.isFinite(o.burnLeft)||o.burnLeft<0||o.burnLeft>4||!Number.isFinite(o.reserve)||o.reserve<0||o.reserve>30||
  !Number.isFinite(o.condition)||o.condition<0||o.condition>100||!Array.isArray(o.jobs)||o.jobs.length>45||
  !o.fatigue||!o.installed||!o.policies||!Array.isArray(o.events)||!Number.isFinite(o.savedMinutes)||![45,60,75].includes(o.feedThreshold))return;
 if(o.jobs.some(j=>!j||!Object.hasOwn(JOBS,j.kind)||!['active','done','stopped'].includes(j.status)||
  !Number.isSafeInteger(j.id)||!(j.operator==='manager'||CREW_IDS.includes(j.operator))||
  !Number.isInteger(j.started)||!Number.isInteger(j.arrives)||!Number.isInteger(j.ends)||j.started<SHIFT_START||
  j.arrives<j.started||j.ends<j.arrives||j.ends>SHIFT_END))return;
 const request=o.requisition;
 const research=o.researchTrace;
 return {...o,
  disabledCircuits:Array.isArray(o.disabledCircuits)?FACILITY_POWER_ORDER.filter(id=>o.disabledCircuits?.includes(id)):undefined,
  requisition:request&&Object.hasOwn(SUPPLY_CATALOG,request.kind)&&Number.isInteger(request.day)&&typeof request.reason==='string'?request:undefined,
  researchTrace:research&&specs.some(spec=>spec.id===research.subject)&&Object.hasOwn(FACILITY_HYPOTHESES,research.method)?research:undefined,
  researchResolved:Array.isArray(o.researchResolved)?o.researchResolved.filter(id=>specs.some(spec=>spec.id===id)):undefined
 };
}

export function facilityOperations(s:V10):FacilityOperations{
 const before=s.facilityOps;
 if(before?.day===s.day)return before;
 return {
  day:s.day,minute:SHIFT_START,serial:before?.serial??0,jobs:[],fatigue:{},
  generator:before?.generator??false,burnLeft:before?.burnLeft??0,condition:before?.condition??100,
  reserve:before?.reserve??0,researchPower:before?.researchPower??true,
  disabledCircuits:before?.disabledCircuits,
  openingStock:facilityStock(s),requisition:before?.requisition,
  researchTrace:before?.researchTrace,researchResolved:before?.researchResolved,
  installed:before?.installed??{},policies:before?.policies??{},feedThreshold:before?.feedThreshold??60,
  events:[],blackout:false,savedMinutes:0,
  archive:before&&{day:before.day,done:before.jobs.filter(j=>j.status==='done').length,
   stopped:before.jobs.filter(j=>j.status!=='done').length,savedMinutes:before.savedMinutes,events:before.events.slice(-4),balance:stockChange(s,before.openingStock)}
 };
}
function active(s:V10){return s.phase==='day'&&!s.run&&!s.pending&&!s.pendingIncident&&!s.voice?.pending&&!s.horror?.pending&&!s.headquarters?.pendingScene&&!s.headquarters?.pendingAnimal&&!s.crew?.pendingTermination&&!s.crew?.pendingNightVote;}
function addEntry(ops:FacilityOperations,text:string,alert=false){
 ops.events=[...ops.events.slice(-19),{minute:ops.minute,text,alert}];
}
export function operatingCrew(s:V10):Operator[]{
 return ['manager',...CREW_IDS.filter(id=>s.crew?.members.some(m=>m.id===id&&m.hp>=20&&m.mind>=10))];
}
export function jobDuration(s:V10,operator:Operator,kind:FacilityJobKind){
 if(duty[kind]===operator||(kind==='repair'&&operator==='manager'&&s.origin==='engineer'))return Math.round(JOBS[kind].minutes*.75);
 return JOBS[kind].minutes;
}
function availableResource(s:V10,key:'food'|'medicine'|'parts'){
 return s[key]-facilityOperations(s).jobs.filter(job=>job.status==='active'&&JOBS[job.kind].resource===key).length;
}
export function facilityJobBlock(s:V10,operator:Operator,kind:FacilityJobKind,subject?:AnimalId){
 const ops=facilityOperations(s);
 if(!active(s))return '진행 중인 사건이나 출동을 먼저 마쳐 주세요.';
 if(!operatingCrew(s).includes(operator))return '부상 또는 정신 오염으로 근무할 수 없습니다.';
 if(ops.jobs.some(j=>j.status==='active'&&j.operator===operator))return '이미 다른 업무를 수행 중입니다.';
 if(ops.minute+10+jobDuration(s,operator,kind)>SHIFT_END)return '교대 종료까지 시간이 부족합니다.';
 if(kind!=='rest'&&(ops.fatigue[operator]??0)>=75)return '먼저 휴식이 필요합니다.';
 const resource=JOBS[kind].resource;
 if(resource&&availableResource(s,resource)<1)return '예약된 물자를 제외하면 소모품이 부족합니다.';
 if(specimenJobs.has(kind)){
  const animal=s.animals.find(a=>a.id===subject&&a.alive);
  if(!animal||s.security?.escapedIds.includes(animal.id))return '격리 중인 개체를 선택하세요.';
  if(s.security?.incident?.animalId===animal.id&&s.security.incident.status!=='alert')return '격리문 손상 또는 이탈이 발생했습니다. CCTV에서 먼저 대응하세요.';
  if(s.tutorialStep<9&&animal.tutorialProtected)return '첫 개체는 EVE의 격리실 실습에서 관찰해 주세요.';
  if(ops.jobs.some(j=>j.status==='active'&&j.subject===subject))return '이미 해당 개체에 업무가 예약되어 있습니다.';
  if(kind==='clean'||kind==='play')return habitatBlock(s,animal,kind,false);
  if(kind!=='study')return careDailyBlock(animal,kind as CareAction,s.day);
  if(!s.facilities.synthesis||!animal.records)return '병리·검시실 복구와 행동 관찰이 필요합니다.';
  if(!isFacilityPowered(s,'synthesis')||s.power<20)return '연구 계통의 전력을 연결하세요.';
  if(animal.stress>=65)return '개체가 진정한 뒤 실험을 시작하세요.';
  if(ops.jobs.some(j=>j.kind==='study'&&j.subject===subject&&j.status==='done'))return '오늘 이 개체의 실험은 완료했습니다.';
 }
 return null;
}
export function assignFacilityJob(s:V10,operator:Operator,kind:FacilityJobKind,subject?:AnimalId,method?:string):V10{
 if(facilityJobBlock(s,operator,kind,subject))return s;
 if(kind==='medical'&&(!s.crew?.members.some(m=>m.id===method&&m.hp>0&&m.hp<100&&m.mind>0&&m.lastCareDay!==s.day)||
  facilityOperations(s).jobs.some(j=>j.status==='active'&&j.kind==='medical'&&j.method===method)))return s;
 const n=copy(s) as V10,ops=n.facilityOps=facilityOperations(n);
 const arrives=ops.minute+(operator==='manager'?5:10);
 ops.jobs=[...ops.jobs.filter(j=>j.status==='active'),...ops.jobs.filter(j=>j.status!=='active').slice(-39),
  {id:++ops.serial,operator,kind,subject,method,started:ops.minute,arrives,ends:arrives+jobDuration(n,operator,kind),status:'active'}];
 addEntry(ops,`${operatorName(operator)} · ${JOBS[kind].label} 배정`);
 return n;
}
export function scheduleFacilityRoutine(s:V10,kind:FacilityJobKind,subject?:AnimalId):V10{
 const preferred=duty[kind];
 const crew=operatingCrew(s);
 const order=preferred?[preferred,...crew.filter(id=>id!==preferred)]:crew;
 for(const id of order){
  const next=assignFacilityJob(s,id,kind,subject);
  if(next!==s)return next;
 }
 return s;
}
export function cancelFacilityJob(s:V10,id:number):V10{
 if(!active(s)||!facilityOperations(s).jobs.some(j=>j.id===id&&j.status==='active'))return s;
 const n=copy(s) as V10,ops=n.facilityOps=facilityOperations(n),job=ops.jobs.find(j=>j.id===id)!;
 job.status='stopped';job.notice='지시 취소 · 소모품 반환';
 ops.fatigue[job.operator]=Math.min(100,(ops.fatigue[job.operator]??0)+Math.ceil((ops.minute-job.started)/5));
 addEntry(ops,`${operatorName(job.operator)} · ${JOBS[job.kind].label} 취소`);
 return n;
}
export function policyBlock(s:V10,key:Policy):string|null{
 if(!active(s))return '먼저 진행 중인 사건을 처리하세요.';
 if(facilityOperations(s).installed[key])return null;
 const cost=POLICIES[key];
 if(s.scrap<cost.scrap||availableResource(s,'parts')<cost.parts||s.knowledge<cost.knowledge)return '설치 자재 또는 연구 기록이 부족합니다.';
 if(key==='sensor'&&(!s.facilities.synthesis||!s.animals.some(a=>a.records>0)))return '연구실 복구와 개체 관찰 기록이 필요합니다.';
 if(key==='reserve'&&s.electricCells<1)return '설치용 예비 전지 1개 필요';
 if(key==='triage'&&(!s.facilities.infirmary||s.eve<40))return '의무실 복구와 EVE 코어 40 이상 필요';
 if(key==='climate'&&(!s.facilities.containment||!s.animals.some(a=>a.alive&&a.habitat?.installed)))return '격리 보강과 개체 환경 설비 설치 필요';
 if(key==='logistics'&&(!s.facilities.cctv||s.eve<40))return '감시망 복구와 EVE 코어 40 이상 필요';
 return null;
}
export function configureFacility(s:V10,key:'generator'|'researchPower'|Policy,value?:boolean):V10{
 if(!active(s))return s;
 if(key!=='generator'&&key!=='researchPower'&&policyBlock(s,key))return s;
 const n=copy(s) as V10,ops=n.facilityOps=facilityOperations(n);
 if(key==='generator'||key==='researchPower'){ops[key]=value??!ops[key];return n;}
 if(!ops.installed[key]){
  const cost=POLICIES[key];
  n.scrap-=cost.scrap;n.parts-=cost.parts;if(key==='reserve')n.electricCells--;
  ops.installed[key]=true;ops.policies[key]=true;addEntry(ops,cost.name+' 설치');
 }else ops.policies[key]=value??!ops.policies[key];
 return n;
}
export function setFacilityCircuit(s:V10,id:FacilityId,enabled:boolean):V10{
 if(!active(s)||!s.facilities[id]||!FACILITY_POWER_ORDER.includes(id)||facilityCircuitEnabled(s,id)===enabled)return s;
 const n=copy(s) as V10,ops=n.facilityOps=facilityOperations(n);
 ops.disabledCircuits=(ops.disabledCircuits??[]).filter(circuit=>id!==circuit);
 if(!enabled)ops.disabledCircuits.push(id);
 if(id==='synthesis')ops.researchPower=enabled;
 return n;
}
export function setFeedThreshold(s:V10,value:FacilityOperations['feedThreshold']):V10{
 if(!active(s)||!facilityOperations(s).installed.feeder||![45,60,75].includes(value))return s;
 return {...s,facilityOps:{...facilityOperations(s),feedThreshold:value}};
}
export function gridReadout(s:V10){
 const ops=facilityOperations(s);
 const output=facilityDayOutput(s);
 const demand=2+FACILITY_POWER_ORDER.filter(id=>facilityCircuitEnabled(s,id)).length+
  OPERATING_POLICIES.filter(policy=>ops.policies[policy]).length;
 return {output,demand,reserve:ops.reserve,quarterHours:s.power<=0?0:output>=demand?null:Math.ceil(s.power/(demand-output))*2};
}
function recordObservation(s:V10,id:AnimalId){
 recordCareResearch(s,id);
 const known=s.archive.knownTraits?.[id]??[];
 const next=[0,1,2].find(i=>!known.includes(i));
 if(next!==undefined)noteSpeciesTrait(s,id,next);
}
function applyCare(s:V10,id:AnimalId,kind:CareAction,method?:string):V10|null{
 const a=s.animals.find(x=>x.id===id&&x.alive);
 if(!a||s.security?.escapedIds.includes(id))return null;
 const scene=getCareScenario(a,kind,s.day);
 const selected=method===undefined?scene.correct:scene.options.indexOf(method);
 const applied=resolveCareChoice(s,id,kind,selected,false);
 if(!applied)return null;
 const n=applied.next as V10;
 if(applied.correct&&kind==='observe')recordObservation(n,id);
 noteCare(n,id,JOBS[kind].label,scene.options[selected],applied.correct,applied.message);
 n.facilityOps!.events=[...n.facilityOps!.events.slice(-19),{minute:n.facilityOps!.minute,text:`${a.name} · ${applied.correct?scene.reason:'반응이 예상과 달랐습니다. '+scene.reason}`,alert:!applied.correct}];
 return n;
}
function completeJob(s:V10,id:number):V10{
 const job=s.facilityOps!.jobs.find(j=>j.id===id)!;
 const {operator,kind,subject}=job;
 let n=s,message=JOBS[kind].label+' 완료',success=operatingCrew(s).includes(operator);
 if(success&&subject){
  const target=s.animals.find(a=>a.id===subject&&a.alive);
  if(!target||s.security?.escapedIds.includes(subject)||
   (s.security?.incident?.animalId===subject&&s.security.incident.status!=='alert'))success=false;
  else if(kind==='clean'||kind==='play'){
   n=manageHabitat(s,subject,kind,false);success=n!==s;
   if(success)message=n.lastOutcome;
  }else if(kind==='study'){
   success=s.power>=20&&isFacilityPowered(s,'synthesis')&&target.stress<65;
   if(success){
    s.power-=3;
    const method=job.method&&Object.hasOwn(FACILITY_HYPOTHESES,job.method)?job.method as FacilityHypothesis:'sound';
    const hypothesis=FACILITY_HYPOTHESES[method];
    const {positive,averse}=researchResponse(target,method,operator,s.facilityOps!.minute);
    if(positive)recordObservation(s,subject);
    else if(averse)target.stress=cap(target.stress+5);
    s.knowledge+=1;
    const observation=getCareScenario(target,'observe',s.day);
    const result=positive?'예상 반응을 확인해 개체 대응 기록에 반영했습니다.':averse?'자극을 피하며 경계했습니다.':'평소와 다른 반응이 없었습니다.';
    recordSpecimen(s,subject,hypothesis+' 실험',result+' '+observation.reason,'research');
    message=`${target.name} · ${hypothesis} · ${result}`;
    const ops=s.facilityOps!;
    if(!ops.researchTrace&&target.records>=3&&target.contamination>=45&&!ops.researchResolved?.includes(subject)){
     ops.researchTrace={subject,day:s.day,method,stress:target.stress,contamination:target.contamination};
     addEntry(ops,`EVE · ${target.name} 비정상 반복 신호. 연구실에서 추가 대응을 선택하세요.`,true);
    }
   }
  }else{const care=applyCare(s,subject,kind as CareAction,job.method);success=!!care;if(care)n=care;}
 }else if(success&&kind==='repair'){
  success=s.parts>0;
  if(success){s.parts--;s.facility=cap(s.facility+18);s.facilityOps!.condition=cap(s.facilityOps!.condition+35);}
 }else if(success&&kind==='patrol'){
  s.threat=cap(s.threat-(operator==='wolf'?9:5));
 }else if(success&&kind==='medical'){
  const patient=s.crew?.members.find(member=>member.id===job.method&&member.hp>0&&member.mind>0&&member.lastCareDay!==s.day);
  success=!!patient&&s.medicine>0;
  if(success&&patient){
   s.medicine--;patient.hp=cap(patient.hp+(operator==='rabbit'?28:18));patient.lastCareDay=s.day;
   message=`${CREW_PROFILES[patient.id].post} 처치 완료 · 건강 ${patient.hp}`;
  }
 }else if(success&&kind==='rest'){
  s.facilityOps!.fatigue[operator]=Math.max(0,(s.facilityOps!.fatigue[operator]??0)-50);
 }
 const ops=n.facilityOps!,completed=ops.jobs.find(j=>j.id===id)!;
 completed.status=success?'done':'stopped';
 completed.notice=success?message:'작업 중단 · 대상, 전력 또는 자원 상태가 바뀌었습니다.';
 if(kind!=='rest')ops.fatigue[operator]=Math.min(100,(ops.fatigue[operator]??0)+Math.ceil((ops.minute-completed.started)/4));
 addEntry(ops,`${operatorName(operator)} · ${completed.notice}`,!success);
 return success&&kind==='patrol'&&operator==='manager'?concludeFirstShift(n):n;
}
export function resolveFacilityTrace(s:V10,choice:'compare'|'stabilize'):V10{
 const trace=s.facilityOps?.researchTrace;
 if(!trace||!active(s))return s;
 const animal=s.animals.find(a=>a.alive&&a.id===trace.subject);
 if(choice==='compare'&&(s.power<5||!isFacilityPowered(s,'synthesis')||!animal||s.security?.escapedIds.includes(animal.id)))return s;
 const next=copy(s) as V10,ops=next.facilityOps!;
 const subject=next.animals.find(a=>a.alive&&a.id===trace.subject);
 const result=choice==='compare'?'이상 반복을 기존 관찰 신호와 대조했습니다. 유사 조건의 대응 지침을 기록했습니다.':'반복 자극을 끄고 긴장을 낮췄습니다. 자극을 재실행하지 않았습니다.';
 if(choice==='compare'){
  next.power-=5;next.knowledge+=2;
  recordObservation(next,trace.subject);
  if(subject)subject.stress=cap(subject.stress+4);
 }else if(subject)subject.stress=cap(subject.stress-9);
 recordSpecimen(next,trace.subject,'비정상 반복 신호',result,'research');
 ops.researchTrace=undefined;ops.researchResolved=[...new Set([...(ops.researchResolved??[]),trace.subject])];
 addEntry(ops,result);
 return next;
}
function makeRequisition(s:V10):Requisition|undefined{
 const count=s.animals.filter(a=>a.alive&&!s.security?.escapedIds.includes(a.id)).length;
 if(s.food<count)return {kind:'food',day:s.day,reason:'현재 식량으로 다음 배식을 모두 감당할 수 없습니다.'};
 if(s.filters<1)return {kind:'filter',day:s.day,reason:'야간 정화용 필터가 없습니다.'};
 if(s.fuel<2)return {kind:'fuel',day:s.day,reason:'발전기 연료가 예비선 아래입니다.'};
 if(s.medicine<1&&s.crew?.members.some(member=>member.hp>0&&member.hp<65))return {kind:'med',day:s.day,reason:'처치가 필요한 직원이 있고 의약품이 부족합니다.'};
}
export function handleFacilityRequisition(s:V10,approve:boolean):V10{
 const request=facilityOperations(s).requisition;
 if(!request||!active(s))return s;
 let next=copy(s) as V10;next.facilityOps=facilityOperations(next);
 if(approve){
  const purchased=buySupply(next,request.kind);
  if(purchased===next)return s;
  next=purchased;
 }
 const ops=next.facilityOps!;
 ops.requisition=undefined;ops.requisitionHandledDay=next.day;
 addEntry(ops,SUPPLY_CATALOG[request.kind].name+(approve?' 보급 도착':' 재주문 보류'));
 return next;
}
function runGrid(s:V10):V10{
 const ops=s.facilityOps!;
 const {output,demand}=gridReadout(s);
 if(output){
  if(!ops.burnLeft){s.fuel--;ops.burnLeft=4;}
  ops.burnLeft--;ops.condition=Math.max(0,ops.condition-1);
 }
 const budget=s.power+output;
 const reserve=protectedPowerReserve(s);
 const basicFromGrid=Math.min(budget,2),basicFromReserve=Math.min(2-basicFromGrid,reserve);
 const dispatch=previewFacilityPower(s,budget-basicFromGrid,true,reserve-basicFromReserve);
 ops.dayDispatch=dispatch;
 ops.reserve-=basicFromReserve+(dispatch.reserveSpent??0);
 let remaining=budget-basicFromGrid-dispatch.spent;
 const circuitFor={sensor:'synthesis',triage:'infirmary',climate:'containment',logistics:'cctv'} as const;
 const policies=OPERATING_POLICIES.filter(policy=>ops.policies[policy]&&
  (policy==='feeder'||dispatch.powered.includes(circuitFor[policy])));
 const poweredPolicies=policies.slice(0,remaining);
 remaining-=poweredPolicies.length;
 let charge=0;
 if(ops.policies.reserve&&output>demand&&s.power>=65){charge=Math.min(remaining,output-demand,30-ops.reserve);ops.reserve+=charge;}
 s.power=cap(remaining-charge);
 const blackout=basicFromGrid+basicFromReserve<2;
 if(blackout!==ops.blackout){
  ops.blackout=blackout;
  addEntry(ops,blackout?'EVE · 격리 계통 전력 차단. 감시와 자동화가 중지됩니다.':'EVE · 격리 계통에 전력이 돌아왔습니다.',blackout);
 }
 if(blackout){
  s.facility=cap(s.facility-1);
  for(const animal of s.animals.filter(a=>a.alive&&!a.tutorialProtected))animal.stress=cap(animal.stress+2);
 }
 if(s.power<20||s.eve<25||s.tutorialStep<9)return s;
 let n=s;
 for(const policy of ['feeder','sensor'] as const){
  if(!poweredPolicies.includes(policy))continue;
  const kind=policy==='feeder'?'feed':'observe';
  if(kind==='feed'&&availableResource(n,'food')<1)continue;
  const target=n.animals.find(a=>a.alive&&!isMutant(a)&&!n.security?.escapedIds.includes(a.id)&&
   n.security?.incident?.animalId!==a.id&&
   !careDailyBlock(a,kind,n.day)&&!n.facilityOps!.jobs.some(j=>j.status==='active'&&j.subject===a.id)&&
   (kind==='feed'?((a.hunger??22)>=ops.feedThreshold&&careMastery(a,'feed')>=1):(a.stress<55&&a.records>0)));
  if(!target)continue;
  const after=applyCare(n,target.id,kind);
  if(!after)continue;
  n=after;n.facilityOps!.savedMinutes+=JOBS[kind].minutes;
  addEntry(n.facilityOps!,`${POLICIES[policy].name} · ${target.name} ${JOBS[kind].label}`);
 }
 if(poweredPolicies.includes('triage')){
  const patient=n.crew?.members.filter(m=>m.hp>0&&m.hp<=65&&m.mind>0&&m.lastCareDay!==n.day).sort((a,b)=>a.hp-b.hp)[0];
  if(patient)n=assignFacilityJob(n,'rabbit','medical',undefined,patient.id);
 }
 if(poweredPolicies.includes('climate')){
  const target=n.animals.find(a=>a.alive&&!isMutant(a)&&n.security?.incident?.animalId!==a.id&&
   a.habitat?.installed&&habitatState(a).cleanliness<=45&&!habitatBlock(n,a,'clean',false)&&
   !n.facilityOps!.jobs.some(job=>job.status==='active'&&job.subject===a.id));
  if(target){
   n=manageHabitat(n,target.id,'clean',false);
   n.facilityOps!.savedMinutes+=JOBS.clean.minutes;
   addEntry(n.facilityOps!,`환경 제어 · ${target.name} 정화 완료`);
  }
 }
 if(poweredPolicies.includes('logistics')&&!n.facilityOps!.requisition&&n.facilityOps!.requisitionHandledDay!==n.day){
  const request=makeRequisition(n);
  if(request){n.facilityOps!.requisition=request;addEntry(n.facilityOps!,`EVE · ${SUPPLY_CATALOG[request.kind].name} 보급 요청`);}
 }
 return n;
}
export function advanceFacility(s:V10,minutes:number):V10{
 if(!active(s)||!Number.isFinite(minutes)||minutes<1)return s;
 const now=facilityOperations(s).minute,end=Math.min(SHIFT_END,now+Math.floor(minutes));
 if(now>=end)return s;
 let n=copy(s) as V10;n.facilityOps=facilityOperations(n);
 while(n.facilityOps!.minute<end){
  const ops:FacilityOperations=n.facilityOps!;
  const nextGrid=(Math.floor(ops.minute/30)+1)*30;
  const due=ops.jobs.filter(job=>job.status==='active');
  const minute=due.reduce((first,job)=>Math.min(first,Math.max(ops.minute+1,job.ends)),Math.min(end,nextGrid));
  ops.minute=minute;
  if(minute===nextGrid)n=runGrid(n);
  for(const job of due)if(job.ends<=minute)n=completeJob(n,job.id);
 }
 return n;
}
export function nextFacilityMilestone(s:V10):number{
 const ops=facilityOperations(s);
 const deadlines=ops.jobs.filter(j=>j.status==='active').map(job=>job.ends);
 if(!deadlines.length)return Math.min(60,SHIFT_END-ops.minute);
 return Math.max(1,Math.min(...deadlines)-ops.minute);
}
export function accountFacilitySortie(s:V10,steps:number):V10{
 if(!s.facilityOps||s.tutorialStep<9)return s;
 return advanceFacility(s,Math.min(90,20+Math.max(0,steps)*2));
}
export function beginFacilityShift(s:V10):void{
 if(!s.facilityOps||s.facilityOps.day===s.day)return;
 s.facilityOps=facilityOperations(s);
 const report=s.facilityOps.archive;
 if(report)log(s,'이전 교대 업무 보고',`완료 ${report.done}건 · 미완료 ${report.stopped}건 · 자동화 절약 ${report.savedMinutes}분.`,'info');
}
