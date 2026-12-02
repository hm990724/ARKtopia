import type {V10} from './game-v10';
import type {AnimalId} from './sim';
import {cap,log,copy} from './sim';

export type CrewId='rabbit'|'fox'|'wolf'|'deer';
export const CREW_IDS:CrewId[]=['rabbit','fox','wolf','deer'];
export const RABBIT_CRITICAL_TREATMENT_LINE='담당자님~ 어디가 아프신가요? 왜 우시죠? 괜찮아요, 제가 치료해드릴게요. 걱정 마세요. 이리 오세요~ 어머, 왜 도망가세요? 금방 편하게 해드릴게요.';
export const RABBIT_CRITICAL_MEMORY_LINE='담당자님~ 잠시만요. 아직 진료가 끝나지 않았어요. 무서워하지 마세요, 제가 꼭 낫게 해드릴게요. 자, 손을 잡아드릴게요… 왜 자꾸 피하세요?';
export const DEER_CRITICAL_TREATMENT_LINE='아아... 아... 담당자님, 미안해요... 이러고 싶지 않은데 손이 멈추질 않아요... 미안... 미안해요...';
export const DEER_CRITICAL_MEMORY_LINE='아아... 아... 미안해요... 제가 기록을 망쳤어요... 이러고 싶지 않은데... 미안... 미안해요...';
export const FOX_CRITICAL_TREATMENT_LINE='그만하세요… 그건 제 물품이에요. 전부 제 거예요. 관리자님도 제 걸 가져가시려는 거죠? 가까이 오지 마세요… 안 돼요, 제 재고에 손대지 마세요!';
export const FOX_CRITICAL_MEMORY_LINE='제가 지켜야 하는 건 장부였는데… 왜 전부 빼앗기는 것 같죠? 다 제 물품이에요. 제 몫을 가져가시면 안 돼요. 관리자님도 제가 빼앗기지 않게 도와주셔야 해요… 가까이 오지 마세요!';
export const WOLF_CRITICAL_TREATMENT_LINE='관리자님… 저는 변하고 싶지 않습니다. 늘 먼저 나서면 다 지킬 수 있을 줄 알았습니다. 무서워요. 제 안에서 들리는 소리가… 제 목소리 같지 않습니다.';
export const WOLF_CRITICAL_MEMORY_LINE='관리자님, 저 아직 여기 있습니다. 명령을 기다리고 있습니다… 그런데 제가 누구를 지키려는 건지 모르겠습니다. 무섭습니다. 저를 혼자 두지 말아 주십시오.';
export const CREW_PROFILES:Record<CrewId,{title:string;post:string;benefit:string;first:string;secret:string;appearance:string;personality:string}>={
 rabbit:{title:'의무관',post:'의무관',benefit:'담당자 정신력 +18 · 오늘의 휴식/응급처치 효과 강화',first:'의료실 위치를 안내해 주시겠어요? 기록이 손상됐다고 들었습니다. 우선 환자 상태부터 확인하겠습니다. 담당자님께서 하실 말씀도 차분히 듣겠습니다. 필요하시면 제가 곁에 있겠습니다.',secret:'흰 장갑을 벗으면 손끝에 작은 물그릇의 감촉이 남아 있어요. 누군가를 돌보던 기억이라면… 이상하게 안심이 됩니다.',appearance:'성숙한 인상의 은빛 라벤더색 긴 머리와 옆으로 땋은 머리, 보랏빛 눈, 흰 의료 코트와 진료 장비',personality:'조용하고 어른스러운 성인 의무관. 이야기를 차분히 들어 주고, 다정한 존댓말로 환자와 담당자님을 살핍니다. 생명이 위태로우면 단호하게 나서며 누구도 쉽게 포기하지 않습니다.'},
 fox:{title:'보급관',post:'보급관',benefit:'부품 +1 · 식량 +1 · CR +30',first:'담당자님, 먼저 물품 목록과 영수증부터 대조하겠습니다. 지급 기록이 없으면 아직 지급된 물건이 아닙니다. 서명 누락부터 정리하겠습니다.',secret:'어제도 재고가 정확했는데, 오늘은 보급실 선반 위에 제 발자국이 찍혀 있습니다. 출입 기록에는 제 이름이 없는데요.',appearance:'오렌지빛 짙은 갈색 장발, 얇은 사각 안경, 단정한 검정 보급 담당 제복',personality:'차분하고 차가운 말투의 영리한 보급관. 숫자와 물품을 정확히 분류하고 필요한 곳에 빠짐없이 배치하는 현실적인 장녀 타입입니다. 모두에게 존댓말을 쓰며 감정을 쉽게 드러내지 않지만, 억울한 일을 당하면 참아 온 감정이 눈물로 새어 나옵니다. 잠식이 깊어지면 물자를 빼앗길지 모른다는 공포가 소유욕과 피해망상으로 바뀝니다.'},
 wolf:{title:'보안관',post:'보안관',benefit:'외부 위협 -13 · 오늘 밤 경계 후 추가 -7',first:'안녕하십니까, 관리자님! 경계 근무는 제게 맡겨 주십시오! 교대조가 없으면 제가 두 번 돌면 됩니다. 아, 보고 순서를 또 거꾸로 했네요. 그래도 전투는 자신 있습니다!',secret:'관리자님, 그 철문 밖에 누군가가 있었던 것 같습니다. 지키려고 달려들었던 기억이 제 것인지 늑대의 것인지는 모르겠습니다.',appearance:'짙은 자주빛 긴 머리를 높게 묶은 포니테일, 분홍빛 눈과 볼의 작은 밴드, 검은 경비 전투복과 장비 벨트',personality:'강인하고 정의감 넘치는 열혈 여성 보안관. 전투와 방어에는 탁월하지만 일상에서는 허당기가 있어 보고 순서를 헷갈리거나 힘 조절을 서툴러합니다. 상부 지시에는 이유를 묻지 않고 복종하며, 관리자님께만 공손한 존댓말을 쓰고 동료에게는 편하게 반말합니다. 잠식이 진행되면 강한 척하던 속마음과 변하고 싶지 않다는 두려움이 드러납니다.'},
 deer:{title:'서기관',post:'서기관',benefit:'시설 감염 -14 · 현장 탐사 오염 저감',first:'담당자님, 지금 뭐 하고 계시나요? 필요한 기록이 있으면 제가 가져다드릴게요! 아, 저는 자료실에서 책을 빌려 왔는데요. 색인 방식이 정말 신기해서... 죄송해요, 제가 또 신나서 말이 길어졌죠?',secret:'책 여백에 제 이름 대신 낯선 번호가 적혀 있었어요. 무서운데도... 어떤 이야기인지 끝까지 읽고 싶어요. 담당자님, 같이 확인해 주실래요?',appearance:'고등학생 또래의 귀여운 소녀, 연갈색 긴 웨이브 머리와 작은 핀, 단정한 사무복과 기록용 단말',personality:'고등학생 또래의 다정한 서기관. 평소에는 조곤조곤 또렷하게 말하고 할 말은 성실히 전한다. 누구에게나 상냥하며 여성 동료를 언니라고 부르고 담당자님을 살뜰히 챙기는 부드러운 동생 같은 성격이다. 책과 기록 이야기가 나오면 병아리처럼 재잘재잘 신나게 설명하다가, 말이 길어졌다는 걸 깨닫고 금세 수줍어한다.'}
};
export type CrewMember={id:CrewId;arrivedDay:number;hp:number;mind:number;bond:number;lastSpokenDay:number;lastCareDay?:number;lastCounselDay?:number;stability?:number;sourceSpecimenId?:string;memoryEcho?:number;memoryStage?:number};
export type CrewIncident={day:number;id:CrewId;damage:number;before:number;after:number;text:string};
export type CrewConflictKind='treatment'|'disposal';
export type CrewConflictChoice='treat'|'withhold'|'protect'|'dispose';
export type CrewConflict={serial:number;day:number;kind:CrewConflictKind;choice:CrewConflictChoice;first:boolean;dissent:CrewId;mindBefore:number;mindAfter:number};
export type CrewNightVote={day:number;members:CrewId[]};
export type CrewNightResult={day:number;selected:CrewId;losses:{id:CrewId;before:number;after:number}[];effect:string};
export type CrewTermination={id:CrewId;day:number;cause?:'collapse'|'last-stand'};
export type CrewArrivalOrder={id:CrewId;transferDay:number;sourceSpecimenId?:string};
export type CrewState={arrivalQueue:CrewArrivalOrder[];lastArrivalDay:number;retired:CrewId[];pendingTermination:CrewId|null;lastTermination:CrewTermination|null;members:CrewMember[];supportDay:number;supportWorked:CrewId[];sortieWorked:CrewId[];counselDay:number;healingDay:number;guardDay:number;decontamDay:number;lastIncident:CrewIncident|null;incidentsSeen:string[];staffStoriesSeen:string[];conflictsSeen:string[];lastConflict:CrewConflict|null;conflictSerial:number;pendingNightVote:CrewNightVote|null;lastNightResult:CrewNightResult|null};
export const emptyCrew=():CrewState=>({arrivalQueue:[],lastArrivalDay:0,retired:[],pendingTermination:null,lastTermination:null,members:[],supportDay:0,supportWorked:[],sortieWorked:[],counselDay:0,healingDay:0,guardDay:0,decontamDay:0,lastIncident:null,incidentsSeen:[],staffStoriesSeen:[],conflictsSeen:[],lastConflict:null,conflictSerial:0,pendingNightVote:null,lastNightResult:null});
export function ensureCrew(s:V10):CrewState{
 const existing=s.crew;
 const crew:{[K in keyof CrewState]:CrewState[K]}={...emptyCrew(),...existing,arrivalQueue:existing?.arrivalQueue??[],lastArrivalDay:existing?.lastArrivalDay??0,counselDay:existing?.counselDay??0,supportWorked:existing?.supportWorked??[],sortieWorked:existing?.sortieWorked??[],members:(existing?.members??[]).map(m=>({...m,hp:cap(m.hp??85),mind:cap(m.mind??88),bond:cap(m.bond??45),arrivedDay:m.arrivedDay??s.day,lastSpokenDay:m.lastSpokenDay??0,lastCareDay:m.lastCareDay??0,stability:Math.max(0,Math.min(100,m.stability??88)),memoryEcho:m.memoryEcho??0})),retired:existing?.retired??[],pendingTermination:existing?.pendingTermination??null,lastTermination:existing?.lastTermination??null,incidentsSeen:existing?.incidentsSeen??[],staffStoriesSeen:existing?.staffStoriesSeen??[],conflictsSeen:existing?.conflictsSeen??[],lastConflict:existing?.lastConflict??null,conflictSerial:existing?.conflictSerial??0,pendingNightVote:existing?.pendingNightVote??null,lastNightResult:existing?.lastNightResult??null};
 if(existing){Object.assign(existing,crew);return existing;}
 s.crew=crew;
 return crew;
}
export function isCrewId(id:AnimalId):id is CrewId{return CREW_IDS.includes(id as CrewId)}
/** Staff appearances are bound to the four distinct original animal species. */
export function queueCrewArrival(s:V10,id:AnimalId):boolean{
 if(!isCrewId(id))return false;
 const crew=ensureCrew(s);
 if(crew.members.some(m=>m.id===id)||crew.retired.includes(id)||crew.arrivalQueue.some(a=>a.id===id))return false;
 const preserved=s.animals.find(a=>a.id===id);
 crew.arrivalQueue.push({id,transferDay:s.day,sourceSpecimenId:preserved?.specimenId});
 log(s,'본부 반송 캡슐 접수',`${CREW_PROFILES[id].post} 근무 인력 파견 대기. DAY ${s.day+1}부터 인력 한 명씩 순차 파견됩니다.`,'mystery');
 return true;
}
/** Recruit a staff member ONLY when its original animal is transferred to HQ. */
export function recruitCrew(s:V10,id:AnimalId,sourceSpecimenId?:string):boolean{
 if(!isCrewId(id))return false;
 const crew=ensureCrew(s);
 if(crew.members.some(m=>m.id===id)||crew.retired.includes(id)||crew.members.length>=4)return false;
 crew.members.push({id,arrivedDay:s.day,hp:85,mind:88,bond:45,lastSpokenDay:0,lastCareDay:0,stability:90,sourceSpecimenId,memoryEcho:0});
 log(s,'본부 인력 등록',`${CREW_PROFILES[id].post}이(가) 도착했습니다. 기존 근무 이력은 본부 보안 정책에 따라 비공개입니다.`,'mystery');
 return true;
}
export function crewDialog(s:V10,id:CrewId):{speaker:CrewId|'EVE'|'관리자';text:string;expression?:'neutral'|'anxious'|'critical'|'resolve'}[]{
 const member=ensureCrew(s).members.find(m=>m.id===id);if(!member)return [];
 const profile=CREW_PROFILES[id];const days=Math.max(0,s.day-member.arrivedDay);
 const personal:Record<CrewId,[string,string,string]>={
  rabbit:['담당자님, 요즘 혼자 감당하시는 일이 많으시죠. 괜찮으시면 말씀을 들어드리고 싶어요. 이번에는 제가 곁을 지키겠습니다.','복도에서 작은 환자가 울고 있었어요. 분명 토끼였는데… 저는 그 아이를 꼭 지켜야 한다고 생각했어요. 생명은 어떤 모습이든 소중하니까요.','담당자님, 잠깐 쉬어 가세요. 제가 상태를 살펴드릴게요. 괜찮아요, 여기 있겠습니다.'],
  fox:['담당자님, 재고 장부에 제가 입력하지 않은 숫자가 있습니다. 모든 수량이 정확히 네 개씩 늘어났습니다. 오류 원인을 확인하겠습니다.','문 너머에서 발소리가 들립니다. 출입 기록은 비어 있는데요. …제가 확인하겠습니다. 담당자님은 제 뒤에 계세요.','제가 숨긴 물품은 없습니다. 그런데 제 이름이 재고 칸에 적혀 있습니다. 저는… 물품이 아니잖아요.'],
  wolf:['관리자님, 경보가 울리면 몸이 먼저 움직입니다. 훈련 덕분이라고 생각합니다! 지원 요청을 기다리지 않고 뛰어든 건… 다음에는 꼭 고치겠습니다. 아마도요.','관리자님, 어젯밤 CCTV에 제 뒷모습이 찍혔습니다. 그런데 저는 관제실에 있었습니다. 저는… 제가 본 걸 지키고 싶습니다.','관리자님, 문은 열지 마십시오. 저 안에 있는 건 제가 아닙니다. 아니, 제가 들어가려는 것 같습니다… 무섭습니다. 그래도 명령하시면 따르겠습니다.'],
  deer:['담당자님, 오늘 자료실에서 책을 한 권 빌려 왔어요. 색인도 꼼꼼히 정리했어요! 아, 죄송해요. 제가 좋아하는 분야라 조금 신났나 봐요.','언니, 이 책 읽어 보셨어요? 기록을 찾는 방법이 정말 재미있어요! 아... 제가 너무 재잘거렸죠? 나중에 같이 읽어도 돼요?','담당자님, 기록 속 이름이 자꾸 흐려져요... 제가 제대로 적으면 괜찮아질까요? 죄송해요. 조금만 더 확인해 볼게요.']
 };
 if(member.mind<35)return [
  {speaker:id,text:id==='rabbit'?RABBIT_CRITICAL_TREATMENT_LINE:id==='deer'?DEER_CRITICAL_TREATMENT_LINE:id==='fox'?FOX_CRITICAL_TREATMENT_LINE:WOLF_CRITICAL_TREATMENT_LINE,expression:'critical'},
  {speaker:'EVE',text:id==='rabbit'?`의무관 생체 신호 위험. 정신력 ${member.mind}. 환자와 비환자의 구분이 흐려지고 있습니다. 강제 치료 시도를 경계하십시오.`:id==='fox'?`보급관 생체 신호 위험. 정신력 ${member.mind}. 물품을 빼앗긴다는 망상과 과잉 방어 행동이 관측됩니다.`:id==='wolf'?`보안관 생체 신호 위험. 정신력 ${member.mind}. 명령 복종 반응은 유지되지만 자기 정체성 공포가 커지고 있습니다.`:`${profile.post} 생체 신호 위험. 정신력 ${member.mind}. 야간의 인격 충돌과 우발 행동을 주의하십시오.`,expression:'anxious'},
  {speaker:id,text:id==='rabbit'?RABBIT_CRITICAL_MEMORY_LINE:id==='deer'?DEER_CRITICAL_MEMORY_LINE:id==='fox'?FOX_CRITICAL_MEMORY_LINE:WOLF_CRITICAL_MEMORY_LINE,expression:'critical'}];
 if((s.originZero?.photos??0)>=10&&s.flags.humanTruth)return [
  {speaker:id,text:profile.secret,expression:'anxious'},
  {speaker:'관리자',text:'그 기억은 어디서 온 거야?',expression:'anxious'},
  {speaker:id,text:personal[id][1],expression:'critical'},
  {speaker:'EVE',text:'복원된 인격의 기억 출처는 생체 기밀입니다. 추가 열람에는 윤리적 선택이 수반됩니다.',expression:'neutral'}];
 if(days>=5||member.mind<62)return [
  {speaker:id,text:id==='rabbit'&&member.mind<62?'담당자님, 제가 같은 걸 몇 번이나 확인하고 있네요. 죄송해요. 걱정돼서 그래요. 혹시 몸이 불편하시면 바로 말씀해 주세요. 제가 놓치지 않을게요.':id==='fox'&&member.mind<62?'담당자님, 수량은 맞게 정리했는데 자꾸 누가 가져갈까 확인하게 됩니다. 죄송합니다. 제가 다시 정확히 세어 보겠습니다.':id==='wolf'&&member.mind<62?'관리자님, 오늘은 경보가 울리지 않았는데도 제가 먼저 출입구로 뛰어갔습니다. 훈련 때문이라고 생각합니다. …아마도요. 그래도 관리자님 지시는 확실히 따르겠습니다.':id==='deer'&&member.mind<62?'담당자님, 요즘 책장을 몇 번씩 다시 확인하게 돼요. 혹시 놓친 기록이 있을까 봐요. 조금 불안하지만, 천천히 보면 괜찮을 거예요.':personal[id][0],expression:'anxious'},
  {speaker:'EVE',text:'신경 동기화 이상 징후를 기록합니다. 업무 지원 횟수가 증가할수록 피로가 누적됩니다.',expression:'anxious'},
  {speaker:id,text:id==='rabbit'?'괜찮습니다. 오늘은 제가 담당자님 곁을 지킬게요. 무리하고 계시면 꼭 말씀해 주세요.':id==='fox'?'재고와 배치표는 다시 대조했습니다. …괜찮습니다. 아직 제 판단은 흐려지지 않았습니다.':id==='wolf'?'이상 없습니다, 관리자님! …아, 경례는 반대 손이었습니다. 죄송합니다. 경계는 계속하겠습니다!':id==='deer'?'아, 제가 책 얘기만 나오면 너무 길게 말하네요. 죄송해요. 다음엔 더 또렷하게 정리해서 말씀드릴게요.':'',expression:'resolve'}];
 return [{speaker:id,text:profile.first,expression:'neutral'},
  {speaker:'EVE',text:`${profile.post}의 근무 자격을 확인했습니다. 전 인력의 지원 명령은 하루에 단 한 번만 사용할 수 있습니다.`,expression:'neutral'}];
}
export function crewSupport(s:V10,id:CrewId):V10{
 const member=s.crew?.members.find(m=>m.id===id);
 if(!member||s.phase!=='day'||s.run||s.crew?.supportDay===s.day||s.crew?.sortieWorked?.includes(id)||member.hp<=0||member.mind<=0||s.crew?.pendingTermination)return s;
 const n=copy(s) as V10;const crew=ensureCrew(n);const m=crew.members.find(x=>x.id===id)!;
 crew.supportDay=n.day;crew.supportWorked=[...new Set([...crew.supportWorked,id])];const full=m.bond>=100;m.mind=cap(m.mind-(full?0:m.bond>=70?2:5));queueCrewTerminations(n);
 if(id==='rabbit'){n.mind=cap(n.mind+(full?30:18));crew.healingDay=n.day;}
 if(id==='fox'){n.parts+=full?2:1;n.food+=full?2:1;n.credits+=full?60:30;}
 if(id==='wolf'){n.threat=cap(n.threat-(full?22:13));crew.guardDay=n.day;}
 if(id==='deer'){n.infection=cap(n.infection-(full?24:14));if(full)n.knowledge+=3;crew.decontamDay=n.day;}
 const gains=[n.mind!==s.mind?'관리자 정신 '+(n.mind-s.mind):'',n.parts!==s.parts?'부품 +'+(n.parts-s.parts):'',n.food!==s.food?'식량 +'+(n.food-s.food):'',n.credits!==s.credits?'CR +'+(n.credits-s.credits):'',n.threat!==s.threat?'위협 '+(n.threat-s.threat):'',n.infection!==s.infection?'감염 '+(n.infection-s.infection):'',n.knowledge!==s.knowledge?'지식 +'+(n.knowledge-s.knowledge):'', '직원 정신 '+(m.mind-member.mind)].filter(Boolean).join(' · ');
 n.lastOutcome=`${CREW_PROFILES[id].post} 지원 완료 · ${gains}`;log(n,'직원 지원',n.lastOutcome,'good');
 return n;
}
export function medicGuidePending(s:V10):boolean{
 return s.headquarters.transferred.includes('rabbit')&&!s.onboardingSeen?.includes('medic-controls')&&!!s.crew?.members.some(member=>member.id==='rabbit'&&member.mind>0);
}
export function medicPracticeStage(s:V10):'talk'|'medical'|'counsel'|'complete'{
 const member=s.crew?.members.find(m=>m.id==='rabbit');
 if(!member?.lastSpokenDay)return 'talk';
 if(!member.lastCareDay)return 'medical';
 return member.lastCounselDay?'complete':'counsel';
}
export function prepareMedicPractice(s:V10):V10{
 if(!medicGuidePending(s)||s.onboardingSeen?.includes('medic-practice-kit'))return s;
 const n=structuredClone(s);n.ap=Math.max(3,n.ap);n.food=Math.max(2,n.food);n.medicine=Math.max(1,n.medicine);
 n.onboardingSeen=[...(n.onboardingSeen??[]),'medic-practice-kit'];return n;
}
export function completeMedicPractice(s:V10):V10{
 if(!medicGuidePending(s)||medicPracticeStage(s)!=='complete')return s;
 const n=structuredClone(s);
 Object.assign(n,{tutorialStep:9,power:100,eve:100,mind:100,stamina:100,infection:0,threat:0,eventRisk:0,facility:100,shield:100,flashlight:100,ap:n.start==='station'?5:4});
 n.onboardingSeen=[...(n.onboardingSeen??[]),'medic-controls','tutorial-resources-reset'];
 for(const member of n.crew!.members){member.hp=100;member.mind=100;member.stability=100;member.lastSpokenDay=0;member.lastCareDay=0;member.lastCounselDay=0;}
 n.lastOutcome='기초 실습 완료 · 전력·EVE 코어·정신력·현장 ST·시설 상태 100, 감염·추적 위험 0. 이제 직접 시설을 운영하세요.';
 return n;
}
/** Progressive deterioration. Early days are stable; prolonged duty and low vitals cause trouble. */
export function crewNight(s:V10):void{
 const crew=ensureCrew(s);
 crew.lastIncident=null;
 for(const m of crew.members){
  const days=s.day-m.arrivedDay;
  // Slower deterioration: duties and moral dilemmas are the main threats, not ordinary passing days.
  // Days 1-5 are safe. After that, stress is charged only once every few days.
  const drain=days<=2?0:days<=12?1:2;
  const infectionDrain=days<=2?0:s.infection>=90?2:s.infection>=70?1:0;
  m.mind=cap(m.mind-Math.max(0,drain-(m.bond>=100?1:0))-infectionDrain);
  // Fictional neuro-somatic instability: impaired power and psychological shock matter.
  const electricalStress=s.power<15?6:s.power<30?3:0;
  const emotionalStress=m.mind<25?5:m.mind<50?2:0;
  const stabilityLoss=electricalStress+emotionalStress+(s.facility<25?2:0);
  const quietRecovery=stabilityLoss===0&&s.power>=55&&m.mind>=62?1:0;
  m.stability=cap((m.stability??88)-stabilityLoss+quietRecovery);
  m.memoryEcho=cap((m.memoryEcho??0)+(m.stability<45?4:0)+(m.mind<25?3:0));
  if(m.stability<28&&m.mind>0){m.mind=cap(m.mind-3);if((s.day+m.arrivedDay)%3===0)log(s,'직원 신체 안정도 경고',`${CREW_PROFILES[m.id].post}: 신경-신체 동기화가 불안정합니다. 전력과 정신적 충격을 점검하십시오.`,'bad');}
  if(m.mind===0)continue; // An exhausted personality has already collapsed; no assault event.
  // Staff HP is no longer automatically drained by ordinary work or passage of time.
  if(m.mind<=28){
   const severe=m.mind<=17;
   if(!crew.lastIncident&&((s.day+CREW_IDS.indexOf(m.id)*2)%4===0||severe)){
    const before=s.mind;const damage=Math.min(before,severe?12:7);
    s.mind=cap(s.mind-damage);
    const text=`${CREW_PROFILES[m.id].post}이(가) 신경 혼란 중 담당자를 공격했습니다. 정신력 ${before} → ${s.mind} (-${damage}).`;
    crew.lastIncident={day:s.day,id:m.id,damage,before,after:s.mind,text};
    crew.incidentsSeen.push(`${s.day}/${m.id}`);
    log(s,'직원 안전 사고 · 야간 침입',text,'bad');
   }
  }
 }
 queueCrewTerminations(s);
 // Every 10th completed night offers ONE intervention among the people actually recruited.
 // E.g. DAY 10 -> DAY 11; absent staff can never speak or be penalized.
 if(s.day>0 && s.day%10===0 && crew.members.some(m=>m.mind>0) && !crew.pendingNightVote){
  crew.pendingNightVote={day:s.day,members:crew.members.filter(m=>m.mind>0).map(m=>m.id)};
  log(s,'야간 인력 회의',`DAY ${s.day}: 확보된 인력 ${crew.members.length}명의 우선 업무를 하나 결정해야 합니다.`,'mystery');
 }
}
/** Only BOTH recruited employees may argue. The first valid action plays dialogue once; every valid action causes -3 to the dissenter. */
export function applyCrewOpinion(s:V10,kind:CrewConflictKind,choice:CrewConflictChoice):CrewConflict|null{
 const crew=ensureCrew(s);
 const pair:readonly CrewId[]=kind==='treatment'?['rabbit','fox']:['wolf','deer'];
 if(!pair.every(id=>crew.members.some(m=>m.id===id&&m.mind>0)))return null;
 if(kind==='treatment' && choice!=='treat' && choice!=='withhold')return null;
 if(kind==='disposal' && choice!=='protect' && choice!=='dispose')return null;
 const dissent:CrewId=kind==='treatment'?(choice==='treat'?'fox':'rabbit'):(choice==='dispose'?'deer':'wolf');
 const member=crew.members.find(m=>m.id===dissent)!;
 const before=member.mind;
 member.mind=cap(member.mind-3);
 queueCrewTerminations(s);
 const first=!crew.conflictsSeen.includes(kind);
 if(first)crew.conflictsSeen.push(kind);
 crew.conflictSerial++;
 const record:CrewConflict={serial:crew.conflictSerial,day:s.day,kind,choice,first,dissent,mindBefore:before,mindAfter:member.mind};
 crew.lastConflict=record;
 log(s,`내부 의견 충돌 · ${kind==='treatment'?'치료와 배급':'개체 처분'}`,`${CREW_PROFILES[dissent].post}의 정신 ${before} → ${member.mind} (-${before-member.mind}).`, 'bad');
 return record;
}
export function crewConflictDialogue(c:CrewConflict):{speaker:CrewId|'EVE'|'관리자';text:string}[]{
 const first=c.kind==='disposal'?[{speaker:'deer' as const,text:'저기, 잠깐만요... 언니, 아직 방법이 있을지도 몰라요. 저 개체도 아직 살아 있어요. 한 번만 더 살펴보면 안 될까요?'},{speaker:'wolf' as const,text:'위험한 개체를 그대로 두면 다칠 사람이 더 늘어. 본부 지시라면 따를게. 그래도 마지막까지 지킬 방법은 찾아보자.'}]:[{speaker:'fox' as const,text:'잠깐만요. 약품과 식량은 무한하지 않습니다. 한 개체에 사용하면 다른 개체의 몫이 줄어듭니다. 대체 자원과 회복 가능성을 먼저 계산하겠습니다.'},{speaker:'rabbit' as const,text:'안 됩니다. 생명을 원가표로 계산하시면 안 돼요. 아직 치료할 수 있다면 저는 반드시 살리겠습니다. 어떤 생명도 쉽게 포기할 수 없어요.'}];
 return [...first,{speaker:'관리자',text:c.choice==='treat'?'치료를 진행한다.':c.choice==='withhold'?'지금은 물자를 아낀다.':c.choice==='dispose'?'위협을 제거한다.':'죽이지 않는다. 다른 방법을 찾는다.'},{speaker:c.dissent,text:c.dissent==='deer'?'담당자님, 이 선택도 기록에 남겨 주세요. 다음에는 더 좋은 방법을 같이 찾고 싶어요.':c.dissent==='wolf'?'관리자님, 지시 확인했습니다. 명령대로 따르겠습니다. 다음 공격은 제가 막겠습니다.':c.dissent==='fox'?'정확한 소모량을 기록하겠어요. 다음에도 같은 결정을 한다면...':'...다른 방법은 정말 없었나요?'},{speaker:'EVE',text:`내부 신경 충돌로 ${CREW_PROFILES[c.dissent].post}의 정신력 ${c.mindBefore} → ${c.mindAfter}. 두 직원 모두 배치되어 있을 때만 이 충돌이 발생합니다. 동일한 결정을 반복하면 반대 직원의 정신력이 매번 3씩 감소하며, 대화 기록은 반복하지 않습니다.`}];
}
export function resolveCrewNightVote(s:V10,selected:CrewId):V10{
 const pending=s.crew?.pendingNightVote;
 if(!pending||!pending.members.includes(selected)||!s.crew?.members.some(m=>m.id===selected&&m.mind>0)||s.crew?.pendingTermination)return s;
 const n=copy(s) as V10;const crew=ensureCrew(n);
 const losses:CrewNightResult['losses']=[];
 for(const id of pending.members){if(id===selected)continue;const member=crew.members.find(m=>m.id===id);if(!member||member.mind<=0)continue;const before=member.mind;member.mind=cap(member.mind-10);losses.push({id,before,after:member.mind});}
 let effect='';
 if(selected==='rabbit'){
  const previous=n.mind;n.mind=cap(n.mind+8);for(const animal of n.animals.filter(a=>a.alive))animal.hp=cap(animal.hp+10);
  effect=`담당자 정신력 ${previous} → ${n.mind}; 격리 개체 생명 +10`;
 }else if(selected==='fox'){n.parts++;n.food+=2;effect='부품 +1 · 식량 +2';}
 else if(selected==='wolf'){const old=n.threat;n.threat=cap(n.threat-10);n.facility=cap(n.facility+4);effect=`외부 위협 ${old} → ${n.threat} · 시설 안정성 +4`;}
 else {n.knowledge+=6;n.infection=cap(n.infection-4);effect='지식 +6 · 시설 감염도 -4';}
 crew.pendingNightVote=null;
 queueCrewTerminations(n);
 crew.lastNightResult={day:pending.day,selected,losses,effect};
 const lossText=losses.length?losses.map(v=>`${CREW_PROFILES[v.id].title} 정신 ${v.before}→${v.after}`).join(' / '):'다른 직원이 없어 정신력 불이익 없음';
 log(n,'야간 우선 업무 확정',`${CREW_PROFILES[selected].post} 배치: ${effect}. 미선택 직원: ${lossText}`,'mystery');
 n.lastOutcome=`야간 업무 · ${CREW_PROFILES[selected].post}: ${effect}. ${lossText}`;
 return n;
}
/** Archived actions have actual ethical weight; harm to an original specimen destabilizes the clones. */
export function crewDissectionShock(s:V10):void{
 const crew=ensureCrew(s);for(const m of crew.members){m.mind=cap(m.mind-9);}queueCrewTerminations(s);
 if(crew.members.length)log(s,'의무 기록 · 신경 혼란','해부 기록 이후 직원들의 신경 안정도가 일제히 떨어졌습니다.','bad');
}

export function treatCrew(s:V10,id:CrewId,kind:'medical'|'counsel',roll=Math.random):V10{
 const member=s.crew?.members.find(m=>m.id===id);
 const crew=s.crew;
 if(!member||member.mind<=0||crew?.pendingTermination||s.phase!=='day'||s.run||s.pendingIncident)return s;
 if(kind==='medical'&&(s.ap<1||s.medicine<1||member.lastCareDay===s.day))return s;
 if(kind==='counsel'&&(s.ap<1||s.food<1||member.lastCounselDay===s.day))return s;
 const n=copy(s) as V10;const team=ensureCrew(n);const m=team.members.find(a=>a.id===id)!;
 const random=(lo:number,hi:number)=>lo+Math.min(hi-lo,Math.max(0,Math.floor(roll()*(hi-lo+1))));
 n.ap--;
 if(kind==='medical'){n.medicine--;m.lastCareDay=n.day;m.mind=cap(m.mind+random(12,22));m.stability=cap((m.stability??88)+random(3,7));}
 else{n.food--;m.lastCounselDay=n.day;team.counselDay=n.day;m.mind=cap(m.mind+random(7,14));m.bond=cap(m.bond+random(2,5));}
 const gains=[`정신 +${m.mind-member.mind}`,kind==='medical'?`신체 안정 +${(m.stability??88)-(member.stability??88)}`:`신뢰 +${m.bond-member.bond}`];
 n.lastOutcome=`${CREW_PROFILES[id].post} ${kind==='medical'?'의료 지원':'상담'} 완료 · AP -1 · ${kind==='medical'?'의약품 -1':'식량 -1'} · ${gains.join(' · ')}`;
 log(n,'직원 관리 · '+CREW_PROFILES[id].post,n.lastOutcome,'good');
 return n;
}

/** STAFF TERMINATION: a recruit's neural collapse can never be reversed by treatment.
 * The queue is persisted, so reloading before the cinematic does not skip the event. */
export function queueCrewTerminations(s:V10):void{
 const c=ensureCrew(s);
 if(c.pendingTermination)return;
 const next=c.members.find(m=>m.mind<=0);
 if(next){c.pendingTermination=next.id;log(s,'인력 신경 신호 소실',`${CREW_PROFILES[next.id].post}의 인격 신호가 0에 도달했습니다. 후속 처리가 필요합니다.`,'bad');}
}
export const CREW_LOSS_EFFECTS:Record<CrewId,{name:string;summary:string;eve:string;quote:string[]}>={
 rabbit:{name:'의무관 공백',summary:'매일 관리자 정신력 -8',eve:'의무관이 사라졌습니다. 의료 관제의 자율 회복 루틴이 끊어졌습니다. 매일 아침 담당자님의 정신력이 8 감소합니다. 회복하더라도 이 손실은 반복됩니다.',quote:['...환자들이 아직 기다리고 있어요.','저는... 그저 치료하고 싶을 뿐이에요.','담당자님, 부탁이에요. 오늘만큼은... 아무도 아프지 않게 해주세요.']},
 fox:{name:'보급 체계 붕괴',summary:'매일 물품 1~3개 무작위 소실',eve:'보급관의 재고 체계가 정지했습니다. 무인 운송 장치가 출고 내역을 잘못 인식합니다. 매일 자재·식량·치료제·필터·전지 중 실제 보관한 물품 1~3개가 사라집니다.',quote:['재고가 맞지 않습니다… 분명 제가 직접 확인했습니다. 다시 세겠습니다.','장부에는 제 이름이 지워져 있습니다. 누가 제 몫을 가져가려는 건가요?','제 물건이에요. 다 제 거예요… 저리 가세요! 더는 아무도 가져가지 못하게 할 거예요.']},
 wolf:{name:'경비 관제 부재',summary:'매일 외부 위협 +20%p',eve:'보안관의 순찰 신호가 끊겼습니다. 마지막 녹음에는 인간의 문장과 늑대의 울음이 겹쳐 있습니다. 손상된 신경 패턴의 발화자를 분리할 수 없으며, 외곽 방어망의 야간 보정도 정지해 매일 외부 위협 수치가 20%p 추가 증가합니다.',quote:['관리자님, 괜찮습니다. 제가 끝까지 막겠습니다. 그런데 시야가 자꾸 흔들립니다.','관리자님, 제 손이 낯섭니다. 저는… 변하고 싶지 않습니다. 무서워요.','아직 싸울 수 있습니다. 부디 문을 열지 마십시오. 제 안의 목소리가… 제가 아닌 것 같습니다.']},
 deer:{name:'기록 무결성 붕괴',summary:'분석실 기록의 표시 순서 교란',eve:'서기관의 대조 검증이 중지됐습니다. 분석실의 사건·관찰·행동 강령 기록이 뒤섞여 표시됩니다. 원본 데이터는 사라지지 않지만, 화면에 나타난 순서만으로 사실을 판단하기 어려워집니다.',quote:['아아... 아... 미안해요... 제가 정리한 파일이 전부 엉망이에요...','이러고 싶지 않은데... 이름이 자꾸 바뀌어요... 미안... 미안해요...','담당자님, 죄송해요... 한 번만 제대로 하고 싶었는데... 미안해요...']}
};
/** Single available ending choice; after acknowledgement the staff member is gone permanently. */
export function terminateCrew(s:V10,id:CrewId):V10{
 const c=s.crew;
 if(!c||c.pendingTermination!==id||!c.members.some(m=>m.id===id&&m.mind<=0))return s;
 return finalizeCrewLoss(s,id,'collapse');
}
/** A separate field sacrifice, not a fabricated zero-SANITY collapse. */
export function activeFieldCrew(s:V10):CrewMember[]{
 const run=s.run;
 if(!run)return [];
 const ids=run.companions??[run.companion];
 return (s.crew?.members??[]).filter(member=>ids.includes(member.id)&&member.hp>0&&member.mind>0);
}
export function canWolfLastStand(s:V10):boolean{
 const c=s.crew,b=s.field?.combat,run=s.run;
 return !!(c&&!c.pendingTermination&&!c.retired.includes('wolf')&&run&&b?.source==='mobile'&&b.enemy==='mutant'&&b.round>=2&&run.integrity<=35&&activeFieldCrew(s).some(m=>m.id==='wolf'));
}
export function sacrificeWolf(s:V10):V10{
 if(!canWolfLastStand(s)||!s.field?.combat?.lastStand)return s;
 return finalizeCrewLoss(s,'wolf','last-stand');
}
function finalizeCrewLoss(s:V10,id:CrewId,cause:'collapse'|'last-stand'):V10{
 const n=copy(s) as V10;const crew=ensureCrew(n);
 crew.members=crew.members.filter(m=>m.id!==id);
 if(!crew.retired.includes(id))crew.retired.push(id);
 crew.pendingTermination=null;
 crew.lastTermination={id,day:n.day,cause};
 if(n.run){n.run.companions=(n.run.companions??(n.run.companion?[n.run.companion]:[])).filter(memberId=>memberId!==id);if(n.run.companion===id)n.run.companion=null;}
 const grief=crew.members.filter(member=>member.mind>0).map(member=>{
  const before=member.mind;member.mind=cap(member.mind-30);
  return `${CREW_PROFILES[member.id].post} ${before}→${member.mind}`;
 });
 if(crew.pendingNightVote){
  crew.pendingNightVote.members=crew.pendingNightVote.members.filter(memberId=>memberId!==id&&crew.members.some(m=>m.id===memberId&&m.mind>0));
  if(!crew.pendingNightVote.members.length)crew.pendingNightVote=null;
 }
 const griefText=grief.length?` 남은 직원 정신력 -30: ${grief.join(', ')}.`:' 남은 직원이 없어 정신력 후폭풍은 없습니다.';
 log(n,`인력 처리 완료 · ${CREW_PROFILES[id].post}`,`${cause==='last-stand'?'현장 엄호 중 신호 소실':'직원 신호 제거'}. ${CREW_LOSS_EFFECTS[id].name}: ${CREW_LOSS_EFFECTS[id].summary}.${griefText} 처리 기록은 되돌릴 수 없습니다.`,'bad');
 n.lastOutcome=`${cause==='last-stand'?'마지막 엄호':'인력 처리'}: ${CREW_PROFILES[id].title}. ${CREW_LOSS_EFFECTS[id].summary}.${griefText}`;
 queueCrewTerminations(n);
 return n;
}
/** Permanent real-world consequences, charged exactly once at each completed night.
 * Supplies are selected deterministically from actual available inventory to avoid save/reload exploits. */
export function applyCrewLossPenalties(s:V10):string[]{
 const retired=ensureCrew(s).retired;
 const changes:string[]=[];
 if(retired.includes('rabbit')){const before=s.mind;s.mind=cap(s.mind-8);changes.push(`의료 공백 · 정신력 ${before}→${s.mind} (-${before-s.mind})`);}
 if(retired.includes('wolf')){const before=s.threat;s.threat=cap(s.threat+20);changes.push(`경비 부재 · 외부 위협 ${before}→${s.threat} (+${s.threat-before}%p)`);}
 if(retired.includes('fox')){
  const keys=['scrap','parts','food','medicine','filters','electricCells'] as const;
  const count=1+((s.day*7+retired.length*11)%3);
  const lost:string[]=[];
  for(let i=0;i<count;i++){
   const available=keys.filter(k=>s[k]>0);
   if(!available.length)break;
   const key=available[(s.day*13+i*17+retired.length*5)%available.length];s[key]--;
   lost.push(({scrap:'고철',parts:'부품',food:'식량',medicine:'의약품',filters:'필터',electricCells:'전지'} as const)[key]);
  }
  changes.push(`보급 체계 붕괴 · ${lost.length?lost.join(' · ')+' 소실':'보유 물품 없음'}`);
 }
 if(retired.includes('deer'))changes.push('기록 대조 실패 · 분석실 표시 순서 교란');
 for(const message of changes)log(s,'시설 인력 공백 · 영구 후유증',message,'bad');
 return changes;
}
