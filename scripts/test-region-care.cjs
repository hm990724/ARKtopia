const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const g=require('../src/lib/game-v10.ts'),field=require('../src/lib/tactical-field.ts'),sim=require('../src/lib/sim.ts'),care=require('../src/lib/care-interactions.ts'),archive=require('../src/lib/specimen-archive.ts'),security=require('../src/lib/security.ts');
const {newHunt,performHuntAction,huntTutorialGuide}=require('../src/lib/hidden-hunt.ts');
for(let seed=0;seed<100;seed++){
 let hunt=newHunt('rabbit',seed,true);
 assert.equal(huntTutorialGuide(hunt).target,'hunt-listen');
 hunt=performHuntAction(hunt,{type:'wait'}).state;
 const trail=huntTutorialGuide(hunt);assert.equal(trail.target,'hunt-trail');
 hunt=performHuntAction(hunt,{type:'search',cell:trail.cell}).state;
 const escape=huntTutorialGuide(hunt);assert.equal(escape.target,'hunt-escape');
 assert.deepEqual(huntTutorialGuide(JSON.parse(JSON.stringify(hunt))),escape);
 hunt=performHuntAction(hunt,{type:'search',cell:escape.cell}).state;
 const net=huntTutorialGuide(hunt);assert.equal(net.target,'hunt-capture');
 hunt=performHuntAction(hunt,{type:'net',cell:net.cell,method:'net'}).state;
 assert.equal(hunt.outcome,'caught');assert.equal(huntTutorialGuide(hunt),null);
 assert.equal(huntTutorialGuide(newHunt('rabbit',seed,false)),null);
}
console.log('PASS first capture guide follows actual actions and resumes its trail after saving');
for(let seed=0;seed<100;seed++){
 let hunt=performHuntAction(newHunt('rabbit',seed,true),{type:'lesson-start'}).state;
 for(let step=0;step<45&&hunt.outcome==='playing';step++){
  const guide=huntTutorialGuide(hunt);
  if(guide.observe){
   assert.equal(performHuntAction(hunt,{type:'wait'}).state,hunt,'observation pauses the game');
   const continued=performHuntAction(hunt,{type:'lesson-next'}).state;
   assert.equal(continued.turn,hunt.turn);assert.equal(continued.actions,hunt.actions);
   hunt=continued;
  }else hunt=performHuntAction(hunt,{type:guide.mode,cell:guide.cell,method:guide.method,clue:guide.clue}).state;
 }
 assert.equal(hunt.outcome,'caught');assert.equal(hunt.captureMethod,'cage');
 assert.deepEqual(hunt.revealed,[true,true,true]);
}
console.log('PASS complete device lessons pause for observation and finish with an actual cage capture');
assert.equal(field.fieldVision('rail',true,true,3),0);
assert.equal(field.fieldVision('tunnels',true,false),2);
const rail=field.createField(14,'rail');rail.originFragments={[rail.wildlifeIndex]:5};assert.equal(field.acousticBearing(rail,'fragment').kind,'fragment');assert.equal(field.acousticBearing(rail,'exit').kind,'exit');
assert.equal(field.REGION_RULES.conservatory.sporeRate,.30);assert.equal(field.REGION_RULES.garden.sporeRate,.30);assert.equal(field.REGION_RULES.garden.sporeWake,0);
let s=g.beginGame('medic','generator');s.tutorialStep=9;s.day=6;s.food=4;s.ap=4;let animal=sim.makeAnimal('fox',1);animal.hunger=70;animal.hp=75;animal.stress=30;animal.bond=60;s.animals=[animal];
const before=security.escapeRisk(s,animal);let scenario=care.getCareScenario(animal,'feed',s.day);let fed=care.resolveCareChoice(s,'fox','feed',scenario.correct).next;
assert.equal(fed.food,3);assert.equal(fed.animals[0].fedDay,6);assert.ok(security.escapeRisk(fed,fed.animals[0])<before);assert.equal(care.resolveCareChoice(fed,'fox','feed',scenario.correct),null);
scenario=care.getCareScenario(fed.animals[0],'observe',s.day);const bad=care.resolveCareChoice(fed,'fox','observe',(scenario.correct+1)%4).next;assert.equal(bad.animals[0].records,fed.animals[0].records);assert.equal(bad.knowledge,fed.knowledge);
const good=care.resolveCareChoice(fed,'fox','observe',scenario.correct).next;assert.ok(good.animals[0].records>fed.animals[0].records);archive.recordCareResearch(good,'fox');archive.recordCareResearch(good,'fox');archive.recordCareResearch(good,'fox');archive.recordCareResearch(good,'fox');assert.equal(good.archive.careResearch.fox,3);
Object.assign(good.animals[0],{hp:80,bond:80,stress:15,hunger:20,sickness:0,contamination:0,mutated:false,awakened:false});assert.deepEqual(g.welfareYield(good),{count:1,knowledge:2,mind:2});good.animals[0].hunger=90;assert.equal(g.welfareYield(good).count,0);
const hand={...animal,hunger:20};sim.nightlyAnimalCondition(hand,true,90,0,true);assert.equal(hand.hunger,20+sim.SPECIES_CARE.fox.hunger);
console.log('PASS region visibility, acoustic tracking, ration accounting, care outcomes and living sanctuary yield');

let sortie=g.startRun(g.beginGame('medic','generator'),'garden',['flashlight','filter'],null,true);
sortie.tutorialStep=2;
const [rabbitCell]=Object.keys(sortie.field.wildlifeSpecies).map(Number);
assert.deepEqual(Object.values(sortie.field.wildlifeSpecies),['rabbit']);
assert.equal(sortie.field.width,10);
assert.equal(field.fieldHeight(sortie.field),8);
function reach(state,destination){
 const map=state.field,width=map.width,queue=[map.position],prev=new Map([[map.position,map.position]]);
 for(let i=0;i<queue.length&&!prev.has(destination);i++){
  for(const next of [queue[i]+1,queue[i]+width,queue[i]-1,queue[i]-width]){
   if(prev.has(next)||!field.adjacentField(queue[i],next,width,map.tiles.length)||!['empty','track','animal'].includes(map.tiles[next]))continue;
   prev.set(next,queue[i]);queue.push(next);
  }
 }
 assert.ok(prev.has(destination),'scripted encounter must be reachable');
 const path=[];
 for(let at=destination;at!==map.position;at=prev.get(at))path.unshift(at);
 for(const at of path)state=g.moveField(state,at,'quiet');
 return state;
}
sortie=reach(sortie,rabbitCell);
assert.equal(sortie.capture.species,'rabbit');
assert.equal(sortie.capture.hunt.tutorial,true);
const abandoned=g.abandonTacticalCapture(sortie);
assert.equal(abandoned.capture,null);
assert.deepEqual(field.remainingWildlife(abandoned.field),[rabbitCell]);
assert.equal(abandoned.run.captures?.length??0,0);
const backtrack=g.moveField(abandoned,abandoned.field.previousPosition,'quiet');
const reentered=g.moveField(backtrack,rabbitCell,'quiet');
assert.equal(reentered.capture?.hunt?.tutorial,true);
let threshold=g.performVeiledHunt(sortie,{type:'wait'});
threshold=g.performVeiledHunt(threshold,{type:'wait'});
threshold=g.performVeiledHunt(threshold,{type:'search',cell:threshold.capture.hunt.position});
assert.equal(threshold.capture.hunt.revealed[0],true);
const actions=sortie.capture.hunt.actions;
for(let i=0;i<actions;i++)sortie=g.performVeiledHunt(sortie,{type:'wait'});
assert.equal(sortie.capture.hunt.outcome,'escaped');
assert.equal(sortie.pending,null);
const assisted=g.assistTrainingCapture(g.loadGame(JSON.parse(JSON.stringify(sortie))));
assert.equal(assisted.pending,'rabbit');
assert.equal(assisted.capture,null);
assert.equal(assisted.run.captureAssistUsed,true);
assert.equal(g.assistTrainingCapture(assisted),assisted);
sortie=g.retryTrainingHunt(sortie);
assert.equal(sortie.capture.hunt.outcome,'playing');
assert.equal(sortie.capture.hunt.actions,actions);
const target=sortie.capture.hunt.position;
sortie=g.performVeiledHunt(sortie,{type:'search',cell:target});
assert.equal(sortie.capture.hunt.lastSearch.found,true);
assert.equal(sortie.pending,null);
sortie=g.performVeiledHunt(sortie,{type:'net',cell:target,aim:0});
assert.equal(sortie.pending,'rabbit');
sortie=g.rescueChoice(sortie,'secure',0,1,1);
assert.deepEqual(sortie.run.captures,[{id:'rabbit',result:'secured'}]);
assert.equal(field.remainingWildlife(sortie.field).length,0);
const later=g.beginGame('medic','generator');
later.day=5;later.tutorialStep=9;
const expedition=g.startRun(later,'garden',[],null,true);
assert.equal(expedition.field.width,12);
assert.equal(field.fieldHeight(expedition.field),10);
assert.ok(new Set(Object.values(expedition.field.wildlifeSpecies)).size>=2);
console.log('PASS rabbit-only first sortie requires a real capture, supports retry and leaves later multi-species routes intact');

const data=require('../src/lib/field-events.ts');
assert.equal(data.fieldEvents.length,24);
assert.equal(new Set(data.fieldEvents.map(event=>event.id)).size,24);
assert.equal(new Set(data.fieldEvents.map(event=>event.passLabel)).size,24);
assert.equal(new Set(data.fieldEvents.flatMap(event=>event.options.map(option=>option.motion))).size,20);
assert.ok(data.fieldEvents.every(event=>[event.art,...event.options.map(option=>option.resultArt)].filter(Boolean)
 .every(art=>!art.includes('/cinematics/origin-zero/'))),'free exploration uses environmental art');
const supplies=structuredClone(expedition);
supplies.stamina=60;supplies.field.pressure=50;supplies.field.noise=45;
const stride=structuredClone(expedition);
const strideCell=stride.field.position+1;
stride.field.tiles[strideCell]='empty';
const [quiet,walk,run]=['quiet','normal','fast'].map(pace=>g.moveField(stride,strideCell,pace));
assert.equal(quiet.stamina,expedition.stamina);
assert.equal(walk.stamina,expedition.stamina);
assert.equal(run.stamina,expedition.stamina-1);
assert.deepEqual([quiet,walk,run].map(result=>result.field.staminaRemainder),[1,2,1]);
assert.ok(quiet.field.pressure<walk.field.pressure&&walk.field.pressure<run.field.pressure);
assert.ok(quiet.field.noise<walk.field.noise&&walk.field.noise<run.field.noise);
const restored=g.consumeFieldSupply(supplies,'stimulant');
assert.equal(restored.stamina,84);
assert.equal(g.consumeFieldSupply(restored,'stimulant'),restored);
const masked=g.consumeFieldSupply(restored,'masker');
assert.equal(masked.field.pressure,26);
assert.equal(masked.field.noise,23);
for(const event of data.fieldEvents){
 const staged=structuredClone(supplies);
 staged.field.choice={...event,eventId:event.id,reward:0,danger:0};
 for(const [index,option] of event.options.entries()){
  const resolved=g.resolveFieldChoice(staged,index,0);
  assert.equal(resolved.field.choice,null);
  assert.equal(resolved.run.choices.at(-1).action,option.label);
  assert.ok(resolved.run.choices.at(-1).result.startsWith(option.result));
  const expectedClueGain=(option.effect.clues??0)+(option.risk?.effect.clues??0);
  assert.equal(resolved.field.clues,staged.field.clues+expectedClueGain);
  assert.equal(g.resolveFieldChoice(resolved,index,0),resolved);
 }
 const passed=g.resolveFieldChoice(staged,'leave',0);
 assert.equal(passed.run.choices.at(-1).action,event.passLabel);
 assert.equal(passed.clues,staged.clues);
}
const supplyEvent=data.fieldEventById('decoy-box');
supplies.field.choice={...supplyEvent,reward:0,danger:0,eventId:supplyEvent.id};
const pastCache=structuredClone(supplies);
pastCache.field.position=pastCache.field.origin+2;
pastCache.field.visited.push(pastCache.field.position);
pastCache.field.tiles[pastCache.field.origin+3]='empty';
const skipped=g.resolveFieldChoice(pastCache,'leave',1);
assert.equal(skipped.field.tiles[pastCache.field.position],'cache');
assert.equal(skipped.parts,pastCache.parts);
const returned=g.moveField(g.moveField(skipped,pastCache.field.origin+3,'quiet'),pastCache.field.position,'quiet');
assert.equal(returned.field.choice.eventId,'decoy-box');
assert.equal(g.resolveFieldChoice(returned,0,1).field.tiles[pastCache.field.position],'empty');
assert.equal(g.resolveFieldChoice(supplies,0,1).field.pressure,34);
assert.equal(g.resolveFieldChoice(supplies,1,0).field.pressure,72);
const looted=g.resolveFieldChoice(supplies,1,1);
assert.equal(looted.parts,supplies.parts+2);
assert.equal(g.leaveField(looted,'정상 귀환').lastFieldSummary.rewards.parts,2);
assert.equal(g.leaveField(looted).lastFieldSummary.rewards.parts,0);
for(const region of Object.keys(field.REGION_RULES)){
 for(let sortie=0;sortie<8;sortie++){
  const map=field.createField(10+sortie,region,sortie,false,3,true);
  const width=field.fieldWidth(map);
  const caches=map.tiles.flatMap((tile,i)=>tile==='cache'?[i]:[]);
  const signals=map.tiles.flatMap((tile,i)=>tile==='signal'?[i]:[]);
  const distance=(a,b)=>Math.abs(a%width-b%width)+Math.abs(Math.floor(a/width)-Math.floor(b/width));
  assert.ok(caches.length>=3&&caches.length<=7,`${region} should limit caches, got ${caches.length}`);
  assert.ok(signals.length>caches.length,`${region} should have more signals than caches, got ${signals.length}/${caches.length}`);
  assert.ok(signals.some(i=>distance(i,map.origin)<=5),`${region} should have a signal near the entry`);
  const sites=[...caches,...signals];
  assert.ok(sites.every((a,i)=>sites.slice(i+1).every(b=>distance(a,b)>=3)),`${region} sites overlap`);
 }
}
assert.equal(field.createField(1,'garden',0,true,1,true).tiles.filter(tile=>tile==='cache').length,1);
console.log('PASS open routes have fewer caches, more landmarks, and spaced sites across every region');
const wildlife=field.createField(6,'garden',0,false,1,true);
wildlife.tiles.fill('wall');
const w=field.fieldWidth(wildlife), cells=[3*w+5,3*w+6,4*w+5,4*w+6];
for(const cell of cells)wildlife.tiles[cell]='empty';
wildlife.position=0;wildlife.origin=0;wildlife.wildlifeIndex=cells[0];wildlife.tiles[cells[0]]='animal';wildlife.wildlifeSpecies={[cells[0]]:'rabbit'};
for(let i=0;i<8;i++)field.advanceFieldWildlife(wildlife);
const liveCell=field.remainingWildlife(wildlife)[0];
const steps=wildlife.wildlifeTrails[liveCell];
assert.equal(wildlife.wildlifeSpecies[liveCell],'rabbit');
assert.equal(steps.length,5);
assert.ok(steps.every((step,i)=>step.next===(steps[i+1]?.cell??liveCell)));
const roaming={...structuredClone(expedition),field:structuredClone(wildlife)};
roaming.field.position=w+1;roaming.field.origin=0;
roaming.field.threat=null;
const walkingLoop=[w+1,w+2,2*w+2,2*w+1];
walkingLoop.forEach(cell=>roaming.field.tiles[cell]='empty');
let walked=roaming;
for(let i=1;i<=40;i++){
 const previous=walked.field.wildlifeIndex;
 walked=g.moveField(walked,walkingLoop[i%4],'normal');
 assert.notEqual(walked.field.wildlifeIndex,previous);
}
assert.equal(walked.stamina,roaming.stamina-20);
assert.equal(walked.field.wildlifeTurn,roaming.field.wildlifeTurn+40);
assert.equal(walked.field.wildlifeTrails[walked.field.wildlifeIndex].length,5);
const nearbyLandmark=expedition.field.tiles.findIndex((tile,cell)=>tile==='signal'
 && Math.abs(cell%expedition.field.width-expedition.field.position%expedition.field.width)
 +Math.abs(Math.floor(cell/expedition.field.width)-Math.floor(expedition.field.position/expedition.field.width))<=5);
assert.notEqual(nearbyLandmark,-1);
const landmark=structuredClone(expedition);
landmark.field.position=[nearbyLandmark-1,nearbyLandmark+1,nearbyLandmark-landmark.field.width,nearbyLandmark+landmark.field.width]
 .find(cell=>field.adjacentField(cell,nearbyLandmark,landmark.field.width,landmark.field.tiles.length)&&landmark.field.tiles[cell]!=='wall');
const visit=g.moveField(landmark,nearbyLandmark);
assert.equal(visit.field.choice.eventId,data.fieldSiteEvent('signal',landmark.day,landmark.field.sortie??0,nearbyLandmark).id);
console.log('PASS field event alternatives, one-use supplies, saved EVE assist and five connected wildlife tracks');

// Autonomous spread from turn five, at 50% per eligible turn, at most one new cell.
const patch=field.createField(8,'garden');assert.equal(field.fieldHeight(patch),8);patch.tiles.fill('empty');patch.position=0;patch.tiles[35]='hazard';assert.equal(field.advanceSporeSpread(patch,()=>.3),null);assert.notEqual(field.advanceSporeSpread(patch,()=>.29),null);assert.equal(patch.sporeSpread.cells.length,1);console.log('PASS expanded field and autonomous spore spread');

// Independent colonies, regional escalation and coverage limits.
for(const [region,rule] of Object.entries(field.REGION_RULES)){const f=field.createField(8,region);f.tiles.fill('empty');f.origin=0;f.position=1;f.exitIndex=f.tiles.length-1;f.tiles[f.exitIndex]='exit';const w=field.fieldWidth(f);f.tiles[w+2]='hazard';f.tiles[w*(field.fieldHeight(f)-2)+w-3]='hazard';f.tiles[w+3]='wall';f.sporeSpread={turn:4,active:[],cells:[]};field.advanceSporeSpread(f,()=>0);assert.equal(f.sporeSpread.lastGrowth.length,rule.sporeGrowth*2);for(let i=0;i<100;i++)field.advanceSporeSpread(f,()=>0);assert.ok(!f.sporeSpread.cells.includes(f.origin));assert.ok(!f.sporeSpread.cells.includes(f.exitIndex));assert.ok(!f.sporeSpread.cells.includes(w+3));assert.equal(new Set(f.sporeSpread.cells).size,f.sporeSpread.cells.length);assert.ok(f.sporeSpread.cells.length+2<=Math.floor((f.tiles.length-3)*rule.sporeCap));}console.log('PASS independent regional spore colonies and protected exits');
