import type {FacilityId,V10} from './game-v10';

export type FacilityPowerState={day:number;powered:FacilityId[];shed:FacilityId[];spent:number;reserveSpent?:number};
export const FACILITY_POWER_ORDER:FacilityId[]=['cctv','containment','infirmary','synthesis'];
export const FACILITY_POWER_DRAW:Record<FacilityId,number>={cctv:3,containment:2,infirmary:3,synthesis:2};
export const FACILITY_POWER_LABEL:Record<FacilityId,string>={cctv:'CCTV 감시망',containment:'격리 보강',infirmary:'진료·검시실',synthesis:'공명 연구실'};

export function normalizeFacilityPowerOrder(order:unknown):FacilityId[]{
 const valid=Array.isArray(order)?order.filter((id):id is FacilityId=>FACILITY_POWER_ORDER.includes(id as FacilityId)):[];
 return [...new Set([...valid,...FACILITY_POWER_ORDER])];
}

export function setFacilityPowerPriority(s:V10,id:FacilityId,delta:-1|1):V10{
 const order=normalizeFacilityPowerOrder(s.facilityPowerPriority),index=order.indexOf(id),target=index+delta;
 if(index<0||target<0||target>=order.length)return s;
 const next=structuredClone(s) as V10;const changed=[...order];[changed[index],changed[target]]=[changed[target],changed[index]];
 next.facilityPowerPriority=changed;next.lastOutcome=`배전 순서 변경: ${changed.map(x=>FACILITY_POWER_LABEL[x]).join(' → ')}`;
 return next;
}

export function facilityCircuitEnabled(s:V10,id:FacilityId):boolean{
 return !!s.facilities?.[id]&&!s.facilityOps?.disabledCircuits?.includes(id)&&(id!=='synthesis'||s.facilityOps?.researchPower!==false);
}

export function facilityDayOutput(s:V10):number{
 const ops=s.facilityOps;
 return ops?.generator&&ops.condition>=15&&(s.fuel>0||ops.burnLeft>0)?(s.origin==='engineer'?6:5):0;
}

export function protectedPowerReserve(s:V10):number{
 return s.facilityOps?.policies.reserve?s.facilityOps.reserve:0;
}

export function previewFacilityPower(s:V10,power:number,daytime=false,reserve=protectedPowerReserve(s)):FacilityPowerState{
 const order=normalizeFacilityPowerOrder(s.facilityPowerPriority);
 const powered:FacilityId[]=[],shed:FacilityId[]=[];
 let remaining=Math.max(0,power),spent=0,reserveSpent=0;
 for(const id of order){
  if(!facilityCircuitEnabled(s,id))continue;
  const draw=daytime?1:FACILITY_POWER_DRAW[id];
  // Only the two safety circuits can draw from emergency storage.
  const emergency=id==='containment'||id==='cctv'?reserve-reserveSpent:0;
  if(remaining+emergency<draw){shed.push(id);continue;}
  const fromGrid=Math.min(remaining,draw);
  remaining-=fromGrid;spent+=fromGrid;reserveSpent+=draw-fromGrid;
  powered.push(id);
 }
 return {day:s.day,powered,shed,spent,...(reserveSpent?{reserveSpent}:{})};
}

export function allocateFacilityPower(s:V10):FacilityPowerState{
 const result=previewFacilityPower(s,s.power);s.power=Math.max(0,s.power-result.spent);s.facilityPowerState=result;
 if(result.reserveSpent&&s.facilityOps)s.facilityOps.reserve-=result.reserveSpent;
 if(result.shed.length)logPowerShed(s,result.shed);
 return result;
}

export function isFacilityPowered(s:V10,id:FacilityId):boolean{
 if(!facilityCircuitEnabled(s,id))return false;
 const state=s.facilityPowerState;
 if(state?.day===s.day)return state.powered.includes(id);
 if(s.facilityOps?.day===s.day)return previewFacilityPower(s,Math.max(0,s.power+facilityDayOutput(s)-2),true).powered.includes(id);
 if(state?.day===s.day-1)return state.powered.includes(id);
 // Old saves have no dispatch record. Preserve their prior built-facility behavior until the next settlement.
 return !!s.facilities?.[id];
}

function logPowerShed(s:V10,shed:FacilityId[]){
 const names=shed.map(id=>FACILITY_POWER_LABEL[id]).join(' · ');
 s.eventHistory??=[];s.eventHistory.unshift(`DAY ${s.day} 야간 배전 차단: ${names}`);s.eventHistory=s.eventHistory.slice(0,120);
 s.lastOutcome=`전력 부족으로 ${names}의 야간 가동이 중단되었습니다. 우선순위와 발전량을 조정하세요.`;
}
