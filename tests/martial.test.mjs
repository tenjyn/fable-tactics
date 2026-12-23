import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as engine from '../src/playtest/martial-engine.mjs';
import {MARTIAL_CLASSES,MARTIAL_SPECS,skillSpec} from '../src/playtest/martial-skills.mjs';
import {matrix} from './martial-matrix.mjs';
const win={};new Function('window',readFileSync(new URL('../class-data.js',import.meta.url),'utf8'))(win);const data=win.FABLE_DATA;
const {createBattle,applyCommand,legalCommands,getActor,getGeometry,makeReplay,replay,chooseAI}=engine;
const board={shape:'hex',options:{radius:3}},g=getGeometry({board:{...board,obstacles:[],terrain:[]}}),center=g.centerHex(),near=g.hexNeighbors(center.x,center.y);
const cfg=(name,enemy='Knight',extra={})=>({seed:'martial-fixture',board,units:[{id:'a',className:name,team:'ally',pos:center},{id:'b',className:enemy,team:'enemy',pos:near[0]},{id:'c',className:'Knight',team:'ally',pos:near[2]}],objective:{type:'rout',roundLimit:30},...extra});
const turn=(s,id)=>{for(let i=0;i<15&&!s.outcome&&getActor(s).id!==id;i++)s=applyCommand(s,{actor:getActor(s).id,type:'end'});assert.equal(getActor(s).id,id);return s;};
const act=(s,type,extra={})=>applyCommand(s,{actor:getActor(s).id,type,...extra});
const unit=(s,id)=>s.units.find(x=>x.id===id);
const status=(s,id,n)=>unit(s,id).statuses.some(x=>x.name===n);
test('all martial source skills explicitly implemented or deferred, and all enabled assignments execute',()=>{
 const names=MARTIAL_CLASSES,unique=new Set(),executed=new Set(),deferred=new Set();let fixtures=0;
 assert.equal(names.length,18);
 for(const n of names){const c=data.CLASS_DATABASE.find(x=>x.name===n);assert.ok(c);
  for(const skill of c.startingSkills){unique.add(skill);if(!skillSpec(skill,data.SKILL_DATA)){assert.ok(MARTIAL_SPECS[skill]?.deferred);deferred.add(skill);continue;}
   const setup=cfg(n,'Knight',{seed:'skill-'+n+'-'+skill});let s=turn(createBattle(setup,data),'a');
   const cmd=legalCommands(s).find(x=>x.type==='skill'&&x.skill===skill);assert.ok(cmd,n+' '+skill);
   const next=applyCommand(s,cmd);assert.ok(next.events.some(x=>x.type==='action'&&x.command?.skill===skill));
   const live=next.units.filter(u=>u.hp);assert.equal(new Set(live.map(u=>u.pos.x+','+u.pos.y)).size,live.length);
   assert.ok(next.units.every(u=>u.hp>=0&&u.hp<=u.stats.maxHp&&u.ep>=0&&u.ep<=u.epMax&&u.movLeft>=0&&u.movLeft<=u.mov));
   fixtures++;executed.add(skill);
  }
 }
 assert.equal(unique.size,53);assert.equal(executed.size,50);assert.equal(fixtures,51);assert.deepEqual([...deferred].sort(),['Fade Step','Naval Tactics','Trap Sense']);
});
test('Parry is consumed on melee strike, no nested retaliation',()=>{
 let s=turn(createBattle(cfg('Knight','Fighter'),data),'a');s=act(s,'skill',{skill:'Parry'});s=act(s,'end');s=turn(s,'b');const hp=unit(s,'a').hp,enemyHP=unit(s,'b').hp;
 s=act(s,'strike',{target:'a'});assert.equal(unit(s,'a').hp,hp);assert.ok(unit(s,'b').hp<enemyHP);assert.ok(!status(s,'a','Parry'));assert.equal(s.events.filter(x=>x.type==='parry').length,1);
});
test('Disarm prohibits weapon strikes but permits nonweapon actions',()=>{
 let s=turn(createBattle(cfg('Pirate','Fighter'),data),'a');s=act(s,'skill',{skill:'Disarm',target:'b'});assert.ok(status(s,'b','Disarm'));s=act(s,'end');s=turn(s,'b');
 assert.throws(()=>act(s,'strike',{target:'a'}));assert.throws(()=>act(s,'skill',{skill:'Power Strike',target:'a'}));assert.ok(legalCommands(s).some(c=>c.type==='defend'));
});
test('Shield Wall prevents forced displacement; Arcane Slash moves unprotected target',()=>{
 let s=turn(createBattle(cfg('Spellblade','Knight'),data),'a');const p=JSON.stringify(unit(s,'b').pos);s=act(s,'skill',{skill:'Arcane Slash',target:'b'});assert.notEqual(JSON.stringify(unit(s,'b').pos),p);
 s=turn(createBattle(cfg('Spellblade','Knight'),data),'a');unit(s,'b').statuses.push({name:'Shield Wall',left:1,applied:0});s=act(s,'skill',{skill:'Arcane Slash',target:'b'});assert.equal(JSON.stringify(unit(s,'b').pos),p);
});
test('Tactical Rally grants one AP to the next allied activation',()=>{
 let s=turn(createBattle(cfg('Brigadier','Fighter'),data),'a');s=act(s,'skill',{skill:'Tactical Rally'});assert.ok(status(s,'c','AP Gift'));s=turn(s,'c');assert.equal(unit(s,'c').ap,3);
});
test('Slipstream uses movement budget but does not provoke engagement',()=>{
 let s=turn(createBattle(cfg('Scout','Fighter'),data),'a');unit(s,'b').ep=1;
 const cmd=legalCommands(s).find(c=>c.skill==='Slipstream Step'&&g.dist(c.to,unit(s,'b').pos)>1);
 assert.ok(cmd);const next=applyCommand(s,cmd);assert.equal(unit(next,'b').ep,1);assert.ok(unit(next,'a').movLeft<unit(s,'a').movLeft);
});
test('straight line strikes hit multiple enemies without friendly fire or extra damaging actions',()=>{
 const p2=g.hexNeighbors(near[0].x,near[0].y)[0],p3=g.hexNeighbors(p2.x,p2.y)[0];
 const setup=cfg('Pirate','Fighter');setup.units.push({id:'d',className:'Fighter',team:'enemy',pos:p2},{id:'e',className:'Knight',team:'ally',pos:p3});
 let s=turn(createBattle(setup,data),'a');s=act(s,'skill',{skill:'Broadside',target:'b'});
 assert.ok(s.events.some(x=>x.label==='Broadside'&&x.to==='b'));assert.ok(s.events.some(x=>x.label==='Broadside'&&x.to==='d'));assert.ok(!s.events.some(x=>x.label==='Broadside'&&x.to==='e'));
 assert.equal(unit(s,'a').attacksThisRound,1);
});
test('martial replay is isolated and rejects older ruleset versions',()=>{
 const setup=cfg('Fighter');let s=createBattle(setup,data),cmd=[];for(let i=0;i<8&&!s.outcome;i++){const c=chooseAI(s);s=applyCommand(s,c);cmd.push(c);}
 const r=makeReplay(setup,cmd,data);assert.equal(r.version,'0.1-martial.1');assert.deepEqual(replay(r,data),s);assert.throws(()=>replay({...r,version:'0.1-playtest.1'},data));
});
test('306 mirrored individual martial balance encounters',()=>{
 const r=matrix(engine,data,MARTIAL_CLASSES);assert.equal(r.matches,306);assert.deepEqual(r.errors,[]);assert.equal(r.replays,10);
 assert.ok(Object.values(r.counts).every(x=>x.wins+x.losses+x.draws===34));
 console.log(JSON.stringify({martialMatches:r.matches,replays:r.replays,counts:r.counts,skillUses:r.skillUses}));
});
