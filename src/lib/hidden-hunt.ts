/** ECHO WARD 35 — fog-of-war observations and stale evidence tracking.
 * Invariant: exact position is exposed only inside permanently searched clearings. Regular searched
 * observations show historical footprints; a paid 'wait' action now grants only
 * a broad half-board bearing after the animal moves, not its precise tile.
 * Pure state transitions, deterministic seeded noise, serializable saves.
 */
import type {AnimalId} from './sim';
export const HUNT_SIZE=6;
export const huntSize=(s:Pick<HuntState,'size'|'terrain'>)=>s.size??(s.terrain.length===36?6:8);
export const HUNT_CELLS=HUNT_SIZE*HUNT_SIZE;
export type HuntTool='bait'|'sound'|'light'|'barrier';
export type HuntMode='search'|'net'|HuntTool|'wait'|'reveal';
export type CaptureMethod='net'|'cage'|'calm';
export type HuntCommand={type:HuntMode|'lesson-start'|'lesson-next';cell?:number;clue?:number;setting?:HuntSetting;method?:CaptureMethod;aim?:number};
export type Terrain='thicket'|'path'|'mud'|'water'|'ruin'|'root';
export type HuntSetting='quiet'|'dim'|'bright'|'cool-clean'|'warm-clean'|'cool-dirty'|'warm-dirty';
export type HuntObject={cell:number;kind:HuntTool;life:number;setting?:HuntSetting};
export type HuntLog={turn:number;message:string;kind:'hint'|'warning'|'event'|'error'};
/** Previously cleared squares remain visible. A live animal or its newest footprint
 * takes precedence over an old snapshot so movement stays observable in open ground.
 * Unsearched squares never reveal evidence from hidden engine state.
 */
export type HuntEvidence='footprint'|'rustle'|'regrowth'|'decoy'|'empty'|'caught';
export type HuntObservation={kind:HuntEvidence;turn:number};
export function observedEvidence(state:HuntState,cell:number):HuntObservation|null{
 if(!Number.isInteger(cell)||cell<0||cell>=huntSize(state)**2||!Object.hasOwn(state.searchedAt??{},String(cell)))return null;
 if(cell===state.position)return {kind:'caught',turn:state.turn};
 const trace=state.trail?.filter(t=>t.cell===cell&&state.turn-t.turn<=6).at(-1);
 if(trace){
  if(state.species==='axolotl'&&state.terrain[cell]==='water')return {kind:'regrowth',turn:trace.turn};
  if(state.species==='chimera'&&trace.turn%3===1)return {kind:'rustle',turn:trace.turn};
  return {kind:'footprint',turn:trace.turn};
 }
 const snapshot=state.observations?.[String(cell)];if(snapshot)return snapshot;
 if(state.footprints.includes(cell))return {kind:'footprint',turn:Math.max(0,state.turn-1)};
 if(ring8(state.position,huntSize(state)).includes(cell))return {kind:'rustle',turn:state.turn};
 return {kind:'empty',turn:state.turn};
}
export function observationAge(state:HuntState,cell:number):number{
 const evidence=observedEvidence(state,cell);
 return evidence?Math.max(0,state.turn-evidence.turn):-1;
}
export type HuntTutorialGuide={target:string;title:string;body:string;cell?:number;observe?:boolean;mode?:HuntMode;method?:CaptureMethod;clue?:number;step?:number};
export function huntTutorialGuide(state:HuntState):HuntTutorialGuide|null{
 if(state.lesson)return detailedHuntGuide(state);
 if(!state.tutorial||state.outcome!=='playing')return null;
 if(state.scanTurn===undefined)return {target:'hunt-listen',title:'포획 실습 · 소리로 범위 좁히기',body:'풀숲에서는 모습이 보이지 않습니다. 「소리 측정」을 쓰면 소리가 들린 구역이 지도에 표시됩니다. 먼저 소리를 들어 보세요.'};
 if(state.lastSearch?.found&&state.lastSearch.cell===state.position)return {target:'hunt-capture',cell:state.position,title:'포획 실습 · 그물 던지기',body:'토끼를 찾았습니다. 「직접 그물」을 선택한 뒤 노란 칸의 가운데를 눌러 던져 보세요. 그물이 닿아야 포획이 완료됩니다.'};
 const trail=state.trail?.[0]?.cell??state.previous;
 if(state.searchedAt[String(trail)]===undefined)return {target:'hunt-trail',cell:trail,title:'포획 실습 · 지나간 자리 조사',body:'「흔적 조사」를 선택하고 노란 칸을 눌러 풀숲을 살펴보세요. 발자국은 토끼가 지나간 자리입니다. 그 자리에 지금도 있다는 뜻은 아닙니다.'};
 const size=huntSize(state),dx=state.position%size-trail%size,dy=Math.floor(state.position/size)-Math.floor(trail/size);
 const direction=(dy<0?'위쪽':dy>0?'아래쪽':'')+(dx<0?' 왼쪽':dx>0?' 오른쪽':'');
 return {target:'hunt-escape',cell:state.position,title:'포획 실습 · 도망간 방향 좇기',body:`발자국이 ${direction.trim()||'다른 풀숲'}으로 이어집니다. 지금은 그물을 던지기 전에 노란 풀숲을 조사해 보세요. 다음 탐사에서는 발자국과 풀의 흔들림으로 도망간 곳을 직접 예상해야 합니다.`};
}

export const HUNT_LESSONS=[
 {type:'wait',title:'소리 측정',intro:'풀숲에서는 모습이 보이지 않습니다. 소리 측정으로 소리가 들리는 방향부터 좁혀 보세요.',result:'지도에 밝게 표시된 구역과 오른쪽 방향표를 살펴보세요. 청음은 넓은 범위를 알려 줍니다. 토끼의 정확한 위치는 흔적을 조사해야 알 수 있습니다.'},
 {type:'reveal',clue:0,title:'첫 행동 특성',intro:'왼쪽의 첫 기밀 행동을 열어 이 토끼가 무엇을 경계하는지 알아보세요.',result:'토끼는 큰 소리를 피합니다. 소리는 항상 유인 수단이 아닙니다. 이 특성을 기억하고 잔향 소리를 놓아 반응을 보겠습니다.'},
 {type:'sound',title:'소리에 대한 반응',intro:'잔향 소리를 선택한 뒤 노란 풀숲에 설치하세요. 토끼의 반응은 개체마다 다릅니다.',result:'신호가 퍼진 자리와 새로 남은 흔적을 살펴보세요. 토끼는 소리를 피해 이동합니다. 길을 몰아 줄 때 쓸 수 있지만 무작정 소리를 내면 포획이 어려워집니다.'},
 {type:'barrier',title:'경로 봉쇄',intro:'경로 봉쇄를 선택하고 노란 칸을 막으세요. 도주할 길 하나를 줄여 보는 실습입니다.',result:'붉게 막힌 칸으로는 들어갈 수 없습니다. 남은 길을 열어 둬야 원하는 쪽으로 유도할 수 있습니다. 봉쇄한 칸과 주변 통로를 비교해 보세요.'},
 {type:'reveal',clue:1,title:'두 번째 행동 특성',intro:'왼쪽의 두 번째 기밀 행동을 열어 이동 습성을 확인하세요.',result:'토끼는 평소 두 칸을 뛰지만 먹이 냄새에 반응하면 한 칸씩 접근합니다. 이제 먹이를 놓고 발자국이 가까워지는지 관찰하겠습니다.'},
 {type:'bait',title:'먹이로 유도',intro:'먹이 배치를 선택하고 노란 칸에 놓으세요. 소리와 달리 토끼가 좋아하는 자극입니다.',result:'먹이 근처의 발자국을 살펴보세요. 토끼가 먹이 쪽으로 한 칸 다가왔습니다. 좋아하는 자극으로 이동을 늦추면 위치를 예상하기 쉬워집니다.'},
 {type:'light',title:'유도 조명',intro:'유도 조명을 선택하고 노란 칸에 설치하세요. 빛에 대한 반응도 관찰해 봅니다.',result:'조명이 켜진 곳과 토끼의 이동 흔적을 비교하세요. 토끼는 강한 빛을 경계합니다. 빛을 좋아하는 개체에게는 같은 장비가 유인 수단이 됩니다.'},
 {type:'reveal',clue:2,title:'세 번째 행동 특성',intro:'마지막 기밀 행동을 열어 남은 습성을 확인하세요.',result:'먹이 냄새를 확인할 때는 움직임이 느려집니다. 세 특성을 함께 읽으면 무작정 찍는 대신 이동할 곳을 예상할 수 있습니다.'},
 {type:'net',title:'그물과 지난 발자국',intro:'직접 그물을 선택하고 노란 발자국 자리에 던져 보세요. 지나간 자리와 현재 위치의 차이를 확인합니다.',result:'토끼가 떠난 자리에는 그물이 빗나갑니다. 발자국은 이전 위치입니다. 다음에는 새 소리와 풀의 흔들림을 함께 보고 던지세요. 이번에는 유인 우리로 안전하게 확보하겠습니다.'},
 {type:'net',method:'cage',title:'유인 우리 설치',intro:'유인 우리를 선택한 뒤 노란 칸에 설치하세요. 좋아하는 먹이와 함께 쓰면 기다렸다가 포획할 수 있습니다.',result:'우리 표식과 토끼의 이동 흔적을 살펴보세요. 설치만으로 끝나지 않습니다. 토끼가 입구로 접근했을 때 한 턴 기다리면 자동 잠금이 작동합니다.'},
 {type:'wait',title:'우리로 접근할 시간 주기',intro:'소리 측정을 한 번 더 눌러 한 턴 기다리세요. 우리 안으로 들어오는 움직임과 잠금 효과를 확인합니다.',result:'유인 우리로 확보했습니다.'}
] as const;
export function detailedHuntGuide(state:HuntState):HuntTutorialGuide|null{
 if(!state.tutorial||state.outcome!=='playing'||!state.lesson)return null;
 const lesson=HUNT_LESSONS[state.lesson.step];
 if(!lesson)return null;
 const step=state.lesson.step,size=huntSize(state);
 const near=[state.position-size,state.position+1,state.position+size,state.position-1].filter(i=>i>=0&&i<size*size&&huntDistance(state.position,i,size)===1&&state.terrain[i]!=='water'&&!state.objects.some(o=>o.cell===i&&o.kind==='barrier'));
 const empty=near.find(i=>!state.objects.some(o=>o.cell===i))??near[0]??state.position;
 const cell=step===8?Array.from({length:size*size},(_,i)=>i).find(i=>huntDistance(i,state.position,size)>=3):empty;
 return {target:state.lesson.observing?'hunt-observe':lesson.type==='reveal'?'hunt-trait-'+lesson.clue:lesson.type==='wait'?'hunt-listen':'hunt-practice',cell:lesson.type==='wait'||lesson.type==='reveal'?undefined:cell,title:'포획 실습 · '+lesson.title,body:state.lesson.observing?lesson.result:lesson.intro,observe:state.lesson.observing,mode:lesson.type,method:'method' in lesson?lesson.method:undefined,clue:'clue' in lesson?lesson.clue:undefined,step};
}

export type HuntState={
 version:35;lesson?:{step:number;observing:boolean};trap?:{cell:number;life:number;armedTurn?:number}|null;calmProgress?:number;captureMethod?:CaptureMethod;size?:6|8;trail?:{cell:number;turn:number}[];species:AnimalId;tutorial:boolean;seed:number;turn:number;actions:number;maxActions:number;
 // Hidden except in searched clearings; the creature moves after an action.
 position:number;previous:number;footprints:number[];shaking:number[];
 terrain:Terrain[];objects:HuntObject[];revealed:boolean[];
 // Opened clearing remains marked forever. Only searches within the last two
 // turns contribute fear/avoidance; clearings are NOT solid obstacles.
 searchedAt:Record<string,number>;
 observations:Record<string,HuntObservation>;
 lastSearch:{cell:number;found:boolean;turn:number}|null;
 habits:Partial<Record<HuntTool,number>>;fear:number;predator:number;
 outcome:'playing'|'caught'|'escaped';resultText:string;lastEvent:string;log:HuntLog[];
 selectedCell:number|null;lastCommand:HuntMode|null;misses:number;
 // Broad sonar quadrant, never an exact animal location. Nullable for older saves.
 scanZone?:number|null;scanTurn?:number;
 cameraZone?:number|null;cameraTurn?:number;
 quietTurn?:number;
 // A four-cell snapshot earned through patient tracking; expires after movement.
 trailZone?:number|null;trailTurn?:number;
};
export type HuntResult={state:HuntState;changed:boolean;won:boolean;lost:boolean;penalty:{hp:number;parts:number;food:number;infection:number;threat:number}};
export type HuntTraits={title:string;short:string;hints:[string,string,string];speed:1|2|3;likes:HuntTool[];hates:HuntTool[];risk:string;};
export const HUNT_TRAITS:Record<AnimalId,HuntTraits>={
 rabbit:{title:'연속 도약',short:'위협을 느끼면 두 칸을 뛰어 달아납니다.',hints:['귀가 서 있으면 큰 소리 쪽을 피합니다.','일반 이동은 두 칸 도약하며, 먹이를 맡으면 한 칸만 다가갑니다.','풀숲에서 기다릴 때는 먹이 냄새를 확인하느라 움직임이 느려집니다.'],speed:2,likes:['bait'],hates:['sound','light'],risk:'도주 외 추가 불이익 없음'},
 fox:{title:'우회 흔적',short:'미수색 길로 우회하며 같은 미끼를 학습합니다.',hints:['여우는 밝혀진 수풀을 피하고 길이 막히면 숨은 채 멈춥니다.','반복해서 같은 종류의 먹이를 놓으면 함정으로 간주합니다.','빛을 싫어하지만 낮고 일정한 소리에는 관심을 보입니다.'],speed:1,likes:['bait','sound'],hates:['light'],risk:'실패 시 부품 하나를 훔쳐 갑니다'},
 deer:{title:'군집 도주',short:'소리에 놀라면 세 칸까지 이동합니다.',hints:['사슴은 소리에 민감해 위험 시 먼 거리로 달아납니다.','진입할 수 없는 칸 앞에서는 방향을 크게 바꿉니다.','냄새 자극을 오래 유지하면 접근 속도를 줄입니다.'],speed:3,likes:['bait'],hates:['sound','light'],risk:'위협도 상승 및 시설 인근 소란'},
 owl:{title:'그림자 사냥',short:'빛을 피해 어두운 이동 경로를 고릅니다.',hints:['올빼미는 밝은 조명을 피합니다.','짧은 규칙음이 반복되면 잠시 경계합니다.','습지와 숲 경계에서 흔적이 짧게 남습니다.'],speed:1,likes:[],hates:['light','sound'],risk:'단서 일부 유실'},
 wolf:{title:'추적자',short:'소리를 단서로 담당자 쪽으로 접근할 수 있습니다.',hints:['늑대는 소리 자극에 반응해 경계하며 접근합니다.','막힌 길을 여러 번 확인하면 우회로를 학습합니다.','압박 신호가 최대치에 가까워지면 다음 탐색 실패에 공격합니다.'],speed:2,likes:['sound'],hates:['light'],risk:'추적 실패 시 HP 손상'},
 crow:{title:'미끼 절도',short:'반짝이는 광원과 소리를 교대로 추적합니다.',hints:['까마귀는 깜빡이는 불빛에 관심을 보입니다.','같은 소리에 두 번 이상 노출되면 반응이 약해집니다.','한 곳에 오래 놓인 먹이를 먼저 건드립니다.'],speed:2,likes:['light','sound'],hates:[],risk:'전지 또는 작은 부품 손실'},
 otter:{title:'물길 우회',short:'수로를 타면 육상 흔적이 희미합니다.',hints:['수달은 먹이에 강하게 반응합니다.','습지 타일에서는 긴 소리보다 먹이를 선호합니다.','물길에서 벗어나면 한 칸씩 조심스럽게 이동합니다.'],speed:1,likes:['bait','sound'],hates:['light'],risk:'회수 물자 일부 유실'},
 lynx:{title:'사각지대 감시',short:'소리를 먼저 감지하고 CCTV의 사각을 따라 조용히 움직입니다.',hints:['스라소니는 청음 신호를 유인 신호로 받아들입니다.','조용히 접근하면 경계와 추적 위험이 낮아집니다.','귀술과 짧은 꼬리, 등과 목의 생체 레이더를 찾으세요.'],speed:2,likes:['sound'],hates:['light'],risk:'기습 시 HP 손실'},
 axolotl:{title:'불완전 재생',short:'수로를 따라 움직이고 물에 잠긴 흔적은 새살 자국으로 남습니다.',hints:['깨끗하고 차가운 수역을 선호합니다.','오염되거나 따뜻한 물은 재생 흔적을 흐리게 합니다.','발자국 대신 물가의 재생 조직 흔적을 따라가세요.'],speed:1,likes:['bait'],hates:['sound'],risk:'감염 위험 상승'},
 moth:{title:'점멸 회로',short:'어두운 빛에 다가오지만 강한 조명에는 정전을 일으키며 달아납니다.',hints:['약한 조명을 켜면 천천히 접근합니다.','강한 조명은 도주 반응을 일으킬 수 있습니다.','회로처럼 갈라진 날개와 불규칙한 점멸을 관찰하세요.'],speed:2,likes:['light'],hates:['sound'],risk:'장비 전력 손실'},
 mutant:{title:'동기화 붕괴',short:'고정된 형태를 유지하지 못하며 오염 흔적으로 추적을 교란합니다.',hints:['불규칙한 이동은 실제 발자국과 거짓 흔적을 남깁니다.','오염 흔적을 생체 발자국으로 착각하지 마세요.','신경 다발과 연구 장비를 조작하려는 손의 흔적을 찾으세요.'],speed:2,likes:['sound','light'],hates:[],risk:'심각한 HP 손상'},
 specter:{title:'기록 잔향',short:'CCTV 잔상과 실제 청음 위치가 서로 어긋납니다.',hints:['청음은 현재 위치의 넓은 구역을 가리킵니다.','CCTV에는 직전 위치의 잔상만 남습니다.','조명·기록·음향을 함께 비교해 이동 방향을 추정하세요.'],speed:1,likes:['light'],hates:['sound'],risk:'신호 교란으로 위협 상승'},
 chimera:{title:'다중 기억 주기',short:'구조·치료·격리 기억이 교차하며 서로 다른 흔적을 남깁니다.',hints:['기억 주기에 따라 행동과 선호 자극이 바뀝니다.','발자국·풀 흔들림·거짓 흔적을 구분하세요.','한 사람의 행동으로 단정하지 말고 주기를 기록하세요.'],speed:2,likes:['bait','sound'],hates:['light'],risk:'HP·감염 동시 상승'}
};
const mix=(n:number)=>{let x=n>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0};
const randomAt=(seed:number,turn:number,salt:number)=>mix(seed+turn*1013+salt*9176)/4294967296;
const coord=(i:number,size=8):[number,number]=>[i%size,Math.floor(i/size)];
export const huntDistance=(a:number,b:number,size=8)=>{const [ax,ay]=coord(a,size),[bx,by]=coord(b,size);return Math.abs(ax-bx)+Math.abs(ay-by)};
const ring8=(i:number,size=8)=>{const [x,y]=coord(i,size);const out:number[]=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx>=0&&nx<size&&ny>=0&&ny<size)out.push(ny*size+nx)}return out};
function generatedTerrain(seed:number,size:number):Terrain[]{return Array.from({length:size*size},(_,i)=>{const r=mix(seed+i*309)%100;return r<41?'thicket':r<56?'mud':r<72?'path':r<82?'root':r<91?'water':'ruin';});}
export function huntGrassMotion(footprints:number[],size=8):number[]{return [...new Set(footprints.flatMap(i=>ring8(i,size)))]};
/** -1 = never searched; 0/1/2 = recent, older numbers = historical search. */
export function huntSearchAge(state:HuntState,cell:number):number{
 const stamp=state.searchedAt?.[String(cell)];
 return typeof stamp==='number'&&Number.isFinite(stamp)?Math.max(0,state.turn-stamp):-1;
}
export function huntSearchedCount(state:HuntState):number{return Object.keys(state.searchedAt??{}).length;}
export function freshTrailCells(state:HuntState):number[]{
 const z=state.trailZone,size=huntSize(state),blocks=size/2;
 if(!Number.isInteger(z)||z!<0||z!>=blocks*blocks||state.trailTurn!==state.turn)return [];
 const start=Math.floor(z!/blocks)*size*2+(z!%blocks)*2;
 return [start,start+1,start+size,start+size+1];
}
/** Behavioural bias, not collision. An inspected cell remains traversable and searchable. */
export function huntClearingBias(state:HuntState,cell:number):number{
 const age=huntSearchAge(state,cell);
 if(age<0)return 0;
 if(age<=2){
  if(state.species==='fox')return -1.3; // cautious now, returns to old clearings later
  if(state.species==='wolf')return -0.5; // predator studies the searcher's route
  if(state.species==='mutant'||state.species==='chimera')return 1.1;
  if(state.species==='deer')return -7;
  if(state.species==='rabbit')return -6.8;
  return -4;
 }
 if(state.species==='fox')return 5.1;
 if(state.species==='wolf'||state.species==='lynx')return 2.7;
 if(state.species==='mutant'||state.species==='chimera')return 3.5;
 return 0; // older cleared spots become normal passages for other species
}
/** Upgrades active v33 hunts without resetting moves, hidden position or hints. */
export function normalizeHunt(raw:HuntState):HuntState {
 const size=huntSize(raw),cells=size*size;
 const searchedAt:Record<string,number>={};
 for(const [key,value] of Object.entries(raw.searchedAt??{})){
  const cell=Number(key);
  if(Number.isInteger(cell)&&cell>=0&&cell<cells&&typeof value==='number'&&Number.isFinite(value))searchedAt[String(cell)]=Math.max(0,Math.min(raw.turn,value));
 }
 const previous=raw.lastSearch;
 const lastSearch=previous&&Number.isInteger(previous.cell)&&previous.cell>=0&&previous.cell<cells&&typeof previous.found==='boolean'
  ?{cell:previous.cell,found:previous.found,turn:Math.min(raw.turn,Math.max(0,previous.turn??raw.turn))}:null;
 const observations:Record<string,HuntObservation>={};
 for(const [key,val] of Object.entries(raw.observations??{})){
  const cell=Number(key);
  if(!Number.isInteger(cell)||cell<0||cell>=cells||!val||typeof val!=='object')continue;
  const evidence=val as HuntObservation;
  if(!['footprint','rustle','regrowth','decoy','empty','caught'].includes(evidence.kind)||!Number.isFinite(evidence.turn))continue;
  if(!Object.hasOwn(searchedAt,key))continue; // a clue must have been personally inspected
  observations[key]={kind:evidence.kind,turn:Math.max(0,Math.min(raw.turn,evidence.turn))};
 }
 // Migrating from v34 intentionally does not reconstruct unseen footprints:
 // the old version exposed them globally, but doing so here would leak positions.
 // v62: 20 basic tracking actions for every non-tutorial animal, including predators.
 // Existing in-progress saves retain spent actions and any equipment/archive bonus.
 const previousBase=['wolf','lynx','mutant','chimera'].includes(raw.species)?9:10;
 const upgradedMax=!raw.tutorial&&raw.maxActions<20?20+Math.max(0,raw.maxActions-previousBase):raw.maxActions;
 const actionBonus=upgradedMax-raw.maxActions;
 return {...raw,version:35,trap:raw.trap&&Number.isInteger(raw.trap.cell)&&raw.trap.cell>=0&&raw.trap.cell<cells&&raw.trap.life>0?{cell:raw.trap.cell,life:Math.min(6,raw.trap.life),armedTurn:raw.trap.armedTurn??raw.turn-1}:undefined,calmProgress:raw.calmProgress?Math.max(0,Math.min(3,raw.calmProgress)):undefined,size:size as 6|8,searchedAt,observations,lastSearch,maxActions:upgradedMax,actions:Math.min(upgradedMax,raw.actions+actionBonus),scanZone:Number.isInteger(raw.scanZone)&&raw.scanZone!>=0&&raw.scanZone!<=3?raw.scanZone:null,scanTurn:Number.isFinite(raw.scanTurn)?raw.scanTurn:undefined};
}
function relocateOnCreate(seed:number,species:AnimalId,size:number):{old:number;now:number}{const old=size+Math.floor(randomAt(seed,0,1)*(size*(size-2)));const options=rangeChoices(old,HUNT_TRAITS[species].speed,size);return {old,now:options[Math.floor(randomAt(seed,0,2)*options.length)]??old}}
function rangeChoices(at:number,steps:number,size=8){const [x,y]=coord(at,size);const out:number[]=[];for(let dy=-steps;dy<=steps;dy++)for(let dx=-steps;dx<=steps;dx++){if(Math.abs(dx)+Math.abs(dy)!==steps)continue;const nx=x+dx,ny=y+dy;if(nx>=0&&nx<size&&ny>=0&&ny<size)out.push(ny*size+nx)}return out;}
export function newHunt(species:AnimalId,seed:number,tutorial=false,size:6|8=6):HuntState{
 const start=relocateOnCreate(seed,species,size),footprints=[start.old];
 const maxActions=tutorial?13:20;
 return {version:35,size,trail:[{cell:start.old,turn:0}],species,tutorial,seed,turn:0,actions:maxActions,maxActions,position:start.now,previous:start.old,
  footprints,shaking:ring8(start.now,size),terrain:generatedTerrain(seed,size),objects:[],revealed:[false,false,false],searchedAt:{},observations:{},lastSearch:null,habits:{},fear:tutorial?0:16,predator:0,
  scanZone:null,scanTurn:undefined,outcome:'playing',resultText:'모든 풀숲이 가려져 있습니다. 한 칸을 조사해야 그 시점의 발자국·풀 흔들림·빈칸 여부를 확인할 수 있습니다.',lastEvent:'',log:[],selectedCell:null,lastCommand:null,misses:0};
}
const nil={hp:0,parts:0,food:0,infection:0,threat:0};
const msg=(state:HuntState,message:string,kind:HuntLog['kind']='event'):HuntState=>({...state,lastEvent:message,log:[{turn:state.turn,message,kind},...state.log].slice(0,5)});
function rate(state:HuntState,kind:HuntTool){const b=HUNT_TRAITS[state.species];const learned=(state.habits[kind]??0)>=2;
 let loved=b.likes.includes(kind),hated=b.hates.includes(kind);
 if(state.species==='chimera'){const phase=state.turn%3;loved=(phase===0&&kind==='bait')||(phase===1&&kind==='sound');hated=phase===2&&kind==='light';}
 if(state.species==='mutant'&&state.turn%2===1)return loved?-1:hated?1:0;
 return learned?loved?-1:0:loved?1:hated?-1:0;
}
function chooseStep(state:HuntState):number{
 const size=huntSize(state);
 const trait=HUNT_TRAITS[state.species];
 const food=state.objects.filter(o=>o.kind!=='barrier'&&o.life>0);
 let step=trait.speed;
 // Bait never captures: it gently moves a food-motivated creature one square.
 if(food.some(o=>o.kind==='bait'&&rate(state,'bait')>0&&huntDistance(state.position,o.cell,size)<=5))step=1;
 if(state.trap&&state.fear<=45&&huntDistance(state.position,state.trap.cell,size)<=4)step=1;
 if(state.species==='chimera'&&state.turn%3===2)step=3;
 if(state.species==='deer'&&state.fear>=43)step=3;
 const barred=new Set(state.objects.filter(o=>o.kind==='barrier').map(o=>o.cell));
 let choices=rangeChoices(state.position,step,size).filter(i=>!barred.has(i));
 // A body cannot pass through a blocked tile even if it leaps two/three cells.
 choices=choices.filter(end=>{const [sx,sy]=coord(state.position,size),[ex,ey]=coord(end,size);const dx=Math.sign(ex-sx),dy=Math.sign(ey-sy);if(sx!==ex&&sy!==ey)return true;
  for(let j=1;j<=step;j++){const x=sx+dx*j,y=sy+dy*j;if(x>=0&&y>=0&&x<size&&y<size&&barred.has(y*size+x))return false;}return true;});
 if(!choices.length)choices=rangeChoices(state.position,1,size).filter(i=>!barred.has(i));
 if(!choices.length)return state.position;
 const hidden=choices.filter(i=>huntSearchAge(state,i)<0);if(!state.trap&&!state.objects.some(o=>o.kind!=='barrier'&&o.life>0)){if(!hidden.length)return state.position;choices=hidden;}
 const prev=state.previous;
 const scored=choices.map(cell=>{
  let points=randomAt(state.seed,state.turn,cell+5)*4;
  if(cell===prev)points-=2.8;
  const terrain=state.terrain[cell];
  if(terrain==='thicket')points+=1.2;
  points+=huntClearingBias(state,cell);
  if(state.trap){const t=state.trap.cell;const attracted=food.some(o=>huntDistance(o.cell,t,size)<=2&&rate(state,o.kind)>0);if(attracted||state.fear<=35)points+=(huntDistance(state.position,t,size)-huntDistance(cell,t,size))*15;}
  if(['otter','axolotl'].includes(state.species)&&terrain==='water')points+=4;
  if(['owl','lynx'].includes(state.species)&&terrain==='thicket')points+=2;
  if(state.species==='moth'&&terrain==='ruin')points+=.6;
  for(const obj of food){const d=huntDistance(cell,obj.cell,size),prevDist=huntDistance(state.position,obj.cell,size);let affinity=rate(state,obj.kind);
   if(state.species==='axolotl'&&obj.kind==='bait')affinity=obj.setting==='cool-clean'&&terrain==='water'?1:obj.setting?.includes('dirty')||obj.setting?.includes('warm')?-1:affinity;
   if(state.species==='moth'&&obj.kind==='light')affinity=obj.setting==='dim'?1:obj.setting==='bright'?-1:affinity;
   if(affinity>0)points+=(prevDist-d)*(obj.kind==='bait'?13:6.2)/(1+Math.max(0,d-3)*.12);
   if(affinity<0)points+=(d-prevDist)*6;
  }
  // Fox deliberately chooses the less obvious route once it has observed repeated placement.
  if(state.species==='fox'&&(state.habits.bait??0)>=2&&food.some(o=>o.kind==='bait'))points+=huntDistance(cell,food.find(o=>o.kind==='bait')!.cell,size)*2;
  return {cell,points};
 });
 scored.sort((a,b)=>b.points-a.points);
 return scored[0].cell;
}
function finishPenalty(state:HuntState){switch(state.species){case 'rabbit':return {...nil};case 'fox':return {...nil,parts:1};case 'crow':return {...nil,parts:1};case 'deer':return {...nil,threat:7};case 'owl':return {...nil,threat:3};case 'otter':return {...nil,food:2};case 'axolotl':return {...nil,infection:9};case 'moth':return {...nil,threat:4};case 'wolf':return {...nil,hp:22,threat:8};case 'lynx':return {...nil,hp:17};case 'mutant':return {...nil,hp:31,infection:8};case 'specter':return {...nil,threat:6};case 'chimera':return {...nil,hp:26,infection:12};}}
export function huntTraitTurns(tutorial:boolean):readonly number[]{
 return tutorial?[3,6,9]:[5,10,15];
}

function earnHuntTrait(hunt:HuntState,position:number,size:number):string{
 const index=huntTraitTurns(hunt.tutorial).indexOf(hunt.turn);
 if(index<0)return '';
 const alreadyKnown=hunt.revealed[index];
 hunt.revealed[index]=true;
 hunt.trailZone=Math.floor(Math.floor(position/size)/2)*(size/2)+Math.floor((position%size)/2);
 hunt.trailTurn=hunt.turn;
 const clue=alreadyKnown?'':`행동 특성 해독: ${HUNT_TRAITS[hunt.species].hints[index]} `;
 return ` · ${clue}새 흔적이 2×2 풀숲으로 좁혀졌습니다.`;
}

export function performHuntAction(raw:HuntState,action:HuntCommand):HuntResult{
 const size=huntSize(raw),half=size/2;
 const unchanged: HuntResult={state:raw,changed:false,won:false,lost:false,penalty:nil};
 if(raw.outcome!=='playing'||raw.actions<=0)return unchanged;
 if(action.type==='lesson-start'){
  if(!raw.tutorial||raw.lesson)return unchanged;
  const bonus=raw.actions>1?20:0;
  return {state:{...raw,lesson:{step:0,observing:false},actions:raw.actions+bonus,maxActions:raw.maxActions+bonus},changed:true,won:false,lost:false,penalty:nil};
 }
 if(action.type==='lesson-next'){
  if(!raw.lesson?.observing)return unchanged;
  const objects=raw.lesson.step===3?raw.objects.filter(object=>object.kind!=='sound'):raw.objects;
  return {state:{...raw,objects,lesson:{step:raw.lesson.step===10?10:raw.lesson.step+1,observing:false}},changed:true,won:false,lost:false,penalty:nil};
 }
 if(raw.lesson?.observing)return unchanged;
 const exercise=raw.lesson?HUNT_LESSONS[raw.lesson.step]:undefined;
 if(exercise&&(action.type!==exercise.type||('clue' in exercise&&action.clue!==exercise.clue)||('method' in exercise&&(action.method??'net')!==exercise.method)))return unchanged;

 if(action.type==='search'||action.type==='net'||['bait','sound','light','barrier'].includes(action.type)){
  if(!Number.isInteger(action.cell)||action.cell!<0||action.cell!>=size*size)return unchanged;
 }
 if(action.type==='search'&&action.cell===raw.position&&(raw.tutorial?raw.lastSearch?.found&&raw.lastSearch.cell===action.cell:Object.hasOwn(raw.searchedAt??{},String(action.cell))))action={...action,type:'net',method:'net',aim:0};
 const current={...raw,objects:raw.objects.map(x=>({...x})),revealed:[...raw.revealed],
  searchedAt:{...(raw.searchedAt??{})},observations:{...(raw.observations??{})},lastSearch:raw.lastSearch??null,habits:{...raw.habits},log:[...raw.log]};
 let text='',kind:HuntLog['kind']='event';
 const method=action.method??'net';
 const capture=(message:string,via:CaptureMethod):HuntResult=>{
  current.outcome='caught';current.captureMethod=via;current.resultText=message;
  return {state:msg(current,message,'hint'),changed:true,won:true,lost:false,penalty:nil};
 };
 if(action.type==='net'&&method==='cage'){
  const target=action.cell!;
  if(current.trap||current.terrain[target]==='water'||current.objects.some(o=>o.cell===target&&o.kind==='barrier'))return unchanged;
  current.trap={cell:target,life:6,armedTurn:current.turn+1};text='유인 우리 설치 · 6턴 동안 작동합니다. 선호하는 자극을 가까이 배치하고 기다리세요.';kind='hint';
 }else if(action.type==='net'&&method==='calm'){
  const target=action.cell!,distance=huntDistance(target,current.position,size);
  const observed=Object.hasOwn(current.searchedAt,String(current.position))||(current.lastSearch?.found&&current.turn-current.lastSearch.turn<=1);
  const dangerous=['wolf','lynx','mutant','chimera'].includes(current.species);
  const threshold=dangerous?22:44;
  if(distance<=1&&observed&&current.fear<=threshold){
   current.calmProgress=(current.calmProgress??0)+1;current.fear=Math.max(0,current.fear-12);current.predator=Math.max(0,current.predator-8);
   if(current.calmProgress>=(dangerous?3:2)){current.actions--;current.turn++;current.lastCommand='net';current.selectedCell=target;return capture('교감과 진정을 거쳐 개체가 스스로 접근했습니다. 안전하게 보호 이송합니다.','calm');}
   current.searchedAt[String(current.position)]=current.turn+1;current.actions--;current.turn++;current.lastCommand='net';current.selectedCell=target;
   if(current.actions<=0){current.outcome='escaped';current.resultText='진정 도중 작전 시간이 소진되었습니다.';return {state:msg(current,current.resultText,'error'),changed:true,won:false,lost:true,penalty:finishPenalty(current)};}
   return {state:msg(current,'개체가 머물며 경계를 풀고 있습니다. 같은 위치에서 다시 천천히 접근하세요.'+earnHuntTrait(current,current.position,size),'hint'),changed:true,won:false,lost:false,penalty:nil};
  }
  current.calmProgress=0;current.fear=Math.min(100,current.fear+9);text='개체가 접근을 거부했습니다. 실제 위치를 확인하고 청음·대기로 경계를 낮추세요.';kind='warning';
 }else if(action.type==='net'){
  const target=action.cell!;
  const distance=huntDistance(target,current.position,size);
  const hasFreshObservation=!!current.lastSearch&&current.turn-current.lastSearch.turn<=3&&huntDistance(current.lastSearch.cell,current.position,size)<=3;
  const inScanZone=current.scanZone!==null&&current.scanZone!==undefined&&current.scanTurn!==undefined&&current.turn-current.scanTurn<=2&&((current.position%size>=half?1:0)+(Math.floor(current.position/size)>=half?2:0))===current.scanZone;
  const lured=current.objects.some(o=>o.kind!=='barrier'&&o.life>0&&huntDistance(o.cell,current.position,size)<=2);
  const evasive=!current.tutorial&&['mutant','chimera','specter'].includes(current.species);
  const radius=!evasive&&(action.aim===undefined||action.aim>=0.65)?1:0;
  // Exact coordinates in the internal state must not bypass the player's
  // evidence. A fresh listening sector, clue, lure, or trail is still needed
  // before a precise throw can capture a hidden specimen.
  if(distance<=radius&&(Object.hasOwn(current.searchedAt,String(current.position))||hasFreshObservation||inScanZone||lured||freshTrailCells(current).includes(current.position))){
   current.actions--;current.turn++;current.outcome='caught';current.selectedCell=target;current.lastCommand='net';
   return capture('직접 던진 포획 그물이 이동 경로를 덮었습니다. 개체를 다치게 하지 않고 안전하게 확보했습니다.','net');
  }
  current.fear=Math.min(100,current.fear+14);current.misses++;
  current.searchedAt[String(target)]=current.turn+1;
  current.observations[String(target)]={kind:distance<=3?'rustle':'empty',turn:current.turn};
  current.lastSearch={cell:target,found:false,turn:current.turn+1};
  text=distance<=3?'그물이 풀을 스쳤습니다. 바로 근처에 움직임이 있지만 동물은 도망쳤습니다. 새 흔적을 좇으세요.':'그물이 빗나갔습니다. 청음으로 방향을 확인한 뒤 다시 던지세요.';
  kind='warning';
 }else if(action.type==='search'){
  const searchedCell=action.cell!;
  // Mark before testing: both an empty clearing and a successful discovery open the grass.
  current.searchedAt[String(searchedCell)]=current.turn+1;
  const isDecoy=current.species==='mutant'&&current.terrain[searchedCell]==='ruin'&&((current.seed+searchedCell*17+current.turn*13)%5===0);
  const evidence:HuntEvidence=searchedCell===current.position?'caught':isDecoy?'decoy':current.species==='axolotl'&&current.terrain[searchedCell]==='water'&&current.footprints.includes(searchedCell)?'regrowth':current.footprints.includes(searchedCell)?'footprint':current.shaking.includes(searchedCell)?'rustle':'empty';
  // Never expose global footprints/shaking: only the selected square is sampled.
  current.observations[String(searchedCell)]={kind:evidence,turn:current.turn};
  current.lastSearch={cell:searchedCell,found:searchedCell===current.position,turn:current.turn+1};
  if(action.cell===current.position){
   current.actions--;current.turn++;current.selectedCell=searchedCell;current.lastCommand='search';current.fear=Math.min(100,current.fear+3);
   if(current.actions<=0){current.outcome='escaped';current.resultText='개체를 찾았지만 포획 행동이 남지 않았습니다.';return {state:msg(current,current.resultText,'error'),changed:true,won:false,lost:true,penalty:finishPenalty(current)};}
   return {state:msg(current,'개체 발견! 보이는 개체를 다시 클릭하면 직접 그물을 던집니다. 다른 전술도 선택할 수 있습니다.'+earnHuntTrait(current,current.position,size),'hint'),changed:true,won:false,lost:false,penalty:nil};
  }
  current.fear+=8;current.misses++;
  if(evidence==='footprint'){text='도트 발자국 발견. 개체가 이곳에 있었던 것은 이전 턴입니다. 이미 다른 칸으로 이동했을 수 있습니다.';kind='hint';}
  else if(evidence==='rustle'){text='눌린 풀이 흔들립니다. 직전 발자국에서 한 칸 반경의 흔적입니다. 현재 위치를 뜻하지는 않습니다.';kind='hint';}
  else {text='풀숲을 열었지만 흔적이 없습니다. 이 칸은 확인한 기록으로 남습니다. 개체는 가능한 한 미수색 칸으로 이동합니다.';kind='warning';}
  // A scan now returns a coarse distance band from the moment of inspection.
  // It is not a guaranteed future position: the creature moves immediately afterward.
  const distance=huntDistance(searchedCell,current.position,size);
  text+=' · 수색 음향: '+(distance<=2?'근접 신호 (당시 2칸 이내)':distance<=4?'중거리 신호':'먼 거리 신호')+'.';
 }else if(action.type==='wait'){
  text='바람이 지나갔습니다. 개체가 움직이고 새로운 발자국이 남습니다.';
 }else if(action.type==='barrier'||action.type==='bait'||action.type==='sound'||action.type==='light'){
  const place=action.cell!;
  const prior=current.objects.findIndex(x=>x.cell===place);
  if(prior>=0){current.objects.splice(prior,1);text='기존 장치를 회수했습니다. 한 턴이 지났습니다.';}
  else {
   if(current.objects.length>=3)return unchanged;
   current.objects.push({cell:place,kind:action.type,life:6,setting:action.setting});
   current.habits[action.type]=(current.habits[action.type]??0)+1;
   text=action.type==='barrier'?'차단막을 전개했습니다. 해당 칸이 붉게 봉쇄되고 우회가 시작됩니다.':
    action.type==='bait'?(current.species==='axolotl'?`수조 표식 설치: ${action.setting==='cool-clean'?'차갑고 깨끗한 물':'수질·수온 조건'}을 설정했습니다.`:'먹이를 놓았습니다. 해당 냄새에 반응하는 개체는 한 칸씩 접근할 수 있습니다.'):
    action.type==='sound'?'잔향 신호가 퍼집니다. 개체마다 접근 또는 도주 반응이 다릅니다.':(current.species==='moth'?`조명 밝기 ${action.setting==='dim'?'낮음':'높음'} 설정. 강한 빛은 나방을 밀어냅니다.`:'조명을 켰습니다. 광원 주위의 생체 반응이 달라집니다.');
   if((current.habits[action.type]??0)>=3)text+=' 같은 자극을 반복해 개체가 패턴을 학습했습니다.';
  }
 }else if(action.type==='reveal'){
  const clue=action.clue;
  if(clue===undefined||clue<0||clue>2||!Number.isInteger(clue)||(current.revealed[clue]&&!current.lesson))return unchanged;
  current.revealed[clue]=true;text=`행동 분석 ${clue+1} 해독 완료. 새로운 이동 습성을 확인했습니다.`;kind='hint';
 }
 current.actions--;current.turn++;current.lastCommand=action.type as HuntMode;current.selectedCell=action.cell??null;
 const from=current.position;
 const cautiousRabbit=current.tutorial&&current.species==='rabbit';
 const reactsToBait=current.objects.some(obj=>obj.kind==='bait'&&obj.life>0&&huntDistance(from,obj.cell,size)<=5&&rate(current,'bait')>0);
 const next=cautiousRabbit&&!current.lesson&&!reactsToBait?from:chooseStep(current);
 current.previous=from;current.position=next;
 current.trail=[...(current.trail??[]),{cell:from,turn:current.turn}].filter(t=>current.turn-t.turn<=6);
 current.footprints=[...new Set(current.trail.map(t=>t.cell))];
 current.shaking=ring8(next,size);
 if(current.trap){
  const trap=current.trap;
  const lure=current.objects.some(o=>o.kind!=='barrier'&&o.life>0&&huntDistance(o.cell,trap.cell,size)<=2&&rate(current,o.kind)>0);
  if(current.turn>(trap.armedTurn??0)&&(next===trap.cell||from===trap.cell)&&(lure||current.fear<=35)){
   current.selectedCell=trap.cell;current.trap=null;
   return capture('개체가 유인 우리 안으로 들어왔습니다. 자동 잠금으로 안전하게 확보했습니다.','cage');
  }
  current.trap=current.turn===(trap.armedTurn??-1)?trap:trap.life>1?{...trap,life:trap.life-1}:null;
  if(!current.trap)text+=' · 유인 우리 작동 시간이 끝났습니다.';
 }
 // Listening is an informed alternative to blind clicking. The animal has ALREADY
 // moved for this turn; the broad signal describes the current half-board only.
 // It costs exactly one tracking action, so it is not a free position reveal.
 if(action.type==='wait'){
  const east=next%size>=half,north=Math.floor(next/size)<half;
  const bearing=`${north?'북':'남'}${east?'동':'서'}쪽 ${half}×${half} 구역`;
  current.scanZone=(east?1:0)+(north?0:2);current.scanTurn=current.turn;
  if(current.species==='specter'){const oldEast=from%size>=half,oldNorth=Math.floor(from/size)<half;current.cameraZone=(oldEast?1:0)+(oldNorth?0:2);current.cameraTurn=current.turn;}
  text=`저주파 청음 결과: ${bearing}에서 움직임 포착. 지도에서 강조된 ${half}×${half} 구역은 이 턴의 추정 영역입니다. 최대 2턴 동안 참고하세요.`;
  kind='hint';
 }
 const earnedClue=current.lesson?'':earnHuntTrait(current,next,size);
 if(earnedClue){text+=earnedClue;kind='hint';}
 current.objects=current.objects.map(o=>({...o,life:o.life-1})).filter(o=>o.life>0);
 // Predator escalation is signalled before high-damage failure, never an invisible instant hit.
 const dangerous=['wolf','lynx','mutant','chimera'].includes(current.species);
 current.predator=Math.min(100,current.predator+(dangerous?6:3)+(action.type==='search'?6:0));
 if(action.type==='wait'&&current.species==='lynx')current.quietTurn=current.turn;
 current.fear=Math.min(100,Math.max(0,current.fear+(action.type==='wait'?-(current.species==='lynx'?14:8):action.type==='search'?7:3)));
 if(action.type==='wait'&&current.species==='lynx')current.predator=Math.max(0,current.predator-12);
 if(dangerous&&current.predator>=60&&current.actions>0){text+=' EVE 경보: 포식자가 담당자님을 역추적하고 있습니다. 남은 행동이 적습니다.';kind='warning';}
 if(current.actions<=0){
  current.outcome='escaped';const penalty=finishPenalty(current);
  current.resultText=`${HUNT_TRAITS[current.species].title} · 추적 기회를 모두 소비했습니다. ${HUNT_TRAITS[current.species].risk}.`;
  return {state:msg(current,current.resultText,'error'),changed:true,won:false,lost:true,penalty};
 }
 if(current.lesson){
  current.lesson={...current.lesson,observing:true};current.fear=Math.min(30,current.fear);
  current.searchedAt[String(from)]=current.turn;
  current.searchedAt[String(next)]=current.turn;
 }
 return {state:msg(current,text,kind),changed:true,won:false,lost:false,penalty:nil};
}
