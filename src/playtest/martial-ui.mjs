import {createBattle,applyCommand,legalCommands,chooseAI,makeReplay,replay,getActor,getGeometry,RULE_VERSION} from './martial-engine.mjs';
import {XP_KEY,awardEncounter,levelAt} from './martial-xp.mjs';
import {normalizeParty,PARTY_KEY} from '../core/contracts.mjs';
import {TERRAIN} from '../combat/terrain.mjs';
import {MARTIAL_CLASSES,MARTIAL_SPECS} from './martial-skills.mjs';
const data=window.FABLE_DATA,$=id=>document.getElementById(id),SAVE='ft_martial_replay_v01';
let setup=null,state=null,commands=[],imported=null;
const message=t=>$('status').textContent=t;
const safe=fn=>()=>{try{fn();}catch(e){message(e.message);}};
for(const id of ['ally','ally2','enemy','enemy2']){
 if(id.endsWith('2'))$(id).append(new Option('None',''));
 for(const c of data.CLASS_DATABASE.filter(c=>MARTIAL_CLASSES.includes(c.name)))$(id).append(new Option(c.name,c.name));
}
$('ally').value='Knight';$('ally2').value='Warden';$('enemy').value='Fighter';$('enemy2').value='Archer';
const svg=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
function commit(c){if(commands.length>=10000)throw Error('Replay command limit');const next=applyCommand(state,c);commands.push(c);state=next;render();}
function label(c){const name=state.units.find(u=>u.id===c.target)?.name??'';if(c.type==='skill')return c.skill+(name?' → '+name:c.to?' → '+c.to.x+','+c.to.y:'');if(c.type==='strike')return 'Strike → '+name;if(c.type==='move')return 'Move '+c.to.x+','+c.to.y;return c.type[0].toUpperCase()+c.type.slice(1);}
function render(){
 for(const id of ['ai-step','ai-battle','save','export','undo','award'])$(id).disabled=!state;
 if(!state)return;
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
  if(unit){board.append(svg('circle',{cx,cy,r:16,fill:unit.team==='ally'?'#365e92':'#963d42',stroke:unit.id===active?.id?'white':'#17100b','stroke-width':2,'pointer-events':'none'}));const text=svg('text',{x:cx,y:cy+4,'text-anchor':'middle','font-size':11,fill:'white','pointer-events':'none'});text.textContent=unit.className.slice(0,3);board.append(text);const facing=g.hexNeighbors(x,y)[unit.facing];const axial=g.offsetToAxial(facing.x,facing.y),here=g.offsetToAxial(x,y),dx=g.GRID.shapeKey==='square'?(facing.x-x)*48:(axial.q-here.q)*36,dy=g.GRID.shapeKey==='square'?(facing.y-y)*48:((axial.r-here.r)+(axial.q-here.q)/2)*geom.cellHeight;const len=Math.hypot(dx,dy)||1;board.append(svg('line',{x1:cx+dx/len*12,y1:cy+dy/len*12,x2:cx+dx/len*21,y2:cy+dy/len*21,stroke:'#fff','stroke-width':3,'pointer-events':'none'}));}
 }
 $('units').replaceChildren();for(const u of state.units){const sp=document.createElement('span');sp.textContent=u.name+' ('+u.team+') '+u.hp+'/'+u.stats.maxHp+' HP · EP '+u.ep+(u.stance?' · '+u.stance+' stance':'')+(u.statuses.length?' · '+u.statuses.map(x=>x.name).join(', '):'');$('units').append(sp);}
 $('commands').replaceChildren();for(const c of legal.filter(c=>c.type!=='move')){const b=document.createElement('button');b.textContent=label(c);b.addEventListener('click',safe(()=>commit(c)));$('commands').append(b);}
 $('events').textContent=state.events.slice(-60).map(e=>JSON.stringify(e)).join('\n');
 $('ai-step').disabled=$('ai-battle').disabled=!!state.outcome;$('undo').disabled=!commands.length;
 $('award').disabled=!(state.outcome==='ally'&&setup.mode==='campaign');
 try{const l=JSON.parse(localStorage.getItem(XP_KEY)??'{"characters":[]}');$('xp').textContent='Playtest XP: '+l.characters.map(c=>c.name+' '+c.xp+' XP (level '+levelAt(c.xp).level+')').join(' · ');}catch(e){$('xp').textContent='XP ledger unavailable';}
}
$('import-party').onclick=safe(()=>{const p=normalizeParty(localStorage.getItem(PARTY_KEY),data.CLASS_DATABASE.map(c=>c.name));const next=[...p.allies.map(u=>({className:u.tpl,name:u.name,team:'ally',characterId:u.characterId})),...p.enemies.map(u=>({className:u.tpl,name:u.name,team:'enemy',characterId:u.characterId}))];if(!next.some(x=>x.team==='ally')||!next.some(x=>x.team==='enemy'))throw Error('Saved party needs both teams');imported=next;$('party-note').textContent=imported.length+' saved units ready for next encounter.';});
$('start').onclick=safe(()=>{
 const units=imported??[['ally','ally'],['ally2','ally'],['enemy','enemy'],['enemy2','enemy']].filter(([id])=>$(id).value).map(([id,team])=>({className:$(id).value,team}));
 const type=$('objective').value,board={shape:'square',options:{width:8,height:8}},g=getGeometry({board:{...board,obstacles:[],terrain:[]}});
 const next={seed:$('seed').value,mode:$('campaign').value,encounterId:crypto.randomUUID(),reward:Number($('reward').value),units,board,objective:{type,roundLimit:Number($('round-limit').value),...(type==='hold'?{cell:g.centerHex(),holdRounds:Number($('hold-rounds').value)}:{})}};
 const s=createBattle(next,data);setup=next;state=s;commands=[];message('Encounter started. Select highlighted squares to move.');render();
});
$('ai-step').onclick=safe(()=>{const c=chooseAI(state);if(c)commit(c);});
$('ai-battle').onclick=safe(()=>{let n=0;while(!state.outcome&&n<250&&commands.length<10000){const c=chooseAI(state);if(!c)break;state=applyCommand(state,c);commands.push(c);n++;}render();message(n+' AI commands executed.');});
$('save').onclick=safe(()=>{localStorage.setItem(SAVE,JSON.stringify(makeReplay(setup,commands,data)));message('Playtest saved separately.');});
function load(raw){const r=JSON.parse(raw),s=replay(r,data);setup=r.setup;commands=r.commands;state=s;render();message('Verified replay loaded.');}
$('load').onclick=safe(()=>{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('No playtest saved');load(raw);});
$('undo').onclick=safe(()=>{const next=commands.slice(0,-1),s=replay(makeReplay(setup,next,data),data);commands=next;state=s;render();message('Previous exact state restored.');});
$('export').onclick=safe(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(makeReplay(setup,commands,data),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='fable-martial-replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);});
$('replay-file').onchange=async()=>{try{const f=$('replay-file').files[0];if(!f)return;if(f.size>5000000)throw Error('Replay too large');load(await f.text());}catch(e){message(e.message);}finally{$('replay-file').value='';}};
$('award').onclick=safe(()=>{const old=JSON.parse(localStorage.getItem(XP_KEY)??'null'),next=awardEncounter(old,setup,state);localStorage.setItem(XP_KEY,JSON.stringify(next));render();message('Campaign XP recorded once for this encounter ID in the playtest ledger.');});
render();
