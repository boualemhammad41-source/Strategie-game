import { MAP_SIZE } from './catalog';
import { GeneratedWorld, generateWorld } from './mapGen';
import type {
  CustomMapData,
  CustomNeutralSitePlacement,
  CustomResourcePlacement,
  EditorBiome,
  MapTile,
  MapType,
  MatchFormat,
  ResourceNode,
  ResourceNodeKind,
  ResourceType,
  TerrainType,
} from './types';

export const CUSTOM_MAPS_STORAGE_KEY = 'crown_bastion_custom_maps_v1';

export const TERRAIN_TO_CODE: Record<TerrainType, string> = {
  plains: 'p',
  forest: 'f',
  hill: 'h',
  rocky: 'r',
  valley: 'v',
  water: 'w',
  river: 'i',
  ford: 'd',
};

export const CODE_TO_TERRAIN: Record<string, TerrainType> = {
  p: 'plains',
  f: 'forest',
  h: 'hill',
  r: 'rocky',
  v: 'valley',
  w: 'water',
  i: 'river',
  d: 'ford',
};

export const RESOURCE_KIND_DEFAULT: Record<
  ResourceNodeKind,
  { resource: ResourceType; amount: number }
> = {
  berries: { resource: 'food', amount: 280 },
  deer: { resource: 'food', amount: 220 },
  fish: { resource: 'food', amount: 340 },
  tree: { resource: 'wood', amount: 260 },
  stone: { resource: 'stone', amount: 520 },
  gold: { resource: 'gold', amount: 640 },
};

export function biomeToMapType(biome: EditorBiome): MapType {
  switch (biome) {
    case 'forest':
      return 'black_forest';
    case 'desert':
      return 'desert_oasis';
    case 'arena':
      return 'siege_arena';
    case 'temperate':
    default:
      return 'river_crossing';
  }
}

export function mapTypeToBiome(mapType: MapType): EditorBiome {
  switch (mapType) {
    case 'black_forest':
      return 'forest';
    case 'desert_oasis':
      return 'desert';
    case 'siege_arena':
      return 'arena';
    case 'river_crossing':
    case 'twin_rivers':
    default:
      return 'temperate';
  }
}

export function makeTileFromTerrain(
  x: number,
  y: number,
  terrain: TerrainType,
  seedOffset = 0
): MapTile {
  const hash = (((x * 374761393) ^ (y * 668265263) ^ (seedOffset * 1442695041)) >>> 0) % 1000;
  const variant = hash % 4;
  let elevation = 1;
  let walkable = true;
  let buildable = true;
  if (terrain === 'water' || terrain === 'river') {
    elevation = 0;
    walkable = false;
    buildable = false;
  } else if (terrain === 'ford') {
    elevation = 1;
    walkable = true;
    buildable = false;
  } else if (terrain === 'hill') {
    elevation = 2;
    walkable = true;
    buildable = true;
  } else if (terrain === 'rocky') {
    elevation = 3;
    walkable = false;
    buildable = false;
  }
  const tile: MapTile = { x, y, terrain, elevation, walkable, buildable, variant };
  if (terrain === 'rocky' && hash > 740) {
    tile.landmark = { kind: 'boulder', variant: variant % 3 };
  } else if (terrain === 'valley' && hash > 900) {
    tile.landmark = { kind: 'reeds', variant: variant % 2 };
  } else if (terrain === 'plains' && hash > 970) {
    tile.landmark = { kind: 'wildflowers', variant: variant % 3 };
  }
  return tile;
}

export function makeCustomMapId(): string {
  return `cmap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankCustomMap(
  name = 'خريطة مخصصة',
  biome: EditorBiome = 'temperate',
  withStarterResources = true,
  size: number = MAP_SIZE
): CustomMapData {
  const s = Math.max(32, Math.min(160, Math.round(size)));
  const scale = s / 56;
  const sc = (v: number) => Math.max(4, Math.min(s - 5, Math.round(v * scale)));

  const rows: string[] = [];
  for (let y = 0; y < s; y++) {
    let row = '';
    for (let x = 0; x < s; x++) {
      if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
        row += 'r';
      } else {
        row += 'p';
      }
    }
    rows.push(row);
  }

  const playerStart = { x: sc(11), y: sc(43) };
  const enemyStart = { x: sc(43), y: sc(11) };
  const resources: CustomResourcePlacement[] = [];

  if (withStarterResources) {
    const addRing = (cx: number, cy: number, dx: number, dy: number) => {
      for (const [ox, oy] of [
        [dx * 4, dy * 1],
        [dx * 5, dy * 1],
        [dx * 4, dy * 2],
      ]) {
        resources.push({ kind: 'berries', x: cx + ox, y: cy + oy });
      }
      for (const [ox, oy] of [
        [-dx * 5, dy * 3],
        [-dx * 6, dy * 3],
        [-dx * 5, dy * 4],
        [-dx * 6, dy * 4],
        [-dx * 4, dy * 5],
      ]) {
        resources.push({ kind: 'tree', x: cx + ox, y: cy + oy });
      }
      for (const [ox, oy] of [
        [dx * 2, -dy * 5],
        [dx * 3, -dy * 5],
        [dx * 2, -dy * 6],
      ]) {
        resources.push({ kind: 'gold', x: cx + ox, y: cy + oy });
      }
      for (const [ox, oy] of [
        [-dx * 2, -dy * 6],
        [-dx * 3, -dy * 6],
      ]) {
        resources.push({ kind: 'stone', x: cx + ox, y: cy + oy });
      }
    };
    addRing(playerStart.x, playerStart.y, 1, -1);
    addRing(enemyStart.x, enemyStart.y, -1, 1);
    const mid = Math.floor(s / 2);
    resources.push(
      { kind: 'gold', x: mid - 1, y: mid - 1 },
      { kind: 'gold', x: mid, y: mid - 1 },
      { kind: 'gold', x: mid - 1, y: mid },
      { kind: 'stone', x: mid, y: mid },
      { kind: 'stone', x: mid - 2, y: mid + 1 },
      { kind: 'stone', x: mid + 1, y: mid - 2 }
    );
  }

  return {
    id: makeCustomMapId(),
    name,
    biome,
    size: s,
    terrainRows: rows,
    resources: resources.filter((r) => r.x >= 1 && r.y >= 1 && r.x < s - 1 && r.y < s - 1),
    playerStart,
    enemyStart,
    controlPoints: [
      { x: sc(19), y: sc(19) },
      { x: Math.floor(s / 2), y: Math.floor(s / 2) },
      { x: sc(37), y: sc(37) },
    ],
    neutralSites: [
      { kind: 'merc_camp', x: sc(14), y: sc(20) },
      { kind: 'merc_camp', x: sc(42), y: sc(36) },
      { kind: 'ancient_mine', x: sc(20), y: sc(38) },
      { kind: 'ancient_mine', x: sc(36), y: sc(18) },
    ],
    updatedAt: Date.now(),
  };
}

export function worldToCustomMap(
  world: GeneratedWorld,
  name: string,
  biome: EditorBiome,
  existingId?: string
): CustomMapData {
  const s = world.tiles.length || MAP_SIZE;
  const scale = s / 56;
  const sc = (v: number) => Math.max(4, Math.min(s - 5, Math.round(v * scale)));
  const terrainRows: string[] = [];
  for (let y = 0; y < s; y++) {
    let row = '';
    for (let x = 0; x < s; x++) {
      const t = world.tiles[y]?.[x]?.terrain || 'plains';
      row += TERRAIN_TO_CODE[t] || 'p';
    }
    terrainRows.push(row);
  }
  const resources: CustomResourcePlacement[] = world.resources.map((r) => ({
    kind: r.kind,
    x: r.tileX,
    y: r.tileY,
    amount: r.maxAmount,
  }));
  return {
    id: existingId || makeCustomMapId(),
    name,
    biome,
    size: s,
    terrainRows,
    resources,
    playerStart: { ...world.playerStart },
    enemyStart: { ...world.enemyStart },
    controlPoints: [
      { x: sc(19), y: sc(19) },
      { x: Math.floor(s / 2), y: Math.floor(s / 2) },
      { x: sc(37), y: sc(37) },
    ],
    neutralSites: [
      { kind: 'merc_camp', x: sc(14), y: sc(20) },
      { kind: 'merc_camp', x: sc(42), y: sc(36) },
      { kind: 'ancient_mine', x: sc(20), y: sc(38) },
      { kind: 'ancient_mine', x: sc(36), y: sc(18) },
    ],
    updatedAt: Date.now(),
  };
}

export function resizeCustomMap(map: CustomMapData, newSize: number): CustomMapData {
  const oldSize = map.terrainRows.length || map.size || MAP_SIZE;
  const target = Math.max(32, Math.min(160, Math.round(newSize)));
  if (oldSize === target) return map;

  const terrainRows: string[] = [];
  for (let y = 0; y < target; y++) {
    const sy = Math.min(oldSize - 1, Math.floor((y / target) * oldSize));
    const srcRow = map.terrainRows[sy] || '';
    let row = '';
    for (let x = 0; x < target; x++) {
      if (x === 0 || y === 0 || x === target - 1 || y === target - 1) {
        row += 'r';
      } else {
        const sx = Math.min(oldSize - 1, Math.floor((x / target) * oldSize));
        row += srcRow[sx] || 'p';
      }
    }
    terrainRows.push(row);
  }

  const ratio = target / oldSize;
  const clampPt = (x: number, y: number, pad = 4) => ({
    x: Math.max(pad, Math.min(target - pad - 1, Math.round(x * ratio))),
    y: Math.max(pad, Math.min(target - pad - 1, Math.round(y * ratio))),
  });

  const seen = new Set<string>();
  const resources: CustomResourcePlacement[] = [];
  for (const r of map.resources) {
    const pt = clampPt(r.x, r.y, 1);
    const k = `${pt.x},${pt.y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    resources.push({ ...r, x: pt.x, y: pt.y });
  }

  return {
    ...map,
    size: target,
    terrainRows,
    resources,
    playerStart: clampPt(map.playerStart.x, map.playerStart.y, 4),
    enemyStart: clampPt(map.enemyStart.x, map.enemyStart.y, 4),
    controlPoints: map.controlPoints?.map((c) => clampPt(c.x, c.y, 3)),
    neutralSites: map.neutralSites?.map((ns) => ({ ...ns, ...clampPt(ns.x, ns.y, 3) })),
    updatedAt: Date.now(),
  };
}

export function templateMapToCustomMap(
  mapType: MapType,
  name: string,
  seed = 1337,
  size: number = MAP_SIZE
): CustomMapData {
  const world = generateWorld(seed, mapType, '1v1', size);
  return worldToCustomMap(world, name, mapTypeToBiome(mapType));
}

export function customMapToWorld(
  map: CustomMapData,
  matchFormat: MatchFormat = '1v1'
): GeneratedWorld {
  const s = map.terrainRows.length || map.size || MAP_SIZE;
  const scale = s / 56;
  const sc = (v: number) => Math.max(4, Math.min(s - 5, Math.round(v * scale)));
  const tiles: MapTile[][] = [];
  for (let y = 0; y < s; y++) {
    const rowStr = map.terrainRows[y] || '';
    const row: MapTile[] = [];
    for (let x = 0; x < s; x++) {
      const code = rowStr[x] || 'p';
      const terrain = CODE_TO_TERRAIN[code] || 'plains';
      row.push(makeTileFromTerrain(x, y, terrain, y * s + x));
    }
    tiles.push(row);
  }

  const ensureClearStart = (pt: { x: number; y: number }) => {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.hypot(dx, dy) > 3.5) continue;
        const tx = pt.x + dx;
        const ty = pt.y + dy;
        if (tx >= 1 && ty >= 1 && tx < s - 1 && ty < s - 1) {
          const cur = tiles[ty][tx];
          if (!cur.walkable || !cur.buildable) {
            tiles[ty][tx] = makeTileFromTerrain(tx, ty, 'plains', 77);
          }
        }
      }
    }
  };

  ensureClearStart(map.playerStart);
  ensureClearStart(map.enemyStart);

  const allyStart = matchFormat === '2v2' || matchFormat === '2v1' ? { x: sc(11), y: sc(12) } : undefined;
  const enemy2Start = matchFormat === '1v2' || matchFormat === '2v2' ? { x: sc(43), y: sc(43) } : undefined;
  if (allyStart) ensureClearStart(allyStart);
  if (enemy2Start) ensureClearStart(enemy2Start);

  const resources: ResourceNode[] = [];
  const occupied = new Set<string>();
  let nextResourceId = 1;

  for (const r of map.resources) {
    const tx = Math.max(1, Math.min(s - 2, Math.floor(r.x)));
    const ty = Math.max(1, Math.min(s - 2, Math.floor(r.y)));
    const key = `${tx},${ty}`;
    if (occupied.has(key)) continue;
    const nearP = Math.abs(tx - map.playerStart.x) <= 2 && Math.abs(ty - map.playerStart.y) <= 2;
    const nearE = Math.abs(tx - map.enemyStart.x) <= 2 && Math.abs(ty - map.enemyStart.y) <= 2;
    if (nearP || nearE) continue;

    const meta = RESOURCE_KIND_DEFAULT[r.kind] || RESOURCE_KIND_DEFAULT.tree;
    const amt = typeof r.amount === 'number' && r.amount > 0 ? Math.min(5000, Math.round(r.amount)) : meta.amount;
    occupied.add(key);
    resources.push({
      id: nextResourceId++,
      kind: r.kind,
      resource: meta.resource,
      tileX: tx,
      tileY: ty,
      amount: amt,
      maxAmount: amt,
      variant: (tx * 7 + ty * 13) % 3,
    });
  }

  return {
    tiles,
    resources,
    playerStart: { ...map.playerStart },
    enemyStart: { ...map.enemyStart },
    allyStart,
    enemy2Start,
    nextResourceId,
  };
}

export function sanitizeCustomMap(raw: unknown): CustomMapData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.terrainRows)) return null;
  const s = obj.terrainRows.length;
  if (s < 32 || s > 96) return null;

  const terrainRows: string[] = [];
  for (let y = 0; y < s; y++) {
    const row = obj.terrainRows[y];
    if (typeof row !== 'string') return null;
    let cleaned = '';
    for (let x = 0; x < s; x++) {
      const ch = row[x];
      cleaned += ch && CODE_TO_TERRAIN[ch] ? ch : 'p';
    }
    terrainRows.push(cleaned);
  }

  const scale = s / 56;
  const sc = (v: number) => Math.max(4, Math.min(s - 5, Math.round(v * scale)));

  const clampStart = (pt: unknown, fallback: { x: number; y: number }) => {
    if (!pt || typeof pt !== 'object') return fallback;
    const p = pt as Record<string, unknown>;
    const x = typeof p.x === 'number' && Number.isFinite(p.x) ? Math.round(p.x) : fallback.x;
    const y = typeof p.y === 'number' && Number.isFinite(p.y) ? Math.round(p.y) : fallback.y;
    return {
      x: Math.max(4, Math.min(s - 5, x)),
      y: Math.max(4, Math.min(s - 5, y)),
    };
  };

  const playerStart = clampStart(obj.playerStart, { x: sc(11), y: sc(43) });
  const enemyStart = clampStart(obj.enemyStart, { x: sc(43), y: sc(11) });

  const biome: EditorBiome =
    obj.biome === 'forest' || obj.biome === 'desert' || obj.biome === 'arena' ? obj.biome : 'temperate';

  const validKinds: ResourceNodeKind[] = ['berries', 'tree', 'stone', 'gold', 'fish', 'deer'];
  const resources: CustomResourcePlacement[] = [];
  if (Array.isArray(obj.resources)) {
    for (const r of obj.resources) {
      if (resources.length >= 2400) break;
      if (!r || typeof r !== 'object') continue;
      const item = r as Record<string, unknown>;
      if (typeof item.kind !== 'string' || !validKinds.includes(item.kind as ResourceNodeKind)) continue;
      if (typeof item.x !== 'number' || typeof item.y !== 'number') continue;
      const x = Math.max(1, Math.min(s - 2, Math.floor(item.x)));
      const y = Math.max(1, Math.min(s - 2, Math.floor(item.y)));
      const amount =
        typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount > 0
          ? Math.min(5000, Math.round(item.amount))
          : undefined;
      resources.push({ kind: item.kind as ResourceNodeKind, x, y, amount });
    }
  }

  let controlPoints: { x: number; y: number }[] | undefined;
  if (Array.isArray(obj.controlPoints)) {
    controlPoints = obj.controlPoints
      .slice(0, 8)
      .filter((c): c is { x: number; y: number } => {
        if (!c || typeof c !== 'object') return false;
        const rec = c as Record<string, unknown>;
        return (
          typeof rec.x === 'number' &&
          Number.isFinite(rec.x) &&
          typeof rec.y === 'number' &&
          Number.isFinite(rec.y)
        );
      })
      .map((c) => ({
        x: Math.max(3, Math.min(s - 4, Math.round(c.x))),
        y: Math.max(3, Math.min(s - 4, Math.round(c.y))),
      }));
  }

  let neutralSites: CustomNeutralSitePlacement[] | undefined;
  if (Array.isArray(obj.neutralSites)) {
    neutralSites = obj.neutralSites
      .slice(0, 8)
      .filter((sItem): sItem is CustomNeutralSitePlacement => {
        if (!sItem || typeof sItem !== 'object') return false;
        const rec = sItem as Record<string, unknown>;
        return (
          (rec.kind === 'merc_camp' || rec.kind === 'ancient_mine') &&
          typeof rec.x === 'number' &&
          Number.isFinite(rec.x) &&
          typeof rec.y === 'number' &&
          Number.isFinite(rec.y)
        );
      })
      .map((ns) => ({
        kind: ns.kind,
        x: Math.max(3, Math.min(s - 4, Math.round(ns.x))),
        y: Math.max(3, Math.min(s - 4, Math.round(ns.y))),
      }));
  }

  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 40) : 'خريطة مخصصة';
  const id =
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 48) : makeCustomMapId();

  return {
    id,
    name,
    biome,
    size: s,
    terrainRows,
    resources,
    playerStart,
    enemyStart,
    controlPoints,
    neutralSites,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now(),
  };
}

export function loadSavedCustomMaps(): CustomMapData[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_MAPS_STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    const list: CustomMapData[] = [];
    for (const item of raw) {
      const clean = sanitizeCustomMap(item);
      if (clean) list.push(clean);
    }
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function persistCustomMaps(maps: CustomMapData[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(maps));
    return true;
  } catch {
    return false;
  }
}

export function upsertSavedCustomMap(map: CustomMapData): CustomMapData[] {
  const existing = loadSavedCustomMaps();
  const nextItem: CustomMapData = { ...map, updatedAt: Date.now() };
  const idx = existing.findIndex((m) => m.id === map.id);
  const next = idx >= 0 ? existing.map((m, i) => (i === idx ? nextItem : m)) : [nextItem, ...existing];
  persistCustomMaps(next);
  return next;
}

export function deleteSavedCustomMap(id: string): CustomMapData[] {
  const next = loadSavedCustomMaps().filter((m) => m.id !== id);
  persistCustomMaps(next);
  return next;
}
