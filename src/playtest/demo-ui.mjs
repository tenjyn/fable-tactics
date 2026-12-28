import {createBattle,applyCommand,legalCommands,chooseAI,makeReplay,replay,getActor,getGeometry,RULE_VERSION} from './martial-engine.mjs';
import {awardEncounter,levelAt} from './martial-xp.mjs';
import {normalizeParty,PARTY_KEY} from '../core/contracts.mjs';
import {TERRAIN} from '../combat/terrain.mjs';
import {MARTIAL_CLASSES,MARTIAL_SPECS} from './martial-skills.mjs';
const XP_KEY='ft_first_encounter_xp_v1';
const data=window.FABLE_DATA,$=id=>document.getElementById(id),SAVE='ft_first_encounter_v1';
let setup=null,state=null,commands=[],imported=null,stage=0,party=null,runId=null;
const encounters=[{name:'Roadside ambush',enemies:['Rogue','Fighter'],type:'rout',reward:100},{name:'Hold the crossroads',enemies:['Warden','Archer','Scout'],type:'hold',reward:200},{name:'Last stand',enemies:['Knight','Samurai','Gunslinger'],type:'survive',reward:300}];
const message=t=>$('status').textContent=t;
const safe=fn=>()=>{try{fn();}catch(e){message(e.message);}};
for(const id of ['ally','ally2','ally3']){
 
 for(const c of data.CLASS_DATABASE.filter(c=>['Knight','Fighter','Archer','Scout','Monk','Samurai'].includes(c.name)))$(id).append(new Option(c.name,c.name));
}
$('ally').value='Knight';$('ally2').value='Warden';$('ally2').value='Archer';$('ally3').value='Monk';
const svg=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
function commit(c){if(commands.length>=10000)throw Error('Replay command limit');const next=applyCommand(state,c);commands.push(c);state=next;advanceEnemy();render();}
function label(c){const name=state.units.find(u=>u.id===c.target)?.name??'';if(c.type==='skill')return c.skill+(name?' → '+name:c.to?' → '+c.to.x+','+c.to.y:'');if(c.type==='strike')return 'Strike → '+name;if(c.type==='move')return 'Move '+c.to.x+','+c.to.y;return c.type[0].toUpperCase()+c.type.slice(1);}
function advanceEnemy(){let n=0;while(!state.outcome&&getActor(state)?.team==='enemy'&&n++<250){const c=chooseAI(state);if(!c)throw Error('Enemy has no legal command');state=applyCommand(state,c);commands.push(c);}if(!state.outcome&&getActor(state)?.team==='enemy')throw Error('Enemy command limit');}
function render(){
 for(const id of ['ai-step','ai-battle','save','export','undo','award'])$(id).disabled=!state;
 if(!state)return;
 $('next').disabled=state.outcome!=='ally'||stage>=2; $('result').textContent=state.outcome?(state.outcome==='ally'?(stage===2?'Campaign victory!':'Victory! Continue to the next encounter.'):'Defeat or draw. Retry this encounter.'):'Encounter '+(stage+1)+' / 3 — '+encounters[stage].name;
 if(state.outcome==='ally'){try{localStorage.setItem(XP_KEY,JSON.stringify(awardEncounter(JSON.parse(localStorage.getItem(XP_KEY)??'null'),setup,state)));}catch(e){message(e.message);}}
 const active=getActor(state),legal=legalCommands(state),g=getGeometry(state),geom=g.computeHexGeometry(48),board=$('board');
 $('battle-title').textContent=state.outcome?'Result: '+state.outcome+' ('+state.reason+')':'Round '+state.round+' / '+state.objective.roundLimit;
 $('actor').textContent=state.outcome?'Encounter complete.':active.name+' — '+active.team+' | AP '+active.ap+' / '+active.apMax+' | EP '+active.ep+' / '+active.epMax+' | MOV '+active.movLeft;
 $('objective-info').textContent='Objective: '+state.objective.type+(state.objective.type==='hold'?' · held '+state.objective.held+'/'+state.objective.holdRounds+' rounds':'');
 $('skill-list').textContent=active?.skills.map(n=>n+(state.skillSpecs[n]?' (CD '+(active.cooldowns[n]?.left??0)+')':' ('+(MARTIAL_SPECS[n]?.deferred??'awaiting reconciliation')+')')).join(' · ')??'';
 board.replaceChildren();board.setAttribute('viewBox','0 0 '+Math.ceil(geom.width+12)+' '+Math.ceil(geom.height+12));
 const colors={plain:'#a08b65',road:'#918577',forest:'#537954',hill:'#b88c50',swamp:'#76824b',water:'#548bb6'};
 const moves=new Map(legal.filter(c=>c.type==='move').map(c=>[c.to.x+','+c.to.y,c]));
 for(const k of g.GRID.playable){
  const [x,y]=k.split(',').map(Number),p=geom.positions[y][x],cx=p.left+geom.offsetX+24+6,cy=p.top+geom.offsetY+geom.cellHeight/2+6;
  const terrain=state.board.terrain.find(t=>t[0]===k)?.[1]??'plain',cell=svg('polygon',{points:g.hexPolygonPoints(cx,cy,23),fill:g.hasObs(x,y)?'#44382a':colors[terrain],stroke:'#302619','stroke-width':1});
  const c=moves.get(k);if(c){cell.setAttribute('class','legal');cell.setAttribute('role','button');cell.setAttribute('tabindex','0');cell.setAttribute('aria-label',label(c));cell.addEventListener('click',safe(()=>commit(c)));cell.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();safe(()=>commit(c))();}});}
  board.append(cell);
  if(state.objective.type==='hold'&&state.objective.cell.x===x&&state.objective.cell.y===y)board.append(svg('circle',{cx,cy,r:20,fill:'none',stroke:'#f5dc91','stroke-width':3,'pointer-events':'none'}));
  const unit=state.units.find(u=>u.hp&&u.pos.x===x&&u.pos.y===y);
  if(unit){board.append(svg('circle',{cx,cy,r:16,fill:unit.team==='ally'?'#365e92':'#963d42',stroke:unit.id===active?.id?'white':'#17100b','stroke-width':2,'pointer-events':'none'}));const sprite=svg('image',{x:cx-13,y:cy-15,width:26,height:26,href:'assets/demo/'+(unit.team==='ally'?'hero':'foe')+'.svg','pointer-events':'none'});board.append(sprite);const facing=g.hexNeighbors(x,y)[unit.facing];const axial=g.offsetToAxial(facing.x,facing.y),here=g.offsetToAxial(x,y),dx=(axial.q-here.q)*36,dy=((axial.r-here.r)+(axial.q-here.q)/2)*geom.cellHeight;const len=Math.hypot(dx,dy)||1;board.append(svg('line',{x1:cx+dx/len*12,y1:cy+dy/len*12,x2:cx+dx/len*21,y2:cy+dy/len*21,stroke:'#fff','stroke-width':3,'pointer-events':'none'}));}
 }
 $('units').replaceChildren();for(const u of state.units){const sp=document.createElement('span');sp.textContent=u.name+' ('+u.team+') '+u.hp+'/'+u.stats.maxHp+' HP · EP '+u.ep+(u.stance?' · '+u.stance+' stance':'')+(u.statuses.length?' · '+u.statuses.map(x=>x.name).join(', '):'');$('units').append(sp);}
 $('commands').replaceChildren();for(const c of legal.filter(c=>c.type!=='move'&&active?.team==='ally')){const b=document.createElement('button');b.textContent=label(c);b.addEventListener('click',safe(()=>commit(c)));$('commands').append(b);}
 $('events').textContent=state.events.slice(-60).map(e=>JSON.stringify(e)).join('\n');
 $('ai-step').disabled=$('ai-battle').disabled=!!state.outcome;$('undo').disabled=!commands.length;
 $('award').disabled=!(state.outcome==='ally'&&setup.mode==='campaign');
 try{const l=JSON.parse(localStorage.getItem(XP_KEY)??'{"characters":[]}');$('xp').textContent='Playtest XP: '+l.characters.map(c=>c.name+' '+c.xp+' XP (level '+levelAt(c.xp).level+')').join(' · ');}catch(e){$('xp').textContent='XP ledger unavailable';}
}
$('import-party').onclick=safe(()=>{const p=normalizeParty(localStorage.getItem(PARTY_KEY),data.CLASS_DATABASE.map(c=>c.name));const allowed=['Knight','Fighter','Archer','Scout','Monk','Samurai'];if(p.allies.length!==3||p.allies.some(u=>!allowed.includes(u.tpl)))throw Error('Choose exactly three supported allies in Party Builder');imported=p.allies.map(u=>({className:u.tpl,name:u.name,team:'ally'}));$('party-note').textContent='Saved party ready.';});
function beginStage(){const e=encounters[stage],board={shape:'hex',options:{radius:3}},g=getGeometry({board:{...board,obstacles:[],terrain:[]}});setup={seed:runId+'-'+stage,mode:'campaign',encounterId:runId+'-'+stage,reward:e.reward,units:[...party.map((u,i)=>({...u,characterId:runId+'-'+i})),...e.enemies.map(className=>({className,team:'enemy'}))],board,objective:{type:e.type,roundLimit:e.type==='survive'?5:30,...(e.type==='hold'?{cell:g.centerHex(),holdRounds:2}:{})}};state=createBattle(setup,data);commands=[];advanceEnemy();render();}
$('start').onclick=safe(()=>{stage=0;runId=crypto.randomUUID();party=imported??['ally','ally2','ally3'].map(id=>({className:$(id).value,team:'ally'}));beginStage();});
$('next').onclick=safe(()=>{if(state?.outcome!=='ally'||stage>=2)return;stage++;beginStage();});
$('retry').onclick=safe(()=>{if(!party)throw Error('Start a campaign first');beginStage();});
$('ai-step').onclick=safe(()=>{const c=chooseAI(state);if(c)commit(c);});
$('ai-battle').onclick=safe(()=>{let n=0;while(!state.outcome&&n<250&&commands.length<10000){const c=chooseAI(state);if(!c)break;state=applyCommand(state,c);commands.push(c);n++;}render();message(n+' AI commands executed.');});
$('save').onclick=safe(()=>{localStorage.setItem(SAVE,JSON.stringify({stage,party,runId,record:makeReplay(setup,commands,data)}));message('Playtest saved separately.');});
function load(raw){const saved=JSON.parse(raw),r=saved.record;if(!Number.isInteger(saved.stage)||saved.stage<0||saved.stage>2||!Array.isArray(saved.party)||saved.party.length!==3||typeof saved.runId!=='string')throw Error('Invalid demo save');const s=replay(r,data);stage=saved.stage;party=saved.party;runId=saved.runId;setup=r.setup;commands=r.commands;state=s;advanceEnemy();render();message('Verified replay loaded.');}
$('load').onclick=safe(()=>{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('No playtest saved');load(raw);});
$('undo').onclick=safe(()=>{throw Error('Undo disabled in campaign demo');message('Previous exact state restored.');});
$('export').onclick=safe(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({stage,party,runId,record:makeReplay(setup,commands,data)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='fable-martial-replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);});
$('replay-file').onchange=async()=>{try{const f=$('replay-file').files[0];if(!f)return;if(f.size>5000000)throw Error('Replay too large');load(await f.text());}catch(e){message(e.message);}finally{$('replay-file').value='';}};
$('award').onclick=safe(()=>{const old=JSON.parse(localStorage.getItem(XP_KEY)??'null'),next=awardEncounter(old,setup,state);localStorage.setItem(XP_KEY,JSON.stringify(next));render();message('Campaign XP recorded once for this encounter ID in the playtest ledger.');});
render();
