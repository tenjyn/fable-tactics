import {buildRegistry} from './registry.mjs';
const registry=buildRegistry(window.FABLE_DATA);
const select=document.getElementById('class-select'), detail=document.getElementById('class-detail');
const add=(parent,tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;parent.append(el);return el;};
const labels={'tier-conflict':'Tier conflict — approval required','explorer-base':'Base class in Explorer source','combat-only-unclassified':'Combat profile; hierarchy not yet assigned'};
for(const c of registry.roster){const opt=add(select,'option',c.name);opt.value=c.id;}
document.getElementById('summary').textContent=registry.roster.length+' roster entries • '+registry.advanced.length+' advanced paths • '+registry.specialties.length+' prestige paths';
function render(){
 const c=registry.roster.find(x=>x.id===select.value);if(!c)return;
 detail.replaceChildren();add(detail,'h2',c.name);add(detail,'p',labels[c.classification]);add(detail,'p',c.description??'No class description in the imported Explorer.');
 if(c.sameNameAdvancedIds.length){const p=add(detail,'div');p.className='panel';add(p,'strong','Name conflict');for(const id of c.sameNameAdvancedIds){const a=registry.advanced.find(x=>x.id===id),b=registry.roster.find(x=>x.id===a.baseId);add(p,'p','Also listed as an advancement of '+b.name+'. Both source identities are retained.');}}
 if(c.combat){const p=add(detail,'div');p.className='panel';add(p,'h3','Current combat profile');add(p,'p',c.combat.category);const stats=add(p,'div');stats.className='stats';for(const [k,v] of Object.entries({...c.combat.stats,...c.combat.resources,...c.combat.attunement}))add(stats,'span',k+' '+v);
 add(p,'h3','Derived battle statistics');const derived=add(p,'div');derived.className='stats';for(const [k,v] of Object.entries(c.combat.derived))add(derived,'span',k+' '+v);
 add(p,'h3','Starting abilities — design vs implementation');for(const name of c.combat.startingSkills){const skill=registry.skills.find(s=>s.name===name);const d=add(p,'details');add(d,'summary',name);add(d,'p','Design: '+skill.metadata.effect);add(d,'p','Declared: '+skill.metadata.range+' • EP '+skill.metadata.ep+' • AP '+skill.metadata.ap+' • CD '+skill.metadata.cooldown);add(d,'p','Runtime: '+skill.implementedEffect);add(d,'p','Runtime target: '+skill.actualTarget+' • range '+skill.actualRange+' • CD '+skill.actualCooldown);if(skill.warnings.length)add(d,'p','Review: '+skill.warnings.join('; ').replaceAll('-',' '));add(d,'small','Description fidelity is not yet certified.');}}
 else add(detail,'p','Lore-only entry. No combat statistics have been invented.');
 add(detail,'h3','Advancement paths');
 const paths=registry.advanced.filter(a=>a.baseId===c.id);
 if(!paths.length){add(detail,'p','No advancement path recorded in the original Explorer.');return;}
 for(const a of paths){const d=add(detail,'details');add(d,'summary',a.name);add(d,'p',a.description);const list=add(d,'ul');for(const s of registry.specialties.filter(s=>s.parentId===a.id)){const li=add(list,'li');add(li,'strong',s.name);add(li,'p',s.description);}}
}
select.addEventListener('change',render);render();
