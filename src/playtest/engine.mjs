import {createGrid} from '../combat/grid.mjs';
import {TERRAIN} from '../combat/terrain.mjs';
import {calculateDamage} from '../combat/rules.mjs';
import {skillSpec} from './skills.mjs';
export const RULE_VERSION='0.1-playtest.1';
export const MAX_COMMANDS=10000;
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=m=>{throw Error(m)};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=p=>p.x+','+p.y;
const pos=k=>{const [x,y]=k.split(',').map(Number);return {x,y};};
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const living=s=>s.units.filter(u=>u.hp>0);
const actor=s=>s.units.find(u=>u.id===s.queue[s.index]);
const has=(u,n)=>u.statuses.some(x=>x.name===n);
const get=(u,n)=>u.statuses.find(x=>x.name===n);
function status(u,name,duration,extra={}){
 const e=get(u,name);
 const item={name,left:Math.max(e?.left??0,duration),applied:u.activations,...extra};
 u.statuses=u.statuses.filter(x=>x.name!==name);u.statuses.push(item);
}
const drop=(u,n)=>{u.statuses=u.statuses.filter(x=>x.name!==n);};
function geometry(s){
 const g=createGrid();
 if(!g.setGridShape(s.board.shape,s.board.options))fail('Invalid board');
 g.GRID.obstacles=new Set(s.board.obstacles);
 g.GRID.terrain=new Map(s.board.terrain);
 return g;
}
function terr(s,p){return TERRAIN[s.board.terrain.find(x=>x[0]===key(p))?.[1]??'plain'];}
const occupied=(s,p)=>living(s).some(u=>key(u.pos)===key(p));
const validCell=(s,g,p)=>p&&int(p.x,0,100)&&int(p.y,0,100)&&g.isPlayableHex(p.x,p.y)&&!g.hasObs(p.x,p.y)&&terr(s,p).pass;
const effectiveSpeed=u=>u.stats.spd+(has(u,'Inspire')?2:0);
const compare=(a,b)=>effectiveSpeed(b)-effectiveSpeed(a)||byId(a,b);
const adjacent=(s,g,u)=>living(s).filter(t=>t.team!==u.team&&g.dist(t.pos,u.pos)===1);
function hash(seed){let h=2166136261;for(const c of String(seed)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function randomInt(s,min,max){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return min+Math.floor(s.rng/4294967296*(max-min+1));}
const emit=(s,type,data={})=>s.events.push({type,round:s.round,...data});
function atk(s,u){return u.stats.atk+(has(u,'Inspire')?2:0)+terr(s,u.pos).atk;}
function def(s,u){
 const boosted=has(u,'Shield Wall')?Math.round(2+Math.ceil(u.attributes.CON*1.5)*.9+u.attributes.WIS*.35)-u.stats.def:0;
 return u.stats.def+boosted+(has(u,'Guard')?Math.ceil(u.stats.def*.5):0)+(has(u,'Defend')?2:0)+terr(s,u.pos).def;
}
function damage(s,u,t,input=atk(s,u),label='Strike'){
 const amount=calculateDamage(input,def(s,t),(a,b)=>randomInt(s,a,b));
 const shield=get(t,'Shield'),absorbed=Math.min(shield?.amount??0,amount);
 if(shield){shield.amount-=absorbed;if(!shield.amount)drop(t,'Shield');}
 const hpLost=Math.min(t.hp,amount-absorbed);t.hp-=hpLost;
 emit(s,'damage',{from:u.id,to:t.id,label,rolled:amount,absorbed,hpLost});
 if(t.hp===0)emit(s,'defeat',{unit:t.id});
 return hpLost;
}
function direct(s,t,n,label){
 const shield=get(t,'Shield'),absorbed=Math.min(shield?.amount??0,n);
 if(shield){shield.amount-=absorbed;if(!shield.amount)drop(t,'Shield');}
 const hpLost=Math.min(t.hp,n-absorbed);t.hp-=hpLost;emit(s,'damage',{to:t.id,label,rolled:n,absorbed,hpLost});
 if(!t.hp)emit(s,'defeat',{unit:t.id});
}
function heal(s,u,t,n){const restored=Math.min(t.stats.maxHp-t.hp,n);t.hp+=restored;emit(s,'heal',{from:u.id,to:t.id,restored});}
function finish(s,outcome,reason){if(s.outcome)return;s.outcome=outcome;s.reason=reason;emit(s,'end',{outcome,reason});}
function checkOutcome(s){
 const a=living(s).some(u=>u.team==='ally'),e=living(s).some(u=>u.team==='enemy');
 if(!a&&!e)finish(s,'draw','mutual-defeat');
 else if(!a)finish(s,'enemy','allies-defeated');
 else if(!e)finish(s,'ally','enemies-defeated');
 return !!s.outcome;
}
function roundObjective(s){
 const o=s.objective;
 if(o.type==='hold'){
  const owner=living(s).find(u=>key(u.pos)===key(o.cell))?.team??null;
  o.held=owner==='ally'?o.held+1:0;
  if(o.held>=o.holdRounds)finish(s,'ally','held-objective');
 }
 if(!s.outcome&&s.round>=o.roundLimit){
  if(o.type==='survive')finish(s,'ally','survived');
  else if(o.type==='hold')finish(s,'enemy','objective-not-held');
  else finish(s,'draw','round-limit');
 }
}
function newRound(s){
 s.round++;
 s.queue=living(s).sort((a,b)=>Number(has(b,'Quickdraw'))-Number(has(a,'Quickdraw'))||compare(a,b)).map(u=>u.id);
 for(const u of s.units)drop(u,'Quickdraw');
 s.index=0;
}
function begin(s,g){
 // Iteration instead of recursion: start-of-activation damage can defeat several queued units.
 while(!s.outcome){
  if(s.index>=s.queue.length){roundObjective(s);if(s.outcome)return;newRound(s);}
  const u=actor(s);if(!u||!u.hp){s.index++;continue;}
  u.activations++;
  for(const n of ['Defend','Guard'])drop(u,n);
  if(has(u,'Bleed'))direct(s,u,5,'Bleed');
  if(checkOutcome(s))return;
  if(!u.hp){s.index++;continue;}
  u.ap=Math.max(0,u.apMax-(has(u,'Stagger')?1:0));
  u.movLeft=Math.max(0,u.mov-(has(u,'Pinned')?2:0));
  u.ep=Math.min(u.epMax,u.ep+1+(adjacent(s,g,u).length?1:0));
  u.damaged=false;u.used=[];u.disengage=0;emit(s,'activation',{unit:u.id,ap:u.ap,ep:u.ep,mov:u.movLeft});return;
 }
}
function end(s,g){
 const u=actor(s);if(u){
  for(const v of u.statuses)if(v.name!=='Quickdraw'&&v.name!=='Defend'&&v.name!=='Guard'&&v.applied<u.activations)v.left--;
  u.statuses=u.statuses.filter(x=>x.left>0);
  for(const c of Object.values(u.cooldowns))if(c.applied<u.activations)c.left=Math.max(0,c.left-1);
  u.ap=0;u.movLeft=0;u.disengage=0;
 }
 s.index++;begin(s,g);
}
function react(s,g,u,reactors){
 reactors=reactors.filter(x=>x.hp>0&&x.ep>=1);
 if(!reactors.length)return;
 if(u.disengage){u.disengage=0;emit(s,'disengage',{unit:u.id});return;}
 const r=reactors.filter(x=>x.hp>0&&x.ep>=1).sort(compare)[0];
 if(r){r.ep--;damage(s,r,u,atk(s,r),'Engagement strike');}
}
function route(s,g,u,dest){
 if(!validCell(s,g,dest)||occupied(s,dest)||has(u,'Root'))return null;
 const start=key(u.pos),goal=key(dest),costs=new Map([[start,0]]),parents=new Map(),open=[start];
 while(open.length){
  open.sort((a,b)=>costs.get(a)-costs.get(b)||(a<b?-1:a>b?1:0));const k=open.shift();
  if(k===goal){const path=[];let p=k;while(p!==start){path.unshift(pos(p));p=parents.get(p);}return {path,cost:costs.get(k)};}
  for(const n of g.hexNeighbors(pos(k).x,pos(k).y)){
   if(!validCell(s,g,n)||occupied(s,n))continue;const nk=key(n),nc=costs.get(k)+terr(s,n).cost;
   if(nc<=u.movLeft&&nc<(costs.get(nk)??Infinity)){costs.set(nk,nc);parents.set(nk,k);if(!open.includes(nk))open.push(nk);}
  }
 }
 return null;
}
function visible(g,u,t,range){const d=g.dist(u.pos,t.pos);return d>0&&d<=range&&(d===1||g.clearLine(u.pos,t.pos));}
function tauntBlocks(s,g,u,t,range){
 const effect=get(u,'Taunt');if(!effect)return false;
 const forced=living(s).find(v=>v.id===effect.source&&v.team!==u.team);
 return !!forced&&forced.id!==t.id&&visible(g,u,forced,range);
}
function validate(s,g,c){
 if(s.outcome)fail('Battle ended');
 const u=actor(s);if(!u?.hp)fail('No active unit');
 if(!c||c.actor!==u.id)fail('Wrong actor');
 const type=c.type;
 if(type==='end')return {u,ap:0,ep:0,type};
 if(u.ap<=0)fail('No AP remaining');
 let ap=1,ep=0,damaging=false,target=null,spec=null,path=null;
 if(type==='move'){
  path=route(s,g,u,c.to);if(!path?.path.length)fail('Unreachable cell');
 }else if(type==='strike'){
  target=living(s).find(x=>x.id===c.target&&x.team!==u.team);
  if(!target||!visible(g,u,target,u.range)||tauntBlocks(s,g,u,target,u.range))fail('Illegal strike target');
  damaging=true;
 }else if(type==='skill'){
  if(!u.skills.includes(c.skill))fail('Skill not equipped');
  spec=s.skillSpecs[c.skill];if(!spec)fail('Skill not reconciled in this playtest');
  if(u.used.includes(c.skill)||(u.cooldowns[c.skill]?.left??0)>0)fail('Skill not ready');
  ap=spec.ap;ep=spec.ep;damaging=spec.damage;
  if(spec.target!=='self'){
   target=living(s).find(x=>x.id===c.target&&(spec.target==='ally'?x.team===u.team&&x.id!==u.id:x.team!==u.team));
   if(!target||!visible(g,u,target,spec.range))fail('Illegal skill target');
   if(spec.target==='enemy'&&tauntBlocks(s,g,u,target,spec.range))fail('Taunt requires prioritizing its source');
  }
 }else if(type==='defend'){if(has(u,'Defend'))fail('Already defending');}
 else if(type==='disengage'){if(u.used.includes('disengage'))fail('Disengage already used');}
 else fail('Unknown command');
 if(ap>u.ap||ep>u.ep)fail('Insufficient resources');
 if(damaging&&u.damaged)fail('Only one voluntary damaging action per activation');
 return {u,ap,ep,type,target,spec,path,damaging};
}
function execute(s,g,c,v){
 const {u,ap,ep,type,target,spec,path,damaging}=v;
 if(type==='end'){end(s,g);return;}
 u.ap-=ap;u.ep-=ep;if(damaging)u.damaged=true;
 emit(s,'action',{actor:u.id,command:clone(c),ap,ep});
 if(type==='move'){
  let provoked=false;
  for(const step of path.path){
   if(!provoked){
    const exiting=adjacent(s,g,u).filter(e=>g.dist(e.pos,step)!==1&&e.ep>=1);
    if(exiting.length){react(s,g,u,exiting);provoked=true;}
   }
   if(!u.hp)break;
   u.pos=step;u.movLeft-=terr(s,step).cost;
  }
 }else if(type==='defend')status(u,'Defend',1);
 else if(type==='disengage'){u.disengage=1;u.used.push('disengage');}
 else {
  if(type==='skill'){u.used.push(c.skill);u.cooldowns[c.skill]={left:spec.cooldown,applied:u.activations};}
  if((type==='strike'?u.range:spec.range)>1&&target)react(s,g,u,adjacent(s,g,u));
  if(u.hp){
   if(type==='strike')damage(s,u,target);
   else switch(spec.kind){
    case 'powerStrike':damage(s,u,target,Math.round(u.attributes.STR*1.5),'Power Strike');if(target.hp&&randomInt(s,1,100)<=25)status(target,'Stagger',1);break;
    case 'heal':heal(s,u,target,u.attributes.WIS*2);break;
    case 'pinning':damage(s,u,target,u.attributes.DEX,'Pinning Shot');if(target.hp)status(target,'Pinned',1);break;
    case 'leech':{const lost=damage(s,u,target,u.attributes.INT,'Life Leech');heal(s,u,u,Math.ceil(lost/2));break;}
    case 'quickdraw':status(u,'Quickdraw',1);break;
    case 'taunt':for(const t of adjacentArea(s,g,u,2,'enemy'))status(t,'Taunt',1,{source:u.id});break;
    case 'shieldWall':for(const t of adjacentArea(s,g,u,1,'ally'))status(t,'Shield Wall',1);break;
    default:fail('Unknown skill effect');
   }
  }
 }
 if(checkOutcome(s))return;
 if(!u.hp||!u.ap)end(s,g);
}
function adjacentArea(s,g,u,r,team){return living(s).filter(t=>(team==='ally'?t.team===u.team:t.team!==u.team)&&g.dist(u.pos,t.pos)<=r&&(g.dist(u.pos,t.pos)<=1||g.clearLine(u.pos,t.pos))).sort(byId);}
export function createBattle(setup,data){
 if(!setup||!data?.CLASS_DATABASE||!Array.isArray(setup.units)||setup.units.length<2||setup.units.length>40)fail('Invalid setup');
 const g=createGrid();
 const shape=setup.board?.shape??'hex',options=setup.board?.options??{radius:4};
 if(!g.BOARD_SHAPES.some(x=>x.key===shape)||!g.setGridShape(shape,options)||g.GRID.playable.size>900)fail('Invalid board');
 const obstacles=setup.board?.obstacles??[],terrain=setup.board?.terrain??[];
 if(!Array.isArray(obstacles)||!Array.isArray(terrain)||new Set(terrain.map(x=>x?.[0])).size!==terrain.length||obstacles.some(k=>!g.GRID.playable.has(k))||terrain.some(x=>!Array.isArray(x)||!g.GRID.playable.has(x[0])||!Object.hasOwn(TERRAIN,x[1])))fail('Invalid terrain');
 const o=setup.objective??{type:'rout',roundLimit:40};
 if(setup.mode==='campaign'&&(typeof setup.encounterId!=='string'||!setup.encounterId||setup.encounterId.length>120||!int(setup.reward,0,100000)))fail('Invalid campaign encounter');
 if(!['rout','survive','hold'].includes(o.type)||!int(o.roundLimit,1,100)||o.type==='hold'&&(!o.cell||!int(o.holdRounds,1,o.roundLimit)))fail('Invalid objective');
 const s={version:RULE_VERSION,seed:String(setup.seed??'playtest'),encounterId:setup.encounterId??null,mode:setup.mode??'skirmish',reward:setup.reward??0,rng:hash(setup.seed??'playtest'),board:{shape,options:clone(g.GRID.shapeOptions),obstacles:clone(obstacles),terrain:clone(terrain)},objective:{...clone(o),held:0},round:0,queue:[],index:0,units:[],skillSpecs:{},outcome:null,reason:null,events:[]};
 const grid=geometry(s);
 if(o.type==='hold'&&!validCell(s,grid,o.cell))fail('Invalid objective cell');
 const ids=new Set(),characterIds=new Set();
 for(const [i,input] of setup.units.entries()){
  const c=data.CLASS_DATABASE.find(x=>x.name===input.className);
  if(!c||!['ally','enemy'].includes(input.team))fail('Unknown class/team');
  const id=String(input.id??'u'+String(i).padStart(3,'0'));
  if(!id||ids.has(id)||id.length>100)fail('Duplicate or invalid ID');ids.add(id);
  const cid=input.characterId==null?null:String(input.characterId);
  if(cid&&(characterIds.has(cid)||cid.length>100))fail('Duplicate character identity');if(cid)characterIds.add(cid);
  const skills=input.skills??c.startingSkills;
  if(!Array.isArray(skills)||skills.length>3||new Set(skills).size!==skills.length||skills.some(n=>!c.startingSkills.includes(n)))fail('Invalid skill loadout');
  for(const n of skills){const spec=skillSpec(n,data.SKILL_DATA);if(spec)s.skillSpecs[n]=spec;}
  let p=input.pos;
  if(!p){const cells=[...grid.GRID.playable].map(pos).filter(p=>validCell(s,grid,p)&&!occupied(s,p)).sort((a,b)=>(input.team==='ally'?a.x-b.x:b.x-a.x)||a.y-b.y);p=cells[0];}
  if(!validCell(s,grid,p)||occupied(s,p))fail('Invalid placement');
  const stats=data.computeDerivedStats(c);
  s.units.push({id,name:String(input.name??c.name).slice(0,120),characterId:cid,className:c.name,team:input.team,pos:{x:p.x,y:p.y},attributes:clone(c.stats),attunement:clone(c.attunement),stats,range:stats.range,hp:stats.maxHp,ap:0,apMax:c.resources.AP,ep:0,epMax:c.resources.EP,mov:c.resources.MOV,movLeft:0,skills:[...skills],statuses:[],cooldowns:{},activations:0,used:[],damaged:false,disengage:0});
 }
 if(!s.units.some(u=>u.team==='ally')||!s.units.some(u=>u.team==='enemy'))fail('Both teams required');
 newRound(s);begin(s,grid);return s;
}
export function applyCommand(state,command){
 const c=clone(command),s=clone(state);if(s.version!==RULE_VERSION)fail('Wrong rule version');
 const g=geometry(s),v=validate(s,g,c);execute(s,g,c,v);return s;
}
export function legalCommands(s){
 if(s.outcome)return [];
 const u=actor(s),g=geometry(s),cmds=[{actor:u.id,type:'end'}];
 if(u.ap){
  cmds.push({actor:u.id,type:'defend'},{actor:u.id,type:'disengage'});
  for(const t of living(s)){if(t.team!==u.team)cmds.push({actor:u.id,type:'strike',target:t.id});}
  for(const n of u.skills){const spec=s.skillSpecs[n];if(!spec)continue;if(spec.target==='self')cmds.push({actor:u.id,type:'skill',skill:n});else for(const t of living(s))cmds.push({actor:u.id,type:'skill',skill:n,target:t.id});}
  for(const k of g.GRID.playable)if(!occupied(s,pos(k)))cmds.push({actor:u.id,type:'move',to:pos(k)});
 }
 return cmds.filter(c=>{try{validate(s,g,c);return true;}catch{return false;}});
}
export function chooseAI(s){
 const u=actor(s),g=geometry(s),legal=legalCommands(s);if(!legal.length)return null;
 const foes=living(s).filter(x=>x.team!==u.team);
 const score=c=>{
  const t=s.units.find(x=>x.id===c.target);
  if(c.type==='skill'){
   const spec=s.skillSpecs[c.skill];
   if(spec.kind==='heal')return t.stats.maxHp-t.hp>=6?90:2;
   if(spec.kind==='leech')return 105+(u.stats.maxHp-u.hp)/2-t.hp/10;
   if(spec.damage)return 100-t.hp/10;
   if(spec.kind==='shieldWall')return adjacent(s,g,u).length?70:5;
   if(spec.kind==='taunt')return adjacent(s,g,u).length&&u.hp>u.stats.maxHp/2?60:3;
   if(spec.kind==='quickdraw')return 45;
  }
  if(c.type==='strike')return 90-t.hp/10;
  if(c.type==='move'){
   const goal=s.objective.type==='hold'&&u.team==='ally'?s.objective.cell:null;
   const d=p=>goal?g.dist(p,goal):Math.min(...foes.map(t=>g.dist(p,t.pos)));
   const improvement=d(u.pos)-d(c.to);
   return improvement>0?35+improvement*3:0;
  }
  if(c.type==='defend')return 20;
  if(c.type==='disengage')return adjacent(s,g,u).length?5:0;
  return 10;
 };
 return legal.sort((a,b)=>score(b)-score(a))[0];
}
function profileSnapshot(setup,data){
 const names=[...new Set(setup.units.map(u=>u.className))].sort();
 return names.map(name=>{const c=data.CLASS_DATABASE.find(x=>x.name===name);if(!c)fail('Unknown class in replay');return {profile:clone(c),derived:data.computeDerivedStats(c),skills:Object.fromEntries(c.startingSkills.map(n=>[n,clone(data.SKILL_DATA[n])]))};});
}
export function makeReplay(setup,commands=[],data){
 if(!Array.isArray(commands)||commands.length>MAX_COMMANDS)fail('Invalid replay length');
 if(!data)fail('Source profiles required for replay');
 return {format:'ft-playtest-replay',version:RULE_VERSION,setup:clone(setup),profiles:profileSnapshot(setup,data),commands:clone(commands)};
}
export function replay(record,data){
 if(!record||record.format!=='ft-playtest-replay'||record.version!==RULE_VERSION||!Array.isArray(record.commands)||record.commands.length>MAX_COMMANDS)fail('Unsupported replay');
 if(JSON.stringify(record.profiles)!==JSON.stringify(profileSnapshot(record.setup,data)))fail('Replay source profiles differ from current version');
 let s=createBattle(record.setup,data);
 for(const c of record.commands)s=applyCommand(s,c);
 return s;
}
export function getActor(s){return actor(s)??null;}
export function getGeometry(s){return geometry(s);}
