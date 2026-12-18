import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle,applyCommand,legalCommands,chooseAI,getActor,getGeometry,makeReplay,replay,RULE_VERSION} from '../src/playtest/engine.mjs';
import {awardEncounter,levelAt} from '../src/playtest/xp.mjs';
const win={};new Function('window',readFileSync(new URL('../class-data.js',import.meta.url),'utf8'))(win);const data=win.FABLE_DATA;
const board={shape:'hex',options:{radius:3}};
const grid=getGeometry({board:{...board,obstacles:[],terrain:[]}});
const center=grid.centerHex(),near=grid.hexNeighbors(center.x,center.y);
const cfg=(a='Fighter',b='Knight',extra={})=>({seed:'fixture',board,units:[{id:'a',className:a,team:'ally',pos:center,characterId:'hero'},{id:'b',className:b,team:'enemy',pos:near[0]}],objective:{type:'rout',roundLimit:30},...extra});
const turn=(s,id)=>{for(let i=0;i<10&&!s.outcome&&getActor(s).id!==id;i++)s=applyCommand(s,{actor:getActor(s).id,type:'end'});assert.equal(getActor(s).id,id);return s;};
const act=(s,type,extra={})=>applyCommand(s,{actor:getActor(s).id,type,...extra});
const unit=(s,id)=>s.units.find(x=>x.id===id);
test('AP, EP, damage limit and rejection are transactional',()=>{
 let s=turn(createBattle(cfg(),data),'a'),before=JSON.stringify(s);
 assert.equal(getActor(s).ap,2);assert.equal(getActor(s).ep,1);
 assert.throws(()=>applyCommand(s,{actor:'b',type:'strike',target:'a'}));assert.equal(JSON.stringify(s),before);
 s=act(s,'strike',{target:'b'});assert.equal(unit(s,'a').ap,1);
 before=JSON.stringify(s);assert.throws(()=>act(s,'strike',{target:'b'}));assert.equal(JSON.stringify(s),before);
 s=act(s,'defend');assert.ok(unit(s,'a').statuses.some(x=>x.name==='Defend'));
 s=turn(s,'a');assert.ok(!unit(s,'a').statuses.some(x=>x.name==='Defend'));assert.equal(unit(s,'a').ap,2);
});
test('engagement reaction and disengage use the same resolver',()=>{
 let s=turn(createBattle(cfg(),data),'a');unit(s,'b').ep=1;
 const g=getGeometry(s),dest=legalCommands(s).find(c=>c.type==='move'&&g.dist(c.to,unit(s,'b').pos)>1);
 assert.ok(dest);const hit=applyCommand(s,dest);
 assert.ok(hit.events.some(x=>x.label==='Engagement strike'));assert.equal(unit(hit,'b').ep,0);
 s=act(s,'disengage');const safe=applyCommand(s,dest);
 assert.ok(!safe.events.some(x=>x.label==='Engagement strike'));assert.equal(unit(safe,'b').ep,1);
});
test('movement budgets, occupied cells and root',()=>{
 let s=turn(createBattle(cfg(),data),'a');
 const m=legalCommands(s).find(c=>c.type==='move');assert.ok(m);
 const moved=applyCommand(s,m);assert.ok(unit(moved,'a').movLeft<unit(s,'a').movLeft);
 assert.throws(()=>act(s,'move',{to:unit(s,'b').pos}));
 unit(s,'a').statuses.push({name:'Root',left:1,applied:0});
 assert.ok(!legalCommands(s).some(c=>c.type==='move'));
});
test('Power Strike, Pinning Shot and Life Leech execute precise effects',()=>{
 let s=turn(createBattle(cfg('Fighter'),data),'a');s=act(s,'skill',{skill:'Power Strike',target:'b'});
 assert.equal(unit(s,'a').ep,0);assert.equal(unit(s,'a').ap,1);assert.ok(s.events.some(e=>e.label==='Power Strike'));
 s=turn(createBattle(cfg('Archer'),data),'a');s=act(s,'skill',{skill:'Pinning Shot',target:'b'});
 assert.ok(unit(s,'b').statuses.some(x=>x.name==='Pinned'));s=act(s,'end');s=turn(s,'b');assert.equal(unit(s,'b').movLeft,Math.max(0,unit(s,'b').mov-2));
 s=turn(createBattle(cfg('Warlock'),data),'a');unit(s,'a').hp-=10;unit(s,'b').statuses.push({name:'Shield',left:2,applied:0,amount:100});const hp=unit(s,'a').hp;
 s=act(s,'skill',{skill:'Life Leech',target:'b'});assert.equal(unit(s,'a').hp,hp);assert.ok(s.events.some(e=>e.label==='Life Leech'&&e.hpLost===0));
});
test('Heal and Shield Wall target restrictions, costs and cooldowns',()=>{
 const setup=cfg('Cleric','Knight');setup.units.push({id:'c',className:'Knight',team:'ally',pos:near[1]});
 let s=turn(createBattle(setup,data),'a');unit(s,'c').hp-=20;const hp=unit(s,'c').hp;
 assert.throws(()=>act(s,'skill',{skill:'Heal',target:'a'}));s=act(s,'skill',{skill:'Heal',target:'c'});
 assert.equal(unit(s,'c').hp,Math.min(unit(s,'c').stats.maxHp,hp+unit(s,'a').attributes.WIS*2));assert.equal(unit(s,'a').cooldowns.Heal.left,2);
 s=act(s,'end');s=turn(s,'a');assert.equal(unit(s,'a').cooldowns.Heal.left,2);assert.throws(()=>act(s,'skill',{skill:'Heal',target:'c'}));
 s=act(s,'end');s=turn(s,'a');assert.equal(unit(s,'a').cooldowns.Heal.left,1);
 s=act(s,'end');s=turn(s,'a');assert.equal(unit(s,'a').cooldowns.Heal.left,0);
 s=turn(createBattle(cfg('Knight','Fighter'),data),'a');s=act(s,'skill',{skill:'Shield Wall'});
 assert.ok(unit(s,'a').statuses.some(x=>x.name==='Shield Wall'));
});
test('Taunt and Quickdraw, fixed queue and no zero-cost loops',()=>{
 let setup=cfg('Knight','Fighter');setup.units.push({id:'c',className:'Knight',team:'ally',pos:near[1]});
 let s=turn(createBattle(setup,data),'a');s=act(s,'skill',{skill:'Taunt'});s=act(s,'end');s=turn(s,'b');
 assert.ok(unit(s,'b').statuses.some(x=>x.name==='Taunt'&&x.source==='a'));
 assert.throws(()=>act(s,'strike',{target:'c'}));
 s=turn(createBattle(cfg('Gunslinger','Scout'),data),'a');const q=[...s.queue],ap=unit(s,'a').ap;
 s=act(s,'skill',{skill:'Quickdraw'});assert.equal(unit(s,'a').ap,ap);assert.deepEqual(s.queue,q);
 assert.throws(()=>act(s,'skill',{skill:'Quickdraw'}));const round=s.round;
 while(s.round===round&&!s.outcome)s=act(s,'end');
 assert.equal(getActor(s).id,'a');assert.ok(!unit(s,'a').statuses.some(x=>x.name==='Quickdraw'));
});
test('survive, hold and rout timeout resolve deterministically',()=>{
 for(const type of ['survive','hold','rout']){
  const setup=cfg('Knight','Fighter',{objective:{type,roundLimit:2,...(type==='hold'?{cell:center,holdRounds:2}:{})}});
  let s=createBattle(setup,data);while(!s.outcome)s=act(s,'end');
  assert.equal(s.outcome,type==='rout'?'draw':'ally');
  assert.equal(s.round,2);assert.throws(()=>act(s,'end'));
 }
});
test('versioned replay, undo equivalence, class profile snapshot and XP idempotence',()=>{
 const setup=cfg('Fighter','Knight',{mode:'campaign',encounterId:'fixture-xp',reward:1000,objective:{type:'survive',roundLimit:1}});
 let s=createBattle(setup,data);const commands=[];const initial=JSON.stringify(s);
 while(!s.outcome){const c={actor:getActor(s).id,type:'end'};commands.push(c);s=applyCommand(s,c);}
 const record=makeReplay(setup,commands,data);assert.deepEqual(replay(record,data),s);
 assert.equal(JSON.stringify(replay(makeReplay(setup,[],data),data)),initial);
 assert.throws(()=>replay({...record,version:'legacy'},data));const bad=JSON.parse(JSON.stringify(record));bad.profiles[0].derived.atk++;assert.throws(()=>replay(bad,data));
 const l=awardEncounter(null,setup,s);assert.equal(l.characters[0].xp,1000);assert.deepEqual(levelAt(1000),{level:5,advanced:true,prestige:false});assert.equal(levelAt(4500).level,10);assert.equal(levelAt(19000).level,20);
 assert.deepEqual(awardEncounter(l,setup,s),l);assert.throws(()=>awardEncounter(l,{...setup,reward:5000},s));
 const sk=cfg('Fighter','Knight',{objective:{type:'survive',roundLimit:1}});let v=createBattle(sk,data);while(!v.outcome)v=act(v,'end');assert.deepEqual(awardEncounter(l,sk,v),l);
});
test('unreconciled skills and invalid loadouts remain unavailable',()=>{
 let s=turn(createBattle(cfg('Knight','Fighter'),data),'a');assert.ok(unit(s,'a').skills.includes('Parry'));assert.throws(()=>act(s,'skill',{skill:'Parry'}));
 const setup=cfg();setup.units[0].skills=['Taunt'];assert.throws(()=>createBattle(setup,data));
});
test('100 seeded playtests across 57 profiles and three objectives',()=>{
 let counts={ally:0,enemy:0,draw:0},reasons={},total=0,max=0,replays=0;const covered=new Set(),names=data.CLASS_DATABASE.map(c=>c.name);
 for(let i=0;i<100;i++){
  const units=Array.from({length:4},(_,j)=>{const n=names[(i*13+j*17)%57];covered.add(n);return {className:n,team:j<2?'ally':'enemy'};});
  const type=['rout','survive','hold'][i%3],board={shape:'hex',options:{radius:2}},g=getGeometry({board:{...board,obstacles:[],terrain:[]}});
  const setup={seed:'test-'+i,units,board,objective:{type,roundLimit:20,...(type==='hold'?{cell:g.centerHex(),holdRounds:2}:{})}};
  let s=createBattle(setup,data),cmd=[];
  while(!s.outcome&&cmd.length<400){const c=chooseAI(s);assert.ok(c);s=applyCommand(s,c);cmd.push(c);const live=s.units.filter(u=>u.hp);
   assert.equal(new Set(live.map(u=>u.pos.x+','+u.pos.y)).size,live.length);
   assert.ok(s.units.every(u=>u.hp>=0&&u.hp<=u.stats.maxHp&&u.ap>=0&&u.ap<=u.apMax&&u.ep>=0&&u.ep<=u.epMax&&u.movLeft>=0&&u.movLeft<=u.mov));
  }
  assert.ok(s.outcome,'Command cap reached '+i);counts[s.outcome]++;reasons[s.reason]=(reasons[s.reason]??0)+1;total+=cmd.length;max=Math.max(max,cmd.length);
  if(i%10===0){assert.deepEqual(replay(makeReplay(setup,cmd,data),data),s);replays++;}
 }
 assert.equal(covered.size,57);console.log(JSON.stringify({playtests:100,counts,reasons,total,max,replays,classes:covered.size}));
});
