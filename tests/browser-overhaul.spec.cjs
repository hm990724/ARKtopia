const {test,expect}=require('@playwright/test');
const ts=require('typescript');
const fs=require('node:fs');
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,filename);
const {beginGame,startRun}=require('../src/lib/game-v10.ts');
const {encodeSave,SAVE_KEY,MANUAL_SAVE_KEY,BACKUP_SAVE_KEY}=require('../src/lib/game-save.ts');

function stateForDay(day){
 const s=beginGame('medic','generator');
 Object.assign(s,{day,tutorialStep:9,encounters:3,onboardingSeen:['cctv','base-work','field-map','first-sortie','first-capture']});
 s.facilities.cctv=true;
 return s;
}
async function seed(page,entries){
 await page.addInitScript(entries=>{
  if(sessionStorage.getItem('seeded'))return;
  sessionStorage.setItem('seeded','yes');
  entries.forEach(([key,value])=>localStorage.setItem(key,value));
 },entries);
 await page.goto('/');
}
const currentDay=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).day,SAVE_KEY);

test('settings keeps its options, rejects a damaged file, and restores a versioned manual record',async({page})=>{
 await seed(page,[[SAVE_KEY,JSON.stringify(stateForDay(6))]]);
 await page.getByRole('button',{name:'설정',exact:true}).click();
 let settings=page.getByRole('dialog',{name:'게임 설정'});
 await settings.getByLabel('시각 효과 품질').selectOption('low');
 await settings.getByLabel('섬광 효과').uncheck();
 await settings.getByRole('button',{name:'수동 저장',exact:true}).click();
 await expect(settings.getByRole('status')).toHaveText('수동 저장을 완료했습니다.');
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).version,MANUAL_SAVE_KEY)).toBe(1);
 const [download]=await Promise.all([page.waitForEvent('download'),settings.getByRole('button',{name:'파일 내보내기'}).click()]);
 expect(download.suggestedFilename()).toBe('ARKtopia-day-6.json');
 const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 expect(exported.state.day).toBe(6);
 await settings.locator('input[type=file]').setInputFiles({name:'damaged.json',mimeType:'application/json',buffer:Buffer.from('{broken')});
 await expect(settings.getByRole('status')).toHaveText('저장 파일을 읽을 수 없습니다.');
 expect(await currentDay(page)).toBe(6);
 await settings.locator('input[type=file]').setInputFiles({name:'save.json',mimeType:'application/json',buffer:Buffer.from(encodeSave(stateForDay(8)))});
 await expect(settings.getByText('save.json · 8일 차')).toBeVisible();
 expect(await currentDay(page)).toBe(6);
 await settings.getByRole('button',{name:'이 기록 불러오기'}).click();
 await expect.poll(()=>currentDay(page)).toBe(8);
 await expect(page.locator('html')).toHaveAttribute('data-ark-quality','low');
 await expect(page.locator('html')).toHaveAttribute('data-ark-flashes','false');
 await expect(page.getByRole('button',{name:'설정',exact:true})).toBeVisible();
 await page.keyboard.press('KeyP');
 settings=page.getByRole('dialog',{name:'게임 설정'});
 await settings.getByRole('button',{name:'수동 저장 불러오기',exact:true}).click();
 await expect(settings.getByText('수동 저장 기록 · 6일 차')).toBeVisible();
 await settings.getByRole('button',{name:'이 기록 불러오기'}).click();
 await expect.poll(()=>currentDay(page)).toBe(6);
 await page.reload();
 await expect(page.getByRole('button',{name:'설정',exact:true})).toBeVisible();
 expect(await currentDay(page)).toBe(6);
});

test('a corrupt automatic record recovers the last checkpoint on startup',async({page})=>{
 await seed(page,[[SAVE_KEY,'{bad'],[BACKUP_SAVE_KEY,encodeSave(stateForDay(7))]]);
 await expect(page.getByText('최근 진행 기록에서 복구했습니다.')).toBeVisible();
 expect(await currentDay(page)).toBe(7);
});

for(const [width,height] of [[1366,768],[1920,1080],[2560,1440]]){
 test(`operating console and field route remain usable at ${width}×${height}`,async({page})=>{
  await page.setViewportSize({width,height});
  const s=startRun(stateForDay(6),'garden',['flashlight'],null,true);
  s.field.tiles.fill('empty');s.field.threat=null;
  await seed(page,[[SAVE_KEY,JSON.stringify(s)]]);
  await page.getByRole('button',{name:'탐사',exact:true}).click();
  await expect(page.locator('.ark-world-viewport')).toBeInViewport({ratio:1});
  await expect(page.getByRole('button',{name:'생체 청음',exact:true})).toBeInViewport();
  await page.keyboard.press('KeyF');
  await expect(page.locator('.ark-world-viewport')).toHaveAttribute('data-light','true');
  await page.screenshot({path:`test-results/overhaul-field-${width}.png`});
  await page.getByRole('button',{name:'설정',exact:true}).click();
  const settings=page.getByRole('dialog',{name:'게임 설정'});
  await expect(settings.getByRole('button',{name:'게임으로 돌아가기'})).toBeInViewport();
  await page.keyboard.press('KeyD');
  await expect(page.locator('.v33-route-current')).toHaveAttribute('title','담당자 위치');
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).field.steps,SAVE_KEY)).toBe(0);
  await page.screenshot({path:`test-results/overhaul-settings-${width}.png`});
  await page.keyboard.press('Escape');await expect(settings).toHaveCount(0);
  await expect(page.locator('.ark-world-viewport')).toBeInViewport({ratio:1});
 });
}
