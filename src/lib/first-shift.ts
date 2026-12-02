import type {V10} from './game-v10';

const STARTED='facility-first-shift';
const FINISHED='facility-first-shift-finished';
const SKIPPED='facility-first-shift-skipped';

export function beginFirstShift(s:V10):void{
 s.onboardingSeen=[...(s.onboardingSeen??[]),STARTED];
}
export function needsFirstShift(s:V10|null|undefined):boolean{
 const seen=s?.onboardingSeen??[];
 return !!s&&s.day===1&&s.tutorialStep===1&&seen.includes(STARTED)&&!seen.includes(FINISHED)&&!seen.includes(SKIPPED);
}
export function concludeFirstShift(s:V10,skipped=false):V10{
 if(!needsFirstShift(s))return s;
 return {...s,onboardingSeen:[...(s.onboardingSeen??[]),skipped?SKIPPED:FINISHED]};
}
