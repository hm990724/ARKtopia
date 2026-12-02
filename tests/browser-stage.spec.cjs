const {test,expect}=require('@playwright/test');
const fs=require('fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {beginGame,startRun}=require('../src/lib/game-v10.ts');
const {supplyDrill}=require('../src/lib/field-events.ts');
const {recruitCrew}=require('../src/lib/crew.ts');
const KEY='last-enclosure-ark-v10';
const state=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
async function seed(page,s){
 await page.addInitScript(({s,key})=>{localStorage.setItem(key,JSON.stringify(s))},{s,key:KEY});
 await page.addLocatorHandler(page.locator('.v44-story-overlay'),()=>page.locator('.v44-story-overlay .is-skip').click(),{noWaitAfter:true});
 await page.goto('/');
}
function base(){const s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;s.encounters=2;s.onboardingSeen=['cctv','base-work','field-map','first-sortie'];return s;}
for(const [width,height] of [[1920,960],[1280,720],[390,844]])test(`field decisions keep all choices visible and keep the same stage at ${width}x${height}`,async({page})=>{
 await page.setViewportSize({width,height});let s=beginGame('medic','generator');s=startRun(s,'garden',['flashlight','filter']);s.tutorialStep=2;s.field.tutorialStep='supply-choice';
 s.field.choice={id:supplyDrill.id,eventId:supplyDrill.id,kind:supplyDrill.kind,title:supplyDrill.title,description:supplyDrill.description,reward:0,danger:0};
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const stage=page.locator('#ark-field-workspace'),choice=page.getByRole('dialog',{name:supplyDrill.title});
 await expect(choice).toBeVisible();await expect(stage).toBeInViewport({ratio:1});
 const bounds=await stage.boundingBox();
 for(const button of await choice.getByRole('button').all())await expect(button).toBeInViewport({ratio:1});
 await page.screenshot({path:`test-results/stage-choice-${width}.png`});
 await choice.getByRole('button',{name:supplyDrill.options[0].label,exact:true}).click();
 const result=page.getByRole('dialog',{name:'현장 선택 결과'});
 await expect(result.getByRole('button',{name:'결과 확인 · 탐사 계속'})).toBeInViewport({ratio:1});
 expect(await stage.boundingBox()).toEqual(bounds);
 await result.getByRole('button',{name:'결과 확인 · 탐사 계속'}).click();
 await expect(result).toHaveCount(0);expect(await stage.boundingBox()).toEqual(bounds);
 await expect(page.locator('.ark-world-viewport')).toBeInViewport({ratio:1});
 await page.screenshot({path:`test-results/stage-field-${width}.png`});
});
test('a first-time player can reopen a paused lesson and continue after looking at the lit map',async({page})=>{
 let s=startRun(beginGame('medic','generator'),'garden',['flashlight','filter']);
 s.tutorialStep=2;s.field.tutorialStep='flashlight-result';
 await seed(page,s);await page.getByRole('button',{name:'탐사',exact:true}).click();
 const spotlight=page.locator('.v61-tour-overlay.is-field-guide');
 await expect(spotlight).toContainText('손전등 · 밝아진 길');
 await spotlight.getByRole('button',{name:'튜토리얼 화면 강조 닫기'}).click();
 await page.getByRole('button',{name:'도움말',exact:true}).click();
 const help=page.getByRole('dialog',{name:'EVE 도움말'});
 await expect(help).toContainText('손전등 · 밝아진 길');
 await help.getByRole('button',{name:'실습 위치 보기'}).click();
 await expect(help).toHaveCount(0);await expect(spotlight).toBeVisible();
 await spotlight.getByRole('button',{name:'튜토리얼 화면 강조 닫기'}).click();
 await page.getByRole('group',{name:'실습 이어가기'}).getByRole('button',{name:'확인했습니다 · 다음 실습'}).click();
 await expect.poll(async()=>(await state(page)).field.tutorialStep).toBe('filter');
});
test('CCTV recovers locally with a battery and works without an EVE core requirement',async({page})=>{
 const s=base();s.facilities.cctv=true;s.power=20;s.eve=1;s.security.cctvOfflineUntilDay=s.day;s.electricCells=2;
 await seed(page,s);await page.getByRole('button',{name:'CCTV',exact:true}).click();
 await expect(page.getByText('실시간 영상 중단',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'중앙으로 이동',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:/예비 전지 사용/}).click();
 expect((await state(page)).electricCells).toBe(1);expect((await state(page)).power).toBe(50);
 await page.getByRole('button',{name:'감시망 전력 연결',exact:true}).click();
 await expect(page.getByText('실시간 영상 중단',{exact:true})).toHaveCount(0);
 expect((await state(page)).power).toBe(47);
 await page.screenshot({path:'test-results/cctv-restored-local.png'});
});
test('CCTV manual generation requires repeated inputs and keeps the player on CCTV',async({page})=>{
 const s=base();s.facilities.cctv=true;s.power=10;s.electricCells=0;
 await seed(page,s);await page.getByRole('button',{name:'CCTV',exact:true}).click();await page.getByRole('button',{name:/수동 발전/}).click();
 const task=page.getByRole('dialog',{name:'긴급 작업'}),confirm=task.getByRole('button',{name:'전력 연결 · 결과 확인'});
 for(let i=0;i<3;i++)await task.getByRole('button',{name:'발전 레버 당기기'}).click();await expect(confirm).toBeDisabled();
 for(let i=3;i<16;i++)await task.getByRole('button',{name:'발전 레버 당기기'}).click();await confirm.click();
 await page.getByRole('button',{name:'결과 확인 · 계속하기',exact:true}).click();await expect(page.locator('.v10-main')).toHaveAttribute('data-page','cctv');
 expect((await state(page)).power).toBe(27);
 await expect(page.getByText('실시간 영상 중단',{exact:true})).toHaveCount(0);
});
test('medic onboarding requires real talk, treatment and counseling before resetting tutorial vitals',async({page})=>{
 test.setTimeout(90000);const s=base();s.headquarters.transferred.push('rabbit');recruitCrew(s,'rabbit','MEDIC-TRAINING');s.power=41;s.infection=18;s.eve=63;s.mind=67;
 await seed(page,s);const open=()=>page.getByRole('button',{name:'의무관 직원 상세',exact:true}).click();
 await open();await expect(page.getByRole('button',{name:'이제 직접 운영하기'})).toBeDisabled();
 await page.locator('[data-tour=medic-talk]').click();await expect.poll(async()=> (await state(page)).crew.members[0].lastSpokenDay).toBe(s.day);
 await open();await page.locator('[data-tour=medic-medical]').click();
 const task=page.getByRole('dialog',{name:'직원 치료'});
 for(const label of await task.locator('.operation-tuning label').all()){
  const target=Number((await label.textContent()).match(/기준 (\d+)/)[1])-1;
  const input=label.getByRole('slider');await input.focus();await page.keyboard.press('Home');for(let i=0;i<target;i++)await page.keyboard.press('ArrowRight');
 }
 await task.getByRole('button',{name:'정렬 검증',exact:true}).click();await task.getByRole('button',{name:'작업 확정',exact:true}).click();
 await open();await page.locator('[data-tour=medic-counsel]').click();await page.locator('[data-tour=medic-finish]').click();
 const saved=await state(page);expect([saved.power,saved.eve,saved.mind,saved.stamina,saved.facility]).toEqual([100,100,100,100,100]);expect([saved.infection,saved.threat]).toEqual([0,0]);expect(saved.ap).toBe(4);
 expect(saved.onboardingSeen).toContain('tutorial-resources-reset');
});
