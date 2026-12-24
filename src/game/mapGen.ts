import { MAP_SIZE } from './catalog';
import { MapTile, MapType, MatchFormat, ResourceNode, TerrainType } from './types';

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const aa = hash2D(xi, yi, seed);
  const ba = hash2D(xi + 1, yi, seed);
  const ab = hash2D(xi, yi + 1, seed);
  const bb = hash2D(xi + 1, yi + 1, seed);
  return (aa * (1 - u) + ba * u) * (1 - v) + (ab * (1 - u) + bb * u) * v;
}

function fbm(x: number, y: number, seed: number): number {
  let val = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    val += smoothNoise(x * freq, y * freq, seed + i * 97) * amp;
    freq *= 2.05;
    amp *= 0.45;
  }
  return val;
}

export interface GeneratedWorld {
  tiles: MapTile[][];
  resources: ResourceNode[];
  playerStart: { x: number; y: number };
  enemyStart: { x: number; y: number };
  allyStart?: { x: number; y: number };
  enemy2Start?: { x: number; y: number };
  nextResourceId: number;
}

export function generateWorld(
  seed = 1337,
  mapType: MapType = 'river_crossing',
  matchFormat: MatchFormat = '1v1',
  mapSizeTiles: number = MAP_SIZE
): GeneratedWorld {
  const size = Math.max(36, Math.min(160, Math.round(mapSizeTiles)));
  const s = size / 56;
  const tiles: MapTile[][] = [];
  const resources: ResourceNode[] = [];
  let nextResourceId = 1;

  const pad = Math.max(9, Math.round(11 * s));
  const playerStart = { x: pad, y: size - pad - 2 };
  const enemyStart = { x: size - pad - 2, y: pad };
  const allyStart = matchFormat === '2v2' || matchFormat === '2v1' ? { x: pad, y: pad + 1 } : undefined;
  const enemy2Start = matchFormat === '1v2' || matchFormat === '2v2' ? { x: size - pad - 2, y: size - pad - 2 } : undefined;

  const distTo = (x: number, y: number, p: { x: number; y: number }) =>
    Math.hypot(x - p.x, y - p.y);

  // Diagonal rivers: river_crossing has 1 diagonal river; twin_rivers has 2 parallel rivers
  const riverCenterX = (y: number, offset = 0) =>
    y + offset + Math.sin(y * 0.13 + seed * 0.1) * (3.1 * s) + Math.cos(y * 0.06) * (1.8 * s);

  const fordYs = [Math.round(size * 0.25), Math.round(size * 0.5), Math.round(size * 0.75)];
  const center = { x: (size - 1) * 0.5, y: (size - 1) * 0.5 };

  // Forest clearing paths for Black Forest
  const onClearingLane = (x: number, y: number) => {
    const diag1 = Math.abs(x + y - (size - 1)) < 3.6;
    const diag2 = Math.abs(x - y) < 3.2;
    const ring = Math.abs(Math.hypot(x - center.x, y - center.y) - 9 * s) < 2.2;
    return diag1 || diag2 || ring;
  };

  for (let y = 0; y < size; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.08, y * 0.08, seed);
      const moisture = fbm(x * 0.11 + 19, y * 0.11 + 7, seed + 55);
      const variant = Math.floor(hash2D(x, y, seed + 999) * 4);

      const dP = distTo(x, y, playerStart);
      const dE = distTo(x, y, enemyStart);
      const dA = allyStart ? distTo(x, y, allyStart) : 999;
      const dE2 = enemy2Start ? distTo(x, y, enemy2Start) : 999;
      const inStartFlat = dP < 8.8 || dE < 8.8 || dA < 8.2 || dE2 < 8.2;

      const rDist1 = Math.abs(x - riverCenterX(y, 0));
      const twinOff = Math.max(5.5, 7 * s);
      const rDistTwinA = Math.abs(x - riverCenterX(y, -twinOff));
      const rDistTwinB = Math.abs(x - riverCenterX(y, twinOff));
      const inFord = fordYs.some((fy) => Math.abs(y - fy) <= 2.3);
      const dCenter = distTo(x, y, center);

      const cornerWater =
        matchFormat === '1v1' &&
        mapType !== 'desert_oasis' &&
        mapType !== 'siege_arena' &&
        ((x < 4 && y < 4) ||
          (x > size - 5 && y > size - 5) ||
          x + y < 7 ||
          x + y > size * 2 - 9);

      let terrain: TerrainType = 'plains';
      let elevation = 1;
      let walkable = true;
      let buildable = true;

      if (cornerWater && n < 0.72) {
        terrain = 'water';
        elevation = 0;
        walkable = false;
        buildable = false;
      } else if (mapType === 'river_crossing' && rDist1 < 1.9 && !inStartFlat) {
        if (inFord) {
          terrain = 'ford';
          elevation = 1;
          walkable = true;
          buildable = false;
        } else {
          terrain = 'river';
          elevation = 0;
          walkable = false;
          buildable = false;
        }
      } else if (mapType === 'twin_rivers' && (rDistTwinA < 1.65 || rDistTwinB < 1.65) && !inStartFlat) {
        if (inFord || (dCenter < 4.5 && rDistTwinA >= 1.2 && rDistTwinB >= 1.2)) {
          terrain = 'ford';
          elevation = 1;
          walkable = true;
          buildable = false;
        } else {
          terrain = 'river';
          elevation = 0;
          walkable = false;
          buildable = false;
        }
      } else if (mapType === 'desert_oasis' && dCenter < 3.4 && dCenter > 1.2 && Math.abs(x - center.x) > 1.1) {
        // Oasis shallow spring ring around central island
        terrain = 'water';
        elevation = 0;
        walkable = false;
        buildable = false;
      } else if (inStartFlat) {
        terrain = 'plains';
        elevation = 1;
      } else if (mapType === 'black_forest') {
        if (onClearingLane(x, y) || dCenter < 5) {
          terrain = n > 0.62 ? 'hill' : 'plains';
          elevation = n > 0.62 ? 2 : 1;
        } else if (n > 0.76) {
          terrain = 'rocky';
          elevation = 3;
          buildable = false;
          walkable = n < 0.82;
        } else {
          terrain = 'forest';
          elevation = 1;
        }
      } else if (mapType === 'siege_arena') {
        // Symmetric plateau hills in center + flat tactical grounds
        if (dCenter < 11 && dCenter > 6 && (Math.abs(x - center.x) < 4 || Math.abs(y - center.y) < 4)) {
          terrain = 'hill';
          elevation = 2;
        } else if (n > 0.77) {
          terrain = 'rocky';
          elevation = 3;
          buildable = false;
          walkable = n < 0.82;
        } else if (moisture > 0.66 && dCenter > 14) {
          terrain = 'forest';
          elevation = 1;
        }
      } else if (mapType === 'desert_oasis') {
        if (dCenter < 7.2) {
          terrain = 'valley';
          elevation = 1;
        } else if (n > 0.67) {
          terrain = 'rocky';
          elevation = 3;
          buildable = false;
          walkable = n < 0.78;
        } else if (n > 0.54) {
          terrain = 'hill';
          elevation = 2;
        } else {
          terrain = 'plains';
          elevation = 1;
        }
      } else {
        // Standard river_crossing & twin_rivers terrain mix
        if (n > 0.69) {
          terrain = 'rocky';
          elevation = 3;
          buildable = false;
          walkable = n < 0.78;
        } else if (n > 0.56) {
          terrain = 'hill';
          elevation = 2;
          buildable = true;
        } else if (n < 0.34 && rDist1 < 8) {
          terrain = 'valley';
          elevation = 1;
        } else if (moisture > 0.58 && n > 0.33 && n < 0.57) {
          terrain = 'forest';
          elevation = 1;
        }
      }

      // Scenic border edge
      if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
        if (terrain !== 'river' && terrain !== 'water') {
          terrain = 'rocky';
          elevation = 3;
          walkable = false;
          buildable = false;
        }
      }

      const tile: MapTile = { x, y, terrain, elevation, walkable, buildable, variant };

      // Natural landmarks & ground dressing
      const lr = hash2D(x, y, seed + 444);
      if (terrain === 'plains' && lr > 0.965 && !inStartFlat && mapType !== 'desert_oasis') {
        tile.landmark = { kind: 'wildflowers', variant: variant % 3 };
      } else if (terrain === 'valley' && lr > 0.91) {
        tile.landmark = { kind: 'reeds', variant: variant % 2 };
      } else if ((terrain === 'hill' || terrain === 'valley') && lr > 0.985) {
        tile.landmark = { kind: lr > 0.992 ? 'monolith' : 'ruins', variant: variant % 2 };
      } else if (terrain === 'rocky' && lr > 0.72) {
        tile.landmark = { kind: 'boulder', variant: variant % 3 };
      }

      row.push(tile);
    }
    tiles.push(row);
  }

  // Helper to safely add a resource node
  const occupied = new Set<string>();
  const addNode = (
    kind: ResourceNode['kind'],
    resource: ResourceNode['resource'],
    x: number,
    y: number,
    amount: number,
    force = false
  ) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || iy < 1 || ix >= size - 1 || iy >= size - 1) return;
    const key = `${ix},${iy}`;
    if (occupied.has(key)) return;
    const t = tiles[iy][ix];
    if (!force && (!t.walkable || t.terrain === 'ford' || t.terrain === 'river' || t.terrain === 'water')) return;
    if (force) {
      t.terrain = t.terrain === 'river' || t.terrain === 'water' ? 'plains' : t.terrain;
      t.walkable = true;
      t.buildable = true;
      if (t.elevation === 0) t.elevation = 1;
    }
    occupied.add(key);
    resources.push({
      id: nextResourceId++,
      kind,
      resource,
      tileX: ix,
      tileY: iy,
      amount,
      maxAmount: amount,
      variant: Math.floor(hash2D(ix, iy, seed + 777) * 3),
    });
  };

  // Guaranteed balanced starter deposits for any corner faction
  const addBaseResources = (base: { x: number; y: number }, dirX: number, dirY: number) => {
    for (let i = 0; i < 4; i++) {
      addNode('berries', 'food', base.x + dirX * (3 + (i % 2)), base.y + dirY * (1 + Math.floor(i / 2)), 260, true);
    }
    addNode('deer', 'food', base.x + dirX * 1, base.y + dirY * 6, 300, true);
    addNode('deer', 'food', base.x + dirX * 2, base.y + dirY * 6, 300, true);
    for (let dx = -1; dx <= 2; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        addNode('tree', 'wood', base.x - dirX * 6 + dx, base.y + dirY * 2 + dy, 240, true);
      }
    }
    for (let i = 0; i < 4; i++) {
      addNode('stone', 'stone', base.x + dirX * (5 + (i % 2)), base.y - dirY * (4 + Math.floor(i / 2)), 500, true);
    }
    for (let i = 0; i < 4; i++) {
      addNode('gold', 'gold', base.x - dirX * (4 + (i % 2)), base.y - dirY * (5 + Math.floor(i / 2)), 520, true);
    }
  };

  addBaseResources(playerStart, 1, -1);
  addBaseResources(enemyStart, -1, 1);
  if (allyStart) addBaseResources(allyStart, 1, 1);
  if (enemy2Start) addBaseResources(enemy2Start, -1, -1);

  // Scatter forest trees & biome resources
  for (let y = 2; y < size - 2; y++) {
    for (let x = 2; x < size - 2; x++) {
      const t = tiles[y][x];
      if (!t.walkable || t.terrain === 'ford') continue;
      if (
        distTo(x, y, playerStart) < 7.5 ||
        distTo(x, y, enemyStart) < 7.5 ||
        (allyStart && distTo(x, y, allyStart) < 7.5) ||
        (enemy2Start && distTo(x, y, enemy2Start) < 7.5)
      ) {
        continue;
      }
      const r = hash2D(x, y, seed + 2026);
      if (mapType === 'black_forest') {
        if (t.terrain === 'forest' && r < 0.78) addNode('tree', 'wood', x, y, 220);
        else if (t.terrain === 'hill' && r < 0.08) addNode('gold', 'gold', x, y, 560);
        else if (t.terrain === 'rocky' && r < 0.2) addNode('stone', 'stone', x, y, 540);
      } else if (mapType === 'desert_oasis') {
        if (t.terrain === 'valley' && r < 0.28) addNode('tree', 'wood', x, y, 260);
        else if (t.terrain === 'valley' && r < 0.36) addNode('berries', 'food', x, y, 300);
        else if (t.terrain === 'rocky' && r < 0.18) addNode('stone', 'stone', x, y, 560);
        else if (t.terrain === 'hill' && r < 0.09) addNode('gold', 'gold', x, y, 580);
      } else {
        if (t.terrain === 'forest' && r < 0.62) {
          addNode('tree', 'wood', x, y, 220);
        } else if (t.terrain === 'plains' && r < 0.045) {
          addNode('tree', 'wood', x, y, 200);
        } else if (t.terrain === 'valley' && r < 0.05) {
          addNode('berries', 'food', x, y, 260);
        } else if (t.terrain === 'rocky' && t.walkable && r < 0.16) {
          addNode('stone', 'stone', x, y, 520);
        } else if (t.terrain === 'hill' && r < 0.055) {
          addNode('gold', 'gold', x, y, 540);
        }
      }
    }
  }

  // Rich contested central deposits scaled to map size
  const sc = (v: number) => Math.round(v * s);
  const contested: [ResourceNode['kind'], ResourceNode['resource'], number, number, number][] =
    mapType === 'desert_oasis'
      ? [
          ['gold', 'gold', Math.floor(center.x), Math.floor(center.y), 900],
          ['gold', 'gold', Math.ceil(center.x), Math.floor(center.y), 900],
          ['gold', 'gold', Math.floor(center.x), Math.ceil(center.y), 900],
          ['gold', 'gold', Math.ceil(center.x), Math.ceil(center.y), 900],
          ['stone', 'stone', Math.round(center.x - 5.5 * s), Math.floor(center.y), 720],
          ['stone', 'stone', Math.round(center.x + 5.5 * s), Math.ceil(center.y), 720],
        ]
      : [
          ['gold', 'gold', sc(24), sc(31), 700],
          ['gold', 'gold', sc(24) + 1, sc(31), 700],
          ['gold', 'gold', sc(31), sc(24), 700],
          ['gold', 'gold', sc(31) + 1, sc(24), 700],
          ['stone', 'stone', sc(18), sc(22), 650],
          ['stone', 'stone', sc(18) + 1, sc(22), 650],
          ['stone', 'stone', sc(36), sc(33), 650],
          ['stone', 'stone', sc(36) + 1, sc(33), 650],
        ];
  for (const [k, res, cx, cy, amt] of contested) {
    addNode(k, res, cx, cy, amt, true);
  }

  // Clear stray resources right on starting Town Centers
  const cleanArea = (cx: number, cy: number, radius: number) => {
    for (let i = resources.length - 1; i >= 0; i--) {
      if (Math.hypot(resources[i].tileX - cx, resources[i].tileY - cy) < radius) {
        resources.splice(i, 1);
      }
    }
  };
  cleanArea(playerStart.x, playerStart.y, 2.8);
  cleanArea(enemyStart.x, enemyStart.y, 2.8);
  if (allyStart) cleanArea(allyStart.x, allyStart.y, 2.8);
  if (enemy2Start) cleanArea(enemy2Start.x, enemy2Start.y, 2.8);

  return { tiles, resources, playerStart, enemyStart, allyStart, enemy2Start, nextResourceId };
}
