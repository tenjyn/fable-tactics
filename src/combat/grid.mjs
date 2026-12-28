export function createGrid(MODE='advanced'){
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
 {key:'square',label:'Square grid',controls:['width','height'],defaults:{width:8,height:8},sanitize(o){return {width:Math.max(3,Math.min(30,Math.floor(Number.isFinite(o.width)?o.width:8))),height:Math.max(3,Math.min(30,Math.floor(Number.isFinite(o.height)?o.height:8)))};},create(o){return maskFromOffsets(Array.from({length:o.width*o.height},(_,i)=>({x:i%o.width,y:Math.floor(i/o.width)})));}},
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
      const width=Math.max(3, Math.min(30, Number.isFinite(options.width)?Math.floor(options.width):9));
      const height=Math.max(3, Math.min(30, Number.isFinite(options.height)?Math.floor(options.height):9));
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
function hexDistance(a,b){
 if(GRID.shapeKey==='square')return Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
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
 if(GRID.shapeKey==='square')return [{x:x+1,y},{x,y:y-1},{x:x-1,y},{x,y:y+1}];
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
 if(GRID.shapeKey==='square')return {positions:Array.from({length:GRID.h},(_,y)=>Array.from({length:GRID.w},(_,x)=>({left:x*cellSize,top:y*cellSize}))),width:GRID.w*cellSize,height:GRID.h*cellSize,offsetX:0,offsetY:0,cellHeight:cellSize};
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

function hexPolygonPoints(cx, cy, radius){
 if(GRID.shapeKey==='square')return [[cx-radius,cy-radius],[cx+radius,cy-radius],[cx+radius,cy+radius],[cx-radius,cy+radius]].map(p=>p.join(',')).join(' ');
  const pts=[];
  for(let i=0;i<6;i++){
    const angle=Math.PI/180*(60*i - 30);
    const x=cx + radius*Math.cos(angle);
    const y=cy + radius*Math.sin(angle);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}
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
 if(GRID.shapeKey==='square'){const cells=[];let x=a.x,y=a.y;const dx=Math.abs(b.x-x),dy=Math.abs(b.y-y),sx=Math.sign(b.x-x),sy=Math.sign(b.y-y);let ix=0,iy=0;while(ix<dx||iy<dy){const d=(1+2*ix)*dy-(1+2*iy)*dx;if(d===0){if(ix<dx&&iy<dy){cells.push({x:x+sx,y},{x,y:y+sy});}x+=sx;y+=sy;ix++;iy++;}else if(d<0){x+=sx;ix++;}else{y+=sy;iy++;}if(x!==b.x||y!==b.y)cells.push({x,y});}return cells;}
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
  for(const c of lineCells(a,b)){ if(!isPlayableHex(c.x,c.y)||hasObs(c.x,c.y)) return false; }
  return true;
}

return {GRID, key, SQRT3, BOARD_SHAPES, findBoardShape, setGridShape, setGridRadius, isPlayableHex, hasObs, offsetToAxial, axialToOffset, offsetToCube, cubeToOffset, centerHex, inBounds, hexDistance, dist, inRange, isAdjacent, hexNeighbors, nearestPlayable, computeHexGeometry, hexPolygonPoints, lineCells, clearLine};
}
