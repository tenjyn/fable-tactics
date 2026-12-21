// Generated from approved official-base-classes.json, revision 2026-12-20.
export const OFFICIAL_BASE_CATEGORIES=Object.freeze({
  "Fighter": "combat",
  "Warden": "combat",
  "Knight": "combat",
  "Scout": "combat",
  "Monk": "combat",
  "Samurai": "combat",
  "Rogue": "combat",
  "Ninja": "combat",
  "Archer": "combat",
  "Gunslinger": "combat",
  "Pirate": "combat",
  "Magician": "combat",
  "Warlock": "combat",
  "Druid": "combat",
  "Shaman": "combat",
  "Necromancer": "combat",
  "Bard": "support",
  "Cleric": "support",
  "Dancer": "support",
  "Commander": "support",
  "Librarian": "support",
  "Archivist": "support",
  "Beastmaster": "support",
  "Herbalist": "support",
  "Oracle": "support",
  "Witch": "support",
  "Merchant": "utility",
  "Engineer": "utility",
  "Diplomat": "utility",
  "Cartographer": "utility",
  "Runesmith": "utility",
  "Tailor": "utility"
});
export function officialClassPolicy(name,playable){
 const category=Object.hasOwn(OFFICIAL_BASE_CATEGORIES,name)?OFFICIAL_BASE_CATEGORIES[name]:null;
 if(name==='Archivist')return {tier:'base-and-advanced',category,officialBase:true,approvedParents:['Librarian']};
 if(name==='Spellblade')return {tier:'advanced',category:null,officialBase:false,approvedParents:['Magician']};
 if(name==='Mechanist')return {tier:'lore-only',category:null,officialBase:false,approvedParents:[]};
 if(name==='Folk Companion')return {tier:'independent-classification',category:null,officialBase:false,approvedParents:[]};
 if(category)return {tier:'base',category,officialBase:true,approvedParents:[]};
 if(['Tinker','Scrapper'].includes(name))return {tier:'consolidated-legacy',category:null,officialBase:false,retainedBase:'Engineer',approvedParents:[]};
 return {tier:playable?'pending-tier-review':'unclassified-lore',category:null,officialBase:false,approvedParents:[]};
}
