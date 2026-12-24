import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAP_SIZE, MAP_SIZES, MAP_TYPES } from '../game/catalog';
import {
  biomeToMapType,
  CODE_TO_TERRAIN,
  createBlankCustomMap,
  customMapToWorld,
  deleteSavedCustomMap,
  makeCustomMapId,
  resizeCustomMap,
  RESOURCE_KIND_DEFAULT,
  sanitizeCustomMap,
  templateMapToCustomMap,
  TERRAIN_TO_CODE,
  upsertSavedCustomMap,
} from '../game/customMaps';
import { RTSEngine } from '../game/engine';
import { Camera, renderGame, screenToTile, TILE_H, TILE_W, tileToWorld } from '../game/renderer';
import {
  CustomMapData,
  EditorBiome,
  Lang,
  MapTile,
  MapType,
  ResourceNodeKind,
  TerrainType,
} from '../game/types';
import {
  ArrowLeft,
  Compass,
  CopyPlus,
  Download,
  Eraser,
  Flag,
  FolderOpen,
  Hand,
  Layers,
  MapPin,
  Minus,
  Mountain,
  Paintbrush,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Trees,
  Undo2,
  Upload,
} from 'lucide-react';

interface MapEditorProps {
  lang: Lang;
  savedMaps: CustomMapData[];
  initialMap: CustomMapData | null;
  onSavedMapsChange: (maps: CustomMapData[]) => void;
  onPlayMap: (map: CustomMapData) => void;
  onClose: () => void;
}

type ToolTab = 'terrain' | 'resources' | 'markers';
type SymmetryMode = 'none' | 'rotational' | 'mirror';
type ActiveTool =
  | { kind: 'pan' }
  | { kind: 'terrain'; terrain: TerrainType }
  | { kind: 'resource'; resKind: ResourceNodeKind }
  | { kind: 'erase_res' }
  | { kind: 'marker'; marker: 'player_start' | 'enemy_start' | 'control_point' | 'merc_camp' | 'ancient_mine' | 'erase_marker' };

const TERRAIN_TOOLS: { id: TerrainType; ar: string; en: string; color: string; hintAr: string; hintEn: string }[] = [
  { id: 'plains', ar: 'سهل أخضر', en: 'Plains', color: '#688a48', hintAr: 'قابل للبناء والحركة', hintEn: 'Walkable & buildable' },
  { id: 'forest', ar: 'أرض غابة', en: 'Forest Floor', color: '#3d5a2e', hintAr: 'عشب داكن مناسب للغابات', hintEn: 'Rich dark woodland turf' },
  { id: 'hill', ar: 'هضبة (+ارتفاع)', en: 'Hill (+Elev)', color: '#8c9258', hintAr: 'موقع مرتفع تكتيكي', hintEn: 'Elevated high ground' },
  { id: 'valley', ar: 'وادي خصيب', en: 'Valley', color: '#75954c', hintAr: 'أرض رطبة قرب الأنهار', hintEn: 'Lush lowland valley' },
  { id: 'ford', ar: 'معبر نهري', en: 'River Ford', color: '#b5a27e', hintAr: 'ضحل تعبره الجيوش', hintEn: 'Shallow walkable crossing' },
  { id: 'river', ar: 'نهر جاري', en: 'River', color: '#287088', hintAr: 'حاجز مائي غير قابل للعبور', hintEn: 'Impassable flowing river' },
  { id: 'water', ar: 'بحيرة عميقة', en: 'Deep Water', color: '#1b556b', hintAr: 'مياه عميقة للأسماك', hintEn: 'Deep water for fish' },
  { id: 'rocky', ar: 'جبل صخري', en: 'Mountain Cliff', color: '#6b6c67', hintAr: 'قمة صخرية تمنع المرور', hintEn: 'Impassable high cliff' },
];

const RESOURCE_TOOLS: { id: ResourceNodeKind; ar: string; en: string; color: string }[] = [
  { id: 'tree', ar: 'أشجار (خشب)', en: 'Trees (Wood)', color: '#2d6a3e' },
  { id: 'berries', ar: 'ثمار (غذاء)', en: 'Berries (Food)', color: '#c0395b' },
  { id: 'deer', ar: 'غزلان (غذاء)', en: 'Deer (Food)', color: '#b97745' },
  { id: 'fish', ar: 'أسماك (في الماء)', en: 'Fish (Water)', color: '#38bdf8' },
  { id: 'gold', ar: 'منجم ذهب', en: 'Gold Vein', color: '#eab308' },
  { id: 'stone', ar: 'محجر حجارة', en: 'Stone Quarry', color: '#a8a29e' },
];

const BIOMES: { id: EditorBiome; ar: string; en: string }[] = [
  { id: 'temperate', ar: 'معتدل', en: 'Temperate' },
  { id: 'forest', ar: 'غابات كثيفة', en: 'Black Forest' },
  { id: 'desert', ar: 'صحراء وواحة', en: 'Desert Oasis' },
  { id: 'arena', ar: 'ساحة حصار', en: 'Siege Arena' },
];

function getSymmetricCoords(x: number, y: number, mode: SymmetryMode, mapSize: number): { x: number; y: number }[] {
  const pts = [{ x, y }];
  if (mode === 'rotational') {
    const sx = mapSize - 1 - x;
    const sy = mapSize - 1 - y;
    if (sx !== x || sy !== y) pts.push({ x: sx, y: sy });
  } else if (mode === 'mirror') {
    if (x !== y) pts.push({ x: y, y: x });
  }
  return pts;
}

function getBrushOffsets(size: 1 | 3 | 5): { dx: number; dy: number }[] {
  if (size === 1) return [{ dx: 0, dy: 0 }];
  const radius = size === 3 ? 1 : 2;
  const maxD = size === 3 ? 1.45 : 2.35;
  const out: { dx: number; dy: number }[] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.hypot(dx, dy) <= maxD) out.push({ dx, dy });
    }
  }
  return out;
}

function pickEditorTile(
  sx: number,
  sy: number,
  viewW: number,
  viewH: number,
  cam: Camera,
  tiles: MapTile[][]
): { x: number; y: number } | null {
  const wx = (sx - viewW * 0.5) / cam.zoom + cam.x;
  const wy = (sy - viewH * 0.5) / cam.zoom + cam.y;
  const rough = screenToTile(sx, sy, viewW, viewH, cam);
  const cx = Math.floor(rough.x);
  const cy = Math.floor(rough.y);

  let best: { x: number; y: number } | null = null;
  let bestDist = Infinity;

  const ms = tiles.length || MAP_SIZE;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (tx < 0 || ty < 0 || tx >= ms || ty >= ms) continue;
      const tile = tiles[ty]?.[tx];
      if (!tile) continue;
      const top = tileToWorld(tx, ty, tile.elevation);
      const centerX = top.x;
      const centerY = top.y + TILE_H * 0.5;
      const nx = Math.abs(wx - centerX) / (TILE_W * 0.5);
      const ny = Math.abs(wy - centerY) / (TILE_H * 0.5);
      const diamondDist = nx + ny;
      if (diamondDist <= 1.05 && diamondDist < bestDist) {
        bestDist = diamondDist;
        best = { x: tx, y: ty };
      }
    }
  }

  if (best) return best;
  if (cx >= 0 && cy >= 0 && cx < ms && cy < ms) {
    return { x: cx, y: cy };
  }
  return null;
}

export const MapEditor: React.FC<MapEditorProps> = ({
  lang,
  savedMaps,
  initialMap,
  onSavedMapsChange,
  onPlayMap,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [mapData, setMapData] = useState<CustomMapData>(() =>
    initialMap
      ? JSON.parse(JSON.stringify(initialMap))
      : createBlankCustomMap(isAr ? 'خريطتي المخصصة' : 'My Custom Map', 'temperate')
  );
  const [undoStack, setUndoStack] = useState<CustomMapData[]>([]);
  const [toolTab, setToolTab] = useState<ToolTab>('terrain');
  const [activeTool, setActiveTool] = useState<ActiveTool>({ kind: 'terrain', terrain: 'hill' });
  const [brushSize, setBrushSize] = useState<1 | 3 | 5>(3);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('rotational');
  const [showLoadDrawer, setShowLoadDrawer] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewEngineRef = useRef<RTSEngine>(new RTSEngine());
  const camRef = useRef<Camera>({ x: 0, y: MAP_SIZE * TILE_H * 0.5, zoom: 0.72 });
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const activeToolRef = useRef<ActiveTool>(activeTool);
  const brushSizeRef = useRef<1 | 3 | 5>(brushSize);
  const symmetryRef = useRef<SymmetryMode>(symmetry);
  const mapDataRef = useRef<CustomMapData>(mapData);
  const keysRef = useRef<Set<string>>(new Set());

  const dragStateRef = useRef<{
    mode: 'paint' | 'pan';
    pointerId: number;
    lastX: number;
    lastY: number;
    strokePushed: boolean;
  } | null>(null);
  const touchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const pinchMidRef = useRef<{ x: number; y: number } | null>(null);

  activeToolRef.current = activeTool;
  brushSizeRef.current = brushSize;
  symmetryRef.current = symmetry;
  mapDataRef.current = mapData;

  const notify = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync preview RTSEngine whenever mapData updates
  useEffect(() => {
    const eng = previewEngineRef.current;
    const world = customMapToWorld(mapData, '1v1');
    const ms = world.tiles.length || mapData.size || MAP_SIZE;
    eng.phase = 'title';
    eng.mapType = biomeToMapType(mapData.biome);
    eng.mapSize = ms;
    eng.tiles = world.tiles;
    eng.resources = world.resources;
    eng.playerStart = world.playerStart;
    eng.enemyStart = world.enemyStart;
    eng.buildings = [];
    eng.units = [];
    eng.traps = [];
    eng.projectiles = [];
    eng.particles = [];
    eng.relics = [];
    eng.sheep = [];
    eng.tradingPosts = [];
    eng.controlPoints = [];
    eng.neutralSites = [];
    eng.fog = new Uint8Array(ms * ms);
    eng.fog.fill(2);
  }, [mapData]);

  // Focus center on mount
  useEffect(() => {
    const ms = mapData.size || MAP_SIZE;
    const p = tileToWorld(ms * 0.5, ms * 0.5, 1);
    camRef.current = { x: p.x, y: p.y, zoom: window.innerWidth < 768 ? 0.56 : 0.72 };
  }, []);

  const pushUndo = useCallback((snapshot: CustomMapData) => {
    setUndoStack((prev) => [...prev.slice(-34), snapshot]);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setMapData(last);
      setIsDirty(true);
      return prev.slice(0, -1);
    });
  }, []);

  const applyBrushAtTile = useCallback(
    (tx: number, ty: number, pushHistory: boolean) => {
      const tool = activeToolRef.current;
      if (tool.kind === 'pan') return;

      setMapData((prev) => {
        if (pushHistory) {
          setUndoStack((st) => [...st.slice(-34), prev]);
        }
        const symMode = symmetryRef.current;
        const size = brushSizeRef.current;
        const ms = prev.terrainRows.length || prev.size || MAP_SIZE;

        if (tool.kind === 'terrain') {
          const code = TERRAIN_TO_CODE[tool.terrain] || 'p';
          const nextRows = [...prev.terrainRows];
          const charGrid = nextRows.map((r) => r.split(''));
          const offsets = getBrushOffsets(size);
          let changed = false;

          for (const { dx, dy } of offsets) {
            const bx = tx + dx;
            const by = ty + dy;
            if (bx < 1 || by < 1 || bx >= ms - 1 || by >= ms - 1) continue;
            for (const pt of getSymmetricCoords(bx, by, symMode, ms)) {
              if (pt.x < 1 || pt.y < 1 || pt.x >= ms - 1 || pt.y >= ms - 1) continue;
              if (charGrid[pt.y][pt.x] !== code) {
                charGrid[pt.y][pt.x] = code;
                changed = true;
              }
            }
          }
          if (!changed) return prev;
          setIsDirty(true);
          return {
            ...prev,
            terrainRows: charGrid.map((r) => r.join('')),
            updatedAt: Date.now(),
          };
        }

        if (tool.kind === 'resource') {
          const offsets = getBrushOffsets(size);
          const nextRes = [...prev.resources];
          const existingMap = new Map<string, number>();
          nextRes.forEach((r, idx) => existingMap.set(`${r.x},${r.y}`, idx));
          const defAmt = RESOURCE_KIND_DEFAULT[tool.resKind].amount;
          let changed = false;

          for (const { dx, dy } of offsets) {
            const bx = tx + dx;
            const by = ty + dy;
            if (bx < 1 || by < 1 || bx >= ms - 1 || by >= ms - 1) continue;
            for (const pt of getSymmetricCoords(bx, by, symMode, ms)) {
              if (pt.x < 1 || pt.y < 1 || pt.x >= ms - 1 || pt.y >= ms - 1) continue;
              if (
                (Math.abs(pt.x - prev.playerStart.x) <= 2 && Math.abs(pt.y - prev.playerStart.y) <= 2) ||
                (Math.abs(pt.x - prev.enemyStart.x) <= 2 && Math.abs(pt.y - prev.enemyStart.y) <= 2)
              ) {
                continue;
              }
              const rowCode = prev.terrainRows[pt.y]?.[pt.x] || 'p';
              const terrain = CODE_TO_TERRAIN[rowCode] || 'plains';
              if (tool.resKind === 'fish') {
                if (terrain !== 'water' && terrain !== 'river') continue;
              } else {
                if (terrain === 'water' || terrain === 'river' || terrain === 'rocky') continue;
              }
              const key = `${pt.x},${pt.y}`;
              const idx = existingMap.get(key);
              if (idx !== undefined) {
                if (nextRes[idx].kind !== tool.resKind) {
                  nextRes[idx] = { kind: tool.resKind, x: pt.x, y: pt.y, amount: defAmt };
                  changed = true;
                }
              } else if (nextRes.length < 2300) {
                existingMap.set(key, nextRes.length);
                nextRes.push({ kind: tool.resKind, x: pt.x, y: pt.y, amount: defAmt });
                changed = true;
              }
            }
          }
          if (!changed) return prev;
          setIsDirty(true);
          return { ...prev, resources: nextRes, updatedAt: Date.now() };
        }

        if (tool.kind === 'erase_res') {
          const offsets = getBrushOffsets(size);
          const toErase = new Set<string>();
          for (const { dx, dy } of offsets) {
            const bx = tx + dx;
            const by = ty + dy;
            for (const pt of getSymmetricCoords(bx, by, symMode, ms)) {
              toErase.add(`${pt.x},${pt.y}`);
            }
          }
          const filtered = prev.resources.filter((r) => !toErase.has(`${r.x},${r.y}`));
          if (filtered.length === prev.resources.length) return prev;
          setIsDirty(true);
          return { ...prev, resources: filtered, updatedAt: Date.now() };
        }

        if (tool.kind === 'marker') {
          const cx = Math.max(4, Math.min(ms - 5, tx));
          const cy = Math.max(4, Math.min(ms - 5, ty));
          setIsDirty(true);

          if (tool.marker === 'player_start') {
            let nextEnemy = prev.enemyStart;
            if (symMode === 'rotational') {
              nextEnemy = { x: ms - 1 - cx, y: ms - 1 - cy };
            } else if (symMode === 'mirror') {
              nextEnemy = { x: cy, y: cx };
            }
            return { ...prev, playerStart: { x: cx, y: cy }, enemyStart: nextEnemy, updatedAt: Date.now() };
          }
          if (tool.marker === 'enemy_start') {
            let nextPlayer = prev.playerStart;
            if (symMode === 'rotational') {
              nextPlayer = { x: ms - 1 - cx, y: ms - 1 - cy };
            } else if (symMode === 'mirror') {
              nextPlayer = { x: cy, y: cx };
            }
            return { ...prev, enemyStart: { x: cx, y: cy }, playerStart: nextPlayer, updatedAt: Date.now() };
          }
          if (tool.marker === 'control_point') {
            const cur = [...(prev.controlPoints || [])];
            const nearIdx = cur.findIndex((c) => Math.hypot(c.x - cx, c.y - cy) <= 2.4);
            if (nearIdx >= 0) {
              cur.splice(nearIdx, 1);
            } else {
              for (const pt of getSymmetricCoords(cx, cy, symMode, ms)) {
                if (cur.length >= 6) break;
                const px = Math.max(4, Math.min(ms - 5, pt.x));
                const py = Math.max(4, Math.min(ms - 5, pt.y));
                if (!cur.some((c) => Math.hypot(c.x - px, c.y - py) <= 2)) {
                  cur.push({ x: px, y: py });
                }
              }
            }
            return { ...prev, controlPoints: cur, updatedAt: Date.now() };
          }
          if (tool.marker === 'merc_camp' || tool.marker === 'ancient_mine') {
            const cur = [...(prev.neutralSites || [])];
            const nearIdx = cur.findIndex((s) => Math.hypot(s.x - cx, s.y - cy) <= 2.4);
            if (nearIdx >= 0) {
              cur.splice(nearIdx, 1);
            } else {
              for (const pt of getSymmetricCoords(cx, cy, symMode, ms)) {
                if (cur.length >= 6) break;
                const px = Math.max(4, Math.min(ms - 5, pt.x));
                const py = Math.max(4, Math.min(ms - 5, pt.y));
                if (!cur.some((s) => Math.hypot(s.x - px, s.y - py) <= 2)) {
                  cur.push({ kind: tool.marker, x: px, y: py });
                }
              }
            }
            return { ...prev, neutralSites: cur, updatedAt: Date.now() };
          }
          if (tool.marker === 'erase_marker') {
            const cp = (prev.controlPoints || []).filter((c) => Math.hypot(c.x - tx, c.y - ty) > 2.6);
            const ns = (prev.neutralSites || []).filter((s) => Math.hypot(s.x - tx, s.y - ty) > 2.6);
            return { ...prev, controlPoints: cp, neutralSites: ns, updatedAt: Date.now() };
          }
        }
        return prev;
      });
    },
    []
  );

  // Editor Canvas & Minimap Render Loop
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const handleResize = () => {
      const c = canvasRef.current;
      if (!c) return;
      const parent = c.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      const ctx = c.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const drawEditorOverlays = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const cam = camRef.current;
      const eng = previewEngineRef.current;
      const md = mapDataRef.current;

      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      const ms = md.terrainRows.length || md.size || MAP_SIZE;
      const drawDiamondOutline = (tx: number, ty: number, stroke: string, fill: string, lw = 2) => {
        if (tx < 0 || ty < 0 || tx >= ms || ty >= ms) return;
        const elev = eng.tiles[ty]?.[tx]?.elevation ?? 1;
        const p = tileToWorld(tx, ty, elev);
        const hw = TILE_W * 0.5;
        const hh = TILE_H * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + hw, p.y + hh);
        ctx.lineTo(p.x, p.y + TILE_H);
        ctx.lineTo(p.x - hw, p.y + hh);
        ctx.closePath();
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      };

      const drawBaseMarker = (pt: { x: number; y: number }, color: string, fill: string, label: string) => {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            drawDiamondOutline(pt.x + dx, pt.y + dy, color, fill, 1.5);
          }
        }
        const elev = eng.tiles[pt.y]?.[pt.x]?.elevation ?? 1;
        const cPos = tileToWorld(pt.x, pt.y, elev);
        const cy = cPos.y + TILE_H * 0.5;
        ctx.fillStyle = 'rgba(18, 15, 12, 0.9)';
        ctx.beginPath();
        ctx.arc(cPos.x, cy - 16, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cPos.x, cy - 16);
      };

      drawBaseMarker(md.playerStart, '#60a5fa', 'rgba(37, 99, 235, 0.28)', 'P1');
      drawBaseMarker(md.enemyStart, '#f87171', 'rgba(220, 38, 38, 0.28)', 'P2');

      // Conquest control points
      (md.controlPoints || []).forEach((cp, idx) => {
        const elev = eng.tiles[cp.y]?.[cp.x]?.elevation ?? 1;
        const p = tileToWorld(cp.x, cp.y, elev);
        const cy = p.y + TILE_H * 0.5;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(p.x, cy, TILE_W * 0.95, TILE_H * 0.95, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(p.x, cy - 12, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141210';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`F${idx + 1}`, p.x, cy - 12);
      });

      // Neutral Sites
      (md.neutralSites || []).forEach((ns) => {
        const elev = eng.tiles[ns.y]?.[ns.x]?.elevation ?? 1;
        const p = tileToWorld(ns.x, ns.y, elev);
        const cy = p.y + TILE_H * 0.5;
        const col = ns.kind === 'merc_camp' ? '#fb923c' : '#2dd4bf';
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(p.x, cy - 22);
        ctx.lineTo(p.x + 11, cy - 11);
        ctx.lineTo(p.x, cy);
        ctx.lineTo(p.x - 11, cy - 11);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#141210';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#141210';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ns.kind === 'merc_camp' ? 'M' : 'G', p.x, cy - 11);
      });

      // Hover brush preview (+ symmetry ghosts)
      const ht = hoverTileRef.current;
      const tool = activeToolRef.current;
      if (ht && tool.kind !== 'pan') {
        const bSize = tool.kind === 'marker' ? 1 : brushSizeRef.current;
        const offsets = getBrushOffsets(bSize);
        const sym = symmetryRef.current;
        const isErase = tool.kind === 'erase_res' || (tool.kind === 'marker' && tool.marker === 'erase_marker');
        const primaryStroke = isErase ? '#ef4444' : '#fbbf24';
        const primaryFill = isErase ? 'rgba(239,68,68,0.22)' : 'rgba(251,191,36,0.22)';
        const symStroke = 'rgba(56,189,248,0.85)';
        const symFill = 'rgba(56,189,248,0.16)';

        for (const { dx, dy } of offsets) {
          const bx = ht.x + dx;
          const by = ht.y + dy;
          drawDiamondOutline(bx, by, primaryStroke, primaryFill, 1.8);
          const syms = getSymmetricCoords(bx, by, sym, ms).slice(1);
          for (const sp of syms) {
            drawDiamondOutline(sp.x, sp.y, symStroke, symFill, 1.4);
          }
        }
      }

      ctx.restore();
    };

    const drawEditorMinimap = (viewW: number, viewH: number) => {
      const mCanvas = minimapRef.current;
      const mctx = mCanvas?.getContext('2d');
      const eng = previewEngineRef.current;
      const md = mapDataRef.current;
      if (!mCanvas || !mctx || eng.tiles.length === 0) return;

      const ms = md.terrainRows.length || md.size || MAP_SIZE;
      const size = mCanvas.width;
      const scale = size / ms;
      mctx.clearRect(0, 0, size, size);

      for (let y = 0; y < ms; y++) {
        for (let x = 0; x < ms; x++) {
          const t = eng.tiles[y]?.[x]?.terrain || 'plains';
          mctx.fillStyle =
            t === 'river' || t === 'water'
              ? '#287088'
              : t === 'ford'
              ? '#a39472'
              : t === 'forest'
              ? '#3d5a2e'
              : t === 'hill'
              ? '#838852'
              : t === 'rocky'
              ? '#6b6c67'
              : t === 'valley'
              ? '#75954c'
              : '#688a48';
          mctx.fillRect(x * scale, y * scale, scale + 0.6, scale + 0.6);
        }
      }
      for (const r of eng.resources) {
        mctx.fillStyle =
          r.resource === 'gold' ? '#facc15' : r.resource === 'stone' ? '#e7e5e4' : r.resource === 'wood' ? '#14532d' : '#f43f5e';
        mctx.fillRect(r.tileX * scale, r.tileY * scale, Math.max(1.8, scale), Math.max(1.8, scale));
      }
      // P1 / P2 dots
      mctx.fillStyle = '#3b82f6';
      mctx.fillRect(md.playerStart.x * scale - 3, md.playerStart.y * scale - 3, 6, 6);
      mctx.fillStyle = '#ef4444';
      mctx.fillRect(md.enemyStart.x * scale - 3, md.enemyStart.y * scale - 3, 6, 6);

      // Camera box
      const cam = camRef.current;
      const centerTile = screenToTile(viewW * 0.5, viewH * 0.5, viewW, viewH, cam);
      const spanTiles = (viewW / cam.zoom / TILE_W) * 0.9;
      mctx.strokeStyle = '#fbbf24';
      mctx.lineWidth = 1.5;
      mctx.strokeRect(
        (centerTile.x - spanTiles * 0.5) * scale,
        (centerTile.y - spanTiles * 0.5) * scale,
        spanTiles * scale,
        spanTiles * 0.7 * scale
      );
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      const cam = camRef.current;
      const eng = previewEngineRef.current;

      const k = keysRef.current;
      const panSpeed = (520 / cam.zoom) * dt;
      if (k.has('w') || k.has('arrowup')) cam.y -= panSpeed;
      if (k.has('s') || k.has('arrowdown')) cam.y += panSpeed;
      if (k.has('a') || k.has('arrowleft')) cam.x -= panSpeed;
      if (k.has('d') || k.has('arrowright')) cam.x += panSpeed;

      const ms = mapDataRef.current.size || MAP_SIZE;
      cam.x = Math.max(-ms * 27, Math.min(ms * 27, cam.x));
      cam.y = Math.max(0, Math.min(ms * TILE_H, cam.y));
      cam.zoom = Math.max(0.42, Math.min(1.75, cam.zoom));

      if (c && ctx && eng.tiles.length > 0) {
        const w = c.clientWidth || window.innerWidth;
        const h = c.clientHeight || window.innerHeight;
        eng.time += dt;
        renderGame(ctx, eng, cam, w, h, null, null, null, null);
        drawEditorOverlays(ctx, w, h);
        drawEditorMinimap(w, h);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Keyboard shortcuts (Ctrl+Z undo, WASD pan)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      keysRef.current.add(e.key.toLowerCase());
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [handleUndo]);

  const getLocalXY = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top, w: rect.width, h: rect.height };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (touchesRef.current.size === 2) {
      const pts = Array.from(touchesRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchMidRef.current = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      dragStateRef.current = null;
      return;
    }

    const { sx, sy, w, h } = getLocalXY(e);
    const hit = pickEditorTile(sx, sy, w, h, camRef.current, previewEngineRef.current.tiles);
    hoverTileRef.current = hit;
    setHoverTile(hit);

    const isPanInput =
      e.button === 1 || e.button === 2 || e.altKey || activeToolRef.current.kind === 'pan';

    if (isPanInput) {
      dragStateRef.current = {
        mode: 'pan',
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        strokePushed: false,
      };
      return;
    }

    dragStateRef.current = {
      mode: 'paint',
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
      strokePushed: false,
    };

    if (hit) {
      applyBrushAtTile(hit.x, hit.y, true);
      dragStateRef.current.strokePushed = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (touchesRef.current.has(e.pointerId)) {
      touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom & pan
    if (touchesRef.current.size === 2) {
      const pts = Array.from(touchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (pinchDistRef.current && pinchMidRef.current) {
        const scale = dist / pinchDistRef.current;
        camRef.current.zoom = Math.max(0.42, Math.min(1.75, camRef.current.zoom * scale));
        camRef.current.x -= (mid.x - pinchMidRef.current.x) / camRef.current.zoom;
        camRef.current.y -= (mid.y - pinchMidRef.current.y) / camRef.current.zoom;
      }
      pinchDistRef.current = dist;
      pinchMidRef.current = mid;
      return;
    }

    const { sx, sy, w, h } = getLocalXY(e);
    const hit = pickEditorTile(sx, sy, w, h, camRef.current, previewEngineRef.current.tiles);
    hoverTileRef.current = hit;
    setHoverTile(hit);

    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;

    if (ds.mode === 'pan') {
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      camRef.current.x -= dx / camRef.current.zoom;
      camRef.current.y -= dy / camRef.current.zoom;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
    } else if (ds.mode === 'paint' && hit && activeToolRef.current.kind !== 'marker') {
      applyBrushAtTile(hit.x, hit.y, !ds.strokePushed);
      ds.strokePushed = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touchesRef.current.delete(e.pointerId);
    if (touchesRef.current.size < 2) {
      pinchDistRef.current = null;
      pinchMidRef.current = null;
    }
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleSave = (asCopy = false): CustomMapData => {
    const baseName = mapData.name.trim() || (isAr ? 'خريطة مخصصة' : 'Custom Map');
    const saved: CustomMapData = {
      ...mapData,
      id: asCopy ? makeCustomMapId() : mapData.id,
      name: asCopy ? `${baseName} (${isAr ? 'نسخة' : 'Copy'})` : baseName,
      updatedAt: Date.now(),
    };
    const nextList = upsertSavedCustomMap(saved);
    setMapData(saved);
    setIsDirty(false);
    onSavedMapsChange(nextList);
    notify(isAr ? `تم حفظ "${saved.name}"` : `Saved "${saved.name}"`);
    return saved;
  };

  const handleLoadTemplate = (mt: MapType | 'blank') => {
    pushUndo(mapData);
    const ms = mapData.size || MAP_SIZE;
    if (mt === 'blank') {
      const fresh = createBlankCustomMap(mapData.name, mapData.biome, true, ms);
      setMapData({ ...fresh, id: mapData.id });
    } else {
      const seed = Math.floor(Math.random() * 9000 + 100);
      const tpl = templateMapToCustomMap(mt, mapData.name, seed, ms);
      setMapData({ ...tpl, id: mapData.id });
    }
    setIsDirty(true);
    setShowTemplates(false);
    notify(isAr ? 'تم توليد القالب للتعديل' : 'Loaded template into editor');
  };

  const handleGenerateRandom = () => {
    pushUndo(mapData);
    const ms = mapData.size || MAP_SIZE;
    const pool: MapType[] = ['river_crossing', 'twin_rivers', 'black_forest', 'desert_oasis', 'siege_arena'];
    const mt = pool[Math.floor(Math.random() * pool.length)];
    const seed = Math.floor(Math.random() * 90000 + 100);
    const tpl = templateMapToCustomMap(mt, mapData.name, seed, ms);
    setMapData({ ...tpl, id: mapData.id });
    const p = tileToWorld(ms * 0.5, ms * 0.5, 1);
    camRef.current.x = p.x;
    camRef.current.y = p.y;
    setIsDirty(true);
    notify(isAr ? `تم توليد خريطة عشوائية (${ms}×${ms})` : `Generated random map (${ms}×${ms})`);
  };

  const handleResizeMap = (newSize: number) => {
    if (newSize === mapData.size) return;
    pushUndo(mapData);
    const resized = resizeCustomMap(mapData, newSize);
    setMapData(resized);
    const p = tileToWorld(newSize * 0.5, newSize * 0.5, 1);
    camRef.current.x = p.x;
    camRef.current.y = p.y;
    setIsDirty(true);
    notify(isAr ? `تم تغيير حجم الخريطة إلى ${newSize}×${newSize}` : `Resized map to ${newSize}×${newSize}`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(mapData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (mapData.name || 'custom_map').replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]+/g, '_');
    a.href = url;
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(isAr ? 'تم تصدير ملف الخريطة (.json)' : 'Exported map file (.json)');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const clean = sanitizeCustomMap(parsed);
      if (!clean) {
        notify(isAr ? 'ملف الخريطة غير صالح' : 'Invalid custom map file', 'err');
        return;
      }
      const imported: CustomMapData = { ...clean, id: makeCustomMapId(), updatedAt: Date.now() };
      pushUndo(mapData);
      setMapData(imported);
      const nextList = upsertSavedCustomMap(imported);
      onSavedMapsChange(nextList);
      setIsDirty(false);
      notify(isAr ? `تم استيراد "${imported.name}"` : `Imported "${imported.name}"`);
    } catch {
      notify(isAr ? 'تعذر قراءة الملف' : 'Failed to parse JSON file', 'err');
    }
  };

  const resourceStats = useMemo(() => {
    let wood = 0;
    let food = 0;
    let gold = 0;
    let stone = 0;
    for (const r of mapData.resources) {
      if (r.kind === 'tree') wood++;
      else if (r.kind === 'gold') gold++;
      else if (r.kind === 'stone') stone++;
      else food++;
    }
    return { wood, food, gold, stone };
  }, [mapData.resources]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex flex-col bg-[#141210] text-[#f7f0e3] select-none overflow-hidden"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Hidden JSON importer */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* === TOP EDITOR BAR === */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#181410] border-b border-[#d4a94d]/35 shadow-md">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#26211c] hover:bg-[#352e27] text-xs font-semibold text-[#e7e5e4] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>

          <input
            type="text"
            maxLength={36}
            value={mapData.name}
            onChange={(e) => {
              setMapData((prev) => ({ ...prev, name: e.target.value }));
              setIsDirty(true);
            }}
            placeholder={isAr ? 'اسم الخريطة...' : 'Map Name...'}
            className="w-36 sm:w-48 px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 focus:border-[#d4a94d] focus:outline-none text-xs font-bold text-[#fde68a]"
          />

          <select
            value={mapData.biome}
            onChange={(e) => {
              setMapData((prev) => ({ ...prev, biome: e.target.value as EditorBiome }));
              setIsDirty(true);
            }}
            className="px-2 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs font-semibold text-[#f7f0e3]"
            title={isAr ? 'بيئة الخريطة' : 'Map Biome'}
          >
            {BIOMES.map((b) => (
              <option key={b.id} value={b.id} className="bg-[#181410]">
                {isAr ? b.ar : b.en}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 p-0.5 bg-black/45 rounded-lg border border-white/15">
            {MAP_SIZES.map((ms) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => handleResizeMap(ms.tiles)}
                className={`px-2 py-1 rounded text-[10px] font-bold transition-colors whitespace-nowrap ${
                  mapData.size === ms.tiles
                    ? 'bg-[#d4a94d] text-[#141210]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
                title={ms.desc[lang]}
              >
                {ms.name[lang]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateRandom}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-900/60 hover:bg-amber-800/70 border border-[#d4a94d]/40 text-[#fde68a] text-xs font-bold whitespace-nowrap shrink-0"
            title={isAr ? 'توليد خريطة عشوائية للتعديل عليها' : 'Generate random map to edit'}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'توليد عشوائي' : 'Random'}</span>
          </button>
        </div>

        {/* Center/Right actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#26211c] hover:bg-[#352e27] disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0"
            title={isAr ? 'تراجع (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'تراجع' : 'Undo'}</span>
          </button>

          <button
            onClick={() => {
              setShowTemplates((v) => !v);
              setShowLoadDrawer(false);
            }}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              showTemplates ? 'bg-[#d4a94d] text-[#141210]' : 'bg-[#26211c] hover:bg-[#352e27]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'قوالب' : 'Templates'}</span>
          </button>

          <button
            onClick={() => {
              setShowLoadDrawer((v) => !v);
              setShowTemplates(false);
            }}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              showLoadDrawer ? 'bg-[#d4a94d] text-[#141210]' : 'bg-[#26211c] hover:bg-[#352e27]'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>
              {isAr ? `المحفوظة (${savedMaps.length})` : `Saved (${savedMaps.length})`}
            </span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#26211c] hover:bg-[#352e27] text-xs font-semibold whitespace-nowrap shrink-0"
            title={isAr ? 'استيراد JSON' : 'Import JSON'}
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'استيراد' : 'Import'}</span>
          </button>

          <button
            onClick={handleExportJson}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#26211c] hover:bg-[#352e27] text-xs font-semibold whitespace-nowrap shrink-0"
            title={isAr ? 'تصدير JSON' : 'Export JSON'}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'تصدير' : 'Export'}</span>
          </button>

          <button
            onClick={() => handleSave(false)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
              isDirty
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-100 border border-emerald-400/35'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isAr ? 'حفظ' : 'Save'}</span>
          </button>

          <button
            onClick={() => handleSave(true)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#26211c] hover:bg-[#352e27] text-xs font-semibold whitespace-nowrap shrink-0"
            title={isAr ? 'حفظ كنسخة جديدة' : 'Save As Copy'}
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              const saved = handleSave(false);
              onPlayMap(saved);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a94d] hover:bg-[#e5bf69] text-[#141210] font-bold text-xs whitespace-nowrap shrink-0 shadow"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isAr ? 'العب الآن' : 'Play Map'}</span>
          </button>
        </div>
      </header>

      {/* === MAIN WORKSPACE === */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {/* === LEFT/RIGHT TOOL SIDEBAR === */}
        <aside className="w-56 sm:w-64 shrink-0 bg-[#181410] border-e border-white/10 flex flex-col min-h-0 z-10">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-white/10 bg-black/25">
            <button
              onClick={() => setToolTab('terrain')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                toolTab === 'terrain' ? 'bg-[#d4a94d] text-[#141210]' : 'text-[#cbd5e1] hover:bg-white/5'
              }`}
            >
              <Mountain className="w-4 h-4" />
              <span>{isAr ? 'تضاريس' : 'Terrain'}</span>
            </button>
            <button
              onClick={() => setToolTab('resources')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                toolTab === 'resources' ? 'bg-[#d4a94d] text-[#141210]' : 'text-[#cbd5e1] hover:bg-white/5'
              }`}
            >
              <Trees className="w-4 h-4" />
              <span>{isAr ? 'موارد' : 'Resources'}</span>
            </button>
            <button
              onClick={() => setToolTab('markers')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                toolTab === 'markers' ? 'bg-[#d4a94d] text-[#141210]' : 'text-[#cbd5e1] hover:bg-white/5'
              }`}
            >
              <Flag className="w-4 h-4" />
              <span>{isAr ? 'قواعد' : 'Spawns'}</span>
            </button>
          </div>

          {/* Pan / Navigate quick toggle + Brush Size + Symmetry */}
          <div className="p-2.5 border-b border-white/10 space-y-2">
            <button
              onClick={() =>
                setActiveTool((prev) =>
                  prev.kind === 'pan' ? { kind: 'terrain', terrain: 'plains' } : { kind: 'pan' }
                )
              }
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold border transition-colors ${
                activeTool.kind === 'pan'
                  ? 'bg-sky-600 border-sky-400 text-white'
                  : 'bg-black/35 border-white/10 text-[#cbd5e1] hover:border-white/25'
              }`}
            >
              {activeTool.kind === 'pan' ? <Hand className="w-3.5 h-3.5" /> : <Paintbrush className="w-3.5 h-3.5" />}
              <span>
                {activeTool.kind === 'pan'
                  ? isAr ? 'وضع التحريك (اضغط للرسم)' : 'Pan Mode (Tap to Paint)'
                  : isAr ? 'وضع الرسم (سحب باليمين للتحريك)' : 'Paint Mode (Right-Drag Pan)'}
              </span>
            </button>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-[#a8a29e]">
                {isAr ? 'حجم الفرشاة' : 'Brush'}
              </span>
              <div className="flex items-center gap-1 bg-black/35 p-0.5 rounded-md">
                {([1, 3, 5] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setBrushSize(sz)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                      brushSize === sz ? 'bg-[#d4a94d] text-[#141210]' : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-[#a8a29e]">
                {isAr ? 'التماثل' : 'Symmetry'}
              </span>
              <div className="flex items-center gap-1 bg-black/35 p-0.5 rounded-md">
                {(
                  [
                    { id: 'none', ar: 'لا', en: 'Off' },
                    { id: 'rotational', ar: '180°', en: '180°' },
                    { id: 'mirror', ar: 'مرآة', en: 'Mirror' },
                  ] as const
                ).map((sm) => (
                  <button
                    key={sm.id}
                    onClick={() => setSymmetry(sm.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                      symmetry === sm.id ? 'bg-sky-500 text-[#0f172a]' : 'text-[#cbd5e1] hover:text-white'
                    }`}
                    title={
                      sm.id === 'rotational'
                        ? isAr ? 'تماثل دوراني متوازن بين القاعدتين' : 'Balanced 180° rotational symmetry'
                        : sm.id === 'mirror'
                        ? isAr ? 'تماثل مرآة قطرية' : 'Diagonal mirror symmetry'
                        : ''
                    }
                  >
                    {isAr ? sm.ar : sm.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tool Palette List */}
          <div className="flex-1 overflow-y-auto hud-scroll p-2 space-y-1.5">
            {toolTab === 'terrain' &&
              TERRAIN_TOOLS.map((t) => {
                const selected = activeTool.kind === 'terrain' && activeTool.terrain === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTool({ kind: 'terrain', terrain: t.id })}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-start transition-colors ${
                      selected
                        ? 'bg-[#2a2219] border-[#d4a94d]'
                        : 'bg-black/30 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded border border-white/25 shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#f7f0e3] truncate">{isAr ? t.ar : t.en}</div>
                      <div className="text-[10px] text-[#a8a29e] truncate">{isAr ? t.hintAr : t.hintEn}</div>
                    </div>
                  </button>
                );
              })}

            {toolTab === 'resources' && (
              <>
                {RESOURCE_TOOLS.map((r) => {
                  const selected = activeTool.kind === 'resource' && activeTool.resKind === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setActiveTool({ kind: 'resource', resKind: r.id })}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-start transition-colors ${
                        selected
                          ? 'bg-[#2a2219] border-[#d4a94d]'
                          : 'bg-black/30 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="text-xs font-bold text-[#f7f0e3] truncate">{isAr ? r.ar : r.en}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => setActiveTool({ kind: 'erase_res' })}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-start transition-colors ${
                    activeTool.kind === 'erase_res'
                      ? 'bg-red-950/60 border-red-400'
                      : 'bg-black/30 border-white/10 hover:border-red-400/50'
                  }`}
                >
                  <Eraser className="w-5 h-5 text-red-400 shrink-0" />
                  <span className="text-xs font-bold text-red-200">{isAr ? 'ممحاة الموارد' : 'Erase Resources'}</span>
                </button>
              </>
            )}

            {toolTab === 'markers' && (
              <>
                {(
                  [
                    {
                      id: 'player_start',
                      ar: 'نقطة انطلاق اللاعب 1 (أزرق)',
                      en: 'Player 1 Start (Blue)',
                      dot: '#3b82f6',
                    },
                    {
                      id: 'enemy_start',
                      ar: 'نقطة انطلاق الخصم (أحمر)',
                      en: 'Enemy Start (Red)',
                      dot: '#ef4444',
                    },
                    {
                      id: 'control_point',
                      ar: 'راية سيطرة (Conquest)',
                      en: 'Conquest Banner (Toggle)',
                      dot: '#eab308',
                    },
                    {
                      id: 'merc_camp',
                      ar: 'معسكر مرتزقة محايد',
                      en: 'Mercenary Camp (Toggle)',
                      dot: '#fb923c',
                    },
                    {
                      id: 'ancient_mine',
                      ar: 'منجم ذهب قديم محايد',
                      en: 'Ancient Mine (Toggle)',
                      dot: '#2dd4bf',
                    },
                  ] as const
                ).map((m) => {
                  const selected = activeTool.kind === 'marker' && activeTool.marker === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setActiveTool({ kind: 'marker', marker: m.id })}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-start transition-colors ${
                        selected
                          ? 'bg-[#2a2219] border-[#d4a94d]'
                          : 'bg-black/30 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: m.dot }}
                      />
                      <span className="text-xs font-bold text-[#f7f0e3]">{isAr ? m.ar : m.en}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => setActiveTool({ kind: 'marker', marker: 'erase_marker' })}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-start transition-colors ${
                    activeTool.kind === 'marker' && activeTool.marker === 'erase_marker'
                      ? 'bg-red-950/60 border-red-400'
                      : 'bg-black/30 border-white/10 hover:border-red-400/50'
                  }`}
                >
                  <MapPin className="w-4 h-4 text-red-400 shrink-0" />
                  <span className="text-xs font-bold text-red-200">{isAr ? 'حذف معلم / راية' : 'Remove Marker'}</span>
                </button>
                <div className="p-2 rounded bg-black/30 text-[10px] text-[#a8a29e] leading-relaxed">
                  {isAr
                    ? 'انقر على الخريطة لوضع النقطة أو انقر عليها مجدداً لإزالتها.'
                    : 'Click on the map to place a marker, or click an existing one to remove it.'}
                </div>
              </>
            )}
          </div>

          {/* Resource Summary Footer */}
          <div className="p-2 border-t border-white/10 bg-black/35 text-[10px] text-[#cbd5e1] grid grid-cols-2 gap-1 tabular-nums">
            <span>{isAr ? `أشجار: ${resourceStats.wood}` : `Trees: ${resourceStats.wood}`}</span>
            <span>{isAr ? `غذاء: ${resourceStats.food}` : `Food: ${resourceStats.food}`}</span>
            <span>{isAr ? `ذهب: ${resourceStats.gold}` : `Gold: ${resourceStats.gold}`}</span>
            <span>{isAr ? `حجارة: ${resourceStats.stone}` : `Stone: ${resourceStats.stone}`}</span>
          </div>
        </aside>

        {/* === INTERACTIVE ISOMETRIC CANVAS VIEWPORT === */}
        <div className="relative flex-1 min-w-0 min-h-0">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              const factor = e.deltaY < 0 ? 1.1 : 0.91;
              camRef.current.zoom = Math.max(0.42, Math.min(1.75, camRef.current.zoom * factor));
            }}
            className={`block w-full h-full touch-none ${
              activeTool.kind === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
            }`}
          />

          {/* Top-right floating Zoom + Center + Coordinates */}
          <div className="absolute top-3 end-3 flex flex-col items-end gap-2 pointer-events-none">
            <div className="flex items-center gap-1 bg-[#181410]/90 border border-white/15 rounded-lg p-1 shadow-lg pointer-events-auto">
              <button
                onClick={() => {
                  camRef.current.zoom = Math.min(1.75, camRef.current.zoom * 1.18);
                }}
                className="p-1.5 rounded hover:bg-white/10 text-[#f7f0e3]"
                title={isAr ? 'تكبير' : 'Zoom In'}
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  camRef.current.zoom = Math.max(0.42, camRef.current.zoom * 0.85);
                }}
                className="p-1.5 rounded hover:bg-white/10 text-[#f7f0e3]"
                title={isAr ? 'تصغير' : 'Zoom Out'}
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const p = tileToWorld(27.5, 27.5, 1);
                  camRef.current.x = p.x;
                  camRef.current.y = p.y;
                }}
                className="p-1.5 rounded hover:bg-white/10 text-[#fde68a]"
                title={isAr ? 'توسيط الخريطة' : 'Center Camera'}
              >
                <Compass className="w-4 h-4" />
              </button>
            </div>

            {hoverTile && (
              <div className="px-2.5 py-1 rounded bg-[#181410]/85 border border-white/10 text-[11px] font-mono text-[#cbd5e1] tabular-nums">
                X:{hoverTile.x} Y:{hoverTile.y} ·{' '}
                {TERRAIN_TOOLS.find(
                  (t) => t.id === (CODE_TO_TERRAIN[mapData.terrainRows[hoverTile.y]?.[hoverTile.x] || 'p'] || 'plains')
                )?.[isAr ? 'ar' : 'en']}
              </div>
            )}
          </div>

          {/* Interactive Minimap in Bottom Corner */}
          <div className="absolute bottom-3 end-3 bg-[#181410]/90 border border-[#d4a94d]/45 rounded-lg p-1.5 shadow-xl">
            <canvas
              ref={minimapRef}
              width={132}
              height={132}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ms = mapData.size || MAP_SIZE;
                const tx = ((e.clientX - rect.left) / rect.width) * ms;
                const ty = ((e.clientY - rect.top) / rect.height) * ms;
                const p = tileToWorld(tx, ty, 1);
                camRef.current.x = p.x;
                camRef.current.y = p.y;
              }}
              className="block rounded cursor-pointer"
            />
          </div>

          {/* Toast feedback */}
          {toast && (
            <div
              className={`absolute top-3 start-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg border text-xs font-bold shadow-xl ${
                toast.tone === 'err'
                  ? 'bg-red-950/95 border-red-400 text-red-100'
                  : 'bg-[#181410]/95 border-[#d4a94d] text-[#fde68a]'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* Templates Dropdown Panel */}
          {showTemplates && (
            <div className="absolute top-2 start-2 z-20 w-72 rounded-xl bg-[#181410]/95 border border-[#d4a94d]/45 p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#fde68a]">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  {isAr ? 'ابدأ من قالب جاهز' : 'Load Map Template'}
                </span>
                <button onClick={() => setShowTemplates(false)} className="text-[#a8a29e] hover:text-white px-1">
                  ×
                </button>
              </div>
              <button
                onClick={() => handleLoadTemplate('blank')}
                className="w-full text-start p-2 rounded-lg bg-black/40 hover:bg-[#2a2219] border border-white/10 text-xs font-semibold"
              >
                {isAr ? 'سهل مفتوح نظيف (مع موارد أساسية)' : 'Clean Flat Plains (Starter Resources)'}
              </button>
              {MAP_TYPES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleLoadTemplate(m.id)}
                  className="w-full text-start p-2 rounded-lg bg-black/40 hover:bg-[#2a2219] border border-white/10"
                >
                  <div className="text-xs font-bold text-[#f7f0e3]">{m.name[lang]}</div>
                  <div className="text-[10px] text-[#a8a29e]">{m.desc[lang]}</div>
                </button>
              ))}
            </div>
          )}

          {/* Saved Maps Drawer */}
          {showLoadDrawer && (
            <div className="absolute top-2 start-2 z-20 w-80 max-h-[75vh] flex flex-col rounded-xl bg-[#181410]/95 border border-[#d4a94d]/45 p-3 shadow-2xl">
              <div className="flex items-center justify-between text-xs font-bold text-[#fde68a] pb-2 border-b border-white/10">
                <span>{isAr ? 'الخرائط المخصصة المحفوظة' : 'Saved Custom Maps'}</span>
                <button onClick={() => setShowLoadDrawer(false)} className="text-[#a8a29e] hover:text-white px-1">
                  ×
                </button>
              </div>
              <div className="mt-2 flex-1 overflow-y-auto hud-scroll space-y-1.5">
                {savedMaps.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#a8a29e]">
                    {isAr ? 'لا توجد خرائط محفوظة بعد — اضغط حفظ لإضافة خريطتك' : 'No saved maps yet — click Save first'}
                  </div>
                ) : (
                  savedMaps.map((sm) => (
                    <div
                      key={sm.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                        sm.id === mapData.id ? 'bg-[#2a2219] border-[#d4a94d]' : 'bg-black/35 border-white/10'
                      }`}
                    >
                      <button
                        onClick={() => {
                          pushUndo(mapData);
                          setMapData(JSON.parse(JSON.stringify(sm)));
                          setIsDirty(false);
                          setShowLoadDrawer(false);
                          notify(isAr ? `تم فتح "${sm.name}"` : `Loaded "${sm.name}"`);
                        }}
                        className="flex-1 min-w-0 text-start"
                      >
                        <div className="text-xs font-bold text-[#f7f0e3] truncate">{sm.name}</div>
                        <div className="text-[10px] text-[#a8a29e]">
                          {sm.size}×{sm.size} ·{' '}
                          {BIOMES.find((b) => b.id === sm.biome)?.[isAr ? 'ar' : 'en']} ·{' '}
                          {sm.resources.length} {isAr ? 'مورد' : 'nodes'}
                        </div>
                      </button>
                      <button
                        onClick={() => {
                          const next = deleteSavedCustomMap(sm.id);
                          onSavedMapsChange(next);
                          notify(isAr ? 'تم حذف الخريطة' : 'Deleted map');
                        }}
                        className="p-1.5 rounded bg-red-950/60 hover:bg-red-800/80 text-red-200 shrink-0"
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
