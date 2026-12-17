// Approved priority batch; other class skills remain visible but unavailable in this rules profile.
export const PRIORITY_SKILLS=Object.freeze({
 'Taunt':{target:'self',range:0,area:2,kind:'taunt',damage:false},
 'Shield Wall':{target:'self',range:0,area:1,kind:'shieldWall',damage:false},
 'Power Strike':{target:'enemy',range:1,kind:'powerStrike',damage:true},
 'Heal':{target:'ally',range:1,kind:'heal',damage:false},
 'Pinning Shot':{target:'enemy',range:4,kind:'pinning',damage:true},
 'Quickdraw':{target:'self',range:0,kind:'quickdraw',damage:false},
 'Life Leech':{target:'enemy',range:2,kind:'leech',damage:true}
});
export function skillSpec(name,metadata){
 if(!Object.hasOwn(PRIORITY_SKILLS,name))return null;
 const m=metadata[name];
 if(!m||![m.ap,m.ep,m.cooldown].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Invalid skill metadata '+name);
 return {name,...PRIORITY_SKILLS[name],ap:m.ap,ep:m.ep,cooldown:m.cooldown};
}
