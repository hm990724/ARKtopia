const {test,expect}=require('@playwright/test');
const fs=require('fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {beginGame,startRun}=require('../src/lib/game-v10.ts');
const {createCapture,falseFieldSignal}=require('../src/lib/tactical-field.ts');
const {fieldEventById}=require('../src/lib/field-events.ts');
const KEY='last-enclosure-ark-v10';
async function state(page){return page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY)}
async function seed(page,s){
 await page.addInitScript(({s,KEY})=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(KEY,JSON.stringify(s));sessionStorage.setItem('seeded','1')}},{s,KEY});
 await page.addLocatorHandler(page.locator('.v44-story-overlay'),()=>page.locator('.v44-story-overlay .is-skip').click(),{noWaitAfter:true});
 await page.goto('/');
}
test('fresh opening reaches support selection and persists first day',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'최초 통신 복원'}).click();
 await page.getByRole('button',{name:/건너뛰|스킵/}).first().click();
 await page.locator('.v44-story-overlay .is-skip').click();
 await page.getByRole('button',{name:/선택 확정/}).click();
 await expect.poll(async()=> (await state(page))?.day).toBe(1);
 await page.reload();await expect.poll(async()=> (await state(page))?.tutorialStep).toBe(1);
});
test('recovered photos load, enlarge and close with Escape while early records stay locked',async({page})=>{
 const {emptyOriginZero}=require('../src/lib/origin-zero.ts');
 const s=beginGame('medic','generator');s.day=20;s.tutorialStep=9;s.originZero={...emptyOriginZero(),cat:'shelter',route:'shelter',firstPositiveDay:20,photos:9};
 await seed(page,s);await page.getByRole('button',{name:'분석실',exact:true}).click();
 await expect(page.locator('.v71-photo-open')).toHaveCount(9);await expect(page.locator('.oz-photo-grid .locked')).toHaveCount(3);
 const photoThumbnails=page.locator('.v71-photo-open img');
 await expect(photoThumbnails).toHaveCount(9);
 await expect.poll(()=>photoThumbnails.evaluateAll(images=>images.every(img=>img.complete&&img.naturalWidth>0))).toBe(true);
 await page.getByRole('button',{name:'PHOTO 08 · 아버지와 딸 확대'}).click();
 await expect(page.locator('.v71-photo-dialog')).toBeVisible();
 await expect.poll(()=>page.locator('.v71-photo-dialog>img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 await page.keyboard.press('Escape');await expect(page.locator('.v71-photo-dialog')).not.toBeVisible();
 await page.locator('.v71-story-archive summary').click();
 for(const title of ['군사 공격과 격리 붕괴','무너진 도시']){
  const still=page.getByRole('button',{name:title+' 장면 보기'}).getByRole('img',{name:title});
  await expect.poll(()=>still.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 }
 await expect(page.locator('.v71-story-grid')).not.toContainText('시리우스 시절의 연구 책임자');
 await page.screenshot({path:'test-results/browser-v71-archive.png',fullPage:true});
});
test('night wiring wrong test costs resources and solved topology changes saved settlement',async({page})=>{
 const fixture=JSON.parse(fs.readFileSync(require('path').join(__dirname,'fixtures/day003-ap0.json'),'utf8'));
 const {previewNight}=require('../src/lib/game-v10.ts');
 await seed(page,fixture);await page.getByRole('button',{name:/야간 대응/}).last().click();
 await page.locator('.ark-night-circuit').click();
 const panel=page.locator('.ark-night-wire-modal');
 await panel.getByRole('button',{name:'노랑 선',exact:true}).click();
 expect((await state(page)).nightCircuit).toBeUndefined();
 await panel.getByRole('button',{name:'빨강 소켓',exact:true}).click();
 await expect.poll(async()=> (await state(page)).nightCircuit?.faults).toBe(1);
 for(const color of ['파랑','빨강','초록','노랑']){
  await panel.getByRole('button',{name:color+' 선',exact:true}).click();
  await panel.getByRole('button',{name:color+' 소켓',exact:true}).click();
 }
 await expect.poll(async()=> (await state(page)).nightCircuit?.completed).toBe(true);
 await expect(panel.locator('.ark-wire-bridge path')).toHaveCount(4);
 await panel.getByRole('button',{name:'야간 운영으로'}).click();
 const before=await state(page),expected=previewNight(before,'standby',{maintained:true});
 await page.getByRole('button',{name:/경비 중단/}).click();
 await page.getByRole('button',{name:'무방비로 다음 날'}).click();
 await expect.poll(async()=> (await state(page)).day).toBe(4);
 expect((await state(page)).power).toBe(expected.powerAfter-expected.facilityDispatch.spent);
 await page.reload();expect((await state(page)).ap).toBe(4);
});
test('manual power requires repeated lever inputs and settles its cost once',async({page})=>{
 const s=beginGame('medic','generator');s.tutorialStep=9;s.encounters=1;s.day=6;s.power=35;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 await seed(page,s);await page.getByRole('button',{name:/수동 발전/}).click();
 const task=page.getByRole('dialog',{name:'긴급 작업'});
 const confirm=task.getByRole('button',{name:/전력 연결 · 결과 확인/});
 await expect(confirm).toBeDisabled();
 for(let i=0;i<16;i++)await task.getByRole('button',{name:'발전 레버 당기기'}).click();
 expect((await state(page)).ap).toBe(s.ap);
 await confirm.click();
 await expect.poll(async()=> (await state(page)).ap).toBe(s.ap-1);
 const result=await state(page);
 expect(result.power).toBe(s.power+17);
 expect(result.mind).toBe(s.mind-14);
});
test('voice identity requires actual waveform alignment and survives reload',async({page})=>{
 const voice=require('../src/lib/voice-breach.ts'),s=beginGame('medic','generator');s.day=8;s.tutorialStep=9;s.onboardingSeen=['first-sortie','field-map','cctv','night-shift','first-capture','base-work'];voice.scheduleVoiceBreach(s,0,0,.1);
 await seed(page,s);await page.getByRole('button',{name:'CCTV',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'미확인 음성 · 야간 CCTV 출입 판정'});await expect(modal).toBeVisible();
 await modal.getByRole('button',{name:/EVE 신호 검증/}).click();
 const targetFrequency=voice.voiceFrequency(s.voice.pending,'eve');
 const slider=modal.getByRole('slider',{name:'주파수 미세 조절'});
 await slider.evaluate((el,value)=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,String(value));el.dispatchEvent(new Event('input',{bubbles:true}));},targetFrequency);
 await expect(modal.getByRole('button',{name:'수신 기록 확정 · 조사 1회'})).toBeEnabled();
 await modal.getByRole('button',{name:'수신 기록 확정 · 조사 1회'}).click();
 await expect.poll(async()=> (await state(page)).voice.pending.remaining).toBe(2);
 await page.reload();await page.getByRole('button',{name:'CCTV',exact:true}).click();await expect(modal).toBeVisible();
 await expect(modal.locator('.v56-probe.investigated')).toHaveCount(1);
 await modal.getByRole('button',{name:/봉쇄한다/}).click();await modal.getByRole('button',{name:'봉쇄 확정'}).click();
 await expect.poll(async()=> (await state(page)).voice.correct).toBe(1);
});
test('tutorial facility mission routes to upgrades even with zero AP',async({page})=>{
 const s=beginGame('medic','generator');s.tutorialStep=7;s.ap=0;s.day=3;
 await seed(page,s);await page.getByRole('region',{name:'현재 임무'}).getByRole('button',{name:'임무 계속'}).click();
 await expect(page.getByRole('heading',{name:'기지 강화 · 시설 복구'})).toBeVisible();
 expect((await state(page)).ap).toBe(0);
});
test('preflight shows and settles the selected gear cost once',async({page})=>{
 const s=beginGame('medic','generator');
 s.day=6;s.tutorialStep=9;s.power=67;s.filters=2;s.encounters=2;s.onboardingSeen=['first-sortie','field-map'];
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const cost=page.getByLabel('출동 전후 자원 비교');
 await expect(cost).toContainText('67%→62%');
 await page.getByRole('button',{name:/EVE 스캐너/}).click();
 await expect(cost).toContainText('67%→59%');
 await expect(cost).toContainText('2개→1개');
 await page.getByRole('button',{name:/탐사 출동 · 중앙 외곽/}).click();
 await expect.poll(async()=>{const current=await state(page);return [current.power,current.ap,current.filters]}).toEqual([59,s.ap-1,1]);
});
test('the containment shortcut respects the first pathology training lock',async({page})=>{
 const {makeAnimal}=require('../src/lib/sim.ts');
 const s=beginGame('medic','generator');
 s.day=2;s.tutorialStep=5;s.animals=[makeAnimal('rabbit',1)];s.onboardingSeen=['first-care-route'];s.facilities.cctv=false;
 await seed(page,s);
 await page.getByRole('button',{name:'격리실',exact:true}).click();
 await page.getByRole('button',{name:/격리실 A-01 생체 연결/}).click();
 await expect(page.getByRole('region',{name:'개체 돌봄'})).toBeVisible();
 await page.getByRole('button',{name:'공명 연구 열기'}).click();
 await expect(page.getByRole('heading',{name:'격리실 · 보호 개체 관리'})).toBeVisible();
 await expect(page.getByText('CCTV 이상 대응과 첫 흰 토끼의 병리검사 결과 정리를 마치면 공명이 열립니다.',{exact:true})).toBeVisible();
});
test('mobile combat keeps all actions available and previews the signal jamming cost',async({page})=>{
 const {beginRoamingCombat,resolveCombat}=require('../src/lib/field-combat.ts');
 const {recruitCrew}=require('../src/lib/crew.ts');
 await page.setViewportSize({width:390,height:640});
 const s=beginGame('medic','generator');
 s.day=6;s.tutorialStep=9;s.encounters=2;s.onboardingSeen=['first-sortie','field-map'];
 recruitCrew(s,'rabbit','RABBIT-COMBAT');recruitCrew(s,'wolf','WOLF-COMBAT');
 const run=startRun(s,'garden',['flashlight'],['rabbit','wolf']);
 run.field.threat={kind:'mutant',mutantVariant:17,position:run.field.position,alert:70,mode:'closing'};
 expect(beginRoamingCombat(run)).toBe(true);
 const fight=resolveCombat(run,'intro-continue');
 await seed(page,fight);await page.getByRole('button',{name:'효과음',exact:true}).click();await page.getByRole('button',{name:'탐사',exact:true}).click();
 await page.evaluate(()=>{
  window.combatSoundPhases=[];
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){window.combatSoundPhases.push(document.querySelector('.ark-battle-stage')?.dataset.phase);return start.apply(this,args)};
 });
 const tray=page.getByLabel('전투 행동');
 await expect(page.getByRole('meter',{name:'EVE 코어',exact:true})).toBeInViewport({ratio:1});
 await expect(page.getByText('다음 행동 예고',{exact:true})).toBeVisible();
 await expect(page.getByText('경직 없음',{exact:true})).toBeVisible();
 const team=page.getByRole('dialog',{name:/MUTANT-17/}).getByLabel('동행 직원 상태');
 await expect(team).toBeInViewport({ratio:1});
 await expect(team.getByText(/의무관/)).toBeVisible();
 await expect(team.getByText(/보안관/)).toBeVisible();
 await expect(tray.getByRole('button')).toHaveCount(8);
 await expect(tray.getByRole('button',{name:/행동 판독/})).toBeDisabled();
 for(const button of await tray.getByRole('button').all())await expect(button).toBeInViewport({ratio:1});
 await expect(tray.getByRole('button',{name:/EVE 펄스/})).toContainText('전력 −5');
 await page.evaluate(()=>{
  const modal=document.createElement('section');modal.id='combat-input-blocker';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');document.body.append(modal);
 });
 await page.keyboard.press('5');
 await expect(page.locator('.ark-battle-stage')).toHaveAttribute('data-phase','ready');
 expect((await state(page)).power).toBe(fight.power);
 await page.locator('#combat-input-blocker').evaluate(modal=>modal.remove());
 await page.keyboard.press('5');
 await expect(page.locator('.ark-battle-stage')).toHaveAttribute('data-phase','impact');
 expect(await page.evaluate(()=>window.combatSoundPhases.length>0&&window.combatSoundPhases.every(phase=>phase==='windup'))).toBe(true);
 await expect.poll(async()=> (await state(page)).power).toBe(fight.power-5);
});
for(const width of [1280,390])test(`first field render explains movement before the player acts at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});
 let s=beginGame('medic','generator');s=startRun(s,'garden',['flashlight','filter']);s.tutorialStep=2;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const lesson=page.locator('.v61-tour-overlay.is-field-guide .v61-tour-eve');
 await expect(lesson).toBeVisible();await expect(lesson).toContainText('은밀');
 await expect(lesson.getByRole('img',{name:'EVE'})).toBeVisible();
 await expect(lesson).toContainText('선택해 보세요');
 for(const [control,next] of [['field-pace-quiet','걷기'],['field-pace-walk','달리기'],['field-pace-run','생체 청음']]){
  const beforeScroll=await page.evaluate(()=>window.scrollY);
  await page.locator(`[data-tour="${control}"]`).click();
  await page.locator('[data-tour="field-move"]').click();
  await expect(lesson).toContainText('확인했습니다');
  const paused=await state(page);
  expect(paused.field.tutorialStep).toMatch(/move-.*-result/);
  expect(await page.evaluate(()=>window.scrollY)).toBe(beforeScroll);
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).field.position).toBe(paused.field.position);
  await page.locator('.v61-tour-eve').getByRole('button',{name:'확인했습니다 · 다음 실습'}).click();
  await expect(lesson).toContainText(next);
 }
 await page.screenshot({path:`test-results/tutorial-movement-${width}.png`});
});
test('field map decodes the crate and the animated spore art',async({page})=>{
 let s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const {position,width}=s.field;
 s.field.tiles[position+1]='cache';s.field.tiles[position+width]='hazard';
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 for(const sprite of [page.locator('.v33-cache img').first(),page.locator('.ark-spore-sprite img').first()]){
  await expect(sprite).toBeVisible();
  await expect.poll(()=>sprite.evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 }
 await expect(page.locator('.ark-spore-sprite i').first()).toHaveCSS('animation-name','ark-map-spore-rise');
});
test('roaming wildlife leaves steps 2–6 after its sixth move',async({page})=>{
 let s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const f=s.field,w=f.width;
 const loop=[w+1,w+2,w+3,w+4,2*w+4,2*w+3,2*w+2,2*w+1];
 f.tiles.fill('wall');loop.forEach(cell=>f.tiles[cell]='empty');
 f.position=4*w;f.origin=f.position;f.tiles[f.position]='empty';
 f.wildlifeIndex=loop[0];f.tiles[loop[0]]='animal';f.wildlifeSpecies={[loop[0]]:'rabbit'};
 f.discovered=loop;f.visited=[f.position];f.lightOff=false;f.lightSteps=4;
 await page.clock.install();
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.locator('.ark-world-viewport')).toBeVisible();
 await page.clock.runFor(20000);
 const tracks=page.locator('.ark-wildlife-footstep');
 await expect(tracks).toHaveCount(5);
 await expect(tracks.filter({hasText:'1'})).toHaveCount(1);
 await page.clock.runFor(4000);
 await expect(tracks).toHaveCount(5);
 await expect(page.locator('.ark-wildlife-footstep[data-step="1"]')).toHaveCount(0);
 await expect(page.locator('.ark-wildlife-footstep[data-step="6"]')).toHaveAttribute('aria-label',/방향/);
 await expect(page.locator('.v91-route-animal[data-arrived=true]')).toHaveCSS('animation-name','ark-wildlife-step');
 await page.clock.runFor(600);
 const snapshot=await state(page);
 const position=snapshot.field.wildlifeIndex;
 expect(snapshot.field.wildlifeTrails[position].map(step=>step.order)).toEqual([2,3,4,5,6]);
 expect(position).not.toBe(loop[0]);
});
for(const [id,index,skip,motion,part,keyframe] of [
 ['humming-relay',1,'중계기를 켜 둔 채 지나간다','power-cut',7,'field-switch-drop'],
 ['spore-vent',0,'환기구와 거리를 두고 지나간다','shutter',1,'field-vent-close'],
 ['fence-chime',0,'종에 닿지 않도록 철망을 돌아간다','chime',2,'field-bell-off'],
 ['animal-bowl',0,'먹이통을 건드리지 않고 떠난다','rest',1,'field-rest-breath'],
 ['empty-sleeve',0,'포장을 그대로 두고 지나간다','pry',1,'field-pry-lift'],
 ['blank-monitor',1,'장치를 그대로 두고 나간다','screen-replay',1,'field-screen-cross'],
 ['repeated-call',1,'대답하지 않고 자리를 뜬다','radio-reply',1,'field-radio-echo'],
 ['repeated-call','leave','대답하지 않고 자리를 뜬다','step-away',null,'field-retreat-shadow'],
])test(`field event ${id} plays the chosen action (${motion})`,async({page})=>{
 let s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const encounter=fieldEventById(id);
 s.field.choice={id,eventId:id,kind:encounter.kind,title:encounter.title,description:encounter.description,reward:0,danger:0};
 s.field.pressure=40;
 s.stamina=70;
 if(id==='spore-vent')s.field.tiles[s.field.position]='hazard';
 if(motion==='radio-reply')await page.addInitScript(()=>{Math.random=()=>0});
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const choice=page.getByRole('dialog',{name:encounter.title});
 const art=choice.locator('.ark-event-frame');
 await expect(art).toHaveAttribute('src',encounter.art);
 await expect.poll(()=>art.evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await expect(choice.getByRole('button',{name:skip,exact:true})).toBeVisible();
 const option=encounter.options[index];
 await choice.getByRole('button',{name:option?.label??skip,exact:true}).click();
 const report=page.getByRole('dialog',{name:'현장 선택 결과'});
 const prop=report.locator(`[data-motion="${motion}"] .field-action-prop`);
 const effect=part===null?prop:prop.locator(`i:nth-child(${part})`);
 await expect(effect).toHaveCSS('animation-name',keyframe);
 await expect(report.getByRole('list',{name:'실제로 바뀐 수치'})).toBeVisible();
 if(id==='humming-relay'){
  const row=report.locator('li').filter({has:page.getByText('추적 위험',{exact:true})});
  await expect(row).toHaveAttribute('data-delta','gain');
  await expect(row).toContainText('40% → 21%');
  await expect(row).toContainText('-19%p');
 }
 if(option?.resultArt)await expect.poll(()=>report.locator('.ark-event-after-frame').evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 if(id==='spore-vent')await expect.poll(async()=> (await state(page)).field.tiles[s.field.position]).toBe('empty');
 await report.getByRole('button',{name:'결과 확인 · 탐사 계속'}).click();
 await expect(report).toBeHidden();
});
test('a collapsing field choice keeps its cause in emergency settlement',async({page})=>{
 let s=beginGame('medic','generator');s.day=7;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const encounter=fieldEventById('wet-diary');
 s.field.choice={id:encounter.id,eventId:encounter.id,kind:encounter.kind,title:encounter.title,description:encounter.description,reward:0,danger:0};
 s.stamina=4;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await page.getByRole('button',{name:encounter.options[0].label,exact:true}).click();
 const settlement=page.getByRole('dialog',{name:'현장 탐사 최종 보상'});
 await expect(settlement.getByText('탈진 · 긴급 귀환')).toBeVisible();
 const record=settlement.getByRole('list',{name:'현장 선택 기록'});
 await expect(record.getByText(encounter.options[0].label)).toBeVisible();
 await expect(record.getByText(encounter.options[0].result)).toBeVisible();
 await expect(settlement.getByText('2건',{exact:true})).toBeVisible();
 await page.reload();
 const save=await state(page);
 expect(save.run).toBeNull();
 expect(save.lastFieldSummary.choices[0].result).toBe(encounter.options[0].result);
 expect(save.lastFieldSummary.rewards.clues).toBe(0);
});
test('a legacy archive signal plays and preserves its fake-signal outcome',async({page})=>{
 let s=beginGame('medic','generator');s.day=7;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 s.field.region=s.run.region='archive';
 s.field.sortie=Array.from({length:20},(_,i)=>i).find(i=>falseFieldSignal({...s.field,sortie:i},s.field.position));
 expect(s.field.sortie).toBeDefined();
 s.field.choice={id:'legacy-archive',title:'훼손된 기억 보관소',description:'반복되는 파형',kind:'signal',reward:4,danger:40};
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const choice=page.getByRole('dialog',{name:'훼손된 기억 보관소'});
 await expect(choice.locator('.ark-event-frame')).toHaveAttribute('src',/field-dark-monitor\.webp$/);
 await choice.getByRole('button',{name:/강행 회수/}).click();
 const report=page.getByRole('dialog',{name:'현장 선택 결과'});
 await expect(report.getByRole('status')).toContainText('가짜 신호의 교란에 노출');
 await expect(report.locator('[data-motion=radio-reply] .field-action-prop i').first()).toHaveCSS('animation-name','field-radio-echo');
 expect((await state(page)).clues).toBe(s.clues);
 await report.getByRole('button',{name:'결과 확인 · 탐사 계속'}).click();
 await expect(report).toBeHidden();
});
async function captureRabbitFromClues(page){
 if((await state(page)).capture?.hunt.tutorial){
  const {huntTutorialGuide}=require('../src/lib/hidden-hunt.ts');
  for(let i=0;i<36&&(await state(page)).capture?.hunt;i++){
   const before=(await state(page)).capture.hunt;
   const guide=huntTutorialGuide(before);
   await expect(page.getByLabel('EVE 튜토리얼: '+guide.title)).toBeVisible();
   if(guide.observe){
    await expect(page.locator('[data-tour="hunt-observe"]')).toBeInViewport();
    if(before.lesson?.step===0){
     await page.getByRole('button',{name:'튜토리얼 화면 강조 닫기'}).click();
     await page.getByRole('button',{name:'EVE 실습 안내 다시 보기'}).click();
     expect((await state(page)).capture.hunt.turn).toBe(before.turn);
    }
    const scroll=await page.evaluate(()=>window.scrollY);
    await page.locator('.v61-tour-script').getByRole('button',{name:'관찰 완료 · 다음 실습'}).click();
    expect((await state(page)).capture.hunt.turn).toBe(before.turn);
    expect(await page.evaluate(()=>window.scrollY)).toBe(scroll);
   }else {
    const target=page.locator('[data-tour="'+guide.target+'"]');
    await expect(target).toHaveCount(1);
    await target.click();
   }
  }
  expect((await state(page)).pending).toBe('rabbit');
  return;
 }
 await page.getByRole('button',{name:'소리 측정',exact:true}).click();
 const echo=page.locator('.v69-echo-zone[data-hunt-cell]');
 await expect(echo).toHaveCount(9);
 const cells=await echo.evaluateAll(nodes=>nodes.map(node=>node.dataset.huntCell));
 const corner=Number(cells[0]);
 const direction=(corner>=18?'남':'북')+(corner%6>=3?'동':'서');
 await expect(page.locator('.ark-sonar-sectors [data-active=true]')).toHaveText(direction);
 await page.getByRole('button',{name:'흔적 조사',exact:true}).click();
 for(const cell of cells){
  const tile=page.locator('[data-hunt-cell="'+cell+'"]');
  await tile.click();
  if(!(await state(page)).capture.hunt.lastSearch?.found)continue;
  await page.getByRole('button',{name:'직접 그물',exact:true}).click();
  await tile.click();
  return;
 }
 throw new Error('No rabbit found in the audible sector');
}
test('first capture teaches the trail and fleeing direction before the net and shows the rabbit alone',async({page})=>{
 let s=beginGame('medic','generator');s=startRun(s,'garden',['flashlight','filter']);s.tutorialStep=2;s.capture=createCapture('rabbit',true,123);
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.locator('.v61-tour-eve')).toContainText('소리 측정');
 await expect(page.getByLabel('EVE 튜토리얼: 포획 실습 · 소리 측정')).toBeVisible();
 await captureRabbitFromClues(page);
 await expect.poll(async()=> (await state(page)).pending).toBe('rabbit');
 const art=page.locator('.ark-capture-specimen');
 await expect(art.getByRole('img',{name:'흰 토끼'})).toBeVisible();
 await expect(art.locator('img')).toHaveCount(1);
 await expect.poll(()=>art.locator('img').evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
});
for(const caught of [true,false])test(`ordinary rabbit capture loads the ${caught?'success':'failure'} illustration`,async({page})=>{
 let s=beginGame('medic','generator');s.day=3;s.tutorialStep=9;s=startRun(s,'garden',['flashlight']);
 s.capture=createCapture('rabbit',false,123);
 const target=s.capture.hunt.position;
 if(!caught)s.capture.hunt.actions=1;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 if(caught){
  const tile=page.locator(`[data-hunt-cell="${target}"]`);
  await page.getByRole('button',{name:'흔적 조사',exact:true}).click();
  await tile.click();
  await page.getByRole('button',{name:'직접 그물',exact:true}).click();
  await tile.click();
 }else await page.getByRole('button',{name:'소리 측정',exact:true}).click();
 const file=caught?'CAPTURE_01_success.png':'CAPTURE_02_failure.png';
 const art=page.locator(`img[src$="/${file}"].is-ready`);
 await expect(art).toBeVisible();
 await expect.poll(()=>art.evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
});
test('first capture can be retried after using the last action and reloading',async({page})=>{
 let s=beginGame('medic','generator');s=startRun(s,'garden',['flashlight','filter'],null,true);s.tutorialStep=2;
 s.capture=createCapture('rabbit',true,123);s.capture.hunt.actions=1;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await page.getByRole('button',{name:'소리 측정',exact:true}).click();
 await expect(page.getByRole('button',{name:'새 흔적 추적'})).toBeVisible();
 await expect(page.getByRole('button',{name:'직접 그물',exact:true})).toBeDisabled();
 await page.reload();
 await page.getByRole('button',{name:'탐사',exact:true}).click();
 await page.getByRole('button',{name:'새 흔적 추적'}).click();
 await expect(page.getByRole('button',{name:'흔적 조사',exact:true})).toHaveAttribute('aria-pressed','true');
 await captureRabbitFromClues(page);
 await expect.poll(async()=> (await state(page)).pending).toBe('rabbit');
});
test('first capture failure offers one EVE assist and opens the rescue choice',async({page})=>{
 let s=beginGame('medic','generator');s=startRun(s,'garden',['flashlight','filter'],null,true);s.tutorialStep=2;
 s.capture=createCapture('rabbit',true,123);s.capture.hunt.actions=1;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.getByRole('progressbar',{name:'포획 남은 행동'})).toHaveAttribute('value','1');
 await page.getByRole('button',{name:'소리 측정',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'포획 실패. 토끼가 풀숲으로 달아났습니다.'})).toBeVisible();
 await page.getByRole('button',{name:'EVE에게 한 번 맡기기'}).click();
 await expect(page.locator('.ark-capture-specimen img')).toBeVisible();
 await page.getByRole('button',{name:/수신 확인 · 구조 절차로/}).click();
 await expect.poll(async()=> (await state(page)).onboardingSeen.includes('first-capture-assist')).toBe(true);
 await expect(page.getByRole('dialog',{name:'구조 판단'})).toBeVisible();
});
test('holding a direction crosses several spaces and the camera follows',async({page})=>{
 let s=beginGame('medic','generator');
 s=startRun(s,'garden',['flashlight','filter'],null,true);
 s.tutorialStep=2;
 s.field.tutorialStep='complete';
 const origin=s.field.position;
 for(let offset=1;offset<=8;offset++)s.field.tiles[origin+offset]='empty';
 await seed(page,s);
 await page.getByRole('button',{name:'탐사',exact:true}).click();
 const map=page.locator('.ark-world-viewport .v33-route-map');
 await expect(map).toBeVisible();
 await expect.poll(()=>map.evaluate(el=>el.getBoundingClientRect().width/(el.parentElement?.clientWidth??1))).toBeGreaterThan(1.2);
 await page.keyboard.down('KeyD');
 try{
  await expect.poll(async()=> (await state(page)).field.position).toBeGreaterThanOrEqual(origin+6);
 }finally{await page.keyboard.up('KeyD');}
 await expect.poll(()=>map.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--world-x')))).toBeLessThan(0);
 expect((await state(page)).field.tiles).toHaveLength(80);
});
test('exploration advances cardinally one cell per step and sprints with Shift',async({page})=>{
 let s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const f=s.field,w=f.width,start=3*w+4;
 f.tiles.fill('empty');f.position=start;f.visited=[start];f.threat=null;
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const world=page.locator('.ark-live-sortie .ark-world-viewport');
 await expect(world).toBeVisible();
 await page.keyboard.press('KeyD');
 await expect.poll(async()=> (await state(page)).field.position).toBe(start+1);
 await page.keyboard.press('ArrowUp');
 await expect.poll(async()=> (await state(page)).field.position).toBe(start+1-w);
 const saved=await state(page);
 expect(saved.field.steps).toBe(2);
 expect(saved.stamina).toBe(99);
 await page.keyboard.down('Shift');await page.keyboard.press('ArrowRight');
 await page.keyboard.up('Shift');
 await expect.poll(async()=> (await state(page)).field.position).toBe(start+2-w);
 expect((await state(page)).stamina).toBe(98);
});
test('a pursuing mutant runs toward a stationary explorer before the environment tick',async({page})=>{
 let s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const f=s.field,w=f.width,start=3*w+4,enemy=start+4;
 f.tiles.fill('empty');f.position=start;f.visited=[start];
 f.threat={position:enemy,origin:enemy,mode:'closing',stage:'chase',alert:48,mutantVariant:1};
 await page.clock.install();
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.locator('.ark-pursuit-edge')).toHaveCSS('animation-name','ark-pursuit-breath');
 await page.clock.runFor(950);
 await expect.poll(async()=> (await state(page)).field.threat.position).toBeLessThan(enemy);
 expect((await state(page)).field.steps).toBe(0);
});
for(const width of [1280,390])test(`clicking to walk keeps the outer field viewport at the same scroll position at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:width===1280?640:844});
 let s=beginGame('medic','generator');s.tutorialStep=9;s.day=5;
 s.onboardingSeen=['field-map','first-sortie','first-capture','base-work'];
 s=startRun(s,'garden',['flashlight'],null,true);
 const start=s.field.position;
 s.field.tiles[start+1]='empty';
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const cell=page.locator('.v33-route-cell').nth(start+1);
 await cell.evaluate(el=>el.scrollIntoView({block:'center'}));
 const box=await cell.boundingBox();
 expect(box).not.toBeNull();
 const scroll=()=>page.evaluate(()=>[window.scrollY,...Array.from(document.querySelectorAll('.v10-content,.v10-core')).map(el=>el.scrollTop)]);
 const before=await scroll();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await expect.poll(async()=> (await state(page)).field.position).toBe(start+1);
 expect(await scroll()).toEqual(before);
 await page.getByRole('button',{name:'새 게임',exact:true}).click();
 const dialog=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'새로운 기록을 시작할까요?'})});
 await expect(dialog).toBeVisible();
 expect(await scroll()).toEqual(before);
 await dialog.getByRole('button',{name:'취소',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 expect(await scroll()).toEqual(before);
});
test('a quick direction change during a step is carried into the next step',async({page})=>{
 let s=beginGame('medic','generator');
 s=startRun(s,'garden',['flashlight','filter'],null,true);
 s.tutorialStep=2;s.field.tutorialStep='complete';
 const origin=s.field.position,width=s.field.width;
 s.field.tiles[origin+1]='empty';s.field.tiles[origin+1+width]='empty';
 await seed(page,s);
 await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.getByRole('group',{name:'현장 이동 지도'})).toBeVisible();
 await page.keyboard.press('KeyD');
 await page.keyboard.press('KeyS');
 await expect.poll(async()=> (await state(page)).field.position).toBe(origin+1+width);
 await expect(page.locator('.ark-world-ranger')).toHaveCount(1);
});
test('transport pause stops steering and a wall hit applies damage once',async({page})=>{
 const s=beginGame('medic','generator');s.tutorialStep=3;s.pending='rabbit';s.tacticalCaptured=true;
 await seed(page,s);
 await page.getByRole('button',{name:/격리실로 구조한다/}).click();
 const transport=page.getByRole('region',{name:'격리 이송 작전'});
 await expect(transport.locator('.ark-capsule-pod').first()).toHaveJSProperty('naturalWidth',112);
 await expect(transport.locator('.ark-dock-socket img')).toHaveJSProperty('naturalWidth',83);
 await expect(page.getByLabel('EVE 튜토리얼: 첫 격리 이송')).toContainText('벽 사이의 틈을 지나');
 const firstGap=await transport.locator('.ark-transit-gate').first().evaluate(gate=>parseFloat(gate.style.getPropertyValue('--gap-bottom'))-parseFloat(gate.style.getPropertyValue('--gap-top')));
 expect(firstGap).toBeCloseTo(36);
 await page.clock.install();
 await transport.getByRole('button',{name:/이송 시작/}).click();
 await expect(page.getByLabel('EVE 튜토리얼: 첫 격리 이송')).toHaveCount(0);
 await transport.getByRole('button',{name:'일시정지'}).click();
 const arena=transport.getByRole('application');
 const player=arena.locator('.ark-transit-player');
 const before=await player.getAttribute('style');
 await arena.hover({position:{x:35,y:20}});
 expect(await player.getAttribute('style')).toBe(before);
 await transport.getByRole('button',{name:'재개',exact:true}).click();
 const box=await arena.boundingBox();
 await page.mouse.move(box.x+box.width*.16,box.y+box.height*.94);
 await page.clock.runFor(4300);
 await expect(transport.locator('[data-vital="개체 안정도"]')).toContainText('85/100');
});
test('late specimens use a narrower docking gate without the beginner spotlight',async({page})=>{
 const s=beginGame('medic','generator');
 s.day=20;s.tutorialStep=9;s.pending='chimera';s.tacticalCaptured=true;s.onboardingSeen=['base-work','cctv'];
 await seed(page,s);
 await page.getByRole('button',{name:/격리실로 구조한다/}).click();
 const transport=page.getByRole('region',{name:'격리 이송 작전'});
 await expect(transport.getByRole('button',{name:/이송 시작/})).toBeVisible();
 const advancedGap=await transport.locator('.ark-transit-gate').first().evaluate(gate=>parseFloat(gate.style.getPropertyValue('--gap-bottom'))-parseFloat(gate.style.getPropertyValue('--gap-top')));
 expect(advancedGap).toBeCloseTo(20);
 await expect(page.getByLabel('EVE 튜토리얼: 첫 격리 이송')).toHaveCount(0);
});
test('hunt earned evidence, pointer net capture and pending save survive reload',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let s=beginGame('medic','generator');s.tutorialStep=9;s.day=5;s=startRun(s,'garden',['flashlight']);s.capture=createCapture('rabbit',false,123);
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const listen=page.locator('[data-tour="hunt-tools"] button').first();
 for(let i=1;i<=5;i++){await listen.click();await expect.poll(async()=> (await state(page)).capture?.hunt.turn).toBe(i)}
 await expect(page.locator('.v71-trail-zone')).toHaveCount(4);
 await page.reload();await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.locator('.v71-trail-zone')).toHaveCount(4);
 // Choose only from visible four-cell evidence, without reading hidden position.
 const target=page.locator('.v71-trail-zone').first();
 const map=page.locator('.v33-hidden-map'),cells=map.locator('[data-hunt-cell]');
 await page.locator('[data-tour="hunt-tools"]').getByRole('button',{name:'직접 그물'}).click();
 await target.scrollIntoViewIfNeeded();
 const targetCell=Number(await target.getAttribute('data-hunt-cell'));
 let source=cells.nth(0);if(Number(await source.getAttribute('data-hunt-cell'))===targetCell)source=cells.nth(1);
 await source.scrollIntoViewIfNeeded();
 const a=await source.boundingBox(),b=await target.boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await page.mouse.up();
 await expect.poll(async()=>{const after=await state(page);return !!after.pending||after.capture?.hunt.turn===6}).toBe(true);const after=await state(page);
 if(after.pending){await page.reload();expect((await state(page)).pending).toBe('rabbit')}
 expect(errors).toEqual([]);
});
for(const [width,height] of [[1366,768],[390,844]])test(`pixel hunt fits and renders all assets ${width}`,async({page})=>{
 await page.setViewportSize({width,height});let s=beginGame('medic','generator');s.day=5;s.tutorialStep=9;s=startRun(s,'garden',['flashlight']);s.capture=createCapture('rabbit',false,123);
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 await expect(page.locator('.v33-hidden-map')).toBeVisible();
 const mapBounds=await page.locator('.v33-hidden-map').boundingBox();
 const feedbackBounds=await page.locator('.ark-map-feedback').boundingBox();
 expect(mapBounds.y+mapBounds.height).toBeLessThanOrEqual(feedbackBounds.y+1);
 const budget=page.locator('.ark-capture-primary');await expect(budget).toBeVisible();await expect(budget.locator('.ark-capture-status')).toContainText('경계');
 const toolbar=budget.locator('[data-tour="hunt-tools"]');await expect(toolbar).toBeVisible();await expect(toolbar.getByRole('button').first()).toContainText('소리 측정');
 const layout=await budget.evaluate(el=>{const boxes=[...el.children].map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}});return {boxes,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}});
 expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth+1);
 for(let i=0;i<layout.boxes.length;i++)for(let j=i+1;j<layout.boxes.length;j++){const a=layout.boxes[i],b=layout.boxes[j];expect(Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0,`capture toolbar children ${i}/${j} overlap`).toBe(false)}
 await expect.poll(()=>page.locator('.v71-grass').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+3);
 await page.screenshot({path:`test-results/hunt-${width}.png`,fullPage:true});
});
test('low facility power displays an explicit red unguarded-night warning',async({page})=>{
 const s=beginGame('medic','generator');s.day=7;s.tutorialStep=9;s.power=0;s.onboardingSeen=['first-sortie','field-map','cctv','night-shift','first-capture','base-work'];
 await seed(page,s);const warning=page.getByRole('alert',{name:'야간 전력 부족 경고'});await expect(warning).toBeVisible();
 await expect(warning).toContainText('무방비로 지나갑니다');
 expect(await warning.evaluate(el=>getComputedStyle(el).borderColor)).toMatch(/rgb\(229, 93, 86\)|rgb\(255, 104, 95\)/);
});
test('the first medic requires real support practice and talking updates the bond meter',async({page})=>{
 const {recruitCrew}=require('../src/lib/crew.ts');const s=beginGame('medic','generator');s.day=3;s.tutorialStep=9;s.onboardingSeen=['base-work','cctv'];s.headquarters.transferred.push('rabbit');recruitCrew(s,'rabbit','MEDIC-LESSON');const bond=s.crew.members[0].bond;
 await seed(page,s);await page.getByRole('button',{name:'의무관 직원 상세'}).click();
 await expect(page.getByRole('button',{name:'이제 직접 운영하기'})).toBeDisabled();await page.locator('[data-tour=medic-talk]').click();
 await expect.poll(async()=> (await state(page)).crew.members[0].bond).toBeGreaterThan(bond);
 expect((await state(page)).onboardingSeen).not.toContain('medic-controls');
});
async function completeGuidedCalibration(panel){
 const record=panel.getByRole('button',{name:'현재 신호 기록'});
 await expect(record).toBeDisabled();
 const [ref,raw]=(await panel.getByRole('img',{name:/기준.*현재/}).getAttribute('aria-label')).slice(3).split(' 현재 ').map(wave=>wave.split(', ').map(Number));
 const bias=Math.round(ref.reduce((sum,value,i)=>sum+value-raw[i],0)/ref.length);
 const shift=raw.findIndex((_,i)=>ref.every((value,k)=>raw[(i+k)%raw.length]+bias===value));
 expect(shift).toBeGreaterThanOrEqual(0);
 for(let i=0;i<shift;i++)await panel.getByRole('button',{name:'위상 오른쪽'}).click();
 for(let i=0;i<Math.abs(bias);i++)await panel.getByRole('button',{name:bias>0?'신호 높이 증가':'신호 높이 감소'}).click();
 await expect(record).toBeEnabled();await record.click();
}
for(const ap of [0,4])test(`first transfer approval leads to night wiring without overlapping guidance at AP ${ap}`,async({page})=>{
 const {makeAnimal}=require('../src/lib/sim.ts');
 const s=beginGame('medic','generator');s.tutorialStep=6;s.ap=ap;
 s.tutorialArchiveReviewPending=true;s.headquarters.firstReport=true;s.headquarters.pendingAnimal='rabbit';
 s.onboardingSeen=['first-care-route','first-care-camera-on','first-care-camera-done'];
 const rabbit=makeAnimal('rabbit',1);Object.assign(rabbit,{memory:100,hp:100,stress:10,contamination:0,sickness:0});s.animals=[rabbit];
 await seed(page,s);
 await expect(page.getByLabel('EVE 튜토리얼: 06 · 본부 생체 인계')).toBeVisible();
 await expect(page.getByRole('button',{name:'생체 이송 승인 대기',exact:true})).toBeVisible();
 await page.locator('[data-tour="hq-transfer"]').click();
 await expect(page.getByRole('heading',{name:'밤이 오기 전에'})).toHaveCount(0);
 await page.getByRole('button',{name:'첫 토끼 생체 이송 승인'}).click();
 await expect.poll(async()=> (await state(page)).headquarters.transferred.includes('rabbit')).toBe(true);
 expect((await state(page)).ap).toBe(ap);
 await page.locator('[data-tour="night-end"]').click();
 await expect(page.getByRole('heading',{name:'밤이 오기 전에'})).toBeVisible();
 await expect(page.getByLabel('EVE 튜토리얼: 야간 운영 실습')).toContainText('직접 연결');
 await expect(page.getByRole('button',{name:'배선 실습 후 하루 종료'})).toBeDisabled();
});
async function completeGuidedResonance(page,stage,day){
 const puzzle=page.getByRole('dialog',{name:'공명 신호 조율'});
 const confirm=puzzle.getByRole('button',{name:/공명 기록 확정/});
 await expect(confirm).toBeDisabled();
 const seed=Array.from('rabbit').reduce((n,c)=>n*31+c.charCodeAt(0),day*17)>>>0;
 const tune=async(name,value)=>puzzle.getByRole('slider',{name}).evaluate((input,value)=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(value));
  input.dispatchEvent(new Event('input',{bubbles:true}));
 },value);
 const n=seed+stage*37;
 if(stage===0)await tune('신호 강도',35+n%5*12);
 if(stage===1){await tune('주파수',2+Math.floor(n/5)%4);await tune('위상',Math.floor(n/20)%8*45);}
 if(stage===2){
  const expected=await puzzle.locator('.ark-neural-fragments.reference span').allTextContents();
  for(let i=0;i<expected.length;i++){
   const slot=puzzle.getByRole('button',{name:new RegExp(`위치 ${i+1}$`)});
   const fragment=puzzle.getByRole('button',{name:new RegExp(`^신호 ${expected[i]} `)});
   if((await fragment.getAttribute('aria-label'))===(await slot.getAttribute('aria-label')))continue;
   await fragment.click();await slot.click();
  }
 }
 await expect(confirm).toBeEnabled();await confirm.click();
}
test('first expedition tutorial reaches a durable rescued rabbit without hidden coordinates',async({page})=>{
 test.setTimeout(150000);
 await seed(page,beginGame('medic','generator'));
 await page.addLocatorHandler(page.locator('.v61-tour-overlay:not(.is-field-guide,.is-dialog-guide)'),()=>page.getByRole('button',{name:'튜토리얼 화면 강조 닫기'}).click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.locator('.v41-rewards-shade'),()=>page.locator('.v41-rewards-shade button').last().click(),{noWaitAfter:true});
 await page.locator('[data-tour=first-signal]').click();
 await page.locator('.zone-card').first().click();
 await page.locator('[data-tour=launch]').click();
 await expect.poll(async()=>!!(await state(page)).field).toBe(true);
 for(const pace of ['quiet','walk','run']){
  await page.locator(`[data-tour="field-pace-${pace}"]`).click();
  await page.locator('[data-tour="field-move"]').click();
  await page.locator('.v61-tour-eve').getByRole('button',{name:'확인했습니다 · 다음 실습'}).click();
 }
 for(const kind of ['animal','exit','threat']){
  await page.locator(`[data-tour="field-listen-${kind}"]`).click();
  const readout=page.locator(`.ark-listening-readout[data-kind="${kind}"]`);
  await expect(readout).toBeVisible();
  await expect(page.locator('.ark-field-bearing-arrow')).toBeVisible();
  await expect(page.locator('.v42-telemetry')).toHaveCount(0);
  if(kind==='threat')expect((await state(page)).field.threat).toBeNull();
  await readout.click({timeout:8000});
 }
 for(const target of ['field-light','field-filter']){
  await page.locator(`[data-tour="${target}"]`).click({timeout:10000});
  await expect(page.locator('[data-tour="field-observation"]')).toHaveCount(1);
  if(target==='field-light'){
   await expect(page.locator('.ark-world-viewport')).toHaveAttribute('data-observation','flashlight');
   await expect(page.locator('.ark-world-viewport')).toHaveAttribute('data-light','true');
   await page.screenshot({path:'test-results/tutorial-flashlight.png'});
  }
  await page.locator('.v61-tour-eve').getByRole('button',{name:'확인했습니다 · 다음 실습'}).click();
 }
 for(const target of ['field-spore-observe','field-spore','field-cache'])await page.locator(`[data-tour="${target}"]`).click({timeout:10000});
 await expect.poll(()=>page.locator('.ark-field-event-art img').evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await expect(page.locator('.ark-field-event-art .ark-event-frame')).toHaveAttribute('src',/field-supply-drill\.webp/);
 const beforeEvent=await state(page);
 await page.locator('[data-tour="field-supply-choice"]').getByRole('button',{name:/잠금쇠를 천천히 분리/}).click();
 const eventResult=page.getByRole('dialog',{name:'현장 선택 결과'});
 await expect(eventResult.getByRole('img',{name:'열린 보급 상자'})).toBeVisible();
 await expect.poll(()=>eventResult.getByRole('img',{name:'열린 보급 상자'}).evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await expect(eventResult.getByRole('list',{name:'실제로 바뀐 수치'})).toContainText('부품+1');
 await expect(eventResult.getByRole('list',{name:'실제로 바뀐 수치'})).toContainText('현장 ST+8');
 await eventResult.getByRole('button',{name:'결과 확인 · 탐사 계속'}).click();
 await expect.poll(async()=> (await state(page)).field.tutorialStep).toBe('complete');
 expect((await state(page)).stamina).toBe(Math.min(100,beforeEvent.stamina+8));
 const wildlifeTrail=Object.values((await state(page)).field.wildlifeTrails).flat();
 expect(wildlifeTrail.map(step=>step.order)).toEqual([1,2,3,4,5]);
 await page.keyboard.press('ArrowUp');
 await expect.poll(async()=> (await state(page)).field.position).toBe((await state(page)).field.origin+4);
 await page.keyboard.press('ArrowRight');
 await expect.poll(async()=> (await state(page)).field.position).toBe((await state(page)).field.origin+5);
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('.v33-hidden-map')).toBeVisible();
 await captureRabbitFromClues(page);
 await expect.poll(async()=> (await state(page)).pending).toBe('rabbit');
 await expect(page.locator('.ark-capture-specimen').getByRole('img',{name:'흰 토끼'})).toBeVisible();
 // A reload must restore the actual rescue choice, not discard the captured animal.
 await page.reload();await page.getByRole('button',{name:/격리실로 구조한다/}).click();
 await page.clock.install();
 await page.getByRole('button',{name:/이송 시작/}).click();
 await page.mouse.move(2,2);
 await page.clock.runFor(1200);
 await expect(page.locator('[data-vital="도킹 진행"]')).toContainText('0%');
 await page.keyboard.press('ArrowUp');
 await page.clock.runFor(18500);
 await page.getByRole('button',{name:'격리 이송 결과 확정'}).click();
 await expect.poll(async()=> (await state(page)).animals.some(a=>a.id==='rabbit'&&a.alive)).toBe(true);
 await page.getByRole('button',{name:/결과 확인 · 현장 수색 계속하기/}).click();
 await expect(page.getByRole('region',{name:'탐사 목표'})).toContainText('미확인 신호 0');
 await expect(page.getByRole('list',{name:'이번 탐사 포획 기록'})).toContainText('흰 토끼');
 await page.getByRole('button',{name:/긴급 귀환/}).click();
 await expect.poll(async()=> (await state(page)).run).toBe(null);
 await page.reload();expect((await state(page)).tutorialStep).toBe(4);
 expect((await state(page)).animals.filter(a=>a.id==='rabbit')).toHaveLength(1);
 await page.getByRole('button',{name:'격리실',exact:true}).click();
 await page.getByRole('button',{name:/격리실 A-01.*흰 토끼/}).click();
 await page.getByRole('button',{name:/행동 관찰/}).first().click();
 await page.locator('.v36-care-options button').first().click();
 await expect(page.locator('.ark-calibration')).toContainText('샘플 1');
 await expect(page.getByLabel('EVE 튜토리얼: 행동 관찰 · 샘플 1')).toBeVisible();
 await completeGuidedCalibration(page.locator('.ark-calibration'));
 await page.getByRole('button',{name:'EVE의 CCTV 복구 안내 듣기'}).click();
 const tutorialAP=(await state(page)).ap;
 const facility=(title)=>page.locator('.v36-facility-card').filter({has:page.getByRole('heading',{name:title,exact:true})}).getByRole('button');
 await facility('CCTV 감시망').click();
 await expect(page.getByText('실시간 영상 중단',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'감시망 전력 연결',exact:true}).click();
 await expect.poll(async()=> (await state(page)).onboardingSeen.includes('first-care-camera-on')).toBe(true);
 await expect(page.getByText('실시간 영상 중단',{exact:true})).toBeHidden();
 await page.getByRole('button',{name:'정기 점검 기준과 비교'}).click();
 await page.getByRole('button',{name:'현재 영상으로 돌아가기'}).click();
 await page.locator('[data-tutorial-evidence=true]').click();
 await page.getByRole('button',{name:/음성 교감/}).click();
 await facility('병리·검시실').click();
 await page.getByRole('button',{name:/비침습 검체 검사/}).click();
 await expect(page.getByLabel('EVE 튜토리얼: 흰 토끼 검체 분석')).toBeVisible();
 await completeGuidedCalibration(page.getByRole('dialog',{name:'검체 분석'}));
 await page.getByRole('button',{name:/내부에 기록 보관/}).click();
 await expect.poll(async()=> (await state(page)).pathologyRecords.some(record=>record.id==='rabbit'&&record.method==='noninvasive')).toBe(true);
 await page.locator('[data-tour=research-target]').click();
 for(let i=0;i<3;i++){
  await page.locator('.protocol-choices button:not([disabled])').first().click();
  await completeGuidedResonance(page,i,1);
 }
 await expect.poll(async()=> (await state(page)).tutorialStep).toBe(6);
 expect((await state(page)).ap).toBe(tutorialAP);
 await expect(page.getByRole('button',{name:'생체 이송 승인 대기',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/하루 종료|야간 대응으로 다음 날/})).toHaveCount(0);
 await page.addLocatorHandler(page.locator('.result-v10'),()=>page.locator('.result-v10 button').last().click(),{noWaitAfter:true});
 await page.getByRole('button',{name:'본부 통신',exact:true}).click();
 await page.getByRole('button',{name:'첫 토끼 생체 이송 승인'}).click();
 await expect.poll(async()=> (await state(page)).headquarters.transferred.includes('rabbit')).toBe(true);
 await page.getByRole('button',{name:/하루 종료|야간 대응으로 다음 날/}).last().click();
 await expect(page.getByRole('button',{name:'배선 실습 후 하루 종료'})).toBeDisabled();
 await page.locator('.ark-night-circuit').click();
 const circuit=page.getByRole('dialog',{name:'야간 보조회로 배선 연결'});
 await circuit.getByRole('button',{name:'빨강 선',exact:true}).click();
 await circuit.getByRole('button',{name:'파랑 소켓',exact:true}).click();
 await expect(circuit.getByRole('status')).toContainText('같은 색으로 다시 연결');
 for(const color of ['빨강','노랑','초록','파랑']){
  await circuit.getByRole('button',{name:color+' 선',exact:true}).click();
  await circuit.getByRole('button',{name:color+' 소켓',exact:true}).click();
 }
 await circuit.getByRole('button',{name:'배선 확인 · 야간 운영으로'}).click();
 expect((await state(page)).ap).toBe(tutorialAP);
 await page.getByRole('button',{name:'예비 전력 방어 · 첫날 종료'}).click();
 await expect.poll(async()=> (await state(page)).day).toBe(2);
 await page.reload();expect((await state(page)).crew.members.some(m=>m.id==='rabbit')).toBe(true);
 if((await state(page)).pendingIncident){
  await page.locator('.event-options button:not([disabled])').nth(1).click();
  await page.getByRole('button',{name:'보고 확인 · 다음 일과'}).click();
 }
 await expect.poll(async()=> (await state(page)).tutorialStep).toBe(9);
 await page.reload({waitUntil:'domcontentloaded'});await expect.poll(async()=> (await state(page)).tutorialStep).toBe(9);
});
