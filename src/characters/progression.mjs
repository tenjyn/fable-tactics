export const CHARACTER_KEY='ft_characters_v1';
export const CHARACTER_VERSION=1;
// Draft-only curve; not a canon rule and never applied to combat stats.
export const PREVIEW_POLICY=Object.freeze({status:'proposed',maxLevel:20,advancedLevel:5,prestigeLevel:10,xpStep:100});
const clone=x=>JSON.parse(JSON.stringify(x));
export function previewLevel(xp,policy=PREVIEW_POLICY){
 if(!Number.isSafeInteger(xp)||xp<0)throw Error('XP must be a nonnegative integer');
 let level=1;
 while(level<policy.maxLevel&&xp>=policy.xpStep*(level+1)*level/2)level++;
 return {level,nextXP:level===policy.maxLevel?null:policy.xpStep*level*(level+1)/2};
}
function cleanText(x,max,label,required=false){if(typeof x!=='string'||x.length>max||(required&&!x.trim()))throw Error('Invalid '+label);return x.trim();}
export function validateCharacter(raw,registry){
 if(!raw||raw.version!==CHARACTER_VERSION)throw Error('Unsupported character version');
 const id=cleanText(raw.id,100,'ID',true),name=cleanText(raw.name,120,'name',true);
 const clazz=registry.roster.find(x=>x.id===raw.classId);
 if(!clazz)throw Error('Unknown class');
 if(!Number.isSafeInteger(raw.xp)||raw.xp<0||raw.xp>100000000)throw Error('Invalid XP');
 const advanced=raw.advancedId?registry.advanced.find(x=>x.id===raw.advancedId&&x.baseId===clazz.id):null;
 if(raw.advancedId&&!advanced)throw Error('Invalid advanced path');
 const prestige=raw.prestigeId?registry.specialties.find(x=>x.id===raw.prestigeId&&x.parentId===advanced?.id):null;
 if(raw.prestigeId&&!prestige)throw Error('Invalid prestige path');
 return {version:1,id,name,classId:clazz.id,xp:raw.xp,advancedId:advanced?.id??null,prestigeId:prestige?.id??null,notes:cleanText(raw.notes??'',4000,'notes')};
}
export function createCharacter({id,name,classId,notes=''},registry){
 return validateCharacter({version:1,id,name,classId,xp:0,notes,advancedId:null,prestigeId:null},registry);
}
export function adjustXP(character,delta,registry){
 if(!Number.isSafeInteger(delta))throw Error('XP adjustment must be an integer');
 return validateCharacter({...character,xp:character.xp+delta},registry);
}
export function planAdvancement(character,advancedId,prestigeId,registry){
 return validateCharacter({...character,advancedId:advancedId||null,prestigeId:prestigeId||null},registry);
}
export function inspectCharacter(raw,registry){
 const character=validateCharacter(raw,registry),clazz=registry.roster.find(x=>x.id===character.classId);
 const preview=previewLevel(character.xp);
 return {character,clazz,preview,advancedEligible:preview.level>=PREVIEW_POLICY.advancedLevel,prestigeEligible:preview.level>=PREVIEW_POLICY.prestigeLevel,
   appliedCombatProfile:clazz.combat,policy:PREVIEW_POLICY};
}
export function toPartyUnit(raw,registry){
 const {character,clazz}=inspectCharacter(raw,registry);
 if(!clazz.playable)throw Error('This class has no approved combat profile');
 // Use the original combat profile only: draft XP and paths never modify stats or skills.
 return {tpl:clazz.name,name:character.name,pos:null,characterId:character.id,notes:character.notes};
}
export function parseRoster(raw,registry){
 const value=typeof raw==='string'?JSON.parse(raw):raw;
 if(!value||value.version!==1||!Array.isArray(value.characters)||value.characters.length>200)throw Error('Invalid character roster');
 const characters=value.characters.map(x=>validateCharacter(x,registry));
 if(new Set(characters.map(x=>x.id)).size!==characters.length)throw Error('Duplicate character ID');
 return characters;
}
export function serializeRoster(characters,registry){return JSON.stringify({version:1,characters:parseRoster({version:1,characters},registry)},null,2);}
