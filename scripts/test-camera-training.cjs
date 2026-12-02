const assert=require('node:assert/strict'),fs=require('fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {beginGame}=require('../src/lib/game-v10.ts');
const {isCctvOperational,restoreCctvPower,applyCctvBattery}=require('../src/lib/security.ts');
const {recruitCrew,prepareMedicPractice,completeMedicPractice,medicPracticeStage}=require('../src/lib/crew.ts');
const s=beginGame('medic','generator');s.day=6;s.tutorialStep=9;s.facilities.cctv=true;s.eve=0;
for(const [power,online] of [[0,false],[19,false],[20,false],[21,true],[100,true]]){s.power=power;assert.equal(isCctvOperational(s),online,`CCTV power boundary ${power}`)}
s.power=20;s.security.cctvOfflineUntilDay=s.day;s.electricCells=1;
assert.equal(restoreCctvPower(s),s);const powered=applyCctvBattery(s);assert.equal(powered.power,50);assert.equal(powered.electricCells,0);assert.equal(powered.ap,s.ap);
const live=restoreCctvPower(powered);assert.equal(live.power,47);assert.equal(live.eve,0);assert.equal(isCctvOperational(live),true);assert.equal(restoreCctvPower(live),live);assert.equal(applyCctvBattery({...s,electricCells:0}).electricCells,0);
const training=beginGame('medic','generator');training.headquarters.transferred.push('rabbit');recruitCrew(training,'rabbit','TEST-MEDIC');training.ap=0;training.food=0;training.medicine=0;
const prepared=prepareMedicPractice(training);assert.equal(prepared.ap,3);assert.equal(prepared.food,2);assert.equal(prepared.medicine,1);assert.equal(prepareMedicPractice(prepared),prepared);
assert.equal(completeMedicPractice(prepared),prepared);assert.equal(medicPracticeStage(prepared),'talk');
const member=prepared.crew.members[0];member.lastSpokenDay=prepared.day;assert.equal(medicPracticeStage(prepared),'medical');member.lastCareDay=prepared.day;assert.equal(medicPracticeStage(prepared),'counsel');member.lastCounselDay=prepared.day;
Object.assign(prepared,{power:6,eve:13,mind:29,stamina:21,infection:35,threat:60,facility:45});const complete=completeMedicPractice(prepared);
assert.deepEqual([complete.power,complete.eve,complete.mind,complete.stamina,complete.facility],[100,100,100,100,100]);assert.deepEqual([complete.infection,complete.threat],[0,0]);assert.equal(complete.ap,4);assert.equal(complete.food,prepared.food);assert.equal(complete.medicine,prepared.medicine);assert.equal(completeMedicPractice(complete),complete);
console.log('PASS CCTV 20% boundary, local battery/reconnect, practiced staff actions and one-time tutorial resource reset');
