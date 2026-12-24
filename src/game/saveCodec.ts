import type { MapTile, TerrainType, TileLandmark } from './types';

export interface CompactTilesPayload {
  size: number;
  palette: string[];
  rle: number[]; // [paletteIdx, runLength, paletteIdx, runLength, ...]
}

export interface CompactFogPayload {
  len: number;
  rle: number[]; // [fogVal, runLength, ...]
}

function makeTileKey(t: MapTile): string {
  const lm = t.landmark ? `${t.landmark.kind}:${t.landmark.variant}` : '';
  return `${t.terrain}|${t.elevation}|${t.walkable ? 1 : 0}|${t.buildable ? 1 : 0}|${t.variant}|${lm}`;
}

export function encodeTilesCompact(tiles: MapTile[][]): CompactTilesPayload {
  const size = tiles.length;
  const palette: string[] = [];
  const indexMap = new Map<string, number>();
  const rle: number[] = [];

  let prevIdx = -1;
  let runLen = 0;

  for (let y = 0; y < size; y++) {
    const row = tiles[y];
    for (let x = 0; x < size; x++) {
      const key = makeTileKey(row[x]);
      let idx = indexMap.get(key);
      if (idx === undefined) {
        idx = palette.length;
        palette.push(key);
        indexMap.set(key, idx);
      }
      if (idx === prevIdx) {
        runLen++;
      } else {
        if (runLen > 0) {
          rle.push(prevIdx, runLen);
        }
        prevIdx = idx;
        runLen = 1;
      }
    }
  }
  if (runLen > 0) {
    rle.push(prevIdx, runLen);
  }
  return { size, palette, rle };
}

export function decodeTilesCompact(payload: unknown): MapTile[][] | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Partial<CompactTilesPayload>;
  if (
    typeof p.size !== 'number' ||
    !Number.isInteger(p.size) ||
    p.size < 20 ||
    p.size > 200 ||
    !Array.isArray(p.palette) ||
    !Array.isArray(p.rle) ||
    p.rle.length % 2 !== 0
  ) {
    return null;
  }

  const size = p.size;
  const parsedPalette: Omit<MapTile, 'x' | 'y'>[] = [];
  for (const raw of p.palette) {
    if (typeof raw !== 'string') return null;
    const parts = raw.split('|');
    if (parts.length < 5) return null;
    const terrain = parts[0] as TerrainType;
    const elevation = Number(parts[1]);
    const walkable = parts[2] === '1';
    const buildable = parts[3] === '1';
    const variant = Number(parts[4]);
    if (!Number.isFinite(elevation) || !Number.isFinite(variant)) return null;
    const entry: Omit<MapTile, 'x' | 'y'> = { terrain, elevation, walkable, buildable, variant };
    if (parts[5]) {
      const [kind, vStr] = parts[5].split(':');
      const lv = Number(vStr);
      if (
        (kind === 'ruins' ||
          kind === 'monolith' ||
          kind === 'wildflowers' ||
          kind === 'reeds' ||
          kind === 'boulder' ||
          kind === 'camp') &&
        Number.isFinite(lv)
      ) {
        entry.landmark = { kind: kind as TileLandmark['kind'], variant: lv };
      }
    }
    parsedPalette.push(entry);
  }

  const total = size * size;
  const tiles: MapTile[][] = Array.from({ length: size }, () => new Array<MapTile>(size));
  let pos = 0;

  for (let i = 0; i < p.rle.length; i += 2) {
    const idx = p.rle[i];
    const count = p.rle[i + 1];
    if (
      typeof idx !== 'number' ||
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx >= parsedPalette.length ||
      typeof count !== 'number' ||
      !Number.isInteger(count) ||
      count <= 0 ||
      pos + count > total
    ) {
      return null;
    }
    const base = parsedPalette[idx];
    for (let k = 0; k < count; k++) {
      const y = Math.floor(pos / size);
      const x = pos - y * size;
      tiles[y][x] = base.landmark
        ? { x, y, ...base, landmark: { ...base.landmark } }
        : { x, y, ...base };
      pos++;
    }
  }

  if (pos !== total) return null;
  return tiles;
}

export function encodeFogCompact(fog: Uint8Array): CompactFogPayload {
  const rle: number[] = [];
  if (fog.length === 0) return { len: 0, rle };
  let prev = fog[0];
  let count = 1;
  for (let i = 1; i < fog.length; i++) {
    const v = fog[i];
    if (v === prev) {
      count++;
    } else {
      rle.push(prev, count);
      prev = v;
      count = 1;
    }
  }
  rle.push(prev, count);
  return { len: fog.length, rle };
}

export function decodeFogCompact(payload: unknown, expectedLen: number): Uint8Array | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Partial<CompactFogPayload>;
  if (p.len !== expectedLen || !Array.isArray(p.rle) || p.rle.length % 2 !== 0) return null;
  const out = new Uint8Array(expectedLen);
  let pos = 0;
  for (let i = 0; i < p.rle.length; i += 2) {
    const val = p.rle[i];
    const count = p.rle[i + 1];
    if (
      typeof val !== 'number' ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > 2 ||
      typeof count !== 'number' ||
      !Number.isInteger(count) ||
      count <= 0 ||
      pos + count > expectedLen
    ) {
      return null;
    }
    out.fill(val, pos, pos + count);
    pos += count;
  }
  return pos === expectedLen ? out : null;
}

export function validateRawTilesMatrix(raw: unknown): MapTile[][] | null {
  if (!Array.isArray(raw)) return null;
  const len = raw.length;
  if (len < 20 || len > 200) return null;
  if (!raw.every((row) => Array.isArray(row) && row.length === len)) return null;
  return raw as MapTile[][];
}
