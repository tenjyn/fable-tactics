import {createGrid} from '../combat/grid.mjs';
import {TERRAIN} from '../combat/terrain.mjs';
import {calculateDamage} from '../combat/rules.mjs';
import {skillSpec} from './martial-skills.mjs';
export const RULE_VERSION='0.1-martial.1';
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
 if(['Fear','Charm'].includes(name)&&has(u,'Resolve'))return;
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
const effectiveSpeed=u=>u.stats.spd+(has(u,'Inspire')?2:0)+(u.stance==='DEX'?2:0);
const compare=(a,b)=>effectiveSpeed(b)-effectiveSpeed(a)||byId(a,b);
const adjacent=(s,g,u)=>living(s).filter(t=>t.team!==u.team&&g.dist(t.pos,u.pos)===1);
function hash(seed){let h=2166136261;for(const c of String(seed)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function randomInt(s,min,max){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return min+Math.floor(s.rng/4294967296*(max-min+1));}
const emit=(s,type,data={})=>s.events.push({type,round:s.round,...data});
function attribute(u,n){return u.attributes[n]+(u.stance===n?2:0)-(n==='CHA'&&has(u,'Morale Break')?2:0);}
function atk(s,u){return u.stats.atk+(has(u,'Inspire')?2:0)+(u.stance==='STR'?2:0)+(has(u,'Morale')?2:0)-(has(u,'Morale Break')?2:0)+terr(s,u.pos).atk;}
function def(s,u){
 const factor=has(u,'Shield Wall')?1.5:has(u,'Fortify')?1.3:1;
 const boosted=Math.round(2+Math.ceil(u.attributes.CON*factor)*.9+u.attributes.WIS*.35)-u.stats.def;
 return u.stats.def+boosted+(has(u,'Guard')?Math.ceil(u.stats.def*.5):0)+(has(u,'Defend')?2:0)+(u.stance==='DEF'?2:0)+(has(u,'Formation Guard')?2:0)+(has(u,'Silent Guard')?2:0)+terr(s,u.pos).def;
}
function damage(s,u,t,input=atk(s,u),label='Strike',opt={}){
 if(!u.hp||!t.hp)return 0;
 const g=geometry(s),melee=g.dist(u.pos,t.pos)===1&&!opt.ranged;
 if(!opt.reaction){if(has(u,'Smoke'))drop(u,'Smoke');if(has(u,'Camouflage'))drop(u,'Camouflage');if(has(u,'Silent Guard'))drop(u,'Silent Guard');face(g,u,t.pos);}
 if(opt.weapon&&has(u,'Flameblade')){input+=3;opt={...opt,element:'fire'};}
 let amount=calculateDamage(input,Math.floor(def(s,t)*(opt.defFactor??1)),(a,b)=>randomInt(s,a,b));
 if(opt.element&&['fire','ice','lightning'].includes(opt.element)&&has(t,'Elemental Guard'))amount=Math.ceil(amount/2);
 const guard=get(t,'Intercept'),protector=guard&&living(s).find(x=>x.id===guard.source&&x.team===t.team&&g.dist(x.pos,t.pos)<=2);
 if(protector&&!opt.reaction){drop(t,'Intercept');emit(s,'intercept',{from:protector.id,to:t.id});t=protector;}
 const parry=melee&&!opt.reaction&&!has(t,'Disarm')&&['Parry','Riposte','Counter','Counterstrike'].find(n=>has(t,n));
 if(parry==='Parry'||parry==='Riposte'){
  drop(t,parry);emit(s,'parry',{unit:t.id,from:u.id,label:parry});
  direct(s,u,parry==='Parry'?Math.ceil(amount/2):calculateDamage(atk(s,t),def(s,u),(a,b)=>randomInt(s,a,b)),parry);return 0;
 }
 const shield=get(t,'Shield'),absorbed=Math.min(shield?.amount??0,amount);
 if(shield){shield.amount-=absorbed;if(!shield.amount)drop(t,'Shield');}
 const hpLost=Math.min(t.hp,amount-absorbed);t.hp-=hpLost;
 emit(s,'damage',{from:u.id,to:t.id,label,rolled:amount,absorbed,hpLost});
 if(t.hp===0)emit(s,'defeat',{unit:t.id});
 if(parry==='Counter'||parry==='Counterstrike'){drop(t,parry);if(t.hp&&u.hp)direct(s,u,parry==='Counter'?calculateDamage(atk(s,t),def(s,u),(a,b)=>randomInt(s,a,b)):Math.ceil(hpLost/2),parry);}
 return hpLost;
}
function direct(s,t,n,label){
 const shield=get(t,'Shield'),absorbed=Math.min(shield?.amount??0,n);
 if(shield){shield.amount-=absorbed;if(!shield.amount)drop(t,'Shield');}
 const hpLost=Math.min(t.hp,n-absorbed);t.hp-=hpLost;emit(s,'damage',{to:t.id,label,rolled:n,absorbed,hpLost});
 if(!t.hp)emit(s,'defeat',{unit:t.id});return hpLost;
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
 s.round++;s.fires=s.fires.filter(f=>f.until>=s.round);
 s.queue=living(s).sort((a,b)=>Number(has(b,'Quickdraw'))-Number(has(a,'Quickdraw'))||compare(a,b)).map(u=>u.id);
 for(const u of s.units){drop(u,'Quickdraw');u.attacksThisRound=0;}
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
  if(u.hp&&has(u,'Poison'))direct(s,u,3,'Poison');
  if(u.hp&&s.fires.some(f=>f.key===key(u.pos)&&f.until>=s.round))direct(s,u,3,'Burning terrain');
  if(checkOutcome(s))return;
  if(!u.hp){s.index++;continue;}
  u.ap=Math.max(0,u.apMax+(has(u,'AP Gift')?1:0)-(has(u,'Stagger')?1:0)-(has(u,'Stun')?1:0));
  u.movLeft=Math.max(0,u.mov-(has(u,'Pinned')?2:0));
  u.ep=Math.min(u.epMax,u.ep+1+(adjacent(s,g,u).length?1:0));
  u.damaged=false;u.used=[];u.disengage=0;emit(s,'activation',{unit:u.id,ap:u.ap,ep:u.ep,mov:u.movLeft});return;
 }
}
function end(s,g){
 const u=actor(s);if(u){
  for(const v of u.statuses)if(!['Quickdraw','Defend','Guard','Camouflage','Smoke','Silent Guard'].includes(v.name)&&v.applied<u.activations)v.left--;
  u.statuses=u.statuses.filter(x=>x.left>0);
  for(const c of Object.values(u.cooldowns))if(c.applied<u.activations)c.left=Math.max(0,c.left-1);
  u.ap=0;u.movLeft=0;u.disengage=0;
 }
 s.index++;begin(s,g);
}
function react(s,g,u,reactors){
 reactors=reactors.filter(x=>x.hp>0&&x.ep>=1&&!has(x,'Disarm'));
 if(!reactors.length)return;
 if(u.disengage){u.disengage=0;emit(s,'disengage',{unit:u.id});return;}
 const r=reactors.filter(x=>x.hp>0&&x.ep>=1).sort(compare)[0];
 if(r){r.ep--;damage(s,r,u,atk(s,r),'Engagement strike',{reaction:true,weapon:true});}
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
function visible(g,u,t,range){const d=g.dist(u.pos,t.pos);return d>0&&d<=range&&(d===1||g.clearLine(u.pos,t.pos))&&(u.team===t.team||d===1||!hidden(t));}
function hidden(u){return ['Camouflage','Smoke','Silent Guard'].some(n=>has(u,n));}
function revealAdjacent(s,g){for(const u of living(s))if(adjacent(s,g,u).length){drop(u,'Camouflage');drop(u,'Silent Guard');}}
function direction(g,from,to){const n=g.hexNeighbors(from.x,from.y);return n.map((p,i)=>({i,d:g.dist(p,to)})).sort((a,b)=>a.d-b.d||a.i-b.i)[0].i;}
function face(g,u,to){if(key(u.pos)!==key(to))u.facing=direction(g,u.pos,to);}
function rear(g,t){return g.hexNeighbors(t.pos.x,t.pos.y)[(t.facing+g.hexNeighbors(t.pos.x,t.pos.y).length/2)%g.hexNeighbors(t.pos.x,t.pos.y).length];}
function stepAway(g,from,t){return g.hexNeighbors(t.pos.x,t.pos.y)[direction(g,from,t.pos)];}
function push(s,g,u,t){if(!t.hp||has(t,'Shield Wall'))return;const p=stepAway(g,u.pos,t);if(validCell(s,g,p)&&!occupied(s,p)){t.pos=p;emit(s,'push',{unit:t.id,to:p});}}
function ray(g,u,t,n){const dir=direction(g,u.pos,t.pos),cells=[];let p=u.pos;for(let i=0;i<n;i++){p=g.hexNeighbors(p.x,p.y)[dir];if(!g.isPlayableHex(p.x,p.y)||g.hasObs(p.x,p.y))break;cells.push(p);}return cells;}
function lineTargets(s,g,u,t,n){const keys=new Set(ray(g,u,t,n).map(key));return living(s).filter(x=>x.team!==u.team&&keys.has(key(x.pos))).sort((a,b)=>g.dist(u.pos,a.pos)-g.dist(u.pos,b.pos)||byId(a,b));}
function coneCells(g,u,t,n){const dir=direction(g,u.pos,t.pos),count=g.hexNeighbors(u.pos.x,u.pos.y).length,dirs=new Set([(dir+count-1)%count,dir,(dir+1)%count]);return [...g.GRID.playable].map(pos).filter(p=>g.dist(u.pos,p)>0&&g.dist(u.pos,p)<=n&&dirs.has(direction(g,u.pos,p))&&!g.hasObs(p.x,p.y)&&g.clearLine(u.pos,p));}
function landing(s,g,u,t,kind){
 if(has(u,'Root'))return null;
 if(kind==='shadowstep'){const p=rear(g,t);return validCell(s,g,p)&&!occupied(s,p)?p:null;}
 const cells=g.hexNeighbors(t.pos.x,t.pos.y).filter(p=>validCell(s,g,p)&&!occupied(s,p)&&g.clearLine(u.pos,p)).sort((a,b)=>g.dist(u.pos,a)-g.dist(u.pos,b)||(key(a)<key(b)?-1:1));
 if(g.dist(u.pos,t.pos)===1)return u.pos;
 if(kind==='charge'){return cells.find(p=>route(s,g,u,p))??null;}
 return cells[0]??null;
}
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
  if(has(u,'Disarm')||!target||!visible(g,u,target,u.range)||tauntBlocks(s,g,u,target,u.range))fail('Illegal strike target');
  damaging=true;
 }else if(type==='skill'){
  if(!u.skills.includes(c.skill))fail('Skill not equipped');
  spec=s.skillSpecs[c.skill];if(!spec)fail('Skill not reconciled in this playtest');
  if(u.used.includes(c.skill)||(u.cooldowns[c.skill]?.left??0)>0)fail('Skill not ready');
  ap=spec.ap;ep=spec.ep;damaging=spec.damage;
  if(spec.weapon&&has(u,'Disarm'))fail('Disarmed');
  if(spec.target==='cell'){path=route(s,g,u,c.to);if(!path?.path.length)fail('Unreachable skill destination');}
  else if(spec.target!=='self'){
   target=living(s).find(x=>x.id===c.target&&(spec.target==='ally'?x.team===u.team&&x.id!==u.id:x.team!==u.team));
   if(!target||!visible(g,u,target,spec.range))fail('Illegal skill target');
   if(spec.target==='enemy'&&tauntBlocks(s,g,u,target,spec.range))fail('Taunt requires prioritizing its source');
   if(spec.cone&&!coneCells(g,u,target,spec.range).some(p=>key(p)===key(target.pos)))fail('Invalid cone target');
   if(spec.line&&!ray(g,u,target,spec.range).some(p=>key(p)===key(target.pos)))fail('Target must be on a straight board ray');
   if(['charge','boarding','shadowstep'].includes(spec.kind)&&!landing(s,g,u,target,spec.kind))fail('No legal landing');
   if(spec.kind==='swap'&&(has(u,'Root')||has(target,'Root')))fail('Rooted units cannot swap');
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
 u.ap-=ap;u.ep-=ep;if(damaging){u.damaged=true;u.attacksThisRound++;}
 emit(s,'action',{actor:u.id,command:clone(c),ap,ep});
 if(type==='move'||spec?.kind==='slip'){
  if(spec){u.used.push(c.skill);u.cooldowns[c.skill]={left:spec.cooldown,applied:u.activations};}
  let provoked=!!spec;
  for(const step of path.path){
   if(!provoked){
    const exiting=living(s).filter(e=>e.team!==u.team&&e.ep>=1&&!has(e,'Disarm')&&((g.dist(e.pos,u.pos)===1&&g.dist(e.pos,step)!==1)||(has(e,'Zone Control')&&g.dist(e.pos,u.pos)<=2)));
    if(exiting.length){react(s,g,u,exiting);provoked=true;}
   }
   if(!u.hp)break;
   face(g,u,step);u.pos=step;u.movLeft-=terr(s,step).cost;revealAdjacent(s,g);
  }
 }else if(type==='defend')status(u,'Defend',1);
 else if(type==='disengage'){u.disengage=1;u.used.push('disengage');}
 else {
  if(type==='skill'){u.used.push(c.skill);u.cooldowns[c.skill]={left:spec.cooldown,applied:u.activations};}
  if((type==='strike'?u.range:spec.range)>1&&target&&!['charge','boarding','shadowstep','swap'].includes(spec?.kind))react(s,g,u,adjacent(s,g,u));
  if(u.hp){
   if(type==='strike')damage(s,u,target,atk(s,u),'Strike',{weapon:true,ranged:u.range>1});
   else switch(spec.kind){
    case 'powerStrike':damage(s,u,target,Math.round(attribute(u,'STR')*1.5),'Power Strike',{weapon:true});if(target.hp&&randomInt(s,1,100)<=25)status(target,'Stagger',1);break;
    case 'heal':heal(s,u,target,u.attributes.WIS*2);break;
    case 'pinning':damage(s,u,target,attribute(u,'DEX'),'Pinning Shot',{weapon:true,ranged:true});if(target.hp)status(target,'Pinned',1);break;
    case 'leech':{const lost=damage(s,u,target,u.attributes.INT,'Life Leech');heal(s,u,u,Math.ceil(lost/2));break;}
    case 'quickdraw':status(u,'Quickdraw',1);break;
    case 'taunt':for(const t of adjacentArea(s,g,u,2,'enemy'))status(t,'Taunt',1,{source:u.id});break;
    case 'shieldWall':for(const t of adjacentArea(s,g,u,1,'ally'))status(t,'Shield Wall',1);break;
    case 'parry':status(u,'Parry',1);break;
    case 'counter':status(u,'Counter',1);break;
    case 'counterstrike':status(u,'Counterstrike',1);break;
    case 'riposte':status(u,'Riposte',1);break;
    case 'snipe':damage(s,u,target,atk(s,u),c.skill,{defFactor:.5,weapon:true,ranged:true});break;
    case 'volley':case 'ricochet':case 'broadside':case 'momentum':{
     const hits=lineTargets(s,g,u,target,spec.range).slice(0,spec.kind==='ricochet'?3:Infinity);
     const input=spec.kind==='broadside'?attribute(u,'STR'):spec.kind==='momentum'?atk(s,u)+2*Math.min(3,s.units.filter(x=>x.team===u.team&&x.id!==u.id).reduce((n,x)=>n+x.attacksThisRound,0)):atk(s,u);
     for(const t of hits){if(!u.hp)break;damage(s,u,t,input,c.skill,{weapon:true,ranged:true});if(u.hp&&spec.kind==='broadside')push(s,g,u,t);}break;}
    case 'ambush':damage(s,u,target,atk(s,u)+(s.queue.indexOf(target.id)>=s.index?3:0),c.skill,{weapon:true});break;
    case 'weaponStance':u.stance=u.stance==='STR'?'DEF':'STR';break;
    case 'discipline':u.stance=u.stance==='DEX'?'STR':'DEX';break;
    case 'backstab':damage(s,u,target,atk(s,u)+(key(rear(g,target))===key(u.pos)?4:0),c.skill,{weapon:true});break;
    case 'poison':damage(s,u,target,attribute(u,'STR'),c.skill,{weapon:true});if(target.hp)status(target,'Poison',3);break;
    case 'camouflage':status(u,'Camouflage',1);revealAdjacent(s,g);break;
    case 'smoke':status(u,'Smoke',1);break;
    case 'silentGuard':status(u,'Silent Guard',1);revealAdjacent(s,g);break;
    case 'chi':damage(s,u,target,attribute(u,'WIS'),c.skill);if(target.hp)status(target,'Stun',1);break;
    case 'palm':{const cells=coneCells(g,u,target,spec.range),keys=new Set(cells.map(key));for(const t of living(s).filter(x=>x.team!==u.team&&keys.has(key(x.pos))).sort(byId))damage(s,u,t,attribute(u,'WIS'),c.skill,{element:'fire',ranged:true});for(const p of cells)if(terr(s,p).pass){s.fires=s.fires.filter(f=>f.key!==key(p));s.fires.push({key:key(p),until:s.round+1});}break;}
    case 'zone':status(u,'Zone Control',1);break;
    case 'slam':damage(s,u,target,attribute(u,'STR'),c.skill,{weapon:true});if(target.hp)status(target,'Stagger',1);break;
    case 'fortify':status(u,'Fortify',2);break;
    case 'shadow':damage(s,u,target,attribute(u,'DEX')+u.attunement.DREAM,c.skill,{weapon:true});break;
    case 'harvest':{const n=damage(s,u,target,Math.round(attribute(u,'STR')*1.5),c.skill,{weapon:true});if(u.hp)heal(s,u,u,n);break;}
    case 'trick':{damage(s,u,target,atk(s,u),c.skill,{weapon:true,ranged:true});const t=living(s).filter(x=>x.team!==u.team&&x.id!==target.id&&g.dist(target.pos,x.pos)<=2&&g.clearLine(target.pos,x.pos)).sort((a,b)=>g.dist(target.pos,a.pos)-g.dist(target.pos,b.pos)||byId(a,b))[0];if(t&&u.hp)damage(s,u,t,Math.ceil(atk(s,u)*.75),c.skill+' bounce',{weapon:true,ranged:true});break;}
    case 'kunai':{const crit=randomInt(s,1,100)<=20;damage(s,u,target,Math.round(attribute(u,'DEX')*(crit?1.5:1)),c.skill,{weapon:true,ranged:true});if(crit&&target.hp)status(target,'Bleed',2);break;}
    case 'charge':case 'boarding':case 'shadowstep':{const p=landing(s,g,u,target,spec.kind);if(spec.kind==='charge'&&key(p)!==key(u.pos)){const r=route(s,g,u,p);let provoked=false;for(const step of r.path){const exiting=living(s).filter(e=>e.team!==u.team&&e.ep>=1&&!has(e,'Disarm')&&((g.dist(e.pos,u.pos)===1&&g.dist(e.pos,step)!==1)||(has(e,'Zone Control')&&g.dist(e.pos,u.pos)<=2)));if(exiting.length&&!provoked){react(s,g,u,exiting);provoked=true;}if(!u.hp)break;face(g,u,step);u.pos=step;u.movLeft-=terr(s,step).cost;revealAdjacent(s,g);}if(!u.hp)break;}face(g,u,p);u.pos=p;revealAdjacent(s,g);damage(s,u,target,spec.kind==='charge'?attribute(u,'STR')*2:atk(s,u),c.skill,{weapon:true});if(spec.kind==='charge')push(s,g,u,target);if(spec.kind==='boarding'&&target.hp)status(target,'Stagger',1);break;}
    case 'iaido':damage(s,u,target,Math.round(atk(s,u)*(u.activations===1?1.6:1.3)),c.skill,{weapon:true});break;
    case 'resolve':drop(u,'Fear');drop(u,'Charm');status(u,'Resolve',2);break;
    case 'disarm':damage(s,u,target,atk(s,u),c.skill,{weapon:true});if(target.hp)status(target,'Disarm',1);break;
    case 'rally':for(const t of adjacentArea(s,g,u,2,'ally')){drop(t,'Fear');status(t,'Morale',2);}break;
    case 'formation':for(const t of adjacentArea(s,g,u,1,'ally').filter(t=>t.id!==u.id))status(t,'Formation Guard',1);break;
    case 'tacticalRally':for(const t of adjacentArea(s,g,u,2,'ally').filter(t=>t.id!==u.id))status(t,'AP Gift',1);break;
    case 'moraleBreak':for(const t of adjacentArea(s,g,u,2,'enemy'))status(t,'Morale Break',2);break;
    case 'flameblade':status(u,'Flameblade',2);break;
    case 'arcaneSlash':damage(s,u,target,attribute(u,'INT'),c.skill,{element:'arcane'});push(s,g,u,target);break;
    case 'elementalGuard':status(u,'Elemental Guard',2);break;
    case 'tempo':damage(s,u,target,attribute(u,'STR')+(living(s).some(t=>t.team===u.team&&['Bard','Dancer'].includes(t.className)&&g.dist(t.pos,u.pos)<=2)?3:0),c.skill,{weapon:true});break;
    case 'chant':for(const t of adjacentArea(s,g,u,2,'ally'))status(t,'Morale',2);break;
    case 'swap':{const p=u.pos;u.pos=target.pos;target.pos=p;revealAdjacent(s,g);break;}
    case 'intercept':status(target,'Intercept',1,{source:u.id});break;
    case 'showboat':status(u,'Morale',2);for(const t of adjacentArea(s,g,u,2,'enemy'))status(t,'Morale Break',1);break;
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
 const s={version:RULE_VERSION,seed:String(setup.seed??'playtest'),encounterId:setup.encounterId??null,mode:setup.mode??'skirmish',reward:setup.reward??0,rng:hash(setup.seed??'playtest'),board:{shape,options:clone(g.GRID.shapeOptions),obstacles:clone(obstacles),terrain:clone(terrain)},objective:{...clone(o),held:0},round:0,queue:[],index:0,units:[],skillSpecs:{},outcome:null,reason:null,events:[],fires:[]};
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
  s.units.push({id,name:String(input.name??c.name).slice(0,120),characterId:cid,className:c.name,team:input.team,pos:{x:p.x,y:p.y},attributes:clone(c.stats),attunement:clone(c.attunement),stats,range:stats.range,hp:stats.maxHp,ap:0,apMax:c.resources.AP,ep:0,epMax:c.resources.EP,mov:c.resources.MOV,movLeft:0,skills:[...skills],statuses:[],cooldowns:{},activations:0,used:[],damaged:false,disengage:0,facing:input.team==='ally'?0:(shape==='square'?2:3),stance:null,attacksThisRound:0});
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
  for(const n of u.skills){const spec=s.skillSpecs[n];if(!spec)continue;if(spec.target==='self')cmds.push({actor:u.id,type:'skill',skill:n});else if(spec.target==='cell'){for(const k of g.GRID.playable)cmds.push({actor:u.id,type:'skill',skill:n,to:pos(k)});}else for(const t of living(s))cmds.push({actor:u.id,type:'skill',skill:n,target:t.id});}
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
   if(spec.damage)return 100-(t?.hp??0)/10;
   if(spec.kind==='slip'){const d=p=>Math.min(...foes.map(t=>g.dist(p,t.pos)));return 25+(d(u.pos)-d(c.to))*4;}
   if(['weaponStance','discipline'].includes(spec.kind))return u.stance?1:55;
   if(['formation','tacticalRally','intercept','swap'].includes(spec.kind)&&!living(s).some(t=>t.team===u.team&&t.id!==u.id))return 0;
   if(spec.kind==='tacticalRally'||spec.kind==='chant')return living(s).filter(t=>t.team===u.team&&g.dist(t.pos,u.pos)<=2).length>1?65:4;
   if(['parry','riposte','counter','counterstrike','zone','fortify','formation','rally','moraleBreak','showboat','flameblade','elementalGuard','resolve','camouflage','smoke','silentGuard','intercept','swap'].includes(spec.kind))return adjacent(s,g,u).length?42:8;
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
