import {buildRegistry,getCombatProfiles} from '../src/characters/registry.mjs';
import {createCharacter,adjustXP,planAdvancement,inspectCharacter,toPartyUnit,parseRoster,serializeRoster,previewLevel} from '../src/characters/progression.mjs';
import {createGrid} from '../src/combat/grid.mjs';
import {TERRAIN,normalizeBuilderTerrainId,sanitizeTerrainId} from '../src/combat/terrain.mjs';
import {createPathfinding} from '../src/combat/pathfinding.mjs';
import {createRules} from '../src/combat/combat-state.mjs';
import {performAiTurn} from '../src/combat/ai.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createSession,createSave,parseSave,SAVE_KEY} from '../src/core/session.mjs';
import {normalizeParty,normalizeMap,escapeHtml,PARTY_KEY,ENCOUNTER_KEY,MAP_KEY} from '../src/core/contracts.mjs';
import {calculateDamage,compareInitiative,nextInitiative} from '../src/combat/rules.mjs';
import {CLASS_DATA} from '../data/class-progression.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const win={addEventListener(){},setTimeout:()=>1};
new Function('window',read('class-data.js'))(win);
const known=win.FABLE_DATA.CLASS_DATABASE.map(c=>c.name);
test('class data preserved',()=>{
 assert.equal(known.length,57);assert.equal(CLASS_DATA.length,43);
 assert.equal(CLASS_DATA.reduce((n,c)=>n+c.advanced.length,0),78);
 assert.equal(CLASS_DATA.reduce((n,c)=>n+c.advanced.reduce((m,a)=>m+a.specialties.length,0),0),157);
});
test('seeded state, undo/redo and versioned save',()=>{
 const a=createSession('same'),b=createSession('same');
 assert.equal(a.newId(),b.newId());assert.equal(a.random(),b.random());
 const clock=a.clock(),next=a.random();a.restoreClock(clock);assert.equal(a.random(),next);
 a.checkpoint({n:1});a.checkpoint({n:2});assert.equal(a.undo().n,1);assert.equal(a.redo().n,2);
 assert.equal(parseSave(JSON.stringify(createSave({n:3}))).n,3);assert.throws(()=>parseSave({version:2}));
});
test('legacy party, encounter, map and escaping',()=>{
 assert.equal(normalizeParty({allies:[{tpl:'knight'}],enemies:[]},known).allies[0].tpl,'Knight');
 assert.equal(normalizeParty({units:[{clazz:'Knight',team:'enemy',level:3}]},known).enemies[0].level,3);
 assert.throws(()=>normalizeParty({allies:[{tpl:'bogus'}],enemies:[]},known));
 assert.equal(normalizeMap({tiles:[['forest']],grid:{width:2,height:2},defaultTerrainId:'water'}).tiles[1][1],'water');
 assert.throws(()=>normalizeMap({tiles:[]}));assert.equal(escapeHtml('<x>'),'&lt;x&gt;');
});
test('active entry points and JavaScript syntax',()=>{
 for(const p of ['index.html','start.html','combat-sim.html','quickstart.html','selector.html','game-setup.html','board-builder.html','unit-icons.html','class-compendium.html','character-workshop.html']){
  const html=read(p);
  for(const m of html.matchAll(/<(?:a|script|link)\b[^>]*\b(?:href|src)="([^"#]+)"/g)){
   const url=m[1];if(/^[a-z]+:|^\/\/|\$\{/.test(url))continue;
   assert.ok(existsSync(new URL(url.split(/[?#]/)[0],root)),p+' missing '+url);
  }
  for(const m of html.matchAll(/<script(?: type="module")?>\s*([\s\S]*?)<\/script>/g))new Function('"use strict";\n'+m[1].replace(/^import .*;\n/gm,''));
 }
 for(const p of ['src/combat/runtime.mjs','src/combat/rules.mjs','src/core/engine.mjs','src/core/session.mjs','src/core/contracts.mjs','src/characters/compendium.mjs','data/class-progression.mjs','class-data.js']){
  const r=spawnSync(process.execPath,['--check',fileURLToPath(new URL(p,root))],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 }
 for(const p of ['combat-sim.html','quickstart.html'])assert.ok(read(p).includes('src/combat/runtime.mjs'));
});
class Elem{
 constructor(){this.style={setProperty(){},getPropertyValue(){return ''}};this.dataset={};this.children=[];this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.events={};this.value='';this.clientWidth=900;this.clientHeight=700;this.step=1;this.attributes={};}
 appendChild(c){this.children.push(c);c.parentElement=this;return c;} append(...c){c.forEach(x=>this.appendChild(x));} prepend(c){this.children.unshift(c);} replaceChildren(...c){this.children=[];this.append(...c);} addEventListener(k,fn){(this.events[k]??=[]).push(fn);} setAttribute(k,v){this.attributes[k]=String(v);} getAttribute(k){return this.attributes[k]??null;} removeAttribute(k){delete this.attributes[k];} querySelectorAll(){return [];} querySelector(){return null;} closest(){return null;} remove(){} scrollIntoView(){} getBoundingClientRect(){return {width:900,height:700,left:0,top:0};}
 set innerHTML(v){this._html=v;this.children=[];}get innerHTML(){return this._html??'';}
}
function harness(mode,path,seed='phase2-smoke'){
 const ids=new Map([...read(path).matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new Elem()]));
 const doc={body:{dataset:{combatMode:mode}},getElementById:id=>ids.get(id)??null,querySelectorAll:()=>[],createElement:()=>new Elem(),createElementNS:()=>new Elem()};
 const alerts=[],store=new Map(),timers=new Map();let seq=0;
 const bindings={getCombatProfiles,createGrid,TERRAIN,normalizeBuilderTerrainId,sanitizeTerrainId,createPathfinding,createRules,performAiTurn,window:win,document:doc,location:{search:'?seed='+encodeURIComponent(seed)},URLSearchParams,Image:class{},setTimeout:fn=>{timers.set(++seq,fn);return seq;},clearTimeout:n=>timers.delete(n),getComputedStyle:()=>({paddingLeft:'0',paddingRight:'0',getPropertyValue:()=>''}),alert:x=>alerts.push(x),confirm:()=>true,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},createSession,createSave,parseSave,SAVE_KEY,normalizeParty,normalizeMap,escapeHtml,PARTY_KEY,ENCOUNTER_KEY,MAP_KEY,calculateDamage,compareInitiative,nextInitiative};
 const runtime=new Function(...Object.keys(bindings),'"use strict";\n'+read('src/combat/runtime.mjs').replace(/^import .*;\n/gm,'')+'\nreturn {G,GRID,session,importParty,applyBuilderMap,startBattle,snapshotBattle,restoreBattle,computeDamage,endTurn,endBattle,render,cancelAI,aiAct,AbilityLib,UnitTemplates,makeUnit,headless:()=>{render=()=>{};log=()=>{};}};')(...Object.values(bindings));
 return {ids,runtime,alerts,timers};
}
for(const [mode,path] of [['advanced','combat-sim.html'],['quickstart','quickstart.html']])test(mode+' simulated DOM lifecycle',()=>{
 const {ids,runtime,alerts}=harness(mode,path);
 assert.ok(ids.get('board').children.length);
 runtime.importParty({allies:[{tpl:'Knight',name:'Knight & friend'}],enemies:[{tpl:'Magician'}]});
 assert.equal(runtime.G.units.length,2);
 runtime.startBattle();assert.equal(runtime.G.phase,'battle');assert.ok(runtime.G.units.every(u=>u.pos));
 const saved=parseSave(createSave(runtime.snapshotBattle()));const damage=runtime.computeDamage(15,8);
 runtime.restoreBattle(saved);assert.equal(runtime.computeDamage(15,8),damage);assert.equal(runtime.G.units[0].name,'Knight & friend');
 runtime.endTurn();assert.equal(runtime.G.phase,'battle');assert.ok(runtime.session.canUndo);
 runtime.endBattle();assert.equal(runtime.G.phase,'ended');assert.equal(ids.get('attackBtn').disabled,true);assert.deepEqual(alerts,[]);
});

test('defeated actor retains initiative anchor and wrap is correct',()=>{
 const unit=(id,spd,dead=false)=>({id,stats:{spd},temp:{},dead});
 const a=unit('a',20),b=unit('b',15,true),c=unit('c',10),d=unit('d',5,true);
 assert.equal(nextInitiative([a,b,c,d],b).actor,c);
 assert.equal(nextInitiative([a,b,c,d],b).wrapped,false);
 assert.equal(nextInitiative([a,b,c,d],d).actor,a);
 assert.equal(nextInitiative([a,b,c,d],d).wrapped,true);
 assert.equal(nextInitiative([b],b).actor,null);
 assert.equal(compareInitiative(unit('a',10),unit('b',10)),-1);
});
test('1000 seeded damage calculations are deterministic and bounded',()=>{
 const a=createSession('phase4'),b=createSession('phase4');
 const draw=s=>(min,max)=>min+Math.floor(s.random()*(max-min+1));
 for(let i=0;i<1000;i++){
  const atk=i%70+1,def=i%83+1,base=Math.max(1,atk-Math.floor(def*0.7));
  const value=calculateDamage(atk,def,draw(a));
  assert.equal(value,calculateDamage(atk,def,draw(b)));
  assert.ok(value>=Math.max(1,base-2)&&value<=base+2);
 }
});
test('autoplay executes bounded seeded combat turns without invalid living units',()=>{
 const run=()=>{
  const {runtime:r,timers,alerts}=harness('advanced','combat-sim.html');
  r.importParty({allies:[{tpl:'Knight'}],enemies:[{tpl:'Magician'}]});
  r.G.auto=true;r.startBattle();
  let turns=0;
  while(r.G.phase==='battle'&&turns<120&&timers.size){
   const [id,fn]=timers.entries().next().value;timers.delete(id);fn();turns++;
   const living=r.G.units.filter(u=>!u.dead);
   assert.equal(new Set(living.map(u=>u.pos.x+','+u.pos.y)).size,living.length);
   assert.ok(r.G.units.every(u=>Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.stats.maxHp));
  }
  assert.ok(turns>0);assert.deepEqual(alerts,[]);r.cancelAI();
  return {turns,phase:r.G.phase,round:r.G.round,units:r.G.units.map(u=>({id:u.id,hp:u.hp,pos:u.pos,dead:u.dead}))};
 };
 assert.deepEqual(run(),run());
});

function runBatch(count,make,classes){
 const results=[],errors=[];let max=0,total=0;const counts={ally:0,enemy:0,draw:0,capped:0,stalled:0};const capCases=[];const seenClasses=new Set();
 for(let i=0;i<count;i++){
  const mode=i%2?'quickstart':'advanced',path=mode==='quickstart'?'quickstart.html':'combat-sim.html';
  const seed='stabilize-'+String.fromCharCode(4096+i);
  try{
   const {runtime:r,timers,alerts}=make(mode,path,seed);r.headless();
   const numA=1+i%4,numE=1+Math.floor(i/4)%4;
   const pick=k=>{const name=classes[(i*13+k*17+Math.floor(i/57)*3)%classes.length];seenClasses.add(name);return {tpl:name};};
   if(i%3===0){const width=5+i%6,height=5+(i*7)%6;const types=['plain','forest','hill','road','swamp'];const tiles=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>types[(x*11+y*7+i)%types.length]));r.applyBuilderMap({grid:{width,height},tiles,defaultTerrainId:'plain'});}
   r.importParty({allies:Array.from({length:numA},(_,k)=>pick(k)),enemies:Array.from({length:numE},(_,k)=>pick(k+5))});
   r.G.auto=true;r.startBattle();r.aiAct();let n=0;
   while(r.G.phase==='battle'&&timers.size&&n<400){const [id,fn]=timers.entries().next().value;timers.delete(id);fn();n++;
    const living=r.G.units.filter(u=>!u.dead);
    if(living.some(u=>!u.pos||!r.GRID.playable.has(u.pos.x+','+u.pos.y))||new Set(living.map(u=>u.pos.x+','+u.pos.y)).size!==living.length||r.G.units.some(u=>!Number.isFinite(u.hp)||u.hp<0||u.hp>u.stats.maxHp))throw Error('Invalid battle state');
   }
   const al=r.G.units.filter(u=>u.team==='ally'&&!u.dead).length,en=r.G.units.filter(u=>u.team==='enemy'&&!u.dead).length;
   const outcome=r.G.phase==='ended'?(al?'ally':en?'enemy':'draw'):n===400?'capped':'stalled';
   counts[outcome]++;max=Math.max(max,n);total+=n;if(alerts.length)throw Error(alerts.join('; '));
   if(outcome==='capped'||outcome==='stalled')capCases.push({i,seed,mode,turns:n,alive:[al,en],classes:r.G.units.map(u=>u.tplKey)});
  }catch(e){errors.push({i,error:String(e)});}
 }
 return {count,counts,errors,classesCovered:seenClasses.size,maxTurns:max,meanTurns:total/count,capCases};
}
test('1000 seeded mixed-party simulations preserve combat invariants',()=>{const make=harness, classes=known;const result=runBatch(1000,make,classes);console.log(JSON.stringify(result));assert.deepEqual(result.errors,[]);assert.equal(result.counts.stalled,0);assert.equal(result.classesCovered,57);});

test('grid shapes, LOS and terrain normalization',()=>{
 const {GRID,setGridShape,hexDistance,hexNeighbors,clearLine,key}=createGrid();
 assert.equal(GRID.playable.size,61);
 assert.ok(setGridShape('parallelogram',{width:20,height:20}));assert.equal(GRID.playable.size,400);
 assert.ok(setGridShape('ring',{radius:4,thickness:1}));assert.ok(GRID.playable.size>0);
 assert.ok(setGridShape('custom',{layout:'###\n###\n###'}));assert.equal(GRID.playable.size,9);
 assert.equal(normalizeBuilderTerrainId('woods'),'forest');assert.equal(normalizeBuilderTerrainId('__proto__'),'plain');
 assert.equal(hexNeighbors(1,1).length,6);
 assert.equal(hexDistance({x:1,y:1},{x:1,y:1}),0);
});
test('cross-mode large board save and blocked placement validation',()=>{
 const {runtime:a}=harness('advanced','combat-sim.html','cross-mode');
 const {runtime:b}=harness('quickstart','quickstart.html','cross-mode');
 a.headless();b.headless();
 a.applyBuilderMap({grid:{width:20,height:20},tiles:Array.from({length:20},()=>Array(20).fill('plain'))});
 a.importParty({allies:[{tpl:'Knight',pos:{x:0,y:0}}],enemies:[{tpl:'Magician',pos:{x:19,y:19}}]});a.startBattle();
 const save=a.snapshotBattle();b.restoreBattle(save);
 assert.equal(b.GRID.shapeOptions.width,20);assert.equal(b.GRID.shapeOptions.height,20);assert.equal(b.GRID.w,a.GRID.w);assert.equal(b.GRID.h,a.GRID.h);assert.deepEqual(b.snapshotBattle(),save);
 const bad=JSON.parse(JSON.stringify(save));bad.grid.obstacles.push('0,0');
 assert.throws(()=>b.restoreBattle(bad));assert.deepEqual(b.snapshotBattle(),save);
});

test('master registry preserves all source classes, stats and path identities',()=>{
 const reg=buildRegistry(win.FABLE_DATA);
 assert.equal(reg.roster.length,58);assert.equal(reg.advanced.length,78);assert.equal(reg.specialties.length,157);assert.equal(reg.skills.length,168);
 assert.equal(reg.roster.filter(c=>c.playable).length,57);assert.equal(reg.roster.filter(c=>c.classification==='tier-conflict').length,2);
 assert.deepEqual(reg.roster.filter(c=>!c.playable).map(c=>c.name),['Mechanist']);
 assert.equal(reg.advanced.filter(a=>a.name==='Saboteur').length,2);
 assert.equal(new Set(reg.specialties.map(s=>s.id)).size,157);
 const original=win.FABLE_DATA.CLASS_DATABASE;
 assert.deepEqual(getCombatProfiles(win.FABLE_DATA).map(({derived,...p})=>p),original);
 assert.ok(reg.skills.every(s=>s.metadata&&s.behavior));
});
test('all 168 starting skill handlers execute in valid combat fixtures',()=>{
 const reg=buildRegistry(win.FABLE_DATA);
 const {runtime:r}=harness('advanced','combat-sim.html','skill-audit');r.headless();
 r.applyBuilderMap({grid:{width:8,height:8},tiles:Array.from({length:8},()=>Array(8).fill('plain'))});
 let checked=0;
 for(const s of reg.skills){
  r.importParty({allies:[{tpl:s.classes[0],pos:{x:3,y:3}},{tpl:'Knight',pos:{x:3,y:4}}],enemies:[{tpl:'Knight',pos:{x:4,y:3}}]});
  const [u,ally,enemy]=r.G.units;u.hp=Math.max(1,u.hp-10);ally.hp=Math.max(1,ally.hp-10);
  const a=r.AbilityLib[s.key];assert.ok(a,s.name);assert.equal(a.target,s.actualTarget,s.name);assert.equal(a.range,s.actualRange,s.name);assert.equal(a.cooldown,s.actualCooldown,s.name);
  const target=a.target==='self'?u:a.target==='ally'?ally:enemy;
  let result;
  if(a.requiresCell){const cells=a.validCells(u,target);assert.ok(cells.length,s.name);result=a.useCell(u,target,cells[0],()=>{});}else result=a.use(u,target,()=>{});
  assert.notEqual(result,false,s.name);
  assert.ok(r.G.units.every(x=>Number.isFinite(x.hp)&&x.hp>=0&&x.hp<=x.stats.maxHp&&r.GRID.playable.has(x.pos.x+','+x.pos.y)),s.name);
  const living=r.G.units.filter(x=>!x.dead);assert.equal(new Set(living.map(x=>x.pos.x+','+x.pos.y)).size,living.length,s.name);checked++;
 }
 assert.equal(checked,168);
});
test('draft progression round trip, path validation and unchanged combat transfer',()=>{
 const reg=buildRegistry(win.FABLE_DATA),knight=reg.roster.find(c=>c.name==='Knight');
 let c=createCharacter({id:'test-knight',name:'Test Knight',classId:knight.id},reg);
 assert.equal(previewLevel(0).level,1);
 c=adjustXP(c,1000,reg);assert.equal(inspectCharacter(c,reg).preview.level,5);
 const advanced=knight.advancedIds[0],prestige=reg.specialties.find(s=>s.parentId===advanced).id;
 c=planAdvancement(c,advanced,prestige,reg);assert.equal(inspectCharacter(c,reg).advancedEligible,true);assert.equal(inspectCharacter(c,reg).prestigeEligible,false);
 assert.deepEqual(parseRoster(serializeRoster([c],reg),reg),[c]);assert.equal(toPartyUnit(c,reg).tpl,'Knight');
 assert.throws(()=>adjustXP(c,-1001,reg));assert.throws(()=>planAdvancement(c,'advanced:magician/arcanist',null,reg));
 assert.throws(()=>planAdvancement(c,null,prestige,reg));assert.throws(()=>parseRoster({version:1,characters:[c,c]},reg));
 const lore=createCharacter({id:'mechanist',name:'Mechanist',classId:'class:mechanist'},reg);assert.throws(()=>toPartyUnit(lore,reg));
});
