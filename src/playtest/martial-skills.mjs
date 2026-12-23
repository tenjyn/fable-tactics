import {skillSpec as priority} from './skills.mjs';
export const MARTIAL_CLASSES=Object.freeze(['Knight','Archer','Scout','Fighter','Rogue','Monk','Warden','Reaper','Gunslinger','Ninja','Samurai','Pirate','Brigadier','Privateer','Spellblade','Skaldblade','Shadowguard','Swashbuckler']);
const spec=(kind,target,range,damage=false,extra={})=>({kind,target,range,damage,...extra});
export const MARTIAL_SPECS=Object.freeze({
 'Parry':spec('parry','self',0),
 'Snipe':spec('snipe','enemy',6,true,{weapon:true}),
 'Volley':spec('volley','enemy',5,true,{weapon:true,line:true}),
 'Slipstream Step':spec('slip','cell',0),
 'Trap Sense':{deferred:'Requires hidden trap/detection subsystem; passive, not a selectable action.'},
 'Ambush':spec('ambush','enemy',1,true,{weapon:true}),
 'Counter':spec('counter','self',0),
 'Weapon Stance':spec('weaponStance','self',0),
 'Backstab':spec('backstab','enemy',1,true,{weapon:true}),
 'Poisoned Dagger':spec('poison','enemy',1,true,{weapon:true}),
 'Camouflage':spec('camouflage','self',0),
 'Counterstrike':spec('counterstrike','self',0),
 'Chi Strike':spec('chi','enemy',1,true),
 'Palm of Flame':spec('palm','enemy',2,true,{cone:true,element:'fire'}),
 'Zone Control':spec('zone','self',0),
 'Shield Slam':spec('slam','enemy',1,true,{weapon:true}),
 'Fortify':spec('fortify','self',0),
 'Shadow Strike':spec('shadow','enemy',1,true,{weapon:true}),
 'Harvest Soul':spec('harvest','enemy',1,true,{weapon:true}),
 'Fade Step':{deferred:'Requires a canonical shadow-tile designation; no terrain type is silently reclassified.'},
 'Trick Shot':spec('trick','enemy',4,true,{weapon:true}),
 'Ricochet':spec('ricochet','enemy',3,true,{weapon:true,line:true}),
 'Smoke Vanish':spec('smoke','self',0),
 'Kunai Throw':spec('kunai','enemy',3,true,{weapon:true}),
 'Shadowstep':spec('shadowstep','enemy',4,true,{weapon:true}),
 'Iaido Strike':spec('iaido','enemy',1,true,{weapon:true}),
 'Discipline Stance':spec('discipline','self',0),
 'Resolve':spec('resolve','self',0),
 'Disarm':spec('disarm','enemy',1,true,{weapon:true}),
 'Broadside':spec('broadside','enemy',3,true,{weapon:true,line:true}),
 'Rally or Rum':spec('rally','self',0),
 'Charge':spec('charge','enemy',4,true,{weapon:true}),
 'Formation Guard':spec('formation','self',0),
 'Tactical Rally':spec('tacticalRally','self',0),
 'Boarding Action':spec('boarding','enemy',2,true,{weapon:true}),
 'Morale Breaker':spec('moraleBreak','self',0),
 'Naval Tactics':{deferred:'Water is impassable under R01; boats/swimming/naval terrain need an approved traversal policy.'},
 'Flameblade':spec('flameblade','self',0),
 'Arcane Slash':spec('arcaneSlash','enemy',1,true,{element:'arcane'}),
 'Elemental Guard':spec('elementalGuard','self',0),
 'Tempo Strike':spec('tempo','enemy',1,true,{weapon:true}),
 'Chant Rally':spec('chant','self',0),
 'Momentum Slash':spec('momentum','enemy',3,true,{weapon:true,line:true}),
 'Swap Places':spec('swap','ally',2),
 'Intercept':spec('intercept','ally',2),
 'Silent Guard':spec('silentGuard','self',0),
 'Parry-Riposte':spec('riposte','self',0),
 'Showboat':spec('showboat','self',0)
});
export function skillSpec(name,metadata){
 const x=MARTIAL_SPECS[name];
 if(x?.deferred)return null;
 if(!x){const p=priority(name,metadata);return p?{...p,weapon:['Power Strike','Pinning Shot'].includes(name)}:null;}
 const m=metadata[name];if(!m||![m.ap,m.ep,m.cooldown].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Invalid metadata '+name);
 return {name,...x,ap:m.ap,ep:m.ep,cooldown:m.cooldown};
}
