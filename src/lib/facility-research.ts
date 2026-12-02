import type {CrewId} from './crew';
import type {AnimalState} from './sim';
import {HUNT_TRAITS,type HuntTool} from './hidden-hunt';

export const FACILITY_HYPOTHESES={
 sound:'낮은 소리에 다가온다',night:'약한 빛을 따라 움직인다',meal:'익숙한 먹이에 다가온다',
 personnel:'익숙한 직원에게 경계를 낮춘다',rhythm:'교대 말에 활동량이 늘어난다',vitals:'생체 신호에 오염 반응이 남는다'
} as const;
export type FacilityHypothesis=keyof typeof FACILITY_HYPOTHESES;
export type FacilityResearchTrace={subject:AnimalState['id'];day:number;method:FacilityHypothesis;stress:number;contamination:number};
const duskSpecies=new Set<AnimalState['id']>(['fox','owl','lynx','moth','specter']);

export function researchResponse(animal:AnimalState,method:FacilityHypothesis,operator:CrewId|'manager',minute:number){
 if(method==='personnel'){
  const familiar=animal.bond>=42||operator==='rabbit'&&(animal.sickness??0)>=15||operator==='fox'&&(animal.hunger??22)>=45;
  return {positive:familiar,averse:!familiar&&animal.stress>=45};
 }
 if(method==='rhythm')return {positive:duskSpecies.has(animal.id)&&minute>=1020,averse:false};
 if(method==='vitals')return {positive:animal.contamination>=25||(animal.sickness??0)>=20,averse:false};
 const stimulus:HuntTool=method==='meal'?'bait':method==='night'?'light':'sound';
 const traits=HUNT_TRAITS[animal.id];
 return {positive:traits.likes.includes(stimulus),averse:traits.hates.includes(stimulus)};
}
