const {test,expect}=require('@playwright/test');
const fs=require('fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {beginGame}=require('../src/lib/game-v10.ts');
const {makeAnimal}=require('../src/lib/sim.ts');
const KEY='last-enclosure-ark-v10';
async function seed(page,s){
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({s,key})=>{localStorage.setItem(key,JSON.stringify(s))},{s,key:KEY});
 await page.addLocatorHandler(page.locator('.v44-story-overlay'),()=>page.locator('.v44-story-overlay .is-skip').click(),{noWaitAfter:true});
 await page.goto('/');
}
function fixture(){
 const s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;s.encounters=2;s.ap=4;s.power=40;s.parts=8;
 s.onboardingSeen=['first-sortie','field-map','first-capture','base-work','night-shift','cctv','first-care-camera-on'];
 return s;
}
async function fits(panel,width){
 await expect(panel).toBeVisible();
 const box=await panel.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width+1);
 expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
}
for(const width of [1280,390]){
 test(`manual generator has a clear playable control and a gated confirm at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});await seed(page,fixture());
  await page.screenshot({path:`test-results/interface-hub-${width}.png`});
  await page.getByRole('button',{name:/수동 발전/}).click();
  const panel=page.locator('.ark-emergency-modal');await fits(panel,width);
  const confirm=panel.getByRole('button',{name:'전력 연결 · 결과 확인'});await expect(confirm).toBeDisabled();
  for(let i=0;i<16;i++)await panel.getByRole('button',{name:'발전 레버 당기기'}).click();
  await expect(confirm).toBeEnabled();await expect(confirm).toBeInViewport({ratio:1});
  expect((await confirm.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.screenshot({path:`test-results/interface-generator-${width}.png`});
  await confirm.click();
  await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).power,KEY)).toBe(57);
 });
 test(`night sockets show selection, connected state and an accessible exit at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});const s=fixture();s.ap=0;await seed(page,s);
  await page.getByRole('button',{name:/야간 대응/}).last().click();await page.locator('.ark-night-circuit').click();
  const panel=page.locator('.ark-night-wire-modal');await fits(panel,width);
  for(const color of ['빨강','파랑']){
   await panel.getByRole('button',{name:color+' 선',exact:true}).click();
   await expect(panel.getByRole('status')).toContainText(color+' 소켓');
   await panel.getByRole('button',{name:color+' 소켓',exact:true}).click();
   await expect(panel.getByRole('button',{name:color+' 선',exact:true})).toHaveAttribute('data-connected','true');
  }
  await expect(panel.locator('[data-done=true]')).toHaveCount(2);
  await page.screenshot({path:`test-results/interface-night-${width}.png`});
  await panel.getByRole('button',{name:'야간 운영으로',exact:true}).click();await expect(panel).toHaveCount(0);
 });
 test(`observation keeps the waveform, current value and sample confirmation together at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});const s=fixture();s.animals=[makeAnimal('rabbit',1)];await seed(page,s);
  await page.getByRole('button',{name:'격리실',exact:true}).click();
  await page.getByRole('button',{name:/격리실 A-01.*흰 토끼/}).click();
  await page.getByRole('button',{name:/행동 관찰/}).first().click();await page.locator('.v36-care-options button').first().click();
  const panel=page.locator('.ark-calibration');await fits(panel,width);
  const instrument=page.getByRole('dialog',{name:'행동 관찰 신호 조율'});
  await expect(instrument).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(panel.getByRole('button',{name:'현재 신호 기록'})).toBeFocused();
  await page.keyboard.press('Tab');await expect(panel.getByRole('button',{name:'위상 왼쪽'})).toBeFocused();
  await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);
  await expect(page.locator('.v36-care-options button').first()).toBeEnabled();
  await page.locator('.v36-care-options button').first().click();await fits(panel,width);
  await expect(panel.getByLabel('현재 신호 일치율')).toBeVisible();
  await panel.getByRole('button',{name:'위상 오른쪽'}).click();
  await page.screenshot({path:`test-results/interface-calibration-${width}.png`});
  await panel.getByRole('button',{name:'현재 신호 기록'}).click();
  await expect(panel).toHaveCount(0);
 });
}
