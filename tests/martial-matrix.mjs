export function matrix(engine,data,names){
const records=[],errors=[],counts=Object.fromEntries(names.map(n=>[n,{wins:0,losses:0,draws:0,rounds:0,commands:0,hp:0,skillUses:0}]));
let replays=0;const skillUses={};
for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)for(let mirror=0;mirror<2;mirror++){
 const a=names[mirror?j:i],b=names[mirror?i:j],seed='martial-'+i+'-'+j,setup={seed,units:[{className:a,team:'ally'},{className:b,team:'enemy'}],board:{shape:'hex',options:{radius:2}},objective:{type:'rout',roundLimit:30}};
 try{let s=engine.createBattle(setup,data),cmd=[];while(!s.outcome&&cmd.length<250){const c=engine.chooseAI(s);if(!c)throw Error('No legal command');s=engine.applyCommand(s,c);cmd.push(c);const live=s.units.filter(u=>u.hp);if(new Set(live.map(u=>u.pos.x+','+u.pos.y)).size!==live.length||s.units.some(u=>u.hp<0||u.hp>u.stats.maxHp||u.ap<0||u.ap>u.apMax+1||u.ep<0||u.ep>u.epMax||u.movLeft<0||u.movLeft>u.mov))throw Error('Invalid state');}
 if(!s.outcome)throw Error('Command cap');
 for(const [n,team] of [[a,'ally'],[b,'enemy']]){const v=counts[n],u=s.units.find(x=>x.team===team);v[s.outcome==='draw'?'draws':s.outcome===team?'wins':'losses']++;v.rounds+=s.round;v.commands+=cmd.filter(c=>c.actor===u.id).length;v.hp+=u.hp/u.stats.maxHp;v.skillUses+=cmd.filter(c=>c.actor===u.id&&c.skill).length;}
 for(const c of cmd)if(c.skill)skillUses[c.skill]=(skillUses[c.skill]??0)+1;
 records.push({a,b,seed,outcome:s.outcome,rounds:s.round,commands:cmd.length});
 if(records.length%30===0){if(JSON.stringify(engine.replay(engine.makeReplay(setup,cmd,data),data))!==JSON.stringify(s))throw Error('Replay mismatch');replays++;}
 }catch(e){errors.push({a,b,seed,error:String(e)});}
}
return {matches:records.length,errors,replays,counts,skillUses,records};
}
