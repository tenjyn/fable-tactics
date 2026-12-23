import { seedRng } from './engine.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
export const SAVE_KEY = 'ft_unified_save_v1';
export const MAX_HISTORY = 40;

export function createSession(seed = Date.now()){
  let rng, initialSeed, serial, past=[], future=[];
  const reset = (value=seed) => {
    initialSeed=String(value); rng=seedRng(initialSeed); serial=0; past=[]; future=[];
  };
  reset(seed);
  const session = {
    get seed(){return initialSeed;},
    random(){return rng();},
    newId(){return (Math.floor(rng()*0x100000000)>>>0).toString(16).padStart(8,'0')+'-'+String(++serial).padStart(8,'0');},
    reset,
    clock(){return {seed:initialSeed,rngState:rng.state(),serial};},
    restoreClock(value){
      if(!value || typeof value.seed!=='string'||!Number.isInteger(value.rngState)||value.rngState < -2147483648||value.rngState>2147483647||!Number.isSafeInteger(value.serial)||value.serial<0) throw new Error('Invalid random state');
      initialSeed=value.seed; rng=seedRng(initialSeed); rng.setState(value.rngState); serial=value.serial;
    },
    checkpoint(snapshot){
      const item=clone(snapshot);
      if(JSON.stringify(past.at(-1))===JSON.stringify(item)) return;
      past.push(item); if(past.length>MAX_HISTORY)past.shift(); future=[];
    },
    undo(){
      if(past.length<2)return null;
      future.push(past.pop());return clone(past.at(-1));
    },
    redo(){
      if(!future.length)return null;
      const item=future.pop();past.push(item);return clone(item);
    },
    clearHistory(){past=[];future=[];},
    get canUndo(){return past.length>1;},
    get canRedo(){return future.length>0;},
    exportHistory(){return clone(past);},
  };
  return session;
}

export function createSave(snapshot){
  return {format:'fable-tactics-save',version:1,snapshot:clone(snapshot)};
}
export function parseSave(raw){
  const value=typeof raw==='string'?JSON.parse(raw):raw;
  if(!value||value.format!=='fable-tactics-save'||value.version!==1||!value.snapshot||typeof value.snapshot!=='object')throw new Error('Unsupported save format');
  return clone(value.snapshot);
}
