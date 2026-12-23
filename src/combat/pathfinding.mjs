export function createPathfinding({hexNeighbors,inBounds,hasObs,tAt,isOccupied,getUnitAt,key,dist}){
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

return {neighbors,computeReachableHexes,aStar};
}
