import crypto from 'crypto';
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { RTSEngine } from './src/game/engine';
import { BUILDINGS, CIV_LIST, GENERALS, MAP_TYPES, TECHS, UNITS, WALL_ATTACHMENTS } from './src/game/catalog';
import { biomeToMapType, sanitizeCustomMap } from './src/game/customMaps';
import type {
  AIPersonality,
  BuildingType,
  CivId,
  CustomMapData,
  Difficulty,
  DragShape,
  FactionId,
  FormationType,
  GeneralId,
  LanMode,
  LanPlayerInfo,
  LanRoomSummary,
  MapSize,
  MapType,
  MatchRules,
  PopCapOption,
  ResourceType,
  Team,
  TechId,
  UnitType,
  WallAttachmentType,
} from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type SlotKey = 'host' | 'guest';

interface RoomSlot {
  slotKey: SlotKey;
  team: Team;
  faction: FactionId;
  clientId: string;
  reconnectToken: string;
  name: string;
  civId: CivId;
  ready: boolean;
  connected: boolean;
  ws: WebSocket | null;
  disconnectTimer?: ReturnType<typeof setTimeout>;
}

interface LanRoom {
  code: string;
  mapType: MapType;
  mapSize: MapSize;
  customMap: CustomMapData | null;
  gameMode: 'classic' | 'conquest';
  lanMode: LanMode;
  aiDifficulty: Difficulty;
  aiPersonality: AIPersonality;
  matchRules: MatchRules;
  enemyCiv: CivId;
  status: 'lobby' | 'playing' | 'ended';
  seed: number;
  players: {
    host?: RoomSlot;
    guest?: RoomSlot;
  };
  engine: RTSEngine | null;
  simInterval: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
  broadcastAccum: number;
}

interface ClientSession {
  ws: WebSocket;
  clientId: string;
  reconnectToken: string;
  name: string;
  roomCode: string | null;
  slotKey: SlotKey | null;
  msgWindowStart: number;
  msgCount: number;
}

const MAX_ROOMS = 40;
const MAX_WS_PAYLOAD = 256 * 1024;
const MAX_MSG_PER_SEC = 50;

const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function makeReconnectToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function tokensEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function sanitizeClientId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (trimmed.length < 6 || trimmed.length > 64) return fallback;
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return fallback;
  return trimmed;
}

const rooms = new Map<string, LanRoom>();
const sessions = new Map<WebSocket, ClientSession>();

function getLanIPv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && net.address) {
        ips.push(net.address);
      }
    }
  }
  // Prefer typical Wi-Fi / LAN subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  ips.sort((a, b) => {
    const score = (ip: string) =>
      ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3;
    return score(a) - score(b);
  });
  return Array.from(new Set(ips));
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function makeClientId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 22);
  return cleaned || fallback;
}

function sanitizeCiv(raw: unknown, fallback: CivId = 'islamic'): CivId {
  return typeof raw === 'string' && CIV_LIST.includes(raw as CivId) ? (raw as CivId) : fallback;
}

function sanitizeMap(raw: unknown): MapType {
  return typeof raw === 'string' && MAP_TYPES.some((m) => m.id === raw)
    ? (raw as MapType)
    : 'river_crossing';
}

function sanitizeMapSize(raw: unknown): MapSize {
  return raw === 'small' || raw === 'large' || raw === 'huge' ? raw : 'medium';
}

function sanitizeLanMode(raw: unknown): LanMode {
  return raw === 'coop_1ai' || raw === 'coop_2ai' ? raw : 'pvp';
}

function sanitizeDifficulty(raw: unknown): Difficulty {
  return raw === 'easy' || raw === 'hard' ? raw : 'normal';
}

function sanitizeAiPersonality(raw: unknown): AIPersonality {
  return raw === 'rusher' ||
    raw === 'defender' ||
    raw === 'boomer' ||
    raw === 'siege_master' ||
    raw === 'random'
    ? raw
    : 'balanced';
}

function sanitizeMatchRules(raw: unknown): MatchRules {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const startingResources =
    obj.startingResources === 'low' || obj.startingResources === 'high' || obj.startingResources === 'deathmatch'
      ? obj.startingResources
      : 'normal';
  const popCap: PopCapOption =
    obj.popCap === 60 || obj.popCap === 120 || obj.popCap === 160 || obj.popCap === 300 ? obj.popCap : 80;
  const startingEra =
    obj.startingEra === 'war_ready' || obj.startingEra === 'age3' || obj.startingEra === 'age4'
      ? obj.startingEra
      : 'standard';
  return { startingResources, popCap, startingEra };
}

function syncRoomRoles(room: LanRoom): void {
  if (room.players.host) {
    room.players.host.slotKey = 'host';
    room.players.host.team = 'player';
    room.players.host.faction = 'player';
  }
  if (room.players.guest) {
    room.players.guest.slotKey = 'guest';
    if (room.lanMode === 'pvp') {
      room.players.guest.team = 'enemy';
      room.players.guest.faction = 'enemy';
    } else {
      room.players.guest.team = 'player';
      room.players.guest.faction = 'ally';
    }
  }
}

function toRoomSummary(room: LanRoom): LanRoomSummary {
  syncRoomRoles(room);
  const players: LanPlayerInfo[] = [];
  if (room.players.host) {
    const p = room.players.host;
    players.push({
      slotKey: 'host',
      team: p.team,
      faction: p.faction,
      name: p.name,
      civId: p.civId,
      ready: p.ready,
      connected: p.connected,
    });
  }
  if (room.players.guest) {
    const g = room.players.guest;
    players.push({
      slotKey: 'guest',
      team: g.team,
      faction: g.faction,
      name: g.name,
      civId: g.civId,
      ready: g.ready,
      connected: g.connected,
    });
  }
  return {
    code: room.code,
    hostName: room.players.host?.name || 'Host',
    mapType: room.mapType,
    mapSize: room.mapSize,
    customMapName: room.customMap ? room.customMap.name : null,
    gameMode: room.gameMode,
    lanMode: room.lanMode,
    aiDifficulty: room.aiDifficulty,
    aiPersonality: room.aiPersonality,
    matchRules: room.matchRules,
    enemyCiv: room.enemyCiv,
    playerCount: players.length,
    maxPlayers: 2,
    status: room.status,
    players,
  };
}

function listRoomsSummary(): LanRoomSummary[] {
  const out: LanRoomSummary[] = [];
  for (const r of rooms.values()) {
    if (r.status === 'lobby' || r.players.host?.connected || r.players.guest?.connected) {
      out.push(toRoomSummary(r));
    }
  }
  return out;
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send error on closing socket
  }
}

function broadcastRoomList(): void {
  const msg = JSON.stringify({ type: 'lan_rooms', rooms: listRoomsSummary() });
  for (const sess of sessions.values()) {
    if (sess.ws.readyState === WebSocket.OPEN) {
      try {
        sess.ws.send(msg);
      } catch {
        // ignore
      }
    }
  }
}

function broadcastToRoom(room: LanRoom, payload: unknown): void {
  const msg = JSON.stringify(payload);
  for (const slot of [room.players.host, room.players.guest]) {
    if (slot?.ws && slot.ws.readyState === WebSocket.OPEN) {
      try {
        slot.ws.send(msg);
      } catch {
        // ignore
      }
    }
  }
}

function broadcastMatchState(room: LanRoom): void {
  const eng = room.engine;
  if (!eng) return;
  const pvpFilter = room.lanMode === 'pvp';
  if (!pvpFilter) {
    broadcastToRoom(room, { type: 'state', state: eng.exportNetState() });
    return;
  }
  for (const slot of [room.players.host, room.players.guest]) {
    if (slot?.ws && slot.ws.readyState === WebSocket.OPEN) {
      sendJson(slot.ws, { type: 'state', state: eng.exportNetState(slot.team, true) });
    }
  }
}

function stopRoomSimulation(room: LanRoom): void {
  if (room.simInterval) {
    clearInterval(room.simInterval);
    room.simInterval = null;
  }
}

function destroyRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;
  stopRoomSimulation(room);
  for (const slot of [room.players.host, room.players.guest]) {
    if (slot?.disconnectTimer) clearTimeout(slot.disconnectTimer);
    if (slot?.ws) {
      const sess = sessions.get(slot.ws);
      if (sess) {
        sess.roomCode = null;
        sess.slotKey = null;
      }
    }
  }
  rooms.delete(code);
  broadcastRoomList();
}

function getRoomMatchCivs(room: LanRoom): {
  playerCiv: CivId;
  enemyCiv: CivId;
  allyCiv?: CivId;
  enemy2Civ?: CivId;
} {
  const playerCiv = room.players.host?.civId || 'islamic';
  const guestCiv = room.players.guest?.civId || 'byzantine';
  if (room.lanMode === 'pvp') {
    return { playerCiv, enemyCiv: guestCiv };
  }
  const allyCiv = guestCiv;
  const enemyCiv = room.enemyCiv || 'byzantine';
  let enemy2Civ: CivId | undefined;
  if (room.lanMode === 'coop_2ai') {
    enemy2Civ =
      CIV_LIST.find((c) => c !== enemyCiv && c !== playerCiv && c !== allyCiv) ||
      CIV_LIST.find((c) => c !== enemyCiv) ||
      'viking';
  }
  return { playerCiv, enemyCiv, allyCiv, enemy2Civ };
}

function startRoomMatch(room: LanRoom): void {
  if (!room.players.host || !room.players.guest) return;
  stopRoomSimulation(room);
  syncRoomRoles(room);
  room.seed = Math.floor(Math.random() * 900000) + 10000;
  room.status = 'playing';

  const { playerCiv, enemyCiv, allyCiv, enemy2Civ } = getRoomMatchCivs(room);

  const eng = new RTSEngine();
  eng.startPvPMatch({
    seed: room.seed,
    mapType: room.mapType,
    mapSize: room.mapSize,
    gameMode: room.gameMode,
    playerCiv,
    enemyCiv,
    allyCiv,
    enemy2Civ,
    lanMode: room.lanMode,
    aiDifficulty: room.aiDifficulty,
    aiPersonality: room.aiPersonality,
    matchRules: room.matchRules,
    isServer: true,
    localTeam: 'player',
    localFaction: 'player',
    customMap: room.customMap,
  });
  room.engine = eng;
  room.lastTickMs = Date.now();
  room.broadcastAccum = 0;

  for (const slot of [room.players.host, room.players.guest]) {
    sendJson(slot.ws, {
      type: 'match_start',
      seed: room.seed,
      mapType: room.mapType,
      mapSize: room.mapSize,
      gameMode: room.gameMode,
      playerCiv,
      enemyCiv,
      allyCiv,
      enemy2Civ,
      lanMode: room.lanMode,
      aiDifficulty: room.aiDifficulty,
      aiPersonality: room.aiPersonality,
      matchRules: room.matchRules,
      team: slot.team,
      faction: slot.faction,
      customMap: room.customMap,
    });
  }
  broadcastRoomList();

  // Send immediate opening snapshot
  broadcastMatchState(room);

  room.simInterval = setInterval(() => {
    if (!room.engine || room.status !== 'playing') return;
    const now = Date.now();
    const dt = Math.min(0.06, Math.max(0.01, (now - room.lastTickMs) / 1000));
    room.lastTickMs = now;
    room.engine.update(dt);
    room.broadcastAccum += dt;
    if (room.broadcastAccum >= 0.065 || room.engine.phase === 'victory' || room.engine.phase === 'defeat') {
      room.broadcastAccum = 0;
      broadcastMatchState(room);
      if (room.engine.phase === 'victory' || room.engine.phase === 'defeat') {
        room.status = 'ended';
        stopRoomSimulation(room);
        broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
        broadcastRoomList();
      }
    }
  }, 40);
}

function applyPvPCommand(
  room: LanRoom,
  team: Team,
  faction: FactionId,
  cmd: Record<string, any>
): void {
  const eng = room.engine;
  if (!eng || eng.phase !== 'playing' || !cmd || typeof cmd.type !== 'string') return;

  const filterOwnedUnits = (raw: unknown): number[] => {
    if (!Array.isArray(raw)) return [];
    const out: number[] = [];
    for (const id of raw) {
      if (typeof id !== 'number') continue;
      const u = eng.getUnit(id);
      if (u && eng.getEntityFaction(u) === faction && u.hp > 0) out.push(id);
    }
    return out;
  };

  const getOwnedBuilding = (id: unknown) => {
    if (typeof id !== 'number') return undefined;
    return eng.buildings.find((b) => b.id === id && eng.getEntityFaction(b) === faction);
  };

  switch (cmd.type) {
    case 'move': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.x) || !isFiniteNum(cmd.y)) return;
      const mode =
        cmd.mode === 'attack' || cmd.mode === 'patrol' || cmd.mode === 'defend' ? cmd.mode : 'move';
      eng.issueMoveCommand(ids, cmd.x, cmd.y, mode, Boolean(cmd.queue), cmd.formation as FormationType | undefined);
      break;
    }
    case 'attack_move': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.x) || !isFiniteNum(cmd.y)) return;
      eng.issueAttackMove(ids, cmd.x, cmd.y, cmd.formation as FormationType | undefined);
      break;
    }
    case 'drag_shape': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (
        ids.length === 0 ||
        !isFiniteNum(cmd.x0) ||
        !isFiniteNum(cmd.y0) ||
        !isFiniteNum(cmd.x1) ||
        !isFiniteNum(cmd.y1)
      ) {
        return;
      }
      const shape: DragShape =
        cmd.shape === 'circle' ||
        cmd.shape === 'triangle' ||
        cmd.shape === 'rectangle' ||
        cmd.shape === 'square'
          ? cmd.shape
          : 'line';
      eng.issueDragShapeMove(ids, shape, cmd.x0, cmd.y0, cmd.x1, cmd.y1);
      break;
    }
    case 'attack_target': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.targetId)) return;
      if (cmd.kind !== 'unit' && cmd.kind !== 'building') return;
      eng.issueAttackTarget(ids, cmd.kind, cmd.targetId, Boolean(cmd.queue));
      break;
    }
    case 'attack_ground': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.x) || !isFiniteNum(cmd.y)) return;
      eng.issueAttackGround(ids, cmd.x, cmd.y);
      break;
    }
    case 'convert': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.targetUnitId)) return;
      eng.issueConvertTarget(ids, cmd.targetUnitId, faction);
      break;
    }
    case 'gather_resource': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.nodeId)) return;
      eng.issueGatherResource(ids, cmd.nodeId, Boolean(cmd.queue));
      break;
    }
    case 'gather_sheep': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length === 0 || !isFiniteNum(cmd.sheepId)) return;
      eng.issueGatherSheep(ids, cmd.sheepId);
      break;
    }
    case 'build_repair': {
      const ids = filterOwnedUnits(cmd.unitIds);
      const b = getOwnedBuilding(cmd.buildingId);
      if (ids.length === 0 || !b) return;
      eng.issueBuildRepair(ids, b.id, Boolean(cmd.queue));
      break;
    }
    case 'clear_waypoints': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.clearUnitWaypoints(ids);
      break;
    }
    case 'set_auto_recruit': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (!b) return;
      const ut: UnitType | null =
        typeof cmd.unitType === 'string' && hasOwn(UNITS, cmd.unitType)
          ? (cmd.unitType as UnitType)
          : cmd.unitType === null
          ? null
          : null;
      if (cmd.unitType !== null && typeof cmd.unitType === 'string' && !ut) return;
      eng.setBuildingAutoRecruit(faction, b.id, ut);
      break;
    }
    case 'hold': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.issueHoldCommand(ids);
      break;
    }
    case 'protect': {
      const ids = filterOwnedUnits(cmd.unitIds);
      const b = getOwnedBuilding(cmd.buildingId);
      if (ids.length > 0 && b) eng.issueProtectBuilding(ids, b.id);
      break;
    }
    case 'board_siege': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (!isFiniteNum(cmd.towerId)) return;
      const tower = eng.getUnit(cmd.towerId);
      if (ids.length > 0 && tower && eng.getEntityFaction(tower) === faction) {
        eng.issueBoardSiegeTower(ids, tower.id);
      }
      break;
    }
    case 'disembark_siege': {
      if (isFiniteNum(cmd.towerId)) {
        eng.disembarkSiegeTower(cmd.towerId, faction);
      }
      break;
    }
    case 'garrison': {
      const ids = filterOwnedUnits(cmd.unitIds);
      const b = getOwnedBuilding(cmd.buildingId);
      if (ids.length > 0 && b) eng.garrisonUnitsInBuilding(ids, b.id);
      break;
    }
    case 'ungarrison': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b) eng.ungarrisonAll(b.id);
      break;
    }
    case 'demolish_building': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b) eng.demolishBuilding(b.id, faction);
      break;
    }
    case 'kill_units': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.killUnits(ids, faction);
      break;
    }
    case 'town_bell': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b) eng.toggleTownBell(b.id, faction);
      break;
    }
    case 'auto_reseed': {
      eng.toggleAutoReseedFarms(faction);
      break;
    }
    case 'auto_scout': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.toggleAutoScout(ids, faction);
      break;
    }
    case 'general_ability': {
      if (typeof cmd.unitId === 'number') eng.activateGeneralAbility(cmd.unitId, faction);
      break;
    }
    case 'lay_trap': {
      const u = typeof cmd.unitId === 'number' ? eng.getUnit(cmd.unitId) : undefined;
      if (u && eng.getEntityFaction(u) === faction && u.type === 'scout' && !u.garrisonedInId) {
        eng.placeTrapAtUnit(faction, u.x, u.y);
      }
      break;
    }
    case 'set_formation': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (typeof cmd.formation === 'string') {
        eng.setFormation(cmd.formation as FormationType, ids, faction);
      }
      break;
    }
    case 'organize_army': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.organizeArmy(ids, faction);
      break;
    }
    case 'toggle_unit_tactic': {
      const ids = filterOwnedUnits(cmd.unitIds);
      const validTactic =
        cmd.tactic === 'counterTargeting' ||
        cmd.tactic === 'syncMarch' ||
        cmd.tactic === 'autoKite' ||
        cmd.tactic === 'autoRetreat' ||
        cmd.tactic === 'shieldWall' ||
        cmd.tactic === 'holdFire';
      if (ids.length > 0 && validTactic) {
        eng.toggleUnitTactic(ids, cmd.tactic, faction);
      }
      break;
    }
    case 'pincer_attack': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0 && isFiniteNum(cmd.x) && isFiniteNum(cmd.y)) {
        eng.issuePincerAttack(ids, cmd.x, cmd.y, faction);
      }
      break;
    }
    case 'escort_unit': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0 && isFiniteNum(cmd.targetUnitId)) {
        eng.issueEscortUnit(ids, cmd.targetUnitId, faction);
      }
      break;
    }
    case 'volley_fire': {
      const ids = filterOwnedUnits(cmd.unitIds);
      if (ids.length > 0) eng.triggerVolleyFire(ids, faction);
      break;
    }
    case 'start_build': {
      if (
        typeof cmd.buildingType !== 'string' ||
        !hasOwn(BUILDINGS, cmd.buildingType) ||
        !isFiniteNum(cmd.tileX) ||
        !isFiniteNum(cmd.tileY)
      ) {
        return;
      }
      const workers = filterOwnedUnits(cmd.workerIds);
      eng.startBuild(faction, cmd.buildingType as BuildingType, cmd.tileX, cmd.tileY, workers, Boolean(cmd.queue));
      break;
    }
    case 'wall_line': {
      if (!Array.isArray(cmd.coords)) return;
      const coords = cmd.coords
        .filter((c: unknown): c is { x: number; y: number } => {
          if (!c || typeof c !== 'object') return false;
          const rec = c as Record<string, unknown>;
          return isFiniteNum(rec.x) && isFiniteNum(rec.y);
        })
        .slice(0, 32)
        .map((c) => ({ x: Math.floor(c.x), y: Math.floor(c.y) }));
      const workers = filterOwnedUnits(cmd.workerIds);
      if (coords.length > 0) eng.startBuildWallLine(coords, faction, workers);
      break;
    }
    case 'attach_wall': {
      const b = getOwnedBuilding(cmd.wallId);
      if (b && typeof cmd.attachment === 'string' && hasOwn(WALL_ATTACHMENTS, cmd.attachment)) {
        eng.attachToWall(faction, b.id, cmd.attachment as WallAttachmentType);
      }
      break;
    }
    case 'toggle_gate': {
      const b = getOwnedBuilding(cmd.wallId);
      if (b) eng.toggleGateManual(b.id, faction);
      break;
    }
    case 'set_gate_auto': {
      const b = getOwnedBuilding(cmd.wallId);
      if (b) eng.setGateAuto(b.id, faction);
      break;
    }
    case 'upgrade_walls': {
      const b = getOwnedBuilding(cmd.wallId);
      if (b) eng.upgradeConnectedWalls(faction, b.id);
      break;
    }
    case 'repair_walls': {
      const b = getOwnedBuilding(cmd.wallId);
      if (b) eng.repairConnectedWalls(faction, b.id);
      break;
    }
    case 'set_rally': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b && isFiniteNum(cmd.x) && isFiniteNum(cmd.y)) {
        const res =
          cmd.resource === 'food' || cmd.resource === 'wood' || cmd.resource === 'stone' || cmd.resource === 'gold'
            ? (cmd.resource as ResourceType)
            : undefined;
        eng.setBuildingRally(b.id, cmd.x, cmd.y, res, faction);
      }
      break;
    }
    case 'extra_worker': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b) eng.sendExtraWorkerToBuilding(b.id, faction);
      break;
    }
    case 'set_auto_economy': {
      const rawPlan =
        cmd.plan && typeof cmd.plan === 'object' ? (cmd.plan as Record<string, unknown>) : undefined;
      const plan = rawPlan
        ? {
            food: isFiniteNum(rawPlan.food) ? Math.max(0, Math.min(100, rawPlan.food)) : 0,
            wood: isFiniteNum(rawPlan.wood) ? Math.max(0, Math.min(100, rawPlan.wood)) : 0,
            stone: isFiniteNum(rawPlan.stone) ? Math.max(0, Math.min(100, rawPlan.stone)) : 0,
            gold: isFiniteNum(rawPlan.gold) ? Math.max(0, Math.min(100, rawPlan.gold)) : 0,
          }
        : undefined;
      eng.setSmartAutoEconomy(Boolean(cmd.enabled), plan, faction, true);
      break;
    }
    case 'queue_unit': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b && typeof cmd.unitType === 'string' && hasOwn(UNITS, cmd.unitType)) {
        eng.queueUnit(faction, b.id, cmd.unitType as UnitType);
      }
      break;
    }
    case 'queue_general': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b && typeof cmd.generalId === 'string' && hasOwn(GENERALS, cmd.generalId)) {
        eng.queueGeneral(faction, b.id, cmd.generalId as GeneralId);
      }
      break;
    }
    case 'research_tech': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b && typeof cmd.techId === 'string' && hasOwn(TECHS, cmd.techId)) {
        eng.researchTech(faction, b.id, cmd.techId as TechId);
      }
      break;
    }
    case 'upgrade_building': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b) eng.upgradeBuilding(faction, b.id);
      break;
    }
    case 'cancel_queue': {
      const b = getOwnedBuilding(cmd.buildingId);
      if (b && isFiniteNum(cmd.index) && Number.isInteger(cmd.index)) {
        eng.cancelQueueItem(faction, b.id, cmd.index);
      }
      break;
    }
    case 'advance_age': {
      eng.advanceAge(faction);
      break;
    }
    case 'market_trade': {
      if (
        (cmd.res === 'food' || cmd.res === 'wood' || cmd.res === 'stone') &&
        (cmd.mode === 'buy' || cmd.mode === 'sell')
      ) {
        eng.marketTrade(faction, cmd.res, cmd.mode);
      }
      break;
    }
    case 'ally_ping': {
      if (room.lanMode !== 'pvp' && isFiniteNum(cmd.x) && isFiniteNum(cmd.y)) {
        eng.pingAlly(cmd.x, cmd.y);
      }
      break;
    }
    case 'forfeit': {
      if (room.lanMode === 'pvp') {
        eng.phase = team === 'player' ? 'defeat' : 'victory';
      } else {
        eng.phase = 'defeat';
      }
      break;
    }
  }
}

function leaveSessionRoom(sess: ClientSession, explicitLeave: boolean): void {
  if (!sess.roomCode || !sess.slotKey) return;
  const room = rooms.get(sess.roomCode);
  const slotKey = sess.slotKey;
  sess.roomCode = null;
  sess.slotKey = null;
  if (!room) return;

  const slot = room.players[slotKey];
  if (!slot || slot.clientId !== sess.clientId) return;

  if (explicitLeave || room.status === 'lobby') {
    if (slot.disconnectTimer) clearTimeout(slot.disconnectTimer);
    if (slotKey === 'host') {
      // Host left -> promote guest to host in lobby or close active match
      if (room.status === 'lobby' && room.players.guest) {
        const guest = room.players.guest;
        room.players.host = {
          ...guest,
          slotKey: 'host',
          team: 'player',
          faction: 'player',
          ready: true,
        };
        delete room.players.guest;
        if (guest.ws) {
          const gSess = sessions.get(guest.ws);
          if (gSess) gSess.slotKey = 'host';
          sendJson(guest.ws, {
            type: 'room_joined',
            room: toRoomSummary(room),
            team: 'player',
            faction: 'player',
          });
        }
        broadcastRoomList();
      } else {
        const opp = room.players.guest;
        if (opp?.ws) {
          sendJson(opp.ws, { type: 'room_left', reason: 'host_left' });
        }
        destroyRoom(room.code);
      }
    } else {
      delete room.players.guest;
      if (room.status === 'playing' && room.engine && room.lanMode === 'pvp') {
        room.engine.phase = 'victory';
        room.status = 'ended';
        stopRoomSimulation(room);
        broadcastToRoom(room, { type: 'state', state: room.engine.exportNetState() });
      }
      broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
      broadcastRoomList();
    }
    return;
  }

  // Accidental Wi-Fi drop during match: keep slot for 35 seconds so player can reconnect
  slot.connected = false;
  slot.ws = null;
  broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
  if (slot.disconnectTimer) clearTimeout(slot.disconnectTimer);
  slot.disconnectTimer = setTimeout(() => {
    const r = rooms.get(room.code);
    if (!r) return;
    const s = r.players[slotKey];
    if (s && !s.connected) {
      if (r.status === 'playing' && r.engine) {
        if (r.lanMode === 'pvp') {
          r.engine.phase = slotKey === 'host' ? 'defeat' : 'victory';
          r.status = 'ended';
          stopRoomSimulation(r);
          broadcastToRoom(r, { type: 'state', state: r.engine.exportNetState() });
        } else if (slotKey === 'host') {
          // Host disconnected permanently in Co-op -> end room cleanly
          const guest = r.players.guest;
          if (guest?.ws) {
            sendJson(guest.ws, { type: 'room_left', reason: 'host_left' });
          }
          destroyRoom(r.code);
          return;
        }
      }
      delete r.players[slotKey];
      if (!r.players.host && !r.players.guest) {
        destroyRoom(r.code);
      } else {
        broadcastToRoom(r, { type: 'room_update', room: toRoomSummary(r) });
        broadcastRoomList();
      }
    }
  }, 35000);
}

async function boot() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/lan-info', (_req, res) => {
    const lanIps = getLanIPv4Addresses();
    const urls = lanIps.map((ip) => `http://${ip}:${PORT}`);
    res.json({ port: PORT, lanIps, urls });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_WS_PAYLOAD });

  wss.on('connection', (ws) => {
    const sess: ClientSession = {
      ws,
      clientId: makeClientId(),
      reconnectToken: makeReconnectToken(),
      name: 'Commander',
      roomCode: null,
      slotKey: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
    };
    sessions.set(ws, sess);

    sendJson(ws, {
      type: 'welcome',
      clientId: sess.clientId,
      reconnectToken: sess.reconnectToken,
      rooms: listRoomsSummary(),
    });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - sess.msgWindowStart >= 1000) {
        sess.msgWindowStart = now;
        sess.msgCount = 0;
      }
      sess.msgCount++;
      if (sess.msgCount > MAX_MSG_PER_SEC) {
        return;
      }

      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'hello': {
          const requestedClientId = sanitizeClientId(msg.clientId, sess.clientId);
          const providedToken =
            typeof msg.reconnectToken === 'string' && msg.reconnectToken.length >= 16 && msg.reconnectToken.length <= 128
              ? msg.reconnectToken
              : '';
          sess.name = sanitizeName(msg.name, sess.name);

          // Reconnect into an existing room slot only when both clientId and secret reconnectToken match
          if (providedToken) {
            for (const r of rooms.values()) {
              for (const slotKey of ['host', 'guest'] as const) {
                const slot = r.players[slotKey];
                if (
                  slot &&
                  slot.clientId === requestedClientId &&
                  tokensEqual(slot.reconnectToken, providedToken)
                ) {
                  sess.clientId = requestedClientId;
                  sess.reconnectToken = slot.reconnectToken;
                  if (slot.disconnectTimer) clearTimeout(slot.disconnectTimer);
                  slot.ws = ws;
                  slot.connected = true;
                  slot.name = sess.name;
                  syncRoomRoles(r);
                  sess.roomCode = r.code;
                  sess.slotKey = slotKey;
                  sendJson(ws, {
                    type: 'room_joined',
                    room: toRoomSummary(r),
                    team: slot.team,
                    faction: slot.faction,
                  });
                  if (r.status === 'playing' && r.engine) {
                    const civs = getRoomMatchCivs(r);
                    sendJson(ws, {
                      type: 'match_start',
                      seed: r.seed,
                      mapType: r.mapType,
                      mapSize: r.mapSize,
                      gameMode: r.gameMode,
                      playerCiv: civs.playerCiv,
                      enemyCiv: civs.enemyCiv,
                      allyCiv: civs.allyCiv,
                      enemy2Civ: civs.enemy2Civ,
                      lanMode: r.lanMode,
                      aiDifficulty: r.aiDifficulty,
                      aiPersonality: r.aiPersonality,
                      matchRules: r.matchRules,
                      team: slot.team,
                      faction: slot.faction,
                      customMap: r.customMap,
                    });
                    sendJson(ws, {
                      type: 'state',
                      state: r.engine.exportNetState(slot.team, r.lanMode === 'pvp'),
                    });
                  }
                  broadcastToRoom(r, { type: 'room_update', room: toRoomSummary(r) });
                  return;
                }
              }
            }
          }
          sess.clientId = requestedClientId;
          sendJson(ws, {
            type: 'welcome',
            clientId: sess.clientId,
            reconnectToken: sess.reconnectToken,
            rooms: listRoomsSummary(),
          });
          break;
        }

        case 'list_rooms': {
          sendJson(ws, { type: 'lan_rooms', rooms: listRoomsSummary() });
          break;
        }

        case 'host_room': {
          if (rooms.size >= MAX_ROOMS && !sess.roomCode) {
            sendJson(ws, {
              type: 'error',
              messageAr: 'تم الوصول إلى الحد الأقصى لعدد الغرف حالياً',
              messageEn: 'Maximum room limit reached',
            });
            return;
          }
          leaveSessionRoom(sess, true);
          const code = makeRoomCode();
          sess.name = sanitizeName(msg.name, 'Player 1');
          const cleanCustom = msg.customMap ? sanitizeCustomMap(msg.customMap) : null;
          const room: LanRoom = {
            code,
            mapType: cleanCustom ? biomeToMapType(cleanCustom.biome) : sanitizeMap(msg.mapType),
            mapSize: sanitizeMapSize(msg.mapSize),
            customMap: cleanCustom,
            gameMode: msg.gameMode === 'conquest' ? 'conquest' : 'classic',
            lanMode: sanitizeLanMode(msg.lanMode),
            aiDifficulty: sanitizeDifficulty(msg.aiDifficulty),
            aiPersonality: sanitizeAiPersonality(msg.aiPersonality),
            matchRules: sanitizeMatchRules(msg.matchRules),
            enemyCiv: sanitizeCiv(msg.enemyCiv, 'byzantine'),
            status: 'lobby',
            seed: Math.floor(Math.random() * 900000) + 10000,
            players: {
              host: {
                slotKey: 'host',
                team: 'player',
                faction: 'player',
                clientId: sess.clientId,
                reconnectToken: sess.reconnectToken,
                name: sess.name,
                civId: sanitizeCiv(msg.civId, 'islamic'),
                ready: true,
                connected: true,
                ws,
              },
            },
            engine: null,
            simInterval: null,
            lastTickMs: Date.now(),
            broadcastAccum: 0,
          };
          rooms.set(code, room);
          sess.roomCode = code;
          sess.slotKey = 'host';
          sendJson(ws, {
            type: 'room_joined',
            room: toRoomSummary(room),
            team: 'player',
            faction: 'player',
          });
          broadcastRoomList();
          break;
        }

        case 'join_room': {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, {
              type: 'error',
              messageAr: 'لم يتم العثور على الغرفة — تحقق من الرمز',
              messageEn: 'Room not found — check the room code',
            });
            return;
          }
          if (room.status !== 'lobby') {
            sendJson(ws, {
              type: 'error',
              messageAr: 'المباراة قد بدأت بالفعل في هذه الغرفة',
              messageEn: 'Match already started in this room',
            });
            return;
          }
          if (room.players.guest && room.players.guest.clientId !== sess.clientId) {
            sendJson(ws, {
              type: 'error',
              messageAr: 'الغرفة ممتلئة (لاعبان كحد أقصى)',
              messageEn: 'Room is full (2 players max)',
            });
            return;
          }
          leaveSessionRoom(sess, true);
          sess.name = sanitizeName(msg.name, 'Player 2');
          const hostCiv = room.players.host?.civId;
          let guestCiv = sanitizeCiv(msg.civId, 'byzantine');
          if (room.lanMode === 'pvp' && guestCiv === hostCiv && guestCiv === 'islamic') {
            guestCiv = 'byzantine';
          }
          const guestTeam: Team = room.lanMode === 'pvp' ? 'enemy' : 'player';
          const guestFaction: FactionId = room.lanMode === 'pvp' ? 'enemy' : 'ally';
          room.players.guest = {
            slotKey: 'guest',
            team: guestTeam,
            faction: guestFaction,
            clientId: sess.clientId,
            reconnectToken: sess.reconnectToken,
            name: sess.name,
            civId: guestCiv,
            ready: false,
            connected: true,
            ws,
          };
          sess.roomCode = code;
          sess.slotKey = 'guest';
          sendJson(ws, {
            type: 'room_joined',
            room: toRoomSummary(room),
            team: guestTeam,
            faction: guestFaction,
          });
          broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
          broadcastRoomList();
          break;
        }

        case 'leave_room': {
          leaveSessionRoom(sess, true);
          sendJson(ws, { type: 'room_left' });
          break;
        }

        case 'lobby_update': {
          if (!sess.roomCode || !sess.slotKey) return;
          const room = rooms.get(sess.roomCode);
          if (!room || room.status !== 'lobby') return;
          const slot = room.players[sess.slotKey];
          if (!slot) return;
          if (msg.civId !== undefined) slot.civId = sanitizeCiv(msg.civId, slot.civId);
          if (typeof msg.ready === 'boolean') slot.ready = msg.ready;
          if (typeof msg.name === 'string') {
            slot.name = sanitizeName(msg.name, slot.name);
            sess.name = slot.name;
          }
          if (sess.slotKey === 'host') {
            if (msg.customMap !== undefined) {
              if (msg.customMap === null) {
                room.customMap = null;
              } else {
                const cm = sanitizeCustomMap(msg.customMap);
                if (cm) {
                  room.customMap = cm;
                  room.mapType = biomeToMapType(cm.biome);
                }
              }
            }
            if (msg.mapType !== undefined) {
              room.mapType = sanitizeMap(msg.mapType);
              if (msg.customMap === undefined) room.customMap = null;
            }
            if (msg.mapSize !== undefined) {
              room.mapSize = sanitizeMapSize(msg.mapSize);
            }
            if (msg.gameMode === 'classic' || msg.gameMode === 'conquest') room.gameMode = msg.gameMode;
            if (msg.lanMode !== undefined) {
              room.lanMode = sanitizeLanMode(msg.lanMode);
              syncRoomRoles(room);
            }
            if (msg.aiDifficulty !== undefined) {
              room.aiDifficulty = sanitizeDifficulty(msg.aiDifficulty);
            }
            if (msg.aiPersonality !== undefined) {
              room.aiPersonality = sanitizeAiPersonality(msg.aiPersonality);
            }
            if (msg.matchRules !== undefined) {
              room.matchRules = sanitizeMatchRules(msg.matchRules);
            }
            if (msg.enemyCiv !== undefined) {
              room.enemyCiv = sanitizeCiv(msg.enemyCiv, room.enemyCiv);
            }
          }
          broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
          broadcastRoomList();
          break;
        }

        case 'start_match': {
          if (!sess.roomCode || sess.slotKey !== 'host') return;
          const room = rooms.get(sess.roomCode);
          if (!room || room.status !== 'lobby') return;
          if (!room.players.guest || !room.players.guest.connected) {
            sendJson(ws, {
              type: 'error',
              messageAr: 'بانتظار انضمام اللاعب الثاني عبر الشبكة',
              messageEn: 'Waiting for Player 2 to join over Wi-Fi',
            });
            return;
          }
          if (!room.players.guest.ready) {
            sendJson(ws, {
              type: 'error',
              messageAr: 'اللاعب الثاني لم يضغط زر (جاهز) بعد',
              messageEn: 'Player 2 is not Ready yet',
            });
            return;
          }
          startRoomMatch(room);
          break;
        }

        case 'rematch': {
          if (!sess.roomCode || !sess.slotKey) return;
          const room = rooms.get(sess.roomCode);
          if (!room || !room.players.host || !room.players.guest) return;
          stopRoomSimulation(room);
          room.engine = null;
          room.status = 'lobby';
          room.players.host.ready = true;
          room.players.guest.ready = false;
          syncRoomRoles(room);
          broadcastToRoom(room, { type: 'room_update', room: toRoomSummary(room) });
          broadcastRoomList();
          break;
        }

        case 'ping': {
          sendJson(ws, { type: 'pong', ts: msg.ts });
          break;
        }

        case 'cmd': {
          if (!sess.roomCode || !sess.slotKey) return;
          const room = rooms.get(sess.roomCode);
          if (!room || room.status !== 'playing') return;
          const slot = room.players[sess.slotKey];
          if (!slot) return;
          applyPvPCommand(room, slot.team, slot.faction, msg.cmd);
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveSessionRoom(sess, false);
      sessions.delete(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLanIPv4Addresses();
    console.log(`[Crown & Bastion] Server listening on http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`[Wi-Fi LAN] Join URL(s): ${ips.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
    }
  });
}

boot().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
