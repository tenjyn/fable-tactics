import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ADVANCED_MARTIAL,advancedData,advancedBattle} from '../src/playtest/advanced-martial.mjs';
import {applyCommand,chooseAI,makeReplay,replay} from '../src/playtest/martial-engine.mjs';
const window={};new Function('window',readFileSync(new URL('../class-data.js',import.meta.url),'utf8'))(window);const data=window.FABLE_DATA;
test('33 advanced paths preserve base stats and replay',()=>{assert.equal(ADVANCED_MARTIAL.length,33);const ad=advancedData(data);for(const p of ADVANCED_MARTIAL)for(let side=0;side<2;side++){const setup={seed:p.id,units:[{className:p.id,team:side?'enemy':'ally'},{className:p.base,team:side?'ally':'enemy'}],board:{shape:'hex',options:{radius:2}},objective:{type:'rout',roundLimit:30}};let s=advancedBattle(setup,data);assert.deepEqual(s.units[0].stats,s.units[1].stats);assert.equal(s.units[0].skills.length,3);for(const n of p.skills)assert.ok(s.skillSpecs[n],n);const cs=[];while(!s.outcome&&cs.length<250){const c=chooseAI(s);cs.push(c);s=applyCommand(s,c);}assert.ok(s.outcome);assert.deepEqual(replay(makeReplay(setup,cs,ad),ad),s);}});
