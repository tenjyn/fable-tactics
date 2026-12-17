// Separate playtest XP ledger; legacy Workshop records remain unchanged.
export const XP_KEY='ft_playtest_xp_v01';
export function levelAt(xp){
 if(!Number.isSafeInteger(xp)||xp<0)throw Error('Invalid XP');
 const level=Math.min(20,Math.floor((1+Math.sqrt(1+8*xp/100))/2));
 return {level,advanced:level>=5,prestige:level>=10};
}
export function awardEncounter(ledger,setup,state){
 if(state.version!=='0.1-playtest.1'||!state.outcome||state.encounterId!==(setup.encounterId??null)||state.mode!==(setup.mode??'skirmish')||state.reward!==(setup.reward??0))throw Error('Encounter not complete');
 const l=JSON.parse(JSON.stringify(ledger??{version:1,characters:[],completed:[]}));
 if(l.version!==1||!Array.isArray(l.characters)||!Array.isArray(l.completed)||new Set(l.characters.map(c=>c?.id)).size!==l.characters.length||l.characters.some(c=>!c||typeof c.id!=='string'||!Number.isSafeInteger(c.xp)||c.xp<0)||l.completed.some(id=>typeof id!=='string'))throw Error('Invalid XP ledger');
 if(setup.mode!=='campaign'||state.outcome!=='ally')return l;
 const id=setup.encounterId,reward=setup.reward;
 if(typeof id!=='string'||!id||id.length>120||!Number.isSafeInteger(reward)||reward<0||reward>100000)throw Error('Invalid encounter reward');
 if(l.completed.includes(id))return l;
 for(const u of state.units.filter(x=>x.team==='ally'&&x.characterId)){
  let c=l.characters.find(x=>x.id===u.characterId);
  if(!c){c={id:u.characterId,name:u.name,xp:0};l.characters.push(c);}
  if(!Number.isSafeInteger(c.xp)||c.xp<0||!Number.isSafeInteger(c.xp+reward))throw Error('Invalid character XP');
  c.xp+=reward;
 }
 l.completed.push(id);return l;
}
