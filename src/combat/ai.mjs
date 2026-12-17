export function performAiTurn(u,{living,AbilityLib,inRange,clearLine,choice,log,render,endTurn,effAtk,effDef,computeDamage,applyDamage,adjacentEnemies,dist,aStar,getUnitAt,tAt,hexNeighbors,inBounds,hasObs,escapeHtml}){
    const foes=living(u.team==='ally'?'enemy':'ally');
    const ready=u.abilities.filter(a=>a.cd===0).map(a=>({a,tpl:AbilityLib[a.key]}));

    // Support if useful
    const allyPool=living(u.team);
    const lowAlly = allyPool.slice().sort((a,b)=>(a.hp/a.stats.maxHp)-(b.hp/b.stats.maxHp))[0];
    const canHeal = ready.find(x=>x.tpl===AbilityLib.Heal) && lowAlly && inRange(u,lowAlly,3) && clearLine(u.pos,lowAlly.pos) && lowAlly.hp<=lowAlly.stats.maxHp-10;
    if(canHeal){ AbilityLib.Heal.use(u, lowAlly, log); ready.find(x=>x.tpl===AbilityLib.Heal).a.cd=AbilityLib.Heal.cooldown; render(); return endTurn(); }
    const canShield = ready.find(x=>x.tpl===AbilityLib.Shield) && lowAlly && inRange(u,lowAlly,3) && clearLine(u.pos,lowAlly.pos) && (lowAlly.temp.shield||0)<8;
    if(canShield){ AbilityLib.Shield.use(u, lowAlly, log); ready.find(x=>x.tpl===AbilityLib.Shield).a.cd=AbilityLib.Shield.cooldown; render(); return endTurn(); }

    // Offensive ability
    const damaging=ready.filter(x=>x.tpl?.target==='enemy');
    const usable=damaging.find(x=>foes.some(t=>inRange(u,t,x.tpl.range||1) && (x.tpl.range===1 || clearLine(u.pos,t.pos))));
    if(usable){
      const rng=usable.tpl.range||1;
      const cands=foes.filter(t=>inRange(u,t,rng) && (rng===1 || clearLine(u.pos,t.pos)));
      const t=choice(cands);
      if(!usable.tpl.requiresCell && usable.tpl.use(u,t,log)!==false){ usable.a.cd=usable.tpl.cooldown||0; render(); return endTurn(); }
    }

    // Basic attack
    const attackables=foes.filter(t=>inRange(u,t,u.range) && (u.range===1 || clearLine(u.pos,t.pos)));
    if(attackables.length){
      const t=attackables.slice().sort((a,b)=> (effDef(a)) - (effDef(b)) )[0];
      const atk=effAtk(u), def=effDef(t);
      const dmg=computeDamage(atk,def);
      applyDamage(t,dmg,log,`${escapeHtml(u.name)} attacks ${escapeHtml(t.name)} for <span class="dmg">-${dmg}</span>.`);
      render(); return endTurn();
    }

    // Disengage if threatened by EP and low HP
    const adjThreats = adjacentEnemies(u).filter(e=>e.ep>0);
    if(adjThreats.length && u.hp <= Math.ceil(u.stats.maxHp*0.35)){
      u.temp.disengaged=true;
      log(`${escapeHtml(u.name)} disengages to avoid punishment.`);
      render(); return endTurn();
    }

    // Move via A* on the hex grid
    const target=foes.slice().sort((a,b)=>dist(u.pos,a.pos)-dist(u.pos,b.pos))[0];
    if(target){
      const maxMove=u.mov ?? 0;
      if(maxMove>0 && !u.statuses.some(s=>s.key==='Root')){
        const path = aStar(u.pos, target.pos);
        if(path && path.length>=2){
          let remaining=maxMove;
          let dest=null;
          for(let i=1;i<path.length;i++){
            const step=path[i];
            const occ=getUnitAt(step.x,step.y);
            if(occ && occ.id!==u.id) break;
            const stepCost=tAt(step.x,step.y).cost ?? 1;
            if(stepCost>remaining) break;
            remaining-=stepCost;
            dest={x:step.x,y:step.y};
          }
          if(dest){
            const beforeAdj=adjacentEnemies(u).filter(e=>e.ep>0);
            u.pos=dest;
            const afterAdj=adjacentEnemies(u);
            const provoking=beforeAdj.filter(e=>!afterAdj.some(a=>a.id===e.id));
            if(provoking.length && !u.temp.disengaged){
              const e=provoking[0];
              e.ep=Math.max(0,e.ep-1);
              const atk=effAtk(e);
              const def=effDef(u);
              const dmg=computeDamage(atk,def);
              applyDamage(u,dmg,log,`${escapeHtml(e.name)} makes an <b>engagement strike</b> on ${escapeHtml(u.name)} for <span class="dmg">-${dmg}</span>.`);
              if(u.dead){ render(); return endTurn(); }
            }
            log(`${escapeHtml(u.name)} advances via terrain to (${dest.x},${dest.y}).`);
            render(); return endTurn();
          }
        }
        let best=null;
        let bestDist=Infinity;
        for(const nb of hexNeighbors(u.pos.x,u.pos.y)){
          const {x:nx,y:ny}=nb;
          if(!inBounds(nx,ny)) continue;
          if(hasObs(nx,ny)) continue;
          const terr=tAt(nx,ny);
          if(!terr.pass) continue;
          if((terr.cost ?? 1)>maxMove) continue;
          if(getUnitAt(nx,ny)) continue;
          const d=dist({x:nx,y:ny}, target.pos);
          if(d<bestDist){ bestDist=d; best={x:nx,y:ny}; }
        }
        if(best){
          const beforeAdj=adjacentEnemies(u).filter(e=>e.ep>0);
          u.pos=best;
          const afterAdj=adjacentEnemies(u);
          const provoking=beforeAdj.filter(e=>!afterAdj.some(a=>a.id===e.id));
          if(provoking.length && !u.temp.disengaged){
            const e=provoking[0];
            e.ep=Math.max(0,e.ep-1);
            const atk=effAtk(e);
            const def=effDef(u);
            const dmg=computeDamage(atk,def);
            applyDamage(u,dmg,log,`${escapeHtml(e.name)} makes an <b>engagement strike</b> on ${escapeHtml(u.name)} for <span class="dmg">-${dmg}</span>.`);
            if(u.dead){ render(); return endTurn(); }
          }
          log(`${escapeHtml(u.name)} inches forward across the hexes.`);
          render(); return endTurn();
        }
      }
    }
    u.temp.defend=true; log(`${escapeHtml(u.name)} defends.`); render(); endTurn();
}
