import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createSession,createSave,parseSave,SAVE_KEY} from '../src/core/session.mjs';
import {normalizeParty,normalizeMap,escapeHtml,PARTY_KEY,ENCOUNTER_KEY,MAP_KEY} from '../src/core/contracts.mjs';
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
 for(const p of ['src/combat/runtime.mjs','src/core/engine.mjs','src/core/session.mjs','src/core/contracts.mjs','src/characters/compendium.mjs','data/class-progression.mjs','class-data.js']){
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
 const bindings={window:win,document:doc,location:{search:'?seed=phase2-smoke'},URLSearchParams,Image:class{},setTimeout:fn=>{timers.set(++seq,fn);return seq;},clearTimeout:n=>timers.delete(n),getComputedStyle:()=>({paddingLeft:'0',paddingRight:'0',getPropertyValue:()=>''}),alert:x=>alerts.push(x),confirm:()=>true,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},createSession,createSave,parseSave,SAVE_KEY,normalizeParty,normalizeMap,escapeHtml,PARTY_KEY,ENCOUNTER_KEY,MAP_KEY};
 const runtime=new Function(...Object.keys(bindings),'"use strict";\n'+read('src/combat/runtime.mjs').replace(/^import .*;\n/gm,'')+'\nreturn {G,GRID,session,importParty,applyBuilderMap,startBattle,snapshotBattle,restoreBattle,computeDamage,endTurn,endBattle,render,cancelAI};')(...Object.values(bindings));
 return {ids,runtime,alerts};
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
