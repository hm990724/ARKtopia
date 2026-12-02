const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,filename);
const game=require('../src/lib/game-v10.ts');
const saves=require('../src/lib/game-save.ts');
const crew=require('../src/lib/crew.ts');
const combat=require('../src/lib/field-combat.ts');
const {parsePreferences}=require('../src/lib/game-preferences.ts');

const base=game.beginGame('medic','generator');
Object.assign(base,{day:6,tutorialStep:9});
assert.equal(saves.decodeSave(JSON.stringify(base)).day,6);
assert.equal(saves.decodeSave(saves.encodeSave(base)).day,6);
assert.throws(()=>saves.decodeSave('{"game":"ARKtopia","version":99}'));
assert.throws(()=>saves.decodeSave('{"animals":[],"day":15}'));
const store=new Map([[saves.SAVE_KEY,'{damage'],[saves.BACKUP_SAVE_KEY,saves.encodeSave(base)]]);
const recovered=saves.readGameSave({getItem:key=>store.get(key)??null});
assert.equal(recovered.state.day,6);assert.match(recovered.notice,/복구/);
store.delete(saves.SAVE_KEY);
assert.equal(saves.readGameSave({getItem:key=>store.get(key)??null}).state,null);

const ordinary=game.startRun(base,'garden',['flashlight'],null,true);
const moved=structuredClone(ordinary);
moved.field.steps++;
assert.equal(saves.canDeferSave(ordinary,moved),true);
moved.scrap++;
assert.equal(saves.canDeferSave(ordinary,moved),false);
moved.scrap--;
moved.pending='fox';
assert.equal(saves.canDeferSave(ordinary,moved),false);

const prefs=parsePreferences('{"quality":"low","shake":false,"volume":{"master":700,"effects":-5}}');
assert.deepEqual([prefs.quality,prefs.shake,prefs.volume.master,prefs.volume.effects],['low',false,100,0]);
assert.equal(parsePreferences('{"volume":{"master":"sound"}}').volume.master,0);

crew.recruitCrew(base,'rabbit','MEDIC-TEST');
crew.recruitCrew(base,'deer','ARCHIVE-TEST');
const field=game.startRun(base,'garden',['medkit'],['deer','rabbit'],true);
field.field.combat={...combat.newFieldCombat(4),intent:'lunge',obscured:true};
const analyzed=combat.resolveCombat(field,'analyze');
assert.equal(analyzed.field.combat.round,field.field.combat.round);
assert.equal(analyzed.stamina,field.stamina-3);
assert.equal(analyzed.eve,field.eve);
assert.match(combat.fieldEnemyClue(analyzed.field.combat,analyzed),/돌진/);
assert.equal(combat.resolveCombat(analyzed,'analyze'),analyzed);
assert.equal(combat.combatResearch(analyzed,5),1);
const wounded=structuredClone(field);
wounded.crew.members.forEach(member=>member.hp=0);
assert.ok(combat.combatBlock(wounded,'support'));
assert.ok(combat.combatBlock(wounded,'analyze'));

const rescued=structuredClone(field);
rescued.field.combat=null;
rescued.crew.members.find(member=>member.id==='deer').hp=35;
const treated=game.useFieldMedkit(rescued,'deer');
assert.equal(treated.crew.members.find(member=>member.id==='deer').hp,65);
assert.equal(game.useFieldMedkit(treated,'deer'),treated);
rescued.pending='fox';rescued.pendingCage=true;rescued.fieldGoodwill={fox:2};
assert.equal(game.canAssistTransport(rescued),true);
const assisted=game.startAssistedTransport(rescued);
assert.equal(assisted.run.medkitUsed,true);
assert.equal(game.startAssistedTransport(assisted),assisted);
assert.equal(game.rescueChoice(assisted,'secure',0,1,game.ASSISTED_TRANSPORT_QUALITY).animals.some(animal=>animal.id==='fox'),true);
console.log('PASS legacy and versioned saves, corruption recovery, immediate checkpoints, audio preferences, combat analysis, injured crew restrictions, and medic transfer');
