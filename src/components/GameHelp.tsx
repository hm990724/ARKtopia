'use client';
import InstrumentDialog from './InstrumentDialog';
import type {GameTab} from '@/lib/navigation';

const helpByTab: Record<GameTab, {title:string; tips:[string,string]}> = {
 hub:{title:'시설 운영',tips:['직원과 방을 고르고 업무를 배정하세요. 업무는 게임 시간이 지나면 완료되며, 한 건씩 바로 진행할 수도 있습니다.','출동과 직접 개입에는 행동력(AP)을 씁니다. 시설 지도 업무에는 시간이 들며, AP가 없어도 야간 대응을 열 수 있습니다.']},
 expedition:{title:'탐사',tips:['인접한 칸을 누르거나 WASD·방향키로 이동합니다. 위협이 접근하면 벽 옆에서 H로 숨을 수 있습니다.','일반 탐사에서 F는 손전등, Q는 생체 청음, E는 귀환 유도음, R은 위협 청음입니다. P로 설정을 열면 탐사가 잠시 멈춥니다.']},
 cctv:{title:'CCTV',tips:['경보가 뜬 채널에서 정기 점검 영상과 현재 영상을 비교하세요. 바뀐 지점을 누르면 대응할 수 있습니다.','전력이 20% 이하이면 화면이 끊깁니다. 오른쪽에서 수동 발전이나 예비 전지를 사용할 수 있습니다.']},
 animals:{title:'격리실',tips:['동물을 먼저 선택하면 건강, 스트레스, 유대와 가능한 돌봄이 표시됩니다.','새로 구조한 토끼는 행동 관찰부터 시작하세요. 결과를 기록하면 다음 실습이 열립니다.']},
 research:{title:'공명 연구',tips:['개체를 선택하고 행동에 대한 반응을 고르세요.','위상은 파형을 좌우로, 높이는 위아래로 움직입니다. 실선이 점선에 맞으면 기록하세요.']},
 synthesis:{title:'병리·검시',tips:['살아 있는 개체는 비침습 검체 검사로 조사할 수 있습니다.','검사를 마치면 결과를 내부에 보존하거나 본부에 제출할 수 있습니다.']},
 upgrades:{title:'시설 강화',tips:['시설 카드에 필요한 자재와 복구 후 사용할 수 있는 기능이 표시됩니다.','고철과 부품은 탐사에서 회수할 수 있습니다. 보급과 전력 상태도 함께 확인하세요.']},
 supplies:{title:'보급',tips:['보존 CR로 식량·연료·치료제 같은 소모품을 구입할 수 있습니다.','출동 장비는 탐사 준비 화면에서 고릅니다. 야간 운영에 필요한 연료와 필터도 챙기세요.']},
 hq:{title:'본부 통신',tips:['대기 중인 자료나 생체의 이송을 검토하고 승인할 수 있습니다.','첫 토끼의 인계를 마치면 야간 대응을 시작할 수 있습니다.']},
 records:{title:'분석실',tips:['발견한 기록과 관찰 결과를 다시 볼 수 있습니다.','잠긴 기록의 해금 조건은 해당 항목을 선택하면 확인할 수 있습니다.']},
};
const huntingTips:[string,string]=['소리 측정으로 대략적인 방향을 확인하세요. 표시된 칸과 발자국을 비교하면 수색 범위를 좁힐 수 있습니다.','직접 그물은 현재 위치를 맞힐 때, 유인 우리는 개체가 다시 지나갈 경로에 사용합니다. 왼쪽의 행동 특성도 확인하세요.'];
type NextStep={title:string; body:string; label:string; onSelect:()=>void};

export default function GameHelp({tab,hunting,next,onClose}:{tab:GameTab;hunting:boolean;next?:NextStep;onClose:()=>void}){
 const {title,tips}=hunting?{title:'개체 수색',tips:huntingTips}:helpByTab[tab];
 return <InstrumentDialog label="EVE 도움말" onCancel={onClose} className="ark-instrument-shade ark-help-shade">
  <section className="ark-task ark-help-panel">
   <header><h2>EVE 도움말</h2><button type="button" onClick={onClose}>닫기</button></header>
   {next&&<section className="ark-help-next">
    <span>다음 할 일</span><h3>{next.title}</h3><p>{next.body}</p>
    <button type="button" className="v10-primary" onClick={next.onSelect}>{next.label}</button>
   </section>}
   <section className="ark-help-tips"><h3>{title} 사용법</h3><ul>{tips.map(tip=><li key={tip}>{tip}</li>)}</ul></section>
  </section>
 </InstrumentDialog>;
}
