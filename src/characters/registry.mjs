import {CLASS_DATA} from '../../data/class-progression.mjs';
import {officialClassPolicy} from './official-policy.mjs';

const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const clone=x=>JSON.parse(JSON.stringify(x));
export const REGISTRY_VERSION=1;
export const BEHAVIOR_DESCRIPTIONS=Object.freeze({
 buffSelfGuard:'Self Guard: +50% base DEF (rounded up); nominal 1-turn duration.',
 buffAllyGuard:'Guard on one ally; +50% base DEF (rounded up).',
 buffSelfInspire:'Self Inspire: +2 ATK and SPD for 2 turns.',
 buffAllyInspire:'Inspire on one ally: +2 ATK and SPD for 2 turns.',
 attackRanged:'Single-target normal derived-ATK damage; no bespoke extra effect.',
 attackMelee:'Single-target normal derived-ATK damage; no bespoke extra effect.',
 attackRangedRoot:'Single-target normal damage plus Root if the target survives.',
 attackMeleeBleed:'Single-target normal damage plus Bleed if the target survives.',
 attackLifeSteal:'Normal damage and healing equal to half rolled damage, rounded up (before shield absorption).',
 heal:'Restore up to 18 HP to one ally.',
 root:'Apply Root to one enemy for 1 turn.',
 moveSlipstream:'Choose a free hex within skill range or MOV; cannot use while rooted.',
 moveBlink:'Choose a free hex within range; Root bypass currently permitted.',
 teleportAlly:'Move an ally or self to a free hex within caster range.',
 quickdraw:'Apply temporary Quickdraw; current end-turn cleanup may remove it before initiative changes.',
 swap:'Exchange positions with one ally; self-target can be a no-op.',
 builtInHeal:'Restore up to 16 HP to one ally; range 3 and cooldown 2.',
 builtInPowerStrike:'1.5 × effective ATK, rounded up, through normal damage formula; cooldown 1; no stagger.'
});
const AI_SUPPORTED=new Set(['builtInHeal','attackRanged','attackMelee','attackRangedRoot','attackMeleeBleed','attackLifeSteal','root','builtInPowerStrike']);
export function buildRegistry(data,lore=CLASS_DATA){
 if(!data||!Array.isArray(data.CLASS_DATABASE)||typeof data.computeDerivedStats!=='function')throw Error('Combat class source unavailable');
 const combat=new Map(data.CLASS_DATABASE.map(x=>[x.name,x]));
 const base=new Map(lore.map(x=>[x.name,x]));
 if(combat.size!==data.CLASS_DATABASE.length||base.size!==lore.length)throw Error('Duplicate source class name');
 const advanced=[],specialties=[];
 for(const b of lore){
  for(const a of b.advanced??[]){
   const aid='advanced:'+slug(b.name)+'/'+slug(a.name);
   advanced.push({id:aid,baseId:'class:'+slug(b.name),name:a.name,description:a.description});
   for(const s of a.specialties??[])specialties.push({id:'prestige:'+slug(b.name)+'/'+slug(a.name)+'/'+slug(s.name),parentId:aid,baseId:'class:'+slug(b.name),name:s.name,description:s.description});
  }
 }
 const names=[...new Set([...combat.keys(),...base.keys()])].sort((a,b)=>a.localeCompare(b));
 const roster=names.map(name=>{
  const c=combat.get(name),b=base.get(name),paths=advanced.filter(a=>a.name===name).map(a=>a.id);
  return {id:'class:'+slug(name),name,description:b?.description??null,source:{combat:!!c,explorerBase:!!b},
   classification:paths.length?'tier-conflict':b?'explorer-base':'combat-only-unclassified',
   official:officialClassPolicy(name,!!c),playable:!!c,combat:c?{...clone(c),derived:data.computeDerivedStats(c)}:null,
   advancedIds:advanced.filter(a=>a.baseId==='class:'+slug(name)).map(a=>a.id),sameNameAdvancedIds:paths};
 });
 const allSkills=[...new Set(data.CLASS_DATABASE.flatMap(x=>x.startingSkills))].sort((a,b)=>a.localeCompare(b));
 const skills=allSkills.map(name=>{
  const key=data.skillKey(name),m=data.SKILL_DATA[name]??null;
  const behavior=key==='PowerStrike'?'builtInPowerStrike':key==='Heal'?'builtInHeal':data.SKILL_BEHAVIORS[name]??null;
  const warnings=[];
  if(!m)warnings.push('missing-metadata');
  if(!BEHAVIOR_DESCRIPTIONS[behavior])warnings.push('unknown-handler');
  if(m&&(m.ep>0||m.ap>0))warnings.push('declared-resource-cost-not-enforced');
  if(m&&/aoe|cone|line|aura|global|adjacent allies|self \+ adjacent/i.test(m.range))warnings.push('area-or-global-targeting-not-implemented');
  if(!AI_SUPPORTED.has(behavior))warnings.push('not-selected-by-current-ai');
  if((key==='PowerStrike'&&m?.cooldown!==1)||(key==='Heal'&&m?.cooldown!==2))warnings.push('cooldown-mismatch');
  if(key==='Heal'&&m?.rangeValue!==3)warnings.push('range-mismatch');
  if(behavior==='quickdraw')warnings.push('status-expires-before-next-turn-review');
  if(behavior==='attackLifeSteal')warnings.push('heals-from-rolled-not-actual-damage');
  if(behavior==='moveBlink')warnings.push('root-bypass-policy-review');
  if(behavior==='swap')warnings.push('self-target-no-op-review');
  // Metadata prose is a design specification, not proof of a bespoke implementation.
  return {id:'skill:'+slug(name),key,name,metadata:m?clone(m):null,behavior,implementedEffect:BEHAVIOR_DESCRIPTIONS[behavior]??'Unverified handler',
   actualCooldown:key==='PowerStrike'?1:key==='Heal'?2:m?.cooldown??null,
   actualRange:key==='PowerStrike'?1:key==='Heal'?3:behavior==='quickdraw'||name==='Reveal Map'?0:m?.rangeValue??null,
   actualTarget:key==='Heal'?'ally':key==='PowerStrike'||AI_SUPPORTED.has(behavior)?'enemy':behavior==='root'?'enemy':(['buffAllyGuard','buffAllyInspire','heal','teleportAlly','swap'].includes(behavior)?'ally':'self'),
   semanticReview:'required',warnings,classes:data.CLASS_DATABASE.filter(c=>c.startingSkills.includes(name)).map(c=>c.name)};
 });
 const ids=[...roster,...advanced,...specialties,...skills].map(x=>x.id);
 if(new Set(ids).size!==ids.length)throw Error('Registry ID collision');
 return {version:REGISTRY_VERSION,roster,advanced,specialties,skills};
}

// Keep original combat roster order and profiles, while resolving through the master registry.
export function getCombatProfiles(data,registry=buildRegistry(data)){
 const byName=new Map(registry.roster.filter(x=>x.playable).map(x=>[x.name,x.combat]));
 return data.CLASS_DATABASE.map(x=>{const p=byName.get(x.name);if(!p)throw Error('Missing combat profile '+x.name);return p;});
}
