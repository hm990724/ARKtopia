const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const ts=require('typescript');

require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,filename);
const {beginGame,startRun}=require('../src/lib/game-v10.ts');
const {makeAnimal}=require('../src/lib/sim.ts');
const {recruitCrew}=require('../src/lib/crew.ts');

test('measure a fixed production exploration route',async({page})=>{
 test.skip(!process.env.ARK_PERF,'Opt-in production performance recording');
 const key='last-enclosure-ark-v10';
 let state=beginGame('medic','generator');
 Object.assign(state,{day:6,tutorialStep:9,onboardingSeen:['field-map','first-sortie','first-capture','base-work']});
 state=startRun(state,'garden',['flashlight'],null,true);
 const start=2*state.field.width+1;
 Object.assign(state.field,{position:start,visited:[start],threat:null,landmarks:{},sporeSpread:null});
 state.field.tiles.fill('empty');
 await page.setViewportSize({width:1366,height:768});
 await page.addInitScript(({key,state})=>{
  localStorage.setItem(key,JSON.stringify(state));
  const setItem=Storage.prototype.setItem;
  const stats=window.arkPerf={writes:[],frames:[],longTasks:[],serializations:[]};
  const stringify=JSON.stringify;
  JSON.stringify=function(value,...options){
   if(value?.version!==9||!value?.field)return stringify(value,...options);
   const began=performance.now();
   try{return stringify(value,...options)}finally{stats.serializations.push(performance.now()-began)}
  };
  Storage.prototype.setItem=function(name,value){
   if(name!==key)return setItem.call(this,name,value);
   const began=performance.now();
   try{return setItem.call(this,name,value)}finally{stats.writes.push({ms:performance.now()-began,characters:value.length})}
  };
  new PerformanceObserver(list=>stats.longTasks.push(...list.getEntries().map(entry=>entry.duration))).observe({type:'longtask',buffered:true});
  let last;
  const frame=now=>{if(last!==undefined)stats.frames.push(now-last);last=now;requestAnimationFrame(frame)};
  requestAnimationFrame(frame);
 },{key,state});
 const session=await page.context().newCDPSession(page);
 await session.send('Performance.enable');
 await page.goto('/');
 const nav=page.getByRole('button',{name:'탐사',exact:true});
 const began=Date.now();
 await nav.click();
 await expect(page.locator('#ark-field-workspace')).toBeVisible();
 const fieldOpenMs=Date.now()-began;
 const read=()=>session.send('Performance.getMetrics').then(res=>Object.fromEntries(res.metrics.map(({name,value})=>[name,value])));
 const before=await read();
 await page.evaluate(()=>{for(const list of Object.values(window.arkPerf))list.length=0});
 for(let i=1;i<=5;i++){
  await page.keyboard.press('KeyD');
  await expect.poll(()=>page.locator('.v33-route-current').evaluate(cell=>Array.from(cell.parentElement.children).indexOf(cell))).toBe(start+i);
 }
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).field.position,key)).toBe(start+5);
 const after=await read();
 const data=await page.evaluate(()=>{
  const {frames,longTasks,writes,serializations}=window.arkPerf;
  const ranked=frames.slice(1).sort((a,b)=>a-b);
  const average=ranked.reduce((total,ms)=>total+ms,0)/Math.max(1,ranked.length);
  const load=performance.getEntriesByType('navigation')[0];
  return {fps:average?Math.round(1000/average):null,p95FrameMs:ranked[Math.floor(ranked.length*.95)]??null,
   longTasks,storageWrites:writes.length,storageCharacters:writes.reduce((total,write)=>total+write.characters,0),
   storageWriteMs:writes.reduce((total,write)=>total+write.ms,0),serializationMs:serializations.reduce((sum,ms)=>sum+ms,0),
   domContentLoadedMs:load.domContentLoadedEventEnd,
   scriptTransferBytes:performance.getEntriesByType('resource').filter(x=>x.initiatorType==='script').reduce((sum,x)=>sum+x.transferSize,0)};
 });
 const diff=name=>after[name]-before[name];
 console.log('ARK_PERF',JSON.stringify({...data,fieldOpenMs,layoutCount:diff('LayoutCount'),layoutMs:diff('LayoutDuration')*1000,
  scriptMs:diff('ScriptDuration')*1000,jsHeapStart:before.JSHeapUsedSize,jsHeapEnd:after.JSHeapUsedSize}));
});

test('sample repeated facility job and surveillance transitions',async({page})=>{
 test.skip(!process.env.ARK_PERF,'Opt-in production performance recording');
 const s=beginGame('engineer','generator');
 Object.assign(s,{day:7,tutorialStep:9,ap:0,encounters:3,
  onboardingSeen:['first-sortie','field-map','first-capture','base-work','cctv','night-controls']});
 s.facilities.cctv=true;
 s.animals=[makeAnimal('rabbit',1)];
 recruitCrew(s,'deer','RECORD-PERF');
 await page.setViewportSize({width:1366,height:768});
 await page.addInitScript(s=>{
  localStorage.setItem('last-enclosure-ark-v10',JSON.stringify(s));
  const sample=window.arkFacilitySample={frames:[],long:[]};
  new PerformanceObserver(list=>sample.long.push(...list.getEntries().map(entry=>entry.duration))).observe({type:'longtask',buffered:true});
  let previous;
  function frame(now){if(previous!==undefined)sample.frames.push(now-previous);previous=now;requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
 },s);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 const counters=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
 await page.goto('/');
 const floor=page.getByRole('region',{name:'시설 운영 지도'});
 await expect(floor.getByRole('button',{name:'서기관 위치'})).toBeVisible();
 const before=await counters();
 await page.evaluate(()=>{window.arkFacilitySample.frames.length=0;window.arkFacilitySample.long.length=0});
 await floor.getByRole('button',{name:'서기관 위치'}).click();
 await floor.getByRole('button',{name:'격리실 1 · 흰 토끼',exact:true}).click();
 await floor.getByRole('button',{name:/^행동 관찰/}).click();
 await floor.getByRole('button',{name:'업무 완료까지'}).click();
 for(let i=0;i<4;i++){
  await page.getByRole('button',{name:'CCTV',exact:true}).click();
  await expect(page.locator('.v10-main')).toHaveAttribute('data-page','cctv');
  await page.getByRole('button',{name:'중앙',exact:true}).click();
  await expect(floor.getByRole('button',{name:'전력망'})).toBeVisible();
 }
 const after=await counters();
 const stats=await page.evaluate(()=>{
  const {frames,long}=window.arkFacilitySample;
  const durations=frames.slice(1).sort((a,b)=>a-b);
  return {fps:Math.round(1000*durations.length/durations.reduce((a,b)=>a+b,0)),
   p95:durations[Math.floor(durations.length*.95)],longTasks:long.length};
 });
 console.log('ARK_FACILITY_PERF',JSON.stringify({...stats,scriptMs:(after.ScriptDuration-before.ScriptDuration)*1000,
  layouts:after.LayoutCount-before.LayoutCount,layoutMs:(after.LayoutDuration-before.LayoutDuration)*1000,
  heapStart:before.JSHeapUsedSize,heapEnd:after.JSHeapUsedSize}));
});
