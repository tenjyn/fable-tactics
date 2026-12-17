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
 for(const p of ['index.html','start.html','combat-sim.html','quickstart.html','selector.html','game-setup.html','board-builder.html','unit-icons.html','class-compendium.html']){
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
function harness(mode,path){
 const ids=new Map([...read(path).matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new Elem()]));
 const doc={body:{dataset:{combatMode:mode}},getElementById:id=>ids.get(id)??null,querySelectorAll:()=>[],createElement:()=>new Elem(),createElementNS:()=>new Elem()};
 const alerts=[],store=new Map(),timers=new Map();let seq=0;
 const bindings={window:win,document:doc,location:{search:'?seed=phase2-smoke'},URLSearchParams,Image:class{},setTimeout:fn=>{timers.set(++seq,fn);return seq;},clearTimeout:n=>timers.delete(n),getComputedStyle:()=>({paddingLeft:'0',paddingRight:'0',getPropertyValue:()=>''}),alert:x=>alerts.push(x),confirm:()=>true,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},createSession,createSave,parseSave,SAVE_KEY,normalizeParty,normalizeMap,escapeHtml,PARTY_KEY,ENCOUNTER_KEY,MAP_KEY,calculateDamage,compareInitiative,nextInitiative};
 const runtime=new Function(...Object.keys(bindings),'"use strict";\n'+read('src/combat/runtime.mjs').replace(/^import .*;\n/gm,'')+'\nreturn {G,GRID,session,importParty,applyBuilderMap,startBattle,snapshotBattle,restoreBattle,computeDamage,endTurn,endBattle,render,cancelAI};')(...Object.values(bindings));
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
