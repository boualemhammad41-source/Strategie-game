import { BUILDINGS, GENERALS, MAP_TYPES, UNITS, WALL_ATTACHMENTS } from './catalog';
import { RTSEngine } from './engine';
import { computeShapeFormationSlots } from './formations';
import { Building, DragShape, FactionId, MapTile, ResourceNode, Team, Unit } from './types';
import { getSprite, getTerrainPattern, initGameSprites, SpriteKey } from './sprites';

initGameSprites();

export const TILE_W = 58;
export const TILE_H = 29;
export const ELEV_H = 9;

export interface Camera {
  x: number; // world screen center x
  y: number; // world screen center y
  zoom: number;
}

export function tileToWorld(tx: number, ty: number, elev = 1): { x: number; y: number } {
  return {
    x: (tx - ty) * (TILE_W * 0.5),
    y: (tx + ty) * (TILE_H * 0.5) - elev * ELEV_H,
  };
}

export function screenToTile(
  sx: number,
  sy: number,
  width: number,
  height: number,
  cam: Camera
): { x: number; y: number } {
  const wx = (sx - width * 0.5) / cam.zoom + cam.x;
  const wy = (sy - height * 0.5) / cam.zoom + cam.y + ELEV_H; // approximate elevation 1
  const tx = (wx / (TILE_W * 0.5) + wy / (TILE_H * 0.5)) * 0.5;
  const ty = (wy / (TILE_H * 0.5) - wx / (TILE_W * 0.5)) * 0.5;
  return { x: tx, y: ty };
}

function factionPrimary(f: FactionId): string {
  if (f === 'ally') return '#0d9488';
  if (f === 'enemy2') return '#ea580c';
  return f === 'player' ? '#2563eb' : '#dc2626';
}
function factionLight(f: FactionId): string {
  if (f === 'ally') return '#5eead4';
  if (f === 'enemy2') return '#fb923c';
  return f === 'player' ? '#60a5fa' : '#f87171';
}
function factionDark(f: FactionId): string {
  if (f === 'ally') return '#115e59';
  if (f === 'enemy2') return '#7c2d12';
  return f === 'player' ? '#1e3a8a' : '#7f1d1d';
}

// === Client-side procedural unit animation state ===
function unitSpriteKeyForType(type: Unit['type']): SpriteKey | null {
  switch (type) {
    case 'worker':
      return 'unit_worker';
    case 'light_infantry':
    case 'heavy_infantry':
      return 'unit_swordsman';
    case 'archer':
      return 'unit_archer';
    case 'crossbowman':
      return 'unit_crossbowman';
    case 'spearman':
      return 'unit_spearman';
    case 'large_shield_bearer':
      return 'unit_shield_bearer';
    case 'scout':
      return 'unit_scout';
    case 'medic':
    case 'monk':
      return 'unit_medic';
    case 'cavalry':
    case 'light_cavalry':
    case 'heavy_cavalry':
      return 'unit_cavalry';
    case 'catapult':
      return 'unit_catapult';
    case 'battering_ram':
      return 'unit_battering_ram';
    case 'siege_tower':
      return 'unit_siege_tower';
    case 'mamluk':
      return 'unit_mamluk';
    case 'cataphract':
      return 'unit_cataphract';
    case 'mangudai':
      return 'unit_mangudai';
    case 'templar':
      return 'unit_templar';
    case 'war_elephant':
      return 'unit_war_elephant';
    case 'janissary':
      return 'unit_janissary';
    case 'ghazi':
      return 'unit_ghazi';
    case 'camel_lancer':
      return 'unit_camel_lancer';
    case 'paladin':
      return 'unit_paladin';
    case 'teutonic_knight':
      return 'unit_teutonic_knight';
    case 'longbowman':
      return 'unit_longbowman';
    case 'trade_cart':
      return 'unit_trade_cart';
    case 'almogavar':
      return 'unit_almogavar';
    case 'berserker':
      return 'unit_berserker';
    case 'chukonu':
      return 'unit_chukonu';
    default:
      return null;
  }
}

function unitBaseHeight(type: Unit['type'], isCav: boolean): number {
  if (type === 'siege_tower') return 52;
  if (type === 'war_elephant') return 50;
  if (type === 'paladin') return 42;
  if (type === 'cataphract' || type === 'camel_lancer') return 40;
  if (type === 'trade_cart') return 39;
  if (type === 'catapult' || type === 'mamluk' || type === 'ghazi') return 38;
  if (type === 'teutonic_knight') return 37;
  if (type === 'battering_ram' || type === 'mangudai') return 36;
  if (isCav) return type === 'heavy_cavalry' ? 38 : type === 'scout' ? 34 : type === 'light_cavalry' ? 33 : 36;
  if (type === 'templar') return 34;
  if (type === 'berserker') return 33;
  if (type === 'heavy_infantry' || type === 'large_shield_bearer' || type === 'janissary' || type === 'almogavar') return 31;
  if (type === 'spearman' || type === 'longbowman' || type === 'chukonu') return 30;
  if (type === 'archer' || type === 'crossbowman' || type === 'medic' || type === 'monk') return 29;
  return 27;
}

interface UnitAnimSnapshot {
  type: Unit['type'];
  wx: number;
  wy: number;
  depth: number;
  flipX: number;
  isSiege: boolean;
  isElephant: boolean;
  isCav: boolean;
  isTradeCart: boolean;
  isGeneral: boolean;
}

interface DyingUnitGhost extends UnitAnimSnapshot {
  startTime: number;
}

const unitFlipCache = new Map<number, number>();
const prevUnitSnapshots = new Map<number, UnitAnimSnapshot>();
let dyingUnits: DyingUnitGhost[] = [];
let lastAnimRenderTime = -1;

export function renderGame(
  ctx: CanvasRenderingContext2D,
  engine: RTSEngine,
  cam: Camera,
  width: number,
  height: number,
  hoverTile: { x: number; y: number } | null,
  dragBox: { x0: number; y0: number; x1: number; y1: number } | null,
  wallDragTiles: { x: number; y: number }[] | null = null,
  dragFormationLine: { x0: number; y0: number; x1: number; y1: number; count: number; shape?: DragShape } | null = null
): void {
  const localTeam = engine.localTeam;
  const localFaction = engine.localFaction || localTeam;
  const biome = MAP_TYPES.find((m) => m.id === engine.mapType)?.biome || 'temperate';
  const useFog = engine.phase !== 'title';
  // Deep warm slate backdrop outside world bounds
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#182128');
  bgGrad.addColorStop(1, '#101417');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  // Compute visible world rect for culling
  const halfW = (width * 0.5) / cam.zoom + 120;
  const halfH = (height * 0.5) / cam.zoom + 140;
  const minWX = cam.x - halfW;
  const maxWX = cam.x + halfW;
  const minWY = cam.y - halfH;
  const maxWY = cam.y + halfH;

  // === 1. TERRAIN LAYER ===
  for (let y = 0; y < engine.mapSize; y++) {
    for (let x = 0; x < engine.mapSize; x++) {
      const tile = engine.tiles[y][x];
      const pos = tileToWorld(x, y, tile.elevation);
      if (pos.x < minWX || pos.x > maxWX || pos.y < minWY || pos.y > maxWY) continue;
      const fogState = useFog ? engine.getFog(x, y) : 2;
      if (fogState === 0) {
        drawShroudTile(ctx, pos.x, pos.y);
      } else {
        drawTile(ctx, tile, pos.x, pos.y, engine.time, biome);
        if (fogState === 1) {
          drawFogOverlayTile(ctx, pos.x, pos.y);
        }
      }
    }
  }

  // === 2. TRAPS (underfoot) ===
  for (const tr of engine.traps) {
    if (tr.triggered) continue;
    const isRevealed = localTeam === 'player' ? tr.revealedToPlayer : tr.revealedToEnemy;
    if (tr.team !== localTeam && !isRevealed) continue;
    const elev = getElevAt(engine, tr.x, tr.y);
    const p = tileToWorld(tr.x - 0.5, tr.y - 0.5, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;
    drawTrap(ctx, p.x, p.y, tr.team, engine.time);
  }

  // === 2b. CONQUEST MODE LANDMARK BANNERS ===
  if (engine.gameMode === 'conquest') {
    for (const cp of engine.controlPoints) {
      const elev = getElevAt(engine, cp.x, cp.y);
      const p = tileToWorld(cp.x - 0.5, cp.y - 0.5, elev);
      if (p.x < minWX - 90 || p.x > maxWX + 90 || p.y < minWY - 90 || p.y > maxWY + 90) continue;
      const cy = p.y + TILE_H * 0.5;
      const col = cp.owner === 'player' ? '#3b82f6' : cp.owner === 'enemy' ? '#ef4444' : '#e5e7eb';
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, cy, 3.3 * TILE_W * 0.45, 3.3 * TILE_H * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle =
        cp.owner === 'player' ? 'rgba(59,130,246,0.12)' : cp.owner === 'enemy' ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Stone pedestal & waving banner
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.ellipse(p.x, cy, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5f5f4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, cy);
      ctx.lineTo(p.x, cy - 36);
      ctx.stroke();
      const wave = Math.sin(engine.time * 4 + cp.id) * 2.5;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(p.x, cy - 36);
      ctx.lineTo(p.x + 20, cy - 30 + wave);
      ctx.lineTo(p.x, cy - 22);
      ctx.closePath();
      ctx.fill();

      // Progress bar beneath pedestal
      if (Math.abs(cp.progress) > 1 && Math.abs(cp.progress) < 100) {
        drawHealthBar(ctx, p.x, cy + 12, 34, Math.abs(cp.progress) / 100, cp.progress > 0 ? '#60a5fa' : '#f87171');
      }
      ctx.restore();
    }
  }

  // === 2c. NEUTRAL STRONGHOLD CAPTURE ZONES ===
  for (const site of engine.neutralSites) {
    if (useFog && engine.getFog(site.x, site.y) === 0) continue;
    const elev = getElevAt(engine, site.x, site.y);
    const p = tileToWorld(site.x - 0.5, site.y - 0.5, elev);
    if (p.x < minWX - 120 || p.x > maxWX + 120 || p.y < minWY - 120 || p.y > maxWY + 120) continue;
    const cy = p.y + TILE_H * 0.5;
    const col = site.owner === 'player' ? '#3b82f6' : site.owner === 'enemy' ? '#ef4444' : '#f59e0b';
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, cy, 3.6 * TILE_W * 0.45, 3.6 * TILE_H * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle =
      site.owner === 'player'
        ? 'rgba(59,130,246,0.11)'
        : site.owner === 'enemy'
        ? 'rgba(239,68,68,0.11)'
        : 'rgba(245,158,11,0.08)';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // === 3. AURA RINGS (Selected generals, shield bearers, stance anchors) ===
  for (const u of engine.units) {
    if (u.garrisonedInId) continue;
    const isSel = engine.selectedUnitIds.has(u.id);
    if (!isSel && u.type !== 'large_shield_bearer') continue;
    const elev = getElevAt(engine, u.x, u.y);
    const p = tileToWorld(u.x - 0.5, u.y - 0.5, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;

    if (u.generalId && isSel) {
      const g = GENERALS[u.generalId];
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + TILE_H * 0.5, g.auraRadius * TILE_W * 0.45, g.auraRadius * TILE_H * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = g.color;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    } else if (u.type === 'large_shield_bearer') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + TILE_H * 0.5, 3.2 * TILE_W * 0.45, 3.2 * TILE_H * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = u.team === 'player' ? 'rgba(96,165,250,0.06)' : 'rgba(248,113,113,0.05)';
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = 'rgba(96,165,250,0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (isSel && (u.stance === 'defend' || u.stance === 'protect')) {
      const ap = tileToWorld(u.anchorX - 0.5, u.anchorY - 0.5, getElevAt(engine, u.anchorX, u.anchorY));
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ap.x, ap.y + TILE_H * 0.5, 4.6 * TILE_W * 0.45, 4.6 * TILE_H * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = u.stance === 'protect' ? 'rgba(96,165,250,0.45)' : 'rgba(245,158,11,0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle directional move / attack target indicator line for selected units
    if (isSel && engine.getEntityFaction(u) === localFaction) {
      let lineToX: number | undefined;
      let lineToY: number | undefined;
      let lineColor = 'rgba(134, 239, 172, 0.55)';
      if (u.targetEntityKind === 'unit' && u.targetEntityId) {
        const tu = engine.getUnit(u.targetEntityId);
        if (tu && tu.team !== u.team) {
          lineToX = tu.x;
          lineToY = tu.y;
          lineColor = 'rgba(248, 113, 113, 0.65)';
        }
      } else if (u.targetEntityKind === 'building' && u.targetEntityId) {
        const tb = engine.buildings.find((b) => b.id === u.targetEntityId);
        if (tb && tb.team !== u.team) {
          lineToX = tb.tileX + tb.size * 0.5;
          lineToY = tb.tileY + tb.size * 0.5;
          lineColor = 'rgba(248, 113, 113, 0.65)';
        }
      } else if (u.targetX !== undefined && u.targetY !== undefined && Math.hypot(u.targetX - u.x, u.targetY - u.y) > 0.65) {
        lineToX = u.targetX;
        lineToY = u.targetY;
        lineColor =
          u.stance === 'patrol'
            ? 'rgba(56, 189, 248, 0.6)'
            : u.stance === 'defend'
            ? 'rgba(245, 158, 11, 0.6)'
            : 'rgba(134, 239, 172, 0.55)';
      }
      if (lineToX !== undefined && lineToY !== undefined) {
        const tp = tileToWorld(lineToX - 0.5, lineToY - 0.5, getElevAt(engine, lineToX, lineToY));
        ctx.save();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + TILE_H * 0.5);
        ctx.lineTo(tp.x, tp.y + TILE_H * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = lineColor;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y + TILE_H * 0.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const hasTacticReturnSlot =
        u.formHomeX !== undefined &&
        u.formHomeY !== undefined &&
        Boolean(
          (u.formation && u.formation !== 'none') ||
            u.counterTargeting ||
            u.syncMarch ||
            u.autoKite ||
            u.autoRetreat ||
            u.shieldWall ||
            u.holdFire
        );
      const returnHomeX = u.dragShapeType ? u.shapeHomeX : hasTacticReturnSlot ? u.formHomeX : undefined;
      const returnHomeY = u.dragShapeType ? u.shapeHomeY : hasTacticReturnSlot ? u.formHomeY : undefined;
      if (
        returnHomeX !== undefined &&
        returnHomeY !== undefined &&
        Math.hypot(returnHomeX - u.x, returnHomeY - u.y) > 0.65
      ) {
        const hp = tileToWorld(returnHomeX - 0.5, returnHomeY - 0.5, getElevAt(engine, returnHomeX, returnHomeY));
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(hp.x, hp.y + TILE_H * 0.5, 6.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      }
      // Shift Waypoint chain visualization
      if (u.waypoints && u.waypoints.length > 0) {
        let px = lineToX !== undefined ? lineToX : u.x;
        let py = lineToY !== undefined ? lineToY : u.y;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        const sp0 = tileToWorld(px - 0.5, py - 0.5, getElevAt(engine, px, py));
        ctx.moveTo(sp0.x, sp0.y + TILE_H * 0.5);
        for (const wp of u.waypoints) {
          const wpt = tileToWorld(wp.x - 0.5, wp.y - 0.5, getElevAt(engine, wp.x, wp.y));
          const wpColor =
            wp.kind === 'attack'
              ? 'rgba(248, 113, 113, 0.9)'
              : wp.kind === 'build'
              ? 'rgba(74, 222, 128, 0.9)'
              : wp.kind === 'resource'
              ? 'rgba(251, 191, 36, 0.9)'
              : 'rgba(125, 211, 252, 0.9)';
          ctx.lineTo(wpt.x, wpt.y + TILE_H * 0.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(wpt.x, wpt.y + TILE_H * 0.5, 3.0, 0, Math.PI * 2);
          ctx.fillStyle = wpColor;
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(wpt.x, wpt.y + TILE_H * 0.5);
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
      // Catapult Attack Ground target crosshair
      if (u.type === 'catapult' && u.attackGroundX !== undefined && u.attackGroundY !== undefined) {
        const gp = tileToWorld(u.attackGroundX - 0.5, u.attackGroundY - 0.5, getElevAt(engine, u.attackGroundX, u.attackGroundY));
        const pulse = 0.5 + 0.5 * Math.sin(engine.time * 6);
        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y + TILE_H * 0.5, 18 + pulse * 6, 9 + pulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Escort VIP tether link
      if (u.escortUnitId) {
        const esc = engine.getUnit(u.escortUnitId);
        if (esc && esc.hp > 0 && !esc.garrisonedInId) {
          const ep = tileToWorld(esc.x - 0.5, esc.y - 0.5, getElevAt(engine, esc.x, esc.y));
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + TILE_H * 0.5);
          ctx.lineTo(ep.x, ep.y + TILE_H * 0.5);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.ellipse(ep.x, ep.y + TILE_H * 0.5 + 1, 13, 6.5, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // === 3b. SELECTED BUILDING / WALL RANGE RING & CONNECTED WALL HIGHLIGHT ===
  if (engine.selectedBuildingId !== null) {
    const sb = engine.buildings.find((b) => b.id === engine.selectedBuildingId);
    if (sb) {
      const cx = sb.tileX + sb.size * 0.5;
      const cy = sb.tileY + sb.size * 0.5;
      const elev = getElevAt(engine, cx, cy);
      const sp = tileToWorld(cx - 0.5, cy - 0.5, elev);
      const bDef = BUILDINGS[sb.type];
      let rng = 0;
      let rngColor = 'rgba(251, 191, 36, 0.65)';
      if (bDef.range) {
        rng = bDef.range + (sb.level - 1) * 0.45 + (engine.teams[sb.team].techs.includes('ballistics') ? 1.2 : 0);
      } else if (sb.type === 'beacon_tower') {
        rng = bDef.auraRadius || 12;
        rngColor = 'rgba(249, 115, 22, 0.6)';
      } else if (sb.type === 'wall' && sb.attachment && sb.attachment !== 'gate') {
        const aDef = WALL_ATTACHMENTS[sb.attachment];
        if (aDef.range) {
          rng = aDef.range + (sb.level - 1) * 0.35;
          rngColor = sb.attachment === 'boiling_oil' ? 'rgba(234, 88, 12, 0.7)' : 'rgba(96, 165, 250, 0.65)';
        }
      }
      if (rng > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + TILE_H * 0.5, rng * TILE_W * 0.45, rng * TILE_H * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = sb.attachment === 'boiling_oil' ? 'rgba(234,88,12,0.08)' : 'rgba(251,191,36,0.06)';
        ctx.fill();
        ctx.strokeStyle = rngColor;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.restore();
      }
      // Faint highlight under connected wall segments
      if (sb.type === 'wall' && engine.getEntityFaction(sb) === localFaction) {
        const chain = engine.getConnectedWalls(localFaction, sb.id);
        for (const cw of chain) {
          const wp = tileToWorld(cw.tileX, cw.tileY, engine.tiles[cw.tileY]?.[cw.tileX]?.elevation ?? 1);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(wp.x, wp.y);
          ctx.lineTo(wp.x + TILE_W * 0.5, wp.y + TILE_H * 0.5);
          ctx.lineTo(wp.x, wp.y + TILE_H);
          ctx.lineTo(wp.x - TILE_W * 0.5, wp.y + TILE_H * 0.5);
          ctx.closePath();
          ctx.strokeStyle = cw.id === sb.id ? '#fde047' : 'rgba(253, 224, 71, 0.45)';
          ctx.lineWidth = cw.id === sb.id ? 2.5 : 1.4;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // === 4. Y-SORTED WORLD OBJECTS (Resources, Buildings, Walls, Units) ===
  interface Drawable {
    depth: number;
    draw: () => void;
  }
  const drawables: Drawable[] = [];

  for (const r of engine.resources) {
    if (useFog && engine.getFog(r.tileX, r.tileY) === 0) continue;
    const elev = engine.tiles[r.tileY]?.[r.tileX]?.elevation ?? 1;
    const p = tileToWorld(r.tileX, r.tileY, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;
    drawables.push({
      depth: r.tileX + r.tileY + 0.1,
      draw: () => drawResource(ctx, r, p.x, p.y, engine.time),
    });
  }

  for (const b of engine.buildings) {
    if (useFog && b.team !== localTeam && engine.getFog(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5) === 0) continue;
    const cx = b.tileX + b.size * 0.5;
    const cy = b.tileY + b.size * 0.5;
    const elev = engine.tiles[Math.floor(b.tileY)]?.[Math.floor(b.tileX)]?.elevation ?? 1;
    const p = tileToWorld(cx - 0.5, cy - 0.5, elev);
    if (p.x < minWX - 80 || p.x > maxWX + 80 || p.y < minWY - 80 || p.y > maxWY + 80) continue;
    const isSelected = engine.selectedBuildingId === b.id;
    drawables.push({
      depth: b.type === 'farm' ? cx + cy - 0.9 : cx + cy + 0.25,
      draw: () => drawBuilding(ctx, engine, b, p.x, p.y, isSelected, engine.time),
    });
  }

  // Reset client-side animation caches on match restart
  if (engine.time < lastAnimRenderTime - 0.1) {
    unitFlipCache.clear();
    prevUnitSnapshots.clear();
    dyingUnits = [];
  }
  const animDt = lastAnimRenderTime >= 0 ? Math.min(0.1, Math.max(0.001, engine.time - lastAnimRenderTime)) : 0.016;
  lastAnimRenderTime = engine.time;

  const allExistingUnitIds = new Set<number>();
  for (const u of engine.units) allExistingUnitIds.add(u.id);

  // Detect fallen units (removed from engine.units, not merely garrisoned) for smooth collapse FX
  prevUnitSnapshots.forEach((snap, id) => {
    if (!allExistingUnitIds.has(id)) {
      if (dyingUnits.length < 60) {
        dyingUnits.push({ ...snap, startTime: engine.time });
      }
      unitFlipCache.delete(id);
      prevUnitSnapshots.delete(id);
    }
  });

  // Render fading death collapse ghosts
  const deathDuration = 0.85;
  const remainingDying: DyingUnitGhost[] = [];
  for (const g of dyingUnits) {
    const elapsed = engine.time - g.startTime;
    if (elapsed >= deathDuration || elapsed < 0) continue;
    remainingDying.push(g);
    if (g.wx < minWX - 60 || g.wx > maxWX + 60 || g.wy < minWY - 60 || g.wy > maxWY + 60) continue;
    const t = elapsed / deathDuration;
    const easeFall = 1 - Math.pow(1 - Math.min(1, t * 1.9), 3);
    const fade = 1 - Math.pow(t, 1.8);
    const spKey = unitSpriteKeyForType(g.type);
    const sp = spKey ? getSprite(spKey) : null;
    if (!sp) continue;
    drawables.push({
      depth: g.depth - 0.2,
      draw: () => {
        const drawH = unitBaseHeight(g.type, g.isCav) * (g.isGeneral ? 1.15 : 1);
        const drawW = drawH / sp.aspect;
        const fallDir = g.flipX >= 0 ? -1 : 1;
        const maxAngle = g.isSiege || g.isTradeCart ? 0.42 : 1.42;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        // Dust burst on collapse
        if (t > 0.12 && t < 0.88) {
          const dtP = (t - 0.12) / 0.76;
          ctx.fillStyle = `rgba(186, 168, 134, ${0.42 * (1 - dtP)})`;
          ctx.beginPath();
          ctx.ellipse(g.wx, g.wy + 1, (g.isElephant ? 18 : 11) + dtP * 14, (g.isElephant ? 8 : 5) + dtP * 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.translate(g.wx, g.wy + 2 + easeFall * (g.isSiege ? 2 : 5));
        ctx.rotate(fallDir * maxAngle * easeFall);
        ctx.scale(g.isTradeCart ? -g.flipX : g.flipX, 1);
        ctx.drawImage(sp.canvas, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      },
    });
  }
  dyingUnits = remainingDying;

  for (const u of engine.units) {
    if (u.garrisonedInId) continue;
    if (useFog && u.team !== localTeam && engine.getFog(u.x, u.y) < 2) continue;
    const elev = getElevAt(engine, u.x, u.y);
    const p = tileToWorld(u.x - 0.5, u.y - 0.5, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;
    const isSelected = engine.selectedUnitIds.has(u.id);
    const wyFoot = p.y + TILE_H * 0.5;
    const spd = Math.hypot(u.vx, u.vy);
    const dirX = spd > 0.08 ? u.vx - u.vy : Math.cos(u.facing) - Math.sin(u.facing);
    const targetFlip = dirX < -0.05 ? -1 : 1;
    const prevFlip = unitFlipCache.get(u.id);
    const smoothFlip =
      prevFlip === undefined ? targetFlip : prevFlip + (targetFlip - prevFlip) * Math.min(1, animDt * 18);
    unitFlipCache.set(u.id, Math.abs(targetFlip - smoothFlip) < 0.03 ? targetFlip : smoothFlip);
    const isCavU =
      u.type === 'cavalry' ||
      u.type === 'light_cavalry' ||
      u.type === 'heavy_cavalry' ||
      u.type === 'scout' ||
      u.type === 'mamluk' ||
      u.type === 'cataphract' ||
      u.type === 'mangudai' ||
      u.type === 'ghazi' ||
      u.type === 'camel_lancer' ||
      u.type === 'paladin';
    prevUnitSnapshots.set(u.id, {
      type: u.type,
      wx: p.x,
      wy: wyFoot,
      depth: u.x + u.y + 0.35,
      flipX: targetFlip,
      isSiege: UNITS[u.type].category === 'siege',
      isElephant: u.type === 'war_elephant',
      isCav: isCavU,
      isTradeCart: u.type === 'trade_cart',
      isGeneral: Boolean(u.generalId),
    });
    drawables.push({
      depth: u.x + u.y + 0.35,
      draw: () => drawUnit(ctx, u, p.x, wyFoot, isSelected, engine.time, localFaction),
    });
  }

  // Neutral Trading Posts
  for (const tp of engine.tradingPosts) {
    if (useFog && engine.getFog(tp.x, tp.y) === 0) continue;
    const elev = getElevAt(engine, tp.x, tp.y);
    const p = tileToWorld(tp.x - 0.5, tp.y - 0.5, elev);
    if (p.x < minWX - 60 || p.x > maxWX + 60 || p.y < minWY - 60 || p.y > maxWY + 60) continue;
    drawables.push({
      depth: tp.x + tp.y + 0.22,
      draw: () => {
        const cy = p.y + TILE_H * 0.5;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(p.x, cy + 4, 24, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(p.x - 16, cy - 16, 32, 18);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(p.x - 20, cy - 16);
        ctx.lineTo(p.x, cy - 30);
        ctx.lineTo(p.x + 20, cy - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(p.x - 5, cy - 10, 10, 6);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, cy - 35, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    });
  }

  // Neutral Capturable Sites (Mercenary Camps & Ancient Gold/Stone Mines)
  for (const site of engine.neutralSites) {
    if (useFog && engine.getFog(site.x, site.y) === 0) continue;
    const elev = getElevAt(engine, site.x, site.y);
    const p = tileToWorld(site.x - 0.5, site.y - 0.5, elev);
    if (p.x < minWX - 80 || p.x > maxWX + 80 || p.y < minWY - 80 || p.y > maxWY + 80) continue;
    drawables.push({
      depth: site.x + site.y + 0.24,
      draw: () => {
        const cy = p.y + TILE_H * 0.5;
        const ownerCol = site.owner === 'player' ? '#3b82f6' : site.owner === 'enemy' ? '#ef4444' : '#f59e0b';
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(p.x, cy + 4, 24, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        if (site.kind === 'merc_camp') {
          // Mercenary Command Tent + Spears + Flag
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(p.x - 16, cy - 15, 32, 16);
          ctx.fillStyle = ownerCol;
          ctx.beginPath();
          ctx.moveTo(p.x - 20, cy - 15);
          ctx.lineTo(p.x, cy - 31);
          ctx.lineTo(p.x + 20, cy - 15);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // Door slit
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(p.x - 4, cy - 9, 8, 10);
          // Crossed spears
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x - 18, cy + 1);
          ctx.lineTo(p.x - 12, cy - 22);
          ctx.moveTo(p.x + 18, cy + 1);
          ctx.lineTo(p.x + 12, cy - 22);
          ctx.stroke();
        } else {
          // Ancient Gold & Stone Mine Shaft
          ctx.fillStyle = '#57534e';
          ctx.beginPath();
          ctx.ellipse(p.x, cy - 8, 20, 14, 0, Math.PI, 0);
          ctx.lineTo(p.x + 20, cy + 2);
          ctx.lineTo(p.x - 20, cy + 2);
          ctx.closePath();
          ctx.fill();
          // Dark timbered tunnel entrance
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(p.x - 8, cy - 13, 16, 15);
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 2.4;
          ctx.strokeRect(p.x - 8, cy - 13, 16, 15);
          // Gleaming gold ore nuggets
          ctx.fillStyle = '#facc15';
          ctx.fillRect(p.x - 15, cy - 5, 4, 4);
          ctx.fillRect(p.x + 11, cy - 4, 4, 4);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(p.x - 3, cy - 22, 6, 4);
        }

        // Tall capture flagpole
        ctx.strokeStyle = '#e7e5e4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x + 15, cy);
        ctx.lineTo(p.x + 15, cy - 35);
        ctx.stroke();
        const wave = Math.sin(engine.time * 4.5 + site.id) * 2;
        ctx.fillStyle = ownerCol;
        ctx.beginPath();
        ctx.moveTo(p.x + 15, cy - 35);
        ctx.lineTo(p.x + 30, cy - 30 + wave);
        ctx.lineTo(p.x + 15, cy - 24);
        ctx.closePath();
        ctx.fill();

        if (Math.abs(site.progress) > 1 && Math.abs(site.progress) < 100) {
          drawHealthBar(ctx, p.x, cy + 12, 36, Math.abs(site.progress) / 100, site.progress > 0 ? '#60a5fa' : '#f87171');
        }
        ctx.restore();
      },
    });
  }

  // Golden Relics on ground
  for (const r of engine.relics) {
    if (r.holderUnitId || r.buildingId) continue;
    if (useFog && engine.getFog(r.x, r.y) === 0) continue;
    const elev = getElevAt(engine, r.x, r.y);
    const p = tileToWorld(r.x - 0.5, r.y - 0.5, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;
    drawables.push({
      depth: r.x + r.y + 0.25,
      draw: () => {
        const cy = p.y + TILE_H * 0.5;
        const glow = 0.55 + 0.45 * Math.sin(engine.time * 4.2 + r.id);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(p.x, cy + 2, 11 + glow * 4, 5.5 + glow * 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.18 + glow * 0.22})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.6 + glow * 0.35})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Golden chalice icon
        ctx.fillStyle = '#fde047';
        ctx.fillRect(p.x - 3, cy - 4, 6, 5);
        ctx.fillRect(p.x - 5, cy - 11, 10, 7);
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(p.x - 4, cy - 9, 8, 2);
        ctx.restore();
      },
    });
  }

  // Starter & Captured Sheep herds
  for (const s of engine.sheep) {
    if (s.food <= 0) continue;
    if (useFog && s.owner !== 'player' && engine.getFog(s.x, s.y) < 2) continue;
    const elev = getElevAt(engine, s.x, s.y);
    const p = tileToWorld(s.x - 0.5, s.y - 0.5, elev);
    if (p.x < minWX || p.x > maxWX || p.y < minWY || p.y > maxWY) continue;
    drawables.push({
      depth: s.x + s.y + 0.28,
      draw: () => {
        const cy = p.y + TILE_H * 0.5;
        const hop = Math.abs(Math.sin(s.animTime)) * 1.2;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(p.x, cy + 2, 7, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f5f4';
        ctx.beginPath();
        ctx.ellipse(p.x, cy - 4 - hop, 6, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = s.owner === 'player' ? '#38bdf8' : s.owner === 'enemy' ? '#ef4444' : '#78716c';
        ctx.beginPath();
        ctx.arc(p.x + 5, cy - 5 - hop, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    });
  }

  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();

  // === 4b. RALLY POINT FLAG FOR SELECTED FRIENDLY PRODUCTION BUILDING ===
  if (engine.selectedBuildingId !== null) {
    const sb = engine.buildings.find((b) => b.id === engine.selectedBuildingId && engine.getEntityFaction(b) === localFaction && b.built);
    const bDef = sb ? BUILDINGS[sb.type] : null;
    if (
      sb &&
      bDef &&
      ((bDef.trains && bDef.trains.length > 0) || bDef.trainsGenerals) &&
      sb.rallyX !== undefined &&
      sb.rallyY !== undefined
    ) {
      const sp = tileToWorld(sb.tileX + sb.size * 0.5 - 0.5, sb.tileY + sb.size * 0.5 - 0.5, getElevAt(engine, sb.tileX, sb.tileY));
      const rp = tileToWorld(sb.rallyX - 0.5, sb.rallyY - 0.5, getElevAt(engine, sb.rallyX, sb.rallyY));
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = sb.rallyResource ? 'rgba(52, 211, 153, 0.8)' : 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y + TILE_H * 0.5);
      ctx.lineTo(rp.x, rp.y + TILE_H * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      // Flag pole
      const fx = rp.x;
      const fy = rp.y + TILE_H * 0.5;
      ctx.strokeStyle = '#f3ece0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 24);
      ctx.stroke();
      ctx.fillStyle = sb.rallyResource
        ? sb.rallyResource === 'gold'
          ? '#facc15'
          : sb.rallyResource === 'stone'
          ? '#d6d3d1'
          : sb.rallyResource === 'wood'
          ? '#b45309'
          : '#ef4444'
        : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 24);
      ctx.lineTo(fx + 12, fy - 19);
      ctx.lineTo(fx, fy - 14);
      ctx.closePath();
      ctx.fill();
      if (sb.rallyResource) {
        ctx.beginPath();
        ctx.arc(fx, fy - 29, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // === 5. BUILDING / WALL DRAG PLACEMENT GHOST ===
  if (engine.placingBuilding === 'wall' && wallDragTiles && wallDragTiles.length > 0) {
    let affordableCount = Math.floor(engine.getFactionState(localFaction).resources.stone / Math.max(1, BUILDINGS.wall.cost.stone));
    for (const c of wallDragTiles) {
      const placeable = engine.canPlaceBuilding(localFaction, 'wall', c.x, c.y);
      const ok = placeable && affordableCount > 0;
      if (ok) affordableCount -= 1;
      const elev = engine.tiles[c.y]?.[c.x]?.elevation ?? 1;
      const p = tileToWorld(c.x, c.y, elev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + TILE_W * 0.5, p.y + TILE_H * 0.5);
      ctx.lineTo(p.x, p.y + TILE_H);
      ctx.lineTo(p.x - TILE_W * 0.5, p.y + TILE_H * 0.5);
      ctx.closePath();
      ctx.fillStyle = ok ? 'rgba(74, 222, 128, 0.38)' : 'rgba(248, 113, 113, 0.45)';
      ctx.strokeStyle = ok ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    }
  } else if (engine.placingBuilding && hoverTile) {
    const def = BUILDINGS[engine.placingBuilding];
    const tx = Math.floor(hoverTile.x);
    const ty = Math.floor(hoverTile.y);
    const valid = engine.canPlaceBuilding(localFaction, engine.placingBuilding, tx, ty);
    for (let dy = 0; dy < def.size; dy++) {
      for (let dx = 0; dx < def.size; dx++) {
        const elev = engine.tiles[ty + dy]?.[tx + dx]?.elevation ?? 1;
        const p = tileToWorld(tx + dx, ty + dy, elev);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + TILE_W * 0.5, p.y + TILE_H * 0.5);
        ctx.lineTo(p.x, p.y + TILE_H);
        ctx.lineTo(p.x - TILE_W * 0.5, p.y + TILE_H * 0.5);
        ctx.closePath();
        ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.35)' : 'rgba(248, 113, 113, 0.42)';
        ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      }
    }
    // Live range preview for defensive buildings when placing
    const previewRange = def.range || (engine.placingBuilding === 'beacon_tower' ? 12 : 0);
    if (previewRange > 0) {
      const cp = tileToWorld(tx + def.size * 0.5 - 0.5, ty + def.size * 0.5 - 0.5, engine.tiles[ty]?.[tx]?.elevation ?? 1);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cp.x, cp.y + TILE_H * 0.5, previewRange * TILE_W * 0.45, previewRange * TILE_H * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Highlight wall segment & live range preview when placing a wall attachment
  if (engine.placingWallAttachment && hoverTile) {
    const wall = engine.getBuildingAtTile(hoverTile.x, hoverTile.y);
    if (wall && wall.type === 'wall' && engine.getEntityFaction(wall) === localFaction) {
      const elev = engine.tiles[wall.tileY]?.[wall.tileX]?.elevation ?? 1;
      const p = tileToWorld(wall.tileX, wall.tileY, elev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 6);
      ctx.lineTo(p.x + TILE_W * 0.5, p.y + TILE_H * 0.5 - 6);
      ctx.lineTo(p.x, p.y + TILE_H - 6);
      ctx.lineTo(p.x - TILE_W * 0.5, p.y + TILE_H * 0.5 - 6);
      ctx.closePath();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
      const aDef = WALL_ATTACHMENTS[engine.placingWallAttachment];
      if (aDef.range) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + TILE_H * 0.5, aDef.range * TILE_W * 0.45, aDef.range * TILE_H * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.09)';
        ctx.fill();
        ctx.strokeStyle = engine.placingWallAttachment === 'boiling_oil' ? '#fb923c' : '#60a5fa';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // === 5b. TACTICAL DRAG-TO-SHAPE FORMATION PREVIEW (Line / Circle / Triangle / Rect / Square) ===
  if (dragFormationLine) {
    const { x0, y0, x1, y1, count, shape } = dragFormationLine;
    const activeShape = shape || engine.dragShape;
    const res = computeShapeFormationSlots(activeShape, x0, y0, x1, y1, Math.max(1, count), engine.mapSize);

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    if (res.outline.length >= 2) {
      ctx.beginPath();
      res.outline.forEach((pt, idx) => {
        const wp = tileToWorld(pt.x - 0.5, pt.y - 0.5, getElevAt(engine, pt.x, pt.y));
        if (idx === 0) ctx.moveTo(wp.x, wp.y + TILE_H * 0.5);
        else ctx.lineTo(wp.x, wp.y + TILE_H * 0.5);
      });
      if (res.closed) {
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const pt of res.slots) {
      const sp = tileToWorld(pt.x - 0.5, pt.y - 0.5, getElevAt(engine, pt.x, pt.y));
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + TILE_H * 0.5, 7, 3.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Facing / orientation arrow from center
    const fx = res.center.x + Math.cos(res.faceAng) * 1.6;
    const fy = res.center.y + Math.sin(res.faceAng) * 1.6;
    const mp = tileToWorld(res.center.x - 0.5, res.center.y - 0.5, getElevAt(engine, res.center.x, res.center.y));
    const fp = tileToWorld(fx - 0.5, fy - 0.5, getElevAt(engine, fx, fy));
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mp.x, mp.y + TILE_H * 0.5);
    ctx.lineTo(fp.x, fp.y + TILE_H * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(fp.x, fp.y + TILE_H * 0.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // === 6. PROJECTILES ===
  for (const pr of engine.projectiles) {
    if (useFog && pr.team !== localTeam && engine.getFog(pr.x, pr.y) < 2) continue;
    const startP = tileToWorld(pr.startX - 0.5, pr.startY - 0.5, 1);
    const endP = tileToWorld(pr.targetX - 0.5, pr.targetY - 0.5, 1);
    const t = Math.min(1, pr.progress);
    const px = startP.x + (endP.x - startP.x) * t;
    const py = startP.y + (endP.y - startP.y) * t + TILE_H * 0.5 - Math.sin(t * Math.PI) * pr.arcHeight * 38;
    const dx = endP.x - startP.x;
    const dy = endP.y - startP.y - Math.cos(t * Math.PI) * pr.arcHeight * 38 * Math.PI;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(px, py);
    if (pr.kind === 'arrow' || pr.kind === 'bolt') {
      ctx.rotate(ang);
      ctx.strokeStyle = pr.kind === 'bolt' ? '#e2e8f0' : '#fef3c7';
      ctx.lineWidth = pr.kind === 'bolt' ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(6, -1.5, 3, 3);
    } else if (pr.kind === 'boulder') {
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.arc(-1.5, -1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'cannonball') {
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(-2, -1, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'oil') {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // === 7. PARTICLES ===
  for (const pt of engine.particles) {
    const p = tileToWorld(pt.x - 0.5, pt.y - 0.5, 1);
    const alpha = Math.max(0, pt.life / pt.maxLife);
    const py = p.y + TILE_H * 0.5 - pt.z * 20;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.kind === 'ring') {
      const r = (1.2 - alpha * 0.6) * pt.size * 22;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + TILE_H * 0.5, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (pt.kind === 'text' && pt.text) {
      ctx.font = 'bold 12px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(pt.text, p.x + 1, py + 1);
      ctx.fillStyle = pt.color;
      ctx.fillText(pt.text, p.x, py);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, py, pt.size * (pt.kind === 'smoke' ? 1.4 - alpha * 0.5 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // === 7b. NIGHT / TWILIGHT TORCHLIGHT GLOWS (world space) ===
  const dayPhase = engine.getDayPhase();
  if (dayPhase === 'night' || dayPhase === 'dusk') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowStrength = dayPhase === 'night' ? 0.24 : 0.12;
    for (const b of engine.buildings) {
      if (!b.built) continue;
      if (useFog && b.team !== localTeam && engine.getFog(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5) < 2) continue;
      const cx = b.tileX + b.size * 0.5;
      const cy = b.tileY + b.size * 0.5;
      const bp = tileToWorld(cx - 0.5, cy - 0.5, getElevAt(engine, cx, cy));
      if (bp.x < minWX - 80 || bp.x > maxWX + 80 || bp.y < minWY - 80 || bp.y > maxWY + 80) continue;
      const rad = b.type === 'beacon_tower' || b.type === 'wonder' ? 75 : b.size >= 2 ? 52 : 34;
      const flicker = 0.92 + Math.sin(engine.time * 7 + b.id * 1.7) * 0.08;
      const g = ctx.createRadialGradient(bp.x, bp.y, 2, bp.x, bp.y, rad * flicker);
      g.addColorStop(0, `rgba(251, 146, 60, ${glowStrength})`);
      g.addColorStop(0.55, `rgba(245, 158, 11, ${glowStrength * 0.45})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // === 7c. DAY/NIGHT ATMOSPHERIC TINT & DYNAMIC WEATHER (screen space) ===
  if (engine.phase === 'playing') {
    if (dayPhase === 'dawn') {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
      ctx.fillRect(0, 0, width, height);
    } else if (dayPhase === 'dusk') {
      ctx.fillStyle = 'rgba(139, 92, 246, 0.12)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(194, 65, 12, 0.09)';
      ctx.fillRect(0, 0, width, height);
    } else if (dayPhase === 'night') {
      ctx.fillStyle = 'rgba(10, 18, 44, 0.34)';
      ctx.fillRect(0, 0, width, height);
    }

    if (engine.weather === 'mist') {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.11)';
      ctx.fillRect(0, 0, width, height);
    } else if (engine.weather === 'rain' || engine.weather === 'storm') {
      if (engine.weather === 'storm') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.save();
      const dropCount = engine.weather === 'storm' ? 110 : 65;
      ctx.strokeStyle = engine.weather === 'storm' ? 'rgba(186, 230, 253, 0.38)' : 'rgba(186, 230, 253, 0.25)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const t = engine.time;
      for (let i = 0; i < dropCount; i++) {
        const seedX = ((i * 197 + Math.floor(t * 28) * 3) % (width + 120)) - 60;
        const speedY = engine.weather === 'storm' ? 680 : 480;
        const rx = (seedX + t * (engine.weather === 'storm' ? 160 : 95)) % (width + 80);
        const ry = ((i * 89 + t * speedY) % (height + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - (engine.weather === 'storm' ? 7 : 4), ry + (engine.weather === 'storm' ? 18 : 13));
      }
      ctx.stroke();
      ctx.restore();
    }

    if (engine.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(224, 242, 254, ${(engine.lightningFlash * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // === 8. DRAG SELECTION BOX (screen space) ===
  if (dragBox) {
    const bx = Math.min(dragBox.x0, dragBox.x1);
    const by = Math.min(dragBox.y0, dragBox.y1);
    const bw = Math.abs(dragBox.x1 - dragBox.x0);
    const bh = Math.abs(dragBox.y1 - dragBox.y0);
    ctx.fillStyle = 'rgba(212, 169, 77, 0.16)';
    ctx.strokeStyle = '#d4a94d';
    ctx.lineWidth = 1.6;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
  }
}

function getElevAt(engine: RTSEngine, x: number, y: number): number {
  const ix = Math.max(0, Math.min(engine.mapSize - 1, Math.floor(x)));
  const iy = Math.max(0, Math.min(engine.mapSize - 1, Math.floor(y)));
  return engine.tiles[iy][ix].elevation;
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: MapTile,
  x: number,
  y: number,
  time: number,
  biome: 'temperate' | 'forest' | 'desert' | 'arena' = 'temperate'
): void {
  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  const v = tile.variant;

  let topColor = '#6f8f4d';
  let leftWall = '#5c4b37';
  let rightWall = '#47392a';

  if (biome === 'desert') {
    leftWall = '#9a7842';
    rightWall = '#785a2e';
    if (tile.terrain === 'plains') {
      topColor = ['#d8b26a', '#cf9f52', '#e0bc76', '#cca25c'][v];
    } else if (tile.terrain === 'forest') {
      topColor = ['#5c8c38', '#527e31', '#65963e', '#568334'][v];
    } else if (tile.terrain === 'valley') {
      topColor = ['#6da040', '#639339', '#77aa46', '#67983c'][v];
    } else if (tile.terrain === 'hill') {
      topColor = ['#ba935a', '#af8850', '#c29b62', '#a8814a'][v];
      leftWall = '#8f6c3c';
      rightWall = '#6d502a';
    } else if (tile.terrain === 'rocky') {
      topColor = ['#987c5a', '#8e7352', '#a18562', '#876d4d'][v];
      leftWall = '#735a3d';
      rightWall = '#54402a';
    } else if (tile.terrain === 'ford') {
      topColor = ['#c5ad7e', '#b9a172', '#ccb486', '#b39b6c'][v];
    } else if (tile.terrain === 'river' || tile.terrain === 'water') {
      const wave = Math.sin(time * 2.2 + tile.x * 0.9 + tile.y * 0.6) * 0.5 + 0.5;
      topColor = tile.terrain === 'water'
        ? wave > 0.5 ? '#157c8c' : '#126b79'
        : wave > 0.5 ? '#1e95a6' : '#1a8594';
    }
  } else if (biome === 'forest') {
    leftWall = '#4a3d2d';
    rightWall = '#362c20';
    if (tile.terrain === 'plains') {
      topColor = ['#567a3f', '#4f7139', '#5d8144', '#52753c'][v];
    } else if (tile.terrain === 'forest') {
      topColor = ['#2f4d27', '#294522', '#35542c', '#2c4924'][v];
    } else if (tile.terrain === 'valley') {
      topColor = ['#618744', '#5a7e3f', '#678e49', '#5e8342'][v];
    } else if (tile.terrain === 'hill') {
      topColor = ['#6e7548', '#676e42', '#757c4d', '#6b7245'][v];
      leftWall = '#574a34';
      rightWall = '#413726';
    } else if (tile.terrain === 'rocky') {
      topColor = ['#666863', '#5e605b', '#6d6f6a', '#62645f'][v];
      leftWall = '#484945';
      rightWall = '#353633';
    } else if (tile.terrain === 'ford') {
      topColor = ['#8b7f60', '#817557', '#928666', '#867a5c'][v];
    } else if (tile.terrain === 'river' || tile.terrain === 'water') {
      const wave = Math.sin(time * 2.2 + tile.x * 0.9 + tile.y * 0.6) * 0.5 + 0.5;
      topColor = tile.terrain === 'water'
        ? wave > 0.5 ? '#1b4f66' : '#174559'
        : wave > 0.5 ? '#266980' : '#215f73';
    }
  } else if (biome === 'arena') {
    leftWall = '#5f5544';
    rightWall = '#473f32';
    if (tile.terrain === 'plains') {
      topColor = ['#7d8a54', '#75824d', '#84915a', '#788550'][v];
    } else if (tile.terrain === 'forest') {
      topColor = ['#587440', '#506b3a', '#5f7b45', '#546f3d'][v];
    } else if (tile.terrain === 'valley') {
      topColor = ['#86945a', '#7e8c53', '#8d9b60', '#818f56'][v];
    } else if (tile.terrain === 'hill') {
      topColor = ['#968d68', '#8c8460', '#9d946e', '#908763'][v];
      leftWall = '#6e6248';
      rightWall = '#534935';
    } else if (tile.terrain === 'rocky') {
      topColor = ['#7f7d76', '#75736c', '#86847d', '#797770'][v];
      leftWall = '#595751';
      rightWall = '#42403c';
    } else if (tile.terrain === 'ford') {
      topColor = ['#a89874', '#9e8e6a', '#af9f7a', '#a2926e'][v];
    } else if (tile.terrain === 'river' || tile.terrain === 'water') {
      const wave = Math.sin(time * 2.2 + tile.x * 0.9 + tile.y * 0.6) * 0.5 + 0.5;
      topColor = tile.terrain === 'water'
        ? wave > 0.5 ? '#215d78' : '#1d536b'
        : wave > 0.5 ? '#2e7c96' : '#287088';
    }
  } else {
    if (tile.terrain === 'plains') {
      topColor = ['#6f924f', '#698a4a', '#759654', '#6c8d4d'][v];
    } else if (tile.terrain === 'forest') {
      topColor = ['#4f6f3b', '#496736', '#54733f', '#4c6a38'][v];
    } else if (tile.terrain === 'valley') {
      topColor = ['#7c9d52', '#76954c', '#82a157', '#799950'][v];
    } else if (tile.terrain === 'hill') {
      topColor = ['#8a8f58', '#838852', '#90955d', '#868b55'][v];
      leftWall = '#6f5c41';
      rightWall = '#564631';
    } else if (tile.terrain === 'rocky') {
      topColor = ['#7c7d78', '#73746f', '#848681', '#777873'][v];
      leftWall = '#575652';
      rightWall = '#41403d';
    } else if (tile.terrain === 'ford') {
      topColor = ['#9d8e6c', '#938462', '#a39472', '#988966'][v];
      leftWall = '#6f6246';
      rightWall = '#564c35';
    } else if (tile.terrain === 'river' || tile.terrain === 'water') {
      const wave = Math.sin(time * 2.2 + tile.x * 0.9 + tile.y * 0.6) * 0.5 + 0.5;
      topColor = tile.terrain === 'water'
        ? wave > 0.5 ? '#215d78' : '#1d536b'
        : wave > 0.5 ? '#2e7c96' : '#287088';
    }
  }

  // Elevation cliff faces for hills & peaks
  if (tile.elevation > 0) {
    const depth = tile.elevation * ELEV_H + (tile.terrain === 'ford' ? 2 : 5);
    // Left face
    ctx.beginPath();
    ctx.moveTo(x - hw, y + hh);
    ctx.lineTo(x, y + TILE_H);
    ctx.lineTo(x, y + TILE_H + depth);
    ctx.lineTo(x - hw, y + hh + depth);
    ctx.closePath();
    ctx.fillStyle = leftWall;
    ctx.fill();
    // Right face
    ctx.beginPath();
    ctx.moveTo(x, y + TILE_H);
    ctx.lineTo(x + hw, y + hh);
    ctx.lineTo(x + hw, y + hh + depth);
    ctx.lineTo(x, y + TILE_H + depth);
    ctx.closePath();
    ctx.fillStyle = rightWall;
    ctx.fill();
  }

  // Top diamond
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + hw, y + hh);
  ctx.lineTo(x, y + TILE_H);
  ctx.lineTo(x - hw, y + hh);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  // Painted procedural surface grain overlay for richer terrain realism
  if (tile.terrain !== 'river' && tile.terrain !== 'water') {
    const grainKind =
      tile.terrain === 'rocky' || tile.terrain === 'ford'
        ? 'rock'
        : tile.terrain === 'forest'
        ? 'moss'
        : biome === 'desert'
        ? tile.terrain === 'valley'
          ? 'grass'
          : 'sand'
        : 'grass';
    const pat = getTerrainPattern(ctx, grainKind);
    if (pat) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = pat;
      ctx.fillRect(x - hw, y, TILE_W, TILE_H);
      ctx.restore();
    }
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // Animated water shimmer & layered caustics
  if (tile.terrain === 'river' || tile.terrain === 'water') {
    const s = Math.sin(time * 2.5 + tile.x * 1.4 - tile.y * 0.8);
    if (s > 0.35) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + hh);
      ctx.lineTo(x + 8, y + hh - 1);
      ctx.stroke();
    }
    const s2 = Math.cos(time * 1.8 - tile.x * 0.9 + tile.y * 1.1);
    if (s2 > 0.55) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - 3, y + hh + 5);
      ctx.lineTo(x + 6, y + hh + 4);
      ctx.stroke();
    }
  }

  // Ford stepping stones
  if (tile.terrain === 'ford') {
    ctx.fillStyle = '#c4baa3';
    ctx.beginPath();
    ctx.ellipse(x - 6, y + hh - 2, 4.5, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 5, y + hh + 3, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Landmarks
  if (tile.landmark) {
    const lm = tile.landmark;
    if (lm.kind === 'wildflowers') {
      ctx.fillStyle = ['#fde047', '#f8fafc', '#fb923c'][lm.variant];
      ctx.fillRect(x - 5, y + hh - 2, 2.5, 2.5);
      ctx.fillRect(x + 4, y + hh + 2, 2.5, 2.5);
      ctx.fillRect(x + 1, y + hh - 5, 2, 2);
    } else if (lm.kind === 'reeds') {
      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + hh);
      ctx.lineTo(x - 6, y + hh - 8);
      ctx.moveTo(x, y + hh + 1);
      ctx.lineTo(x + 2, y + hh - 9);
      ctx.stroke();
    } else if (lm.kind === 'boulder') {
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.ellipse(x, y + hh - 2, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.ellipse(x - 2, y + hh - 4, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (lm.kind === 'monolith') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x - 4, y + hh - 20, 8, 22);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x - 4, y + hh - 20, 3, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x - 1, y + hh - 13, 2, 6);
    } else if (lm.kind === 'ruins') {
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(x - 10, y + hh - 12, 5, 13);
      ctx.fillRect(x + 4, y + hh - 8, 5, 9);
      ctx.fillRect(x - 11, y + hh - 14, 7, 3);
    }
  }
}

function drawResource(ctx: CanvasRenderingContext2D, r: ResourceNode, x: number, y: number, time: number): void {
  const cy = y + TILE_H * 0.5;
  const pct = Math.max(0, Math.min(1, r.amount / r.maxAmount));
  if (r.kind === 'tree') {
    const sc = 0.62 + pct * 0.38;
    const sway = Math.sin(time * 1.35 + r.id * 1.7);
    const treeSprite = getSprite(r.variant === 0 ? 'pine_tree' : 'oak_tree');
    if (treeSprite) {
      ctx.save();
      ctx.translate(x, cy + 3);
      ctx.scale(sc, sc);
      // Soft elliptical ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(4, 1, r.variant === 0 ? 11 : 14, r.variant === 0 ? 5.5 : 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Gentle living wind sway anchored at tree roots
      ctx.transform(1, 0, sway * (r.variant === 0 ? 0.025 : 0.032), 1, 0, 0);
      const drawW = r.variant === 0 ? 38 : 46;
      const drawH = drawW * treeSprite.aspect;
      ctx.drawImage(treeSprite.canvas, -drawW * 0.5, -drawH + 5, drawW, drawH);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(sc, sc);
    ctx.translate(-x, -cy);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(x + 4, cy + 2, 11, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Trunk
    ctx.fillStyle = '#4e301a';
    ctx.fillRect(x - 2.6, cy - 13, 5.2, 15);
    ctx.fillStyle = '#6b4426';
    ctx.fillRect(x - 2.6, cy - 13, 2, 15);
    const sw = sway * 1.3;
    if (r.variant === 0) {
      // Multi-tiered realistic painted pine
      ctx.fillStyle = '#1b3b20';
      ctx.beginPath();
      ctx.moveTo(x + sw * 0.5, cy - 26);
      ctx.lineTo(x + 14, cy - 7);
      ctx.lineTo(x - 14, cy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#25522a';
      ctx.beginPath();
      ctx.moveTo(x + sw * 0.8, cy - 33);
      ctx.lineTo(x + 11, cy - 15);
      ctx.lineTo(x - 11, cy - 15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#387039';
      ctx.beginPath();
      ctx.moveTo(x + sw, cy - 39);
      ctx.lineTo(x + 7.5, cy - 23);
      ctx.lineTo(x - 7.5, cy - 23);
      ctx.closePath();
      ctx.fill();
      // Top-left sunlit edge highlight
      ctx.fillStyle = 'rgba(163, 217, 119, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x + sw, cy - 39);
      ctx.lineTo(x, cy - 23);
      ctx.lineTo(x - 7.5, cy - 23);
      ctx.closePath();
      ctx.fill();
    } else {
      // Oak fallback canopy
      ctx.fillStyle = '#2a552a';
      ctx.beginPath();
      ctx.arc(x + sw - 4, cy - 17, 9, 0, Math.PI * 2);
      ctx.arc(x + sw + 5, cy - 16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c8241';
      ctx.beginPath();
      ctx.arc(x + sw, cy - 22, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (r.kind === 'berries') {
    const sc = 0.66 + pct * 0.34;
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(sc, sc);
    ctx.translate(-x, -cy);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(x + 1, cy + 3, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Layered shaded foliage mound
    ctx.fillStyle = '#2d4a11';
    ctx.beginPath();
    ctx.arc(x - 5, cy - 2, 6.5, 0, Math.PI * 2);
    ctx.arc(x + 5, cy - 2, 6, 0, Math.PI * 2);
    ctx.arc(x, cy - 6, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d7c0f';
    ctx.beginPath();
    ctx.arc(x - 3, cy - 5, 4.8, 0, Math.PI * 2);
    ctx.arc(x + 3, cy - 4, 4.2, 0, Math.PI * 2);
    ctx.fill();
    // Glossy crimson berry clusters
    const dots = [
      [-5, -4],
      [-1, -7],
      [4, -5],
      [5, -1],
      [0, -2],
      [-4, 0],
    ];
    for (const [dx, dy] of dots) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x + dx, cy + dy, 1.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(x + dx - 0.5, cy + dy - 0.5, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (r.kind === 'deer') {
    const hop = Math.abs(Math.sin(time * 2 + r.id)) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, cy + 2, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.fillRect(x - 5, cy - 6 - hop, 10, 5);
    ctx.fillRect(x + 3, cy - 11 - hop, 4, 6);
    ctx.fillStyle = '#713f12';
    ctx.fillRect(x - 4, cy - 1, 1.5, 4);
    ctx.fillRect(x + 3, cy - 1, 1.5, 4);
  } else if (r.kind === 'stone') {
    const s = 0.66 + pct * 0.34;
    const stoneSprite = getSprite('stone_deposit');
    if (stoneSprite) {
      ctx.save();
      ctx.translate(x, cy + 3);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(3, 1, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      const drawW = 40;
      const drawH = drawW * stoneSprite.aspect;
      ctx.drawImage(stoneSprite.canvas, -drawW * 0.5, -drawH + 5, drawW, drawH);
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(x + 2, cy + 3, 13 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Main shaded granite mass
    ctx.fillStyle = '#4a4743';
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, cy + 3);
    ctx.lineTo(x - 9 * s, cy - 9 * s);
    ctx.lineTo(x - 1 * s, cy - 14 * s);
    ctx.lineTo(x + 9 * s, cy - 10 * s);
    ctx.lineTo(x + 13 * s, cy + 3);
    ctx.closePath();
    ctx.fill();
    // Sunlit top-left facet
    ctx.fillStyle = '#c8c4be';
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, cy - 9 * s);
    ctx.lineTo(x - 1 * s, cy - 14 * s);
    ctx.lineTo(x + 4 * s, cy - 11 * s);
    ctx.lineTo(x - 2 * s, cy - 3 * s);
    ctx.closePath();
    ctx.fill();
    // Mid-tone beveled face
    ctx.fillStyle = '#8b8780';
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, cy + 3);
    ctx.lineTo(x - 9 * s, cy - 9 * s);
    ctx.lineTo(x - 2 * s, cy - 3 * s);
    ctx.lineTo(x + 2 * s, cy + 3);
    ctx.closePath();
    ctx.fill();
    // Crack detail
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 1 * s, cy - 10 * s);
    ctx.lineTo(x + 3 * s, cy - 3 * s);
    ctx.lineTo(x + 7 * s, cy + 1);
    ctx.stroke();
  } else if (r.kind === 'gold') {
    const s = 0.66 + pct * 0.34;
    const goldSprite = getSprite('gold_mine');
    if (goldSprite) {
      ctx.save();
      ctx.translate(x, cy + 3);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(3, 1, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      const drawW = 40;
      const drawH = drawW * goldSprite.aspect;
      ctx.drawImage(goldSprite.canvas, -drawW * 0.5, -drawH + 5, drawW, drawH);
      // Subtle animated golden sparkle glint
      const glint = Math.sin(time * 3.8 + r.id * 2.1);
      if (glint > 0.62) {
        const ga = (glint - 0.62) / 0.38;
        ctx.fillStyle = `rgba(254, 249, 195, ${ga.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(5, -drawH * 0.45, 2.1 * ga, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#5c4b1e';
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, cy + 2);
    ctx.lineTo(x - 5 * s, cy - 11 * s);
    ctx.lineTo(x + 8 * s, cy - 9 * s);
    ctx.lineTo(x + 12 * s, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x - 6 * s, cy - 4 * s);
    ctx.lineTo(x - 2 * s, cy - 12 * s);
    ctx.lineTo(x + 6 * s, cy - 8 * s);
    ctx.lineTo(x + 2 * s, cy - 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x - 1, cy - 9 * s, 3, 3);
  }
}

function drawTrap(ctx: CanvasRenderingContext2D, x: number, y: number, team: Team, time: number): void {
  const cy = y + TILE_H * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, cy, 12, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28,25,23,0.75)';
  ctx.fill();
  ctx.strokeStyle = team === 'player' ? '#60a5fa' : '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.65 + Math.sin(time * 4) * 0.25;
  ctx.stroke();
  // Spikes
  ctx.fillStyle = '#cbd5e1';
  for (const dx of [-5, 0, 5]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 1.5, cy + 1);
    ctx.lineTo(x + dx, cy - 6);
    ctx.lineTo(x + dx + 1.5, cy + 1);
    ctx.fill();
  }
  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  engine: RTSEngine,
  b: Building,
  x: number,
  y: number,
  isSelected: boolean,
  time: number
): void {
  const cy = y + TILE_H * 0.5;
  const s = b.size;
  const fac = engine.getEntityFaction(b);
  const pCol = factionPrimary(fac);
  const dCol = factionDark(fac);
  const lCol = factionLight(fac);

  ctx.save();
  if (b.hitFlash > 0) ctx.filter = 'brightness(1.5)';

  // Selection diamond
  if (isSelected) {
    const rw = s * TILE_W * 0.5;
    const rh = s * TILE_H * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, cy - rh);
    ctx.lineTo(x + rw, cy);
    ctx.lineTo(x, cy + rh);
    ctx.lineTo(x - rw, cy);
    ctx.closePath();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Construction scaffolding if unbuilt
  if (!b.built) {
    const rw = s * 22;
    const rh = s * 11;
    ctx.fillStyle = 'rgba(120, 86, 48, 0.55)';
    ctx.beginPath();
    ctx.moveTo(x, cy - rh);
    ctx.lineTo(x + rw, cy);
    ctx.lineTo(x, cy + rh);
    ctx.lineTo(x - rw, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Timber posts & cross-bracing scaffolding
    const h = 10 + b.buildProgress * 22;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - rw * 0.5, cy - h, 4, h);
    ctx.fillRect(x + rw * 0.5 - 4, cy - h, 4, h);
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - rw * 0.5 + 2, cy - h + 3);
    ctx.lineTo(x + rw * 0.5 - 2, cy - 2);
    ctx.moveTo(x + rw * 0.5 - 2, cy - h + 3);
    ctx.lineTo(x - rw * 0.5 + 2, cy - 2);
    ctx.moveTo(x - rw * 0.5, cy - h * 0.55);
    ctx.lineTo(x + rw * 0.5, cy - h * 0.55);
    ctx.stroke();
    ctx.restore();
    drawHealthBar(ctx, x, cy - 28, rw * 1.1, b.buildProgress, '#fbbf24');
    ctx.save();
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(`${Math.round(b.buildProgress * 100)}%`, x + 1, cy - 32);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${Math.round(b.buildProgress * 100)}%`, x, cy - 33);
    ctx.restore();
    return;
  }

  // === WALLS & WALL ATTACHMENTS ===
  if (b.type === 'wall') {
    drawWallSegment(ctx, engine, b, x, cy, pCol, time);
    ctx.restore();
    if (isSelected || b.hp < b.maxHp) {
      drawHealthBar(ctx, x, cy - 34, 34, b.hp / b.maxHp, b.team === engine.localTeam ? '#4ade80' : '#f87171');
    }
    return;
  }

  // === FARM (rich plowed field with swaying golden wheat & fence posts) ===
  if (b.type === 'farm') {
    ctx.beginPath();
    ctx.moveTo(x, cy - 14);
    ctx.lineTo(x + 28, cy);
    ctx.lineTo(x, cy + 14);
    ctx.lineTo(x - 28, cy);
    ctx.closePath();
    ctx.fillStyle = '#5c3415';
    ctx.fill();
    ctx.strokeStyle = '#3b1f0b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rich dark soil furrows
    ctx.strokeStyle = '#3f220d';
    ctx.lineWidth = 2.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 12 + i * 3.4, cy - 6 + i * 1.9);
      ctx.lineTo(x + 8 + i * 3.4, cy + 4 + i * 1.9);
      ctx.stroke();
    }

    // Swaying golden wheat rows
    const sway = Math.sin(time * 2.1 + b.id * 0.9) * 1.3;
    for (let i = -2; i <= 2; i++) {
      const bx0 = x - 11 + i * 3.4;
      const by0 = cy - 6 + i * 1.9;
      ctx.strokeStyle = i % 2 === 0 ? '#eab308' : '#ca8a04';
      ctx.lineWidth = 1.9;
      for (let j = 0; j < 6; j++) {
        const t = j / 5;
        const wx = bx0 + t * 18;
        const wy = by0 + t * 9;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + sway, wy - 4.5);
        ctx.stroke();
      }
    }

    // Corner wooden fence posts
    ctx.fillStyle = '#784824';
    for (const [fx, fy] of [
      [0, -13],
      [26, 0],
      [0, 13],
      [-26, 0],
    ]) {
      ctx.fillRect(x + fx - 1.5, cy + fy - 5, 3, 6);
    }

    ctx.restore();
    if (isSelected || b.hp < b.maxHp) drawHealthBar(ctx, x, cy - 18, 30, b.hp / b.maxHp, '#4ade80');
    return;
  }

  // === SHADOW ===
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x + 4, cy + 5, s * 25, s * 12.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // === REALISTIC PAINTED ISOMETRIC BUILDING SPRITES ===
  const buildingSpriteKey: SpriteKey | null =
    b.type === 'town_center' ||
    b.type === 'keep' ||
    b.type === 'barracks' ||
    b.type === 'house' ||
    b.type === 'archery_range' ||
    b.type === 'stable' ||
    b.type === 'siege_workshop' ||
    b.type === 'blacksmith' ||
    b.type === 'mill' ||
    b.type === 'watchtower' ||
    b.type === 'market' ||
    b.type === 'university' ||
    b.type === 'generals_hall' ||
    b.type === 'wonder' ||
    b.type === 'lumber_mill' ||
    b.type === 'warehouse' ||
    b.type === 'healing_center' ||
    b.type === 'motivation_center'
      ? b.type
      : b.type === 'quarry' || b.type === 'gold_mine'
      ? 'mining_camp'
      : b.type === 'guard_tower' ||
        b.type === 'archer_tower' ||
        b.type === 'cannon_tower' ||
        b.type === 'beacon_tower'
      ? 'guard_tower'
      : null;
  const bSprite = buildingSpriteKey ? getSprite(buildingSpriteKey) : null;
  if (bSprite) {
    const rw = s * TILE_W * 0.5;
    const rh = s * TILE_H * 0.5;

    // Monumental radiant golden halo beneath the Royal Wonder
    if (b.type === 'wonder') {
      const glow = 0.22 + Math.sin(time * 2.2) * 0.08;
      const wg = ctx.createRadialGradient(x, cy + 2, 12, x, cy + 2, 68);
      wg.addColorStop(0, `rgba(250, 204, 21, ${(glow + 0.14).toFixed(2)})`);
      wg.addColorStop(0.55, `rgba(217, 119, 6, ${glow.toFixed(2)})`);
      wg.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(x, cy + 4, 68, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft serene emerald healing aura beneath Healing Center
    if (b.type === 'healing_center') {
      const pulse = 0.14 + Math.sin(time * 2.6 + b.id) * 0.06;
      const hg = ctx.createRadialGradient(x, cy + 2, 8, x, cy + 2, 46);
      hg.addColorStop(0, `rgba(52, 211, 153, ${(pulse + 0.1).toFixed(2)})`);
      hg.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(x, cy + 3, 46, 23, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm golden inspiration aura beneath Motivation Center
    if (b.type === 'motivation_center') {
      const pulse = 0.16 + Math.sin(time * 2.4 + b.id) * 0.06;
      const mg = ctx.createRadialGradient(x, cy + 2, 8, x, cy + 2, 48);
      mg.addColorStop(0, `rgba(250, 204, 21, ${(pulse + 0.1).toFixed(2)})`);
      mg.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(x, cy + 3, 48, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle faction-colored ground foundation rim so team ownership reads immediately
    ctx.beginPath();
    ctx.moveTo(x, cy - rh + 2);
    ctx.lineTo(x + rw - 2, cy + 2);
    ctx.lineTo(x, cy + rh + 2);
    ctx.lineTo(x - rw + 2, cy + 2);
    ctx.closePath();
    ctx.strokeStyle = b.type === 'wonder' || b.type === 'motivation_center' ? '#facc15' : b.type === 'healing_center' ? '#34d399' : pCol;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtle pulsing sky glow beneath actively training buildings
    if (b.queue.length > 0) {
      const pulse = 0.16 + Math.sin(time * 5 + b.id) * 0.08;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(x, cy + 3, s * 24, s * 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawW =
      b.type === 'wonder'
        ? 136
        : b.type === 'keep'
        ? 112
        : b.type === 'university' || b.type === 'market' || b.type === 'generals_hall'
        ? 108
        : b.type === 'town_center'
        ? 106
        : b.type === 'barracks' || b.type === 'archery_range' || b.type === 'stable' || b.type === 'siege_workshop' || b.type === 'healing_center'
        ? 100
        : b.type === 'motivation_center'
        ? 86
        : b.type === 'blacksmith' || b.type === 'lumber_mill' || b.type === 'quarry' || b.type === 'gold_mine' || b.type === 'warehouse'
        ? 78
        : b.type === 'mill'
        ? 60
        : b.type === 'guard_tower' || b.type === 'archer_tower' || b.type === 'cannon_tower' || b.type === 'beacon_tower'
        ? 56
        : b.type === 'watchtower'
        ? 54
        : 66;
    const drawH = drawW * bSprite.aspect;
    const bottomAnchorY = cy + (s === 2 ? 22 : 12);
    ctx.drawImage(bSprite.canvas, x - drawW * 0.5, bottomAnchorY - drawH, drawW, drawH);

    // Gold Mine camp: shimmering gold nuggets accent inside mine cart
    if (b.type === 'gold_mine') {
      const gx = x + drawW * 0.17;
      const gy = bottomAnchorY - drawH * 0.25;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(gx - 3, gy, 3.2, 0, Math.PI * 2);
      ctx.arc(gx + 2, gy - 2, 2.8, 0, Math.PI * 2);
      ctx.arc(gx + 6, gy + 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
      const glint = Math.sin(time * 4.2 + b.id);
      if (glint > 0.55) {
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(gx + 1, gy - 2, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Motivation Center: subtle gleaming dome sparkle
    if (b.type === 'motivation_center') {
      const glint = Math.sin(time * 2.5 + b.id) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(254, 249, 195, ${(0.35 + glint * 0.5).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x - 4, bottomAnchorY - drawH + 34, 2.4 + glint * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Beacon Tower: live blazing signal fire brazier & warm halo on top battlement
    if (b.type === 'beacon_tower') {
      const bx = x;
      const by = bottomAnchorY - drawH + 14;
      const flick = 0.8 + Math.sin(time * 9 + b.id) * 0.2;
      const fg = ctx.createRadialGradient(bx, by - 4, 2, bx, by - 4, 26 * flick);
      fg.addColorStop(0, `rgba(254, 240, 138, ${(0.55 * flick).toFixed(2)})`);
      fg.addColorStop(0.45, `rgba(249, 115, 22, ${(0.32 * flick).toFixed(2)})`);
      fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by - 4, 26 * flick, 0, Math.PI * 2);
      ctx.fill();
      // Iron brazier bowl
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(bx - 7, by - 2, 14, 5);
      // Animated flames
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - 2);
      ctx.lineTo(bx - 1 + Math.sin(time * 12) * 1.5, by - 17 * flick);
      ctx.lineTo(bx + 6, by - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(bx - 3, by - 2);
      ctx.lineTo(bx + Math.cos(time * 14) * 1, by - 12 * flick);
      ctx.lineTo(bx + 3, by - 2);
      ctx.closePath();
      ctx.fill();
    }

    // Cannon Tower: heavy iron bombard barrel mounted on parapet
    if (b.type === 'cannon_tower') {
      const cx0 = x + 3;
      const cy0 = bottomAnchorY - drawH + 20;
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(cx0 - 6, cy0 - 3, 22, 6);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(cx0 + 13, cy0 - 4, 3, 8);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx0 - 4, cy0 - 4, 4, 8);
    }

    // Generals Hall: flickering corner fire braziers
    if (b.type === 'generals_hall') {
      const flick = 0.72 + Math.sin(time * 10 + b.id) * 0.22;
      for (const [bxOff, byOff] of [
        [-drawW * 0.34, -drawH * 0.26],
        [drawW * 0.08, -drawH * 0.14],
      ]) {
        const bx = x + bxOff;
        const by = bottomAnchorY + byOff;
        const bg = ctx.createRadialGradient(bx, by, 1, bx, by, 12 * flick);
        bg.addColorStop(0, `rgba(254, 240, 138, ${(0.55 * flick).toFixed(2)})`);
        bg.addColorStop(0.5, `rgba(249, 115, 22, ${(0.28 * flick).toFixed(2)})`);
        bg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 12 * flick, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // University: subtle sunlit glint on brass astronomical dome
    if (b.type === 'university') {
      const glint = Math.sin(time * 2.6 + b.id * 1.3);
      if (glint > 0.5) {
        const ga = (glint - 0.5) / 0.5;
        ctx.fillStyle = `rgba(254, 249, 195, ${(ga * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x + drawW * 0.01, bottomAnchorY - drawH + 14, 3.2 * ga, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Royal Wonder: shimmering golden crown sparkle on central dome
    if (b.type === 'wonder') {
      const glint = Math.sin(time * 2.1) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(254, 249, 195, ${(0.45 + glint * 0.5).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x - 6, bottomAnchorY - drawH + 46, 3.5 + glint * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live spinning wooden & canvas sails on the Windmill hub
    if (b.type === 'mill') {
      const hubX = x - drawW * 0.19;
      const hubY = bottomAnchorY - drawH * 0.56;
      const sailLen = 28;
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.scale(0.68, 1); // Isometric foreshortening to match tower face angle
      ctx.rotate(time * 1.15 + b.id);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        // Main wooden spar
        ctx.strokeStyle = '#5c3a21';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sailLen, 0);
        ctx.stroke();
        // Cream cloth lattice sail
        ctx.fillStyle = 'rgba(245, 235, 210, 0.88)';
        ctx.strokeStyle = '#78502b';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.rect(6, 1, sailLen - 7, 7.5);
        ctx.fill();
        ctx.stroke();
        // Lattice ribs
        ctx.beginPath();
        ctx.moveTo(13, 1);
        ctx.lineTo(13, 8.5);
        ctx.moveTo(20, 1);
        ctx.lineTo(20, 8.5);
        ctx.stroke();
      }
      // Hub iron cap
      ctx.fillStyle = '#3b2414';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Flickering warm ember glow inside the Blacksmith forge hearth
    if (b.type === 'blacksmith') {
      const fx = x + drawW * 0.08;
      const fy = bottomAnchorY - drawH * 0.29;
      const flick = 0.72 + Math.sin(time * 11 + b.id * 1.9) * 0.22;
      const grad = ctx.createRadialGradient(fx, fy, 1, fx, fy, 13 * flick);
      grad.addColorStop(0, `rgba(255, 214, 102, ${(0.55 * flick).toFixed(2)})`);
      grad.addColorStop(0.55, `rgba(249, 115, 22, ${(0.28 * flick).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, 13 * flick, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated rising chimney smoke wisps for cozy living towns
    if (
      b.type === 'house' ||
      b.type === 'barracks' ||
      b.type === 'blacksmith' ||
      b.type === 'siege_workshop' ||
      b.type === 'archery_range' ||
      b.type === 'generals_hall'
    ) {
      const smokeX =
        b.type === 'house'
          ? x - 11
          : b.type === 'blacksmith'
          ? x + drawW * 0.1
          : b.type === 'siege_workshop'
          ? x + 4
          : b.type === 'generals_hall'
          ? x
          : x + 6;
      const smokeY =
        b.type === 'house'
          ? bottomAnchorY - drawH + 10
          : b.type === 'blacksmith'
          ? bottomAnchorY - drawH + 6
          : bottomAnchorY - drawH + 14;
      const count = b.type === 'blacksmith' ? 4 : 3;
      const maxRise = b.type === 'blacksmith' ? 28 : 20;
      for (let i = 0; i < count; i++) {
        const ph = (time * 0.55 + b.id * 0.37 + i * (1 / count)) % 1;
        const sx = smokeX + Math.sin(ph * 5 + b.id) * 4 + ph * 8;
        const sy = smokeY - ph * maxRise;
        const rad = (b.type === 'blacksmith' ? 3.2 : 2.6) + ph * 4.8;
        const alpha = (1 - ph) * (b.type === 'blacksmith' ? 0.42 : 0.34);
        ctx.fillStyle =
          b.type === 'blacksmith'
            ? `rgba(148, 163, 184, ${alpha.toFixed(2)})`
            : `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dynamic faction-colored waving banner pennant
    if (b.type !== 'mill' && b.type !== 'beacon_tower' && b.type !== 'wonder') {
      const flagX = x + (s === 2 ? drawW * 0.24 : drawW * 0.18);
      const flagBaseY =
        bottomAnchorY -
        drawH +
        (b.type === 'keep'
          ? 28
          : b.type === 'town_center'
          ? 26
          : b.type === 'guard_tower' || b.type === 'archer_tower' || b.type === 'cannon_tower' || b.type === 'watchtower'
          ? 6
          : 18);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(flagX, flagBaseY + 18);
      ctx.lineTo(flagX, flagBaseY);
      ctx.stroke();
      const wave = Math.sin(time * 5.2 + b.id) * 2.2;
      ctx.fillStyle = pCol;
      ctx.beginPath();
      ctx.moveTo(flagX, flagBaseY);
      ctx.lineTo(flagX + 14, flagBaseY + 2 + wave * 0.6);
      ctx.lineTo(flagX + 11, flagBaseY + 6 + wave * 0.4);
      ctx.lineTo(flagX + 14, flagBaseY + 9 + wave * 0.8);
      ctx.lineTo(flagX, flagBaseY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Level indicator pips
    if (b.level > 1) {
      for (let i = 0; i < b.level - 1; i++) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x - 14 + i * 7, cy + rh - 5, 5, 4);
      }
    }

    // Production progress bar
    if (b.queue.length > 0) {
      const q = b.queue[0];
      drawHealthBar(ctx, x, cy + rh + 4, s * 22, q.progress / q.totalTime, '#38bdf8');
    }

    ctx.restore();
    if (isSelected || b.hp < b.maxHp) {
      const barY = bottomAnchorY - drawH - 8;
      const myFac = engine.localFaction || engine.localTeam;
      const hpCol =
        b.team === engine.localTeam ? (fac === myFac ? '#4ade80' : '#2dd4bf') : fac === 'enemy2' ? '#fb923c' : '#f87171';
      drawHealthBar(ctx, x, barY, s === 2 ? 52 : 36, b.hp / b.maxHp, hpCol);
    }
    return;
  }

  const isTower =
    b.type === 'guard_tower' ||
    b.type === 'watchtower' ||
    b.type === 'archer_tower' ||
    b.type === 'cannon_tower' ||
    b.type === 'beacon_tower';

  if (isTower) {
    const th = b.type === 'watchtower' ? 40 : b.type === 'cannon_tower' ? 50 : 48;
    const tw = b.type === 'watchtower' ? 12 : 16;
    // Tower body
    ctx.fillStyle = b.type === 'watchtower' ? '#92673d' : '#a8a29e';
    ctx.fillRect(x - tw, cy - th, tw * 2, th + 2);
    ctx.fillStyle = b.type === 'watchtower' ? '#78502b' : '#78716c';
    ctx.fillRect(x, cy - th, tw, th + 2);
    // Battlements
    ctx.fillStyle = '#57534e';
    ctx.fillRect(x - tw - 2, cy - th - 5, tw * 2 + 4, 6);
    // Team roof / top detail
    if (b.type === 'beacon_tower') {
      // Glowing fire beacon
      const flick = Math.sin(time * 9 + b.id) * 2;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(x, cy - th - 10 + flick * 0.4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x, cy - th - 11 + flick * 0.4, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'cannon_tower') {
      ctx.fillStyle = dCol;
      ctx.fillRect(x - tw, cy - th - 11, tw * 2, 7);
      // Iron cannon barrel
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(x + 2, cy - th - 6, 16, 5);
    } else {
      ctx.fillStyle = pCol;
      ctx.beginPath();
      ctx.moveTo(x, cy - th - 18);
      ctx.lineTo(x + tw + 4, cy - th - 4);
      ctx.lineTo(x - tw - 4, cy - th - 4);
      ctx.closePath();
      ctx.fill();
    }
    // Arrow slit window
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(x - 2, cy - th + 12, 4, 10);
  } else {
    // General buildings with distinct silhouettes
    const bw = s === 2 ? 32 : 19;
    const bh = b.type === 'keep' ? 52 : b.type === 'town_center' ? 38 : b.type === 'generals_hall' ? 40 : s === 2 ? 28 : 22;

    const stoneMain =
      b.type === 'keep' ||
      b.type === 'town_center' ||
      b.type === 'generals_hall' ||
      b.type === 'university' ||
      b.type === 'quarry' ||
      b.type === 'gold_mine';

    // Walls
    ctx.fillStyle = stoneMain ? '#d6d3d1' : '#c7b08a';
    ctx.fillRect(x - bw, cy - bh, bw * 2, bh + 4);
    ctx.fillStyle = stoneMain ? '#a8a29e' : '#9c835c';
    ctx.fillRect(x, cy - bh, bw, bh + 4);

    // Roof
    if (b.type === 'wonder') {
      // Monumental Golden Royal Wonder Dome
      ctx.fillStyle = '#d4a94d';
      ctx.fillRect(x - bw - 4, cy - bh - 12, bw * 2 + 8, 12);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x, cy - bh - 12, bw * 0.72, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - bw * 0.72 - 30);
      ctx.lineTo(x + 6, cy - bh - bw * 0.72 - 10);
      ctx.lineTo(x - 6, cy - bh - bw * 0.72 - 10);
      ctx.closePath();
      ctx.fill();
    } else if (b.type === 'keep') {
      ctx.fillStyle = '#78716c';
      ctx.fillRect(x - bw - 3, cy - bh - 7, bw * 2 + 6, 9);
      // Four corner turrets
      for (const tx of [-bw, bw - 10]) {
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(x + tx, cy - bh - 24, 10, 20);
        ctx.fillStyle = pCol;
        ctx.beginPath();
        ctx.moveTo(x + tx + 5, cy - bh - 34);
        ctx.lineTo(x + tx + 11, cy - bh - 24);
        ctx.lineTo(x + tx - 1, cy - bh - 24);
        ctx.closePath();
        ctx.fill();
      }
    } else if (b.type === 'mill') {
      // Conical roof + spinning windmill blades
      ctx.fillStyle = pCol;
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - 16);
      ctx.lineTo(x + bw + 3, cy - bh + 2);
      ctx.lineTo(x - bw - 3, cy - bh + 2);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.translate(x, cy - bh - 4);
      ctx.rotate(time * 1.4 + b.id);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.restore();
    } else if (b.type === 'healing_center') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - 13);
      ctx.lineTo(x + bw + 3, cy - bh + 2);
      ctx.lineTo(x - bw - 3, cy - bh + 2);
      ctx.closePath();
      ctx.fill();
      // Healing cross emblem
      ctx.fillStyle = '#10b981';
      ctx.fillRect(x - 2, cy - bh + 6, 4, 12);
      ctx.fillRect(x - 6, cy - bh + 10, 12, 4);
    } else if (b.type === 'generals_hall') {
      ctx.fillStyle = dCol;
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - 20);
      ctx.lineTo(x + bw + 4, cy - bh + 2);
      ctx.lineTo(x - bw - 4, cy - bh + 2);
      ctx.closePath();
      ctx.fill();
      // Gold crest star
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, cy - bh - 5, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'motivation_center') {
      ctx.fillStyle = '#d4a94d';
      ctx.beginPath();
      ctx.arc(x, cy - bh, bw * 0.78, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x, cy - bh - 16, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = b.type === 'gold_mine' ? '#b45309' : b.type === 'quarry' ? '#57534e' : b.type === 'blacksmith' ? '#3f3f46' : pCol;
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - 15);
      ctx.lineTo(x + bw + 4, cy - bh + 2);
      ctx.lineTo(x - bw - 4, cy - bh + 2);
      ctx.closePath();
      ctx.fill();
      // Subtle highlight edge
      ctx.fillStyle = lCol;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(x, cy - bh - 15);
      ctx.lineTo(x - bw - 4, cy - bh + 2);
      ctx.lineTo(x, cy - bh + 2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Door / gate arch
    ctx.fillStyle = '#292524';
    ctx.fillRect(x - 5, cy - 8, 10, 12);

    // Team banner flagpole for major structures
    if (s === 2 || b.type === 'motivation_center' || b.type === 'healing_center') {
      const fx = x + bw - 6;
      const fy = cy - bh - 22;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, cy - bh);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.fillStyle = pCol;
      ctx.fillRect(fx, fy, 11 + Math.sin(time * 5 + b.id) * 1.5, 7);
    }

    // Level indicator pips
    if (b.level > 1) {
      for (let i = 0; i < b.level - 1; i++) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x - bw + 2 + i * 7, cy - 2, 5, 4);
      }
    }

    // Production progress bar
    if (b.queue.length > 0) {
      const q = b.queue[0];
      drawHealthBar(ctx, x, cy + 12, bw * 1.2, q.progress / q.totalTime, '#38bdf8');
    }
  }

  ctx.restore();

  if (isSelected || b.hp < b.maxHp) {
    const barY = cy - (b.type === 'keep' ? 88 : isTower ? 68 : b.size === 2 ? 62 : 44);
    const myFac = engine.localFaction || engine.localTeam;
    const hpCol = b.team === engine.localTeam ? (fac === myFac ? '#4ade80' : '#2dd4bf') : fac === 'enemy2' ? '#fb923c' : '#f87171';
    drawHealthBar(ctx, x, barY, b.size === 2 ? 48 : 34, b.hp / b.maxHp, hpCol);
  }
}

function drawWallSegment(
  ctx: CanvasRenderingContext2D,
  engine: RTSEngine,
  b: Building,
  x: number,
  cy: number,
  pCol: string,
  time: number
): void {
  const conn = engine.getWallConnections(b);
  const hw = TILE_W * 0.27;
  const hh = TILE_H * 0.27;
  const wallH = 22 + (b.level - 1) * 4;

  // Base shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, cy + 3, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawWallBlock = (ox: number, oy: number, w: number, h: number) => {
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(x + ox - w * 0.5, cy + oy - h, w, h);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(x + ox, cy + oy - h, w * 0.5, h);
    // Top cap
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(x + ox - w * 0.5, cy + oy - h - 3, w, 4);
  };

  // Connective arms to adjacent wall tiles (auto-connecting corners & junctions!)
  if (conn.n) drawWallBlock(hw * 0.5, -hh * 0.5, 16, wallH);
  if (conn.s) drawWallBlock(-hw * 0.5, hh * 0.5, 16, wallH);
  if (conn.e) drawWallBlock(hw * 0.5, hh * 0.5, 16, wallH);
  if (conn.w) drawWallBlock(-hw * 0.5, -hh * 0.5, 16, wallH);

  // Central pillar
  drawWallBlock(0, 0, 22, wallH + 2);

  // Battlement crenels
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(x - 10, cy - wallH - 7, 5, 4);
  ctx.fillRect(x - 2, cy - wallH - 7, 5, 4);
  ctx.fillRect(x + 6, cy - wallH - 7, 5, 4);

  // Wall Attachments mounted directly ON the wall segment
  if (b.attachment === 'gate') {
    if (b.gateOpen) {
      // Open archway revealing clear passage
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(x, cy - 12, 8, Math.PI, 0);
      ctx.lineTo(x + 8, cy + 2);
      ctx.lineTo(x - 8, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Closed wooden portcullis gate
      ctx.fillStyle = '#713f12';
      ctx.fillRect(x - 9, cy - 18, 18, 20);
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.2;
      for (const gx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(x + gx, cy - 18);
        ctx.lineTo(x + gx, cy + 2);
        ctx.stroke();
      }
      ctx.fillStyle = pCol;
      ctx.fillRect(x - 3, cy - wallH - 2, 6, 4);
    }
  } else if (b.attachment === 'arrow_slit') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 2, cy - 17, 4, 11);
    ctx.fillRect(x - 6, cy - 12, 12, 2.5);
  } else if (b.attachment === 'wall_ballista') {
    // Heavy mounted torsion ballista on wall top
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 9, cy - wallH - 12, 18, 5);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, cy - wallH - 13);
    ctx.lineTo(x + 10, cy - wallH - 7);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 1, cy - wallH - 16, 2, 10);
  } else if (b.attachment === 'guard_walkway') {
    // Reinforced timber parapet walkway + team shield
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 13, cy - wallH - 8, 26, 6);
    ctx.fillStyle = pCol;
    ctx.fillRect(x - 4, cy - wallH - 9, 8, 8);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 4, cy - wallH - 9, 8, 8);
  } else if (b.attachment === 'boiling_oil') {
    // Iron cauldron pouring glowing orange embers
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(x, cy - wallH - 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    const glow = Math.sin(time * 7 + b.id) * 1.2;
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(x, cy - wallH - 11 + glow * 0.3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x - 1.5, cy - wallH - 14 + glow * 0.3, 3, 3);
  }
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  x: number,
  y: number,
  isSelected: boolean,
  time: number,
  localFaction: FactionId
): void {
  const localTeam: Team = localFaction === 'player' || localFaction === 'ally' ? 'player' : 'enemy';
  const bob = Math.sin(u.animTime) * 1.2;
  const uFac = u.faction || u.team;
  const pCol = u.generalId ? GENERALS[u.generalId].color : factionPrimary(uFac);
  const armorCol = u.team === 'player' ? '#cbd5e1' : '#a8a29e';
  const isCav =
    UNITS[u.type].category === 'cavalry' ||
    u.type === 'scout' ||
    u.type === 'mangudai';
  const isElephant = u.type === 'war_elephant';
  const isSiege = UNITS[u.type].category === 'siege';

  ctx.save();
  if (u.hitFlash > 0) ctx.filter = 'brightness(1.65)';

  // Idle player worker pulsing amber indicator ring
  if (
    uFac === localFaction &&
    u.type === 'worker' &&
    !u.buildTargetId &&
    !u.targetEntityId &&
    u.targetX === undefined &&
    u.carryAmount === 0
  ) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + u.id);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 9 + pulse * 4, 4.5 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.5})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Auto-Scout active cyan compass ring
  if (u.type === 'scout' && u.autoScout) {
    const sp = 0.5 + 0.5 * Math.sin(time * 5 + u.id);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 11 + sp * 3, 5.5 + sp * 1.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // Selection ring
  if (isSelected) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, isSiege ? 16 : 10, isSiege ? 8 : 5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Shield Wall fortified phalanx ring
  if (
    u.shieldWall &&
    (UNITS[u.type].category === 'infantry' ||
      u.type === 'large_shield_bearer' ||
      u.type === 'spearman' ||
      u.type === 'teutonic_knight' ||
      u.type === 'templar')
  ) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 12.5, 6.2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // General gold ring + active ability halo under feet
  if (u.generalId) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = GENERALS[u.generalId].color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    if ((u.abilityActiveTimer || 0) > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 8);
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 18 + pulse * 6, 9 + pulse * 3, 0, 0, Math.PI * 2);
      ctx.strokeStyle = GENERALS[u.generalId].ability.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  // === REALISTIC PAINTED UNIT SPRITES + RICH PROCEDURAL ANIMATIONS ===
  const unitSpriteKey = unitSpriteKeyForType(u.type);
  const uSprite = unitSpriteKey ? getSprite(unitSpriteKey) : null;

  // Static fallback shadow (painted sprites render their own dynamic reacting shadow)
  if (!uSprite) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, isSiege ? 13 : isCav ? 9 : 6, isSiege ? 6 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (uSprite) {
    const isTower = u.type === 'siege_tower';
    const isRam = u.type === 'battering_ram';
    const isTradeCart = u.type === 'trade_cart';
    const isTall = isTower || isElephant;
    // Crisp faction color ring under feet so team allegiance reads clearly
    if (!u.generalId) {
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 1.5,
        isElephant ? 16 : isSiege || isTradeCart ? 14 : isCav ? 10 : 7,
        isElephant ? 8 : isSiege || isTradeCart ? 7 : isCav ? 5 : 3.6,
        0,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = pCol;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = isElephant ? 2.2 : 1.9;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Isometric screen-space facing direction with smooth turning pivot
    const speed = Math.hypot(u.vx, u.vy);
    const isMoving = speed > 0.08;
    const screenDirX = isMoving ? u.vx - u.vy : Math.cos(u.facing) - Math.sin(u.facing);
    const targetFlipX = screenDirX < -0.05 ? -1 : 1;
    const smoothedFlip = unitFlipCache.get(u.id) ?? targetFlipX;
    const rawFlipX = smoothedFlip >= 0 ? 1 : -1;
    const turnScaleMag = Math.max(0.28, Math.abs(smoothedFlip));
    // trade_cart sprite was drawn facing left, so invert its flip to match travel direction
    const flipSign = isTradeCart ? -rawFlipX : rawFlipX;

    // Locomotion kinematics: stride bounce, forward charge lean, squash & stretch
    const strideFreq = isElephant ? 2.2 : isTradeCart ? 2.8 : isSiege ? 2.4 : isCav ? 5.6 : 4.2;
    const stepPhase = u.animTime * strideFreq * 0.55;
    const sinStep = Math.sin(stepPhase);
    const absStep = Math.abs(sinStep);
    const walkBounce = isMoving
      ? isSiege || isTradeCart
        ? absStep * 1.15
        : absStep * (isElephant ? 2.4 : isCav ? 4.4 : 2.9)
      : 0;
    // Squash on foot contact (absStep ~ 0), stretch slightly near mid-stride peak
    const squashFactor = isMoving && !isSiege && !isTradeCart ? (absStep - 0.5) * (isElephant ? 0.045 : 0.065) : 0;
    const moveLean = isMoving && !isSiege && !isTradeCart ? (isCav ? 0.075 : isElephant ? 0.025 : 0.055) : 0;
    const walkTilt = isMoving
      ? isSiege || isTradeCart
        ? Math.sin(stepPhase * 1.8) * 0.032
        : moveLean + Math.cos(stepPhase) * (isElephant ? 0.038 : isCav ? 0.085 : 0.065)
      : 0;
    const idleBreath = !isMoving && !isSiege && !isTradeCart ? Math.sin(time * 2.6 + u.id * 1.37) * (isElephant ? 0.018 : 0.028) : 0;

    // Worker rhythmic gathering / building swing
    const isWorking =
      u.type === 'worker' &&
      !isMoving &&
      u.attackCooldown <= 0.45 &&
      Boolean(u.buildTargetId || (u.targetEntityId && u.carryAmount < 20));
    const workWave = isWorking ? Math.sin(time * 10.5 + u.id) : 0;
    const workStrike = isWorking && workWave > 0.72;
    const workTilt = isWorking ? workWave * 0.14 : 0;
    const workLungeX = isWorking ? Math.max(0, workWave) * 2.8 * rawFlipX : 0;

    // Attack lunge (melee & battering ram) or firing recoil (ranged & catapult)
    const atkActive = u.attackCooldown > 0.45 ? Math.min(1, (u.attackCooldown - 0.45) * 1.9) : 0;
    const isRecoilUnit =
      u.type === 'archer' ||
      u.type === 'crossbowman' ||
      u.type === 'longbowman' ||
      u.type === 'chukonu' ||
      u.type === 'mangudai' ||
      u.type === 'janissary' ||
      (isSiege && !isRam);
    const isThrustUnit =
      u.type === 'spearman' || u.type === 'cataphract' || u.type === 'camel_lancer' || u.type === 'almogavar';
    const lungeX = atkActive * (isRecoilUnit ? -2.8 : isRam ? 7.2 : isElephant ? 5.8 : isThrustUnit ? 5.4 : 4.8) * rawFlipX;
    const atkTilt = atkActive * (isRecoilUnit ? -0.11 : isRam ? 0.08 : isElephant ? 0.09 : isThrustUnit ? 0.11 : 0.22);

    // Hit-reaction knockback & micro-tremble
    const hitShake = u.hitFlash > 0 ? Math.sin(time * 55 + u.id) * 1.6 * u.hitFlash * 2 : 0;
    const hitKnockX = u.hitFlash > 0 ? -rawFlipX * 1.8 * Math.min(1, u.hitFlash * 4) + hitShake : 0;

    const baseH = unitBaseHeight(u.type, isCav);
    const drawH = baseH * (u.generalId ? 1.15 : 1);
    const drawW = drawH / uSprite.aspect;

    // Moving dust trail puffs behind cavalry, elephants, trade carts, and siege engines
    if (isMoving && (isCav || isElephant || isSiege || isTradeCart)) {
      const puffCount = isElephant || isSiege ? 2 : 1;
      for (let pi = 0; pi < puffCount; pi++) {
        const pt = (u.animTime * 0.95 + pi * 0.5 + (u.id % 7) * 0.13) % 1;
        const px = x - rawFlipX * (7 + pt * (isElephant ? 18 : 13)) + (pi - 0.5) * 3;
        const py = y + 1.5 - pt * 6;
        const pr = (isElephant ? 4.5 : 3.2) + pt * (isElephant ? 6.5 : 4.2);
        ctx.save();
        ctx.globalAlpha = 0.26 * (1 - pt);
        ctx.fillStyle = '#d6c7a1';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Elephant heavy footfall shock ripple
    if (isMoving && isElephant && absStep < 0.28) {
      const rt = absStep / 0.28;
      ctx.save();
      ctx.strokeStyle = `rgba(214, 199, 161, ${0.42 * (1 - rt)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x + rawFlipX * 5, y + 2, 10 + rt * 13, 4.5 + rt * 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ambient emerald healing pulse ripple around Medics
    if (u.type === 'medic') {
      const ht = (time * 0.75 + u.id * 0.31) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(16, 185, 129, ${0.32 * (1 - ht)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 9 + ht * 16, 4.5 + ht * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic shadow slightly reacts to vertical bounce and lunge
    const shScale = Math.max(0.76, 1 - walkBounce * 0.045);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.14, 0.25 - walkBounce * 0.025)})`;
    ctx.beginPath();
    ctx.ellipse(
      x + (lungeX + hitKnockX) * 0.55,
      y + 2.2,
      (isElephant ? 16 : isSiege || isTradeCart ? 14 : isCav ? 9.5 : 6.5) * shScale,
      (isElephant ? 7.5 : isSiege || isTradeCart ? 6 : 3.6) * shScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    const scaleX = flipSign * turnScaleMag * (1 - idleBreath * 0.45 - squashFactor * 0.85);
    const scaleY = 1 + idleBreath + squashFactor;

    ctx.save();
    ctx.translate(x + lungeX + workLungeX + hitKnockX, y + 2 - walkBounce);
    ctx.rotate((walkTilt + atkTilt + workTilt) * rawFlipX);
    ctx.scale(scaleX, scaleY);
    ctx.drawImage(uSprite.canvas, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();

    // === Combat & Work Weapon Effects ===
    // 1. Melee slash arc or piercing thrust gleam
    if (atkActive > 0.28 && !isRecoilUnit && !isRam && u.type !== 'worker' && u.type !== 'medic' && u.type !== 'monk') {
      const fxX = x + rawFlipX * (isElephant ? 17 : isCav ? 14 : 11);
      const fxY = y - (isElephant ? 22 : isCav ? 20 : 15) - walkBounce;
      ctx.save();
      ctx.globalAlpha = Math.min(0.88, atkActive * 1.1);
      if (isThrustUnit) {
        const len = 11 + atkActive * 9;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fxX - rawFlipX * 5, fxY + 2);
        ctx.lineTo(fxX + rawFlipX * len, fxY - 3);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(fxX + rawFlipX * len, fxY - 3, 2.2 * atkActive, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2.4 * atkActive;
        ctx.beginPath();
        if (rawFlipX > 0) {
          ctx.arc(fxX - 6, fxY, isElephant ? 14 : 10, -Math.PI * 0.55, Math.PI * 0.35);
        } else {
          ctx.arc(fxX + 6, fxY, isElephant ? 14 : 10, Math.PI * 0.65, Math.PI * 1.55);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Battering ram impact shockwave puff
    if (isRam && atkActive > 0.4) {
      const rx = x + rawFlipX * 18;
      const ry = y - 10;
      const rRad = 5 + (1 - atkActive) * 14;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${atkActive * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(214, 199, 161, ${atkActive * 0.4})`;
      ctx.beginPath();
      ctx.arc(rx, ry, rRad * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Ranged bow/bolt release glint
    if (isRecoilUnit && !isSiege && u.type !== 'janissary' && atkActive > 0.62) {
      const rx = x + rawFlipX * (isCav ? 15 : 12);
      const ry = y - (isCav ? 22 : 17) - walkBounce;
      ctx.save();
      ctx.strokeStyle = `rgba(254, 249, 195, ${atkActive})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx - rawFlipX * 3, ry);
      ctx.lineTo(rx + rawFlipX * 11, ry - 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Catapult firing dust burst at wheels
    if (u.type === 'catapult' && atkActive > 0.45) {
      ctx.save();
      ctx.fillStyle = `rgba(214, 199, 161, ${atkActive * 0.45})`;
      ctx.beginPath();
      ctx.arc(x - rawFlipX * 9, y - 1, 4 + (1 - atkActive) * 9, 0, Math.PI * 2);
      ctx.arc(x + rawFlipX * 8, y - 1, 3.5 + (1 - atkActive) * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Worker gathering / building spark or wood-chip burst
    if (workStrike) {
      const wx = x + rawFlipX * 10;
      const wy = y - 12;
      ctx.save();
      ctx.fillStyle = u.buildTargetId ? '#fde047' : '#d6b48a';
      for (let si = -1; si <= 1; si++) {
        ctx.beginPath();
        ctx.arc(wx + rawFlipX * (si * 2.5 + 2), wy - Math.abs(si) * 2.5 - (workWave - 0.72) * 14, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Gunpowder muzzle flash + rising curling smoke when Janissary fires
    if (u.type === 'janissary' && atkActive > 0.2) {
      const fx = x + 15 * rawFlipX;
      const fy = y - 19 - walkBounce;
      if (atkActive > 0.55) {
        ctx.save();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.4 * atkActive, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 146, 60, 0.75)';
        ctx.beginPath();
        ctx.arc(fx + 2.5 * rawFlipX, fy, 2.8 * atkActive, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const smokeLift = (1 - atkActive) * 14;
      ctx.save();
      ctx.fillStyle = `rgba(226, 232, 240, ${Math.min(0.55, atkActive * 0.65)})`;
      ctx.beginPath();
      ctx.arc(fx + rawFlipX * (3 + smokeLift * 0.35), fy - smokeLift, 3.2 + smokeLift * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Carrying resource bundle indicator for Workers
    if (u.type === 'worker' && u.carryAmount > 0 && u.carryResource) {
      ctx.fillStyle =
        u.carryResource === 'gold'
          ? '#facc15'
          : u.carryResource === 'stone'
          ? '#d6d3d1'
          : u.carryResource === 'wood'
          ? '#92400e'
          : '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 7 * rawFlipX, y - 13 - walkBounce, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Trade Cart returning-with-gold shimmer badge
    if (isTradeCart && u.tradeReturning) {
      const pulse = 0.72 + 0.28 * Math.sin(time * 5 + u.id);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x, y - drawH - 1 - walkBounce, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Subtle emerald healing cross badge beside Medics / Monks
    if (u.type === 'medic') {
      const pulse = 0.72 + 0.28 * Math.sin(time * 4 + u.id);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#10b981';
      ctx.fillRect(x + 8.5 * rawFlipX - 1, y - 24 - walkBounce, 2, 6);
      ctx.fillRect(x + 8.5 * rawFlipX - 3, y - 22 - walkBounce, 6, 2);
      ctx.restore();
    }

    // Siege tower passenger count badge
    if (isTower && u.passengers.length > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${u.passengers.length}`, x, y - drawH - 3);
    }

    // Commanding banner waving beside Generals
    if (u.generalId) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y - 2);
      ctx.lineTo(x + 8, y - 38);
      ctx.stroke();
      ctx.fillStyle = GENERALS[u.generalId].color;
      ctx.fillRect(x + 8, y - 38, 12 + Math.sin(time * 6 + u.id) * 1.6, 7.5);
    }

    ctx.restore();
    // Monk carrying golden Relic aura
    if (u.carryingRelicId) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(x, y - 16 - walkBounce, 11 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Veterancy golden stars
    if (u.vetRank && u.vetRank > 0) {
      const starY = y - (isTall ? 58 : u.generalId ? 46 : isCav ? 42 : 36);
      ctx.save();
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('★'.repeat(u.vetRank), x, starY);
      ctx.restore();
    }
    // Active ability buff shimmer badge
    if ((u.buffTimer || 0) > 0 && !u.generalId) {
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x + 9, y - 24 - walkBounce, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // HP bar if damaged or selected or general
    if (isSelected || u.hp < u.maxHp || u.generalId) {
      const barY = y - (isTall ? 54 : isTradeCart ? 44 : u.generalId ? 41 : isSiege ? 40 : isCav ? 39 : 32);
      const barW = u.generalId || isElephant ? 24 : isSiege || isTradeCart ? 28 : 18;
      const uHpCol =
        u.team === localTeam ? (uFac === localFaction ? '#4ade80' : '#2dd4bf') : uFac === 'enemy2' ? '#fb923c' : '#f87171';
      drawHealthBar(ctx, x, barY, barW, u.hp / u.maxHp, uHpCol);
      if (isSelected && uFac === localFaction && u.type !== 'worker' && u.stance !== 'aggressive') {
        const dotColor =
          u.stance === 'hold'
            ? '#fbbf24'
            : u.stance === 'defend'
            ? '#f97316'
            : u.stance === 'patrol'
            ? '#38bdf8'
            : '#60a5fa';
        ctx.beginPath();
        ctx.arc(x + barW * 0.5 + 3.5, barY + 1.9, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = dotColor;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
    if (u.holdFire && uFac === localFaction && u.type !== 'worker') {
      const iy = y - (isTall ? 58 : isCav ? 43 : 36);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(x - 4, iy - 4, 8, 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 2.3, iy - 2.5, 1.5, 4);
      ctx.fillRect(x + 0.8, iy - 2.5, 1.5, 4);
      ctx.restore();
    }
    if (u.retreating) {
      const ry = y - (isTall ? 60 : isCav ? 46 : 38);
      ctx.save();
      ctx.fillStyle = '#10b981';
      ctx.fillRect(x - 1.2, ry - 4, 2.4, 7);
      ctx.fillRect(x - 3.5, ry - 1.7, 7, 2.4);
      ctx.restore();
    }
    if ((u.volleyBoostTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(x - 9, y - 24 - walkBounce, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (u.type === 'catapult') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 12, y - 9, 24, 9);
    // Wheels
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(x - 8, y, 4, 0, Math.PI * 2);
    ctx.arc(x + 8, y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Throwing arm
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 8);
    ctx.lineTo(x + 10, y - 24);
    ctx.stroke();
    // Boulder
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(x + 10, y - 25, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pCol;
    ctx.fillRect(x - 3, y - 8, 6, 4);
  } else if (u.type === 'battering_ram') {
    // Timber shed roof
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 14, y - 13, 28, 12);
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 12);
    ctx.lineTo(x, y - 21);
    ctx.lineTo(x + 15, y - 12);
    ctx.closePath();
    ctx.fill();
    // Iron ram head
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + 10, y - 9, 8, 5);
    ctx.fillStyle = pCol;
    ctx.fillRect(x - 12, y - 11, 5, 6);
  } else if (u.type === 'siege_tower') {
    // Tall rolling wooden tower
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 11, y - 34, 22, 34);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(x - 12, y - 36, 24, 5);
    ctx.fillStyle = pCol;
    ctx.fillRect(x - 11, y - 24, 22, 6);
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(x - 8, y, 4, 0, Math.PI * 2);
    ctx.arc(x + 8, y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Passenger count badge
    if (u.passengers.length > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${u.passengers.length}`, x, y - 38);
    }
  } else if (isElephant) {
    // Towering Persian War Elephant with ivory tusks and wooden howdah
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - 12, y - 18 + bob * 0.7, 24, 14);
    // Heavy legs
    ctx.fillStyle = '#475569';
    ctx.fillRect(x - 10, y - 5, 4, 6);
    ctx.fillRect(x - 3, y - 5, 4, 6);
    ctx.fillRect(x + 4, y - 5, 4, 6);
    // Trunk & head
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 9, y - 20 + bob * 0.7, 7, 10);
    ctx.fillRect(x + 14, y - 12 + bob * 0.7, 3, 9);
    // Ivory tusks
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + 13, y - 12 + bob * 0.7);
    ctx.quadraticCurveTo(x + 20, y - 10 + bob * 0.7, x + 21, y - 16 + bob * 0.7);
    ctx.stroke();
    // Gilded wooden howdah & rider
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 7, y - 26 + bob * 0.7, 14, 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 7, y - 26 + bob * 0.7, 14, 2);
    ctx.fillStyle = pCol;
    ctx.fillRect(x - 3, y - 32 + bob * 0.7, 6, 7);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(x, y - 34 + bob * 0.7, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (isCav) {
    const isCamel = u.type === 'camel_lancer';
    // Mount body
    ctx.fillStyle =
      u.type === 'cataphract'
        ? '#581c87'
        : u.type === 'mamluk'
        ? '#d97706'
        : u.type === 'ghazi'
        ? '#065f46'
        : u.type === 'camel_lancer'
        ? '#c29b61'
        : u.type === 'paladin'
        ? '#1e3a8a'
        : u.type === 'mangudai'
        ? '#92400e'
        : u.type === 'heavy_cavalry'
        ? '#44403c'
        : u.type === 'light_cavalry'
        ? '#a16207'
        : '#78350f';
    ctx.fillRect(x - 9, y - 11 + bob, 18, 8);
    if (isCamel) {
      // Camel hump & long neck
      ctx.beginPath();
      ctx.arc(x - 1, y - 12 + bob, 5, Math.PI, 0);
      ctx.fill();
    }
    if (u.type === 'cataphract' || u.type === 'paladin' || u.type === 'ghazi') {
      // Barding trim
      ctx.fillStyle = u.type === 'ghazi' ? '#34d399' : '#facc15';
      ctx.fillRect(x - 9, y - 7 + bob, 18, 2);
    }
    // Legs
    ctx.fillStyle = '#292524';
    ctx.fillRect(x - 8, y - 4, 2.5, 5);
    ctx.fillRect(x + 5, y - 4, 2.5, 5);
    // Mount head
    ctx.fillStyle = u.type === 'cataphract' ? '#94a3b8' : isCamel ? '#d6b37c' : u.type === 'paladin' ? '#e2e8f0' : '#78350f';
    ctx.fillRect(x + 7, y - (isCamel ? 19 : 17) + bob, 5, isCamel ? 10 : 8);
    // Rider
    ctx.fillStyle =
      u.type === 'cataphract'
        ? '#7e22ce'
        : u.type === 'mamluk'
        ? '#ca8a04'
        : u.type === 'ghazi'
        ? '#10b981'
        : u.type === 'paladin'
        ? '#2563eb'
        : pCol;
    ctx.fillRect(x - 4, y - 21 + bob, 8, 11);
    // Helm / Turban / Fur hat
    ctx.fillStyle =
      u.type === 'mamluk' || u.type === 'camel_lancer' || u.type === 'ghazi'
        ? '#fef3c7'
        : u.type === 'mangudai'
        ? '#b45309'
        : u.type === 'cataphract' || u.type === 'heavy_cavalry' || u.type === 'paladin'
        ? '#e2e8f0'
        : '#fcd34d';
    ctx.beginPath();
    ctx.arc(x, y - 24 + bob, u.type === 'mamluk' || u.type === 'ghazi' ? 4.2 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (u.type === 'paladin') {
      // Gold plume on Paladin helm
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 1, y - 30 + bob, 2.5, 4);
    }
    if (u.type === 'mangudai') {
      // Curved steppe bow
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 5, y - 17 + bob, 6, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else if (u.type === 'mamluk' || u.type === 'ghazi') {
      // Crescent scimitar
      ctx.strokeStyle = u.type === 'ghazi' ? '#6ee7b7' : '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 7, y - 20 + bob, 5, -Math.PI * 0.5, Math.PI * 0.35);
      ctx.stroke();
    } else {
      // Lance/sword
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 3, y - 16 + bob);
      ctx.lineTo(x + 15, y - 25 + bob);
      ctx.stroke();
    }
  } else {
    // Humanoid (Worker, Infantry, Ranged, Medic, Templar, General, Unique Foot Units)
    const scale = u.generalId ? 1.25 : u.type === 'templar' || u.type === 'teutonic_knight' ? 1.15 : 1;
    // Legs
    ctx.fillStyle = '#292524';
    ctx.fillRect(x - 3 * scale, y - 5, 2.5 * scale, 5);
    ctx.fillRect(x + 0.5 * scale, y - 5, 2.5 * scale, 5);
    // Body / tunic
    ctx.fillStyle =
      u.type === 'worker'
        ? '#b45309'
        : u.type === 'medic'
        ? '#f8fafc'
        : u.type === 'templar' || u.type === 'teutonic_knight'
        ? '#f1f5f9'
        : u.type === 'janissary'
        ? '#be123c'
        : u.type === 'berserker'
        ? '#0891b2'
        : pCol;
    ctx.fillRect(x - 4.5 * scale, y - 15 * scale + bob, 9 * scale, 11 * scale);
    // Head
    ctx.fillStyle =
      u.type === 'heavy_infantry' || u.type === 'large_shield_bearer' || u.type === 'templar' || u.type === 'teutonic_knight'
        ? armorCol
        : u.type === 'janissary'
        ? '#fef3c7'
        : '#fed7aa';
    ctx.beginPath();
    ctx.arc(x, y - 18.5 * scale + bob, 3.6 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Unit-specific gear
    if (u.type === 'templar' || u.type === 'teutonic_knight') {
      // Tabard cross + horned crest for Teutonic + steel shield
      ctx.fillStyle = u.type === 'teutonic_knight' ? '#1e293b' : '#dc2626';
      ctx.fillRect(x - 1, y - 14 + bob, 2, 7);
      ctx.fillRect(x - 3, y - 12 + bob, 6, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 8, y - 15 + bob, 4, 10);
      if (u.type === 'teutonic_knight') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x - 5, y - 24 + bob, 2, 4);
        ctx.fillRect(x + 3, y - 24 + bob, 2, 4);
      }
    } else if (u.type === 'berserker') {
      // Twin-axe + horned helm
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 5, y - 22 + bob, 2, 3);
      ctx.fillRect(x + 3, y - 22 + bob, 2, 3);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 5, y - 8 + bob);
      ctx.lineTo(x + 11, y - 19 + bob);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 9, y - 21 + bob, 5, 4);
    } else if (u.type === 'almogavar') {
      // Javelin & light round buckler
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(x - 6, y - 11 + bob, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 4 + bob);
      ctx.lineTo(x + 10, y - 25 + bob);
      ctx.stroke();
    } else if (u.type === 'janissary') {
      // White Janissary plumed cap + long musket
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x - 3, y - 25 + bob, 6, 5);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y - 12 + bob);
      ctx.lineTo(x + 14, y - 14 + bob);
      ctx.stroke();
    } else if (u.type === 'longbowman') {
      // Tall English Yew Longbow + hood
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x + 5, y - 13 + bob, 9.5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else if (u.type === 'chukonu') {
      // Repeating box crossbow + conical straw/brass cap
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 20 + bob);
      ctx.lineTo(x, y - 25 + bob);
      ctx.lineTo(x + 6, y - 20 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y - 12 + bob);
      ctx.lineTo(x + 12, y - 12 + bob);
      ctx.fillRect(x + 5, y - 15 + bob, 5, 5);
      ctx.stroke();
    } else if (u.type === 'large_shield_bearer') {
      ctx.fillStyle = pCol;
      ctx.fillRect(x - 8, y - 16 + bob, 6, 13);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x - 8, y - 16 + bob, 6, 13);
    } else if (u.type === 'spearman') {
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 5, y - 2 + bob);
      ctx.lineTo(x + 5, y - 29 + bob);
      ctx.stroke();
    } else if (u.type === 'archer' || u.type === 'crossbowman') {
      ctx.strokeStyle = u.type === 'crossbowman' ? '#94a3b8' : '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (u.type === 'crossbowman') {
        ctx.moveTo(x + 2, y - 12 + bob);
        ctx.lineTo(x + 11, y - 12 + bob);
        ctx.moveTo(x + 8, y - 16 + bob);
        ctx.lineTo(x + 8, y - 8 + bob);
      } else {
        ctx.arc(x + 5, y - 12 + bob, 6, -Math.PI * 0.45, Math.PI * 0.45);
      }
      ctx.stroke();
    } else if (u.type === 'medic') {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(x - 1, y - 13 + bob, 2, 6);
      ctx.fillRect(x - 3, y - 11 + bob, 6, 2);
    } else if (u.type === 'worker' && u.carryAmount > 0 && u.carryResource) {
      ctx.fillStyle =
        u.carryResource === 'gold'
          ? '#facc15'
          : u.carryResource === 'stone'
          ? '#d6d3d1'
          : u.carryResource === 'wood'
          ? '#92400e'
          : '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 6, y - 11 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (u.generalId) {
      // Commanding cape & tall golden banner
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 7, y - 2);
      ctx.lineTo(x + 7, y - 34);
      ctx.stroke();
      ctx.fillStyle = GENERALS[u.generalId].color;
      ctx.fillRect(x + 7, y - 34, 11 + Math.sin(time * 6 + u.id) * 1.5, 7);
    } else {
      // Sword
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 9 + bob);
      ctx.lineTo(x + 10, y - 17 + bob);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Monk carrying golden Relic aura
  if (u.carryingRelicId) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y - 16, 10 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Trade Cart golden cargo indicator
  if (u.type === 'trade_cart') {
    ctx.save();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 8, y - 11 + bob, 16, 9);
    ctx.fillStyle = u.tradeReturning ? '#facc15' : '#cbd5e1';
    ctx.fillRect(x - 5, y - 14 + bob, 10, 4);
    ctx.restore();
  }

  // Veterancy golden stars (earned from kills!)
  if (u.vetRank && u.vetRank > 0) {
    const starY = y - (u.generalId ? 44 : isCav ? 37 : 32);
    const stars = '★'.repeat(u.vetRank);
    ctx.save();
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText(stars, x, starY);
    ctx.restore();
  }

  // Active ability buff shimmer badge
  if ((u.buffTimer || 0) > 0 && !u.generalId) {
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x + 8, y - 22 + bob, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // HP bar if damaged or selected or general
  if (isSelected || u.hp < u.maxHp || u.generalId) {
    const barY = y - (u.type === 'siege_tower' ? 46 : isElephant ? 42 : u.generalId ? 38 : isCav ? 31 : 26);
    const barW = u.generalId || isElephant ? 24 : isSiege ? 26 : 16;
    const uHpCol = u.team === localTeam ? (uFac === localFaction ? '#4ade80' : '#2dd4bf') : uFac === 'enemy2' ? '#fb923c' : '#f87171';
    drawHealthBar(ctx, x, barY, barW, u.hp / u.maxHp, uHpCol);
    // Stance indicator dot for selected local combat units
    if (isSelected && uFac === localFaction && u.type !== 'worker' && u.stance !== 'aggressive') {
      const dotColor =
        u.stance === 'hold'
          ? '#fbbf24'
          : u.stance === 'defend'
          ? '#f97316'
          : u.stance === 'patrol'
          ? '#38bdf8'
          : '#60a5fa';
      ctx.beginPath();
      ctx.arc(x + barW * 0.5 + 3.5, barY + 1.9, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Hold Fire pause bars indicator
  if (u.holdFire && uFac === localFaction && u.type !== 'worker') {
    const iy = y - (isCav ? 38 : 31);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(x - 4, iy - 4, 8, 7);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x - 2.3, iy - 2.5, 1.5, 4);
    ctx.fillRect(x + 0.8, iy - 2.5, 1.5, 4);
    ctx.restore();
  }

  // Retreating triage cross indicator
  if (u.retreating) {
    const ry = y - (isCav ? 41 : 34);
    ctx.save();
    ctx.fillStyle = '#10b981';
    ctx.fillRect(x - 1.2, ry - 4, 2.4, 7);
    ctx.fillRect(x - 3.5, ry - 1.7, 7, 2.4);
    ctx.restore();
  }

  // Volley Boost salvo shimmer
  if ((u.volleyBoostTimer || 0) > 0) {
    ctx.save();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(x - 8, y - 22 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  ratio: number,
  color: string
): void {
  const r = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(cx - w * 0.5, y, w, 3.8);
  ctx.fillStyle = color;
  ctx.fillRect(cx - w * 0.5 + 0.5, y + 0.5, (w - 1) * r, 2.8);
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  engine: RTSEngine,
  cam: Camera,
  viewW: number,
  viewH: number,
  size: number
): void {
  ctx.fillStyle = '#181512';
  ctx.fillRect(0, 0, size, size);
  const scale = size / engine.mapSize;
  const biome = MAP_TYPES.find((m) => m.id === engine.mapType)?.biome || 'temperate';

  for (let y = 0; y < engine.mapSize; y++) {
    for (let x = 0; x < engine.mapSize; x++) {
      const fog = engine.getFog(x, y);
      if (fog === 0) {
        ctx.fillStyle = '#0d1013';
        ctx.fillRect(x * scale, y * scale, scale + 0.6, scale + 0.6);
        continue;
      }
      const t = engine.tiles[y][x].terrain;
      if (biome === 'desert') {
        ctx.fillStyle =
          t === 'river' || t === 'water'
            ? '#1a8594'
            : t === 'ford'
            ? '#b9a172'
            : t === 'forest'
            ? '#527e31'
            : t === 'hill'
            ? '#af8850'
            : t === 'rocky'
            ? '#8e7352'
            : t === 'valley'
            ? '#639339'
            : '#cf9f52';
      } else if (biome === 'forest') {
        ctx.fillStyle =
          t === 'river' || t === 'water'
            ? '#215f73'
            : t === 'ford'
            ? '#817557'
            : t === 'forest'
            ? '#294522'
            : t === 'hill'
            ? '#676e42'
            : t === 'rocky'
            ? '#5e605b'
            : t === 'valley'
            ? '#5a7e3f'
            : '#4f7139';
      } else {
        ctx.fillStyle =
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
      }
      ctx.fillRect(x * scale, y * scale, scale + 0.6, scale + 0.6);
      if (fog === 1) {
        ctx.fillStyle = 'rgba(10,12,16,0.46)';
        ctx.fillRect(x * scale, y * scale, scale + 0.6, scale + 0.6);
      }
    }
  }

  for (const r of engine.resources) {
    if (engine.getFog(r.tileX, r.tileY) === 0) continue;
    if (r.resource === 'gold') ctx.fillStyle = '#facc15';
    else if (r.resource === 'stone') ctx.fillStyle = '#e7e5e4';
    else continue;
    ctx.fillRect(r.tileX * scale, r.tileY * scale, Math.max(2, scale), Math.max(2, scale));
  }

  for (const b of engine.buildings) {
    if (b.team !== engine.localTeam && engine.getFog(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5) === 0) continue;
    const fac = engine.getEntityFaction(b);
    ctx.fillStyle = fac === 'ally' ? '#14b8a6' : fac === 'player' ? '#3b82f6' : fac === 'enemy2' ? '#f97316' : '#ef4444';
    const bs = Math.max(2.5, b.size * scale * 1.15);
    ctx.fillRect(b.tileX * scale, b.tileY * scale, bs, bs);
  }

  for (const u of engine.units) {
    if (u.garrisonedInId) continue;
    if (u.team !== engine.localTeam && engine.getFog(u.x, u.y) < 2) continue;
    const fac = engine.getEntityFaction(u);
    ctx.fillStyle = u.generalId
      ? '#fbbf24'
      : fac === 'ally'
      ? '#5eead4'
      : fac === 'player'
      ? '#93c5fd'
      : fac === 'enemy2'
      ? '#fdba74'
      : '#fca5a5';
    ctx.fillRect(u.x * scale - 1, u.y * scale - 1, 2.2, 2.2);
  }

  // Neutral Capturable Sites (Mercenary Camps & Ancient Mines) on minimap
  for (const site of engine.neutralSites) {
    if (engine.getFog(site.x, site.y) === 0) continue;
    ctx.fillStyle = site.owner === 'player' ? '#38bdf8' : site.owner === 'enemy' ? '#f87171' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(site.x * scale, site.y * scale, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Relics (gold dots) & Trading Posts (amber diamonds) on minimap
  for (const r of engine.relics) {
    if (r.buildingId) continue;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(r.x * scale, r.y * scale, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tp of engine.tradingPosts) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(tp.x * scale - 2, tp.y * scale - 2, 4, 4);
  }

  // Conquest landmarks on minimap
  if (engine.gameMode === 'conquest') {
    for (const cp of engine.controlPoints) {
      ctx.fillStyle = cp.owner === 'player' ? '#60a5fa' : cp.owner === 'enemy' ? '#f87171' : '#f3f4f6';
      ctx.beginPath();
      ctx.arc(cp.x * scale, cp.y * scale, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#141210';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Pulsing radar rings for under-attack / wave / capture / rally alerts
  for (const pg of engine.attackPings) {
    const t = 1 - pg.life / pg.maxLife;
    const pulse = (engine.time * 2.4 + t) % 1;
    ctx.strokeStyle =
      pg.kind === 'wave' ? '#f59e0b' : pg.kind === 'capture' ? '#38bdf8' : pg.kind === 'rally' ? '#06b6d4' : '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = Math.max(0, 1 - pulse);
    ctx.beginPath();
    ctx.arc(pg.x * scale, pg.y * scale, 3 + pulse * 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Camera viewport marker
  const centerTile = screenToTile(viewW * 0.5, viewH * 0.5, viewW, viewH, cam);
  const spanTiles = (viewW / cam.zoom / TILE_W) * 0.9;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(
    (centerTile.x - spanTiles * 0.5) * scale,
    (centerTile.y - spanTiles * 0.5) * scale,
    spanTiles * scale,
    spanTiles * 0.7 * scale
  );
}

function drawShroudTile(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + hw, y + hh);
  ctx.lineTo(x, y + TILE_H);
  ctx.lineTo(x - hw, y + hh);
  ctx.closePath();
  ctx.fillStyle = '#0e1114';
  ctx.fill();
}

function drawFogOverlayTile(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const hw = TILE_W * 0.5;
  const hh = TILE_H * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + hw, y + hh);
  ctx.lineTo(x, y + TILE_H);
  ctx.lineTo(x - hw, y + hh);
  ctx.closePath();
  ctx.fillStyle = 'rgba(12, 15, 20, 0.48)';
  ctx.fill();
}
