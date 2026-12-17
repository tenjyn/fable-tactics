import { CLASS_DATA } from '../../data/class-progression.mjs';
const progression = new Map(CLASS_DATA.map(c => [c.name,c]));
const combat = new Map((window.FABLE_DATA?.CLASS_DATABASE ?? []).map(c => [c.name,c]));
const names = [...new Set([...progression.keys(),...combat.keys()])].sort((a,b)=>a.localeCompare(b));
const select = document.getElementById('class-select'), detail = document.getElementById('class-detail');
const add = (parent, tag, text) => { const el=document.createElement(tag); if(text!==undefined) el.textContent=text; parent.append(el); return el; };
for(const name of names){ const opt=add(select,'option',name); opt.value=name; }
document.getElementById('summary').textContent=names.length+' roster names; classifications are provisional pending reconciliation.';
function render(){
 const name=select.value, p=progression.get(name), c=combat.get(name);
 detail.replaceChildren(); add(detail,'h2',name); add(detail,'p',p?.description ?? 'No advancement description in the imported class explorer.');
 if(c){ const panel=add(detail,'div');panel.className='panel'; add(panel,'h3','Combat profile');add(panel,'p',c.category);const stats=add(panel,'div');stats.className='stats';for(const [k,v] of Object.entries({...c.stats,...c.resources,...c.attunement}))add(stats,'span',k+' '+v);add(panel,'h3','Starting skills');const ul=add(panel,'ul');for(const s of c.startingSkills??[])add(ul,'li',s); }
 else add(detail,'p','Combat profile not yet defined. This entry is not added to the combat roster.');
 add(detail,'h3','Advancement paths');
 if(!p?.advanced?.length){add(detail,'p','No base-class advancement paths defined in the imported explorer.');return;}
 for(const a of p.advanced){const d=add(detail,'details');add(d,'summary',a.name);add(d,'p',a.description);const list=add(d,'ul');for(const s of a.specialties??[]){const li=add(list,'li');add(li,'strong',s.name);add(li,'p',s.description);}}
}
select.addEventListener('change',render);render();
