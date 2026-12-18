export const TERRAIN = {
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

export function normalizeBuilderTerrainId(id, fallback = 'plain'){
  if(!id) return fallback;
  const safe = String(id).trim().toLowerCase();
  if(!safe || safe === 'default' || safe === 'null' || safe === 'undefined' || safe === 'base'){
    return fallback;
  }
  if(Object.hasOwn(BUILDER_TERRAIN_ALIASES,safe)) return BUILDER_TERRAIN_ALIASES[safe];
  if(Object.hasOwn(TERRAIN,safe)) return safe;
  return fallback;
}

export function sanitizeTerrainId(id, fallback = 'plain'){
  const normalized = normalizeBuilderTerrainId(id, fallback);
  return Object.hasOwn(TERRAIN,normalized) ? normalized : fallback;
}
