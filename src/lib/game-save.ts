import {loadGame,type V10} from './game-v10';

export const SAVE_KEY='last-enclosure-ark-v10';
export const MANUAL_SAVE_KEY=SAVE_KEY+':manual';
export const BACKUP_SAVE_KEY=SAVE_KEY+':checkpoint';
export const SAVE_VERSION=1;
export const MAX_SAVE_FILE_BYTES=8*1024*1024;

export function encodeSave(state:V10):string {
 return JSON.stringify({game:'ARKtopia',version:SAVE_VERSION,state});
}

/** Legacy localStorage files contain the state directly. Existing domain migration owns its defaults. */
export function decodeSave(text:string):V10 {
 const raw:unknown=JSON.parse(text);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('저장 기록의 형식이 잘못되었습니다.');
 const record=raw as Record<string,unknown>;
 if('game' in record&&(record.game!=='ARKtopia'||record.version!==SAVE_VERSION))throw new Error('이 버전의 저장 파일은 불러올 수 없습니다.');
 const data=('game' in record?record.state:record) as Partial<V10>|null|undefined;
 if(!data||!Number.isInteger(data.day)||(data.day??0)<1||!Array.isArray(data.animals)||
    data.animals.some(animal=>!animal||typeof animal.id!=='string')||
    !['day','night','finale','ending'].includes(data.phase??'')||
    ![data.ap,data.power,data.mind,data.credits].every(value=>typeof value==='number'&&Number.isFinite(value))){
  throw new Error('날짜나 자원 기록이 누락되었습니다.');
 }
 if(data.field&&(!Array.isArray(data.field.tiles)||!Array.isArray(data.field.visited)||
    !Number.isInteger(data.field.position)||data.field.position<0||data.field.position>=data.field.tiles.length)){
  throw new Error('탐사 좌표 기록이 손상되었습니다.');
 }
 const restored=loadGame(data);
 if(!restored)throw new Error('저장 기록을 복구할 수 없습니다.');
 return restored;
}

export function readGameSave(storage:Storage):{state:V10|null;notice:string} {
 let damaged=false;
 for(const [key,recovery] of [[SAVE_KEY,''],[BACKUP_SAVE_KEY,'최근 진행 기록에서 복구했습니다.'],[MANUAL_SAVE_KEY,'수동 저장 기록에서 복구했습니다.']] as const){
  // Do not load an old manual save automatically after an intentional reset.
  if(recovery&&!damaged)break;
  try{
   const raw=storage.getItem(key);
   if(raw)return {state:decodeSave(raw),notice:recovery};
  }catch{damaged=true}
 }
 return {state:null,notice:damaged?'자동 저장을 읽을 수 없습니다. 설정에서 저장 파일을 불러올 수 있습니다.':''};
}

/** Skip storage writes between logical events. Jobs, outages, rewards and encounters commit immediately. */
export function canDeferSave(before:V10,after:V10):boolean{
 const a=before.field,b=after.field;
 if(!a&&!b&&before.phase==='day'&&after.phase==='day'&&before.day===after.day){
  const earlier=before.facilityOps,later=after.facilityOps;
  // Facility timer steps have no side effects between job and grid deadlines.
  return !!earlier&&!!later&&later.minute>earlier.minute&&
   Math.floor(earlier.minute/30)===Math.floor(later.minute/30)&&
   !earlier.jobs.some(job=>job.status==='active'&&job.ends<=later.minute);
 }
 if(!a||!b||!before.run||!after.run||before.run.firstTutorial||after.run.firstTutorial||
   before.day!==after.day||before.phase!==after.phase||before.run.region!==after.run.region||
   before.pending||after.pending||before.capture||after.capture||a.choice||b.choice||a.combat||b.combat)return false;
 return before.scrap===after.scrap&&before.parts===after.parts&&before.knowledge===after.knowledge&&
  before.suppliesCollected===after.suppliesCollected&&before.clues===after.clues&&before.credits===after.credits&&
  before.power===after.power&&before.eve===after.eve&&before.ap===after.ap&&
  before.food===after.food&&before.pendingIncident===after.pendingIncident&&before.flashlight===after.flashlight&&
  a.lightOff===b.lightOff&&before.run.medkitUsed===after.run.medkitUsed&&
  (a.steps!==b.steps||a.threat?.position!==b.threat?.position||a.sporeSpread?.turn!==b.sporeSpread?.turn);
}
