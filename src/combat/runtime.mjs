import { createSession, createSave, parseSave, SAVE_KEY } from '../core/session.mjs';
import { normalizeParty, normalizeMap, PARTY_KEY, ENCOUNTER_KEY, MAP_KEY, escapeHtml } from '../core/contracts.mjs';
const MODE=document.body.dataset.combatMode || 'advanced';
const session=createSession(new URLSearchParams(location.search).get('seed') ?? String(Date.now()));
let aiEpoch=0, aiTimer=null;
function cancelAI(){ aiEpoch++; if(aiTimer!==null){clearTimeout(aiTimer);aiTimer=null;} }
/* Embedded sprite URIs or URLs. Replace with your own files if you like. */
const CLASS_ENTRIES = window.FABLE_DATA.CLASS_DATABASE;
const CLASS_NAMES = CLASS_ENTRIES.map(entry=>entry.name);
const SPRITES = (()=>{
  const spriteSvg = (label, primary, accent, glyph)=>{
    const id = label.replace(/[^a-z0-9]/gi,'');
    const safeGlyph = glyph || label[0] || '?';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <defs>
        <linearGradient id="grad${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${primary}"/>
          <stop offset="100%" stop-color="${accent}"/>
        </linearGradient>
        <radialGradient id="glow${id}" cx="0.3" cy="0.2" r="0.85">
          <stop offset="0%" stop-color="rgba(255,255,255,0.45)"/>
          <stop offset="60%" stop-color="rgba(255,255,255,0.1)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="128" height="128" rx="22" fill="url(#grad${id})"/>
      <rect width="128" height="128" rx="22" fill="url(#glow${id})" opacity="0.55"/>
      <circle cx="108" cy="28" r="18" fill="rgba(255,255,255,0.16)"/>
      <circle cx="32" cy="18" r="12" fill="rgba(0,0,0,0.18)"/>
      <text x="64" y="78" text-anchor="middle" font-family="'Outfit', 'Segoe UI', sans-serif" font-size="56" fill="#ffffff" opacity="0.92">${safeGlyph}</text>
      <text x="64" y="112" text-anchor="middle" font-family="'Outfit', 'Segoe UI', sans-serif" font-size="18" fill="#f8fbff" letter-spacing="1">${label}</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  };
  const palettes = [
    ['#3b6bff','#91b4ff'],
    ['#f97316','#facc15'],
    ['#14b8a6','#60a5fa'],
    ['#f472b6','#c084fc'],
    ['#22c55e','#a3e635'],
    ['#f87171','#fb7185'],
    ['#0ea5e9','#38bdf8'],
    ['#ef4444','#f97316'],
    ['#a855f7','#f0abfc'],
    ['#eab308','#f97316']
  ];
  const glyphs = window.FABLE_DATA.GLYPH_OVERRIDES || {};
  return Object.fromEntries(CLASS_NAMES.map((label, idx)=>{
    const [primary, accent] = palettes[idx % palettes.length];
    const glyph = glyphs[label] || label[0] || '?';
    return [label, spriteSvg(label, primary, accent, glyph)];
  }));
})();

/* ========= Core / Grid ========= */
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rand=(a,b)=>Math.floor(session.random()*(b-a+1))+a;
const choice=(arr)=>arr[Math.floor(session.random()*arr.length)];
const GRID = {
  shapeKey:'hex',
  shapeOptions:{ radius:4 },
  radius: 4,
  w: 0,
  h: 0,
  cell: 72,
  desiredCell: 72,
  originX: 0,
  originY: 0,
  playable: new Set(),
  obstacles: new Set(),
  terrain: new Map(),
};
let boardHintDefault='';
const MOVE_PREVIEW={
  active:false,
  keys:new Set(),
  path:[],
  destKey:null,
  cost:null,
};
const key=(x,y)=>`${x},${y}`;
const SQRT3 = Math.sqrt(3);
const HEX_AXIAL_DIRS = [
  {q:+1,r:0},
  {q:+1,r:-1},
  {q:0,r:-1},
  {q:-1,r:0},
  {q:-1,r:+1},
  {q:0,r:+1},
];
function axialToOffsetRaw(q,r){
  const x = q;
  const y = r + (q - (q & 1)) / 2;
  return {x,y};
}
function offsetToAxialRaw(x,y){
  const q = x;
  const r = y - (x - (x & 1)) / 2;
  return {q,r};
}
function makeEmptyMask(){
  return {originX:0, originY:0, width:0, height:0, playable:new Set()};
}
function maskFromOffsets(offsets){
  if(!offsets || !offsets.length) return makeEmptyMask();
  const unique=[];
  const seen=new Set();
  for(const pos of offsets){
    if(!pos) continue;
    const x=Math.round(pos.x);
    const y=Math.round(pos.y);
    const k=`${x},${y}`;
    if(seen.has(k)) continue;
    seen.add(k);
    unique.push({x,y});
  }
  if(!unique.length) return makeEmptyMask();
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
  for(const {x,y} of unique){
    if(x<minX) minX=x;
    if(x>maxX) maxX=x;
    if(y<minY) minY=y;
    if(y>maxY) maxY=y;
  }
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const playable=new Set();
  const normalized=unique.map(({x,y})=>{
    const nx=x-minX;
    const ny=y-minY;
    playable.add(key(nx,ny));
    return {x:nx,y:ny};
  });
  const centerX=(width-1)/2;
  const centerY=(height-1)/2;
  let origin=normalized[0];
  let best=Infinity;
  for(const pos of normalized){
    const dx=pos.x-centerX;
    const dy=pos.y-centerY;
    const d=Math.hypot(dx,dy);
    if(d<best){ best=d; origin=pos; }
  }
  return {
    originX:origin.x,
    originY:origin.y,
    width,
    height,
    playable,
  };
}
function maskFromAxials(axials){
  if(!axials || !axials.length) return makeEmptyMask();
  const offsets=axials.map(({q,r})=>axialToOffsetRaw(q,r));
  return maskFromOffsets(offsets);
}
function computeHexMask(radius){
  const r=Math.max(1, Math.floor(radius));
  const coords=[];
  for(let q=-r; q<=r; q++){
    const rMin=Math.max(-r, -q-r);
    const rMax=Math.min(r, -q+r);
    for(let n=rMin; n<=rMax; n++){
      coords.push({q, r:n});
    }
  }
  return maskFromAxials(coords);
}
function computeParallelogramMask(width,height){
  const w=Math.max(1, Math.floor(width));
  const h=Math.max(1, Math.floor(height));
  const minQ=-Math.floor((w-1)/2);
  const minR=-Math.floor((h-1)/2);
  const maxQ=minQ + w - 1;
  const maxR=minR + h - 1;
  const coords=[];
  for(let q=minQ; q<=maxQ; q++){
    for(let r=minR; r<=maxR; r++){
      coords.push({q,r});
    }
  }
  return maskFromAxials(coords);
}
function computeRingMask(radius, thickness){
  const outer=Math.max(1, Math.floor(radius));
  const outerMask=computeHexMask(outer);
  const gap=Math.max(0, Math.floor(thickness));
  if(gap<=0 || gap>=outer) return outerMask;
  const innerMask=computeHexMask(outer-gap);
  const playable=new Set();
  for(const cell of outerMask.playable){
    if(!innerMask.playable.has(cell)) playable.add(cell);
  }
  return {
    originX:outerMask.originX,
    originY:outerMask.originY,
    width:outerMask.width,
    height:outerMask.height,
    playable,
  };
}
function computeCustomMask(layout){
  if(typeof layout!=='string') return makeEmptyMask();
  const rows=layout
    .replace(/\r/g,'')
    .split('\n')
    .map(row=>row.replace(/\s+$/,''));
  const offsets=[];
  rows.forEach((row, yIdx)=>{
    for(let xIdx=0; xIdx<row.length; xIdx++){
      const ch=row[xIdx];
      if(ch==='#' || ch==='X' || ch==='x' || ch==='1'){
        offsets.push({x:xIdx, y:yIdx});
      }
    }
  });
  return maskFromOffsets(offsets);
}
const BOARD_SHAPES=[
  {
    key:'hex',
    label:'Hexagon',
    controls:['radius'],
    defaults:{ radius:4 },
    sanitize(options){
      const radius=Math.max(2, Math.min(6, Number.isFinite(options.radius)?Math.floor(options.radius):4));
      return { radius };
    },
    create(options){
      return computeHexMask(options.radius);
    },
  },
  {
    key:'parallelogram',
    label:'Parallelogram',
    controls:['width','height'],
    defaults:{ width:9, height:9 },
    sanitize(options){
      const width=Math.max(3, Math.min(MODE==='quickstart'?15:30, Number.isFinite(options.width)?Math.floor(options.width):9));
      const height=Math.max(3, Math.min(MODE==='quickstart'?15:30, Number.isFinite(options.height)?Math.floor(options.height):9));
      return { width, height };
    },
    create(options){
      return computeParallelogramMask(options.width, options.height);
    },
  },
  {
    key:'ring',
    label:'Ring',
    controls:['radius','thickness'],
    defaults:{ radius:4, thickness:1 },
    sanitize(options){
      const radius=Math.max(2, Math.min(6, Number.isFinite(options.radius)?Math.floor(options.radius):4));
      const thickness=Math.max(1, Math.min(radius-1, Number.isFinite(options.thickness)?Math.floor(options.thickness):1));
      return { radius, thickness };
    },
    create(options){
      return computeRingMask(options.radius, options.thickness);
    },
  },
  {
    key:'custom',
    label:'Custom Layout',
    controls:['layout'],
    defaults:{ layout:'..###..\n.#####.\n..###..' },
    sanitize(options){
      const raw=typeof options.layout==='string' ? options.layout : '';
      const layout=raw.replace(/\r/g,'').split('\n').map(row=>row.replace(/\s+$/,'')).join('\n').trim();
      return { layout };
    },
    create(options){
      return computeCustomMask(options.layout);
    },
  },
];
function findBoardShape(key){
  return BOARD_SHAPES.find(shape=>shape.key===key) || BOARD_SHAPES[0];
}
function setGridShape(shapeKey, rawOptions){
  const shape=findBoardShape(shapeKey);
  const merged={...shape.defaults};
  if(GRID.shapeKey===shape.key && GRID.shapeOptions){
    Object.assign(merged, GRID.shapeOptions);
  }
  if(rawOptions) Object.assign(merged, rawOptions);
  const options=shape.sanitize ? shape.sanitize(merged) : merged;
  const mask=shape.create ? shape.create(options) : makeEmptyMask();
  if(!mask.playable || mask.playable.size===0){
    console.warn('Board shape produced no playable cells.');
    return false;
  }
  GRID.shapeKey=shape.key;
  GRID.shapeOptions=options;
  if(typeof options.radius==='number') GRID.radius=options.radius;
  GRID.originX=mask.originX;
  GRID.originY=mask.originY;
  GRID.w=mask.width;
  GRID.h=mask.height;
  GRID.playable=mask.playable;
  return true;
}
function setGridRadius(radius){
  setGridShape('hex', { radius });
}
setGridShape(GRID.shapeKey, GRID.shapeOptions);
const isPlayableHex=(x,y)=>GRID.playable.has(key(x,y));
const hasObs=(x,y)=>isPlayableHex(x,y) && GRID.obstacles.has(key(x,y));
function offsetToAxial(x,y){
  const adjX = x - GRID.originX;
  const adjY = y - GRID.originY;
  const q = adjX;
  const r = adjY - (adjX - (adjX & 1)) / 2;
  return {q,r};
}
function axialToOffset(q,r){
  const x = q + GRID.originX;
  const y = r + (q - (q & 1)) / 2 + GRID.originY;
  return {x,y};
}
function offsetToCube(x,y){
  const axial = offsetToAxial(x,y);
  const q = axial.q;
  const r = axial.r;
  return {x:q, y:-q - r, z:r};
}
function cubeToOffset(cube){
  return axialToOffset(cube.x, cube.z);
}
function centerHex(){
  return axialToOffset(0,0);
}
function inBounds(x,y){
  return isPlayableHex(x,y);
}
function clampGridState(){
  const isPlayableKey=(k)=>{
    const [x,y]=k.split(',').map(Number);
    return isPlayableHex(x,y);
  };
  GRID.obstacles = new Set([...GRID.obstacles].filter(isPlayableKey));
  GRID.terrain = new Map([...GRID.terrain.entries()].filter(([k])=>isPlayableKey(k)));
  const fallback=centerHex();
  for(const u of G.units){
    if(!u.pos) continue;
    if(!isPlayableHex(u.pos.x,u.pos.y)){
      const replacement=nearestPlayable(u.pos.x,u.pos.y) || fallback;
      u.pos = replacement ? {x:replacement.x, y:replacement.y} : null;
    }
  }
}
function hexDistance(a,b){
  const ac = offsetToCube(a.x,a.y);
  const bc = offsetToCube(b.x,b.y);
  return Math.max(
    Math.abs(ac.x - bc.x),
    Math.abs(ac.y - bc.y),
    Math.abs(ac.z - bc.z)
  );
}
const dist=(a,b)=>hexDistance(a,b);
const inRange=(u,t,r)=>hexDistance(u.pos,t.pos)<=r;
const isAdjacent=(a,b)=>hexDistance(a,b)===1;
function hexNeighbors(x,y){
  const axial = offsetToAxial(x,y);
  return HEX_AXIAL_DIRS.map(dir=>axialToOffset(axial.q + dir.q, axial.r + dir.r));
}
function nearestPlayable(x,y){
  if(isPlayableHex(x,y)) return {x,y};
  let best=null, bestDist=Infinity;
  for(const k of GRID.playable){
    const [px,py]=k.split(',').map(Number);
    const cand={x:px,y:py};
    const d=dist({x, y}, cand);
    if(d<bestDist){
      bestDist=d;
      best=cand;
    }
  }
  return best;
}
function computeHexGeometry(cellSize){
  const cellHeight = cellSize * SQRT3 / 2;
  const hasCells = GRID.playable.size > 0;
  if(!hasCells){
    return { positions:[], width:0, height:0, offsetX:0, offsetY:0, cellHeight };
  }
  const positions=[];
  let minLeft=Infinity, minTop=Infinity, maxRight=-Infinity, maxBottom=-Infinity;
  for(let y=0;y<GRID.h;y++){
    positions[y]=[];
    for(let x=0;x<GRID.w;x++){
      if(!isPlayableHex(x,y)){
        positions[y][x]=null;
        continue;
      }
      const axial = offsetToAxial(x,y);
      const centerX = (cellSize * 0.75) * axial.q;
      const centerY = cellHeight * (axial.r + axial.q/2);
      const left = centerX - cellSize/2;
      const top = centerY - cellHeight/2;
      const right = left + cellSize;
      const bottom = top + cellHeight;
      positions[y][x]={left, top};
      if(left<minLeft) minLeft=left;
      if(top<minTop) minTop=top;
      if(right>maxRight) maxRight=right;
      if(bottom>maxBottom) maxBottom=bottom;
    }
  }
  return {
    positions,
    width: maxRight - minLeft,
    height: maxBottom - minTop,
    offsetX: -minLeft,
    offsetY: -minTop,
    cellHeight
  };
}

let BOARD_BASE_ID=0;
function hexPolygonPoints(cx, cy, radius){
  const pts=[];
  for(let i=0;i<6;i++){
    const angle=Math.PI/180*(60*i - 30);
    const x=cx + radius*Math.cos(angle);
    const y=cy + radius*Math.sin(angle);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}
const TERRAIN = {
  plain:{cost:1, atk:0, def:0, pass:true},
  forest:{cost:2, atk:0, def:+2, pass:true},
  hill:{cost:2, atk:+2, def:0, pass:true},
  road:{cost:1, atk:0, def:0, pass:true},
  swamp:{cost:3, atk:-2, def:0, pass:true},
  water:{cost:999, atk:0, def:0, pass:false},
};

const BUILDER_TERRAIN_ALIASES = {
  plain:'plain',
  plains:'plain',
  open:'plain',
  forest:'forest',
  woods:'forest',
  cover:'forest',
  hill:'hill',
  stone:'hill',
  rocky:'hill',
  road:'road',
  path:'road',
  trail:'road',
  swamp:'swamp',
  marsh:'swamp',
  hazard:'swamp',
  difficult:'swamp',
  water:'water',
  river:'water'
};

function normalizeBuilderTerrainId(id, fallback = 'plain'){
  if(!id) return fallback;
  const safe = String(id).trim().toLowerCase();
  if(!safe || safe === 'default' || safe === 'null' || safe === 'undefined' || safe === 'base'){
    return fallback;
  }
  if(BUILDER_TERRAIN_ALIASES[safe]) return BUILDER_TERRAIN_ALIASES[safe];
  if(TERRAIN[safe]) return safe;
  return fallback;
}

function applyBuilderMap(payload){
  const data = normalizeMap(payload);
  if(!data || typeof data !== 'object'){
    throw new Error('Map payload must be an object.');
  }
  const tiles = Array.isArray(data.tiles) ? data.tiles : [];
  if(!tiles.length || !Array.isArray(tiles[0])){
    throw new Error('Map JSON must include a 2D "tiles" array.');
  }
  const derivedRows = clamp(tiles.length, 1, 30);
  let derivedCols = 0;
  for(let r=0; r<derivedRows; r++){
    const row = Array.isArray(tiles[r]) ? tiles[r] : [];
    if(row.length > derivedCols) derivedCols = row.length;
  }
  derivedCols = clamp(derivedCols, 1, 30);

  const gridInfo = data.grid || {};
  const rows = clamp(Number(gridInfo.height ?? data.rows ?? derivedRows) || derivedRows, 1, 30);
  const cols = clamp(Number(gridInfo.width ?? data.cols ?? derivedCols) || derivedCols, 1, 30);
  const baseId = normalizeBuilderTerrainId(data.defaultTerrainId, 'plain');
  const cellSizeRaw = Number(gridInfo.cellSize ?? data.cellSize);

  const sanitizedTiles = [];
  for(let r=0; r<rows; r++){
    const sourceRow = Array.isArray(tiles[r]) ? tiles[r] : [];
    sanitizedTiles[r] = [];
    for(let c=0; c<cols; c++){
      sanitizedTiles[r][c] = normalizeBuilderTerrainId(sourceRow[c], baseId);
    }
  }

  const ok = setGridShape('parallelogram', { width: cols, height: rows });
  if(!ok){
    throw new Error('Unable to configure grid shape from imported map.');
  }

  GRID.obstacles.clear();
  GRID.terrain.clear();
  const base = sanitizeTerrainId(baseId);
  if(terrainType) terrainType.value = base;
  for(let r=0; r<rows; r++){
    for(let c=0; c<cols; c++){
      const tileId = sanitizeTerrainId(sanitizedTiles[r][c], base);
      if(tileId !== 'plain'){
        const cellKey = key(c,r);
        if(GRID.playable.has(cellKey)){
          GRID.terrain.set(cellKey, tileId);
        }
      }
    }
  }

  if(Number.isFinite(cellSizeRaw)){
    const safeSize = clamp(Math.round(cellSizeRaw), 24, 96);
    GRID.desiredCell = safeSize;
  }

  clampGridState();
  syncGridControls();
  boardHintDefault = 'Map imported from the Battlemap Builder. Terrain IDs were normalized for the simulator.';
  if(BOARD_HINT) BOARD_HINT.textContent = boardHintDefault;
  render();
}

function sanitizeTerrainId(id, fallback = 'plain'){
  const normalized = normalizeBuilderTerrainId(id, fallback);
  return TERRAIN[normalized] ? normalized : fallback;
}
function tAt(x,y){ return TERRAIN[GRID.terrain.get(key(x,y))||'plain']; }
function tNameAt(x,y){ return GRID.terrain.get(key(x,y))||'plain'; }
function shortName(n){ return n.replace(/\(.*?\)/,'').trim().split(' ')[0]; }
function getUnitAt(x,y){ return G.units.find(u=>!u.dead && u.pos && u.pos.x===x && u.pos.y===y); }
function isOccupied(x,y){ return !!getUnitAt(x,y); }

/* ========= LOS ========= */
const lerp=(a,b,t)=>a + (b - a) * t;
function cubeLerp(a,b,t){
  return {
    x: lerp(a.x,b.x,t),
    y: lerp(a.y,b.y,t),
    z: lerp(a.z,b.z,t)
  };
}
function cubeRound(c){
  let rx=Math.round(c.x), ry=Math.round(c.y), rz=Math.round(c.z);
  const xDiff=Math.abs(rx-c.x), yDiff=Math.abs(ry-c.y), zDiff=Math.abs(rz-c.z);
  if(xDiff>yDiff && xDiff>zDiff){
    rx = -ry - rz;
  }else if(yDiff>zDiff){
    ry = -rx - rz;
  }else{
    rz = -rx - ry;
  }
  return {x:rx,y:ry,z:rz};
}
function lineCells(a,b){
  const start=offsetToCube(a.x,a.y);
  const end=offsetToCube(b.x,b.y);
  const N=hexDistance(a,b);
  const cells=[];
  if(N<=1) return cells;
  for(let i=1;i<N;i++){
    const t=i/N;
    const cube=cubeLerp(start,end,t);
    const rounded=cubeRound(cube);
    const pos=cubeToOffset(rounded);
    cells.push(pos);
  }
  return cells;
}
function clearLine(a,b){
  for(const c of lineCells(a,b)){ if(hasObs(c.x,c.y)) return false; }
  return true;
}

/* ========= Status & Abilities ========= */
const StatusLib={
  Guard:{name:"Guard",desc:"Increase DEF by 50% for 1 turn.",duration:1,
    apply(u){u.temp.defBonus=(u.temp.defBonus||0)+Math.ceil(u.stats.def*0.5);},
    remove(u){u.temp.defBonus=0;},tick(){}},
  Bleed:{name:"Bleed",desc:"Lose 5 HP at start for 2 turns.",duration:2,
    apply(){},remove(){},tick(u,log){const dmg=5;applyDamage(u,dmg,log,`${escapeHtml(u.name)} bleeds for <span class="dmg">-${dmg}</span>.`);} },
  Root:{name:"Root",desc:"Cannot move for 1 turn.",duration:1,apply(){},remove(){},tick(){}},
  Inspire:{name:"Inspire",desc:"+2 ATK & +2 SPD for 2 turns.",duration:2,
    apply(u){u.temp.atkBuff=(u.temp.atkBuff||0)+2; u.temp.spdBuff=(u.temp.spdBuff||0)+2;},
    remove(u){u.temp.atkBuff=0; u.temp.spdBuff=0;},tick(){}},
  Shield:{name:"Shield",desc:"Absorb 15 damage for 2 turns.",duration:2,
    apply(u){u.temp.shield=(u.temp.shield||0)+15;},
    remove(u){u.temp.shield=0;},tick(){}},
  Quickdraw:{name:"Quickdraw",desc:"Leap to the front of initiative this round.",duration:1,
    apply(u){u.temp.quickdraw=true;},
    remove(u){u.temp.quickdraw=false;},tick(){}},
};

const AbilityLib={
  Guard:{name:"Guard",desc:"Raise DEF by 50% (1 turn). Self-only.",cooldown:2,range:0,target:"self",
    use(user,_t,log){ addStatus(user,"Guard",log); log(`${escapeHtml(user.name)} braces for impact.`); } },

  PowerStrike:{name:"Power Strike",desc:"+50% ATK single hit. 1-turn CD. (range 1)",cooldown:1,range:1,target:"enemy",
    use(user,target,log){const atk=Math.ceil((effAtk(user))*1.5);const dmg=computeDamage(atk,effDef(target));applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses Power Strike on ${escapeHtml(target.name)} for <span class="dmg">-${dmg}</span>.`);}},

  BleedingShot:{name:"Bleeding Shot",desc:"Light hit + Bleed. (range 3, needs LOS)",cooldown:2,range:3,target:"enemy",
    use(user,target,log){const atk=Math.ceil((effAtk(user))*0.8);const dmg=computeDamage(atk,effDef(target));applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses Bleeding Shot on ${escapeHtml(target.name)} for <span class="dmg">-${dmg}</span>.`);if(!target.dead){addStatus(target,"Bleed",log);log(`${escapeHtml(target.name)} is now <span class="hit">Bleeding</span>.`);}}},

  Recover:{name:"Recover",desc:"Restore 12 HP to self.",cooldown:2,range:0,target:"self",
    use(user,_t,log){const heal=12;const before=user.hp;user.hp=clamp(user.hp+heal,0,user.stats.maxHp);log(`${escapeHtml(user.name)} recovers <span class="heal">+${user.hp-before}</span> HP.`);} },

  Heal:{name:"Heal",desc:"Restore 16 HP to an ally (R3, LOS).",cooldown:2,range:3,target:"ally",
    use(user,target,log){const heal=16;const before=target.hp;target.hp=clamp(target.hp+heal,0,target.stats.maxHp);log(`${escapeHtml(user.name)} heals ${escapeHtml(target.name)} for <span class="heal">+${target.hp-before}</span>.`);} },
  Inspire:{name:"Inspire",desc:"Buff ally with Inspire (+2 ATK & SPD, 2 turns). R3, LOS.",cooldown:3,range:3,target:"ally",
    use(user,target,log){addStatus(target,"Inspire",log);log(`${escapeHtml(user.name)} inspires ${escapeHtml(target.name)}!`);} },
  Shield:{name:"Shield",desc:"Grant a 15-HP shield to an ally (2 turns). R3, LOS.",cooldown:3,range:3,target:"ally",
    use(user,target,log){addStatus(target,"Shield",log);log(`${escapeHtml(user.name)} shields ${escapeHtml(target.name)}.`);} },
  Root:{name:"Root",desc:"Root an enemy (no movement) for 1 turn. R3, LOS.",cooldown:2,range:3,target:"enemy",
    use(user,target,log){addStatus(target,"Root",log);log(`${escapeHtml(user.name)} roots ${escapeHtml(target.name)} in place!`);} },
};

const SKILL_BEHAVIORS = window.FABLE_DATA.SKILL_BEHAVIORS;
const SKILL_DATA = window.FABLE_DATA.SKILL_DATA || {};
const skillKey = window.FABLE_DATA.skillKey;

function skillMeta(name){
  return SKILL_DATA[name];
}

function skillRange(meta, fallback){
  return typeof meta?.rangeValue === 'number' ? meta.rangeValue : fallback;
}

function skillCooldown(meta, fallback){
  return typeof meta?.cooldown === 'number' ? meta.cooldown : fallback;
}

function skillDesc(name, fallback, meta){
  if(!meta) return fallback;
  const effect = (meta.effect || '').trim();
  const effectText = effect ? (/[.!?]$/.test(effect) ? effect : `${effect}.`) : '';
  const costParts = [];
  if(typeof meta.ep === 'number') costParts.push(`EP ${meta.ep}`);
  if(typeof meta.ap === 'number') costParts.push(`AP ${meta.ap}`);
  const costText = costParts.length ? ` Cost: ${costParts.join(', ')}.` : '';
  const tags = Array.isArray(meta.tags) && meta.tags.length ? ` Tags: ${meta.tags.join(', ')}.` : '';
  const typeText = meta.type ? ` Type: ${meta.type}.` : '';
  return `${name}: ${effectText}${costText}${tags}${typeText}`.trim();
}

function gatherFreeCells(center, maxRange){
  if(!center || typeof maxRange !== 'number') return [];
  const cells=[];
  for(let y=0;y<GRID.h;y++){
    for(let x=0;x<GRID.w;x++){
      if(!isPlayableHex(x,y)) continue;
      if(x===center.x && y===center.y) continue;
      if(hasObs(x,y)) continue;
      const terrain = tAt(x,y);
      if(!terrain.pass) continue;
      const occupant = getUnitAt(x,y);
      if(occupant) continue;
      if(dist(center,{x,y})>maxRange) continue;
      cells.push({x,y});
    }
  }
  cells.sort((a,b)=>{
    const da=dist(center,a);
    const db=dist(center,b);
    if(da!==db) return da-db;
    if(a.y!==b.y) return a.y-b.y;
    return a.x-b.x;
  });
  return cells;
}

function ensureAbilityForSkill(name){
  const key = skillKey(name);
  if(AbilityLib[key]) return key;
  const behavior = SKILL_BEHAVIORS[name] || 'attackMelee';
  AbilityLib[key] = makeAbilityFromBehavior(name, behavior);
  return key;
}

function makeAbilityFromBehavior(name, behavior){
  switch(behavior){
    case 'moveSlipstream': {
      const meta = skillMeta(name);
      const cooldown = skillCooldown(meta, 1);
      return {
        name,
        desc: skillDesc(name, `${name}: Reposition ignoring engagement.`, meta),
        cooldown,
        range: meta?.rangeValue,
        target:'self',
        requiresCell:true,
        validCells(user){
          if(!user?.pos) return [];
          const maxRange = (typeof meta?.rangeValue==='number' && meta.rangeValue>0)
            ? meta.rangeValue
            : Math.max(1, user.mov ?? 0);
          return gatherFreeCells(user.pos, maxRange);
        },
        useCell(user,_target,pos,log){
          if(!user?.pos){ log(`${name} fizzles; ${user?.name||'Unit'} has no position.`); return false; }
          if(user.statuses.some(s=>s.key==='Root')){ log(`${escapeHtml(user.name)} cannot use ${name} while rooted.`); return false; }
          user.pos={x:pos.x,y:pos.y};
          log(`${escapeHtml(user.name)} slips through the fray to (${pos.x},${pos.y}) with ${name}.`);
          return true;
        }
      };
    }
    case 'moveBlink': {
      const meta = skillMeta(name);
      const range = Math.max(1, skillRange(meta, 3));
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Blink to a nearby hex.`, meta),
        cooldown,
        range,
        target:'self',
        requiresCell:true,
        validCells(user){
          if(!user?.pos) return [];
          return gatherFreeCells(user.pos, range);
        },
        useCell(user,_target,pos,log){
          if(!user?.pos){ log(`${name} fizzles; ${user?.name||'Unit'} has no position.`); return false; }
          user.pos={x:pos.x,y:pos.y};
          log(`${escapeHtml(user.name)} blinks to (${pos.x},${pos.y}) using ${name}.`);
          return true;
        }
      };
    }
    case 'teleportAlly': {
      const meta = skillMeta(name);
      const range = Math.max(1, skillRange(meta, 4));
      const cooldown = skillCooldown(meta, 3);
      return {
        name,
        desc: skillDesc(name, `${name}: Teleport an ally within range.`, meta),
        cooldown,
        range,
        target:'ally',
        requiresCell:true,
        validCells(user,target){
          if(!user?.pos) return [];
          const cells = gatherFreeCells(user.pos, range);
          if(target?.pos){
            return cells.filter(c=>!(c.x===target.pos.x && c.y===target.pos.y));
          }
          return cells;
        },
        useCell(user,target,pos,log){
          const mover = target || user;
          if(!mover?.pos){ log(`${name} has no effect; target is not placed.`); return false; }
          mover.pos={x:pos.x,y:pos.y};
          if(user.id===mover.id){
            log(`${escapeHtml(user.name)} warps to (${pos.x},${pos.y}) with ${name}.`);
          } else {
            log(`${escapeHtml(user.name)} warps ${mover.name} to (${pos.x},${pos.y}) with ${name}.`);
          }
          return true;
        }
      };
    }
    case 'quickdraw': {
      const meta = skillMeta(name);
      const cooldown = skillCooldown(meta, 0);
      return {
        name,
        desc: skillDesc(name, `${name}: Gain the Quickdraw edge for this round.`, meta),
        cooldown,
        range:0,
        target:'self',
        use(user,_target,log){
          addStatus(user,'Quickdraw',log);
          log(`${escapeHtml(user.name)} readies ${name}, preparing to act first.`);
          return true;
        }
      };
    }
    case 'attackRanged': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 1);
      return {
        name,
        desc: skillDesc(name, `${name}: Ranged strike.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){
          const atk = effAtk(user);
          const dmg = computeDamage(atk, effDef(target));
          applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"dmg\">-${dmg}</span>.`);
        }
      };
    }
    case 'attackRangedRoot': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Ranged strike that roots.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){
          const atk = effAtk(user);
          const dmg = computeDamage(atk, effDef(target));
          applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"dmg\">-${dmg}</span>.`);
          if(!target.dead){ addStatus(target,'Root',log); log(`${escapeHtml(target.name)} is rooted by ${name}.`); }
        }
      };
    }
    case 'attackMeleeBleed': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 1);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Close strike that bleeds.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){
          const atk = effAtk(user);
          const dmg = computeDamage(atk, effDef(target));
          applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"dmg\">-${dmg}</span>.`);
          if(!target.dead){ addStatus(target,'Bleed',log); log(`${escapeHtml(target.name)} bleeds from ${name}.`); }
        }
      };
    }
    case 'attackLifeSteal': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 2);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Strike and siphon life.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){
          const atk = effAtk(user);
          const dmg = computeDamage(atk, effDef(target));
          applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"dmg\">-${dmg}</span>.`);
          if(dmg>0 && !user.dead){
            const before = user.hp;
            user.hp = clamp(user.hp + Math.ceil(dmg/2), 0, user.stats.maxHp);
            const healed = user.hp - before;
            if(healed>0){ log(`${escapeHtml(user.name)} siphons <span class=\"heal\">+${healed}</span> HP.`); }
          }
        }
      };
    }
    case 'buffSelfGuard': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 0);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Brace for impact.`, meta),
        cooldown, range, target:'self',
        use(user,_target,log){ addStatus(user,'Guard',log); log(`${escapeHtml(user.name)} uses ${name} and steadies their defense.`); }
      };
    }
    case 'buffSelfInspire': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 0);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Empower self.`, meta),
        cooldown, range, target:'self',
        use(user,_target,log){ addStatus(user,'Inspire',log); log(`${escapeHtml(user.name)} channels ${name}.`); }
      };
    }
    case 'buffAllyGuard': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Protect an ally.`, meta),
        cooldown, range, target:'ally',
        use(user,target,log){ addStatus(target,'Guard',log); log(`${escapeHtml(user.name)} uses ${name} to shield ${escapeHtml(target.name)}.`); }
      };
    }
    case 'buffAllyInspire': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Bolster an ally.`, meta),
        cooldown, range, target:'ally',
        use(user,target,log){ addStatus(target,'Inspire',log); log(`${escapeHtml(user.name)} inspires ${escapeHtml(target.name)} with ${name}.`); }
      };
    }
    case 'heal': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Restore an ally.`, meta),
        cooldown, range, target:'ally',
        use(user,target,log){
          const before = target.hp;
          target.hp = clamp(target.hp + 18, 0, target.stats.maxHp);
          const healed = target.hp - before;
          log(`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"heal\">+${healed}</span> HP.`);
        }
      };
    }
    case 'root': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Immobilize an enemy.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){ addStatus(target,'Root',log); log(`${escapeHtml(user.name)} uses ${name} to root ${escapeHtml(target.name)}.`); }
      };
    }
    case 'swap': {
      const meta = skillMeta(name);
      const range = skillRange(meta, 3);
      const cooldown = skillCooldown(meta, 2);
      return {
        name,
        desc: skillDesc(name, `${name}: Swap positions with an ally.`, meta),
        cooldown, range, target:'ally',
        use(user,target,log){
          if(user===target) return;
          if(!user.pos || !target.pos){ log(`${name} fizzles; both units must be placed.`); return; }
          const ux = user.pos.x, uy = user.pos.y;
          user.pos.x = target.pos.x;
          user.pos.y = target.pos.y;
          target.pos.x = ux;
          target.pos.y = uy;
          log(`${escapeHtml(user.name)} swaps places with ${escapeHtml(target.name)} using ${name}.`);
        }
      };
    }
    case 'attackMelee':
    default: {
      const meta = skillMeta(name);
      const range = skillRange(meta, 1);
      const cooldown = skillCooldown(meta, 1);
      return {
        name,
        desc: skillDesc(name, `${name}: Close-range strike.`, meta),
        cooldown, range, target:'enemy',
        use(user,target,log){
          const atk = effAtk(user);
          const dmg = computeDamage(atk, effDef(target));
          applyDamage(target,dmg,log,`${escapeHtml(user.name)} uses ${name} on ${escapeHtml(target.name)} for <span class=\"dmg\">-${dmg}</span>.`);
        }
      };
    }
  }
}

/* ========= Templates ========= */
const UnitTemplates = Object.fromEntries(CLASS_ENTRIES.map(entry=>{
  const derived = window.FABLE_DATA.computeDerivedStats(entry);
  const abilityKeys = (entry.startingSkills||[]).map(skill=>ensureAbilityForSkill(skill));
  const abilities = abilityKeys.length ? abilityKeys : ['PowerStrike'];
  return [entry.name, {
    label: entry.name,
    name: window.FABLE_DATA.defaultNameFor(entry.name),
    role: entry.category,
    stats:{ maxHp: derived.maxHp, atk: derived.atk, def: derived.def, spd: derived.spd },
    abilities,
    range: derived.range,
    epMax: entry.resources?.EP ?? 2,
    mov: entry.resources?.MOV ?? 4,
    attributes: entry.stats,
    attunement: entry.attunement,
    resources: entry.resources
  }];
}));

function makeUnit(tplKey, team, pos){
  const T = UnitTemplates[tplKey] || UnitTemplates.Knight;
  return {
    id: session.newId(),
    name: T.name, team, tplKey,
    stats: {...T.stats}, hp:T.stats.maxHp, dead:false,
    temp:{defBonus:0,defend:false,atkBuff:0,spdBuff:0,shield:0,quickdraw:false}, statuses:[],
    abilities: (T.abilities||[]).map(k=>({key:k,cd:0})),
    range: T.range ?? 1,
    pos: pos? {...pos} : null,
    ep: 0, epMax: T.epMax ?? 2,
    mov: T.mov ?? 4,
    dataset: T
  };
}

/* ========= Global State ========= */
const G={ phase:"setup", units:[], acting:null, round:1, moveMode:false, moveTargets:null, auto:false, obstacleMode:false, terrainMode:false };

/* ========= Damage / Effective Stats ========= */
function effAtk(u){ const t=u.pos? tAt(u.pos.x,u.pos.y) : TERRAIN.plain; return u.stats.atk + (u.temp.atkBuff||0) + (t.atk||0); }
function effDef(u){ const t=u.pos? tAt(u.pos.x,u.pos.y) : TERRAIN.plain; return u.stats.def + (u.temp.defBonus||0) + (u.temp.defend?2:0) + (t.def||0); }
function computeDamage(atk,def){ const base=Math.max(1, (atk) - Math.floor(def*0.7)); const variance=rand(-2,2); return Math.max(1, base+variance); }
function applyDamage(target,dmg,log,msg){
  let remaining=dmg;
  if(target.temp.shield && remaining>0){
    const used=Math.min(target.temp.shield, remaining);
    target.temp.shield -= used;
    remaining -= used;
    log(`${escapeHtml(target.name)}'s shield absorbs <span class="heal">${used}</span>.`);
  }
  if(remaining>0){
    target.hp=clamp(target.hp-remaining,0,target.stats.maxHp);
    if(msg) log(msg);
    if(target.hp===0){ target.dead=true; log(`<b>${escapeHtml(target.name)}</b> is defeated.`); }
  } else {
    if(msg) log(msg.replace(/for.+/, 'but it was fully absorbed.'));
  }
}
function addStatus(u,key,log){
  const tpl=StatusLib[key];
  if(!tpl) return;
  const ex=u.statuses.find(s=>s.key===key);
  if(ex){
    ex.turnsLeft=tpl.duration;
    if(tpl.remove) tpl.remove(u,log);
  } else {
    u.statuses.push({key,turnsLeft:tpl.duration});
  }
  if(tpl.apply) tpl.apply(u,log);
}
function tickStatusesStart(u,log){ for(const s of [...u.statuses]){ const tpl=StatusLib[s.key]; if(tpl&&tpl.tick) tpl.tick(u,log); if(u.hp===0) break; } }
function cleanupStatusesEnd(u,log){
  for(const s of [...u.statuses]){
    s.turnsLeft-=1;
    if(s.turnsLeft<=0){
      const tpl=StatusLib[s.key];
      if(tpl&&tpl.remove) tpl.remove(u,log);
      u.statuses=u.statuses.filter(x=>x!==s);
    }
  }
  u.temp.defend=false;
  u.temp.disengaged=false;
}

/* ========= Turn & Teams ========= */
function living(team){ return G.units.filter(u=>u.team===team && !u.dead); }
function anyLiving(team){ return living(team).length>0; }
function initiativeScore(u){
  const base = u.stats.spd + (u.temp.spdBuff||0);
  return (u.temp.quickdraw ? 1000 : 0) + base;
}
function initiativeOrder(){
  return G.units.filter(u=>!u.dead).slice().sort((a,b)=>{
    const sb=initiativeScore(b);
    const sa=initiativeScore(a);
    if(sb!==sa) return sb-sa;
    return (a.id > b.id ? 1 : -1);
  });
}

/* ========= DOM ========= */
const BOARD=document.getElementById('board');
const PHASE=document.getElementById('phaseTitle');
const BOARD_HINT=document.getElementById('boardHint');
const PARTY_PANEL=document.getElementById('partyPanel');
const ENEMY_PANEL=document.getElementById('enemyPanel');
const resetBtn=document.getElementById('resetBtn');
const quickSetupBtn=document.getElementById('quickSetupBtn');
const quickstartPanel=document.getElementById('setupPanel');
const HAS_SETUP_PANEL=!!quickstartPanel;

const PARTY=document.getElementById('partyList');
const ENEMIES=document.getElementById('enemyList');
const TURNBAR=document.getElementById('turnbar');
const LOG=document.getElementById('log');

const ATTACK=document.getElementById('attackBtn');
const ABILITY=document.getElementById('abilityBtn');
const DEFEND=document.getElementById('defendBtn');
const DISENGAGE=document.getElementById('disengageBtn');
const MOVE=document.getElementById('moveBtn');
const END=document.getElementById('endBtn');
const AUTO=document.getElementById('autoBtn');

const TARGETS=document.getElementById('targetRow');
const ABILROW=document.getElementById('abilityRow');

const buildRow=document.getElementById('buildRow');
const buildSearchInput = document.getElementById('buildSearch');
const roleFilterButtons = [...document.querySelectorAll('[data-role-filter]')];
const rangeFilterButtons = [...document.querySelectorAll('[data-range-filter]')];
const presetSelect=document.getElementById('presetSelect');
const loadPresetBtn=document.getElementById('loadPresetBtn');
const presetDescription=document.getElementById('presetDescription');
const fromSelectorBtn=document.getElementById('fromSelectorBtn');
const clearBtn=document.getElementById('clearBtn');
const startBtn=document.getElementById('startBtn');
const navStartBtn=document.getElementById('navStartBtn');
const navAutoBtn=document.getElementById('navAutoBtn');

const gridWInput = document.getElementById('gridW');
const gridHInput = document.getElementById('gridH');
const applyGridBtn = document.getElementById('applyGridBtn');
const zoomRange = document.getElementById('zoomRange');
const zoomVal = document.getElementById('zoomVal');
const boardShapeSelect = document.getElementById('boardShape');
const boardRadiusInput = document.getElementById('boardRadius');
const boardThicknessInput = document.getElementById('boardThickness');
const boardLayoutInput = document.getElementById('boardLayout');
const boardShapeOptionEls = [...document.querySelectorAll('[data-shape-opt]')];
const mapJsonInput = document.getElementById('mapJsonInput');
const applyMapJsonBtn = document.getElementById('applyMapJsonBtn');
const clearTerrainBtn = document.getElementById('clearTerrainBtn');

function parsePx(value){
  return typeof value === 'string' ? parseFloat(value) || 0 : 0;
}

function fitBoardCellToPanel(updateControls = true){
  const panel = BOARD.closest('.panel.board');
  const desired = GRID.desiredCell ?? GRID.cell;
  let applied = desired;

  if(panel){
    const panelStyles = getComputedStyle(panel);
    const boardStyles = getComputedStyle(BOARD);
    const availableWidth = panel.clientWidth - parsePx(panelStyles.paddingLeft) - parsePx(panelStyles.paddingRight);
    const paddingX = parsePx(boardStyles.paddingLeft) + parsePx(boardStyles.paddingRight);
    const geometry = computeHexGeometry(desired);
    const factor = desired > 0 ? geometry.width / desired : 0;
    const usableWidth = availableWidth - paddingX;
    if(Number.isFinite(factor) && factor > 0 && Number.isFinite(usableWidth) && usableWidth > 0){
      const maxCell = usableWidth / factor;
      if(Number.isFinite(maxCell) && maxCell > 0){
        const step = zoomRange ? (parseFloat(zoomRange.step) || 1) : 1;
        const safeMax = Math.floor((maxCell - 0.5) / step) * step;
        if(safeMax > 0){
          applied = Math.min(desired, safeMax);
        } else {
          const fallback = Math.max(1, maxCell);
          applied = Math.min(desired, fallback);
        }
      }
    }
  }

  GRID.cell = applied;
  BOARD.style.setProperty('--cell', applied + 'px');
  BOARD.style.setProperty('--hex-h', (applied * SQRT3 / 2) + 'px');
  if(updateControls){
    if(zoomRange) zoomRange.value = applied;
    if(zoomVal) zoomVal.textContent = applied + 'px';
  }
}

const obstacleBtn=document.getElementById('obstacleBtn');
const clearObsBtn=document.getElementById('clearObsBtn');

const terrainBtn=document.getElementById('terrainBtn');
const terrainType=document.getElementById('terrainType');

let setupHighlightTimeout;
function setSetupOpen(open){
  if(!open){
    clearTimeout(setupHighlightTimeout);
    quickstartPanel?.classList.remove('quickstart-highlight');
    return;
  }
  if(G.phase !== 'setup' || !quickstartPanel){
    return;
  }
  quickstartPanel.classList.add('quickstart-highlight');
  quickstartPanel.scrollIntoView({ behavior:'smooth', block:'start' });
  clearTimeout(setupHighlightTimeout);
  setupHighlightTimeout = window.setTimeout(()=>{
    quickstartPanel?.classList.remove('quickstart-highlight');
  }, 1200);
}

quickSetupBtn?.addEventListener('click', ()=>{
  setSetupOpen(true);
});

/* ========= Build buttons ========= */
let activeBuild="Knight";
let activeRoleFilter = 'all';
let activeRangeFilter = 'all';
let buildSearchTerm = '';

function updateActiveChip(buttons, activeValue, attr){
  buttons.forEach(btn=>{
    const value = btn.getAttribute(attr);
    if(value === activeValue){
      btn.classList.add('active');
      btn.setAttribute('aria-pressed','true');
    } else {
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed','false');
    }
  });
}

function renderBuildButtons(){
  if(!buildRow) return;
  buildRow.innerHTML="";
  const searchTerm = buildSearchTerm.trim().toLowerCase();
  const entries = Object.entries(UnitTemplates)
    .map(([key, template])=>({ key, template }))
    .sort((a,b)=>a.template.label.localeCompare(b.template.label));

  const filtered = entries.filter(({template})=>{
    const roleMatch = activeRoleFilter==='all' || template.role===activeRoleFilter;
    const isRanged = (template.range ?? 1) > 1;
    const rangeMatch = activeRangeFilter==='all'
      || (activeRangeFilter==='ranged' && isRanged)
      || (activeRangeFilter==='melee' && !isRanged);
    let searchMatch = true;
    if(searchTerm){
      const haystack = [template.label, template.role, template.abilities?.join(' ') ?? '', template.attributes ? Object.keys(template.attributes).join(' ') : '']
        .join(' ')
        .toLowerCase();
      searchMatch = haystack.includes(searchTerm);
    }
    return roleMatch && rangeMatch && searchMatch;
  });

  const groups = new Map();
  filtered.forEach(entry=>{
    const role = entry.template.role || 'Adventurer';
    if(!groups.has(role)) groups.set(role, []);
    groups.get(role).push(entry);
  });

  const order = ['Combat','Support','Utility'];
  const sortedGroups = [...groups.entries()].sort((a,b)=>{
    const ia = order.indexOf(a[0]);
    const ib = order.indexOf(b[0]);
    if(ia === -1 && ib === -1) return a[0].localeCompare(b[0]);
    if(ia === -1) return 1;
    if(ib === -1) return -1;
    return ia - ib;
  });

  if(!sortedGroups.length){
    const empty=document.createElement('div');
    empty.className='build-empty';
    empty.textContent='No builds match your filters. Try clearing the search or selecting a different role.';
    buildRow.appendChild(empty);
    return;
  }

  sortedGroups.forEach(([role, list])=>{
    const section=document.createElement('details');
    section.className='build-section';
    const summary=document.createElement('summary');
    summary.className='build-section-summary';
    const label=document.createElement('span');
    label.textContent=role;
    const count=document.createElement('span');
    count.className='build-section-count';
    count.textContent = list.length === 1 ? '1 class' : `${list.length} classes`;
    summary.append(label,count);
    section.appendChild(summary);
    const grid=document.createElement('div');
    grid.className='build-grid';
    list.forEach(({key, template})=>{
      const b=document.createElement('button');
      b.type='button';
      b.className = 'buildBtn' + (key===activeBuild ? ' primary' : '');
      b.setAttribute('aria-pressed', key===activeBuild ? 'true' : 'false');
      const roleLabel = template.role || 'Adventurer';
      const rangeLabel = (template.range ?? 1) > 1 ? 'Ranged' : 'Melee';
      b.title = `${template.label} (${roleLabel}) – ${rangeLabel} unit with SPD ${template.stats.spd}`;
      const sprite=document.createElement('span');
      sprite.className='buildSprite';
      const spriteUrl = SPRITES[key] || '';
      if(spriteUrl) sprite.style.backgroundImage = `url(${spriteUrl})`;
      const label=document.createElement('span');
      label.className='buildLabel';
      label.textContent=template.label;
      const meta=document.createElement('span');
      meta.className='buildMeta';
      meta.textContent = `${roleLabel} • ${rangeLabel} • SPD ${template.stats.spd}`;
      b.append(sprite,label,meta);
      b.onclick=()=>{
        activeBuild=key;
        renderBuildButtons();
        renderBoard();
      };
      grid.appendChild(b);
    });
    section.appendChild(grid);
    const shouldOpen = list.some(({key})=>key===activeBuild) || activeRoleFilter!=='all' || sortedGroups.length===1;
    if(shouldOpen){
      section.setAttribute('open','');
    }
    buildRow.appendChild(section);
  });
}

buildSearchInput?.addEventListener('input', (event)=>{
  buildSearchTerm = event.target.value ?? '';
  renderBuildButtons();
});

roleFilterButtons.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const next = btn.getAttribute('data-role-filter') || 'all';
    if(activeRoleFilter === next) return;
    activeRoleFilter = next;
    updateActiveChip(roleFilterButtons, activeRoleFilter, 'data-role-filter');
    renderBuildButtons();
  });
});

rangeFilterButtons.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const next = btn.getAttribute('data-range-filter') || 'all';
    if(activeRangeFilter === next) return;
    activeRangeFilter = next;
    updateActiveChip(rangeFilterButtons, activeRangeFilter, 'data-range-filter');
    renderBuildButtons();
  });
});

updateActiveChip(roleFilterButtons, activeRoleFilter, 'data-role-filter');
updateActiveChip(rangeFilterButtons, activeRangeFilter, 'data-range-filter');
function getSelectedTeam(){
  const radios=[...document.querySelectorAll('input[name="team"]')];
  const r=radios.find(x=>x.checked); return r? r.value : "ally";
}

/* ========= Grid controls ========= */
function updateBoardShapeVisibility(){
  if(!boardShapeOptionEls.length) return;
  const selectedKey = boardShapeSelect?.value || GRID.shapeKey;
  const shape = findBoardShape(selectedKey);
  boardShapeOptionEls.forEach(el=>{
    const opt = el.getAttribute('data-shape-opt');
    const shouldShow = !!shape?.controls?.includes(opt);
    el.style.display = shouldShow ? '' : 'none';
  });
}

function syncGridControls(){
  if(gridWInput) gridWInput.value = GRID.w;
  if(gridHInput) gridHInput.value = GRID.h;
  if(boardShapeSelect){
    boardShapeSelect.value = GRID.shapeKey;
  }
  const opts = GRID.shapeOptions || {};
  if(boardRadiusInput && typeof opts.radius === 'number'){ boardRadiusInput.value = opts.radius; }
  if(boardThicknessInput && typeof opts.thickness === 'number'){ boardThicknessInput.value = opts.thickness; }
  if(boardLayoutInput && typeof opts.layout === 'string'){ boardLayoutInput.value = opts.layout; }
  updateBoardShapeVisibility();
  fitBoardCellToPanel();
  if(obstacleBtn) obstacleBtn.textContent = `Obstacle Mode: ${G.obstacleMode?'ON':'OFF'}`;
  if(terrainBtn) terrainBtn.textContent = `Terrain Mode: ${G.terrainMode?'ON':'OFF'}`;
}

function readBoardShapeOptions(){
  const shape = findBoardShape(boardShapeSelect?.value || GRID.shapeKey);
  const options={};
  if(shape.controls?.includes('radius') && boardRadiusInput){
    const radius=parseInt(boardRadiusInput.value,10);
    if(Number.isFinite(radius)) options.radius=radius;
  }
  if(shape.controls?.includes('thickness') && boardThicknessInput){
    const thickness=parseInt(boardThicknessInput.value,10);
    if(Number.isFinite(thickness)) options.thickness=thickness;
  }
  if(shape.controls?.includes('width') && gridWInput){
    const width=parseInt(gridWInput.value,10);
    if(Number.isFinite(width)) options.width=width;
  }
  if(shape.controls?.includes('height') && gridHInput){
    const height=parseInt(gridHInput.value,10);
    if(Number.isFinite(height)) options.height=height;
  }
  if(shape.controls?.includes('layout') && boardLayoutInput){
    const raw = boardLayoutInput.value || '';
    options.layout = raw.trim().length ? raw : (shape.defaults?.layout || '');
  }
  return { shapeKey: shape.key, options };
}

function applyBoardSettings(){
  const {shapeKey, options} = readBoardShapeOptions();
  const ok = setGridShape(shapeKey, options);
  if(!ok){
    if(boardShapeSelect){
      alert('Board shape configuration produced no playable tiles. Adjust the options and try again.');
    }
    return;
  }
  clampGridState();
  syncGridControls();
  render();
}

applyGridBtn?.addEventListener('click', applyBoardSettings);
boardShapeSelect?.addEventListener('change', ()=>{
  updateBoardShapeVisibility();
  applyBoardSettings();
});
boardRadiusInput?.addEventListener('change', applyBoardSettings);
boardThicknessInput?.addEventListener('change', applyBoardSettings);
boardLayoutInput?.addEventListener('change', applyBoardSettings);
if(zoomRange){
  zoomRange.addEventListener('input', ()=>{
    GRID.desiredCell = parseInt(zoomRange.value,10) || GRID.desiredCell;
    fitBoardCellToPanel();
  });
}
window.addEventListener('resize', ()=>fitBoardCellToPanel());
BOARD?.addEventListener('mouseleave', ()=>{
  if(G.moveMode) clearMovePreview();
});
obstacleBtn?.addEventListener('click', ()=>{
  G.obstacleMode=!G.obstacleMode;
  if(G.obstacleMode) G.terrainMode=false;
  obstacleBtn.textContent = `Obstacle Mode: ${G.obstacleMode?'ON':'OFF'}`;
  terrainBtn.textContent = `Terrain Mode: OFF`;
  render();
});
terrainBtn?.addEventListener('click', ()=>{
  G.terrainMode=!G.terrainMode;
  if(G.terrainMode) G.obstacleMode=false;
  terrainBtn.textContent = `Terrain Mode: ${G.terrainMode?'ON':'OFF'}`;
  obstacleBtn.textContent = `Obstacle Mode: OFF`;
  render();
});
clearObsBtn?.addEventListener('click', ()=>{ GRID.obstacles.clear(); render(); });
clearTerrainBtn?.addEventListener('click', ()=>{ GRID.terrain.clear(); render(); });
applyMapJsonBtn?.addEventListener('click', ()=>{
  if(!mapJsonInput) return;
  const raw = mapJsonInput.value.trim();
  if(!raw){
    alert('Paste map JSON before applying.');
    return;
  }
  try {
    applyBuilderMap(raw);
    mapJsonInput.value = '';
  } catch (err){
    console.error(err);
    alert('Unable to import map JSON. Check the console for details.');
  }
});

function resetBoardState(){
  cancelAI(); session.reset(session.seed);
  G.phase="setup";
  G.units=[];
  G.acting=null;
  G.round=1;
  G.moveMode=false;
  G.moveTargets=null;
  G.auto=false;
  G.obstacleMode=false;
  G.terrainMode=false;
  setGridShape('hex', { radius:4 });
  GRID.obstacles.clear();
  GRID.terrain.clear();
  activeBuild="Knight";
  if(terrainType) terrainType.value='plain';
  TARGETS.innerHTML='';
  ABILROW.innerHTML='';
  LOG.innerHTML='';
  BOARD_HINT.innerHTML='';
  setSetupOpen(false);
  syncGridControls();
  renderBuildButtons();
  render();
}

resetBtn?.addEventListener('click', ()=>{
  const battleInProgress = G.phase==='battle' && anyLiving('ally') && anyLiving('enemy');
  if(battleInProgress && !confirm('A battle is currently in progress. Reset the board?')) return;
  if(HAS_SETUP_PANEL){
    resetBoardState();
    return;
  }
  const defaultScenario = activeScenarioKey || QUICK_SCENARIOS[0]?.key || null;
  if(defaultScenario){
    if(G.phase==='battle') G.phase='setup';
    applyScenario(defaultScenario);
    startBattle();
  } else {
    resetBoardState();
  }
});

/* ========= Rendering ========= */
function log(msg){
  const el=document.createElement('div');
  el.className='toast';
  el.innerHTML=msg;
  LOG.prepend(el);
  LOG.scrollTop=0;
}

function render(){
  PHASE.textContent = G.phase==='setup' ? 'Setup: Place Units & Terrain' : G.phase==='ended' ? 'Battle complete' : 'Battle';
  BOARD.style.setProperty('--w', GRID.w);
  BOARD.style.setProperty('--h', GRID.h);
  fitBoardCellToPanel();

  if(G.phase==="setup"){
    PARTY_PANEL.style.display="none";
    ENEMY_PANEL.style.display="none";
    if(quickSetupBtn){ quickSetupBtn.disabled=false; }
    ATTACK.disabled=ABILITY.disabled=DEFEND.disabled=MOVE.disabled=END.disabled=true;
    AUTO.disabled=true;
    AUTO.textContent="Auto-Play";
    if(startBtn) startBtn.disabled=false;
    if(navStartBtn){
      navStartBtn.disabled=false;
      navStartBtn.classList.add('primary');
    }
    if(navAutoBtn){
      navAutoBtn.disabled=true;
      navAutoBtn.textContent='Auto Battle';
      navAutoBtn.classList.remove('primary');
    }
  }else{
    setSetupOpen(false);
    if(quickSetupBtn){ quickSetupBtn.disabled=true; }
    PARTY_PANEL.style.display="";
    ENEMY_PANEL.style.display="";
    // reflect Auto state
    AUTO.disabled=G.phase!=='battle';
    AUTO.textContent = G.auto ? "Auto-Play: ON" : "Auto-Play";
    if(startBtn) startBtn.disabled=true;
    if(navStartBtn){
      navStartBtn.disabled=true;
      navStartBtn.classList.remove('primary');
    }
    if(navAutoBtn){
      navAutoBtn.disabled=G.phase!=='battle';
      navAutoBtn.textContent = G.auto ? 'Auto Battle: ON' : 'Auto Battle';
      navAutoBtn.classList.toggle('primary', G.auto);
    }

    const playerTurn=G.phase==='battle' && G.acting && G.acting.team==='ally' && !G.acting.dead;
    const locked = G.auto; // when Auto is ON, disable manual controls
    ATTACK.disabled = !playerTurn || locked;
    ABILITY.disabled = !playerTurn || locked;
    DEFEND.disabled  = !playerTurn || locked;
    DISENGAGE.disabled = !playerTurn || locked;
    MOVE.disabled    = !playerTurn || locked;
    END.disabled     = !playerTurn || locked;
  }

  PARTY.innerHTML=''; for(const u of living('ally')) PARTY.appendChild(renderUnit(u));
  ENEMIES.innerHTML=''; for(const u of living('enemy')) ENEMIES.appendChild(renderUnit(u));

  TURNBAR.innerHTML='';
  if(G.phase==="battle"){
    for(const u of initiativeOrder()){
      const pill=document.createElement('span');
      pill.className='pill'+(G.acting&&G.acting.id===u.id?' active':'');
      pill.textContent=shortName(u.name);
      TURNBAR.appendChild(pill);
    }
  }

  renderBoard();
  updateSessionControls();
}

function renderUnit(u){
  const wrap=document.createElement('div');
  wrap.className='unit'+(u.dead?' dead':'');
  const side=document.createElement('div'); side.className='badge'; side.textContent=u.team==='ally'?'ALLY':'ENEMY';
  const info=document.createElement('div'); info.className='col';
  const name=document.createElement('div'); name.innerHTML=`<b>${escapeHtml(u.name)}</b>`;
  const stats=document.createElement('div'); stats.className='stats';
  const posTxt = u.pos? ` • POS (${u.pos.x},${u.pos.y}) • ${tNameAt(u.pos.x,u.pos.y).toUpperCase()}` : '';
  stats.innerHTML = `ATK ${effAtk(u)} • DEF ${effDef(u)} • SPD ${u.stats.spd + (u.temp.spdBuff||0)} • RNG ${u.range}${posTxt}`;
  const hpbar=document.createElement('div'); hpbar.className='hpbar';
  const hp=document.createElement('div'); hp.className='hp'; const pct=Math.round((u.hp/u.stats.maxHp)*100); hp.style.width=pct+'%'; hpbar.appendChild(hp);
  const statusLine=document.createElement('div'); statusLine.className='small'; statusLine.style.marginTop='6px';
  statusLine.innerHTML = `<span class="tag">EP ${u.ep}/${u.epMax}</span> ` + u.statuses.map(s=>`<span class="tag">${s.key} ${s.turnsLeft}</span>`).join(' ');
  info.appendChild(name); info.appendChild(stats); info.appendChild(hpbar); info.appendChild(statusLine);
  wrap.appendChild(side); wrap.appendChild(info);
  return wrap;
}

function applyMovePreviewClasses(){
  if(!BOARD) return;
  const cells = BOARD.querySelectorAll('.cell');
  const indexMap = new Map();
  MOVE_PREVIEW.path.forEach((step, idx)=>{ indexMap.set(key(step.x,step.y), idx); });
  cells.forEach(cell=>{
    const cellKey = cell.dataset?.cellKey;
    const inPath = MOVE_PREVIEW.active && cellKey ? MOVE_PREVIEW.keys.has(cellKey) : false;
    const isDest = MOVE_PREVIEW.active && cellKey === MOVE_PREVIEW.destKey;
    cell.classList.toggle('move-path', inPath);
    cell.classList.toggle('move-dest', isDest);
    let indexEl = cell.querySelector('.moveIndex');
    if(inPath){
      const idx = indexMap.get(cellKey);
      if(idx !== undefined){
        if(!indexEl){
          indexEl=document.createElement('span');
          indexEl.className='moveIndex';
          cell.appendChild(indexEl);
        }
        indexEl.textContent = idx;
      }
    } else if(indexEl){
      indexEl.remove();
    }
  });
}

function updateMovePreviewHint(){
  if(!BOARD_HINT) return;
  if(MOVE_PREVIEW.active && MOVE_PREVIEW.path.length>=1 && Number.isFinite(MOVE_PREVIEW.cost)){
    const dest = MOVE_PREVIEW.path[MOVE_PREVIEW.path.length-1];
    const steps = Math.max(0, MOVE_PREVIEW.path.length-1);
    const actorName = G.acting?.name || 'Unit';
    const stepWord = steps===1 ? 'step' : 'steps';
    const costWord = MOVE_PREVIEW.cost===1 ? 'point' : 'points';
    BOARD_HINT.innerHTML = `${actorName} → (${dest.x},${dest.y}): ${steps} ${stepWord}, cost ${MOVE_PREVIEW.cost} movement ${costWord}.`;
  } else {
    BOARD_HINT.innerHTML = boardHintDefault;
  }
}

function clearMovePreview(force=false){
  if(!MOVE_PREVIEW.active && !force) return;
  MOVE_PREVIEW.active=false;
  MOVE_PREVIEW.keys = new Set();
  MOVE_PREVIEW.path = [];
  MOVE_PREVIEW.destKey=null;
  MOVE_PREVIEW.cost=null;
  applyMovePreviewClasses();
  if(BOARD_HINT) BOARD_HINT.innerHTML = boardHintDefault;
}

function updateMovePreview(path, cost){
  if(!Array.isArray(path) || !path.length){
    clearMovePreview();
    return;
  }
  MOVE_PREVIEW.active=true;
  MOVE_PREVIEW.path=path.slice();
  MOVE_PREVIEW.keys=new Set(path.map(step=>key(step.x,step.y)));
  const dest=path[path.length-1];
  MOVE_PREVIEW.destKey=key(dest.x,dest.y);
  MOVE_PREVIEW.cost=Number.isFinite(cost)?cost:null;
  applyMovePreviewClasses();
  updateMovePreviewHint();
}

function traceCheapestPath(unit, target, costs){
  if(!unit?.pos || !target || !costs) return null;
  const startKey = key(unit.pos.x, unit.pos.y);
  const targetKey = key(target.x, target.y);
  if(!costs.has(targetKey)) return null;
  const path=[];
  let currentKey = targetKey;
  let safety=0;
  while(safety++<512){
    const [cx,cy]=currentKey.split(',').map(Number);
    path.push({x:cx,y:cy});
    if(currentKey===startKey) break;
    const currentCost = costs.get(currentKey);
    const stepCost = tAt(cx,cy).cost ?? 1;
    let nextKey=null;
    for(const nb of hexNeighbors(cx,cy)){
      const nk=key(nb.x,nb.y);
      if(!costs.has(nk)) continue;
      const nbCost = costs.get(nk);
      if(nbCost + stepCost === currentCost){
        nextKey=nk;
        break;
      }
    }
    if(!nextKey){
      return null;
    }
    currentKey=nextKey;
  }
  if(path[path.length-1].x!==unit.pos.x || path[path.length-1].y!==unit.pos.y){
    return null;
  }
  path.reverse();
  return path;
}

function renderBoard(){
  BOARD.innerHTML='';
  const placing = (G.phase==="setup");
  const terrainLabel = (terrainType?.value ?? 'plain').toUpperCase();
  const setupHint = HAS_SETUP_PANEL
    ? `Placing: <b>${UnitTemplates[activeBuild].label}</b> for <b>${getSelectedTeam()==='ally'?'Allies':'Enemies'}</b>. Click a tile to place; click a token to remove. Toggle Obstacles/Terrain or adjust the board shape controls above.`
    : `Setup tools live on the Quick Start page. Configure parties and terrain there, then return to battle.`;

  if(placing){
    boardHintDefault = G.obstacleMode
      ? `Obstacle Mode: click tiles to toggle walls. Obstacles block LOS.`
      : G.terrainMode
        ? `Terrain Mode: painting <b>${terrainLabel}</b>. Water is impassable.`
        : setupHint;
  } else if(G.moveMode && G.acting){
    const mov = Math.max(0, G.acting.mov ?? 0);
    const moveWord = mov===1 ? 'point' : 'points';
    const actorName = escapeHtml(G.acting.name || 'Unit');
    boardHintDefault = `${actorName} can spend up to ${mov} movement ${moveWord}. Hover a highlighted hex to preview the path.`;
  } else {
    boardHintDefault = `Terrain applies to ATK/DEF; obstacles block LOS. AI uses A* to path around terrain and walls.`;
  }

  if(!MOVE_PREVIEW.active){
    BOARD_HINT.innerHTML = boardHintDefault;
  }

  const inRangeIds=new Set();
  if(G.phase==="battle" && G.acting){
    const foes = G.acting.team==='ally' ? living('enemy') : living('ally');
    for(const t of foes){
      const ok = inRange(G.acting,t,G.acting.range) && (G.acting.range===1 || clearLine(G.acting.pos,t.pos));
      if(ok) inRangeIds.add(t.id);
    }
  }

  let moveTargets=null;
  if(G.moveMode && G.acting){
    moveTargets = G.moveTargets || computeReachableHexes(G.acting);
    G.moveTargets = moveTargets;
  } else {
    G.moveTargets = null;
    clearMovePreview(true);
  }

  const geometry = computeHexGeometry(GRID.cell);
  const width = Math.max(0, Math.ceil(geometry.width));
  const height = Math.max(0, Math.ceil(geometry.height));
  BOARD.style.width = width + 'px';
  BOARD.style.height = height + 'px';
  BOARD.style.setProperty('--hex-h', geometry.cellHeight + 'px');

  let baseSvg=null;
  let basePolys=null;
  if(width>0 && height>0){
    baseSvg=document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    baseSvg.classList.add('board-base');
    baseSvg.setAttribute('role','presentation');
    baseSvg.setAttribute('aria-hidden','true');
    baseSvg.setAttribute('focusable','false');
    baseSvg.setAttribute('width', width);
    baseSvg.setAttribute('height', height);
    baseSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    BOARD.appendChild(baseSvg);
    basePolys=[];
  }

  for(let y=0;y<GRID.h;y++){
    for(let x=0;x<GRID.w;x++){
      if(!isPlayableHex(x,y)) continue;
      const mk = key(x,y);
      const tClass = 't-' + (GRID.terrain.get(mk)||'plain');
      const cell=document.createElement('div'); cell.className=`cell ${tClass}`+(hasObs(x,y)?' obstacle':'');
      cell.dataset.cellKey = mk;
      const pos=geometry.positions[y]?.[x];
      if(pos){
        const left = pos.left + geometry.offsetX;
        const top = pos.top + geometry.offsetY;
        cell.style.left = `${left.toFixed(2)}px`;
        cell.style.top = `${top.toFixed(2)}px`;
        if(basePolys){
          const cx = left + GRID.cell/2;
          const cy = top + (geometry.cellHeight || GRID.cell)/2;
          basePolys.push(`<polygon class="tile" points="${hexPolygonPoints(cx, cy, GRID.cell/2)}"></polygon>`);
        }
      }
      cell.style.width = GRID.cell + 'px';
      cell.style.height = (geometry.cellHeight || GRID.cell) + 'px';
      const u=getUnitAt(x,y);

      if(placing){
        if(G.obstacleMode){
          cell.onclick=()=>{
            if(u) return;
            if(hasObs(x,y)) GRID.obstacles.delete(mk);
            else GRID.obstacles.add(mk);
            render();
          };
        } else if(G.terrainMode){
          cell.onclick=()=>{
            if(hasObs(x,y)) return;
            const val = terrainType ? terrainType.value : 'plain';
            if(val==='plain') GRID.terrain.delete(mk);
            else GRID.terrain.set(mk, val);
            render();
          };
        } else {
          if(!u && !hasObs(x,y) && tAt(x,y).pass){
            cell.classList.add('place');
            cell.onclick=()=>{ const team=getSelectedTeam(); G.units.push(makeUnit(activeBuild, team, {x,y})); render(); };
          }else if(u){
            const token=renderToken(u, inRangeIds);
            token.classList.add('removable');
            token.title="Remove unit";
            token.onclick=()=>{ G.units=G.units.filter(z=>z!==u); render(); };
            cell.appendChild(token);
          }
        }
      } else {
        if(u){ cell.appendChild(renderToken(u, inRangeIds)); }
        const moveCost = moveTargets?.get(mk);
        if(G.moveMode && moveTargets && Number.isFinite(moveCost) && moveCost>0 && !u){
          cell.classList.add('move-ok');
          cell.style.cursor='pointer';
          const badge=document.createElement('span');
          badge.className='moveCost';
          badge.textContent=moveCost;
          cell.appendChild(badge);
          cell.addEventListener('mouseenter', ()=>{
            if(!G.moveMode || !G.acting) return;
            const path = traceCheapestPath(G.acting, {x,y}, moveTargets);
            if(path){ updateMovePreview(path, moveCost); }
            else { clearMovePreview(); }
          });
          cell.addEventListener('mouseleave', ()=>{
            if(G.moveMode) clearMovePreview();
          });
          cell.onclick=()=>{
            if(G.acting.statuses.some(s=>s.key==='Root')){ log(`${escapeHtml(G.acting.name)} is rooted and cannot move.`); return; }
            if(!moveTargets.has(mk)){ return; }
            const beforeAdj = adjacentEnemies(G.acting).filter(e=>e.ep>0);
            G.acting.pos={x,y};
            const afterAdj = adjacentEnemies(G.acting);
            const provoking = beforeAdj.filter(e => !afterAdj.some(a=>a.id===e.id));
            if(provoking.length && !G.acting.temp.disengaged){
              const e = provoking[0];
              e.ep = Math.max(0, e.ep-1);
              const atk = effAtk(e);
              const def = effDef(G.acting);
              const dmg = computeDamage(atk,def);
              applyDamage(G.acting, dmg, log, `${escapeHtml(e.name)} makes an <b>engagement strike</b> on ${escapeHtml(G.acting.name)} for <span class="dmg">-${dmg}</span>.`);
              if(G.acting.dead){ G.moveMode=false; G.moveTargets=null; render(); return endTurn(); }
            }
            log(`${escapeHtml(G.acting.name)} moves to (${x},${y}).`);
            G.moveMode=false; G.moveTargets=null; render(); endTurn();
          };
        }
      }

      BOARD.appendChild(cell);
    }
  }

  if(baseSvg && basePolys){
    let fillId = BOARD.dataset.boardFillId;
    if(!fillId){
      BOARD_BASE_ID += 1;
      fillId = `boardBaseFill${BOARD_BASE_ID}`;
      BOARD.dataset.boardFillId = fillId;
    }
    const defs=`<defs>
      <linearGradient id="${fillId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f7ebcd"/>
        <stop offset="100%" stop-color="#d9bb83"/>
      </linearGradient>
    </defs>`;
    baseSvg.innerHTML = defs + `<g class="tiles" fill="url(#${fillId})">${basePolys.join('')}</g>`;
  }
  applyMovePreviewClasses();
  if(MOVE_PREVIEW.active){
    updateMovePreviewHint();
  }
}
function renderToken(unit, inRangeIds){
  const token=document.createElement('div');
  token.className=`token ${unit.team}`+(G.acting&&G.acting.id===unit.id?' active':'')+(inRangeIds.has(unit.id)?' inrange':'');
  const sprite=document.createElement('div');
  sprite.className='sprite';
  const url = SPRITES[unit.tplKey] || "";
  if(url) sprite.style.backgroundImage = `url("${url}")`;
  token.appendChild(sprite);

  if(!url){
    const init=document.createElement('div');
    init.className='initial';
    init.textContent = shortName(unit.name).slice(0,2).toUpperCase();
    token.appendChild(init);
  }

  const bars=document.createElement('div'); bars.className='bars';
  const hpShell=document.createElement('div'); hpShell.className='miniBar';
  const hpFill=document.createElement('div'); hpFill.className='hpFill';
  hpFill.style.width = Math.max(0, Math.round((unit.hp/unit.stats.maxHp)*100)) + '%';
  hpShell.appendChild(hpFill);

  const epShell=document.createElement('div'); epShell.className='miniBar';
  const epFill=document.createElement('div'); epFill.className='epFill';
  const epPct = Math.max(0, Math.min(100, Math.round((unit.ep / (unit.epMax||1))*100)));
  epFill.style.width = epPct + '%';
  epShell.appendChild(epFill);

  bars.appendChild(hpShell); bars.appendChild(epShell);
  token.appendChild(bars);

  const plate=document.createElement('div'); plate.className='nameplate'; plate.textContent = shortName(unit.name);
  token.appendChild(plate);

  token.title = `${unit.name}\nHP ${unit.hp}/${unit.stats.maxHp} • EP ${unit.ep}/${unit.epMax}`;
  return token;
}

/* ========= Setup controls ========= */
const QUICK_SCENARIOS=[
  {
    key:'bridge-clash',
    name:'Bridge Clash',
    description:'River bisects the battlefield with parties meeting at a narrow crossing.',
    setup(ctx){
      const {playableCells, midX, midY, setTerrain, nearest, placeUnit}=ctx;
      if(!playableCells.length) return;
      for(const cell of playableCells){
        if(cell.x===midX){ setTerrain(cell,'water'); }
      }
      const roadMid=isPlayableHex(midX,midY) ? {x:midX,y:midY} : nearest(0,0);
      if(roadMid) setTerrain(roadMid,'road');
      const roadNorth=nearest(0,-1);
      if(roadNorth) setTerrain(roadNorth,'road');

      const forestTargets=[nearest(-3,-2), nearest(-2,2)];
      forestTargets.forEach(pos=>setTerrain(pos,'forest'));

      const hillTargets=[nearest(3,2), nearest(2,-2)];
      hillTargets.forEach(pos=>setTerrain(pos,'hill'));

      const minX=Math.min(...playableCells.map(c=>c.x));
      const maxX=Math.max(...playableCells.map(c=>c.x));
      const leftColumn=playableCells.filter(c=>c.x===minX).sort((a,b)=>a.y-b.y);
      const rightColumn=playableCells.filter(c=>c.x===maxX).sort((a,b)=>a.y-b.y);
      const desiredYs=[midY, midY+1, midY-1];
      function pickColumnSlots(column){
        const used=new Set();
        return desiredYs.map(target=>{
          let best=null, bestDist=Infinity;
          for(const cell of column){
            const cellKey=key(cell.x,cell.y);
            if(used.has(cellKey)) continue;
            const d=Math.abs(cell.y-target);
            if(d<bestDist){ bestDist=d; best=cell; }
          }
          if(best){ used.add(key(best.x,best.y)); return best; }
          return null;
        });
      }
      const allySlots=pickColumnSlots(leftColumn);
      const enemySlots=pickColumnSlots(rightColumn);

      ['Knight','Archer','Cleric'].forEach((name, idx)=>{
        if(allySlots[idx]) placeUnit(name,'ally', allySlots[idx]);
      });
      ['Warlock','Reaper','Shaman'].forEach((name, idx)=>{
        if(enemySlots[idx]) placeUnit(name,'enemy', enemySlots[idx]);
      });
    }
  },
  {
    key:'forest-ambush',
    name:'Forest Ambush',
    description:'Strike from dense woodland while foes slog through boggy ground.',
    setup(ctx){
      const {setTerrainRelative, placeUnitRelative}=ctx;
      const forestOffsets=[
        [-1,-3],[0,-3],[1,-3],
        [-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],
        [-1,-1],[0,-1],[1,-1]
      ];
      forestOffsets.forEach(([dx,dy])=>setTerrainRelative(dx,dy,'forest'));
      [[-1,2],[0,3],[1,2],[0,2]].forEach(([dx,dy])=>setTerrainRelative(dx,dy,'swamp'));
      [[-2,0],[2,0]].forEach(([dx,dy])=>setTerrainRelative(dx,dy,'hill'));
      [[0,0],[0,1]].forEach(([dx,dy])=>setTerrainRelative(dx,dy,'road'));

      placeUnitRelative('Scout','ally', -1, -2);
      placeUnitRelative('Archer','ally', 0, -1);
      placeUnitRelative('Druid','ally', 1, -2);
      placeUnitRelative('Rogue','ally', -2, -1);

      placeUnitRelative('Fighter','enemy', -1, 2);
      placeUnitRelative('Warlock','enemy', 0, 3);
      placeUnitRelative('Shaman','enemy', 1, 2);
      placeUnitRelative('Reaper','enemy', 2, 1);
    }
  },
  {
    key:'encircled-outpost',
    name:'Encircled Outpost',
    description:'Defend a barricaded center while attackers close in from every side.',
    radius:5,
    setup(ctx){
      const {center, setTerrain, addObstacle, placeUnit, placeUnitRelative, setTerrainRelative, nearest}=ctx;
      const stronghold=center || nearest(0,0);
      if(stronghold){
        setTerrain(stronghold,'road');
        const neighbors=hexNeighbors(stronghold.x,stronghold.y).filter(pos=>isPlayableHex(pos.x,pos.y));
        const openNeighbors=[];
        neighbors.forEach((pos, idx)=>{
          if(idx===0 || idx===2 || idx===4){
            addObstacle(pos);
          } else {
            setTerrain(pos, idx===1 ? 'road' : 'hill');
            openNeighbors.push(pos);
          }
        });
        placeUnit('Warden','ally', stronghold);
        if(openNeighbors[0]) placeUnit('Cleric','ally', openNeighbors[0]);
        if(openNeighbors[1]) placeUnit('Archer','ally', openNeighbors[1]);
        if(openNeighbors[2]) placeUnit('Magician','ally', openNeighbors[2]);
      }

      setTerrainRelative(0,-2,'hill');
      setTerrainRelative(0,2,'road');
      setTerrainRelative(2,-1,'road');
      setTerrainRelative(-2,1,'road');

      const attackers=[
        {name:'Gunslinger', dx:3, dy:-1},
        {name:'Warlock', dx:-3, dy:1},
        {name:'Reaper', dx:0, dy:3},
        {name:'Fighter', dx:2, dy:2},
        {name:'Necromancer', dx:-1, dy:3},
      ];
      attackers.forEach(({name,dx,dy})=>placeUnitRelative(name,'enemy',dx,dy));
    }
  },
  {
    key:'fey-circle',
    name:'Fey Circle',
    description:'Battle along a hollow leyline ring while the center remains sealed.',
    shape:{ key:'ring', options:{ radius:5, thickness:2 } },
    setup(ctx){
      const {playableCells, addObstacleRelative, placeUnitRelative, setTerrain}=ctx;
      playableCells.forEach(cell=>setTerrain(cell,'road'));
      [[0,-5],[5,0],[0,5],[-5,0]].forEach(([dx,dy])=>addObstacleRelative(dx,dy));

      const allySlots=[[-3,-2],[-4,0],[-3,2]];
      ['Knight','Cleric','Rogue'].forEach((name, idx)=>{
        const slot=allySlots[idx];
        if(slot) placeUnitRelative(name,'ally', slot[0], slot[1]);
      });

      const enemySlots=[[3,2],[4,0],[3,-2]];
      ['Warlock','Reaper','Shaman'].forEach((name, idx)=>{
        const slot=enemySlots[idx];
        if(slot) placeUnitRelative(name,'enemy', slot[0], slot[1]);
      });
    }
  }
];

let activeScenarioKey=QUICK_SCENARIOS[0]?.key ?? null;

function findScenario(key){
  return QUICK_SCENARIOS.find(s=>s.key===key) || null;
}

function createScenarioContext(){
  const playableCells=[...GRID.playable].map(k=>{
    const [x,y]=k.split(',').map(Number);
    return {x,y};
  });
  const center=centerHex();
  const midX=center?.x ?? Math.floor(GRID.w/2);
  const midY=center?.y ?? Math.floor(GRID.h/2);
  const used=new Set();
  const ctx={
    center,
    playableCells,
    midX,
    midY,
    nearest(dx,dy){
      return nearestPlayable(midX+dx, midY+dy);
    },
    setTerrain(cell,type){
      if(!cell) return;
      GRID.terrain.set(key(cell.x,cell.y), type);
    },
    addObstacle(cell){
      if(!cell) return;
      GRID.obstacles.add(key(cell.x,cell.y));
    },
    placeUnit(name,team,cell){
      if(!cell) return;
      const cellKey=key(cell.x,cell.y);
      if(GRID.obstacles.has(cellKey) || used.has(cellKey)) return;
      used.add(cellKey);
      G.units.push(makeUnit(name, team, {x:cell.x, y:cell.y}));
    },
  };
  ctx.setTerrainRelative=(dx,dy,type)=>{
    const pos=nearestPlayable(midX+dx, midY+dy);
    if(pos) ctx.setTerrain(pos,type);
  };
  ctx.addObstacleRelative=(dx,dy)=>{
    const pos=nearestPlayable(midX+dx, midY+dy);
    if(pos) ctx.addObstacle(pos);
  };
  ctx.placeUnitRelative=(name,team,dx,dy)=>{
    const pos=nearestPlayable(midX+dx, midY+dy);
    if(pos) ctx.placeUnit(name,team,pos);
  };
  return ctx;
}

function updatePresetDescription(){
  if(!presetDescription) return;
  const selected=presetSelect?.value || activeScenarioKey;
  const scenario=selected ? findScenario(selected) : null;
  if(scenario){
    presetDescription.textContent=`${scenario.name}: ${scenario.description}`;
    if(loadPresetBtn){ loadPresetBtn.textContent=`Load ${scenario.name}`; }
  } else {
    presetDescription.textContent='';
    if(loadPresetBtn){ loadPresetBtn.textContent='Load Scenario'; }
  }
}

function populateScenarioOptions(){
  if(!presetSelect) return;
  const desired=activeScenarioKey;
  presetSelect.innerHTML='';
  QUICK_SCENARIOS.forEach((scenario, idx)=>{
    const option=document.createElement('option');
    option.value=scenario.key;
    option.textContent=scenario.name;
    if(desired){
      option.selected=scenario.key===desired;
    } else if(idx===0){
      option.selected=true;
      activeScenarioKey=scenario.key;
    }
    presetSelect.appendChild(option);
  });
  if(!presetSelect.value && activeScenarioKey){
    presetSelect.value=activeScenarioKey;
  }
  updatePresetDescription();
}

function applyScenario(key){
  const scenario=findScenario(key);
  if(!scenario) return;
  const inBattle=G.phase==='battle' && anyLiving('ally') && anyLiving('enemy');
  if(inBattle && !confirm('A battle is currently in progress. Load a new scenario?')) return;

  activeScenarioKey=scenario.key;
  resetBoardState();

  if(scenario.shape){
    if(typeof scenario.shape==='string'){
      setGridShape(scenario.shape, {});
    } else if(typeof scenario.shape==='object'){
      const shapeKey=scenario.shape.key || GRID.shapeKey;
      const options={...(scenario.shape.options||{})};
      setGridShape(shapeKey, options);
    }
  } else if(typeof scenario.radius==='number'){
    const safeRadius=Math.max(2, Math.min(6, Math.floor(scenario.radius)));
    setGridShape('hex', { radius:safeRadius });
  }

  GRID.obstacles.clear();
  GRID.terrain.clear();
  G.units=[];

  const ctx=createScenarioContext();
  scenario.setup?.(ctx);

  clampGridState();
  syncGridControls();
  render();
  setSetupOpen(true);

  if(presetSelect){ presetSelect.value=scenario.key; }
  updatePresetDescription();
}

populateScenarioOptions();

if(!HAS_SETUP_PANEL){
  const defaultScenario = activeScenarioKey || QUICK_SCENARIOS[0]?.key || null;
  if(defaultScenario){
    applyScenario(defaultScenario);
    startBattle();
  }
}

presetSelect?.addEventListener('change', ()=>{
  activeScenarioKey=presetSelect.value;
  updatePresetDescription();
});

loadPresetBtn?.addEventListener('click', ()=>{
  const key=presetSelect?.value || activeScenarioKey;
  if(key) applyScenario(key);
});

clearBtn?.addEventListener('click', ()=>{ G.units=[]; render(); });

function importParty(raw){
  if(G.phase==='battle')throw new Error('Reset or finish the current battle before importing a party.');
  const data=normalizeParty(raw,CLASS_NAMES);
  const occupied=new Set(),units=[];
  for(const [list,team] of [[data.allies,'ally'],[data.enemies,'enemy']]){
    for(const entry of list){
      const desired=entry.pos?nearestPlayable(entry.pos.x,entry.pos.y):null;
      const pos=desired && !occupied.has(key(desired.x,desired.y)) && !hasObs(desired.x,desired.y) && tAt(desired.x,desired.y).pass ? desired : null;
      if(pos)occupied.add(key(pos.x,pos.y));
      const unit=makeUnit(entry.tpl,team,pos);
      unit.name=entry.name;
      unit.encounterMeta={level:entry.level??1,typeId:entry.typeId??null,notes:entry.notes??''};
      units.push(unit);
    }
  }
  cancelAI(); session.clearHistory(); G.units=units; G.phase='setup'; G.acting=null;G.round=1;G.moveMode=false;G.moveTargets=null;G.auto=false;
  render();
}
fromSelectorBtn?.addEventListener('click', () => {
  try{const raw=localStorage.getItem(PARTY_KEY);if(!raw)throw new Error('No party saved. Build one in the Party Builder first.');importParty(raw);}
  catch(e){alert(e.message);}
});

function startBattle(){
  if(G.phase==='battle')return;
  const a=living('ally').length, e=living('enemy').length;
  if(a===0 || e===0){ alert("Place at least one Ally and one Enemy."); return; }
  cancelAI(); session.clearHistory();
  G.phase="battle"; G.round=1; G.acting=null; G.moveMode=false; G.moveTargets=null;
  for(const u of G.units){ u.dead=false; u.hp=u.stats.maxHp; u.statuses=[]; u.temp={defBonus:0,defend:false,atkBuff:0,spdBuff:0,shield:0,quickdraw:false}; for(const a of u.abilities) a.cd=0; if(!u.pos){ autoPlace(u); } }
  if(G.units.some(u=>!u.pos)){G.phase='setup';alert('There are not enough free, passable tiles for every unit. Adjust the board or party.');render();return;}
  log("<i>The battle begins.</i>");
  nextTurn_init();
}

startBtn?.addEventListener('click', startBattle);
if(navStartBtn) navStartBtn.onclick=startBattle;

function autoPlace(u){
  const leftCols = 2, rightCols = 2;
  if(u.team==='ally'){
    for(let y=0;y<GRID.h;y++){
      for(let x=0;x<Math.min(leftCols, GRID.w); x++){
        if(!isPlayableHex(x,y)) continue;
        if(!getUnitAt(x,y) && !hasObs(x,y) && tAt(x,y).pass){ u.pos={x,y}; return; }
      }
    }
  } else {
    for(let y=0;y<GRID.h;y++){
      for(let x=GRID.w-1; x>=Math.max(0, GRID.w - rightCols); x--){
        if(!isPlayableHex(x,y)) continue;
        if(!getUnitAt(x,y) && !hasObs(x,y) && tAt(x,y).pass){ u.pos={x,y}; return; }
      }
    }
  }
  for(let y=0;y<GRID.h;y++){
    for(let x=0;x<GRID.w;x++){
      if(!isPlayableHex(x,y)) continue;
      if(!getUnitAt(x,y) && !hasObs(x,y) && tAt(x,y).pass){ u.pos={x,y}; return; }
    }
  }
}

/* ========= Battle controls ========= */
ATTACK.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  TARGETS.innerHTML=''; ABILROW.innerHTML=''; G.moveMode=false; G.moveTargets=null;
  const foes=living('enemy').filter(t=>inRange(G.acting,t,G.acting.range) && (G.acting.range===1 || clearLine(G.acting.pos,t.pos)));
  if(!foes.length){ log(`No targets in range/LOS (R${G.acting.range}).`); return; }
  foes.forEach(t=>{
    const b=document.createElement('button'); b.className='targetBtn';
    b.textContent=`${shortName(t.name)} (d=${dist(G.acting.pos,t.pos)})`;
    b.onclick=()=>{
      const adj = adjacentEnemies(G.acting).filter(e=>e.ep>0);
      const isRanged = G.acting.range>1;
      if(isRanged && adj.length && !G.acting.temp.disengaged){ const e=adj[0]; e.ep=Math.max(0,e.ep-1); const atkP=effAtk(e), defP=effDef(G.acting); const dmgP=computeDamage(atkP,defP); applyDamage(G.acting,dmgP,log,`${escapeHtml(e.name)} interrupts with an <b>engagement strike</b> for <span class='dmg'>-${dmgP}</span>.`); if(G.acting.dead){ render(); return endTurn(); } }
      const atk=effAtk(G.acting);
      const def=effDef(t);
      const dmg=computeDamage(atk,def);
      applyDamage(t,dmg,log,`${escapeHtml(G.acting.name)} attacks ${escapeHtml(t.name)} for <span class="dmg">-${dmg}</span>.`);
      render(); endTurn();
    };
    TARGETS.appendChild(b);
  });
};

ABILITY.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  TARGETS.innerHTML=''; ABILROW.innerHTML=''; G.moveMode=false; G.moveTargets=null;
  for(const a of G.acting.abilities){
    const tpl=AbilityLib[a.key];
    const b=document.createElement('button');
    b.className='targetBtn'; b.title=`${tpl.name}: ${tpl.desc}`;
    b.textContent=`${tpl.name}${a.cd ? ` (${a.cd})` : ''}`;
    b.disabled=a.cd>0;
    b.onclick=()=>{
      const promptCells=(targetUnit)=>{
        if(typeof tpl.validCells!=='function'){ log(`${tpl.name} has no valid cell selector.`); return; }
        const cells = tpl.validCells(G.acting, targetUnit);
        if(!cells.length){ log(`No valid destinations for ${tpl.name}.`); return; }
        TARGETS.innerHTML='';
        cells.forEach(pos=>{
          const cb=document.createElement('button'); cb.className='targetBtn';
          cb.textContent=`(${pos.x},${pos.y}) d=${dist((targetUnit?.pos)||G.acting.pos,pos)}`;
          cb.onclick=()=>{
            const result = tpl.useCell ? tpl.useCell(G.acting, targetUnit, pos, log) : tpl.use(G.acting, pos, log);
            if(result===false) return;
            a.cd=tpl.cooldown||0;
            render();
            endTurn();
          };
          TARGETS.appendChild(cb);
        });
      };

      if(tpl.target==='self'){
        if(tpl.requiresCell){
          promptCells(G.acting);
          return;
        }
        const result = tpl.use(G.acting, G.acting, log);
        if(result===false) return;
        a.cd=tpl.cooldown||0;
        render();
        return endTurn();
      }

      const rng=tpl.range||1;
      const isAlly = tpl.target==='ally';
      const pool = isAlly ? living('ally') : living('enemy');
      const cands=pool.filter(t=>inRange(G.acting,t,rng) && (rng===1 || clearLine(G.acting.pos,t.pos)));
      if(!cands.length){ log(`No valid targets in ${tpl.name} range/LOS (R${rng}).`); return; }
      TARGETS.innerHTML='';
      cands.forEach(t=>{
        const tb=document.createElement('button'); tb.className='targetBtn';
        tb.textContent=`${shortName(t.name)} (d=${dist(G.acting.pos,t.pos)})`;
        tb.onclick=()=>{
          if(tpl.requiresCell){
            promptCells(t);
            return;
          }
          if((tpl.range||1)>1 && !G.acting.temp.disengaged){
            const adj=adjacentEnemies(G.acting).filter(e=>e.ep>0);
            if(adj.length){
              const e=adj[0];
              e.ep=Math.max(0,e.ep-1);
              const atkP=effAtk(e), defP=effDef(G.acting);
              const dmgP=computeDamage(atkP,defP);
              applyDamage(G.acting,dmgP,log,`${escapeHtml(e.name)} interrupts with an <b>engagement strike</b> for <span class='dmg'>-${dmgP}</span>.`);
              if(G.acting.dead){ render(); return endTurn(); }
            }
          }
          const result = tpl.use(G.acting, t, log);
          if(result===false) return;
          a.cd=tpl.cooldown||0;
          render();
          endTurn();
        };
        TARGETS.appendChild(tb);
      });
    };
    ABILROW.appendChild(b);
  }
};

DEFEND.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  G.moveMode=false;
  G.moveTargets=null;
  G.acting.temp.defend=true;
  log(`${escapeHtml(G.acting.name)} takes a defensive stance (+2 DEF this turn).`);
  render(); endTurn();
};

DISENGAGE.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  G.moveMode=false;
  G.moveTargets=null;
  G.acting.temp.disengaged=true;
  log(`${escapeHtml(G.acting.name)} prepares to <b>disengage</b> (no engagement strikes this turn).`);
  render(); endTurn();
};

MOVE.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  if(G.acting.statuses.some(s=>s.key==='Root')){ log(`${escapeHtml(G.acting.name)} is rooted and cannot move.`); return; }
  if(G.moveMode){
    G.moveMode=false;
    G.moveTargets=null;
    render();
    return;
  }
  const targets = computeReachableHexes(G.acting);
  const available = targets ? [...targets.entries()].filter(([,cost])=>cost>0) : [];
  if(!available.length){
    G.moveMode=false;
    G.moveTargets=null;
    log(`${escapeHtml(G.acting.name)} has no reachable hexes.`);
    render();
    return;
  }
  G.moveMode=true;
  G.moveTargets=targets;
  const mov=G.acting.mov ?? 0;
  log(`Select a hex within MOV ${mov} for ${escapeHtml(G.acting.name)} to move.`);
  render();
};

END.onclick=()=>{
  if(!(G.phase==='battle' && !G.auto && G.acting && G.acting.team==='ally' && !G.acting.dead)) return;
  G.moveMode=false; G.moveTargets=null; log(`${escapeHtml(G.acting.name)} ends their turn.`); endTurn();
};

function toggleAutoPlay(){
  if(G.phase!=='battle')return;
  G.auto=!G.auto;
  if(!G.auto && G.acting?.team==='ally')cancelAI();
  render(); // reflect new label/disabled states
  if(G.auto && G.acting && G.acting.team==='ally'){
    aiAct(); // kick it off immediately if it's our turn
  }
}

AUTO.onclick=toggleAutoPlay;
if(navAutoBtn) navAutoBtn.onclick=toggleAutoPlay;

/* ========= Turn flow ========= */
function nextTurn_init(){
  const order=initiativeOrder();
  G.acting=order[0]||null;
  render(); if(G.acting) startTurn();
}
function nextTurn_advance(){
  cancelAI(); TARGETS.replaceChildren(); ABILROW.replaceChildren();
  if(G.phase!=='battle')return;
  if(!anyLiving('ally')||!anyLiving('enemy')) return endBattle();
  const order=initiativeOrder();
  const idx=order.findIndex(u=>u.id===G.acting.id);
  G.acting=order[(idx+1)%order.length];
  if((idx+1)%order.length===0) G.round++;
  render(); startTurn();
}
function startTurn(){
  cancelAI();
  G.moveMode=false;
  G.moveTargets=null;
  if(G.acting.dead) { return nextTurn_advance(); }
  log(`<span class="small">— Round ${G.round} • ${escapeHtml(G.acting.name)}'s turn —</span>`);
  tickStatusesStart(G.acting, log);
  if(G.acting.dead){ render(); return nextTurn_advance(); }
  for(const a of G.acting.abilities) a.cd=Math.max(0,a.cd-1);
  if(G.acting.pos){ const adj = adjacentEnemies(G.acting); if(adj.length>0) { G.acting.ep = Math.min(G.acting.epMax, G.acting.ep+1); log(`${escapeHtml(G.acting.name)} gains <b>+1 EP</b> from engagement (${G.acting.ep}/${G.acting.epMax}).`);} }
  session.checkpoint(snapshotBattle());
  render();
  if(G.acting.team==='enemy' || G.auto) aiAct();
}
function endTurn(){ if(G.phase!=='battle'||!G.acting)return; G.moveMode=false; G.moveTargets=null; cleanupStatusesEnd(G.acting, log); render(); nextTurn_advance(); }

function endBattle(){
  cancelAI(); G.phase='ended'; G.moveMode=false; G.moveTargets=null; G.auto=false;
  TARGETS.replaceChildren(); ABILROW.replaceChildren();
  const win=anyLiving('ally') && !anyLiving('enemy');
  const lose=!anyLiving('ally') && anyLiving('enemy');
  log(win? "<b>Victory!</b> All enemies defeated."
      : lose? "<b>Defeat.</b> The party has fallen."
      : "<b>Battle Ends.</b>");
  ATTACK.disabled = ABILITY.disabled = DEFEND.disabled = MOVE.disabled = END.disabled = true;
  session.checkpoint(snapshotBattle());
  G.auto=false; render();
}

/* ========= Helpers ========= */
function adjacentEnemies(u){
  const foes = living(u.team==='ally'?'enemy':'ally');
  return foes.filter(t=>isAdjacent(u.pos, t.pos));
}

/* ========= A* (occupancy-aware) ========= */
function neighbors(p, goal){
  const out=[];
  for(const nb of hexNeighbors(p.x,p.y)){
    const {x,y}=nb;
    if(!inBounds(x,y)) continue;
    if(hasObs(x,y)) continue;
    const terr=tAt(x,y);
    if(!terr.pass) continue;
    if(!(goal && x===goal.x && y===goal.y) && isOccupied(x,y)) continue;
    out.push({x,y, cost: terr.cost});
  }
  return out;
}

function computeReachableHexes(unit){
  if(!unit || !unit.pos) return null;
  const maxMove = unit.mov ?? 0;
  const startKey = key(unit.pos.x, unit.pos.y);
  const costs = new Map([[startKey, 0]]);
  if(maxMove<=0) return costs;
  const frontier=[{x:unit.pos.x,y:unit.pos.y,cost:0}];
  while(frontier.length){
    frontier.sort((a,b)=>a.cost-b.cost);
    const current=frontier.shift();
    for(const nb of hexNeighbors(current.x,current.y)){
      const {x:nx,y:ny}=nb;
      if(!inBounds(nx,ny)) continue;
      if(hasObs(nx,ny)) continue;
      const terr=tAt(nx,ny);
      if(!terr.pass) continue;
      const occupant=getUnitAt(nx,ny);
      if(occupant && occupant.id!==unit.id) continue;
      const stepCost = terr.cost ?? 1;
      const newCost = current.cost + stepCost;
      if(newCost>maxMove) continue;
      const nk=key(nx,ny);
      if(newCost < (costs.get(nk) ?? Infinity)){
        costs.set(nk,newCost);
        frontier.push({x:nx,y:ny,cost:newCost});
      }
    }
  }
  return costs;
}
function aStar(start,goal){
  const gScore=new Map(), fScore=new Map(), came=new Map();
  const open=new Set([key(start.x,start.y)]);
  gScore.set(key(start.x,start.y),0);
  fScore.set(key(start.x,start.y), dist(start,goal));

  function lowest(){
    let bestK=null, best=Infinity;
    for(const k of open){
      const f=fScore.get(k) ?? Infinity;
      if(f<best){ best=f; bestK=k; }
    }
    return bestK;
  }
  while(open.size){
    const curK=lowest();
    const [cx,cy]=curK.split(',').map(Number);
    if(cx===goal.x && cy===goal.y){
      const path=[]; let k=curK;
      while(k){ const [x,y]=k.split(',').map(Number); path.push({x,y}); k=came.get(k); }
      path.reverse();
      return path;
    }
    open.delete(curK);
    for(const nb of neighbors({x:cx,y:cy}, goal)){
      const nk=key(nb.x,nb.y);
      const tentative = (gScore.get(curK) ?? Infinity) + nb.cost;
      if(tentative < (gScore.get(nk) ?? Infinity)){
        came.set(nk, curK);
        gScore.set(nk, tentative);
        const h = dist({x:nb.x,y:nb.y}, goal);
        fScore.set(nk, tentative + h);
        if(!open.has(nk)) open.add(nk);
      }
    }
  }
  return null;
}

/* ========= AI ========= */
function aiAct(){
  const u=G.acting; if(G.phase!=='battle'||!u||u.dead||aiTimer!==null) return;
  const token=aiEpoch;
  aiTimer=setTimeout(()=>{
    aiTimer=null;
    if(token!==aiEpoch||G.phase!=='battle'||G.acting?.id!==u.id||u.dead||(!G.auto&&u.team==='ally'))return;
    const foes=living(u.team==='ally'?'enemy':'ally');
    const ready=u.abilities.filter(a=>a.cd===0).map(a=>({a,tpl:AbilityLib[a.key]}));

    // Support if useful
    const allyPool=living(u.team);
    const lowAlly = allyPool.slice().sort((a,b)=>(a.hp/a.stats.maxHp)-(b.hp/b.stats.maxHp))[0];
    const canHeal = ready.find(x=>x.tpl===AbilityLib.Heal) && lowAlly && inRange(u,lowAlly,3) && clearLine(u.pos,lowAlly.pos) && lowAlly.hp<=lowAlly.stats.maxHp-10;
    if(canHeal){ AbilityLib.Heal.use(u, lowAlly, log); ready.find(x=>x.tpl===AbilityLib.Heal).a.cd=AbilityLib.Heal.cooldown; render(); return endTurn(); }
    const canShield = ready.find(x=>x.tpl===AbilityLib.Shield) && lowAlly && inRange(u,lowAlly,3) && clearLine(u.pos,lowAlly.pos) && (lowAlly.temp.shield||0)<8;
    if(canShield){ AbilityLib.Shield.use(u, lowAlly, log); ready.find(x=>x.tpl===AbilityLib.Shield).a.cd=AbilityLib.Shield.cooldown; render(); return endTurn(); }

    // Offensive ability
    const damaging=ready.filter(x=>x.tpl?.target==='enemy');
    const usable=damaging.find(x=>foes.some(t=>inRange(u,t,x.tpl.range||1) && (x.tpl.range===1 || clearLine(u.pos,t.pos))));
    if(usable){
      const rng=usable.tpl.range||1;
      const cands=foes.filter(t=>inRange(u,t,rng) && (rng===1 || clearLine(u.pos,t.pos)));
      const t=choice(cands);
      usable.tpl.use(u,t,log); usable.a.cd=usable.tpl.cooldown||0; render(); return endTurn();
    }

    // Basic attack
    const attackables=foes.filter(t=>inRange(u,t,u.range) && (u.range===1 || clearLine(u.pos,t.pos)));
    if(attackables.length){
      const t=attackables.slice().sort((a,b)=> (effDef(a)) - (effDef(b)) )[0];
      const atk=effAtk(u), def=effDef(t);
      const dmg=computeDamage(atk,def);
      applyDamage(t,dmg,log,`${escapeHtml(u.name)} attacks ${escapeHtml(t.name)} for <span class="dmg">-${dmg}</span>.`);
      render(); return endTurn();
    }

    // Disengage if threatened by EP and low HP
    const adjThreats = adjacentEnemies(u).filter(e=>e.ep>0);
    if(adjThreats.length && u.hp <= Math.ceil(u.stats.maxHp*0.35)){
      u.temp.disengaged=true;
      log(`${escapeHtml(u.name)} disengages to avoid punishment.`);
      render(); return endTurn();
    }

    // Move via A* on the hex grid
    const target=foes.slice().sort((a,b)=>dist(u.pos,a.pos)-dist(u.pos,b.pos))[0];
    if(target){
      const maxMove=u.mov ?? 0;
      if(maxMove>0){
        const path = aStar(u.pos, target.pos);
        if(path && path.length>=2){
          let remaining=maxMove;
          let dest=null;
          for(let i=1;i<path.length;i++){
            const step=path[i];
            const occ=getUnitAt(step.x,step.y);
            if(occ && occ.id!==u.id) break;
            const stepCost=tAt(step.x,step.y).cost ?? 1;
            if(stepCost>remaining) break;
            remaining-=stepCost;
            dest={x:step.x,y:step.y};
          }
          if(dest){
            const beforeAdj=adjacentEnemies(u).filter(e=>e.ep>0);
            u.pos=dest;
            const afterAdj=adjacentEnemies(u);
            const provoking=beforeAdj.filter(e=>!afterAdj.some(a=>a.id===e.id));
            if(provoking.length && !u.temp.disengaged){
              const e=provoking[0];
              e.ep=Math.max(0,e.ep-1);
              const atk=effAtk(e);
              const def=effDef(u);
              const dmg=computeDamage(atk,def);
              applyDamage(u,dmg,log,`${escapeHtml(e.name)} makes an <b>engagement strike</b> on ${escapeHtml(u.name)} for <span class="dmg">-${dmg}</span>.`);
              if(u.dead){ render(); return endTurn(); }
            }
            log(`${escapeHtml(u.name)} advances via terrain to (${dest.x},${dest.y}).`);
            render(); return endTurn();
          }
        }
        let best=null;
        let bestDist=Infinity;
        for(const nb of hexNeighbors(u.pos.x,u.pos.y)){
          const {x:nx,y:ny}=nb;
          if(!inBounds(nx,ny)) continue;
          if(hasObs(nx,ny)) continue;
          const terr=tAt(nx,ny);
          if(!terr.pass) continue;
          if((terr.cost ?? 1)>maxMove) continue;
          if(getUnitAt(nx,ny)) continue;
          const d=dist({x:nx,y:ny}, target.pos);
          if(d<bestDist){ bestDist=d; best={x:nx,y:ny}; }
        }
        if(best){
          const beforeAdj=adjacentEnemies(u).filter(e=>e.ep>0);
          u.pos=best;
          const afterAdj=adjacentEnemies(u);
          const provoking=beforeAdj.filter(e=>!afterAdj.some(a=>a.id===e.id));
          if(provoking.length && !u.temp.disengaged){
            const e=provoking[0];
            e.ep=Math.max(0,e.ep-1);
            const atk=effAtk(e);
            const def=effDef(u);
            const dmg=computeDamage(atk,def);
            applyDamage(u,dmg,log,`${escapeHtml(e.name)} makes an <b>engagement strike</b> on ${escapeHtml(u.name)} for <span class="dmg">-${dmg}</span>.`);
            if(u.dead){ render(); return endTurn(); }
          }
          log(`${escapeHtml(u.name)} inches forward across the hexes.`);
          render(); return endTurn();
        }
      }
    }
    u.temp.defend=true; log(`${escapeHtml(u.name)} defends.`); render(); endTurn();
  }, 250);
}


/* ========= Shared session state and UI ========= */
function snapshotBattle(){
  const units=G.units.map(({dataset,...u})=>u);
  return JSON.parse(JSON.stringify({
    clock:session.clock(),phase:G.phase,round:G.round,actingId:G.acting?.id??null,
    grid:{shapeKey:GRID.shapeKey,shapeOptions:GRID.shapeOptions,desiredCell:GRID.desiredCell,obstacles:[...GRID.obstacles],terrain:[...GRID.terrain]},
    units,scenario:activeScenarioKey??null
  }));
}
function restoreBattle(raw){
  const s=JSON.parse(JSON.stringify(raw));
  if(!s||!['setup','battle','ended'].includes(s.phase)||!Number.isSafeInteger(s.round)||s.round<1||!Array.isArray(s.units)||s.units.length>200)throw new Error('Invalid battle state');
  const probe=createSession(s.clock?.seed);probe.restoreClock(s.clock);
  if(!s.grid||!BOARD_SHAPES.some(x=>x.key===s.grid.shapeKey)||!s.grid.shapeOptions||!Array.isArray(s.grid.obstacles)||!Array.isArray(s.grid.terrain))throw new Error('Invalid saved board');
  const shape=findBoardShape(s.grid.shapeKey);
  const options=shape.sanitize?shape.sanitize({...shape.defaults,...s.grid.shapeOptions}):{...shape.defaults,...s.grid.shapeOptions};
  const mask=shape.create(options);
  if(!mask.playable?.size)throw new Error('Saved board is empty');
  const validKey=k=>typeof k==='string'&&mask.playable.has(k);
  if(s.grid.obstacles.some(k=>!validKey(k))||s.grid.terrain.some(t=>!Array.isArray(t)||!validKey(t[0])||!Object.hasOwn(TERRAIN,t[1])))throw new Error('Invalid saved terrain');
  const obstacles=new Set(s.grid.obstacles), terrain=new Map(s.grid.terrain);
  const ids=new Set(), positions=new Set();
  const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  const units=s.units.map(u=>{
    if(!u||!Object.hasOwn(UnitTemplates,u.tplKey)||!['ally','enemy'].includes(u.team)||typeof u.id!=='string'||!u.id||ids.has(u.id)||typeof u.name!=='string'||u.name.length>120)throw new Error('Invalid saved unit');
    ids.add(u.id);
    const T=UnitTemplates[u.tplKey];
    if(!u.stats||!['maxHp','atk','def','spd'].every(k=>finite(u.stats[k],1,10000))||!finite(u.hp,0,u.stats.maxHp)||typeof u.dead!=='boolean'||(u.dead!==(u.hp===0))||!finite(u.ep,0,10000)||!finite(u.epMax,0,10000)||u.ep>u.epMax||!finite(u.mov,0,100)||!finite(u.range,0,100))throw new Error('Invalid saved unit statistics');
    if(!u.temp||Object.entries(u.temp).some(([k,v])=>!['defBonus','defend','atkBuff','spdBuff','shield','quickdraw','disengaged'].includes(k)||!(typeof v==='boolean'||finite(v,-10000,10000))))throw new Error('Invalid saved effects');
    if(!Array.isArray(u.abilities)||u.abilities.some(a=>!a||!Object.hasOwn(AbilityLib,a.key)||!finite(a.cd,0,10000)))throw new Error('Invalid saved ability');
    if(!Array.isArray(u.statuses)||u.statuses.some(a=>!a||!Object.hasOwn(StatusLib,a.key)||!finite(a.turnsLeft,0,10000)))throw new Error('Invalid saved status');
    if(u.pos!=null){
      if(!Number.isInteger(u.pos.x)||!Number.isInteger(u.pos.y)||!validKey(key(u.pos.x,u.pos.y)))throw new Error('Invalid saved position');
      const p=key(u.pos.x,u.pos.y);
      if(!u.dead){if(positions.has(p))throw new Error('Units overlap in the saved battle');positions.add(p);}
    }else if(s.phase==='battle'&&!u.dead)throw new Error('Living combatant has no position');
    return {...u,dataset:T};
  });
  const actor=units.find(u=>u.id===s.actingId)??null;
  if(s.phase==='battle'&&(!actor||actor.dead||!units.some(u=>u.team==='ally'&&!u.dead)||!units.some(u=>u.team==='enemy'&&!u.dead)))throw new Error('Invalid active turn');
  cancelAI();session.restoreClock(s.clock);
  setGridShape(s.grid.shapeKey,options);
  GRID.obstacles=obstacles; GRID.terrain=terrain;
  if(finite(s.grid.desiredCell,24,96))GRID.desiredCell=s.grid.desiredCell;
  Object.assign(G,{phase:s.phase,round:s.round,units,acting:actor,moveMode:false,moveTargets:null,auto:false,obstacleMode:false,terrainMode:false});
  if(QUICK_SCENARIOS.some(x=>x.key===s.scenario))activeScenarioKey=s.scenario;
  clearMovePreview(true);TARGETS.replaceChildren();ABILROW.replaceChildren();LOG.replaceChildren();
  syncGridControls();updatePresetDescription();render();
}
function updateSessionControls(){
  const undo=document.getElementById('ftUndo'),redo=document.getElementById('ftRedo'),seedLabel=document.getElementById('ftSeed');
  if(undo)undo.disabled=!session.canUndo;
  if(redo)redo.disabled=!session.canRedo;
  if(seedLabel)seedLabel.textContent='Seed: '+session.seed;
}
function resumeAIIfNeeded(){if(G.phase==='battle'&&G.acting?.team==='enemy')aiAct();}
function wireSessionControls(){
  const button=(id,fn)=>{const el=document.getElementById(id);if(el)el.addEventListener('click',()=>{try{fn();updateSessionControls();}catch(e){alert(e.message);}});};
  const confirmReplace=()=>G.phase!=='battle'||confirm('Replace the current battle?');
  const load=raw=>{if(!confirmReplace())return;const snapshot=parseSave(raw);restoreBattle(snapshot);session.clearHistory();session.checkpoint(snapshotBattle());log('Battle restored.');resumeAIIfNeeded();};
  button('ftSave',()=>{localStorage.setItem(SAVE_KEY,JSON.stringify(createSave(snapshotBattle())));log('Battle saved locally.');});
  button('ftLoad',()=>{const raw=localStorage.getItem(SAVE_KEY);if(!raw)throw new Error('No saved battle found.');load(raw);});
  button('ftUndo',()=>{const s=session.undo();if(s){restoreBattle(s);log('Previous turn checkpoint restored. Auto-play paused.');}});
  button('ftRedo',()=>{const s=session.redo();if(s){restoreBattle(s);log('Next turn checkpoint restored. Auto-play paused.');}});
  button('ftResume',()=>{if(G.phase==='battle'&&G.acting?.team==='enemy')aiAct();else log('Select an action or enable Auto-Play.');});
  button('ftExport',()=>{const file=new Blob([JSON.stringify(createSave(snapshotBattle()),null,2)],{type:'application/json'});const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download='fable-tactics-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);});
  const input=document.getElementById('ftImport');if(input)input.addEventListener('change',async()=>{try{const f=input.files?.[0];if(f){if(f.size>2000000)throw new Error('Save file too large');load(await f.text());}}catch(e){alert(e.message);}finally{input.value='';}});
  button('ftEncounter',()=>{const raw=localStorage.getItem(ENCOUNTER_KEY);if(!raw)throw new Error('No encounter saved in Game Setup.');importParty(raw);});
  button('ftMap',()=>{if(G.phase==='battle')throw new Error('Reset or finish the battle before importing a map.');const raw=localStorage.getItem(MAP_KEY);if(!raw)throw new Error('No map saved in Battlemap Builder.');applyBuilderMap(raw);});
  updateSessionControls();
}

/* ========= Boot ========= */
(function preloadSprites(){ Object.values(SPRITES).forEach(src=>{ if(!src) return; const i=new Image(); i.src=src; }); })();
(function boot(){
  renderBuildButtons();
  setSetupOpen(false);
  render();
  syncGridControls();
  wireSessionControls();
})();
