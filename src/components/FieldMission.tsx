"use client";
import ArtSlot from './ArtSlot';
import {playGameTone} from '@/lib/game-audio';
import {activeFieldCrew,CREW_PROFILES,type CrewId} from '@/lib/crew';
import InstrumentDialog from './InstrumentDialog';
import useMissionViewport from './useMissionViewport';
import {createPortal} from 'react-dom';
import {fieldEventById,fieldSiteEvent,fieldSiteLabel,type FieldConsumable,type FieldMotion} from '@/lib/field-events';
import FieldActionAnimation from './FieldActionAnimation';
import './field-live.css';
import {fieldEventChanges,type FieldChange} from '@/lib/field-event-report';
import {gameplayArt} from '@/lib/gameplay-art';
import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import type { V10 } from "@/lib/game-v10";
import { canAssistTrainingCapture, regions } from "@/lib/game-v10";
import {specs} from '@/lib/sim';
import {CombatPanel} from './EnhancedField';
import type {CombatAction} from '@/lib/field-combat';
import RangerSprite from './RangerSprite';
import FieldPixelSprite from './FieldPixelSprite';
import {mutantSprite} from '@/lib/monster-art';
import {mutantArchetype} from '@/lib/mutant-roster';
import {directionForMove,type WalkDirection} from '@/lib/character-art';
import type { AnimalId } from "@/lib/sim";
import {
  adjacentField,
  REGION_RULES,acousticBearing,fieldVision,fieldVisible,fieldFlashlightContains,
  fieldLineOfSight,
  fieldWidth,
  fieldHeight,
  fieldRelayBearing,
  fieldSporeNearby,
  fieldHasCover,
  sporeVisibleCells,
  fieldThreatSignal,
  fieldListeningLessons,
  isThreatListeningDrill,
  type Pace,
  type FieldTutorialStep,
  type FieldState,
} from "@/lib/tactical-field";
import {
  HUNT_TRAITS,
  huntSize,
  huntTraitTurns,
  huntSearchAge,
  huntSearchedCount,
  freshTrailCells,
  observedEvidence,
  observationAge,
  type HuntMode,
  type CaptureMethod,
  type HuntCommand,
  type HuntSetting,
  type HuntTool,
} from "@/lib/hidden-hunt";
import {huntTutorialGuide} from "@/lib/hidden-hunt";
import {
  ArrowLeft,
  Package,
  AlertTriangle,
  Radio,
  HeartPulse,
  Footprints,
  Clock3,
  Compass,
  ShieldAlert,
  ArrowUpRight,
  MapPin,
  Search,
  MoveRight,
  ScanEye,
  CheckCircle2,
  Lock,
  UnlockKeyhole,
  Target,
  BookOpen,
  Zap,
  ChevronRight,
} from "./PixelIcons";

const fieldChoiceIcons:Partial<Record<FieldMotion,typeof MoveRight>>={
  pack:Package,unlatch:UnlockKeyhole,trail:Footprints,rest:HeartPulse,
  page:BookOpen,photo:ScanEye,signal:Radio,listen:Radio,'radio-reply':Radio,
  'power-cut':Zap,shutter:ShieldAlert,avoid:MoveRight,
};
const fieldSiteProps:Record<string,string>={
  '무전기':'radio','교대 기록':'ledger','중계기':'relay','통로 등':'lamp',
  '철망의 종':'bell','모니터':'screen','배관':'pipe',
};
const fieldSupplyIcons:Record<string,string>={
  '전선 수레':'parts','구조 가방':'medicine','적재 수레':'scrap','대피함':'room','먹이통':'food','포장재':'parts',
};

const fieldPickupIcon:Record<string,string>={고철:'scrap',부품:'parts',식량:'food',지식:'knowledge','기록 단서':'clue','보존 CR':'credits'};

type Props = {
  state: V10;
  animalSrc: (id: AnimalId) => string;
  onMove: (index: number, pace: Pace) => V10 | undefined;
  onListen:(kind:'animal'|'exit'|'threat'|'fragment')=>void;
  sound?:boolean;
  onRetreat: () => void;
  onToggleLight: () => void;
  onConceal:()=>void;
  onTutorialStep?: (step:FieldTutorialStep)=>void;
  onHunt: (action: HuntCommand) => void;
  onRetryHunt: () => void;
  onCaptureAssist: () => void;
  onConsumable: (item: FieldConsumable) => void;
  onMedkit: (patient?:CrewId) => void;
  onCombat: (action:CombatAction,prepared?:{before:V10;after:V10})=>void;
  playCombatSound: (frequency:number,duration:number)=>void;
  onDecision: (action: "leave" | "survey" | "risk" | number) => V10 | undefined;
  lootPulse?:{id:number;entries:{name:string;delta:number;unit:string}[]}|null;
  onLootPulseDone?: (id:number)=>void;
  feedback: string;
};
const clamp = (n: number) => Math.max(0, Math.min(100, n));
function playTrainingFootsteps(){
 for(const [index,delay] of [0,.3,.68].entries())playGameTone(83-index*6,.18,'warning',{delay,fall:31,gain:.075,pan:.55});
}
const tools: {
  kind: Exclude<HuntMode, "wait" | "reveal">;
  name: string;
  cost: string;
  effect: string;
  tone: string;
}[] = [
  {
    kind: "search",
    name: "기본 조사",
    cost: "행동 1",
    effect:
      "칸을 열고 발자국·풀 흔들림을 확인합니다. 동물은 즉시 다른 칸으로 이동합니다.",
    tone: "search",
  },
  {
    kind: "net",
    name: "직접 포획 그물",
    cost: "행동 1",
    effect:
      "청음 또는 흔적으로 위치를 좁힌 뒤 그물을 선택하고 개체가 있을 것으로 예상되는 칸을 클릭하세요.",
    tone: "net",
  },
  {
    kind: "bait",
    name: "먹이 배치",
    cost: "행동 1",
    effect: "호응하는 개체가 한 칸씩 접근 · 반복 시 학습",
    tone: "bait",
  },
  {
    kind: "sound",
    name: "잔향 소리",
    cost: "행동 1",
    effect: "소리 선호 개체 접근, 소음 민감 개체 도주",
    tone: "sound",
  },
  {
    kind: "light",
    name: "유도 조명",
    cost: "행동 1",
    effect: "빛을 좇거나 피하는 반응 · 타일 광원 점등",
    tone: "light",
  },
  {
    kind: "barrier",
    name: "경로 봉쇄",
    cost: "행동 1",
    effect: "붉은 차단막으로 그 칸 진입 금지 · 이동 경로 변경",
    tone: "barrier",
  },
];
function PawPixel() {
  return (
    <svg
      className="v33-paw-pixel"
      viewBox="0 0 28 28"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <g fill="currentColor">
        <rect x="6" y="5" width="4" height="6" />
        <rect x="12" y="3" width="4" height="7" />
        <rect x="19" y="6" width="4" height="6" />
        <rect x="3" y="12" width="4" height="5" />
        <rect x="10" y="13" width="9" height="4" />
        <rect x="7" y="17" width="15" height="7" />
        <rect x="10" y="24" width="10" height="2" />
      </g>
    </svg>
  );
}
function PixelFoliage({ variant }: { variant: number }) {
  return <span className={"v33-leaf v33-leaf-" + variant} aria-hidden="true">
    <img className="v71-grass" src="/assets/field/grass_dread.png" alt="" draggable={false}/>
  </span>;
}
function Status({
  title,
  value,
  level,
  color,
}: {
  title: string;
  value: string;
  level: number;
  color: "rose" | "cyan" | "gold" | "green";
}) {
  const tone = {
    rose: "#ed9ba9",
    cyan: "#87d7d5",
    gold: "#eac383",
    green: "#91dabc",
  }[color];
  return (
    <div className={"v33-status v57-field-ring v33-status-" + color}>
      <div
        className="v57-field-ring-circle"
        style={{
          background: `conic-gradient(${tone} ${clamp(level)}%,#423849 ${clamp(level)}% 100%)`,
        }}
      >
        <div>{value}</div>
      </div>
      <span>{title}</span>
    </div>
  );
}
type EncounterAnimation = { motion: FieldMotion; action: string };
function FieldEncounterArt({src,kind,opened=false,response,animation,resultArt}:{src:string;kind:string;opened?:boolean;response?:'alarm'|'inspect'|'pass';animation?:EncounterAnimation;resultArt?:string}){
  return <div className={'ark-field-event-art '+(src.includes('/objects/')?'is-object':'')} data-kind={kind} data-opened={opened} data-response={response}>
    <img src={src} alt="" className="ark-event-frame" draggable={false}/>
    {opened&&<img className="ark-event-open-crate" src="/assets/field/objects/supply-crate-open.webp" alt="열린 보급 상자" draggable={false}/>}
    <span className="ark-event-ambient" aria-hidden="true"><i/><i/><i/></span>
    {animation&&<FieldActionAnimation {...animation} alarm={response==='alarm'}/>}
    {resultArt&&<img src={resultArt} className="ark-event-after-frame" alt="" draggable={false}/>}
  </div>;
}

export default function FieldMission({
  state,
  animalSrc,
  onMove,onListen,sound=true,
  onRetreat,
  onToggleLight,
  onConceal,
  onTutorialStep,
  onHunt,onRetryHunt,onCaptureAssist,onConsumable,
  onMedkit,
  onDecision,
  onCombat,
  playCombatSound,
  lootPulse,
  onLootPulseDone,
  feedback,
}: Props) {
  const missionViewport=useMissionViewport();
  const [mode, setMode] =
    useState<Exclude<HuntMode, "wait" | "reveal">>("net");
  const [pace,setPace]=useState<Pace>('normal');
  const [captureMethod,setCaptureMethod]=useState<Exclude<CaptureMethod,'calm'>>('net');
  const [huntSetting, setHuntSetting] = useState<HuntSetting>("cool-clean");
  const [notice, setNotice] = useState("");
  const [showOverview,setShowOverview]=useState(false);
  const [eventReport,setEventReport]=useState<{title:string;description:string;art:string;kind:string;opened:boolean;response:'alarm'|'inspect'|'pass';animation?:EncounterAnimation;resultArt?:string;effects:FieldChange[]} | null>(null);
  const [lightCue,setLightCue]=useState<{on:boolean;serial:number}|null>(null);
  const [stepCue,setStepCue]=useState<{st:number;risk:number;step:number;pace:Pace}|null>(null);
  const [huntEffect,setHuntEffect]=useState<{cell:number;kind:string;serial:number}|null>(null);
  const huntEffectTimer=useRef<number|undefined>(undefined);
  const huntEffectSerial=useRef(0);
  const [walking, setWalking] = useState<{ from: number; to: number; pace: Pace } | null>(
    null,
  );
  const [netAim,setNetAim]=useState<{cell:number;x:number;y:number;quality:number}|null>(null);
  const huntPointer=useRef<number|null>(null);
  const suppressHuntClick=useRef(false);
  const latestHunt=useRef(onHunt);latestHunt.current=onHunt;
  useEffect(()=>{
    if(state.capture?.hunt?.tutorial&&!state.capture.hunt.lesson&&state.capture.hunt.outcome==='playing')latestHunt.current({type:'lesson-start'});
  },[state.capture?.hunt?.tutorial,state.capture?.hunt?.lesson,state.capture?.hunt?.outcome]);
  const latestMove=useRef(onMove);latestMove.current=onMove;
  const walkTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const walkCommit = useRef<V10 | null>(null);
  const [facing,setFacing]=useState<WalkDirection>('down');
  const viewport=useRef<HTMLDivElement>(null);
  const [viewWidth,setViewWidth]=useState(0);
  const [measuredHeight,setMeasuredHeight]=useState(0);
  const path=useRef<number[]>([]);
  const field=state.field;
  const huntOpen=!!state.capture;
  const latestField=useRef(state);
  latestField.current=state;
  useEffect(()=>{
    const box=viewport.current;
    if(!box)return;
    const observer=new ResizeObserver(([entry])=>{setViewWidth(entry.contentRect.width);setMeasuredHeight(entry.contentRect.height);});
    observer.observe(box);
    return ()=>observer.disconnect();
  },[huntOpen]);
  useEffect(()=>{const step=field?.tutorialStep;if(step==='move-quiet')setPace('quiet');else if(step==='move-walk')setPace('normal');else if(step==='move-run')setPace('fast')},[field?.tutorialStep]);
  useEffect(()=>{if(!lootPulse)return;const timer=window.setTimeout(()=>onLootPulseDone?.(lootPulse.id),2600);return()=>window.clearTimeout(timer)},[lootPulse?.id,onLootPulseDone]);
  const fieldChoiceFirstButton = useRef<HTMLButtonElement | null>(null);
  // The field guide is a fixed quick-read panel instead of a dropdown.
  useEffect(
    () => () => {
      if (walkTimeout.current) clearTimeout(walkTimeout.current);
      window.clearTimeout(huntEffectTimer.current);
    },
    [],
  );
  // A paused field event must announce itself where the player is looking: on the map.
  useEffect(() => {
    if ((state.field?.choice || eventReport) && !state.capture)
      fieldChoiceFirstButton.current?.focus({preventScroll:true});
  }, [state.field?.choice, state.capture, eventReport]);
  useEffect(()=>{if(!walking&&field)setFacing(field.facing??'down')},[field?.facing,walking]);
  const movementBlocked=!!(state.capture||state.pending||eventReport||field?.choice||field?.combat||(field?.tutorialStep?.endsWith('-result')||field?.tutorialStep==='spore-observe'));
  const liveExpedition=!!state.run&&!state.run.firstTutorial;
  const columns=field?fieldWidth(field):8;
  const viewColumns=liveExpedition?(viewWidth<520?7:9):8;
  const cellSize=Math.max(1,viewWidth/Math.min(viewColumns,columns));
  const viewHeight=Math.min((field?fieldHeight(field):8)*cellSize,viewWidth*(liveExpedition ? .73 : .82));
  const visibleHeight=measuredHeight||viewHeight;
  const isMoving=Boolean(walking);

  useEffect(()=>{
    if(!movementBlocked)return;
    if(walkTimeout.current)clearTimeout(walkTimeout.current);
    walkTimeout.current=null;
    path.current=[];
    setWalking(null);
  },[movementBlocked]);
  function walkTo(target: number, stride: Pace=pace) {
    if (
      walkTimeout.current ||
      walkCommit.current===latestField.current ||
      !field ||
      movementBlocked ||
      document.querySelector('[aria-modal="true"]') ||
      !adjacentField(
        field.position,
        target,
        fieldWidth(field),
        field.tiles.length,
      )
    )
      return;
    setNotice("");
    setFacing(directionForMove(field.position,target,fieldWidth(field)));
    if(field.tiles[target]==='wall'){
      path.current=[];
      if(state.run?.region==='rail'&&!field.discovered?.includes(target))latestMove.current(target,pace);
      else setNotice('통로가 막혀 있습니다. 다른 방향으로 이동하세요.');
      return;
    }
    setWalking({ from: field.position, to: target, pace:stride });
    walkTimeout.current = setTimeout(() => {
      const current=latestField.current;
      if(!document.hidden&&current.field?.position===field.position&&!current.capture&&!current.pending&&!current.field.choice&&!current.field.combat&&!document.querySelector('[aria-modal="true"]')){
        const after=latestMove.current(target, stride);
        if(after)walkCommit.current=current;
        if(field.tutorialStep?.startsWith('move-')&&after?.field){
          setStepCue({st:after.stamina-current.stamina,risk:(after.field.pressure??0)-(current.field.pressure??0),step:after.field.steps,pace:stride});
        }
      }else{
        path.current=[];
      }
      setWalking(null);
      walkTimeout.current = null;
    }, stride==='fast'?125:stride==='quiet'?510:285);
  }
  const pickRef=useRef<(index:number,spore:boolean,adjacent:boolean)=>void>(()=>{});
  const tilePick=useRef((index:number,spore:boolean,adjacent:boolean)=>pickRef.current(index,spore,adjacent)).current;
  const wakeMovement=useRef(()=>{});
  pickRef.current=(index,spore,adjacent)=>{
    if(document.hidden||document.querySelector('[aria-modal="true"]'))return;
    if(spore){onTutorialStep?.('spore');return;}
    if(adjacent){path.current=[];walkTo(index);return;}
    travelTo(index);
  };
  const shortcuts=useRef({onListen,onToggleLight,onConceal});
  shortcuts.current={onListen,onToggleLight,onConceal};
  const walkToRef = useRef(walkTo);
  walkToRef.current = walkTo;

  useEffect(()=>{
    const keys:Record<string,[number,number]>={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
    const pressed=new Set<string>();
    let buffered:string|undefined;
    let sprint=false;
    let blockedCell:number|undefined;
    let frame=0;
    function reset(){window.cancelAnimationFrame(frame);frame=0;pressed.clear();buffered=undefined;blockedCell=undefined;sprint=false;path.current=[];}
    function advance(){
      const {field,run,capture,pending}=latestField.current;
      if(!field||!run||capture||pending||field.choice||field.combat||(field.tutorialStep?.endsWith('-result')||field.tutorialStep==='spore-observe')||document.querySelector('[aria-modal="true"]')){
        reset();return;
      }
      if(walkTimeout.current||walkCommit.current===latestField.current)return;
      const key=buffered??Array.from(pressed).at(-1);
      buffered=undefined;
      const width=fieldWidth(field);
      const direction=key?keys[key]:undefined;
      const next=direction?field.position+direction[0]+direction[1]*width:path.current.shift();
      if(next===undefined||!adjacentField(field.position,next,width,field.tiles.length))return;
      if(field.tiles[next]==='wall'){
        if(blockedCell===next)return;
        blockedCell=next;
      }else blockedCell=undefined;
      walkToRef.current(next,sprint&&!run.firstTutorial?'fast':undefined);
    }
    function down(event:KeyboardEvent){
      if(document.hidden||!latestField.current.run)return;
      if(event.key==='Shift')sprint=true;
      const latest=latestField.current;
      const typing=event.target instanceof Element&&!!event.target.closest('button input,input,textarea,select,[contenteditable]');
      if(!event.repeat&&!typing&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!latest.run?.firstTutorial&&!latest.capture&&!latest.field?.combat&&!latest.field?.choice&&!latest.pending&&!document.querySelector('[aria-modal="true"]')){
        const signal=({KeyQ:'animal',KeyE:'exit',KeyR:'threat'} as const)[event.code as 'KeyQ'|'KeyE'|'KeyR'];
        if(event.code==='KeyF'&&latest.run?.gear.includes('flashlight')){event.preventDefault();shortcuts.current.onToggleLight();return;}
        if(event.code==='KeyH'&&!walkTimeout.current){event.preventDefault();shortcuts.current.onConceal();return;}
        if(signal){event.preventDefault();shortcuts.current.onListen(signal);return;}
      }
      if(!keys[event.code]||event.ctrlKey||event.metaKey||event.altKey)return;
      if((event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable]'))||document.querySelector('[aria-modal="true"]')||latestField.current.capture)return;
      event.preventDefault();
      if(event.repeat)return;
      path.current=[];blockedCell=undefined;pressed.add(event.code);buffered=event.code;advance();schedule();
    }
    function up(event:KeyboardEvent){pressed.delete(event.code);if(event.key==='Shift')sprint=false;}
    function schedule(){
      if(!frame&&!document.hidden)frame=window.requestAnimationFrame(loop);
    }
    function loop(){
      frame=0;advance();
      if(buffered||pressed.size||path.current.length) schedule();
    }
    wakeMovement.current=schedule;
    const visibility=()=>{if(document.hidden)reset()};
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',reset);
    return ()=>{reset();wakeMovement.current=()=>{};document.removeEventListener('visibilitychange',visibility);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',reset);};
  },[]);

  const run = state.run,
    capture = state.capture;
  if (!run || !field)
    return (
      <section className="v33-missing">
        현장 연결이 끊겼습니다. 탐사 메뉴에서 다시 출동해 주세요.
      </section>
    );
  const region = regions.find((r) => r.id === run.region)!;
  const hunt = capture?.hunt;
  const listeningLesson=run.firstTutorial?fieldListeningLessons.find(lesson=>lesson.step===field.tutorialStep||lesson.result===field.tutorialStep):undefined;
  const listeningResult=listeningLesson?.result===field.tutorialStep?listeningLesson:undefined;
  const signal=field.acoustic?.step===field.steps?field.acoustic:undefined;
  const signalArrow=signal?({'북쪽':'↑','북동쪽':'↗','동쪽':'→','남동쪽':'↘','남쪽':'↓','남서쪽':'↙','서쪽':'←','북서쪽':'↖','현재 위치':'◎'} as Record<string,string>)[signal.direction]:undefined;
  const captureRecords=run.captures??[];
  const signalCount=field.tiles.filter(tile=>tile==='animal').length;
  const followUp=run.firstTutorial&&captureRecords.length>0&&signalCount>0;
  const fieldObjective=followUp?'담장 너머의 두 번째 흔적':signalCount?'생체 신호 추적':'귀환 경로 확보';
  const fieldBrief=followUp
    ? '토끼를 찾은 길을 따라 오른쪽으로 더 가세요. 담장 근처에서 발자국이 아래쪽으로 꺾입니다. 추적을 이어가거나 귀환할 수 있습니다.'
    : signalCount
      ? '생체 청음으로 가장 가까운 신호를 찾고, 현장에서 흔적을 확인하세요.'
      : '수색 가능한 생체 신호를 모두 확인했습니다. 귀환 유도음으로 출구를 찾으세요.';
  const size=hunt?huntSize(hunt):6;
  const pressure =
    field.pressure ?? clamp(field.steps * (7 + Math.round(region.danger / 22)));
  const choice=field.choice;
  const event=fieldEventById(choice?.eventId);
  const encounterArt=event?.art??(choice?.kind==='hazard'?'/assets/field/objects/spore-colony.webp'
    :`/assets/field/events/${choice?.kind==='signal'?'field-dark-monitor':'field-supply-drill'}.webp`);
  function resolveEncounter(action:number|'leave'|'survey'|'risk'){
    if(!choice)return;
    const after=onDecision(action);
    if(!after?.field||!after.run)return;
    const effects=fieldEventChanges(state,after);
    const opened=event?.id==='supply-drill'&&action===1;
    const alarm=after.mind<state.mind||after.infection>state.infection||(after.field.pressure??0)>(state.field?.pressure??0);
    const option=typeof action==='number'?event?.options[action]:undefined;
    const animation:EncounterAnimation|undefined=opened?undefined:option
      ?{action:option.label,motion:after.infection>state.infection&&option.motion==='pry'?'spore-burst':option.motion}
      :action==='leave'?{action:event?.passLabel??'지나간다',motion:'step-away'}
      :action==='survey'?{action:'신중 조사',motion:choice.kind==='signal'?'signal':'trail'}
      :{action:'강행 회수',motion:choice.kind==='signal'?(alarm?'radio-reply':'screen-replay'):'pry'};
    setEventReport({title:choice.title,description:after.lastOutcome,art:encounterArt,kind:choice.kind,opened,response:action==='leave'?'pass':alarm?'alarm':'inspect',animation,resultArt:option?.resultArt,effects});
  }
  const width = fieldWidth(field),
    height = fieldHeight(field);
  const worldWidth=width*cellSize,worldHeight=height*cellSize;
  const cameraTarget=walking?.to??field.position;
  const cameraX=Math.max(0,Math.min(worldWidth-viewWidth,(cameraTarget%width+.5)*cellSize-viewWidth/2));
  const cameraY=Math.max(0,Math.min(worldHeight-visibleHeight,(Math.floor(cameraTarget/width)+.5)*cellSize-visibleHeight/2));
  const activePace=walking?.pace??pace;
  const travelMs=activePace==='fast'?125:activePace==='quiet'?510:285;
  function travelTo(target:number){
    if(walkTimeout.current||field!.choice||field!.combat)return;
    const start=field!.position;
    const parents=new Map<number,number>([[start,start]]),cells=[start];
    for(let i=0;i<cells.length&&!parents.has(target);i++){
      const cell=cells[i];
      for(const next of [cell-width,cell+1,cell+width,cell-1]){
        if(parents.has(next)||!adjacentField(cell,next,width,field!.tiles.length)||field!.tiles[next]==='wall')continue;
        if(next!==target&&(next===field!.origin||!['empty','track'].includes(field!.tiles[next])))continue;
        if(cell!==start&&!fieldVisible(field!,next,visionRange,directionalLight))continue;
        parents.set(next,cell);cells.push(next);
      }
    }
    if(target===start)return;
    if(!parents.has(target)){setNotice('보이는 통로를 따라 가까이 이동한 뒤 다시 눌러 보세요.');return;}
    const route:number[]=[];
    for(let cell=target;cell!==start;cell=parents.get(cell)!)route.unshift(cell);
    const first=route.shift();path.current=route;
    if(first!==undefined){walkTo(first);wakeMovement.current()}
  }
  const relayLevel = Math.max(0, Math.min(5, state.baseLevels?.relay ?? 0));
  const rule=REGION_RULES[run.region],lightOn=run.gear.includes('flashlight')&&!field.lightOff&&(field.lightSteps??0)>0;
  const scannerOn=run.gear.includes('scanner'),directionalLight=lightOn&&!scannerOn;
  const blind=rule.blind||(!lightOn&&!scannerOn);
  const relayBearing = blind?null:fieldRelayBearing(field, relayLevel);
  const threatSignal=fieldThreatSignal(field);
  const threatStage=threatSignal?.stage;
  const threatWarning=!!threatSignal?.warning||threatStage==='ambush';
  const threatLabel=threatSignal?.warning?'즉시 엄폐 · 발각 직전':threatStage?{
    patrol:'외곽 순찰',investigate:'소음 수색',alerted:'경계 신호',chase:'추격 중',
    search:'마지막 목격 위치 수색',ambush:'발소리 단절 · 매복 주의',retreat:'서식지로 후퇴',
  }[threatStage]:'';
  const sporeCells=sporeVisibleCells(field);
  const visionRange = fieldVision(run.region,lightOn,scannerOn,run.scannerLevel??0);
  const threatInSight = !blind && !!field.threat && ((directionalLight?fieldFlashlightContains(field,field.threat.position):fieldLineOfSight(field,field.threat.position,visionRange)) || !!threatSignal?.warning);
  const fieldProgress = Math.round(
    (field.visited.length / field.tiles.length) * 100,
  );
  const seasonalShiver =
    hunt && hunt.turn > 0 && hunt.turn % 3 === 0
      ? (() => {
          const row = Math.floor(hunt.position / size),
            col = hunt.position % size;
          const neighbours = [
            [-1, -1],
            [-1, 0],
            [-1, 1],
            [0, -1],
            [0, 1],
            [1, -1],
            [1, 0],
            [1, 1],
          ]
            .map(([dy, dx]) => [row + dy, col + dx])
            .filter(([r, c]) => r >= 0 && r < size && c >= 0 && c < size);
          const at =
            neighbours[(hunt.seed + hunt.turn * 11) % neighbours.length];
          return at ? at[0] * size + at[1] : null;
        })()
      : null;
  const species = hunt ? HUNT_TRAITS[hunt.species] : null;
  const captureLesson=hunt?huntTutorialGuide(hunt):null;
  const practiceMode=captureLesson?.mode==='net'?mode==='net'&&captureMethod===(captureLesson.method??'net'):mode===captureLesson?.mode;
  const activeMode = tools.find((x) => x.kind === mode)!;
  const danger =
    !!hunt && ["wolf", "lynx", "mutant", "chimera"].includes(hunt.species);
  const canWalkMedkit =
    run.gear.includes("medkit") && !run.medkitUsed && state.mind < 100;
  const lastFeed = notice || (liveExpedition&&!hunt?field.lastEvent||feedback:feedback||hunt?.lastEvent||field.lastEvent);
  const lootIcon=(name:string)=>name.includes('고철')?'scrap':name.includes('지식')?'knowledge':name.includes('단서')?'clue':name.includes('부품')?'parts':name.includes('식량')?'food':name.includes('전력')?'power':'credits';
  function tap(i: number, aim?:number) {
    if (!hunt) return;
    setNotice("");
    window.clearTimeout(huntEffectTimer.current);
    setHuntEffect({cell:i,kind:mode==='net'?captureMethod:mode,serial:++huntEffectSerial.current});
    huntEffectTimer.current=window.setTimeout(()=>setHuntEffect(null),580);
    onHunt({ type: mode, cell: i, setting: huntSetting, method:mode==='net'?captureMethod:undefined, aim:mode==='net'&&captureMethod==='net'?(aim??0.5):undefined });
    if (mode!=="search"&&(mode!=="net"||captureMethod==="cage")){setMode("net");setCaptureMethod("net");}
  }
  function pointAtHuntCell(clientX:number,clientY:number){
    const node=document.elementFromPoint(clientX,clientY)?.closest<HTMLElement>('[data-hunt-cell]');
    if(!node)return null;
    const cell=Number(node.dataset.huntCell),rect=node.getBoundingClientRect();
    if(!Number.isInteger(cell)||rect.width<=0||rect.height<=0)return null;
    const x=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width));
    const y=Math.max(0,Math.min(1,(clientY-rect.top)/rect.height));
    const radial=Math.min(1,Math.hypot(x-.5,y-.5)/Math.SQRT1_2);
    return {cell,x,y,quality:Math.max(0,Math.min(1,.35+.65*(1-radial)))};
  }
  const trailCells = hunt ? freshTrailCells(hunt) : [];
  const cameraZoneActive = !!hunt && hunt.species === "specter" && hunt.cameraZone != null && hunt.cameraTurn != null && hunt.turn - hunt.cameraTurn <= 2;
  const zoneActive =
    !!hunt &&
    hunt.scanZone !== null &&
    hunt.scanZone !== undefined &&
    hunt.scanTurn !== undefined &&
    hunt.turn - hunt.scanTurn <= 2;
  const sonarZone = zoneActive ? hunt?.scanZone ?? null : cameraZoneActive ? hunt?.cameraZone ?? null : null;
  const sonarDirections = ["북서", "북동", "남서", "남동"];
  const sonarSector = sonarZone === null ? null : sonarDirections[sonarZone];
  const huntEnded = !!hunt && hunt.outcome !== "playing";

  return createPortal(
    <section
      id="ark-field-workspace"
      ref={missionViewport}
      data-hunt-ended={huntEnded}
      className={"v71-field v33-expedition " + (hunt ? "v33-is-hunt" : liveExpedition?"v33-is-field ark-live-sortie":"v33-is-field")}
      data-capture-training={!!hunt?.lesson&&hunt.outcome==='playing'}
      data-field-training={!hunt&&run.firstTutorial&&!!field.tutorialStep&&field.tutorialStep!=='complete'}
      data-lesson-panel={captureLesson?.clue===undefined?'tools':'traits'}
      aria-label="잔향 추적 — 전술형 탐사 및 은신 포획"
    >
      <header className="v33-banner">
        <div className="v33-banner-copy">
          <span className="v33-eyebrow">
            ARK // EXPEDITION RECORD : {String(state.day).padStart(3, "0")}{" "}
            <i>● FIELD SIGNAL</i>
          </span>
          <h2>{hunt ? "포획" : "탐사"} · {region.name}</h2>
          <p>
            {hunt
              ? hunt.tutorial
                ? "풀숲에서 흰 토끼의 신호가 들립니다."
                : "청음으로 이동 영역을 좁히고 풀숲의 흔적을 분석한 다음 직접 그물을 던지세요. 동물은 행동마다 이동합니다. 수색만으로는 포획되지 않습니다."
              : liveExpedition?"WASD / 방향키 · 한 칸씩 이동 · Shift 달리기":"WASD나 방향키를 누르고 있으면 계속 이동합니다. 보이는 장소를 클릭해서 이동할 수도 있습니다."}
          </p>
        </div>
        {!hunt&&liveExpedition&&<div className="ark-live-resources" aria-label="탐사 자원"><span>EVE <b>{state.eve}%</b></span><span>감염 <b>{state.infection}%</b></span></div>}
        <button
          className="v33-retreat v59-retreat"
          type="button"
          onClick={onRetreat} disabled={!!field.combat}
        >
          <ArrowLeft size={15} />
          {hunt ? huntEnded?"포획 실패 · 현장으로 복귀":"추적 중단" : "긴급 귀환 · 회수 30%"}
        </button>
      </header>
      {!hunt&&run.firstTutorial&&field.tutorialStep&&field.tutorialStep!=='complete'&&<div className="ark-field-lesson" role="status" aria-live="polite"><b>EVE · 첫 탐사 실습</b><span>{(listeningResult?.explain??listeningLesson?.situation)??({
        'choose-quiet':'오른쪽 이동 방식에서 노란 「은밀」을 선택하세요. 소리를 줄이며 이동합니다.',
        'move-quiet':'중앙 지도의 노란 칸으로 한 걸음 이동하세요.',
        'choose-walk':'오른쪽 노란 「걷기」를 선택하세요. 기본 이동 방식입니다.',
        'move-walk':'중앙 지도의 노란 칸으로 이동해 보세요.',
        'choose-run':'오른쪽 노란 「달리기」를 선택하세요. 빠르지만 소음이 커집니다.',
        'move-run':'중앙 지도의 노란 칸으로 달려 보세요.',
        'supply-choice':'상자에서 어떻게 물자를 회수할지 선택하세요.',
        flashlight:'오른쪽 손전등 버튼을 눌러 주변 길을 밝히세요.',
        'flashlight-result':'주변이 밝아졌습니다. 드러난 길을 살핀 뒤 확인하세요.',
        'filter-result':'바이오필터를 장착하면 오염 노출을 줄여 줍니다.',
        'spore-observe':'붉은 군락을 눌러 살펴보세요. 포자는 주변 바닥으로 번집니다.',
        filter:'장착된 바이오필터 표시를 눌러 방호 방식을 확인하세요.',
        spore:'포자 칸을 밟지 말고 노란 안전 칸으로 우회하세요.',
        cache:'아래쪽 노란 보급 상자 칸으로 이동해 회수하세요.',
      } as Record<string,string>)[field.tutorialStep]}</span></div>}
      {hunt?.tutorial&&<aside className="ark-capture-brief" aria-label="이브 포획 안내">
        <b>{captureLesson?.title??"EVE · 토끼 구조"}</b>
        {huntEnded
          ? <div role="status"><p>포획 실패. 토끼가 풀숲으로 달아났습니다.</p><button type="button" onClick={()=>{
              setMode('search');
              setCaptureMethod('net');
              setNotice('');
              setHuntEffect(null);
              onRetryHunt();
            }}>새 흔적 추적</button>{canAssistTrainingCapture(state)&&<button className="ark-eve-rescue" type="button" onClick={onCaptureAssist}>EVE에게 한 번 맡기기</button>}</div>
          : <div><p>{captureLesson?.body}</p>{captureLesson?.observe&&<button type="button" onClick={()=>onHunt({type:"lesson-next"})}>관찰 완료 · 다음 실습</button>}</div>}
      </aside>}
      <div className="v33-hud" aria-label="탐사 생존 상태">
        <Status
          title={hunt ? "남은 행동" : "조사 진행"}
          value={
            hunt ? `${hunt.actions} / ${hunt.maxActions}` : `${fieldProgress}%`
          }
          level={hunt ? (100 * hunt.actions) / hunt.maxActions : fieldProgress}
          color="gold"
        />
        <Status
          title={hunt ? "추적 위험" : "추적 압박"}
          value={hunt ? `${hunt.predator}/100` : `${pressure}%`}
          level={hunt ? hunt.predator : pressure}
          color="rose"
        />
        <Status
          title="정신력"
          value={`${state.mind}/100`}
          level={state.mind}
          color="green"
        />
        <Status
          title="현장 이동 ST"
          value={`${state.stamina}/100`}
          level={state.stamina}
          color="cyan"
        />
      </div>
      <div className="v42-hud-help v44-hud-help">
        <span>정신력 = 신경 안정 · ST = 현장 이동</span>
        <strong>
          {hunt
            ? "3턴마다 풀숲 근처 반응 감지"
            : field.choice
              ? "현장 이벤트 발생 · 지도 중앙 선택지 클릭 후 이동"
              : "WASD / 방향키 이동 · 청록색 칸이 이동 가능"}
        </strong>
      </div>
      <div className="v33-mission-layout">
        <aside className="v44-specimen-column" aria-label="개체와 지역 정보">{!hunt&&<section className="ark-route-minimap" aria-label="탐사 미니맵"><header><b><MapPin size={13}/> 탐사 지도</b><small>{new Set(field.visited).size}/{field.tiles.length}칸</small></header><div className="ark-route-mini-grid" style={{gridTemplateColumns:`repeat(${width},minmax(0,1fr))`,aspectRatio:`${width}/${height}`}}>{field.tiles.map((tile,i)=>{const visible=fieldVisible(field,i,visionRange,directionalLight),visited=field.visited.includes(i),here=field.position===i,enemy=field.threat?.position===i&&threatInSight,spore=(directionalLight?fieldFlashlightContains(field,i):fieldLineOfSight(field,i,visionRange))&&sporeCells.includes(i),exit=(directionalLight?fieldFlashlightContains(field,i):fieldLineOfSight(field,i,visionRange))&&tile==='exit';const tag=here?'player':enemy?'enemy':exit?'exit':visible&&tile==='wall'?'wall':spore?'spore':visited?'visited':visible?'seen':'unknown';return <span key={i} data-kind={tag} data-visited={visited} title={here?'현재 위치':enemy?'MUTANT':exit?'귀환':tag==='wall'?'장애물':spore?'포자':visited?'지나온 칸':visible?'확인한 칸':'미확인'}>{here?'●':enemy?'!':exit?'↗':spore?'✳':visible&&tile==='cache'?'▤':visible&&tile==='animal'?<img className="ark-mini-animal" src={animalSrc(field.wildlifeSpecies?.[i]??'rabbit')} alt="생체 신호" onError={event=>{event.currentTarget.src='/assets/animals/rabbit_uncanny.png'}}/>:''}</span>})}</div><div className="ark-route-mini-legend"><span>● 현재</span><span>■ 이동 완료</span><span>↗ 귀환</span><span>✳ 포자</span></div></section>}
          {hunt && species ? (
            <>
              <span className="v33-eyebrow">
                SPECIMEN // UNIDENTIFIED LIFEFORM
              </span>
              <div className="v44-specimen-image">
                <img
                  src={animalSrc(hunt.species)}
                  alt="포획 전 정체불명 개체의 실루엣"
                  onError={event=>{event.currentTarget.src='/assets/animals/unavailable-specimen.svg'}}
                />
              </div>
              <h3>
                {hunt.revealed.some(Boolean)
                  ? "미확인 개체 · 행동 프로파일"
                  : "행동 프로파일 · 미해독"}
              </h3>
              <p className="v44-specimen-desc">
                {hunt.revealed.some(Boolean)
                  ? species.short
                  : "은폐된 행동 정보입니다. 아래 잠금 기록을 직접 해독하면 하나씩 공개됩니다."}
              </p>
              <div className="v47-trait-vault" aria-label="개체 행동 특성 해독">
                <div className="v47-trait-vault-head">
                  <b>
                    행동 특성 · {hunt.revealed.filter(Boolean).length}/3 해독
                  </b>
                  <small>{huntTraitTurns(hunt.tutorial).join('·')}턴에 행동 특성과 정밀 흔적 공개</small>
                </div>
                {species.hints.map((hint, i) => {
                  const known = !!hunt.revealed[i];
                  return (
                    <button
                      key={i}
                      type="button"
                      data-tour={captureLesson?.observe&&captureLesson.clue===i?"hunt-observe":captureLesson?.target==="hunt-trait-"+i?captureLesson.target:undefined}
                      className={
                        "v47-trait-card " +
                        (known ? "v47-trait-unlocked" : "v47-trait-locked")
                      }
                      disabled={
                        (known&&!hunt.lesson) || hunt.actions < 1 || hunt.outcome !== "playing"
                      }
                      onClick={() => {
                        setNotice("");
                        onHunt({ type: "reveal", clue: i });
                      }}
                      aria-label={
                        known
                          ? `해독 완료 ${i + 1}: ${hint}`
                          : `미해독 행동 특성 ${i + 1} · 해독 시 행동 1 소모`
                      }
                    >
                      <span className="v47-trait-symbol">
                        {known ? (
                          <UnlockKeyhole size={15} />
                        ) : (
                          <Lock size={15} />
                        )}
                      </span>
                      <span className="v47-trait-copy">
                        <strong>
                          {known
                            ? ["서식지 반응", "이동 습성", "기억 패턴"][i]
                            : `기밀 행동 0${i + 1}`}
                        </strong>
                        <small>{known ? hint : "████ ███████ ████"}</small>
                      </span>
                      <span className="v47-trait-action">
                        {known
                          ? "복원"
                          : hunt.actions > 0 && hunt.outcome === "playing"
                            ? "해독 -1"
                            : "대기"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="v44-specimen-risk">
                <span>은신 상태</span>
                <b>
                  {hunt.outcome === "playing" ? "위치 미확정" : "탐사 종료"}
                </b>
              </div>
            </>
          ) : (
            <>
              <span className="v33-eyebrow">ARK // SECTOR SURVEY</span>
              <div
                className="v44-sector-banner v61-sector-photo"
                style={{
                  backgroundImage: `linear-gradient(160deg,#070b10b9,#121021bb),url(${gameplayArt.region(run.region)}),url(/assets/backgrounds/${region.art}.webp)`,
                }}
                aria-label={`${region.name} 전경`}
              />
              <div className="v61-sector-name">
                <h3>{region.name}</h3>
                <span className="v61-sector-signal">
                  <i /> SIGNAL ACTIVE
                </span>
              </div>
              <div className="v61-field-summary">
                <span>
                  이동 <b>{field.steps}</b>칸
                </span>
                <span>
                  자원 <b>{field.loot}</b>점
                </span>
                <span>
                  미조사 <b>{field.tiles.filter(t=>t==='animal').length}</b>
                </span>
              </div>
              {(run.companions?.length??(run.companion?1:0)) > 0 && (
                <p className="v57-companion-readout">
                  동행:{" "}
                  {
                    (
                      {
                        rabbit: "의무관",
                        fox: "보급관",
                        wolf: "보안관",
                        deer: "서기관",
                      } as Record<string, string>
                     )[(run.companions??[run.companion]).filter(Boolean)[0]!] + ((run.companions?.length??1)>1 ? ` + ${(run.companions?.length??1)-1}명` : '')
                  }
                </p>
              )}
              <div className="v44-specimen-traits">
                <b>현장 분석</b>
                <p>탐사 경로: {field.steps}칸</p>
                <p>회수 기록: {field.loot}점</p>
                <p>생체 신호: {field.encountered ? "조사 완료" : `미조사 ${field.tiles.filter(t=>t==='animal').length}개`}</p>
              </div>
              {!hunt&&<div className="v59-field-essentials ark-local-vitals ark-left-vitals" role="status" aria-label="현장 상태">
                <div><span>현장 ST</span><b>{state.stamina}/100</b><i style={{width:`${state.stamina}%`}}/></div>
                <div><span>관리자 정신력</span><b>{state.mind}/100</b><i style={{width:`${state.mind}%`}}/></div>
                <div><span>추적 위험</span><b>{pressure}/100</b><i style={{width:`${pressure}%`}}/></div>
              </div>}
            </>
          )}
        </aside>
        <div className="v33-theater" data-tour="run-choice">
          {hunt ? (
            <>
              <div className="v33-map-frame">
                <div className="v33-map-overline">
                  <span>
                    <i /> {region.name} · 추적 #{String(captureRecords.length+1).padStart(2,'0')}
                  </span>
                  <b>
                    GRID {size} × {size} · 수색{" "}
                    {huntSearchedCount(hunt)}/{size*size}
                  </b>
                </div>
                 <div className={hunt.actions<=5?'ark-action-count low':'ark-action-count'}><span>남은 행동</span><b>{hunt.actions}<small> / {hunt.maxActions}</small></b><progress aria-label="포획 남은 행동" value={hunt.actions} max={hunt.maxActions}/></div>
                <div
                  data-tour={captureLesson?.observe&&captureLesson.clue===undefined?'hunt-observe':undefined}
                  className={"v33-hidden-map v33-biome-" + run.region}
                  style={{
                    gridTemplateColumns:`repeat(${size},minmax(0,1fr))`,
                    backgroundImage: "url(/assets/field/ground_dread.webp)",
                    ["--v33-beam-x" as string]:hunt.lastSearch?`${((hunt.lastSearch.cell%size)+.5)/size*100}%`:'50%',
                    ["--v33-beam-y" as string]:hunt.lastSearch?`${(Math.floor(hunt.lastSearch.cell/size)+.5)/size*100}%`:'50%',
                  }}
                  role="group"
                  aria-label="전부 가려진 추적 격자. 조사한 칸에서만 과거 흔적을 확인합니다."
                  onPointerDown={event=>{
                    if(mode!=='net'||captureMethod!=='net'||!(event.target as HTMLElement).closest('[data-hunt-cell]'))return;
                    huntPointer.current=event.pointerId;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setNetAim(pointAtHuntCell(event.clientX,event.clientY));
                  }}
                  onPointerMove={event=>{
                    if(huntPointer.current!==event.pointerId)return;
                    setNetAim(pointAtHuntCell(event.clientX,event.clientY));
                  }}
                  onPointerUp={event=>{
                    if(huntPointer.current!==event.pointerId)return;
                    const aim=pointAtHuntCell(event.clientX,event.clientY);
                    huntPointer.current=null;
                    setNetAim(null);
                    if(aim){suppressHuntClick.current=true;tap(aim.cell,aim.quality);window.setTimeout(()=>{suppressHuntClick.current=false},0);}
                  }}
                  onPointerCancel={()=>{huntPointer.current=null;setNetAim(null)}}
                >
                  {hunt.terrain.map((terrain, i) => {
                    const obj = hunt.objects.find((o) => o.cell === i);
                    const age = huntSearchAge(hunt, i),
                      opened = age >= 0,
                      recent = age >= 0 && age <= 2;
                    const evidence = observedEvidence(hunt, i),
                      evidenceAge = observationAge(hunt, i);
                    const foot = evidence?.kind === "footprint",
                      shake = evidence?.kind === "rustle",
                      regrowth = evidence?.kind === "regrowth",
                      decoy = evidence?.kind === "decoy";
                    const newlyInspected = !!evidence && evidenceAge <= 1;
                    const wasLast =
                      hunt.lastSearch?.cell === i &&
                      hunt.turn - (hunt.lastSearch?.turn ?? 0) <= 1;
                    const inSignalZone =
                      zoneActive &&
                      (i % size >= size/2 ? 1 : 0) +
                        (Math.floor(i / size) >= size/2 ? 2 : 0) ===
                        hunt.scanZone;
                    const label = !opened
                      ? "미수색 풀숲"
                      : foot
                        ? "실제 이동 발자국"
                        : shake
                          ? "현재 개체 반경 1칸의 풀 흔들림"
                          : evidence?.kind === "caught"
                            ? "개체 현재 위치"
                            : "현재 흔적 없음";
                    return (
                      <button
                        className={
                          "v33-land " +
                          (opened
                            ? "v33-land-" + terrain
                            : "v35-unknown-land") +
                          (foot
                            ? " v35-observed-foot"
                            : shake
                              ? " v35-observed-rustle"
                              : regrowth ? " v74-regrowth-trace" : decoy ? " v74-decoy-trace" : "") +
                          (obj ? " v33-placed v33-placed-" + obj.kind : "") +
                          (opened ? " v34-cleared" : "") +
                          (recent ? " v34-fresh-clearing" : "") +
                          (wasLast ? " v34-last-inspected v55-last-scan" : "") +
                          (mode === "search" || mode === "net"
                            ? " v33-targeting"
                            : "") +
                          (inSignalZone ? " v69-echo-zone" : "") +
                          (cameraZoneActive && (i % size >= size/2 ? 1 : 0) + (Math.floor(i / size) >= size/2 ? 2 : 0) === hunt.cameraZone ? " v74-camera-echo" : "") +
                          (freshTrailCells(hunt).includes(i) ? " v71-trail-zone" : "") +
                          (mode === "net" ? " v69-net-target" : "") +
                          (hunt.trap?.cell===i?' capture-trap-cell':'') +
                          (opened&&hunt.shaking.includes(i) ? " v57-nearby-rustle" : "")
                        }
                        type="button"
                        key={i}
                        data-hunt-cell={i}
                        data-tour={captureLesson?.target==="hunt-practice"&&captureLesson.cell===i&&practiceMode?"hunt-practice":captureLesson?.target!=="hunt-practice"&&captureLesson?.cell===i&&((captureLesson.target==="hunt-capture"&&mode==="net"&&captureMethod==="net")||(captureLesson.target!=="hunt-capture"&&mode==="search"))?captureLesson.target:undefined}
                        onClick={() => {if(!suppressHuntClick.current)tap(i)}}
                        disabled={hunt.outcome !== "playing"}
                        aria-label={`${Math.floor(i / size) + 1}행 ${(i % size) + 1}열 · ${label}${obj ? " · " + obj.kind + " 설치됨" : ""}`}
                        title={`${String.fromCharCode(65 + (i % size))}${Math.floor(i / size) + 1} · ${label}${evidence ? ` (T${evidence.turn} · 확인한 구역은 계속 관측)` : ""}`}
                      >
                        {netAim?.cell===i&&mode==='net'&&captureMethod==='net'&&<span className="ark-net-reticle" style={{left:`${netAim.x*100}%`,top:`${netAim.y*100}%`}} aria-hidden="true"><i/><b>{Math.round(netAim.quality*100)}%</b></span>}
                        {hunt.trap?.cell===i&&<span className="capture-trap-mark ark-trap-device" aria-label="유인 우리 설치 위치"
                         data-armed={hunt.turn>=(hunt.trap.armedTurn??0)}>
                         {/* eslint-disable-next-line @next/next/no-img-element */}
                         <img src="/assets/gameplay/facility/capture-cage.webp" alt="" decoding="async"/><b>{hunt.trap.life}</b>
                        </span>}
                        {opened && (
                          <span
                            className="v34-open-ground"
                            aria-hidden="true"
                          />
                        )}
                        <PixelFoliage variant={((i%size)*7+Math.floor(i/size)*11+hunt.seed)%5} />
                        {captureLesson?.target==='hunt-escape'&&captureLesson.cell===i&&!opened&&<span className="v33-rustle v35-inspected-rustle" aria-label="흔들리는 풀숲 · 도주 방향 단서"/>}
                        {opened && (
                          <span className="v34-clear-mark" aria-hidden="true">
                            {recent ? "◈" : "·"}
                          </span>
                        )}
                        {shake && newlyInspected && (
                          <span
                            className="v33-rustle v35-inspected-rustle"
                            aria-hidden="true"
                          />
                        )}
                        {opened&&i===hunt.position&&<img className="v74-live-animal" src={animalSrc(hunt.species)} alt="포획 전 정체불명 개체의 실루엣" draggable={false} onError={event=>{event.currentTarget.src='/assets/animals/unavailable-specimen.svg'}}/>}
                        {foot && <PawPixel />}
                        {regrowth && <span className="v74-regrowth-mark" aria-label="재생 조직 흔적">✣</span>}
                        {decoy && <span className="v74-decoy-mark" aria-label="오염 거짓 흔적">⌁</span>}
                        {shake && (
                          <span
                            className="v35-rustle-signal"
                            aria-hidden="true"
                          >
                            <i />
                            <i />
                            <i />
                          </span>
                        )}
                        {opened && !foot && !shake && (
                          <span className="v35-empty-mark" aria-hidden="true">
                            {newlyInspected ? "–" : ""}
                          </span>
                        )}
                        {obj && (
                          <span
                            className={
                              "v33-world-effect v33-effect-" + obj.kind
                            }
                            aria-hidden="true"
                          >
                            <i />
                            <i />
                            <i />
                          </span>
                        )}
                        {opened && (
                          <span className="v36-tile-coord" aria-hidden="true">
                            {String.fromCharCode(65 + (i % size))}
                            {Math.floor(i / size) + 1}
                          </span>
                        )}
                        {evidence && (
                          <span
                            className={
                              "v35-evidence-age" +
                              (evidenceAge > 2 ? " v35-aged-evidence" : "")
                            }
                            aria-hidden="true"
                          >
                            T{evidence.turn}
                          </span>
                        )}
                        {wasLast && (
                          <span
                            key={`scan-${hunt.turn}-${i}`}
                            className="v55-scan-contact"
                            aria-hidden="true"
                          />
                        )}
                        {huntEffect?.cell===i&&<span key={huntEffect.serial} className="ark-hunt-action-fx" data-kind={huntEffect.kind} aria-hidden="true"><i/><i/></span>}
                        {seasonalShiver === i && (
                          <span
                            className="v57-ambient-pulse"
                            aria-hidden="true"
                          />
                        )}
                        <span className="v33-grid-cross" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
                <div className="ark-map-feedback" role="status"><b>{mode==='search'?'수색':mode==='net'?(captureMethod==='cage'?'유인 우리':'직접 그물'):activeMode.name}</b><span>{netAim&&mode==='net'&&captureMethod==='net'?`착탄 조준 ${Math.round(netAim.quality*100)}% · 중앙에 놓을수록 그물이 넓게 펼쳐집니다.`:hunt.lastEvent||'청음으로 방향을 확인하고 지도 칸을 클릭하세요. 그물은 누르거나 끌어 조준할 수 있습니다.'}</span></div>
                <div className="v33-map-bottom">
                  <span>
                    <PawPixel />{" "}
                    {cameraZoneActive
                      ? "점선 = CCTV 잔상 구역 · 청음 = 현재 추정 구역 · 열린 칸은 계속 관측"
                      : zoneActive
                        ? "청음 추정 영역 강조 · 열린 칸은 계속 관측됩니다"
                        : "조사한 칸만 공개 · 발자국은 지난 자리"}
                  </span>
                  <span>단서 확인 → 그물을 직접 던져 구조</span>
                </div>
              </div>
              {Object.keys(hunt.observations ?? {}).length > 0 && (
                <div
                  className="v58-trace-strip"
                  aria-label="최근 수색으로 얻은 좌표 단서"
                >
                  {Object.entries(hunt.observations)
                    .filter(([, entry]) => hunt.turn - entry.turn <= 3)
                    .sort((a, b) => b[1].turn - a[1].turn)
                    .slice(0, 3)
                    .map(([cell, entry]) => (
                      <span key={cell} className={"v58-trace-" + entry.kind}>
                        {String.fromCharCode(65 + (Number(cell) % size))}
                        {Math.floor(Number(cell) / size) + 1} ·{" "}
                        {entry.kind === "footprint"
                          ? "발자국"
                          : entry.kind === "rustle"
                            ? "풀 흔들림"
                            : entry.kind === "regrowth"
                              ? "재생 조직"
                              : entry.kind === "decoy"
                                ? "오염 거짓 흔적"
                            : entry.kind === "caught"
                              ? "개체 발견"
                              : "흔적 없음"}{" "}
                        <small>T{entry.turn}</small>
                      </span>
                    ))}
                </div>
              )}
              <div className="v33-stage-footnote">
                <span className="v33-scanner-dot" />{" "}
                {hunt.lastSearch
                  ? `최근 수색: ${String.fromCharCode(65 + (hunt.lastSearch.cell % size))}${Math.floor(hunt.lastSearch.cell / size) + 1} · 열린 칸은 현재 상태를 보여줍니다.`
                  : "첫 수색으로 흔적 확인 · 청음은 대략적인 방향을 감지"}{" "}
                <span key={hunt.turn} className="v55-turn-counter">
                  TURN {String(hunt.turn).padStart(2, "0")}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="v33-map-frame">
                <div className="v33-map-overline ark-route-header">
                  <span>
                    <i /> {liveExpedition?'현장 지도':region.name}
                  </span>
                  <b>
                    {fieldObjective} · 미확인 {signalCount}
                  </b>
                </div>
                <div className="v57-mini-overlay" aria-label="현장 미니맵">
                  <span>
                    LIVE MAP · <b>● 관리자</b>
                  </span>
                  {!blind&&relayLevel >= 1 && <small className="v74-relay-bearing">CCTV · 미니맵의 황색 표식은 귀환 출구</small>}
                  <div style={{ gridTemplateColumns: `repeat(${width},4px)` }}>
                    {field.tiles.map((t, i) => (
                      <i
                        key={i}
                        className={
                          i === field.position
                            ? "here"
                            : field.visited.includes(i)
                              ? t === "wall"
                                ? "wall"
                                : "seen"
                              : !blind&&relayLevel >= 1 && t === "exit"
                                ? "signal"
                              : "unknown"
                        }
                      />
                    ))}
                  </div>
                  {relayBearing && <small className="v74-relay-bearing" role="status">CCTV · {relayBearing}</small>}
                </div>
                <div className="ark-world-viewport" data-measured={viewWidth>0} data-tour={field.tutorialStep?.endsWith('-result')&&!listeningResult?'field-observation':undefined} ref={viewport} style={{height:viewWidth?viewHeight:undefined}} data-region={run.region} data-observation={field.tutorialStep==="flashlight-result"?"flashlight":undefined} data-light={lightOn} data-stride={isMoving?activePace:undefined} data-threat-drill={isThreatListeningDrill(field)} data-alert={threatSignal?.stage==='chase'?'chase':undefined}>
                <div
                  className={
                    "v33-route-map v57-field-map v33-biome-" + run.region+(blind?" ark-blind-field":"")+(directionalLight?" ark-directional-light":"")
                  }
                  style={
                    {
                      gridTemplateColumns: `repeat(${width},minmax(0,1fr))`,
                      gridTemplateRows: `repeat(${height},minmax(0,1fr))`,
                      '--focus-x':((field.position%width+.5)*cellSize)+'px',
                      '--focus-y':((Math.floor(field.position/width)+.5)*cellSize)+'px',
                      '--world-width':`${worldWidth}px`,
                      '--world-height':`${worldHeight}px`,
                      '--world-x':`${-cameraX}px`,
                      '--world-y':`${-cameraY}px`,
                      '--field-glow-radius':`${cellSize*2.6}px`,
                      '--travel-ms':`${travelMs}ms`,
                      "--field-columns": width,
                       "--ark-light-inner": lightOn ? "22%" : "9%",
                       "--ark-light-outer": lightOn ? "64%" : "35%",
                      aspectRatio: `${width}/${height}`,
                      ["--ark-map-ratio" as string]:`${width}/${height}`,
                      ["--ark-map-scale" as string]:width/height,
                      ["--v57-light-x" as string]: `var(--v57-light-x-live,${(((field.position % width) + 0.5) / width) * 100}%)`,
                      ["--v57-light-y" as string]: `var(--v57-light-y-live,${((Math.floor(field.position / width) + 0.5) / height) * 100}%)`,
                      backgroundImage:run.region==='garden'||run.region==='conservatory'?"url(/assets/field/ground-cinematic-v1.webp)":"url(/assets/field/ground_dread.webp)",
                    } as CSSProperties
                  }
                  role="group"
                  aria-label="현장 이동 지도"
                  inert={!!field.tutorialStep?.endsWith('-result')}
                >
                  <FieldTiles field={field} run={run} day={state.day} cellSize={cellSize} animalSrc={animalSrc} visionRange={visionRange}
                    relayLevel={relayLevel} liveExpedition={liveExpedition} blind={blind} directionalLight={directionalLight} pick={tilePick}/>
                  {field.threat && !field.combat && <span className="ark-moving-threat ark-step-threat" data-enemy="mutant" data-chasing={field.threat.mode==='closing'} role="img" aria-label={`접근 중인 ${mutantArchetype(field.threat.mutantVariant).name} MUTANT-${String(field.threat.mutantVariant??1).padStart(2,'0')}`} aria-hidden={!threatInSight} style={{left:`${(field.threat.position%width+.5)/width*100}%`,top:`${(Math.floor(field.threat.position/width)+.5)/height*100}%`,width:`${100/width}%`,height:`${100/height}%`,opacity:threatInSight?1:0}}><FieldPixelSprite src={mutantSprite(field.threat.mutantVariant)}/><small>{threatLabel}</small></span>}
                <span className="ark-world-ranger" data-pace={activePace} style={{
                  '--ranger-x':`${(cameraTarget%width+.5)*cellSize}px`,
                  '--ranger-y':`${(Math.floor(cameraTarget/width)+.85)*cellSize}px`,
                } as CSSProperties}>
                  <RangerSprite direction={facing} walking={isMoving}/>
                  {isMoving&&<i className="ark-footfall" aria-hidden="true"/>}
                </span>
                {signal&&(
                  <span key={`echo-${signal.serial}`} className="ark-field-echo-fx" data-kind={signal.kind} aria-hidden="true" style={{
                    left:`${(field.position%width+.5)/width*100}%`,
                    top:`${(Math.floor(field.position/width)+.72)/height*100}%`,
                    width:cellSize,
                  }}><i/><i/>{!listeningResult&&<b className="ark-field-bearing-arrow">{signalArrow}</b>}</span>
                )}
                {lootPulse&&<span key={`loot-${lootPulse.id}`} className="ark-field-pickup-fx" aria-hidden="true" style={{
                  left:`${(field.position%width+.5)/width*100}%`,
                  top:`${(Math.floor(field.position/width)+.5)/height*100}%`,
                }}>{lootPulse.entries.filter(entry=>entry.delta>0&&fieldPickupIcon[entry.name]).slice(0,3).map((entry,index)=><img key={entry.name} alt="" style={{'--pickup-order':index} as CSSProperties} src={`/assets/items/${fieldPickupIcon[entry.name]}.svg`}/>)}</span>}
                </div><span className="ark-field-atmosphere" aria-hidden="true"/>
                {liveExpedition&&lightOn&&<span className="ark-field-motes" aria-hidden="true"><i/><i/><i/><i/></span>}
                {liveExpedition&&(threatStage==='chase'||threatStage==='ambush')&&<span className="ark-pursuit-edge" aria-hidden="true"/>}
                {lightCue&&<span key={lightCue.serial} className="ark-field-light-cue" data-on={lightCue.on} role="status">{lightCue.on?'손전등 켜짐':'손전등 꺼짐'}</span>}
                {stepCue&&<span key={stepCue.step} className="ark-field-step-cue" data-pace={stepCue.pace} aria-hidden="true">
                  {stepCue.pace==='quiet'?'은밀':stepCue.pace==='fast'?'달리기':'걷기'} · ST {stepCue.st}{stepCue.risk!==0&&` · 추적 위험 ${stepCue.risk>0?'+':''}${stepCue.risk}%p`}
                </span>}
                {!hunt&&<div className="ark-training-vitals" aria-label="현장 상태 요약">
                  {([['ST',state.stamina],['정신력',state.mind],['추적 위험',pressure]] as const).map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b><progress aria-label={label} max={100} value={value}/></div>)}
                </div>}
                {listeningResult&&signal&&<button className="ark-listening-readout" type="button" data-tour="field-listen-result" data-kind={signal.kind}
                  aria-label={listeningResult.title+' 방향 확인: '+signal.direction} onClick={()=>{
                    if(sound&&listeningResult.next==='listen-threat')playTrainingFootsteps();
                    onTutorialStep?.(listeningResult.next);
                  }}>
                  <span className="ark-field-bearing-arrow" aria-hidden="true">{signalArrow}</span>
                  <strong>{signal.direction} · {signal.range}</strong>
                  <small>방향표를 눌러 계속</small>
                </button>}
                {field.tutorialStep==='flashlight-result'&&<button className="ark-field-checkpoint" type="button" data-tour="field-light-result" onClick={()=>onTutorialStep?.('filter')}>밝아진 주변을 확인했습니다</button>}
                {field.tutorialStep==='filter-result'&&<button className="ark-field-checkpoint" type="button" data-tour="field-filter-result" onClick={()=>onTutorialStep?.('spore-observe')}>바이오필터를 확인했습니다</button>}
                </div>
                {field.combat && <CombatPanel state={state} onAction={onCombat} playSound={playCombatSound}/>}
                {eventReport&&<InstrumentDialog className="ark-field-dialog-shade" label="현장 선택 결과" onCancel={()=>setEventReport(null)}>
                  <div className="v62-map-choice-card ark-field-event-result">
                    <h3>{eventReport.title}</h3>
                    <FieldEncounterArt src={eventReport.art} kind={eventReport.kind} opened={eventReport.opened} response={eventReport.response} animation={eventReport.animation} resultArt={eventReport.resultArt}/>
                    <p role="status">{eventReport.description}</p>
                    <ul className="ark-event-deltas" aria-label="실제로 바뀐 수치">
                      {eventReport.effects.map(({label,icon,before,after,percent,meter,harmful},index)=>{
                        const delta=after-before;
                        return <li key={label} data-delta={harmful?'loss':'gain'} style={{'--effect-delay':`${320+index*80}ms`,'--effect-before':`${before}%`,'--effect-after':`${after}%`} as CSSProperties}>
                          <img src={`/assets/items/${icon}.svg`} alt="" />
                          <b>{label}</b>
                          <span className="ark-effect-delta">{delta>0?'+':''}{delta}{percent?'%p':''}</span>
                          <span className="ark-effect-range">{before}{percent?'%':''} → {after}{percent?'%':''}{meter&&!percent?' / 100':''}</span>
                          {meter&&<span className="ark-effect-meter" aria-hidden="true"><i/></span>}
                        </li>;
                      })}
                      {!eventReport.effects.length&&<li>소모하거나 획득한 항목이 없습니다.</li>}
                    </ul>
                    <button ref={fieldChoiceFirstButton} className="ark-event-continue" type="button" onClick={()=>setEventReport(null)}>결과 확인 · 탐사 계속 <ChevronRight size={14} aria-hidden="true"/></button>
                  </div>
                </InstrumentDialog>}
                {field.choice && (
                  <InstrumentDialog className="ark-field-dialog-shade" label={field.choice.title} onCancel={()=>resolveEncounter('leave')}>
                    <div className="v62-map-choice-card" data-tour={field.tutorialStep==='supply-choice'?'field-supply-choice':undefined}>
                      <div className="v62-map-choice-alert">
                        <AlertTriangle size={16} />
                        <span>FIELD INTERVENTION · 이동 일시 정지</span>
                        <b>선택 필요</b>
                      </div>
                      <h3 id="v62-choice-heading">{field.choice.title}</h3>
                      <p id="v62-choice-description">
                        {field.choice.description}
                      </p>
                      <FieldEncounterArt src={encounterArt} kind={field.choice.kind}/>
                      {event?<div className="v62-map-choice-actions ark-field-event-options" role="group" aria-label="현장 행동">
                        {event.options.map((option,index)=>{
                          const Icon=fieldChoiceIcons[option.motion]??Search;
                          return <button type="button" key={option.label} ref={index===0?fieldChoiceFirstButton:undefined} onClick={()=>resolveEncounter(index)}>
                            <span className="ark-event-option-icon"><Icon size={16} aria-hidden="true"/></span>
                            <strong>{option.label}</strong><ChevronRight className="ark-event-option-arrow" size={12} aria-hidden="true"/>
                          </button>;
                        })}
                        <button type="button" className="ark-pass-event" onClick={()=>resolveEncounter('leave')}><MoveRight size={14} aria-hidden="true"/><span>{event.passLabel}</span></button>
                      </div>:<>
                      <div className="v62-choice-caption">
                        다음 행동을 선택하면 탐사가 이어집니다.
                      </div>
                      <div className="v62-map-choice-actions">
                        <button
                          type="button"
                          ref={fieldChoiceFirstButton}
                          onClick={() => resolveEncounter("leave")}
                        >
                          <span className="v62-choice-icon">
                            <MoveRight size={17} />
                          </span>
                          <strong>지나간다</strong>
                          <small>조사하지 않고 통과합니다</small>
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveEncounter("survey")}
                        >
                          <span className="v62-choice-icon">
                            <Search size={17} />
                          </span>
                          <strong>신중 조사</strong>
                          <small>{field.choice.kind==='signal'?'ST -3 · 신호를 분석해 출처를 확인합니다':'ST -3 · 손이 닿는 물자부터 확인합니다'}</small>
                        </button>
                        <button
                          type="button"
                          className="v62-choice-risk"
                          onClick={() => resolveEncounter("risk")}
                        >
                          <span className="v62-choice-icon">
                            <ShieldAlert size={17} />
                          </span>
                          <strong>강행 회수</strong>
                          <small>
                            {field.choice.kind==='signal'?'ST -6 · 기록 복원을 시도합니다. 교란 위험이 있습니다.':'ST -6 · 컨테이너를 강제로 엽니다. 부상 위험이 있습니다.'}
                          </small>
                        </button>
                      </div></>}
                    </div>
                  </InstrumentDialog>
                )}
                <div
                  className={
                    "v33-map-bottom" +
                    (field.choice ? " v62-map-bottom-paused" : "")
                  }
                >
                  <span>
                    {isMoving
                      ? "격리복 이동 중"
                      : field.choice
                        ? "⚠ 지도 중앙에서 행동을 선택하세요 · 선택 후 이동 재개"
                        : liveExpedition?"WASD / 방향키 · 한 칸씩 이동 · Shift 달리기":"빛나는 인접 칸 클릭 / WASD·방향키로 이동"}
                  </span>
                  <span>
                    이동 {field.steps} · 흔적 {field.clues} · 물자 {field.loot}
                  </span>
                </div>
              </div>
            </>
          )}
          {lootPulse&&<aside key={lootPulse.id} className="ark-field-loot-swoosh" aria-live="polite" role="status"><small>FIELD RECOVERY · 현장 회수</small><div>{lootPulse.entries.map((entry,index)=><span key={entry.name} style={{'--loot-order':index} as React.CSSProperties}><i><img src={`/assets/items/${lootIcon(entry.name)}.svg`} alt=""/></i><b>{entry.name}</b><strong>+{entry.delta}{entry.unit}</strong></span>)}</div></aside>}
          <div
            className="v42-field-ledger"
            aria-label="현재 탐사에서 획득한 보상 수량"
          >
            <div className="v42-field-ledger-title">
              <Package size={15} />
              <strong>현장 회수 장부</strong>
              <span>회수 즉시 적립 · 최종 보상은 철수 시 표시</span>
            </div>
            <div className="v42-field-ledger-items">
              <span>
                고철 <b>+{run.earned?.scrap ?? 0}</b>
              </span>
              <span>
                지식 <b>+{run.earned?.knowledge ?? 0}</b>
              </span>
              <span>
                단서 <b>+{run.earned?.clues ?? 0}</b>
              </span>
              <span>
                물자 점수 <b>{run.loot}</b>
              </span>
              <span>
                처리 개체 <b>{run.captures?.length ?? 0}</b>
              </span>
            </div>
          </div>
        </div>
        <aside className="v33-side-console">{hunt&&<div className="ark-capture-primary"><div className="ark-capture-status"><span>경계 <b>{hunt.fear}%</b></span><span>역추적 <b>{hunt.predator}%</b></span></div><div className="ark-capture-strip ark-capture-side-tools" data-tour="hunt-tools"><button type="button" onClick={()=>{if(sound)playGameTone(240,.34,'effects',{fall:90,gain:.065});onHunt({type:'wait'})}} disabled={hunt.actions<=0||hunt.outcome!=='playing'} data-tour={captureLesson?.target==="hunt-listen"?"hunt-listen":undefined} title="1행동 · 소음 억제 후 실제 이동 위치를 4개 구역으로 청취합니다."><Radio size={16}/> 소리 측정</button><div className="ark-method-picker" role="group" aria-label="포획 방식 선택"><span className="ark-method-option" data-tip="위치를 예측해 던집니다 · 행동 1회 · 빗나가면 경계가 오릅니다."><button type="button" disabled={huntEnded} aria-pressed={mode==='net'&&captureMethod==='net'} data-tour={captureLesson?.target==="hunt-practice"&&captureLesson.mode==="net"&&captureLesson.method!=="cage"&&!practiceMode?"hunt-practice":captureLesson?.target==="hunt-capture"&&(mode!=="net"||captureMethod!=="net")?"hunt-capture":undefined} onClick={()=>{setMode('net');setNotice('');setCaptureMethod('net')}}><Target size={14}/> 직접 그물</button></span><span className="ark-method-option" data-tip={hunt.trap?`이미 설치됨 · 남은 ${hunt.trap.life}턴`:!run.gear.includes('cage')&&!hunt.tutorial?'출격 장비에서 유인 우리를 준비하세요.':'선택한 칸에 설치 · 먹이와 소리로 유인 · 최대 6턴 자동 포획'}><button type="button" aria-pressed={mode==='net'&&captureMethod==='cage'} data-tour={captureLesson?.target==="hunt-practice"&&captureLesson.method==="cage"&&!practiceMode?"hunt-practice":undefined} disabled={huntEnded||(!run.gear.includes('cage')&&!hunt.tutorial)||!!hunt.trap} onClick={()=>{setMode('net');setNotice('');setCaptureMethod('cage')}}><Target size={14}/> 유인 우리</button></span></div></div><div className="ark-hunt-sonar" aria-label="반향 탐지" role="group"><div className="ark-hunt-sonar-head"><b>반향 추적계</b><span>{sonarSector?`${sonarSector}쪽 추정`:"청음 대기"}</span></div><div className="ark-sonar-sectors" role="img" aria-label={sonarSector?`${sonarSector} 사분면에서 생체 반향이 감지됨`:"아직 추정 구역 없음"}>{sonarDirections.map((label,i)=><span key={label} data-active={sonarZone===i}>{label}</span>)}<i aria-hidden="true"/></div><small>{zoneActive?"지도에 표시된 구역에서 신호가 들렸습니다. 풀숲을 조사해 정확한 위치를 찾으세요.":cameraZoneActive?"CCTV의 과거 위치 기록입니다.":"소리 측정을 쓰면 신호가 들린 구역이 지도에 표시됩니다."}</small></div><button className="ark-search-button" data-tour={captureLesson&&["hunt-trail","hunt-escape"].includes(captureLesson.target)&&mode!=="search"?captureLesson.target:undefined} type="button" disabled={huntEnded} aria-pressed={mode==='search'} onClick={()=>{setMode('search');setNotice('')}}><Search size={14}/> 흔적 조사</button></div>}{!run.firstTutorial&&field.worldShift&&field.worldShift.lastStep>=0&&field.steps-field.worldShift.lastStep<=3&&<div className="ark-spore-warning" role="status" aria-live="polite"><b>현장 탐지 정보 갱신</b><span>{field.worldShift.notice}</span></div>}      {threatSignal&&!field.combat&&<aside className={'field-live-warning '+(threatWarning?'is-alert':'')} role="status" aria-live="polite"><div><strong>{threatLabel}</strong><small>{blind&&!threatSignal.warning?"방향은 위협 청음으로 확인":`${threatSignal.direction} · ${threatSignal.distance}`} · 경계 {threatSignal.alert}%</small></div><div className="field-live-signal" aria-label={'청음 세기 '+threatSignal.strength+'%'}>{[1,2,3,4,5,6,7,8,9,10].map(i=><i key={i} className={threatSignal.strength>=i*10?'active':''} style={{height:8+i*2}}/>)}</div></aside>}
      {field.originFragments&&Object.keys(field.originFragments).length>0&&<aside className="ark-fragment-notice">기록 조각 신호 · 이 지역 미회수 {Object.keys(field.originFragments).length}개 · {blind?'기록 잔향을 청음해 추적':'밝혀진 조각 칸으로 이동해 확보'}</aside>}
      {!hunt&&!field.combat&&sporeCells.some(i=>fieldVisible(field,i,visionRange,directionalLight))&&<aside className="ark-spore-warning" role="status"><b>포자 · 확인 {sporeCells.filter(i=>fieldVisible(field,i,visionRange)).length}칸</b><span>{fieldSporeNearby(field)?'오염원 인접 · 이탈 권장':'오염 구역 확인'} · {run.firstTutorial?'첫 탐사 · 확산 안전 보정':'포자는 주변으로 퍼집니다. 오염원에서 벗어나고 필터를 사용하세요.'} · {run.gear.includes('filter')?'필터 장착':'필터 없음'}{!run.firstTutorial&&(field.sporeSpread?.lastGrowth??[]).some(i=>fieldVisible(field,i,visionRange))&&<strong> · 새 오염 +{(field.sporeSpread?.lastGrowth??[]).filter(i=>fieldVisible(field,i,visionRange)).length}칸</strong>}</span></aside>}

          {hunt && species ? (
            <>


                        {hunt && (hunt.species==='moth'||hunt.species==='axolotl') && <div className="v74-species-setting" role="group" aria-label="종별 환경 조절">
            <b>{hunt.species==='moth'?'나방 광량 제어':'아홀로틀 수질·수온 제어'}</b>
            {(hunt.species==='moth'?[['dim','약광 유인'],['bright','강광 차단']]:[['cool-clean','저온·청정'],['warm-clean','온수·청정'],['cool-dirty','저온·오염'],['warm-dirty','온수·오염']]).map(([value,label])=><button type="button" key={value} aria-pressed={huntSetting===value} onClick={()=>setHuntSetting(value as HuntSetting)}>{label}</button>)}
            <span>설정을 고른 뒤 광원 또는 먹이 표식을 지도에 놓으세요. 설치 행동은 1회 소모됩니다.</span>
          </div>}

              <div className="v44-side-label">
                <ScanEye size={14} /> 포획 도구 · 종별 반응을 읽고 지형에 적용
              </div>
              <div className="v33-section-kicker">
                <ScanEye size={14} /> 전술 명령{" "}
                <small>칸 선택 시 1턴 경과</small>
              </div>
              <div className="v33-tool-rack v60-hunt-tools">{tools
                  .filter((t) => t.kind !== "search" && t.kind !== "net")
                  .map((t) => (
                    <button
                      type="button"
                      key={t.kind}
                      disabled={huntEnded}
                      data-tour={captureLesson?.target==="hunt-practice"&&captureLesson.mode===t.kind&&!practiceMode?"hunt-practice":undefined}
                      aria-pressed={mode === t.kind}
                      onClick={() => {
                        setMode(t.kind);
                        setNotice("");
                      }}
                      className={
                        "v33-tool " +
                        (mode === t.kind ? "v33-tool-active " : "") +
                        " v33-tool-" +
                        t.tone
                      }
                    >
                      <span className="v33-tool-sample" aria-hidden="true">
                        <i />
                        <i />
                      </span>
                      <span className="v33-tool-label">
                        <b>{t.name}</b>
                        <small>{t.cost}</small>
                      </span>
                    </button>
                  ))}
              </div>
              <details className="v33-command-detail ark-tool-details"><summary>선택 도구 상세</summary>
                <strong>{activeMode.name}</strong>
                <p>{activeMode.effect}</p>
                {hunt.revealed.some(Boolean) && mode !== "search" && (
                  <p
                    className={
                      "v58-tool-affinity " +
                      (species.likes.includes(mode as HuntTool)
                        ? "likes"
                        : species.hates.includes(mode as HuntTool)
                          ? "hates"
                          : "neutral")
                    }
                  >
                    {species.likes.includes(mode as HuntTool)
                      ? "● 해독된 습성: 이 자극에 접근 가능"
                      : species.hates.includes(mode as HuntTool)
                        ? "▲ 해독된 습성: 이 자극을 회피"
                        : "● 해독된 습성: 반응 불확실"}
                  </p>
                )}
                <span>지도에서 대상 칸을 직접 선택</span>
              </details>{canWalkMedkit && (
                <button
                  className="v33-wait v33-medkit"
                  type="button"
                  onClick={()=>onMedkit()}
                >
                  <HeartPulse size={15} /> 응급 키트 · 정신력 +20
                </button>
              )}
              {danger && (
                <div className="v33-danger-warning">
                  <ShieldAlert size={18} />
                  <p>
                    <b>포식자 역추적 위험</b>행동 기회를 모두 소진하면{" "}
                    {species.risk}. 공격 전 경보를 확인하세요.
                  </p>
                </div>
              )}
              <div className="v58-side-hint">
                <b>진행</b> 수색 {huntSearchedCount(hunt)}칸 · 재수색 가능 ·
                도구 선택 후 중앙 칸 클릭
              </div>

              <div className="v33-history">
                <span>최근 관측 기록</span>
                {hunt.log.slice(0, 2).map((h, i) => (
                  <p key={`${h.turn}-${i}`}>
                    <b>T{h.turn}</b> {h.message}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <>
      {!hunt&&<section className="ark-biome-rule" aria-label="현장 탐지">{run.region!=='garden'&&<span>{rule.description}</span>}<div className="ark-acoustic-actions">{(['animal','exit','threat','fragment'] as const).filter(kind=>kind!=='fragment'||Object.keys(field.originFragments??{}).length>0).map((kind,i)=><button key={kind} data-tour={listeningLesson?.step===field.tutorialStep&&listeningLesson?.kind===kind?'field-listen-'+kind:undefined} disabled={!!walking||!!field.choice||!!field.combat||state.stamina<3||(kind==='animal'&&field.encountered)||(kind==='threat'&&!field.threat&&!isThreatListeningDrill(field))} onClick={()=>{setNotice('');const a=acousticBearing(field,kind);if(sound&&a){try{const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner();void ctx.resume();osc.type=a.kind==='threat'?'triangle':'sine';osc.frequency.value=a.kind==='exit'?660:a.kind==='fragment'?520:a.kind==='threat'?100:360;pan.pan.value=a.pan;gain.gain.setValueAtTime(.001,ctx.currentTime);gain.gain.linearRampToValueAtTime(.12*a.strength,ctx.currentTime+.05);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.65);osc.connect(gain);gain.connect(pan);pan.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.7);osc.onended=()=>{void ctx.close()};}catch{}}onListen(kind)}}><Radio size={14}/> {['생체 청음','귀환 유도음','위협 청음','기록 잔향'][i]}</button>)}</div>{field.acoustic&&<div className="ark-acoustic-result" role="status"><b>{field.acoustic.kind==='animal'?'생체':field.acoustic.kind==='exit'?'귀환':field.acoustic.kind==='fragment'?'기록':'위협'} · {field.acoustic.direction} · {field.acoustic.range}</b><span>{field.steps===field.acoustic.step?'최근 청음':'이동 전 기록 · 다시 청음 권장'}</span><div>{Array.from({length:8},(_,i)=><i key={i} style={{height:5+i*2,opacity:field.acoustic!.strength*8>=i+1?1:.16}}/>)}</div></div>}</section>}
      {!hunt&&<div className="ark-field-controls" role="group" aria-label="현장 이동 방식"><span>이동 방식</span>{([["quiet","은밀","느리게 · 소음 감소"],["normal","걷기","기본 속도"],["fast","달리기","빠르게 · 추적 위험 증가"]] as const).map(([id,label,detail])=><button key={id} title={detail} data-tour={run.firstTutorial&&field.tutorialStep==='choose-quiet'&&id==='quiet'?'field-pace-quiet':run.firstTutorial&&field.tutorialStep==='choose-walk'&&id==='normal'?'field-pace-walk':run.firstTutorial&&field.tutorialStep==='choose-run'&&id==='fast'?'field-pace-run':undefined} disabled={!!walking||!!field.combat||!!field.choice} aria-pressed={pace===id} onClick={()=>{setPace(id);if(run.firstTutorial&&field.tutorialStep==='choose-quiet'&&id==='quiet')onTutorialStep?.('move-quiet');if(run.firstTutorial&&field.tutorialStep==='choose-walk'&&id==='normal')onTutorialStep?.('move-walk');if(run.firstTutorial&&field.tutorialStep==='choose-run'&&id==='fast')onTutorialStep?.('move-run')}}><b>{label}</b>{liveExpedition&&<small>{detail}</small>}</button>)}<button data-tour={run.firstTutorial&&field.tutorialStep==='flashlight'?'field-light':undefined} disabled={!run.gear.includes("flashlight")||!!field.combat||!!field.choice} aria-pressed={lightOn} onClick={()=>{onToggleLight();setLightCue(old=>({on:!lightOn,serial:(old?.serial??0)+1}));}}>{lightOn?"손전등 끄기":"손전등 켜기"}</button><small>{lightOn?"손전등 작동 중 · 현장 ON/OFF 무제한":"출동 시 전력 5%p 1회 소모 · 현장 ON/OFF 무료"}</small></div>}
              {liveExpedition&&<div className="ark-field-cover">
                <button type="button" aria-keyshortcuts="H" aria-pressed={!!field.concealed}
                  disabled={movementBlocked||isMoving||!field.concealed&&(!fieldHasCover(field)||state.stamina<1)} onClick={onConceal}>
                  {field.concealed?'은신 해제':'장애물 뒤 숨기'} <small>H</small>
                </button>
                <small>{field.concealed?'이동하거나 조명을 켜면 은신이 풀립니다.':fieldHasCover(field)?'조명을 끄고 소음을 낮춥니다 · ST 1':'벽에 한 칸 가까이 가면 숨을 수 있습니다.'}</small>
              </div>}
              <div className="ark-field-consumables" aria-label="탐사 소비품">
                <button type="button" disabled={!!walking||movementBlocked||state.stamina>=100||!run.consumables?.stimulant||!!field.tutorialStep&&field.tutorialStep!=='complete'} onClick={()=>onConsumable('stimulant')} title="현장 ST 회복"><img src="/assets/items/medicine.svg" alt=""/><span>ST 회복제</span><b>{run.consumables?.stimulant??0}</b></button>
                <button type="button" disabled={!!walking||movementBlocked||(!field.pressure&&!field.noise)||!run.consumables?.masker||!!field.tutorialStep&&field.tutorialStep!=='complete'} onClick={()=>onConsumable('masker')} title="소음과 추적 위험 감소"><img src="/assets/items/filter.svg" alt=""/><span>추적 차폐제</span><b>{run.consumables?.masker??0}</b></button>
              </div>
              <div className="v44-side-label">
                <Package size={14} /> 출동 장비 / 즉시 확인
              </div>
              <div className="v44-equipped">
                {run.gear.map((g) => (
                  g==='filter'&&run.firstTutorial&&field.tutorialStep==='filter'?<button key={g} type="button" data-tour="field-filter" className="ark-filter-tutorial-chip" onClick={()=>onTutorialStep?.('filter-result')} title="바이오필터 작동 방식 확인">
                    {
                      (
                        {
                          flashlight: "손전등",
                          filter: "바이오필터 · 확인",
                          scanner: "생체 스캐너",
                          medkit: "응급 키트",
                          cage: "운송 케이지",
                        } as Record<string, string>
                      )[g]
                    }
                  </button>:<span key={g}>
                    {
                      (
                        {
                          flashlight: "손전등",
                          filter: "바이오필터",
                          scanner: "생체 스캐너",
                          medkit: "응급 키트",
                          cage: "운송 케이지",
                        } as Record<string, string>
                      )[g]
                    }
                  </span>
                ))}
              </div>
              {!run.firstTutorial&&activeFieldCrew(state).length>0&&<div className="ark-field-party" aria-label="동행 직원 상태">
                <strong>동행 상태</strong>
                {activeFieldCrew(state).map(member=><div key={member.id}>
                  <span>{CREW_PROFILES[member.id].post} · <b>{member.hp}/100</b> {member.hp<=35?'· 부상 위험':''}</span>
                  {member.hp<90&&run.gear.includes('medkit')&&!run.medkitUsed&&<button type="button" disabled={movementBlocked||isMoving} onClick={()=>onMedkit(member.id)}>응급 처치</button>}
                </div>)}
              </div>}
              {canWalkMedkit && (
                <button
                  className="v33-wait v33-medkit"
                  type="button"
                  onClick={()=>onMedkit()}
                >
                  <HeartPulse size={16} /> 응급 키트 사용 · 정신력 +20
                </button>
              )}
              <details className="ark-field-overview" onToggle={event=>setShowOverview(event.currentTarget.open)}>
                <summary>탐사 지도 · {field.visited.length}/{field.tiles.length}칸</summary>
                {showOverview&&<div className="ark-route-mini-grid" aria-label="현장 미니맵"
                  style={{gridTemplateColumns:`repeat(${width},minmax(0,1fr))`,aspectRatio:`${width}/${height}`}}>
                  {field.tiles.map((tile,cell)=>{
                    const here=cell===field.position;
                    const seen=fieldVisible(field,cell,visionRange,directionalLight);
                    const exit=seen&&tile==='exit';
                    const kind=here?'player':exit?'exit':seen&&tile==='wall'?'wall':field.visited.includes(cell)?'visited':seen?'seen':'unknown';
                    return <span key={cell} data-kind={kind}>{here?'●':exit?'↗':''}</span>;
                  })}
                </div>}
              </details>
              {!!run.choices?.length&&<details className="ark-field-journal">
                <summary>현장 기록 · {run.choices.length}건</summary>
                {run.choices.slice(-3).reverse().map((choice,index)=><p key={index}><b>{choice.title}</b> · {choice.result}</p>)}
              </details>}
              <details open={run.firstTutorial||undefined}
                className={
                  "v44-guide-static" + (field.choice ? " v62-guide-paused" : "")
                }
              >
                <summary>{field.choice ? "⚠ 이동 일시 정지" : "현장 조작과 귀환"}</summary>
                <p>
                  {field.choice
                    ? "중앙의 현장 선택지를 확인하고 대응을 고르세요. 선택 후 탐사가 계속됩니다." : "은밀 이동은 추적을 늦추고, 달리기는 빠르지만 추적 위험이 커집니다. 추적 위험 100%에도 작전은 계속되지만 적이 접근할 수 있습니다. 정식 출구로 돌아오면 확보품을 온전히 회수합니다. F 손전등 · Q 생체 · E 귀환 · R 위협 청음을 사용합니다."}
                </p>
              </details>
              <div
                className="v33-broadcast v55-signal-report"
                role="status"
                aria-live="polite"
              >
                <span className="v33-broadcast-label">
                  <Radio size={13} /> EVE / LIVE TRANSCRIPT
                </span>
                <p key={lastFeed} className="v55-signal-line">
                  {lastFeed}
                </p>
              </div>
              <section className="ark-sortie-objective" aria-label="탐사 목표">
                <header><span><Compass size={14}/> 탐사 목표</span><b>미확인 신호 {signalCount}</b></header>
                <h3>{fieldObjective}</h3>
                <p>{fieldBrief}</p>
                {captureRecords.length>0&&<ul aria-label="이번 탐사 포획 기록">{captureRecords.map((record,index)=>{
                  const label={secured:'격리 이송',treated:'현장 치료',released:'방생',failed:'추적 종료'}[record.result];
                  return <li key={`${record.id}-${index}`} data-result={record.result}><b>{specs.find(spec=>spec.id===record.id)?.name??record.id}</b><span>{label}</span></li>;
                })}</ul>}
              </section>
            </>
          )}
        </aside>
      </div>
    </section>,document.body
  );
}


/** Movement animation changes the camera and ranger, leaving identical tile art in place. */
const FieldTiles=memo(function FieldTiles({field,run,day,cellSize,animalSrc,visionRange,relayLevel,liveExpedition,blind,directionalLight,pick}:{
 field:FieldState;run:NonNullable<V10['run']>;day:number;cellSize:number;animalSrc:Props['animalSrc'];visionRange:number;
 relayLevel:number;liveExpedition:boolean;blind:boolean;directionalLight:boolean;pick:(index:number,spore:boolean,adjacent:boolean)=>void;
}){
 const width=fieldWidth(field);
 const isSporeLesson=run.firstTutorial&&field.tutorialStep==='spore-observe';
 const sporesOnLesson=(field.origin??field.position)+width+3;
 const visited=new Set(field.visited);
 const spores=new Set(sporeVisibleCells(field));
  const trailMarks=Object.values(field.wildlifeTrails??{}).flatMap(trail=>trail.map((step,index)=>({...step,order:step.order??index+1})));
  const wildlifeSteps=new Map<number,typeof trailMarks>();
  for(const step of trailMarks){
    const marks=wildlifeSteps.get(step.cell);
    if(marks)marks.push(step);
    else wildlifeSteps.set(step.cell,[step]);
  }
  const knownGround=new Set(field.discovered??field.visited);
 return <>{field.tiles.map((tile, i) => {
  const tracks=wildlifeSteps.get(i);
  const lastWildlifeStep=field.wildlifeTrails?.[i]?.at(-1);
  const arrival=lastWildlifeStep?.cell;
  const nearby=run.region!=='rail'&&Math.max(Math.abs(i%width-field.position%width),Math.abs(Math.floor(i/width)-Math.floor(field.position/width)))<=1;
  const targetSpore=isSporeLesson&&i===sporesOnLesson;
  const lit=nearby||(directionalLight?fieldFlashlightContains(field,i):fieldLineOfSight(field,i,visionRange));
  const visible=targetSpore||nearby||(visionRange===0?i===field.position:knownGround.has(i)||visited.has(i)||lit),
    here = field.position === i,
    relayExit = !blind && relayLevel >= 1 && tile === "exit" && !visible,
    walk =
      adjacentField(
        field.position,
        i,
        width,
        field.tiles.length,
      ) &&
      (tile !== "wall" || (blind&&!visible)) &&
      !field.choice && !field.combat;
  const site=visible&&liveExpedition&&width>8&&(tile==='cache'||tile==='signal'&&run.region!=='archive')
    ?fieldSiteLabel(fieldSiteEvent(tile,day,field.sortie??0,i).id):undefined;
  const siteProp=site?fieldSiteProps[site]:undefined;
  const supplyIcon=site?fieldSupplyIcons[site]:undefined;
  return (
    <button
      type="button"
      key={i}
      data-wall-sides={liveExpedition&&tile==='wall'&&visible?[
        i>=width&&field.tiles[i-width]==='wall'?'n':'',i%width<width-1&&field.tiles[i+1]==='wall'?'e':'',
        i+width<field.tiles.length&&field.tiles[i+width]==='wall'?'s':'',i%width>0&&field.tiles[i-1]==='wall'?'w':'',
      ].join(''):undefined}
      data-tour={targetSpore?'field-spore-observe':run.firstTutorial&&field.tutorialStep==='move-quiet'&&i===field.position+1?'field-move':run.firstTutorial&&field.tutorialStep==='move-walk'&&i===field.position+1?'field-move':run.firstTutorial&&field.tutorialStep==='move-run'&&i===field.position+1?'field-move':run.firstTutorial&&field.tutorialStep==='spore'&&i===(field.origin??field.position)+4?'field-spore':run.firstTutorial&&field.tutorialStep==='cache'&&i===(field.origin??field.position)+width+4?'field-cache':undefined}
      disabled={!targetSpore&&(isSporeLesson||here||(!walk&&!visible)||!!field.choice||!!field.combat)}
      className={
        "v33-route-cell " +
        (!visible ? "v33-route-fog" : !lit ? " ark-field-remembered" : " ark-field-lit") +
        (walk ? " v33-route-next" : "") +
        (walk ? " v62-route-walkable" : "") +
        (here ? " v33-route-current" : "") +
        " v33-land-" +
        (visible?tile:"unknown")
      }
      onPointerDown={event=>{if(walk&&event.isPrimary)event.preventDefault();}}
      onClick={() => pick(i,!!targetSpore,!!walk)}
      title={
        !visible
          ? "미확인 지점"
          : here
            ? "담당자 위치"
            : site??(tile === "animal"
              ? "생체 신호 포착"
              : tile === "track"
                ? "발자국"
                : tile === "cache"
                  ? "물자"
                  : tile === "hazard"
                    ? spores.has(i)?"포자":"미확인 지면"
                    : tile === "exit"
                      ? "귀환 지점"
                      : tile === "wall"
                        ? "붕괴된 통로"
                        : "수색 가능 구역")
      }
    >
      {visible&&tile!=='wall'&&tile!=='exit'&&<PixelFoliage variant={((i%width)*7+Math.floor(i/width)*11+(field.sortie??0))%5}/>}
      {!visible ? (
        <>{visited.has(i)&&tile==='cache'&&<span className="v33-route-object v33-cache v33-cache-memory" aria-label="이전에 확인한 보급 상자"><img src="/assets/field/objects/supply-crate-field.webp" alt="" draggable={false}/></span>}<span className="v33-route-veiled" /></>
      ) : tile === "wall" ? (
        <span className="v33-route-block" />
      ) : tile === "animal" ? (
        <span key={lastWildlifeStep?.tick} className="v33-route-object v33-signal v91-route-animal" data-arrived={arrival!==undefined}
          style={arrival===undefined?undefined:{'--wildlife-x':`${(arrival%width-i%width)*cellSize}px`,'--wildlife-y':`${(Math.floor(arrival/width)-Math.floor(i/width))*cellSize}px`} as CSSProperties}>
          <FieldPixelSprite src={animalSrc(field.wildlifeSpecies?.[i]??'rabbit')} label="포획 전 정체불명 생체 실루엣"/><small>생체</small>
        </span>
      ) : tile === "cache" ? (
        <span className="v33-route-object v33-cache ark-field-ground-object" data-supply-icon={!!supplyIcon}>
          <img src={supplyIcon?`/assets/items/${supplyIcon}.svg`:'/assets/field/objects/supply-crate-field.webp'} alt={site??'보급 상자'} draggable={false}/><small>{site??'보급'}</small>
        </span>
      ) : tile === "track" ? (
        <PawPixel />
      ) : tile === "hazard" && (targetSpore||spores.has(i)) ? (
        <span className="v33-route-object v33-hazard">
          <span className="ark-spore-sprite"><img src="/assets/field/objects/spore-colony.webp" alt="" draggable={false}/><i/><i/><i/></span><small>포자</small>
        </span>
      ) : tile === "exit" ? (
        <span className="v33-route-object">
          <img src="/assets/field/objects/extraction-gate.svg" alt="귀환 지점" draggable={false}/><small>귀환</small>
        </span>
      ) : tile === "signal" ? (
        <span className="v33-route-object ark-field-landmark ark-field-ground-object" data-landmark={site}>
          {siteProp?<span className="ark-landmark-prop" data-prop={siteProp} aria-hidden="true"><i/><i/></span>:<img src="/assets/field/objects/record-fragment.svg" alt="기록 신호" draggable={false}/>}<small>{site??'기록'}</small>
        </span>
      ) : i === (field.origin ?? 14) ? (
        <span className="v33-route-object">
          ↩<small>입구 30%</small>
        </span>
      ) : null}
      {visible&&field.originFragments?.[i]!==undefined&&<span className="ark-origin-fragment" aria-label="훼손된 기록 조각">◈<small>조각</small></span>}{visible&&spores.has(i)&&(tile!=='hazard'||here)&&<span className="ark-spore-overlay" aria-label="포자"><ArtSlot src="/assets/field/objects/spore-colony.webp" fit="contain"/><small>포자</small></span>}
      {(visible||knownGround.has(i))&&tracks?.map((track,index)=>{
        const direction=directionForMove(i,track.next,width);
        return <span key={`${track.tick??track.order}-${track.next}-${index}`} className="ark-wildlife-footstep" data-step={track.order} data-cell={i} role="img" style={{'--track-offset':`${index*11}px`} as CSSProperties} aria-label={`발자국 ${track.order} · ${({up:'위',down:'아래',left:'왼쪽',right:'오른쪽'})[direction]} 방향`}>
          <PawPixel/><b>{track.order}</b><span>{({up:'↑',down:'↓',left:'←',right:'→'})[direction]}</span>
        </span>;
      })}
      {relayExit && <span className="v74-relay-exit" aria-label="CCTV로 확인한 귀환 출구">EXIT</span>}
      {walk && visible && (
        <span
          className="v62-move-indicator"
          aria-hidden="true"
        >
          이동 <span>↗</span>
        </span>
      )}
    </button>
  );
})}</>;
});
