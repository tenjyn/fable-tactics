import {buildRegistry} from './registry.mjs';
import {CHARACTER_KEY,createCharacter,validateCharacter,adjustXP,planAdvancement,inspectCharacter,toPartyUnit,parseRoster,serializeRoster,PREVIEW_POLICY} from './progression.mjs';
import {normalizeParty,PARTY_KEY} from '../core/contracts.mjs';
const registry=buildRegistry(window.FABLE_DATA), $=id=>document.getElementById(id);
let characters=[], selected=null;
const status=msg=>$('status').textContent=msg;
function options(el,items,placeholder){el.replaceChildren();if(placeholder!==undefined){const op=new Option(placeholder,'');el.append(op);}for(const x of items)el.append(new Option(x.name,x.id));}
function store(next){const raw=serializeRoster(next,registry);localStorage.setItem(CHARACTER_KEY,raw);characters=parseRoster(raw,registry);}
function selectedCharacter(){return characters.find(x=>x.id===selected)??null;}
function refreshRoster(){options($('roster'),characters,'New character');$('roster').value=selected??'';}
function paths(c,advancedId=c?.advancedId){
 const a=registry.advanced.filter(x=>x.baseId===c?.classId);options($('advanced'),a,'No advanced path');$('advanced').value=advancedId??'';
 const p=registry.specialties.filter(x=>x.parentId===$('advanced').value);options($('prestige'),p,'No prestige path');$('prestige').value=c?.prestigeId??'';
}
function render(){
 const c=selectedCharacter();refreshRoster();$('name').value=c?.name??'';$('classId').value=c?.classId??registry.roster.find(x=>x.playable).id;$('notes').value=c?.notes??'';
 for(const id of ['delete-character','adjust-xp','advanced','prestige','save-path'])$(id).disabled=!c;
 $('add-party').disabled=!c;paths(c);
 if(!c){$('preview').textContent='Save a character to begin.';$('profile').textContent='';return;}
 const v=inspectCharacter(c,registry);$('preview').textContent='XP '+c.xp+' • proposed level '+v.preview.level+' / '+PREVIEW_POLICY.maxLevel+' • '+(v.preview.nextXP===null?'maximum preview level':'next level at '+v.preview.nextXP+' XP')+' • advanced preview '+(v.advancedEligible?'eligible':'not yet eligible')+' • prestige preview '+(v.prestigeEligible?'eligible':'not yet eligible')+'.';
 $('add-party').disabled=!v.clazz.playable;
 $('profile').textContent=v.clazz.playable?'Unchanged combat profile: '+Object.entries(v.clazz.combat.derived).map(([k,x])=>k+' '+x).join(' • '):'Lore-only: no combat profile.';
}
const safe=fn=>()=>{try{fn()}catch(e){status(e.message)}};
options($('classId'),registry.roster.map(x=>({id:x.id,name:x.name+(x.playable?'':' (lore only)')})));
try{const raw=localStorage.getItem(CHARACTER_KEY);if(raw)characters=parseRoster(raw,registry);}catch(e){status('Stored roster could not be read: '+e.message);}
$('roster').addEventListener('change',()=>{selected=$('roster').value||null;render();});
$('new-character').addEventListener('click',()=>{selected=null;render();status('New character');});
$('character-form').addEventListener('submit',ev=>{ev.preventDefault();safe(()=>{
 const old=selectedCharacter(),classId=$('classId').value,name=$('name').value,notes=$('notes').value;
 const c=old?validateCharacter({...old,name,notes,classId,advancedId:old.classId===classId?old.advancedId:null,prestigeId:old.classId===classId?old.prestigeId:null},registry):createCharacter({id:crypto.randomUUID(),name,classId,notes},registry);
 store([...characters.filter(x=>x.id!==c.id),c]);selected=c.id;render();status('Character saved locally.');
 })();});
$('delete-character').addEventListener('click',safe(()=>{const c=selectedCharacter();if(c&&confirm('Delete '+c.name+' from this roster?')){store(characters.filter(x=>x.id!==c.id));selected=null;render();status('Character deleted.');}}));
function replaceCharacter(c){store(characters.map(x=>x.id===c.id?c:x));render();}
$('adjust-xp').addEventListener('click',safe(()=>{if(!$('xp').value.trim())throw Error('Enter XP adjustment');replaceCharacter(adjustXP(selectedCharacter(),Number($('xp').value),registry));status('XP recorded; combat profile unchanged.');}));
$('advanced').addEventListener('change',()=>{options($('prestige'),registry.specialties.filter(x=>x.parentId===$('advanced').value),'No prestige path');});
$('save-path').addEventListener('click',safe(()=>{replaceCharacter(planAdvancement(selectedCharacter(),$('advanced').value,$('prestige').value,registry));status('Advancement plan saved (not unlocked).');}));
$('add-party').addEventListener('click',safe(()=>{const unit=toPartyUnit(selectedCharacter(),registry),names=registry.roster.filter(c=>c.playable).map(c=>c.name);
 const raw=localStorage.getItem(PARTY_KEY);const party=normalizeParty(raw??{allies:[],enemies:[]},names);const team=$('team').value==='enemy'?'enemies':'allies';party[team].push(unit);
 localStorage.setItem(PARTY_KEY,JSON.stringify(normalizeParty(party,names)));status('Character added to saved party using the existing combat profile.');}));
$('export-roster').addEventListener('click',safe(()=>{const blob=new Blob([serializeRoster(characters,registry)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='fable-tactics-characters.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);status('Roster export prepared.');}));
$('import-roster').addEventListener('change',async()=>{try{const file=$('import-roster').files?.[0];if(!file)return;if(file.size>2000000)throw Error('Roster too large');const next=parseRoster(await file.text(),registry);if(confirm('Replace local roster with '+next.length+' characters?')){store(next);selected=null;render();status('Roster imported.');}}catch(e){status(e.message)}finally{$('import-roster').value='';}});
render();
