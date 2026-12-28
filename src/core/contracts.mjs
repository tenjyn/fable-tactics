export const PARTY_KEY='ft_setup';
export const ENCOUNTER_KEY='ft_encounter_v1';
export const MAP_KEY='ft_map_v2';
const integer=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.trunc(Number(v)))):fallback;
export function escapeHtml(v){
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function object(raw){const x=typeof raw==='string'?JSON.parse(raw):raw;if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Expected an object');return x;}
export function normalizeParty(raw,knownClasses){
  const data=object(raw); const names=new Set(knownClasses);
  let allies=data.allies,enemies=data.enemies;
  if(Array.isArray(data.units)){
    if(data.units.some(u=>!u||!['ally','enemy'].includes(u.team)))throw new Error('Invalid encounter team');
    allies=data.units.filter(u=>u.team==='ally');enemies=data.units.filter(u=>u.team==='enemy');
  }
  if(!Array.isArray(allies)||!Array.isArray(enemies)||allies.length+enemies.length>200)throw new Error('Invalid party lists');
  function normalize(u){
    if(!u||typeof u!=='object')throw new Error('Invalid unit');
    const rawName=u.tpl??u.clazz;
    const tpl=[...names].find(n=>n.toLowerCase()===String(rawName).toLowerCase());
    if(!tpl)throw new Error('Unknown class: '+String(rawName));
    let pos=null;
    if(u.pos!=null){
      if(!Number.isInteger(u.pos.x)||!Number.isInteger(u.pos.y)||u.pos.x<0||u.pos.y<0||u.pos.x>99||u.pos.y>99)throw new Error('Invalid unit position');
      pos={x:u.pos.x,y:u.pos.y};
    }
    return {...u,tpl,name:String(u.name||tpl).slice(0,120),pos};
  }
  const result={...data,format:'fable-tactics-party',version:1,allies:allies.map(normalize),enemies:enemies.map(normalize)};
  if(data.grid)result.grid={...data.grid,w:integer(data.grid.w,4,30,8),h:integer(data.grid.h,3,30,6)};
  return result;
}
export function normalizeMap(raw){
  const data=object(raw);
  if(!Array.isArray(data.tiles)||!data.tiles.length||data.tiles.length>30||data.tiles.some(row=>!Array.isArray(row)||row.length>30))throw new Error('Invalid map tiles');
  const rows=data.tiles.length,cols=Math.max(...data.tiles.map(r=>r.length));
  if(!cols)throw new Error('Map has no tiles');
  const g=data.grid||{};
  const height=integer(g.height??data.rows,1,30,rows),width=integer(g.width??data.cols,1,30,cols);
  const base=typeof data.defaultTerrainId==='string'?data.defaultTerrainId:'plain';
  return {...data,format:data.format==='fable-tactics-square'?'fable-tactics-square':'fable-tactics-hex-offset',version:2,defaultTerrainId:base,grid:{...g,width,height},tiles:Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>typeof data.tiles[y]?.[x]==='string'?data.tiles[y][x]:base))};
}
