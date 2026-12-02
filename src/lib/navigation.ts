import type {V10} from './game-v10';
import {needsFirstShift} from './first-shift';
export type GameTab='hub'|'expedition'|'animals'|'research'|'synthesis'|'supplies'|'upgrades'|'records'|'cctv'|'hq';
export function firstCarePhase(s:V10){
 if(!s.onboardingSeen?.includes('first-care-route')||s.tutorialStep!==5||s.headquarters?.firstReport||!s.animals.some(a=>a.id==='rabbit'&&a.alive))return null;
 if(!s.facilities.cctv)return 'build-camera';
 if(!s.onboardingSeen.includes('first-care-camera-on'))return 'connect-camera';
 if(!s.onboardingSeen.includes('first-care-camera-done'))return 'check-camera';
 if(!s.facilities.synthesis)return 'build-lab';
 if(s.pathologyPending?.id==='rabbit'||!s.pathologyRecords?.some(record=>record.id==='rabbit'&&record.method==='noninvasive'))return 'examine';
 return 'resonance';
}

export function tutorialDestination(s:V10):GameTab{
 if(needsFirstShift(s))return 'hub';
 const care=firstCarePhase(s);
 if(care==='build-camera'||care==='build-lab')return 'upgrades';
 if(care==='connect-camera'||care==='check-camera')return 'cctv';
 if(care==='examine')return 'synthesis';
 if(s.tutorialStep>=9)return 'expedition';
 if(s.tutorialStep===8)return 'cctv';
 if(s.tutorialStep===6&&s.tutorialArchiveReviewPending)return 'hq';
 if(s.tutorialStep>=6)return 'upgrades';
 if(s.tutorialStep===5)return 'research';
 if(s.tutorialStep===4)return 'animals';
 return 'expedition';
}
/** Screen access is independent of action points and of daily settlement. */
export function tabLockReason(s:V10|null,id:GameTab):string|null{
 if(id==='expedition'&&needsFirstShift(s))return '중앙 지도에서 첫 순찰을 마치거나 안내를 건너뛰세요.';
 if(!s||id==='hub'||id==='expedition'||id==='supplies'||id==='upgrades')return null;
 const rescuedCount=s.animals.filter(a=>a.alive).length;
 if(id==='records')return s.tutorialStep>=3||s.encounters>0||s.archive?.revealPending?null:'첫 탐사를 마치면 분석실이 해금됩니다.';
 if(id==='animals')return s.tutorialStep>=4||rescuedCount>0?null:'첫 동물 구조 성공 후 격리실이 해금됩니다.';
 if(id==='research'){
  const care=firstCarePhase(s);
  if(care&&care!=='resonance')return 'CCTV 이상 대응과 첫 흰 토끼의 병리검사 결과 정리를 마치면 공명이 열립니다.';
  return s.tutorialStep>=5||s.extractions>0?null:'동물 구조 후 행동 관찰 1회로 공명 연구가 해금됩니다.';
 }
 if(id==='synthesis'){
  const care=firstCarePhase(s);
  if(care&&care!=='examine'&&care!=='resonance'&&s.facilities.synthesis)return '격리실 CCTV 실습을 마친 뒤 흰 토끼를 검사할 수 있습니다.';
  return s.facilities?.synthesis||s.pathologyPending?null:'강화 화면에서 병리·검시실을 복구하면 검체 검사가 열립니다.';
 }
 if(id==='cctv')return s.facilities?.cctv||s.security.incident||s.voice?.pending?null:'강화 화면에서 고철 6개 + 부품 1개로 CCTV 감시망을 복구하세요.';
 if(id==='hq')return s.headquarters?.firstReport||s.headquarters?.pendingScene||s.day>=5||s.hqOrders?.active?.status==='offered'?null:'첫 공명 100% 달성 후 본부 통신 권한이 열립니다.';
 return null;
}
