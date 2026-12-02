const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const ts=require('typescript');
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,filename);
const {beginGame}=require('../src/lib/game-v10.ts');
const {makeAnimal}=require('../src/lib/sim.ts');
const {recruitCrew}=require('../src/lib/crew.ts');
const key='last-enclosure-ark-v10';

async function boot(page,prepare=()=>{}){
 const s=beginGame('engineer','generator');
 Object.assign(s,{day:7,tutorialStep:9,ap:0,scrap:20,parts:10,knowledge:6,food:6,lifeSaved:1,
  onboardingSeen:['first-sortie','base-work','cctv','first-capture','field-map','night-controls']});
 s.animals=[makeAnimal('rabbit',1)];s.animals[0].hunger=72;s.animals[0].careMastery={feed:1};
 s.facilities.cctv=true;
 recruitCrew(s,'deer','REC-E2E');
 prepare(s);
 await page.addInitScript(({key,s})=>{if(!sessionStorage.getItem('facility-boot')){sessionStorage.setItem('facility-boot','1');localStorage.setItem(key,JSON.stringify(s));}},{key,s});
 await page.goto('/');
 return page.getByRole('region',{name:'시설 운영 지도'});
}
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);

test('a new game learns facility patrol before the first expedition',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'최초 통신 복원'}).click();
 await page.getByRole('button',{name:'건너뛰기',exact:true}).click();
 await page.getByRole('dialog',{name:'EVE 최초 통신'}).getByRole('button',{name:'전체 스킵'}).click();
 await page.getByRole('button',{name:'선택 확정 · 동물원 진입'}).click();
 await page.getByRole('dialog',{name:'보존구역 실시간 대화'}).getByRole('button',{name:'전체 스킵'}).click();
 const nav=page.getByRole('button',{name:'탐사',exact:true});
 await expect(nav).toHaveAttribute('aria-disabled','true');
 const facility=page.getByRole('region',{name:'시설 운영 지도'});
 const before=await read(page);
 await facility.getByRole('button',{name:'담당자 위치'}).click();
 await facility.getByRole('button',{name:/격리동 순찰/}).click();
 await expect(facility.getByRole('button',{name:'담당자 위치'})).toHaveAttribute('data-moving','true');
 await facility.getByRole('button',{name:'업무 완료까지'}).click();
 await expect(nav).toHaveAttribute('aria-disabled','false');
 const after=await read(page);
 expect(after.ap).toBe(before.ap);
 expect(after.threat).toBeLessThan(before.threat);
 expect(after.facilityOps.jobs[0].status).toBe('done');
 expect(after.onboardingSeen).toContain('facility-first-shift-finished');
 await page.getByRole('button',{name:'첫 신호 추적',exact:true}).click();
 await expect(page.locator('.ark-preflight-page')).toBeVisible();
});

test('map location assigns an archivist and reload preserves their route',async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 await page.clock.install();
 let facility=await boot(page);
 await expect(facility.getByRole('group',{name:'격리 연구시설 평면도'})).toBeInViewport({ratio:.98});
 await expect(facility.locator('img.ark-floor-art')).toHaveJSProperty('complete',true);
 expect(await facility.locator('img.ark-floor-art').evaluate(img=>img.naturalWidth)).toBe(1672);
 await facility.getByRole('button',{name:'서기관 위치'}).click();
 await facility.getByRole('button',{name:'격리실 1 · 흰 토끼',exact:true}).click();
 await facility.getByRole('button',{name:/^행동 관찰/}).click();
 await expect(facility.getByRole('button',{name:'서기관 위치'})).toHaveAttribute('data-moving','true');
 await expect(facility.getByRole('button',{name:'서기관 위치'}).locator('.ark-shift-sprite')).toHaveAttribute('data-pose','south');
 await page.clock.runFor(500);
 expect((await read(page)).facilityOps.minute).toBe(360);
 await facility.getByRole('button',{name:'시설 배속 4배'}).click();
 await page.clock.runFor(1200);
 await facility.getByRole('button',{name:'시설 일시정지'}).click();
 await expect(facility.getByRole('button',{name:'서기관 위치'})).toHaveAttribute('data-working','true');
 await expect(facility.getByRole('button',{name:'서기관 위치'}).locator('.ark-shift-sprite')).toHaveAttribute('data-pose','work');
 await page.reload();
 facility=page.getByRole('region',{name:'시설 운영 지도'});
 await expect(facility.getByRole('button',{name:'서기관 위치'})).toHaveAttribute('data-working','true');
 await facility.getByRole('button',{name:'업무 완료까지'}).click();
 await expect.poll(async()=>(await read(page)).archive.careResearch.rabbit).toBe(1);
 expect((await read(page)).ap).toBe(0);
 await expect(facility.getByRole('button',{name:'서기관 위치'})).toHaveAttribute('data-working','false');
 await expect(facility.getByRole('status',{name:'실시간 상태 변화'})).toBeVisible();
 await expect(facility.getByRole('status',{name:'실시간 상태 변화'})).toHaveCSS('position','static');
 await facility.screenshot({path:'test-results/ark2-1366.png'});
});

test('facility clock continues on CCTV and pauses in settings',async({page})=>{
 await page.clock.install();
 const facility=await boot(page);
 await facility.getByRole('button',{name:'시설 배속 4배'}).click();
 await page.getByRole('button',{name:'CCTV',exact:true}).click();
 await page.clock.runFor(3000);
 const snapshot=await read(page);
 expect(snapshot.facilityOps.minute).toBeGreaterThan(360);
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await page.clock.runFor(1500); // Flush the last permitted tick before comparing saved time.
 const paused=(await read(page)).facilityOps.minute;
 await page.clock.runFor(3000);
 expect((await read(page)).facilityOps.minute).toBe(paused);
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'중앙',exact:true}).click();
 await expect(facility.getByRole('button',{name:'시설 배속 4배'})).toHaveAttribute('aria-pressed','true');
});

test('shared dispatch, environmental upkeep and approved requisition change the live save',async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 const facility=await boot(page,s=>{
  Object.assign(s,{scrap:60,parts:20,knowledge:20,filters:0});
  s.facilities.containment=true;s.facilities.synthesis=true;
  s.animals[0].habitat={installed:true,cleanliness:21,activity:60};
 });
 await facility.getByRole('button',{name:'발전실',exact:true}).click();
 await facility.getByText('공통 배전 우선순위',{exact:true}).click();
 await facility.getByRole('button',{name:'격리 보강 배전 올리기'}).click();
 await facility.getByRole('button',{name:'공명 연구실 차단'}).click();
 await expect(facility.getByRole('button',{name:'공명 연구실 연결'})).toBeVisible();
 await facility.getByText('공통 배전 우선순위',{exact:true}).click();
 await facility.getByText('운영 자동화',{exact:true}).click();
 await facility.getByRole('button',{name:'설치 · 고철 18 · 부품 3 · 지식 12',exact:true}).click();
 await facility.getByRole('button',{name:'설치 · 고철 12 · 부품 2 · 지식 8',exact:true}).click();
 await facility.getByRole('button',{name:'한 시간 진행',exact:true}).click();
 const after=await read(page);
 expect(after.facilityPowerPriority[0]).toBe('containment');
 expect(after.facilityOps.disabledCircuits).toEqual(['synthesis']);
 expect(after.facilityOps.dayDispatch.powered).not.toContain('synthesis');
 expect(after.animals[0].habitat.cleanliness).toBeGreaterThan(21);
 expect(after.facilityOps.requisition.kind).toBe('filter');
 await facility.getByRole('button',{name:'보급 · 출입구'}).click();
 await facility.getByRole('button',{name:'보급 요청 승인'}).click();
 await expect(facility.getByRole('region',{name:'EVE 보급 요청'})).toHaveCount(0);
 const purchased=await read(page);
 expect(purchased.credits).toBe(after.credits-170);
 expect(purchased.filters).toBe(2);
});

for(const [width,height] of [[1920,1080],[2560,1440],[390,844]])test(`power and automation from the facility map at ${width}×${height}`,async({page})=>{
 await page.setViewportSize({width,height});
 const facility=await boot(page);
 await facility.getByRole('button',{name:'발전실',exact:true}).click();
 await facility.getByRole('button',{name:'전력망',exact:true}).click();
 await expect(facility.locator('.ark-floor-conduits')).toBeVisible();
 await facility.getByRole('button',{name:'발전기 가동'}).click();
 await facility.getByText('운영 자동화', {exact:true}).click();
 await facility.getByRole('button',{name:'설치 · 고철 10 · 부품 2 · 지식 4'}).click();
 if(width===1920)await page.screenshot({path:'test-results/ark2-1920.png'});
 await facility.getByRole('button',{name:'한 시간 진행',exact:true}).click();
 await expect.poll(async()=>(await read(page)).food).toBe(5);
 const s=await read(page);
 expect(s.facilityOps.savedMinutes).toBe(20);
 expect(s.facilityOps.minute).toBe(420);
 expect(s.fuel).toBe(4);
 expect(s.ap).toBe(0);
 const dimensions=await page.evaluate(()=>({screen:innerWidth,body:document.documentElement.scrollWidth}));
 expect(dimensions.body).toBeLessThanOrEqual(dimensions.screen);
});
