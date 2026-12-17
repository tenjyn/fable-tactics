import {calculateDamage,compareInitiative,initiativeScore} from './rules.mjs';
export function createRules({tAt,TERRAIN,rand,clamp,escapeHtml,G}){
function effAtk(u){ const t=u.pos? tAt(u.pos.x,u.pos.y) : TERRAIN.plain; return u.stats.atk + (u.temp.atkBuff||0) + (t.atk||0); }
function effDef(u){ const t=u.pos? tAt(u.pos.x,u.pos.y) : TERRAIN.plain; return u.stats.def + (u.temp.defBonus||0) + (u.temp.defend?2:0) + (t.def||0); }
function computeDamage(atk,def){return calculateDamage(atk,def,rand);}
function applyDamage(target,dmg,log,msg){
  let remaining=dmg;
  if(target.temp.shield && remaining>0){
    const used=Math.min(target.temp.shield, remaining);
    target.temp.shield -= used;
    remaining -= used;
    log(`${escapeHtml(target.name)}'s shield absorbs <span class="heal">${used}</span>.`);
  }
  if(remaining>0){
    target.hp=clamp(target.hp-remaining,0,target.stats.maxHp);
    if(msg) log(msg);
    if(target.hp===0){ target.dead=true; log(`<b>${escapeHtml(target.name)}</b> is defeated.`); }
  } else {
    if(msg) log(msg.replace(/for.+/, 'but it was fully absorbed.'));
  }
}
function living(team){ return G.units.filter(u=>u.team===team && !u.dead); }
function anyLiving(team){ return living(team).length>0; }

function initiativeOrder(){return G.units.filter(u=>!u.dead).sort(compareInitiative);}

return {effAtk,effDef,computeDamage,applyDamage,living,anyLiving,initiativeScore,initiativeOrder};
}
