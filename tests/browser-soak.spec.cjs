const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const ts=require('typescript');
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,filename);
const {beginGame}=require('../src/lib/game-v10.ts');
const {makeAnimal}=require('../src/lib/sim.ts');
const key='last-enclosure-ark-v10';

test('sample heap after repeated facility, CCTV and save UI transitions',async({page})=>{
 test.skip(!process.env.ARK_SOAK,'Opt-in Chromium soak');
 test.setTimeout(185000);
 const paced=process.env.ARK_SOAK_PACED==='1';
 const loops=paced?60:36;
 const state=beginGame('engineer','generator');
 Object.assign(state,{day:7,tutorialStep:9,encounters:3,lifeSaved:1,
  onboardingSeen:['base-work','night-controls','first-sortie','first-capture','field-map','cctv']});
 state.facilities.cctv=true;
 state.animals=[makeAnimal('rabbit',1)];
 await page.setViewportSize({width:1366,height:768});
 await page.addInitScript(({key,state})=>{
  if(!sessionStorage.getItem('soak-saved')){localStorage.setItem(key,JSON.stringify(state));sessionStorage.setItem('soak-saved','yes')}
  const probe=window.arkSoak={longTasks:0,maxTaskMs:0};
  new PerformanceObserver(list=>{for(const task of list.getEntries()){probe.longTasks++;probe.maxTaskMs=Math.max(probe.maxTaskMs,task.duration)}}).observe({type:'longtask'});
 },{key,state});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 const heap=async()=>{
  await cdp.send('HeapProfiler.collectGarbage');
  const {metrics}=await cdp.send('Performance.getMetrics');
  return Object.fromEntries(metrics.filter(item=>['JSHeapUsedSize','Nodes','JSEventListeners'].includes(item.name)).map(item=>[item.name,item.value]));
 };
 await page.goto('/');
 const floor=page.getByRole('region',{name:'시설 운영 지도'});
 const cameras=page.getByRole('button',{name:'CCTV',exact:true});
 const central=page.getByRole('button',{name:'중앙',exact:true});
 const preferences=page.getByRole('button',{name:'설정',exact:true});
 await expect(floor).toBeVisible();
 await floor.getByRole('button',{name:'발전실',exact:true}).click();
 await floor.getByRole('button',{name:'발전기 가동'}).click();
 const first=await heap();
 const elapsed=Date.now();
 const checkpoints=[];
 for(let i=0;i<loops;i++){
  await cameras.click();
  await expect(page.locator('.cctv-viewport')).toBeVisible();
  await central.click();
  await expect(floor.getByRole('group',{name:'격리 연구시설 평면도'})).toBeVisible();
  if(i%6===0){
   await floor.getByRole('button',{name:'한 시간 진행',exact:true}).click();
   await preferences.click();
   const settings=page.getByRole('dialog',{name:'게임 설정'});
   await settings.getByRole('button',{name:'수동 저장',exact:true}).click();
   await expect(settings.getByRole('status')).toHaveText('수동 저장을 완료했습니다.');
   await page.keyboard.press('Escape');
  }
  if(paced)await page.waitForTimeout(1700); // Exercise real rendering and idle time between transitions.
  if((i+1)%(loops/3)===0)checkpoints.push(await heap());
 }
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const data=await page.evaluate(()=>window.arkSoak);
 const renderer=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl');
  const info=gl?.getExtension('WEBGL_debug_renderer_info');
  return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null;
 });
 await page.reload();
 await expect(floor).toBeVisible();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).facilityOps.minute,key)).toBe(saved.facilityOps.minute);
 console.log('ARK_SOAK',JSON.stringify({elapsedMs:Date.now()-elapsed,loops,first,checkpoints,data,renderer}));
});
