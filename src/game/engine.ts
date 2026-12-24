import {
  AGES,
  ALL_CAMPAIGN_CHAPTERS,
  BUILDINGS,
  CAMPAIGN_CHAPTERS,
  canAfford,
  CIVILIZATIONS,
  CIV_LIST,
  DEFAULT_MATCH_RULES,
  GENERAL_LIST,
  GENERALS,
  getCampaignChapter,
  getMapSizeTiles,
  getUpgradeCost,
  MAP_SIZE,
  R,
  refundResources,
  spendResources,
  STARTING_RESOURCES_PRESETS,
  TECHS,
  UNITS,
  WALL_ATTACHMENTS,
} from './catalog';
import { biomeToMapType, customMapToWorld } from './customMaps';
import { computeShapeFormationSlots } from './formations';
import { generateWorld } from './mapGen';
import { findGridPathAStar } from './pathfinding';
import {
  decodeFogCompact,
  decodeTilesCompact,
  encodeFogCompact,
  encodeTilesCompact,
  validateRawTilesMatrix,
} from './saveCodec';
import {
  createInitialIslamicObjectives,
  ISLAMIC_MISSION_SETUPS,
  updateIslamicMissionObjectives,
} from './islamicCampaign';
import {
  createInitialOttomanObjectives,
  OTTOMAN_MISSION_SETUPS,
  updateOttomanMissionObjectives,
} from './ottomanCampaign';
import { sfx } from './sound';
import {
  AgeNumber,
  AIAggression,
  AIPersonality,
  ArmyFilterCategory,
  AttackPing,
  Building,
  BuildingType,
  CampaignDialogueLine,
  CampaignId,
  CampaignObjective,
  CivId,
  CommandMode,
  ControlPoint,
  CustomMapData,
  DayPhase,
  Difficulty,
  DragShape,
  EconomyAllocation,
  FactionId,
  FormationType,
  GameMode,
  GamePhase,
  GeneralId,
  HistoryPoint,
  HudSnapshot,
  LanMode,
  LocalizedText,
  MapSize,
  MapTile,
  MapType,
  MatchFormat,
  MatchRules,
  NeutralSite,
  Particle,
  Projectile,
  Relic,
  ResourceNode,
  ResourceType,
  SelectedSummary,
  Sheep,
  Team,
  TeamState,
  TechId,
  TradingPost,
  Trap,
  Unit,
  UnitType,
  WallAttachmentType,
  WeatherType,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function getStartingEraAge(preset: MatchRules['startingEra']): AgeNumber {
  if (preset === 'age4') return 4;
  if (preset === 'age3') return 3;
  if (preset === 'war_ready') return 2;
  return 1;
}

function createTeamState(
  team: Team,
  diff: Difficulty,
  civId: CivId = 'umayyad',
  faction?: FactionId,
  rules: MatchRules = DEFAULT_MATCH_RULES
): TeamState {
  const preset =
    STARTING_RESOURCES_PRESETS.find((p) => p.id === rules.startingResources)?.resources ||
    R(380, 380, 240, 180);
  const startAge = getStartingEraAge(rules.startingEra);
  const eraBonus =
    startAge === 4
      ? { f: 650, w: 650, s: 400, g: 650 }
      : startAge === 3
      ? { f: 300, w: 300, s: 200, g: 300 }
      : { f: 0, w: 0, s: 0, g: 0 };
  const bonus = team === 'enemy' && diff === 'hard' ? 120 : 0;
  return {
    team,
    faction: faction || team,
    civId,
    resources: R(
      preset.food + eraBonus.f + bonus,
      preset.wood + eraBonus.w + bonus,
      preset.stone + eraBonus.s + bonus,
      preset.gold + eraBonus.g + bonus
    ),
    age: startAge,
    ageProgress: 0,
    ageTotalTime: 0,
    techs: [],
    recruitedGenerals: [],
    population: 0,
    popCap: civId === 'mongol' ? 15 : 10,
    kills: 0,
    buildingsLost: 0,
    unitsTrained: 0,
    resourcesGathered: 0,
    autoEconomy: false,
    economyPlan: { food: 25, wood: 25, stone: 25, gold: 25 },
    buildingLevels: {},
  };
}

interface AIBrainState {
  strategy: 'eco_boom' | 'early_raid' | 'army_mass' | 'siege_push' | 'base_defense' | 'counter_offensive';
  phase: 'building' | 'rallying' | 'raiding' | 'assaulting' | 'defending' | 'regrouping';
  rallyX: number;
  rallyY: number;
  lastThreatTime: number;
  nextAssaultAt: number;
  nextRaidAt: number;
  nextScoutAt: number;
  raidUnitIds: number[];
  assaultUnitIds: number[];
  assaultTargetX?: number;
  assaultTargetY?: number;
  assaultTargetKind?: 'army' | 'workers' | 'forward' | 'tower' | 'main_base' | 'neutral';
  intel: {
    enemyInfantry: number;
    enemyCavalry: number;
    enemyRanged: number;
    enemySiege: number;
    enemyPower: number;
    enemyTowers: number;
    enemyWalled: boolean;
    exposedWorkers: { x: number; y: number; count: number } | null;
    forwardEnemyArmy: { x: number; y: number; power: number } | null;
    forwardEnemyBId?: number;
    mainEnemyBId?: number;
  };
}

export class RTSEngine {
  public tiles: MapTile[][] = [];
  public resources: ResourceNode[] = [];
  public buildings: Building[] = [];
  public units: Unit[] = [];
  public projectiles: Projectile[] = [];
  public traps: Trap[] = [];
  public particles: Particle[] = [];

  public teams: Record<Team, TeamState>;
  public phase: GamePhase = 'title';
  public difficulty: Difficulty = 'normal';
  public gameMode: GameMode = 'classic';
  public aiAggression: AIAggression = 'balanced';
  public aiPersonalityPreset: AIPersonality = 'balanced';
  public aiPersonality: Exclude<AIPersonality, 'random'> = 'balanced';
  public matchRules: MatchRules = { ...DEFAULT_MATCH_RULES };
  public time = 0;

  public waveNumber = 0;
  public readonly maxWaves = 8;
  public controlPoints: ControlPoint[] = [];
  public playerControlScore = 0;
  public enemyControlScore = 0;
  public attackPings: AttackPing[] = [];
  public lastAlertPos: { x: number; y: number } | null = null;
  public history: HistoryPoint[] = [];
  private historyTimer = 0;
  private lastPingAt = new Map<string, number>();

  // === AoE2 Classic Entities ===
  public relics: Relic[] = [];
  public tradingPosts: TradingPost[] = [];
  public sheep: Sheep[] = [];
  public wonderOwner: Team | null = null;
  public wonderTimeLeft = 0;
  public readonly wonderMaxTime = 180;
  private wonderLastAlert = 999;
  private autoReseedTimer = 0;

  // === Expansion: Civilizations, Campaign, Day/Night, Weather, Maps, Formats & Sites ===
  public playerCiv: CivId = 'umayyad';
  public enemyCiv: CivId = 'byzantine';
  public campaignId: CampaignId | null = null;
  public campaignObjectives: CampaignObjective[] = [];
  public campaignDialogue: CampaignDialogueLine[] = [];
  private midDialogueShown = false;
  private campaignDialogueTimer = 0;
  private enemyMilitaryDestroyed = 0;
  public dayTime = 0.34; // 0..1 (0.28..0.68 = bright day)
  public weather: WeatherType = 'clear';
  private weatherTimer = 48;
  public lightningFlash = 0;

  public mapType: MapType = 'river_crossing';
  public mapSizePreset: MapSize = 'medium';
  public mapSize = MAP_SIZE;
  public customMapName: string | null = null;
  public matchFormat: MatchFormat = '1v1';
  public currentFormation: FormationType = 'none';
  public dragShape: DragShape = 'line';
  public localTeam: Team = 'player';
  public localFaction: FactionId = 'player';
  public coopAiCount: 0 | 1 | 2 = 0;
  public isMultiplayer = false;
  public pvpMode = false;
  public matchSeed = 1337;
  public neutralSites: NeutralSite[] = [];
  public subTeams: {
    ally?: TeamState & { start: { x: number; y: number }; targetX?: number; targetY?: number };
    enemy2?: TeamState & { start: { x: number; y: number } };
  } = {};

  public playerStart = { x: 11, y: 43 };
  public enemyStart = { x: 43, y: 11 };

  public selectedUnitIds: Set<number> = new Set();
  public selectedBuildingId: number | null = null;
  public dragSelectMode = false;
  public commandMode: CommandMode = 'none';
  public placingBuilding: BuildingType | null = null;
  public placingWallAttachment: WallAttachmentType | null = null;

  public alertText: LocalizedText | null = null;
  private alertTimer = 0;

  private nextId = 1;
  private nextResourceId = 1;
  private aiTimer = 0;
  private aiWaveTimer = 55;
  private aiBrains: Map<FactionId, AIBrainState> = new Map();
  private passiveTimer = 0;
  private autoEcoTimer = 0;
  private fords: { x: number; y: number }[] = [];
  /** 0 = unexplored, 1 = explored (shrouded), 2 = currently visible */
  public fog: Uint8Array = new Uint8Array(MAP_SIZE * MAP_SIZE);
  private fogTimer = 0;
  /** Bit 1 = solid for player, Bit 2 = solid for enemy */
  private blockedGrid: Uint8Array = new Uint8Array(MAP_SIZE * MAP_SIZE);
  private steerState: Map<
    number,
    { side: number; path: { x: number; y: number }[]; goalX: number; goalY: number; recalcAt: number }
  > = new Map();

  constructor() {
    this.teams = {
      player: createTeamState('player', 'normal', 'umayyad', 'player'),
      enemy: createTeamState('enemy', 'normal', 'byzantine', 'enemy'),
    };
    this.reset('normal', false, 'classic', 'balanced', 'umayyad', 'byzantine', null, 'river_crossing', '1v1');
  }

  public getFactionTeam(faction: FactionId): Team {
    return faction === 'player' || faction === 'ally' ? 'player' : 'enemy';
  }

  public getFactionState(faction: FactionId): TeamState {
    if (faction === 'ally' && this.subTeams.ally) return this.subTeams.ally;
    if (faction === 'enemy2' && this.subTeams.enemy2) return this.subTeams.enemy2;
    return this.teams[this.getFactionTeam(faction)];
  }

  public getEntityFaction(e: { team: Team; faction?: FactionId }): FactionId {
    return e.faction || e.team;
  }

  public getFactionStart(faction: FactionId): { x: number; y: number } {
    if (faction === 'ally' && this.subTeams.ally) return this.subTeams.ally.start;
    if (faction === 'enemy2' && this.subTeams.enemy2) return this.subTeams.enemy2.start;
    return faction === 'player' || faction === 'ally' ? this.playerStart : this.enemyStart;
  }

  public reset(
    difficulty: Difficulty = 'normal',
    startPlaying = true,
    gameMode: GameMode = this.gameMode,
    aiAggression: AIAggression = this.aiAggression,
    playerCiv: CivId = this.playerCiv,
    enemyCiv: CivId = this.enemyCiv,
    campaignChapterId: CampaignId | null = this.campaignId,
    mapType: MapType = this.mapType,
    matchFormat: MatchFormat = this.matchFormat,
    customSeed?: number,
    customMap?: CustomMapData | null,
    factionCivOverrides?: { ally?: CivId; enemy2?: CivId },
    mapSize: MapSize = this.mapSizePreset,
    matchRules: MatchRules = this.matchRules,
    aiPersonality: AIPersonality = this.aiPersonalityPreset
  ): void {
    this.isMultiplayer = false;
    this.pvpMode = false;
    this.localTeam = 'player';
    this.localFaction = 'player';
    this.coopAiCount = 0;
    this.gameMode = gameMode;
    this.aiPersonalityPreset = aiPersonality;
    const realPersonalities: Exclude<AIPersonality, 'random'>[] = [
      'balanced',
      'rusher',
      'defender',
      'boomer',
      'siege_master',
    ];
    this.aiPersonality =
      aiPersonality === 'random'
        ? realPersonalities[Math.floor(Math.random() * realPersonalities.length)]
        : aiPersonality;
    this.aiAggression =
      this.aiPersonality === 'rusher'
        ? 'aggressive'
        : this.aiPersonality === 'defender'
        ? 'defensive'
        : aiAggression;
    this.matchRules =
      gameMode === 'campaign'
        ? { ...DEFAULT_MATCH_RULES }
        : {
            startingResources: matchRules?.startingResources || 'normal',
            popCap: matchRules?.popCap || 80,
            startingEra: matchRules?.startingEra || 'standard',
          };
    const ch =
      gameMode === 'campaign'
        ? getCampaignChapter(campaignChapterId || 1) || ALL_CAMPAIGN_CHAPTERS[0]
        : null;
    this.campaignId = ch ? ch.id : null;
    this.difficulty = ch ? ch.difficulty : difficulty;
    this.playerCiv = ch ? ch.civId : playerCiv;
    this.enemyCiv = ch ? ch.enemyCivId : enemyCiv;
    if (ch?.aiPersonality && ch.aiPersonality !== 'random') {
      this.aiPersonality = ch.aiPersonality;
      this.aiAggression =
        ch.aiPersonality === 'rusher'
          ? 'aggressive'
          : ch.aiPersonality === 'defender'
          ? 'defensive'
          : 'balanced';
    }
    const activeCustom = !ch && customMap ? customMap : null;
    this.customMapName = activeCustom ? activeCustom.name : null;
    this.mapType = ch ? (ch.mapType || 'river_crossing') : activeCustom ? biomeToMapType(activeCustom.biome) : mapType;
    this.matchFormat = ch || gameMode === 'survival' ? '1v1' : matchFormat;
    this.currentFormation = 'none';
    this.dragShape = 'line';
    this.campaignObjectives = [];
    this.campaignDialogue = [];
    this.midDialogueShown = false;
    this.campaignDialogueTimer = 0;
    this.enemyMilitaryDestroyed = 0;
    this.dayTime = 0.34;
    this.weather = 'clear';
    this.weatherTimer = 48;
    this.lightningFlash = 0;

    this.phase = startPlaying ? 'playing' : 'title';
    this.time = 0;
    this.aiTimer = 0;
    this.aiBrains.clear();
    this.waveNumber = 0;
    this.aiWaveTimer =
      gameMode === 'survival'
        ? 32
        : this.aiPersonality === 'rusher'
        ? 28
        : this.aiPersonality === 'defender'
        ? 76
        : this.aiPersonality === 'boomer'
        ? 70
        : this.aiPersonality === 'siege_master'
        ? 60
        : this.aiAggression === 'aggressive'
        ? 36
        : this.aiAggression === 'defensive'
        ? 72
        : this.difficulty === 'easy'
        ? 70
        : this.difficulty === 'hard'
        ? 40
        : 52;
    this.passiveTimer = 0;
    this.autoEcoTimer = 0;
    this.historyTimer = 0;
    this.nextId = 1;
    this.playerControlScore = 0;
    this.enemyControlScore = 0;
    this.attackPings = [];
    this.lastAlertPos = null;
    this.lastPingAt.clear();
    this.history = [];

    const seed = customSeed ?? (ch ? ch.seed : startPlaying ? Math.floor(Math.random() * 9000 + 100) : 1337);
    this.matchSeed = seed;
    this.mapSizePreset = ch ? (ch.mapSize || 'medium') : mapSize;
    this.mapSize = activeCustom ? activeCustom.size : getMapSizeTiles(this.mapSizePreset);
    const world = activeCustom
      ? customMapToWorld(activeCustom, this.matchFormat)
      : generateWorld(seed, this.mapType, this.matchFormat, this.mapSize);
    this.tiles = world.tiles;
    this.mapSize = this.tiles.length || this.mapSize;
    this.fog = new Uint8Array(this.mapSize * this.mapSize);
    this.blockedGrid = new Uint8Array(this.mapSize * this.mapSize);
    this.resources = world.resources;
    this.playerStart = world.playerStart;
    this.enemyStart = world.enemyStart;
    this.nextResourceId = world.nextResourceId;

    this.buildings = [];
    this.units = [];
    this.projectiles = [];
    this.traps = [];
    this.particles = [];
    this.neutralSites = [];
    this.subTeams = {};
    this.selectedUnitIds.clear();
    this.steerState.clear();
    this.selectedBuildingId = null;
    this.commandMode = 'none';
    this.placingBuilding = null;
    this.placingWallAttachment = null;
    this.alertText = null;
    this.alertTimer = 0;

    const effectiveRules: MatchRules = ch ? { ...DEFAULT_MATCH_RULES } : this.matchRules;
    this.teams = {
      player: createTeamState('player', this.difficulty, this.playerCiv, 'player', effectiveRules),
      enemy: createTeamState('enemy', this.difficulty, this.enemyCiv, 'enemy', effectiveRules),
    };
    const otherCivs = CIV_LIST.filter((c) => c !== this.playerCiv && c !== this.enemyCiv);
    if ((this.matchFormat === '2v2' || this.matchFormat === '2v1') && world.allyStart) {
      const allyCiv = factionCivOverrides?.ally || otherCivs[0] || 'french';
      this.subTeams.ally = {
        ...createTeamState('player', this.difficulty, allyCiv, 'ally', effectiveRules),
        start: world.allyStart,
      };
    }
    if ((this.matchFormat === '1v2' || this.matchFormat === '2v2') && world.enemy2Start) {
      const enemy2Civ = factionCivOverrides?.enemy2 || otherCivs[1] || otherCivs[0] || 'ottoman';
      this.subTeams.enemy2 = {
        ...createTeamState('enemy', this.difficulty, enemy2Civ, 'enemy2', effectiveRules),
        start: world.enemy2Start,
      };
    }
    if (this.mapType === 'siege_arena') {
      const boostRes = (ts: TeamState) => {
        ts.resources.food += 450;
        ts.resources.wood += 450;
        ts.resources.stone += 450;
        ts.resources.gold += 450;
      };
      boostRes(this.teams.player);
      boostRes(this.teams.enemy);
      if (this.subTeams.ally) boostRes(this.subTeams.ally);
      if (this.subTeams.enemy2) boostRes(this.subTeams.enemy2);
    }

    // Find ford center tiles for smart river routing
    this.fords = [];
    const fordBuckets = new Map<number, { sx: number; sy: number; n: number }>();
    for (let y = 0; y < this.mapSize; y++) {
      for (let x = 0; x < this.mapSize; x++) {
        if (this.tiles[y][x].terrain === 'ford') {
          const b = Math.floor(y / 8);
          const cur = fordBuckets.get(b) || { sx: 0, sy: 0, n: 0 };
          cur.sx += x + 0.5;
          cur.sy += y + 0.5;
          cur.n += 1;
          fordBuckets.set(b, cur);
        }
      }
    }
    for (const v of fordBuckets.values()) {
      this.fords.push({ x: v.sx / v.n, y: v.sy / v.n });
    }

    // Spawn symmetrical starter kingdoms (same rules for player, ally, enemy, enemy2)
    this.spawnStarterBase('player', this.playerStart.x, this.playerStart.y, 1, -1);
    this.spawnStarterBase('enemy', this.enemyStart.x, this.enemyStart.y, -1, 1);
    if (this.subTeams.ally) {
      this.spawnStarterBase('ally', this.subTeams.ally.start.x, this.subTeams.ally.start.y, 1, 1);
    }
    if (this.subTeams.enemy2) {
      this.spawnStarterBase('enemy2', this.subTeams.enemy2.start.x, this.subTeams.enemy2.start.y, -1, -1);
    }

    const mScale = this.mapSize / 56;
    const sPos = (x: number, y: number) => ({
      x: clamp(Math.round(x * mScale), 3, this.mapSize - 4),
      y: clamp(Math.round(y * mScale), 3, this.mapSize - 4),
    });

    // Place a couple of hidden enemy traps guarding the central approaches (detectable by Scout & Beacon Tower)
    const trapCoords = [
      sPos(29, 20),
      sPos(34, 18),
      sPos(24, 27),
      sPos(36, 14),
    ];
    for (const tc of trapCoords) {
      if (this.isTileWalkable(tc.x, tc.y)) {
        this.traps.push({
          id: this.nextId++,
          team: 'enemy',
          x: tc.x + 0.5,
          y: tc.y + 0.5,
          damage: 55,
          radius: 1.4,
          revealedToPlayer: false,
          revealedToEnemy: true,
          triggered: false,
        });
      }
    }

    // Place Conquest Banner Landmarks (custom map points if defined, else diagonal corridor)
    this.controlPoints = [];
    if (activeCustom?.controlPoints && activeCustom.controlPoints.length > 0) {
      activeCustom.controlPoints.forEach((cp, idx) => {
        const safe = this.findSafeSpawnTile(cp.x + 0.5, cp.y + 0.5, 'player');
        this.controlPoints.push({
          id: idx + 1,
          name: { ar: `راية المعلم ${idx + 1}`, en: `Banner ${idx + 1}` },
          x: safe.x,
          y: safe.y,
          owner: 'neutral',
          progress: 0,
        });
      });
    } else {
      const cpDefs: { ar: string; en: string; fx: number; fy: number }[] = [
        { ar: 'راية الشمال', en: 'North Banner', fx: Math.round(19 * mScale), fy: Math.round(19 * mScale) },
        { ar: 'راية الجسر الأوسط', en: 'Center Bridge', fx: Math.round(28 * mScale), fy: Math.round(28 * mScale) },
        { ar: 'راية الجنوب', en: 'South Banner', fx: Math.round(37 * mScale), fy: Math.round(37 * mScale) },
      ];
      cpDefs.forEach((d, idx) => {
        const f = this.fords[idx];
        this.controlPoints.push({
          id: idx + 1,
          name: { ar: d.ar, en: d.en },
          x: f ? f.x : d.fx,
          y: f ? f.y : d.fy,
          owner: 'neutral',
          progress: 0,
        });
      });
    }

    // Spawn 3 Golden Relics across central/flank approaches (for Monks!)
    this.wonderOwner = null;
    this.wonderTimeLeft = 0;
    this.wonderLastAlert = 999;
    this.autoReseedTimer = 0;
    this.relics = [];
    this.rebuildBlockedGrid();
    const relicCoords = [
      sPos(27, 27),
      sPos(16, 18),
      sPos(38, 36),
    ];
    for (const rc of relicCoords) {
      const safe = this.findSafeSpawnTile(rc.x, rc.y, 'player');
      this.relics.push({ id: this.nextId++, x: safe.x, y: safe.y });
    }

    // Deterministic/per-round PRNG for randomized neutral buildings (LAN passes customSeed for exact sync)
    let prngState =
      customSeed !== undefined
        ? (customSeed ^ 0x9e3779b9) >>> 0
        : startPlaying
        ? Math.floor(Math.random() * 0xffffffff) >>> 0
        : (seed ^ 0x9e3779b9) >>> 0;
    const nextSiteRand = (): number => {
      prngState = (prngState + 0x6d2b79f5) >>> 0;
      let t = Math.imul(prngState ^ (prngState >>> 15), 1 | prngState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const baseCenters: { x: number; y: number }[] = [
      this.playerStart,
      this.enemyStart,
      ...(this.subTeams.ally ? [this.subTeams.ally.start] : []),
      ...(this.subTeams.enemy2 ? [this.subTeams.enemy2.start] : []),
    ];
    const placedFeatures: { x: number; y: number }[] = [
      ...this.controlPoints.map((c) => ({ x: c.x, y: c.y })),
      ...this.relics.map((r) => ({ x: r.x, y: r.y })),
    ];

    const pickRandomBuildingSpot = (
      minBaseDist: number,
      minFeatureDist: number,
      box?: { minX: number; maxX: number; minY: number; maxY: number }
    ): { x: number; y: number } => {
      const margin = 4;
      const lo = margin;
      const hi = this.mapSize - margin - 1;
      const bx0 = box ? clamp(Math.floor(box.minX), lo, hi) : lo;
      const bx1 = box ? clamp(Math.floor(box.maxX), lo, hi) : hi;
      const by0 = box ? clamp(Math.floor(box.minY), lo, hi) : lo;
      const by1 = box ? clamp(Math.floor(box.maxY), lo, hi) : hi;

      const tryRange = (
        x0: number,
        x1: number,
        y0: number,
        y1: number,
        bDist: number,
        fDist: number,
        attempts: number
      ): { x: number; y: number } | null => {
        const spanX = Math.max(1, x1 - x0 + 1);
        const spanY = Math.max(1, y1 - y0 + 1);
        for (let i = 0; i < attempts; i++) {
          const tx = x0 + Math.floor(nextSiteRand() * spanX);
          const ty = y0 + Math.floor(nextSiteRand() * spanY);
          const tile = this.tiles[ty]?.[tx];
          if (!tile || !tile.walkable || !tile.buildable) continue;
          if (tile.terrain === 'water' || tile.terrain === 'river' || tile.terrain === 'ford' || tile.terrain === 'rocky') {
            continue;
          }
          if (!this.isTileWalkable(tx, ty)) continue;
          const cx = tx + 0.5;
          const cy = ty + 0.5;
          if (baseCenters.some((b) => Math.hypot(b.x - cx, b.y - cy) < bDist)) continue;
          if (placedFeatures.some((f) => Math.hypot(f.x - cx, f.y - cy) < fDist)) continue;
          if (this.resources.some((r) => Math.abs(r.tileX - tx) <= 1 && Math.abs(r.tileY - ty) <= 1)) continue;
          return this.findSafeSpawnTile(cx, cy, 'player');
        }
        return null;
      };

      const found =
        tryRange(bx0, bx1, by0, by1, minBaseDist, minFeatureDist, 140) ||
        tryRange(lo, hi, lo, hi, minBaseDist, minFeatureDist, 120) ||
        tryRange(lo, hi, lo, hi, Math.max(6, minBaseDist * 0.65), Math.max(4, minFeatureDist * 0.55), 100);
      if (found) {
        placedFeatures.push(found);
        return found;
      }
      const fallback = this.findSafeSpawnTile(this.mapSize * 0.5, this.mapSize * 0.5, 'player');
      placedFeatures.push(fallback);
      return fallback;
    };

    const compassName = (x: number, y: number, kind: 'tp' | 'merc_camp' | 'ancient_mine'): LocalizedText => {
      const half = this.mapSize * 0.5;
      const dx = x - half;
      const dy = y - half;
      const dir =
        Math.abs(dy) >= Math.abs(dx)
          ? dy < 0
            ? { ar: 'الشمالي', arF: 'الشمالية', en: 'North' }
            : { ar: 'الجنوبي', arF: 'الجنوبية', en: 'South' }
          : dx < 0
          ? { ar: 'الغربي', arF: 'الغربية', en: 'West' }
          : { ar: 'الشرقي', arF: 'الشرقية', en: 'East' };
      if (kind === 'tp') {
        return { ar: `محطة التجارة ${dir.arF}`, en: `${dir.en} Trading Post` };
      }
      if (kind === 'merc_camp') {
        return { ar: `معسكر المرتزقة ${dir.ar}`, en: `${dir.en} Mercenary Camp` };
      }
      return { ar: `المنجم القديم ${dir.ar}`, en: `${dir.en} Ancient Mine` };
    };

    // Spawn 2 Neutral Trading Posts at randomized locations each new round (for Trade Carts!)
    this.tradingPosts = [];
    const tpHalf = Math.floor(this.mapSize * 0.45);
    const tpBoxes = [
      { minX: 4, maxX: tpHalf, minY: 4, maxY: this.mapSize - 5 },
      { minX: this.mapSize - tpHalf, maxX: this.mapSize - 5, minY: 4, maxY: this.mapSize - 5 },
    ];
    if (nextSiteRand() < 0.5) {
      // Alternate between east-west split and north-south split randomly
      tpBoxes[0] = { minX: 4, maxX: this.mapSize - 5, minY: 4, maxY: tpHalf };
      tpBoxes[1] = { minX: 4, maxX: this.mapSize - 5, minY: this.mapSize - tpHalf, maxY: this.mapSize - 5 };
    }
    for (const box of tpBoxes) {
      const spot = pickRandomBuildingSpot(9.5, 11, box);
      this.tradingPosts.push({
        id: this.nextId++,
        name: compassName(spot.x, spot.y, 'tp'),
        x: spot.x,
        y: spot.y,
      });
    }

    // Spawn starter Sheep herds near both bases (classic AoE2 opening economy!)
    this.sheep = [];
    const spawnHerd = (bx: number, by: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.4;
        const safe = this.findSafeSpawnTile(bx + Math.cos(ang) * 4.8, by + Math.sin(ang) * 4.8, 'player');
        this.sheep.push({
          id: this.nextId++,
          x: safe.x,
          y: safe.y,
          owner: 'neutral',
          food: 100,
          maxFood: 100,
          animTime: Math.random() * 10,
        });
      }
    };
    spawnHerd(this.playerStart.x + 2, this.playerStart.y - 3, 4);
    spawnHerd(this.enemyStart.x - 2, this.enemyStart.y + 3, 4);
    if (this.subTeams.ally) spawnHerd(this.subTeams.ally.start.x + 3, this.subTeams.ally.start.y + 2, 3);
    if (this.subTeams.enemy2) spawnHerd(this.subTeams.enemy2.start.x - 3, this.subTeams.enemy2.start.y - 2, 3);

    // Spawn Capturable Neutral Strongholds (custom map placements if present, else randomized per match)
    if (activeCustom?.neutralSites && activeCustom.neutralSites.length > 0) {
      activeCustom.neutralSites.forEach((ns, idx) => {
        const safe = this.findSafeSpawnTile(ns.x, ns.y, 'player');
        this.neutralSites.push({
          id: idx + 1,
          kind: ns.kind,
          name:
            ns.name ||
            (ns.kind === 'merc_camp'
              ? { ar: `معسكر المرتزقة ${idx + 1}`, en: `Mercenary Camp ${idx + 1}` }
              : { ar: `المنجم القديم ${idx + 1}`, en: `Ancient Mine ${idx + 1}` }),
          x: safe.x,
          y: safe.y,
          owner: 'neutral',
          progress: 0,
          spawnTimer: 8,
        });
      });
    } else {
      const mid = Math.floor(this.mapSize * 0.5);
      const pad = 4;
      const quadrants = [
        { minX: pad, maxX: mid + 3, minY: pad, maxY: mid + 3 },
        { minX: mid - 3, maxX: this.mapSize - pad - 1, minY: mid - 3, maxY: this.mapSize - pad - 1 },
        { minX: pad, maxX: mid + 3, minY: mid - 3, maxY: this.mapSize - pad - 1 },
        { minX: mid - 3, maxX: this.mapSize - pad - 1, minY: pad, maxY: mid + 3 },
      ];
      // Fisher-Yates shuffle of quadrants so camp/mine positions and types randomize each match
      for (let i = quadrants.length - 1; i > 0; i--) {
        const j = Math.floor(nextSiteRand() * (i + 1));
        [quadrants[i], quadrants[j]] = [quadrants[j], quadrants[i]];
      }
      const kinds: NeutralSite['kind'][] = ['merc_camp', 'merc_camp', 'ancient_mine', 'ancient_mine'];
      kinds.forEach((kind, idx) => {
        const spot = pickRandomBuildingSpot(9.5, 8.5, quadrants[idx]);
        this.neutralSites.push({
          id: idx + 1,
          kind,
          name: compassName(spot.x, spot.y, kind),
          x: spot.x,
          y: spot.y,
          owner: 'neutral',
          progress: 0,
          spawnTimer: 8,
        });
      });
    }

    if (ch) {
      this.setupCampaignChapter(ch.id);
    }

    this.recalcPopulation('player');
    this.recalcPopulation('enemy');
    if (this.subTeams.ally) this.recalcPopulation('ally');
    if (this.subTeams.enemy2) this.recalcPopulation('enemy2');
    this.fog.fill(0);
    this.fogTimer = 0;
    this.updateFogOfWar();
    this.recordHistoryPoint();
  }

  private recordHistoryPoint(): void {
    const sumRes = (r: { food: number; wood: number; stone: number; gold: number }) =>
      Math.round(r.food + r.wood + r.stone + r.gold);
    this.history.push({
      t: Math.round(this.time),
      playerRes: sumRes(this.teams.player.resources),
      enemyRes: sumRes(this.teams.enemy.resources),
      playerUnits: this.units.filter((u) => u.team === 'player').length,
      enemyUnits: this.units.filter((u) => u.team === 'enemy').length,
      playerKills: this.teams.player.kills,
      enemyKills: this.teams.enemy.kills,
    });
    if (this.history.length > 40) this.history.shift();
  }

  public pushAttackPing(x: number, y: number, kind: AttackPing['kind'] = 'attack', playSound = true): void {
    const bucket = `${kind}:${Math.floor(x / 6)}:${Math.floor(y / 6)}`;
    const prev = this.lastPingAt.get(bucket) ?? -99;
    if (this.time - prev < 3.0) return;
    this.lastPingAt.set(bucket, this.time);
    this.lastAlertPos = { x, y };
    this.attackPings.push({ x, y, life: 5.5, maxLife: 5.5, kind });
    if (this.attackPings.length > 8) this.attackPings.shift();
    if (playSound && kind === 'attack') sfx.alarm();
  }

  public startPvPMatch(params: {
    seed: number;
    mapType: MapType;
    mapSize?: MapSize;
    gameMode: 'classic' | 'conquest';
    playerCiv: CivId;
    enemyCiv: CivId;
    allyCiv?: CivId;
    enemy2Civ?: CivId;
    lanMode?: LanMode;
    aiDifficulty?: Difficulty;
    aiPersonality?: AIPersonality;
    matchRules?: MatchRules;
    isServer?: boolean;
    localTeam?: Team;
    localFaction?: FactionId;
    customMap?: CustomMapData | null;
  }): void {
    const lanMode: LanMode = params.lanMode || 'pvp';
    const matchFormat: MatchFormat =
      lanMode === 'coop_2ai' ? '2v2' : lanMode === 'coop_1ai' ? '2v1' : '1v1';
    this.reset(
      params.aiDifficulty || 'normal',
      true,
      params.gameMode,
      'balanced',
      params.playerCiv,
      params.enemyCiv,
      null,
      params.mapType,
      matchFormat,
      params.seed,
      params.customMap || null,
      { ally: params.allyCiv, enemy2: params.enemy2Civ },
      params.mapSize || 'medium',
      params.matchRules || DEFAULT_MATCH_RULES,
      params.aiPersonality || 'balanced'
    );
    this.pvpMode = Boolean(params.isServer);
    this.isMultiplayer = !params.isServer;
    this.coopAiCount = lanMode === 'coop_2ai' ? 2 : lanMode === 'coop_1ai' ? 1 : 0;
    const lf = params.localFaction || params.localTeam || 'player';
    this.localFaction = lf;
    this.localTeam = params.localTeam || this.getFactionTeam(lf);
    this.fog.fill(0);
    this.updateFogOfWar();
  }

  private computeTeamVisibilityCheck(viewerTeam: Team): (x: number, y: number) => boolean {
    if (this.teams[viewerTeam].techs.includes('spies')) {
      return () => true;
    }
    const dayPhase = this.getDayPhase();
    const phaseSightMult =
      dayPhase === 'night' ? 0.84 : dayPhase === 'dusk' ? 0.93 : dayPhase === 'dawn' ? 0.95 : 1.0;
    const weatherSightMult = this.weather === 'storm' ? 0.88 : this.weather === 'rain' ? 0.94 : 1.0;
    const sightMult = phaseSightMult * weatherSightMult;
    const obsBonus = this.teams[viewerTeam].techs.includes('observatory_science') ? 3 : 0;

    const sources: { x: number; y: number; r2: number }[] = [];
    for (const b of this.buildings) {
      if (b.team !== viewerTeam) continue;
      const nightTowerBonus =
        (dayPhase === 'night' || dayPhase === 'dusk') && (b.type === 'beacon_tower' || b.type === 'watchtower') ? 1.5 : 0;
      const baseSight = (BUILDINGS[b.type].sight || 4) + (b.built ? 0 : -1) + (b.level - 1) * 0.6;
      const r = Math.max(2.5, baseSight * sightMult + nightTowerBonus + obsBonus);
      sources.push({ x: b.tileX + b.size * 0.5, y: b.tileY + b.size * 0.5, r2: r * r });
    }
    for (const u of this.units) {
      if (u.team !== viewerTeam || u.garrisonedInId) continue;
      let sight = u.generalId ? GENERALS[u.generalId].sight : UNITS[u.type].sight;
      if (u.type === 'scout' && this.getFactionState(this.getEntityFaction(u)).civId === 'mongol') sight += 2;
      const r = Math.max(2.5, sight * sightMult + obsBonus * 0.5);
      sources.push({ x: u.x, y: u.y, r2: r * r });
    }
    return (x: number, y: number) => {
      for (let i = 0; i < sources.length; i++) {
        const s = sources[i];
        const dx = x - s.x;
        const dy = y - s.y;
        if (dx * dx + dy * dy <= s.r2) return true;
      }
      return false;
    };
  }

  public exportNetState(viewerTeam?: Team, pvpFilter = false) {
    const applyFilter =
      Boolean(pvpFilter && viewerTeam && this.phase !== 'victory' && this.phase !== 'defeat');
    const isVisible = applyFilter && viewerTeam ? this.computeTeamVisibilityCheck(viewerTeam) : null;
    const enemyTeam: Team | null = applyFilter && viewerTeam ? (viewerTeam === 'player' ? 'enemy' : 'player') : null;
    const viewerHasSpies = applyFilter && viewerTeam ? this.teams[viewerTeam].techs.includes('spies') : false;

    const redactedTeams: Record<Team, TeamState> = applyFilter && enemyTeam
      ? {
          ...this.teams,
          [enemyTeam]: {
            ...this.teams[enemyTeam],
            resources: { food: 0, wood: 0, stone: 0, gold: 0 },
            techs: viewerHasSpies ? this.teams[enemyTeam].techs : [],
            autoEconomy: false,
            economyPlan: { food: 25, wood: 25, stone: 25, gold: 25 },
          },
        }
      : this.teams;

    const buildings = applyFilter && viewerTeam && isVisible
      ? this.buildings
          .filter((b) => b.team === viewerTeam || isVisible(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5))
          .map((b) =>
            b.team === viewerTeam
              ? b
              : {
                  ...b,
                  queue: [],
                  rallyX: undefined,
                  rallyY: undefined,
                  rallyResource: undefined,
                  autoRecruitUnit: null,
                }
          )
      : this.buildings;

    const units = applyFilter && viewerTeam && isVisible
      ? this.units
          .filter((u) => u.team === viewerTeam || (!u.garrisonedInId && isVisible(u.x, u.y)))
          .map((u) =>
            u.team === viewerTeam
              ? u
              : {
                  ...u,
                  waypoints: undefined,
                  targetX: undefined,
                  targetY: undefined,
                  attackMoveX: undefined,
                  attackMoveY: undefined,
                  attackGroundX: undefined,
                  attackGroundY: undefined,
                }
          )
      : this.units;

    const traps = applyFilter && viewerTeam ? this.traps.filter((t) => t.team === viewerTeam) : this.traps;
    const attackPings = applyFilter && isVisible
      ? this.attackPings.filter((p) => isVisible(p.x, p.y))
      : this.attackPings;
    const sheep = applyFilter && viewerTeam && isVisible
      ? this.sheep.filter((sh) => sh.owner === viewerTeam || sh.owner === null || isVisible(sh.x, sh.y))
      : this.sheep;
    const history = applyFilter && viewerTeam
      ? this.history.slice(-40).map((h) => ({
          ...h,
          playerRes: viewerTeam === 'player' ? h.playerRes : 0,
          playerUnits: viewerTeam === 'player' ? h.playerUnits : 0,
          playerKills: viewerTeam === 'player' ? h.playerKills : 0,
          enemyRes: viewerTeam === 'enemy' ? h.enemyRes : 0,
          enemyUnits: viewerTeam === 'enemy' ? h.enemyUnits : 0,
          enemyKills: viewerTeam === 'enemy' ? h.enemyKills : 0,
        }))
      : this.history.slice(-40);

    return {
      phase: this.phase,
      time: this.time,
      dayTime: this.dayTime,
      weather: this.weather,
      lightningFlash: this.lightningFlash,
      playerControlScore: this.playerControlScore,
      enemyControlScore: this.enemyControlScore,
      wonderOwner: this.wonderOwner,
      wonderTimeLeft: this.wonderTimeLeft,
      teams: redactedTeams,
      subTeams: this.subTeams,
      buildings,
      units,
      projectiles: this.projectiles,
      traps,
      particles: this.particles.slice(-36),
      sheep,
      relics: this.relics,
      neutralSites: this.neutralSites,
      controlPoints: this.controlPoints,
      attackPings,
      history,
      resourceAmounts: this.resources.map((r) => [r.id, r.amount] as [number, number]),
    };
  }

  public applyNetState(s: ReturnType<RTSEngine['exportNetState']>): void {
    const prevUnits = new Map<number, Unit>();
    for (const u of this.units) prevUnits.set(u.id, u);

    if (!(this.isMultiplayer && this.phase === 'paused' && s.phase === 'playing')) {
      this.phase = s.phase;
    }
    this.time = s.time;
    this.dayTime = s.dayTime;
    this.weather = s.weather;
    this.lightningFlash = s.lightningFlash;
    this.playerControlScore = s.playerControlScore;
    this.enemyControlScore = s.enemyControlScore;
    this.wonderOwner = s.wonderOwner;
    this.wonderTimeLeft = s.wonderTimeLeft;
    this.teams = s.teams;
    this.subTeams = s.subTeams || {};
    this.buildings = s.buildings;
    this.units = s.units.map((nu) => {
      const old = prevUnits.get(nu.id);
      if (old && Math.hypot(nu.x - old.x, nu.y - old.y) < 2.2) {
        return {
          ...nu,
          x: old.x + (nu.x - old.x) * 0.52,
          y: old.y + (nu.y - old.y) * 0.52,
          animTime: old.animTime,
        };
      }
      return nu;
    });
    this.projectiles = s.projectiles;
    this.traps = s.traps;
    if (s.particles.length > 0) this.particles = s.particles;
    this.sheep = s.sheep;
    this.relics = s.relics;
    this.neutralSites = s.neutralSites;
    this.controlPoints = s.controlPoints;
    this.attackPings = s.attackPings;
    this.history = s.history;

    const amtMap = new Map<number, number>(s.resourceAmounts);
    this.resources = this.resources.filter((r) => {
      const amt = amtMap.get(r.id);
      if (amt === undefined) return false;
      r.amount = amt;
      return amt > 0;
    });

    // Prune dead selections without resetting active local selection
    for (const id of Array.from(this.selectedUnitIds)) {
      if (!this.units.some((u) => u.id === id && u.hp > 0 && !u.garrisonedInId)) {
        this.selectedUnitIds.delete(id);
      }
    }
    if (this.selectedBuildingId !== null && !this.buildings.some((b) => b.id === this.selectedBuildingId)) {
      this.selectedBuildingId = null;
    }
    this.updateFogOfWar();
  }

  public serializeState(): string {
    return JSON.stringify({
      v: 2,
      difficulty: this.difficulty,
      gameMode: this.gameMode,
      aiAggression: this.aiAggression,
      aiPersonalityPreset: this.aiPersonalityPreset,
      aiPersonality: this.aiPersonality,
      matchRules: this.matchRules,
      time: this.time,
      waveNumber: this.waveNumber,
      aiWaveTimer: this.aiWaveTimer,
      nextId: this.nextId,
      nextResourceId: this.nextResourceId,
      playerStart: this.playerStart,
      enemyStart: this.enemyStart,
      fords: this.fords,
      teams: this.teams,
      tilesC: encodeTilesCompact(this.tiles),
      resources: this.resources,
      buildings: this.buildings,
      units: this.units,
      projectiles: this.projectiles,
      traps: this.traps,
      controlPoints: this.controlPoints,
      playerControlScore: this.playerControlScore,
      enemyControlScore: this.enemyControlScore,
      history: this.history,
      relics: this.relics,
      tradingPosts: this.tradingPosts,
      sheep: this.sheep,
      wonderOwner: this.wonderOwner,
      wonderTimeLeft: this.wonderTimeLeft,
      playerCiv: this.playerCiv,
      enemyCiv: this.enemyCiv,
      campaignId: this.campaignId,
      campaignObjectives: this.campaignObjectives,
      midDialogueShown: this.midDialogueShown,
      dayTime: this.dayTime,
      weather: this.weather,
      weatherTimer: this.weatherTimer,
      mapType: this.mapType,
      mapSizePreset: this.mapSizePreset,
      mapSize: this.mapSize,
      customMapName: this.customMapName,
      matchFormat: this.matchFormat,
      matchSeed: this.matchSeed,
      currentFormation: this.currentFormation,
      dragShape: this.dragShape,
      enemyMilitaryDestroyed: this.enemyMilitaryDestroyed,
      autoReseedTimer: this.autoReseedTimer,
      historyTimer: this.historyTimer,
      neutralSites: this.neutralSites,
      subTeams: this.subTeams,
      fogC: encodeFogCompact(this.fog),
    });
  }

  public loadState(raw: string): boolean {
    try {
      const d = JSON.parse(raw);
      if (!d || (d.v !== 1 && d.v !== 2) || !Array.isArray(d.buildings) || !Array.isArray(d.units)) {
        return false;
      }
      const loadedTiles = d.tilesC
        ? decodeTilesCompact(d.tilesC)
        : validateRawTilesMatrix(d.tiles);
      if (!loadedTiles) {
        return false;
      }
      const expectedLen = loadedTiles.length;
      this.difficulty = d.difficulty || 'normal';
      this.gameMode = d.gameMode || 'classic';
      this.aiAggression = d.aiAggression || 'balanced';
      this.aiPersonalityPreset = d.aiPersonalityPreset || 'balanced';
      this.aiPersonality = d.aiPersonality || 'balanced';
      const mr = d.matchRules && typeof d.matchRules === 'object' ? d.matchRules : {};
      this.matchRules = {
        ...DEFAULT_MATCH_RULES,
        ...mr,
      };
      this.time = d.time || 0;
      this.waveNumber = d.waveNumber || 0;
      this.aiWaveTimer = d.aiWaveTimer ?? 45;
      this.nextId = d.nextId || 1000;
      this.nextResourceId = d.nextResourceId || 1000;
      this.playerStart = d.playerStart || this.playerStart;
      this.enemyStart = d.enemyStart || this.enemyStart;
      this.fords = d.fords || [];
      this.teams = d.teams;
      if (!this.teams.player.civId) this.teams.player.civId = d.playerCiv || 'umayyad';
      if (!this.teams.enemy.civId) this.teams.enemy.civId = d.enemyCiv || 'byzantine';
      if (!this.teams.player.buildingLevels) this.teams.player.buildingLevels = {};
      if (!this.teams.enemy.buildingLevels) this.teams.enemy.buildingLevels = {};
      this.playerCiv = d.playerCiv || this.teams.player.civId;
      this.enemyCiv = d.enemyCiv || this.teams.enemy.civId;
      this.campaignId = d.campaignId || null;
      this.campaignObjectives = d.campaignObjectives || [];
      this.campaignDialogue = [];
      this.midDialogueShown = Boolean(d.midDialogueShown);
      this.campaignDialogueTimer = 0;
      this.enemyMilitaryDestroyed =
        typeof d.enemyMilitaryDestroyed === 'number' && Number.isFinite(d.enemyMilitaryDestroyed)
          ? d.enemyMilitaryDestroyed
          : 0;
      this.autoReseedTimer =
        typeof d.autoReseedTimer === 'number' && Number.isFinite(d.autoReseedTimer) ? d.autoReseedTimer : 0;
      this.historyTimer =
        typeof d.historyTimer === 'number' && Number.isFinite(d.historyTimer) ? d.historyTimer : 0;
      this.matchSeed =
        typeof d.matchSeed === 'number' && Number.isFinite(d.matchSeed) ? d.matchSeed : 1337;
      this.dayTime = typeof d.dayTime === 'number' ? d.dayTime : 0.34;
      this.weather = d.weather || 'clear';
      this.weatherTimer = d.weatherTimer ?? 45;
      this.lightningFlash = 0;
      this.mapType = d.mapType || 'river_crossing';
      this.mapSizePreset =
        d.mapSizePreset === 'small' ||
        d.mapSizePreset === 'large' ||
        d.mapSizePreset === 'huge'
          ? d.mapSizePreset
          : 'medium';
      this.customMapName = typeof d.customMapName === 'string' ? d.customMapName : null;
      this.matchFormat = d.matchFormat || '1v1';
      this.currentFormation = d.currentFormation || 'none';
      this.dragShape =
        d.dragShape === 'circle' ||
        d.dragShape === 'triangle' ||
        d.dragShape === 'rectangle' ||
        d.dragShape === 'square'
          ? d.dragShape
          : 'line';
      this.localTeam = 'player';
      this.localFaction = 'player';
      this.coopAiCount = 0;
      this.isMultiplayer = false;
      this.pvpMode = false;
      this.neutralSites = d.neutralSites || [];
      this.subTeams = d.subTeams || {};
      this.tiles = loadedTiles;
      this.mapSize = expectedLen;
      this.blockedGrid = new Uint8Array(this.mapSize * this.mapSize);
      this.resources = d.resources || [];
      this.buildings = d.buildings;
      this.units = d.units;
      this.projectiles = d.projectiles || [];
      this.traps = d.traps || [];
      this.particles = [];
      this.controlPoints = d.controlPoints || [];
      this.playerControlScore = d.playerControlScore || 0;
      this.enemyControlScore = d.enemyControlScore || 0;
      this.history = d.history || [];
      this.relics = d.relics || [];
      this.tradingPosts = d.tradingPosts || [];
      this.sheep = d.sheep || [];
      this.wonderOwner = d.wonderOwner || null;
      this.wonderTimeLeft = d.wonderTimeLeft || 0;
      this.wonderLastAlert = 999;
      this.attackPings = [];
      this.lastAlertPos = null;
      this.lastPingAt.clear();
      this.selectedUnitIds.clear();
      this.selectedBuildingId = null;
      this.steerState.clear();
      this.commandMode = 'none';
      this.placingBuilding = null;
      this.placingWallAttachment = null;
      const expectedFogLen = this.mapSize * this.mapSize;
      const decodedFog = d.fogC ? decodeFogCompact(d.fogC, expectedFogLen) : null;
      if (decodedFog) {
        this.fog = decodedFog;
      } else if (Array.isArray(d.fog) && d.fog.length === expectedFogLen) {
        this.fog = new Uint8Array(d.fog);
      } else {
        this.fog = new Uint8Array(expectedFogLen);
      }
      this.rebuildBlockedGrid();
      this.updateFogOfWar();
      this.phase = 'playing';
      this.alert('تم تحميل المعركة المحفوظة', 'Saved battle loaded');
      return true;
    } catch {
      return false;
    }
  }

  private spawnStarterBase(faction: FactionId, cx: number, cy: number, dx: number, dy: number): void {
    const team = this.getFactionTeam(faction);
    const targetTileFor = (u: number, v: number, type: BuildingType) => {
      const size = BUILDINGS[type].size;
      return {
        x: Math.round(cx + dx * u - size * 0.5),
        y: Math.round(cy + dy * v - size * 0.5),
      };
    };
    const placeSpaced = (type: BuildingType, u: number, v: number, pad = 1): Building | null => {
      const t = targetTileFor(u, v, type);
      return this.placeSpacedBuildingImmediate(faction, type, t.x, t.y, pad);
    };

    // Starter Town Center (anchored on cx, cy)
    this.placeSpacedBuildingImmediate(faction, 'town_center', cx - 1, cy - 1, 1);
    // Starter House & Barracks with clear walkway spacing
    placeSpaced('house', -3, 0, 1);
    placeSpaced('barracks', 3.5, -2.5, 1);

    // Small starter wall segment line with a gate (spaced >= 1 tile clear of all non-wall buildings)
    const wallSegs: { ox: number; oy: number; attach?: WallAttachmentType }[] = [
      { ox: -dx * 1, oy: 0, attach: 'arrow_slit' },
      { ox: 0, oy: 0, attach: 'gate' },
      { ox: dx * 1, oy: 0 },
      { ox: dx * 1, oy: -dy * 1 },
    ];
    if (this.mapType === 'siege_arena') {
      wallSegs.push({ ox: -dx * 2, oy: 0 }, { ox: dx * 1, oy: -dy * 2 });
    }
    const wallOrigin = this.findSpacedWallLineOrigin(
      cx + dx * 6,
      cy + dy * 6,
      wallSegs.map((s) => ({ ox: s.ox, oy: s.oy })),
      1
    );
    if (wallOrigin) {
      for (const s of wallSegs) {
        const b = this.placeBuildingImmediate(faction, 'wall', wallOrigin.x + s.ox, wallOrigin.y + s.oy);
        if (b && s.attach) {
          b.attachment = s.attach;
          b.maxHp += WALL_ATTACHMENTS[s.attach].hpBonus;
          b.hp = b.maxHp;
          if (s.attach === 'gate') {
            b.gateOpen = false;
            b.gateManual = false;
          }
        }
      }
    }

    // Siege Arena: start with fortified Watchtower
    if (this.mapType === 'siege_arena') {
      placeSpaced('watchtower', 3.5, 3, 1);
    }

    // Starting Era (Ages 2 / 3 / 4) starter buildings placed with >= 1-tile separation
    const startEraAge = this.campaignId ? 1 : getStartingEraAge(this.matchRules.startingEra);
    if (startEraAge >= 2) {
      placeSpaced('house', -3, -3, 1);
      placeSpaced('house', 0, -4, 1);
      placeSpaced('archery_range', 4.5, -6, 1);
      placeSpaced('stable', -4, 4.5, 1);
      placeSpaced('blacksmith', -0.5, 4, 1);
    }
    if (startEraAge >= 3) {
      placeSpaced('market', -7, -2.5, 1);
      placeSpaced('siege_workshop', 7.5, -1.5, 1);
      placeSpaced('university', -1, -7.5, 1);
      placeSpaced('guard_tower', 7.5, 3, 1);
    }
    if (startEraAge >= 4) {
      placeSpaced('keep', 2.5, 3.5, 1);
      placeSpaced('generals_hall', -4.5, -7.5, 1);
      placeSpaced('cannon_tower', 8, 0.5, 1);
    }

    // Rebuild blocked grid before spawning starter units so no unit is trapped inside a building
    this.rebuildBlockedGrid();

    // 4 Workers (Chinese start with +2 extra Workers)
    const startWorkers = this.getFactionState(faction).civId === 'chinese' ? 6 : 4;
    for (let i = 0; i < startWorkers; i++) {
      const col = (i % 3) - 1;
      const row = Math.floor(i / 3) * 0.75;
      const safe = this.findSafeSpawnTile(cx + 0.5 + col * 0.85, cy + dy * (2.2 + row), team);
      const w = this.spawnUnit(faction, 'worker', safe.x, safe.y);
      // Auto-assign half to food berries & half to wood trees
      const resType: ResourceType = i % 2 === 0 ? 'food' : 'wood';
      const node = this.findNearestResourceNode(w.x, w.y, resType);
      if (node) {
        w.targetEntityId = node.id;
        w.targetEntityKind = 'resource';
      }
    }

    // 2 Light Infantry + 1 Spearman + 1 Scout
    const spawnSafe = (ut: UnitType, rx: number, ry: number) => {
      const safe = this.findSafeSpawnTile(rx, ry, team);
      this.spawnUnit(faction, ut, safe.x, safe.y);
    };
    spawnSafe('light_infantry', cx + dx * 2.5, cy + dy * 2.5);
    spawnSafe('light_infantry', cx + dx * 3.2, cy + dy * 2.0);
    spawnSafe('spearman', cx + dx * 2.2, cy + dy * 3.0);
    spawnSafe('scout', cx + dx * 3.8, cy + dy * 3.3);

    if (startEraAge >= 2) {
      spawnSafe('worker', cx - 0.5, cy + dy * 3.1);
      spawnSafe('worker', cx + 0.5, cy + dy * 3.1);
      spawnSafe('archer', cx + dx * 2.6, cy + dy * 3.6);
      spawnSafe('archer', cx + dx * 3.4, cy + dy * 3.6);
      spawnSafe('spearman', cx + dx * 1.8, cy + dy * 3.6);
      spawnSafe('light_cavalry', cx + dx * 4.2, cy + dy * 2.4);
      spawnSafe('cavalry', cx + dx * 4.0, cy + dy * 3.0);
    }
    if (startEraAge >= 3) {
      spawnSafe('heavy_infantry', cx + dx * 2.8, cy + dy * 4.2);
      spawnSafe('heavy_infantry', cx + dx * 3.5, cy + dy * 4.2);
      spawnSafe('catapult', cx + dx * 4.4, cy + dy * 4.0);
    }
    if (startEraAge >= 4) {
      spawnSafe('heavy_cavalry', cx + dx * 4.8, cy + dy * 3.0);
      spawnSafe('crossbowman', cx + dx * 2.2, cy + dy * 4.5);
    }
  }

  private canPlaceStarterFootprint(
    tx: number,
    ty: number,
    size: number,
    pad = 1,
    allowAdjacentWall = false,
    avoidResources = true,
    allowTerrainFlatten = false
  ): boolean {
    const margin = allowTerrainFlatten ? 1 : 2;
    if (tx < margin || ty < margin || tx + size > this.mapSize - margin || ty + size > this.mapSize - margin) {
      return false;
    }

    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const tile = this.tiles[ty + dy][tx + dx];
        if (
          tile.terrain === 'water' ||
          tile.terrain === 'river' ||
          tile.terrain === 'ford' ||
          tile.terrain === 'rocky'
        ) {
          return false;
        }
        if (!allowTerrainFlatten && (!tile.walkable || !tile.buildable)) {
          return false;
        }
        if (avoidResources) {
          for (const r of this.resources) {
            if (r.tileX === tx + dx && r.tileY === ty + dy) {
              return false;
            }
          }
        }
      }
    }

    for (const b of this.buildings) {
      if (allowAdjacentWall && b.type === 'wall') {
        // Wall-to-wall may touch, but must never overlap the exact same tile
        if (tx < b.tileX + b.size && tx + size > b.tileX && ty < b.tileY + b.size && ty + size > b.tileY) {
          return false;
        }
      } else {
        if (
          tx < b.tileX + b.size + pad &&
          tx + size + pad > b.tileX &&
          ty < b.tileY + b.size + pad &&
          ty + size + pad > b.tileY
        ) {
          return false;
        }
      }
    }
    return true;
  }

  private findSpacedStarterTile(
    type: BuildingType,
    preferredX: number,
    preferredY: number,
    pad = 1
  ): { x: number; y: number } | null {
    const size = BUILDINGS[type].size;
    const baseTx = clamp(Math.round(preferredX), 1, this.mapSize - 1 - size);
    const baseTy = clamp(Math.round(preferredY), 1, this.mapSize - 1 - size);
    const passes: { avoidResources: boolean; allowTerrainFlatten: boolean; maxR: number }[] = [
      { avoidResources: true, allowTerrainFlatten: false, maxR: 12 },
      { avoidResources: false, allowTerrainFlatten: false, maxR: 14 },
      { avoidResources: false, allowTerrainFlatten: true, maxR: 18 },
    ];
    for (const p of passes) {
      for (let r = 0; r <= p.maxR; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const tx = baseTx + dx;
            const ty = baseTy + dy;
            if (this.canPlaceStarterFootprint(tx, ty, size, pad, false, p.avoidResources, p.allowTerrainFlatten)) {
              return { x: tx, y: ty };
            }
          }
        }
      }
    }
    return null;
  }

  private findSpacedWallLineOrigin(
    preferredX: number,
    preferredY: number,
    offsets: { ox: number; oy: number }[],
    pad = 1
  ): { x: number; y: number } | null {
    const baseX = clamp(Math.round(preferredX), 2, this.mapSize - 3);
    const baseY = clamp(Math.round(preferredY), 2, this.mapSize - 3);
    const passes: { avoidResources: boolean; allowTerrainFlatten: boolean; maxR: number }[] = [
      { avoidResources: true, allowTerrainFlatten: false, maxR: 8 },
      { avoidResources: false, allowTerrainFlatten: false, maxR: 10 },
      { avoidResources: false, allowTerrainFlatten: true, maxR: 14 },
    ];
    for (const p of passes) {
      for (let r = 0; r <= p.maxR; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const oxBase = baseX + dx;
            const oyBase = baseY + dy;
            const allOk = offsets.every((o) =>
              this.canPlaceStarterFootprint(
                oxBase + o.ox,
                oyBase + o.oy,
                1,
                pad,
                true,
                p.avoidResources,
                p.allowTerrainFlatten
              )
            );
            if (allOk) return { x: oxBase, y: oyBase };
          }
        }
      }
    }
    return null;
  }

  private placeSpacedBuildingImmediate(
    faction: FactionId,
    type: BuildingType,
    preferredX: number,
    preferredY: number,
    pad = 1
  ): Building | null {
    const spot = this.findSpacedStarterTile(type, preferredX, preferredY, pad);
    if (!spot) return null;
    const size = BUILDINGS[type].size;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const tile = this.tiles[spot.y + dy][spot.x + dx];
        tile.walkable = true;
        tile.buildable = true;
        if (tile.elevation === 0) tile.elevation = 1;
      }
    }
    return this.placeBuildingImmediate(faction, type, spot.x, spot.y);
  }

  private placeBuildingImmediate(faction: FactionId, type: BuildingType, tileX: number, tileY: number): Building | null {
    const team = this.getFactionTeam(faction);
    const def = BUILDINGS[type];
    const tx = clamp(Math.floor(tileX), 1, this.mapSize - 1 - def.size);
    const ty = clamp(Math.floor(tileY), 1, this.mapSize - 1 - def.size);
    // Clear overlapping resources
    this.resources = this.resources.filter(
      (r) => !(r.tileX >= tx && r.tileX < tx + def.size && r.tileY >= ty && r.tileY < ty + def.size)
    );
    const ts = this.getFactionState(faction);
    const startLevel = Math.min(def.maxLevel, this.getTeamBuildingLevel(faction, type));
    const civHpMult =
      (ts.civId === 'byzantine' ? 1.2 : 1) *
      (ts.civId === 'persian' && (type === 'town_center' || type === 'market') ? 1.15 : 1);
    let hp = Math.round(def.hp * civHpMult);
    for (let lv = 1; lv < startLevel; lv++) hp += Math.round(hp * 0.35);
    const b: Building = {
      id: this.nextId++,
      type,
      team,
      faction,
      tileX: tx,
      tileY: ty,
      size: def.size,
      hp,
      maxHp: hp,
      level: startLevel,
      built: true,
      buildProgress: 1,
      attackCooldown: 0,
      queue: [],
      rallyX: tx + def.size * 0.5 + (team === 'player' ? 1.8 : -1.8),
      rallyY: ty + def.size * 0.5 + (team === 'player' ? -1.8 : 1.8),
      hitFlash: 0,
    };
    this.buildings.push(b);
    return b;
  }

  public spawnUnit(faction: FactionId, type: UnitType, x: number, y: number, generalId?: GeneralId): Unit {
    const team = this.getFactionTeam(faction);
    const gDef = generalId ? GENERALS[generalId] : null;
    const uDef = UNITS[type];
    const ts = this.getFactionState(faction);
    let maxHp = gDef ? gDef.hp : uDef.hp;
    if (!gDef && (uDef.category === 'cavalry' || type === 'scout') && ts.techs.includes('bloodlines')) {
      maxHp += 35;
    }
    if (!gDef && uDef.category === 'infantry' && ts.techs.includes('elite_infantry')) {
      maxHp = Math.round(maxHp * 1.25);
    }
    if (!gDef && uDef.category === 'ranged' && ts.techs.includes('elite_archers')) {
      maxHp = Math.round(maxHp * 1.2);
    }
    if (!gDef && uDef.category === 'cavalry' && ts.techs.includes('elite_cavalry')) {
      maxHp = Math.round(maxHp * 1.25);
    }
    if (!gDef && uDef.category === 'cavalry' && ts.civId === 'french') {
      maxHp = Math.round(maxHp * 1.18);
    }
    if (!gDef && uDef.category === 'infantry' && ts.civId === 'viking') {
      maxHp = Math.round(maxHp * 1.15);
    }
    if (!gDef && uDef.category === 'cavalry' && ts.techs.includes('immortal_mahouts')) {
      maxHp = Math.round(maxHp * 1.25);
    }
    const cx = clamp(x, 1.2, this.mapSize - 1.2);
    const cy = clamp(y, 1.2, this.mapSize - 1.2);
    const u: Unit = {
      id: this.nextId++,
      type,
      generalId,
      team,
      faction,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      attackCooldown: 0,
      facing: team === 'player' ? -Math.PI / 4 : (3 * Math.PI) / 4,
      animTime: Math.random() * 10,
      hitFlash: 0,
      stance: 'aggressive',
      formation: faction === this.localFaction ? this.currentFormation : 'none',
      anchorX: cx,
      anchorY: cy,
      carryAmount: 0,
      gatherTimer: 0,
      passengers: [],
      isGeneral: Boolean(gDef),
    };
    this.units.push(u);
    ts.unitsTrained += 1;
    this.recalcPopulation(faction);
    return u;
  }

  public alert(ar: string, en: string): void {
    this.alertText = { ar, en };
    this.alertTimer = 3.2;
  }

  public recalcPopulation(faction: FactionId): void {
    const ts = this.getFactionState(faction);
    let pop = 0;
    for (const u of this.units) {
      if (this.getEntityFaction(u) !== faction) continue;
      pop += u.generalId ? GENERALS[u.generalId].popCost : UNITS[u.type].popCost;
    }
    let cap = ts.civId === 'mongol' ? 11 : 6;
    for (const b of this.buildings) {
      if (this.getEntityFaction(b) !== faction || !b.built) continue;
      const def = BUILDINGS[b.type];
      if (def.popBonus) cap += def.popBonus;
      for (const q of b.queue) {
        if (q.kind === 'unit') pop += UNITS[q.id as UnitType].popCost;
        if (q.kind === 'general') pop += GENERALS[q.id as GeneralId].popCost;
      }
    }
    ts.population = pop;
    ts.popCap = Math.min(this.matchRules.popCap, cap);
  }

  public hasBuilding(faction: FactionId, type: BuildingType): boolean {
    return this.buildings.some((b) => this.getEntityFaction(b) === faction && b.type === type && b.built);
  }

  public isTileWalkable(tx: number, ty: number): boolean {
    const x = Math.floor(tx);
    const y = Math.floor(ty);
    if (x < 0 || y < 0 || x >= this.mapSize || y >= this.mapSize) return false;
    return this.tiles[y][x].walkable;
  }

  public canPlaceBuilding(faction: FactionId, type: BuildingType, tileX: number, tileY: number): boolean {
    const def = BUILDINGS[type];
    const tx = Math.floor(tileX);
    const ty = Math.floor(tileY);
    if (tx < 1 || ty < 1 || tx + def.size >= this.mapSize || ty + def.size >= this.mapSize) return false;

    const ts = this.getFactionState(faction);
    if (ts.age < def.ageReq) return false;
    if (def.prereq && !this.hasBuilding(faction, def.prereq)) return false;

    for (let dy = 0; dy < def.size; dy++) {
      for (let dx = 0; dx < def.size; dx++) {
        const tile = this.tiles[ty + dy][tx + dx];
        if (!tile.buildable) return false;
        for (const b of this.buildings) {
          if (
            tx + dx >= b.tileX &&
            tx + dx < b.tileX + b.size &&
            ty + dy >= b.tileY &&
            ty + dy < b.tileY + b.size
          ) {
            return false;
          }
        }
        for (const r of this.resources) {
          if (r.tileX === tx + dx && r.tileY === ty + dy && type !== 'wall') {
            return false;
          }
        }
      }
    }
    return true;
  }

  public startBuild(
    faction: FactionId,
    type: BuildingType,
    tileX: number,
    tileY: number,
    preferredWorkerIds?: number[],
    queue = false
  ): boolean {
    const team = this.getFactionTeam(faction);
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!Object.prototype.hasOwnProperty.call(BUILDINGS, type)) return false;
    const def = BUILDINGS[type];
    const ts = this.getFactionState(faction);
    if (ts.age < def.ageReq) {
      if (isLocalActor) this.alert(`يتطلب ${AGES[def.ageReq].name.ar}`, `Requires ${AGES[def.ageReq].name.en}`);
      return false;
    }
    if (def.prereq && !this.hasBuilding(faction, def.prereq)) {
      const pName = BUILDINGS[def.prereq].name;
      if (isLocalActor) this.alert(`يتطلب بناء ${pName.ar}`, `Requires ${pName.en}`);
      return false;
    }
    const buildCost = this.getBuildingCost(faction, type);
    if (!canAfford(ts.resources, buildCost)) {
      if (isLocalActor) this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    if (!this.canPlaceBuilding(faction, type, tileX, tileY)) {
      if (isLocalActor) this.alert('لا يمكن البناء في هذا الموقع', 'Cannot build here');
      return false;
    }

    spendResources(ts.resources, buildCost);
    const tx = Math.floor(tileX);
    const ty = Math.floor(tileY);
    const civHpMult =
      (ts.civId === 'byzantine' ? 1.2 : 1.0) *
      (ts.civId === 'persian' && (type === 'town_center' || type === 'market') ? 1.15 : 1.0);
    const hpBonus = (ts.techs.includes('masonry') ? 1.2 : 1.0) * civHpMult;
    const wallBonus = def.isWall && ts.techs.includes('fortified_walls') ? 1.45 : 1.0;
    const startLevel = Math.min(def.maxLevel, this.getTeamBuildingLevel(faction, type));
    let maxHp = Math.round(def.hp * hpBonus * wallBonus);
    for (let lv = 1; lv < startLevel; lv++) maxHp += Math.round(maxHp * 0.35);

    const b: Building = {
      id: this.nextId++,
      type,
      team,
      faction,
      tileX: tx,
      tileY: ty,
      size: def.size,
      hp: Math.max(25, Math.round(maxHp * 0.2)),
      maxHp,
      level: startLevel,
      built: false,
      buildProgress: 0.05,
      attackCooldown: 0,
      queue: [],
      rallyX: tx + def.size * 0.5 + (team === 'player' ? 1.5 : -1.5),
      rallyY: ty + def.size * 0.5 + (team === 'player' ? -1.5 : 1.5),
      hitFlash: 0,
    };
    this.buildings.push(b);

    // Send selected workers (or nearest idle/available worker) to build (Shift queues it!)
    let assigned = false;
    const bx = b.tileX + b.size * 0.5;
    const by = b.tileY + b.size * 0.5;
    const workerPool = preferredWorkerIds ?? (isLocalActor ? Array.from(this.selectedUnitIds) : []);
    for (const uid of workerPool) {
      const u = this.getUnit(uid);
      if (u && this.getEntityFaction(u) === faction && u.type === 'worker') {
        if (queue && (u.buildTargetId || u.targetEntityId || u.targetX !== undefined)) {
          if (!u.waypoints) u.waypoints = [];
          if (u.waypoints.length < 10) {
            u.waypoints.push({ x: bx, y: by, kind: 'build', targetId: b.id });
          }
        } else {
          u.waypoints = [];
          u.bellTargetBuildingId = undefined;
          u.bellReturnState = undefined;
          u.buildTargetId = b.id;
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.targetX = bx;
          u.targetY = by;
        }
        assigned = true;
      }
    }
    if (!assigned) {
      const w = this.findNearestWorker(faction, bx, by);
      if (w) {
        w.bellTargetBuildingId = undefined;
        w.bellReturnState = undefined;
        w.buildTargetId = b.id;
        w.targetEntityId = undefined;
        w.targetEntityKind = undefined;
        w.targetX = bx;
        w.targetY = by;
      }
    }

    if (isLocalActor) sfx.build();
    return true;
  }

  /** Compute an L-shaped orthogonal connected tile list for wall drag-building. */
  public computeWallLine(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
    const sx = Math.floor(x0);
    const sy = Math.floor(y0);
    const ex = Math.floor(x1);
    const ey = Math.floor(y1);
    const tiles: { x: number; y: number }[] = [];
    const seen = new Set<string>();
    const push = (x: number, y: number) => {
      if (x < 1 || y < 1 || x >= this.mapSize - 1 || y >= this.mapSize - 1) return;
      const k = `${x},${y}`;
      if (!seen.has(k)) {
        seen.add(k);
        tiles.push({ x, y });
      }
    };
    const dx = ex - sx;
    const dy = ey - sy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      const stepX = dx >= 0 ? 1 : -1;
      for (let x = sx; x !== ex + stepX; x += stepX) push(x, sy);
      const stepY = dy >= 0 ? 1 : -1;
      for (let y = sy; y !== ey + stepY; y += stepY) push(ex, y);
    } else {
      const stepY = dy >= 0 ? 1 : -1;
      for (let y = sy; y !== ey + stepY; y += stepY) push(sx, y);
      const stepX = dx >= 0 ? 1 : -1;
      for (let x = sx; x !== ex + stepX; x += stepX) push(x, ey);
    }
    return tiles.slice(0, 32);
  }

  /** Place a connected line of wall segments and send selected workers to build the first unfinished segment. */
  public startBuildWallLine(
    coords: { x: number; y: number }[],
    faction: FactionId = this.localFaction,
    preferredWorkerIds?: number[]
  ): number {
    const team = this.getFactionTeam(faction);
    const ts = this.getFactionState(faction);
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    const wallDef = BUILDINGS.wall;
    const hpBonus = (ts.techs.includes('masonry') ? 1.2 : 1.0) * (ts.civId === 'byzantine' ? 1.2 : 1.0);
    const wallBonus = ts.techs.includes('fortified_walls') ? 1.45 : 1.0;
    const startLevel = Math.min(wallDef.maxLevel, this.getTeamBuildingLevel(faction, 'wall'));
    let maxHp = Math.round(wallDef.hp * hpBonus * wallBonus);
    for (let lv = 1; lv < startLevel; lv++) maxHp += Math.round(maxHp * 0.35);

    const wallCost = this.getBuildingCost(faction, 'wall');
    const created: Building[] = [];
    for (const c of coords) {
      if (!this.canPlaceBuilding(faction, 'wall', c.x, c.y)) continue;
      if (!canAfford(ts.resources, wallCost)) {
        if (created.length === 0 && isLocalActor) {
          this.alert('الموارد غير كافية لبناء السور', 'Not enough Stone for wall');
        }
        break;
      }
      spendResources(ts.resources, wallCost);
      const b: Building = {
        id: this.nextId++,
        type: 'wall',
        team,
        faction,
        tileX: c.x,
        tileY: c.y,
        size: 1,
        hp: Math.max(25, Math.round(maxHp * 0.2)),
        maxHp,
        level: startLevel,
        built: false,
        buildProgress: 0.05,
        attackCooldown: 0,
        queue: [],
        hitFlash: 0,
      };
      this.buildings.push(b);
      created.push(b);
    }

    if (created.length > 0) {
      const first = created[0];
      let assigned = false;
      const workerPool = preferredWorkerIds ?? (isLocalActor ? Array.from(this.selectedUnitIds) : []);
      for (const uid of workerPool) {
        const u = this.getUnit(uid);
        if (u && this.getEntityFaction(u) === faction && u.type === 'worker') {
          u.bellTargetBuildingId = undefined;
          u.bellReturnState = undefined;
          u.buildTargetId = first.id;
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.targetX = first.tileX + 0.5;
          u.targetY = first.tileY + 0.5;
          assigned = true;
        }
      }
      if (!assigned) {
        const w = this.findNearestWorker(faction, first.tileX + 0.5, first.tileY + 0.5);
        if (w) {
          w.bellTargetBuildingId = undefined;
          w.bellReturnState = undefined;
          w.buildTargetId = first.id;
          w.targetEntityId = undefined;
          w.targetEntityKind = undefined;
          w.targetX = first.tileX + 0.5;
          w.targetY = first.tileY + 0.5;
        }
      }
      if (isLocalActor) {
        sfx.build();
        if (created.length > 1) {
          this.alert(`تم وضع ${created.length} قطع سور`, `Placed ${created.length} wall segments`);
        }
      }
    }
    return created.length;
  }

  public setBuildingRally(
    buildingId: number,
    tx: number,
    ty: number,
    resourceType?: ResourceType,
    faction: FactionId = this.localFaction
  ): void {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction);
    if (!b) return;
    b.rallyX = clamp(tx, 1.2, this.mapSize - 1.2);
    b.rallyY = clamp(ty, 1.2, this.mapSize - 1.2);
    b.rallyResource = resourceType;
    this.spawnRing(b.rallyX, b.rallyY, resourceType ? '#fcd34d' : '#fbbf24', 0.9);
    if (!this.pvpMode && faction === this.localFaction) {
      sfx.command();
      if (resourceType) {
        this.alert('نقطة التجمع: إرسال العمال للجمع تلقائياً', 'Rally set: auto-gather resource');
      } else {
        this.alert('تم تحديد نقطة التجمع', 'Rally point set');
      }
    }
  }

  public sendExtraWorkerToBuilding(buildingId: number, faction: FactionId = this.localFaction): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction);
    if (!b || (b.built && b.hp >= b.maxHp)) return false;
    const bx = b.tileX + b.size * 0.5;
    const by = b.tileY + b.size * 0.5;
    // Prefer idle workers not already assigned to this building
    const candidates = this.units
      .filter(
        (u) =>
          this.getEntityFaction(u) === faction &&
          u.type === 'worker' &&
          !u.garrisonedInId &&
          !u.bellTargetBuildingId &&
          u.buildTargetId !== b.id
      )
      .sort((a, c) => {
        const aIdle = !a.buildTargetId && !a.targetEntityId && a.targetX === undefined ? -100 : 0;
        const cIdle = !c.buildTargetId && !c.targetEntityId && c.targetX === undefined ? -100 : 0;
        return Math.hypot(a.x - bx, a.y - by) + aIdle - (Math.hypot(c.x - bx, c.y - by) + cIdle);
      });
    const w = candidates[0];
    if (!w) {
      if (!this.pvpMode && faction === this.localFaction) this.alert('لا يوجد عامل متاح حالياً', 'No available worker');
      return false;
    }
    w.bellTargetBuildingId = undefined;
    w.bellReturnState = undefined;
    w.buildTargetId = b.id;
    w.targetEntityId = undefined;
    w.targetEntityKind = undefined;
    w.targetX = bx;
    w.targetY = by;
    this.spawnRing(bx, by, '#86efac', 0.95);
    if (!this.pvpMode && faction === this.localFaction) sfx.command();
    return true;
  }

  public getIdleWorkers(faction: FactionId = this.localFaction): Unit[] {
    return this.units.filter(
      (u) =>
        this.getEntityFaction(u) === faction &&
        u.type === 'worker' &&
        !u.garrisonedInId &&
        !u.bellTargetBuildingId &&
        !u.buildTargetId &&
        !u.targetEntityId &&
        u.targetX === undefined &&
        u.targetY === undefined
    );
  }

  public getArmyUnitIds(faction: FactionId = this.localFaction): number[] {
    return this.units
      .filter((u) => this.getEntityFaction(u) === faction && u.type !== 'worker' && !u.garrisonedInId)
      .map((u) => u.id);
  }

  public getArmyUnitIdsByCategory(
    category: ArmyFilterCategory,
    faction: FactionId = this.localFaction
  ): number[] {
    return this.units
      .filter(
        (u) =>
          this.getEntityFaction(u) === faction &&
          !u.garrisonedInId &&
          !u.isGeneral &&
          UNITS[u.type].category === category
      )
      .map((u) => u.id);
  }

  public getArmyCategoryCounts(
    faction: FactionId = this.localFaction
  ): Record<ArmyFilterCategory, number> {
    const counts: Record<ArmyFilterCategory, number> = {
      infantry: 0,
      ranged: 0,
      cavalry: 0,
      siege: 0,
    };
    for (const u of this.units) {
      if (this.getEntityFaction(u) !== faction || u.garrisonedInId || u.isGeneral) continue;
      const cat = UNITS[u.type].category;
      if (cat === 'infantry' || cat === 'ranged' || cat === 'cavalry' || cat === 'siege') {
        counts[cat] += 1;
      }
    }
    return counts;
  }

  public getProductionBuildings(faction: FactionId = this.localFaction): Building[] {
    return this.buildings.filter((b) => {
      if (this.getEntityFaction(b) !== faction || !b.built) return false;
      const d = BUILDINGS[b.type];
      return Boolean((d.trains && d.trains.length > 0) || d.trainsGenerals);
    });
  }

  public getFog(tx: number, ty: number): number {
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (ix < 0 || iy < 0 || ix >= this.mapSize || iy >= this.mapSize) return 0;
    return this.fog[iy * this.mapSize + ix];
  }

  public isTileVisible(tx: number, ty: number): boolean {
    if (this.phase === 'title') return true;
    return this.getFog(tx, ty) === 2;
  }

  public getDayPhase(): DayPhase {
    if (this.dayTime < 0.14 || this.dayTime >= 0.82) return 'night';
    if (this.dayTime < 0.28) return 'dawn';
    if (this.dayTime < 0.68) return 'day';
    return 'dusk';
  }

  private updateEnvironment(dt: number): void {
    this.dayTime = (this.dayTime + dt / 205) % 1;
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    }
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const cycle: WeatherType[] = ['clear', 'clear', 'mist', 'rain', 'storm'];
      const next = cycle[Math.floor(Math.random() * cycle.length)];
      this.weather = next;
      this.weatherTimer = next === 'storm' ? 32 : 48 + Math.random() * 24;
      if (next === 'storm') {
        this.lightningFlash = 1;
        sfx.thunder();
        this.alert('تهب عاصفة رعدية وتنخفض الرؤية!', 'A thunderstorm rolls in — sight reduced!');
      } else if (next === 'rain') {
        this.alert('بدأت الأمطار تهطل على ساحة المعركة', 'Rain begins to fall');
      } else if (next === 'mist') {
        this.alert('ضباب خفيف يغطي الوادي', 'Mist gathers across the valley');
      }
    } else if (this.weather === 'storm' && Math.random() < dt * 0.12) {
      this.lightningFlash = 0.95;
      sfx.thunder();
    }
  }

  public updateFogOfWar(): void {
    const viewTeam = this.localTeam;
    const myTs = this.getFactionState(this.localFaction);
    // Classic AoE2 Spies tech: reveal the entire map & all enemy positions!
    if (myTs.techs.includes('spies') || this.teams[viewTeam].techs.includes('spies')) {
      this.fog.fill(2);
      return;
    }
    // Demote currently visible (2) to explored (1)
    for (let i = 0; i < this.fog.length; i++) {
      if (this.fog[i] === 2) this.fog[i] = 1;
    }
    const dayPhase = this.getDayPhase();
    const phaseSightMult =
      dayPhase === 'night' ? 0.84 : dayPhase === 'dusk' ? 0.93 : dayPhase === 'dawn' ? 0.95 : 1.0;
    const weatherSightMult = this.weather === 'storm' ? 0.88 : this.weather === 'rain' ? 0.94 : 1.0;
    const sightMult = phaseSightMult * weatherSightMult;

    const reveal = (cx: number, cy: number, radius: number) => {
      const r = Math.ceil(radius);
      const r2 = radius * radius;
      const minX = Math.max(0, Math.floor(cx - r));
      const maxX = Math.min(this.mapSize - 1, Math.ceil(cx + r));
      const minY = Math.max(0, Math.floor(cy - r));
      const maxY = Math.min(this.mapSize - 1, Math.ceil(cy + r));
      for (let y = minY; y <= maxY; y++) {
        const dy = y + 0.5 - cy;
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - cx;
          if (dx * dx + dy * dy <= r2) {
            this.fog[y * this.mapSize + x] = 2;
          }
        }
      }
    };
    const obsBonus =
      myTs.techs.includes('observatory_science') || this.teams[viewTeam].techs.includes('observatory_science') ? 3 : 0;
    for (const b of this.buildings) {
      if (b.team !== viewTeam) continue;
      const nightTowerBonus =
        (dayPhase === 'night' || dayPhase === 'dusk') && (b.type === 'beacon_tower' || b.type === 'watchtower') ? 1.5 : 0;
      const baseSight = (BUILDINGS[b.type].sight || 4) + (b.built ? 0 : -1) + (b.level - 1) * 0.6;
      reveal(
        b.tileX + b.size * 0.5,
        b.tileY + b.size * 0.5,
        Math.max(2.5, baseSight * sightMult + nightTowerBonus + obsBonus)
      );
    }
    for (const u of this.units) {
      if (u.team !== viewTeam || u.garrisonedInId) continue;
      let sight = u.generalId ? GENERALS[u.generalId].sight : UNITS[u.type].sight;
      if (u.type === 'scout' && this.getFactionState(this.getEntityFaction(u)).civId === 'mongol') sight += 2;
      reveal(u.x, u.y, Math.max(2.5, sight * sightMult + obsBonus * 0.5));
    }
  }

  public attachToWall(faction: FactionId, wallId: number, attach: WallAttachmentType): boolean {
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    const wall = this.buildings.find((b) => b.id === wallId && this.getEntityFaction(b) === faction && b.type === 'wall');
    if (!wall) {
      if (isLocalActor) this.alert('اختر قطعة سور أولاً', 'Select a wall segment first');
      return false;
    }
    if (wall.attachment === attach) {
      if (isLocalActor) this.alert('هذا الملحق مثبت بالفعل', 'Attachment already mounted');
      return false;
    }
    if (wall.attachment && wall.attachment !== attach) {
      if (isLocalActor) this.alert('السور يحمل ملحقاً بالفعل', 'Wall already has an attachment');
      return false;
    }
    if (!Object.prototype.hasOwnProperty.call(WALL_ATTACHMENTS, attach)) return false;
    const def = WALL_ATTACHMENTS[attach];
    const ts = this.getFactionState(faction);
    if (ts.age < def.ageReq) {
      if (isLocalActor) this.alert(`يتطلب ${AGES[def.ageReq].name.ar}`, `Requires ${AGES[def.ageReq].name.en}`);
      return false;
    }
    if (!canAfford(ts.resources, def.cost)) {
      if (isLocalActor) this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    spendResources(ts.resources, def.cost);
    wall.attachment = attach;
    wall.attachmentCooldown = 0;
    const wallMult = ts.techs.includes('fortified_walls') ? 1.45 : 1;
    const extraHp = Math.round(def.hpBonus * wallMult);
    wall.maxHp += extraHp;
    wall.hp = Math.min(wall.maxHp, wall.hp + extraHp);
    if (attach === 'gate') {
      wall.gateOpen = false;
      wall.gateManual = false;
      wall.gateManualOpen = false;
    }
    this.spawnRing(wall.tileX + 0.5, wall.tileY + 0.5, '#d4a94d', 1.1);
    if (isLocalActor) {
      sfx.build();
      this.alert(`تم تركيب ${def.name.ar}`, `${def.name.en} mounted on wall`);
    }
    return true;
  }

  public toggleGateManual(wallId: number, faction: FactionId = this.localFaction): void {
    const wall = this.buildings.find((b) => b.id === wallId && this.getEntityFaction(b) === faction && b.attachment === 'gate');
    if (!wall) return;
    const nextOpen = !(wall.gateOpen ?? false);
    wall.gateManual = true;
    wall.gateManualOpen = nextOpen;
    wall.gateOpen = nextOpen;
    if (!this.pvpMode && faction === this.localFaction) sfx.click();
  }

  public setGateAuto(wallId: number, faction: FactionId = this.localFaction): void {
    const wall = this.buildings.find((b) => b.id === wallId && this.getEntityFaction(b) === faction && b.attachment === 'gate');
    if (!wall) return;
    wall.gateManual = false;
    if (!this.pvpMode && faction === this.localFaction) sfx.click();
  }

  public getUnitCost(faction: FactionId, unitType: UnitType) {
    const base = UNITS[unitType].cost;
    const ts = this.getFactionState(faction);
    if (unitType === 'light_cavalry' && ts.civId === 'mongol') {
      return R(Math.round(base.food * 0.85), base.wood, base.stone, base.gold);
    }
    return base;
  }

  public getAgeCost(faction: FactionId, age: AgeNumber) {
    const base = AGES[age].cost;
    const ts = this.getFactionState(faction);
    if (ts.civId === 'crusader') {
      return R(
        Math.round(base.food * 0.9),
        Math.round(base.wood * 0.9),
        Math.round(base.stone * 0.9),
        Math.round(base.gold * 0.9)
      );
    }
    return base;
  }

  public getBuildingCost(faction: FactionId, type: BuildingType) {
    const base = BUILDINGS[type].cost;
    const civ = this.getFactionState(faction).civId;
    if (civ === 'ottoman' && (type === 'siege_workshop' || type === 'cannon_tower')) {
      return R(
        Math.round(base.food * 0.85),
        Math.round(base.wood * 0.85),
        Math.round(base.stone * 0.85),
        Math.round(base.gold * 0.85)
      );
    }
    if (civ === 'english' && type === 'farm') {
      return R(base.food, Math.round(base.wood * 0.85), base.stone, base.gold);
    }
    if (civ === 'islamic' && base.wood > 0) {
      return R(base.food, Math.round(base.wood * 0.9), base.stone, base.gold);
    }
    return base;
  }

  public getTechCost(faction: FactionId, techId: TechId) {
    const base = TECHS[techId].cost;
    const civ = this.getFactionState(faction).civId;
    if (civ === 'abbasid') {
      return R(
        Math.round(base.food * 0.85),
        Math.round(base.wood * 0.85),
        Math.round(base.stone * 0.85),
        Math.round(base.gold * 0.85)
      );
    }
    return base;
  }

  public queueUnit(faction: FactionId, buildingId: number, unitType: UnitType, silent = false): boolean {
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!Object.prototype.hasOwnProperty.call(UNITS, unitType)) return false;
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.built);
    if (!b) return false;
    const bDef = BUILDINGS[b.type];
    if (!bDef.trains?.includes(unitType)) return false;
    const uDef = UNITS[unitType];
    const ts = this.getFactionState(faction);
    if (uDef.civOnly && uDef.civOnly !== ts.civId) {
      if (!silent && isLocalActor) {
        const ownerCiv = CIVILIZATIONS[uDef.civOnly].name;
        this.alert(`وحدة خاصة بحضارة ${ownerCiv.ar}`, `Unique to ${ownerCiv.en}`);
      }
      return false;
    }
    if (ts.age < uDef.ageReq) {
      if (!silent && isLocalActor) this.alert(`يتطلب ${AGES[uDef.ageReq].name.ar}`, `Requires ${AGES[uDef.ageReq].name.en}`);
      return false;
    }
    if (ts.population + uDef.popCost > ts.popCap) {
      if (!silent && isLocalActor) this.alert('السكان ممتلئون — ابنِ منازل', 'Population full — build Houses');
      return false;
    }
    if (b.queue.length >= 6) return false;
    const cost = this.getUnitCost(faction, unitType);
    if (!canAfford(ts.resources, cost)) {
      if (!silent && isLocalActor) this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    spendResources(ts.resources, cost);
    const speedMult = ts.techs.includes('conscription') ? 0.75 : 1;
    const lvlMult = 1 - (b.level - 1) * 0.1;
    b.queue.push({
      kind: 'unit',
      id: unitType,
      progress: 0,
      totalTime: Math.max(3, uDef.trainTime * speedMult * lvlMult),
    });
    this.recalcPopulation(faction);
    if (!silent && isLocalActor) sfx.click();
    return true;
  }

  public setBuildingAutoRecruit(faction: FactionId, buildingId: number, unitType: UnitType | null): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.built);
    if (!b) return false;
    if (unitType === null) {
      b.autoRecruitUnit = null;
      if (!this.pvpMode && faction === this.localFaction) sfx.click();
      return true;
    }
    const bDef = BUILDINGS[b.type];
    if (!bDef.trains?.includes(unitType)) return false;
    b.autoRecruitUnit = b.autoRecruitUnit === unitType ? null : unitType;
    if (!this.pvpMode && faction === this.localFaction) {
      sfx.click();
      if (b.autoRecruitUnit) {
        const uName = UNITS[b.autoRecruitUnit].name;
        this.alert(`تجنيد تلقائي: ${uName.ar}`, `Auto-Recruit ON: ${uName.en}`);
      } else {
        this.alert('تم إيقاف التجنيد التلقائي', 'Auto-Recruit OFF');
      }
    }
    return true;
  }

  public clearUnitWaypoints(unitIds: number[]): void {
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (u) u.waypoints = [];
    }
    sfx.click();
  }

  public queueGeneral(faction: FactionId, buildingId: number, generalId: GeneralId): boolean {
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!Object.prototype.hasOwnProperty.call(GENERALS, generalId)) return false;
    const b = this.buildings.find(
      (x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.type === 'generals_hall' && x.built
    );
    if (!b) return false;
    if (b.queue.length >= 6) return false;
    const ts = this.getFactionState(faction);
    if (ts.recruitedGenerals.includes(generalId)) {
      if (isLocalActor) this.alert('هذا القائد مجنّد بالفعل', 'General already recruited');
      return false;
    }
    const gDef = GENERALS[generalId];
    if (ts.age < gDef.ageReq) {
      if (isLocalActor) this.alert(`يتطلب ${AGES[gDef.ageReq].name.ar}`, `Requires ${AGES[gDef.ageReq].name.en}`);
      return false;
    }
    if (ts.population + gDef.popCost > ts.popCap) {
      if (isLocalActor) this.alert('السكان ممتلئون — ابنِ منازل', 'Population full — build Houses');
      return false;
    }
    if (!canAfford(ts.resources, gDef.cost)) {
      if (isLocalActor) this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    spendResources(ts.resources, gDef.cost);
    ts.recruitedGenerals.push(generalId);
    b.queue.push({
      kind: 'general',
      id: generalId,
      progress: 0,
      totalTime: gDef.trainTime,
    });
    this.recalcPopulation(faction);
    if (isLocalActor) sfx.horn();
    return true;
  }

  public researchTech(faction: FactionId, buildingId: number, techId: TechId): boolean {
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!Object.prototype.hasOwnProperty.call(TECHS, techId)) return false;
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.built);
    if (!b) return false;
    const tech = TECHS[techId];
    if (b.type !== tech.building) return false;
    const ts = this.getFactionState(faction);
    if (tech.civOnly && tech.civOnly !== ts.civId) {
      if (isLocalActor) {
        const ownerCiv = CIVILIZATIONS[tech.civOnly].name;
        this.alert(`تقنية خاصة بحضارة ${ownerCiv.ar}`, `Unique to ${ownerCiv.en}`);
      }
      return false;
    }
    if (ts.techs.includes(techId)) {
      if (isLocalActor) this.alert('تم البحث في هذه التقنية مسبقاً', 'Already researched');
      return false;
    }
    const alreadyQueued = this.buildings.some(
      (ob) => this.getEntityFaction(ob) === faction && ob.queue.some((q) => q.kind === 'tech' && q.id === techId)
    );
    if (alreadyQueued) {
      if (isLocalActor) this.alert('هذه التقنية قيد البحث بالفعل', 'Tech is already being researched');
      return false;
    }
    if (ts.age < tech.ageReq) {
      if (isLocalActor) this.alert(`يتطلب ${AGES[tech.ageReq].name.ar}`, `Requires ${AGES[tech.ageReq].name.en}`);
      return false;
    }
    const tCost = this.getTechCost(faction, techId);
    if (!canAfford(ts.resources, tCost)) {
      if (isLocalActor) this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    spendResources(ts.resources, tCost);
    b.queue.push({
      kind: 'tech',
      id: techId,
      progress: 0,
      totalTime: tech.researchTime,
    });
    if (isLocalActor) sfx.click();
    return true;
  }

  public getTeamBuildingLevel(faction: FactionId, type: BuildingType): number {
    const stored = this.getFactionState(faction)?.buildingLevels?.[type] || 1;
    let maxExisting = stored;
    for (const b of this.buildings) {
      if (this.getEntityFaction(b) === faction && b.type === type && b.level > maxExisting) {
        maxExisting = b.level;
      }
    }
    return Math.min(BUILDINGS[type].maxLevel, Math.max(1, maxExisting));
  }

  public isUpgradingBuildingType(faction: FactionId, type: BuildingType): boolean {
    return this.buildings.some(
      (x) => this.getEntityFaction(x) === faction && x.type === type && x.queue.some((q) => q.kind === 'upgrade')
    );
  }

  public upgradeBuilding(faction: FactionId, buildingId: number): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.built);
    if (!b) return false;
    const def = BUILDINGS[b.type];
    const currentLevel = Math.max(b.level, this.getTeamBuildingLevel(faction, b.type));
    if (currentLevel >= def.maxLevel) return false;
    if (this.isUpgradingBuildingType(faction, b.type)) {
      if (faction === 'player') {
        this.alert(`جاري ترقية ${def.name.ar} بالفعل`, `Already upgrading ${def.name.en}`);
      }
      return false;
    }
    const ts = this.getFactionState(faction);
    const reqAge = currentLevel === 1 ? 2 : 3;
    if (ts.age < reqAge) {
      if (faction === 'player') this.alert(`يتطلب ${AGES[reqAge as AgeNumber].name.ar}`, `Requires ${AGES[reqAge as AgeNumber].name.en}`);
      return false;
    }
    const nextLevel = currentLevel + 1;
    const cost = getUpgradeCost(def, nextLevel);
    if (!canAfford(ts.resources, cost)) {
      if (faction === 'player') this.alert('الموارد غير كافية', 'Not enough resources');
      return false;
    }
    spendResources(ts.resources, cost);
    b.queue.push({
      kind: 'upgrade',
      id: `${nextLevel}`,
      progress: 0,
      totalTime: def.isWall ? 5 : 14,
    });
    if (faction === 'player') sfx.click();
    return true;
  }

  public cancelQueueItem(faction: FactionId, buildingId: number, index: number): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction);
    if (!b || index < 0 || index >= b.queue.length) return false;
    const item = b.queue[index];
    const ts = this.getFactionState(faction);
    if (item.kind === 'unit') {
      refundResources(ts.resources, this.getUnitCost(faction, item.id as UnitType), 1);
    } else if (item.kind === 'general') {
      const gId = item.id as GeneralId;
      refundResources(ts.resources, GENERALS[gId].cost, 1);
      ts.recruitedGenerals = ts.recruitedGenerals.filter((id) => id !== gId);
    } else if (item.kind === 'tech') {
      refundResources(ts.resources, this.getTechCost(faction, item.id as TechId), 1);
    } else if (item.kind === 'upgrade') {
      const targetLvl = Number(item.id) || b.level + 1;
      refundResources(ts.resources, getUpgradeCost(BUILDINGS[b.type], targetLvl), 1);
    }
    b.queue.splice(index, 1);
    this.recalcPopulation(faction);
    if (faction === 'player') sfx.click();
    return true;
  }

  public getConnectedWalls(faction: FactionId, wallId: number): Building[] {
    const start = this.buildings.find((b) => b.id === wallId && this.getEntityFaction(b) === faction && b.type === 'wall');
    if (!start) return [];
    const wallMap = new Map<string, Building>();
    for (const b of this.buildings) {
      if (this.getEntityFaction(b) === faction && b.type === 'wall') wallMap.set(`${b.tileX},${b.tileY}`, b);
    }
    const visited = new Set<number>([start.id]);
    const queue: Building[] = [start];
    const out: Building[] = [];
    while (queue.length > 0 && out.length < 40) {
      const cur = queue.shift()!;
      out.push(cur);
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        const nb = wallMap.get(`${cur.tileX + dx},${cur.tileY + dy}`);
        if (nb && !visited.has(nb.id)) {
          visited.add(nb.id);
          queue.push(nb);
        }
      }
    }
    return out;
  }

  public upgradeConnectedWalls(faction: FactionId, wallId: number): number {
    return this.upgradeBuilding(faction, wallId)
      ? this.buildings.filter((w) => this.getEntityFaction(w) === faction && w.type === 'wall').length
      : 0;
  }

  public repairConnectedWalls(faction: FactionId, wallId: number): number {
    const chain = this.getConnectedWalls(faction, wallId).filter((w) => !w.built || w.hp < w.maxHp);
    if (chain.length === 0) return 0;
    chain.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const workers = this.units
      .filter((u) => this.getEntityFaction(u) === faction && u.type === 'worker' && !u.garrisonedInId && !u.bellTargetBuildingId)
      .sort((a, b) => {
        const ap = a.buildTargetId ? 6 : 0;
        const bp = b.buildTargetId ? 6 : 0;
        const da = Math.hypot(a.x - chain[0].tileX, a.y - chain[0].tileY) + ap;
        const db = Math.hypot(b.x - chain[0].tileX, b.y - chain[0].tileY) + bp;
        return da - db;
      });
    let assigned = 0;
    for (let i = 0; i < Math.min(3, chain.length, workers.length); i++) {
      workers[i].buildTargetId = chain[i].id;
      workers[i].targetEntityId = undefined;
      workers[i].targetEntityKind = undefined;
      assigned++;
    }
    if (assigned > 0 && !this.pvpMode && faction === this.localFaction) {
      sfx.command();
      this.alert(`إرسال ${assigned} عمال لإصلاح السور`, `Sent ${assigned} workers to repair walls`);
    }
    return assigned;
  }

  public advanceAge(faction: FactionId): boolean {
    const ts = this.getFactionState(faction);
    if (ts.age >= 4 || ts.advancingToAge) return false;
    const nextAge = (ts.age + 1) as AgeNumber;
    const ageDef = AGES[nextAge];
    const nonWallCount = this.buildings.filter(
      (b) => this.getEntityFaction(b) === faction && b.built && b.type !== 'wall'
    ).length;
    if (nonWallCount < ageDef.reqBuildings) {
      if (faction === 'player') {
        this.alert(`تحتاج ${ageDef.reqBuildings} مبانٍ للتقدم`, `Need ${ageDef.reqBuildings} built structures`);
      }
      return false;
    }
    const cost = this.getAgeCost(faction, nextAge);
    if (!canAfford(ts.resources, cost)) {
      if (faction === 'player') this.alert('الموارد غير كافية للعصر التالي', 'Not enough resources to advance');
      return false;
    }
    spendResources(ts.resources, cost);
    ts.advancingToAge = nextAge;
    ts.ageProgress = 0;
    ts.ageTotalTime = ageDef.time;
    if (faction === 'player') sfx.horn();
    return true;
  }

  public toggleAutoScout(unitIds: number[], actorFaction: FactionId = this.localFaction): boolean {
    let toggled = 0;
    let nextState = true;
    const scouts = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && this.getEntityFaction(u) === actorFaction && u.type === 'scout' && !u.garrisonedInId));
    if (scouts.length === 0) return false;
    nextState = !scouts[0].autoScout;
    for (const s of scouts) {
      s.autoScout = nextState;
      s.moveCommandActive = false;
      s.retreating = false;
      s.escortUnitId = undefined;
      s.protectBuildingId = undefined;
      s.waypoints = [];
      s.patrolA = undefined;
      s.patrolB = undefined;
      s.patrolToB = undefined;
      s.attackMoveX = undefined;
      s.attackMoveY = undefined;
      s.targetEntityId = undefined;
      s.targetEntityKind = undefined;
      if (!nextState) {
        s.targetX = undefined;
        s.targetY = undefined;
      } else {
        s.stance = 'aggressive';
      }
      toggled++;
    }
    if (toggled > 0 && !this.pvpMode && actorFaction === this.localFaction) {
      sfx.click();
      this.alert(
        nextState ? 'بدأت وحدة الكشاف استكشاف الخريطة تلقائياً' : 'تم إيقاف الاستكشاف التلقائي',
        nextState ? 'Scout Auto-Explore activated' : 'Auto-Scout disabled'
      );
    }
    return nextState;
  }

  public activateGeneralAbility(unitId: number, actorFaction: FactionId = this.localFaction): boolean {
    const u = this.getUnit(unitId);
    if (!u || this.getEntityFaction(u) !== actorFaction || !u.generalId || u.garrisonedInId || u.hp <= 0) return false;
    if ((u.abilityCooldown || 0) > 0) {
      if (!this.pvpMode && actorFaction === this.localFaction) {
        this.alert('القدرة قيد التهدئة حالياً', 'Ability is still on cooldown');
      }
      return false;
    }
    const gDef = GENERALS[u.generalId];
    const ab = gDef.ability;
    u.abilityCooldown = ab.cooldown;
    u.abilityActiveTimer = ab.duration;

    // Buff nearby friendly units (and self)
    for (const ally of this.units) {
      if (ally.team !== u.team || ally.garrisonedInId || ally.hp <= 0) continue;
      if (Math.hypot(ally.x - u.x, ally.y - u.y) > ab.radius) continue;
      ally.buffTimer = ab.duration;
      if (u.generalId === 'citadel_defender') {
        ally.hp = Math.min(ally.maxHp, ally.hp + 35);
        ally.buffedDmgRed = Math.max(ally.buffedDmgRed || 0, 0.45);
      } else if (u.generalId === 'tactician') {
        ally.buffedSpdMult = Math.max(ally.buffedSpdMult || 0, 0.35);
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.3);
      } else if (u.generalId === 'grand_strategist') {
        ally.hp = Math.min(ally.maxHp, ally.hp + 45);
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.25);
      } else if (u.generalId === 'ironclad_vanguard') {
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.35);
      } else if (u.generalId === 'phalanx_warden') {
        ally.buffedDmgRed = Math.max(ally.buffedDmgRed || 0, 0.3);
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.25);
      } else if (u.generalId === 'shadow_archer') {
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.35);
        ally.buffedSpdMult = Math.max(ally.buffedSpdMult || 0, 0.2);
      } else if (u.generalId === 'siege_architect') {
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.4);
      } else if (u.generalId === 'storm_marshal') {
        ally.buffedSpdMult = Math.max(ally.buffedSpdMult || 0, 0.4);
        ally.buffedAtkMult = Math.max(ally.buffedAtkMult || 0, 0.25);
      }
    }

    // Immediate tactical strike effects
    if (u.generalId === 'ironclad_vanguard') {
      for (const foe of [...this.units]) {
        if (foe.team === u.team || foe.garrisonedInId || foe.hp <= 0) continue;
        if (Math.hypot(foe.x - u.x, foe.y - u.y) <= ab.radius) {
          this.applyDamageToUnit(foe, 55, false, u.team, this.getElevationAt(u.x, u.y), u.id);
        }
      }
      this.spawnBurst(u.x, u.y, ab.color, 12, 'spark');
    } else if (u.generalId === 'siege_architect') {
      const targetB = this.findNearestEnemyBuilding(u.team, u.x, u.y, 14);
      if (targetB) {
        const bx = targetB.tileX + targetB.size * 0.5;
        const by = targetB.tileY + targetB.size * 0.5;
        this.fireProjectile(u.team, 'boulder', u.x, u.y, bx, by, 95, 1.8, {
          targetBuildingId: targetB.id,
          sourceId: u.id,
        });
      }
    }

    this.spawnRing(u.x, u.y, ab.color, ab.radius * 0.7);
    this.spawnFloatingText(u.x, u.y, ab.name.ar, ab.color);
    sfx.ability();
    this.alert(`تفعيل قدرة: ${ab.name.ar}!`, `Activated: ${ab.name.en}!`);
    return true;
  }

  public marketTrade(faction: FactionId, res: 'food' | 'wood' | 'stone', mode: 'buy' | 'sell'): boolean {
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!this.hasBuilding(faction, 'market')) {
      if (isLocalActor) this.alert('تحتاج بناء السوق أولاً', 'Build a Market first');
      return false;
    }
    const ts = this.getFactionState(faction);
    const buyPrice = res === 'stone' ? 125 : 95;
    const sellGain = res === 'stone' ? 85 : 65;
    if (mode === 'buy') {
      if (ts.resources.gold < buyPrice) {
        if (isLocalActor) this.alert('الذهب غير كافي', 'Not enough Gold');
        return false;
      }
      ts.resources.gold -= buyPrice;
      ts.resources[res] += 100;
    } else {
      if (ts.resources[res] < 100) {
        if (isLocalActor) this.alert('تحتاج 100 من المورد للبيع', 'Need 100 resource to sell');
        return false;
      }
      ts.resources[res] -= 100;
      ts.resources.gold += sellGain;
    }
    if (isLocalActor) sfx.click();
    return true;
  }

  public placeTrapAtUnit(faction: FactionId, x: number, y: number): boolean {
    const team = this.getFactionTeam(faction);
    const ts = this.getFactionState(faction);
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    const cost = R(0, 35, 15, 0);
    if (!canAfford(ts.resources, cost)) {
      if (isLocalActor) this.alert('الموارد غير كافية للفخ', 'Not enough resources for trap');
      return false;
    }
    if (!this.isTileWalkable(x, y)) return false;
    spendResources(ts.resources, cost);
    this.traps.push({
      id: this.nextId++,
      team,
      x,
      y,
      damage: 60,
      radius: 1.5,
      revealedToPlayer: team === 'player',
      revealedToEnemy: team === 'enemy',
      triggered: false,
    });
    if (isLocalActor) {
      sfx.build();
      this.alert('تم نصب فخ مخفي', 'Hidden trap deployed');
    }
    return true;
  }

  public disembarkSiegeTower(towerId: number, faction: FactionId): void {
    const tower = this.units.find((u) => u.id === towerId && this.getEntityFaction(u) === faction && u.type === 'siege_tower');
    if (!tower || tower.passengers.length === 0) return;

    // If next to an enemy wall, deploy passengers across onto the other side of the wall!
    let dropX = tower.x + Math.cos(tower.facing) * 1.1;
    let dropY = tower.y + Math.sin(tower.facing) * 1.1;
    const nearbyWall = this.buildings.find(
      (b) => b.type === 'wall' && Math.hypot(b.tileX + 0.5 - tower.x, b.tileY + 0.5 - tower.y) < 2.2
    );
    if (nearbyWall) {
      const wx = nearbyWall.tileX + 0.5;
      const wy = nearbyWall.tileY + 0.5;
      const dx = wx - tower.x;
      const dy = wy - tower.y;
      const d = Math.hypot(dx, dy) || 1;
      dropX = wx + (dx / d) * 1.15;
      dropY = wy + (dy / d) * 1.15;
      if (!this.pvpMode && faction === this.localFaction) {
        this.alert('تم إنزال المشاة خلف السور!', 'Infantry crossed over the wall!');
      }
    }
    dropX = clamp(dropX, 1.5, this.mapSize - 1.5);
    dropY = clamp(dropY, 1.5, this.mapSize - 1.5);

    const ids = [...tower.passengers];
    tower.passengers = [];
    ids.forEach((pid, idx) => {
      const p = this.getUnit(pid);
      if (p) {
        p.garrisonedInId = undefined;
        p.targetEntityId = undefined;
        p.targetEntityKind = undefined;
        p.targetX = undefined;
        p.targetY = undefined;
        p.attackMoveX = undefined;
        p.attackMoveY = undefined;
        p.waypoints = [];
        p.retreating = false;
        p.vx = 0;
        p.vy = 0;
        const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
        const rawX = clamp(dropX + Math.cos(angle) * 0.45, 1.2, this.mapSize - 1.2);
        const rawY = clamp(dropY + Math.sin(angle) * 0.45, 1.2, this.mapSize - 1.2);
        const safe = this.canUnitStand(p, rawX, rawY)
          ? { x: rawX, y: rawY }
          : this.findSafeSpawnTile(rawX, rawY, p.team);
        p.x = safe.x;
        p.y = safe.y;
        p.anchorX = p.x;
        p.anchorY = p.y;
      }
    });
    this.spawnRing(dropX, dropY, '#60a5fa', 1.4);
    if (!this.pvpMode && faction === this.localFaction) sfx.horn();
  }

  public issueBoardSiegeTower(unitIds: number[], towerId: number): void {
    const tower = this.getUnit(towerId);
    if (!tower || tower.type !== 'siege_tower' || tower.hp <= 0 || tower.garrisonedInId) return;
    const cap = UNITS.siege_tower.transportCapacity || 5;
    if (tower.passengers.length >= cap) {
      if (!this.pvpMode && this.getEntityFaction(tower) === this.localFaction) {
        this.alert('برج الحصار ممتلئ', 'Siege Tower is full');
      }
      return;
    }
    let ordered = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.team !== tower.team || u.id === tower.id || u.garrisonedInId) continue;
      if (UNITS[u.type].category !== 'infantry') continue;
      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.holdFire = false;
      u.targetX = tower.x;
      u.targetY = tower.y;
      u.targetEntityId = tower.id;
      u.targetEntityKind = 'unit';
      ordered++;
    }
    if (ordered > 0) {
      this.spawnRing(tower.x, tower.y, '#60a5fa', 1.1);
      if (!this.pvpMode && this.getEntityFaction(tower) === this.localFaction) {
        sfx.command();
        this.alert(`تتحرك ${ordered} وحدات للصعود إلى برج الحصار`, `${ordered} infantry moving to board Siege Tower`);
      }
    }
  }

  // === AoE2 CLASSIC COMMANDS ===
  public garrisonUnitsInBuilding(unitIds: number[], buildingId: number): number {
    const b = this.buildings.find((x) => x.id === buildingId && x.built);
    if (!b) return 0;
    const cap = BUILDINGS[b.type].garrisonCapacity || 0;
    if (cap <= 0) return 0;
    if (!b.garrisonedUnits) b.garrisonedUnits = [];
    let count = 0;
    for (const id of unitIds) {
      if (b.garrisonedUnits.length >= cap) break;
      const u = this.getUnit(id);
      if (!u || u.team !== b.team || u.garrisonedInId || UNITS[u.type].category === 'siege') continue;
      u.bellTargetBuildingId = undefined;
      u.bellReturnState = undefined;
      const bx = b.tileX + b.size * 0.5;
      const by = b.tileY + b.size * 0.5;
      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.buildTargetId = undefined;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      if (Math.hypot(u.x - bx, u.y - by) <= b.size * 0.8 + 4.5) {
        u.garrisonedInId = b.id;
        u.moveCommandActive = false;
        u.targetX = undefined;
        u.targetY = undefined;
        b.garrisonedUnits.push(u.id);
        this.selectedUnitIds.delete(u.id);
        count++;
      } else {
        const ap = this.getBuildingApproachPoint(b, u.x, u.y, 0.25);
        u.moveCommandActive = true;
        u.targetX = ap.x;
        u.targetY = ap.y;
        u.anchorX = ap.x;
        u.anchorY = ap.y;
      }
    }
    if (count > 0 && b.team === 'player') {
      sfx.select();
      this.alert(`تحصّن ${count} وحدات داخل المبنى`, `${count} units garrisoned inside`);
    }
    return count;
  }

  public ungarrisonAll(buildingId: number): number {
    const b = this.buildings.find((x) => x.id === buildingId);
    if (!b || !b.garrisonedUnits || b.garrisonedUnits.length === 0) return 0;
    const ids = [...b.garrisonedUnits];
    b.garrisonedUnits = [];
    b.bellActive = false;
    let freed = 0;
    for (const uid of ids) {
      const u = this.getUnit(uid);
      if (!u) continue;
      const sp = this.findSpawnPositionOutsideBuilding(b);
      u.garrisonedInId = undefined;
      u.bellTargetBuildingId = undefined;
      u.x = sp.x;
      u.y = sp.y;
      if (u.bellReturnState) {
        this.restoreWorkerFromBell(u);
      } else {
        u.anchorX = u.x;
        u.anchorY = u.y;
      }
      freed++;
    }
    if (freed > 0 && b.team === 'player') sfx.command();
    return freed;
  }

  public demolishBuilding(buildingId: number, faction: FactionId = this.localFaction): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction);
    if (!b) return false;
    const bx = b.tileX + b.size * 0.5;
    const by = b.tileY + b.size * 0.5;

    // Refund any queued production / research items
    while (b.queue.length > 0) {
      if (!this.cancelQueueItem(faction, b.id, 0)) break;
    }

    // Release sheltered units outside the building before removal
    if (b.garrisonedUnits && b.garrisonedUnits.length > 0) {
      this.ungarrisonAll(b.id);
    }

    // Drop any housed relics safely onto the ground
    for (const r of this.relics) {
      if (r.buildingId === b.id) {
        r.buildingId = undefined;
        r.x = bx;
        r.y = by;
      }
    }

    // Free any workers building or repairing this structure, and recall bell-fleeing workers
    for (const u of this.units) {
      if (u.bellTargetBuildingId === b.id) {
        this.restoreWorkerFromBell(u);
        continue;
      }
      if (u.bellReturnState?.buildTargetId === b.id) {
        u.bellReturnState.buildTargetId = undefined;
      }
      if (u.buildTargetId === b.id) {
        u.buildTargetId = undefined;
        u.targetX = undefined;
        u.targetY = undefined;
        u.vx = 0;
        u.vy = 0;
        this.consumeNextWaypoint(u);
      }
    }

    // Clear Wonder countdown if demolished
    if (b.type === 'wonder' && this.wonderOwner === b.team) {
      this.wonderOwner = null;
      this.wonderTimeLeft = 0;
    }

    this.spawnBurst(bx, by, '#78716c', 12, 'smoke');
    this.spawnRing(bx, by, '#a8a29e', Math.max(0.8, b.size * 0.7));
    if (this.selectedBuildingId === b.id) {
      this.selectedBuildingId = null;
    }
    this.buildings = this.buildings.filter((x) => x.id !== b.id);
    this.rebuildBlockedGrid();
    this.recalcPopulation(faction);
    if (!this.pvpMode && faction === this.localFaction) {
      sfx.command();
    }
    return true;
  }

  public killUnits(unitIds: number[], faction: FactionId = this.localFaction): number {
    const idSet = new Set(unitIds);
    const toKill = this.units.filter(
      (u) => idSet.has(u.id) && this.getEntityFaction(u) === faction && !u.garrisonedInId
    );
    if (toKill.length === 0) return 0;

    const killIds = new Set<number>();
    for (const u of toKill) {
      killIds.add(u.id);
      u.hp = 0;
      this.selectedUnitIds.delete(u.id);
      this.steerState.delete(u.id);

      // Drop carried relic back onto the ground if holding one
      if (u.carryingRelicId) {
        const rel = this.relics.find((r) => r.id === u.carryingRelicId);
        if (rel) {
          rel.holderUnitId = undefined;
          rel.x = u.x;
          rel.y = u.y;
        }
        u.carryingRelicId = undefined;
      }

      // Release siege tower passengers before removal
      if (u.passengers.length > 0) {
        for (const pid of u.passengers) {
          const p = this.getUnit(pid);
          if (p) {
            p.garrisonedInId = undefined;
            p.x = u.x + (Math.random() - 0.5) * 0.8;
            p.y = u.y + (Math.random() - 0.5) * 0.8;
          }
        }
        u.passengers = [];
      }

      // Allow fallen general to be re-recruited
      if (u.generalId) {
        const ts = this.getFactionState(faction);
        ts.recruitedGenerals = ts.recruitedGenerals.filter((g) => g !== u.generalId);
      }

      this.spawnBurst(u.x, u.y, '#991b1b', 7, 'blood');
    }

    this.units = this.units.filter((u) => !killIds.has(u.id));
    this.recalcPopulation(faction);
    if (!this.pvpMode && faction === this.localFaction) {
      sfx.command();
    }
    return killIds.size;
  }

  private restoreWorkerFromBell(u: Unit): void {
    u.bellTargetBuildingId = undefined;
    u.garrisonedInId = undefined;
    u.vx = 0;
    u.vy = 0;
    const saved = u.bellReturnState;
    u.bellReturnState = undefined;
    if (!saved) {
      u.targetX = undefined;
      u.targetY = undefined;
      return;
    }

    u.waypoints = saved.waypoints ? saved.waypoints.map((w) => ({ ...w })) : [];

    // 1. Resume building or repairing if the structure still needs work
    if (saved.buildTargetId) {
      const tb = this.buildings.find(
        (x) => x.id === saved.buildTargetId && x.team === u.team && (!x.built || x.hp < x.maxHp)
      );
      if (tb) {
        const ap = this.getBuildingApproachPoint(tb, u.x, u.y, 0.28);
        u.buildTargetId = tb.id;
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
        u.targetX = ap.x;
        u.targetY = ap.y;
        return;
      }
    }

    // 2. Resume gathering resource node or sheep
    if (saved.targetEntityKind === 'resource' && saved.targetEntityId) {
      const sh = this.sheep.find((x) => x.id === saved.targetEntityId && x.food > 0);
      if (sh) {
        u.buildTargetId = undefined;
        u.targetEntityKind = 'resource';
        u.targetEntityId = sh.id;
        u.targetX = sh.x;
        u.targetY = sh.y;
        return;
      }
      const node = this.resources.find((r) => r.id === saved.targetEntityId && r.amount > 0);
      if (node) {
        u.buildTargetId = undefined;
        u.targetEntityKind = 'resource';
        u.targetEntityId = node.id;
        u.targetX = node.tileX + 0.5;
        u.targetY = node.tileY + 0.5;
        return;
      }
      if (u.carryResource) {
        const next = this.findNearestResourceNode(saved.x, saved.y, u.carryResource);
        if (next) {
          u.buildTargetId = undefined;
          u.targetEntityKind = 'resource';
          u.targetEntityId = next.id;
          u.targetX = next.tileX + 0.5;
          u.targetY = next.tileY + 0.5;
          return;
        }
      }
    }

    // 3. Resume previous move destination OR return to original standing spot
    u.buildTargetId = undefined;
    u.targetEntityId = undefined;
    u.targetEntityKind = undefined;
    if (saved.targetX !== undefined && saved.targetY !== undefined) {
      u.targetX = saved.targetX;
      u.targetY = saved.targetY;
      u.anchorX = saved.targetX;
      u.anchorY = saved.targetY;
    } else if (Math.hypot(u.x - saved.x, u.y - saved.y) > 0.35) {
      u.targetX = saved.x;
      u.targetY = saved.y;
      u.anchorX = saved.x;
      u.anchorY = saved.y;
    } else {
      u.targetX = undefined;
      u.targetY = undefined;
      u.anchorX = u.x;
      u.anchorY = u.y;
    }
  }

  public toggleTownBell(buildingId: number, faction: FactionId = this.localFaction): void {
    const b = this.buildings.find((x) => x.id === buildingId && this.getEntityFaction(x) === faction && x.built);
    if (!b) return;
    const isLocalActor = !this.pvpMode && faction === this.localFaction;
    if (!b.bellActive) {
      b.bellActive = true;
      const bx = b.tileX + b.size * 0.5;
      const by = b.tileY + b.size * 0.5;
      const cap = BUILDINGS[b.type].garrisonCapacity || 10;
      if (!b.garrisonedUnits) b.garrisonedUnits = [];
      const alreadyHeading = this.units.filter((u) => u.bellTargetBuildingId === b.id).length;
      let slotsLeft = Math.max(0, cap - b.garrisonedUnits.length - alreadyHeading);

      const candidates = this.units
        .filter(
          (u) =>
            this.getEntityFaction(u) === faction &&
            u.type === 'worker' &&
            !u.garrisonedInId &&
            !u.bellTargetBuildingId &&
            Math.hypot(u.x - bx, u.y - by) <= 28
        )
        .sort((a, c) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(c.x - bx, c.y - by));

      let called = 0;
      for (const u of candidates) {
        if (slotsLeft <= 0) break;
        if (!u.bellReturnState) {
          u.bellReturnState = {
            x: u.x,
            y: u.y,
            targetX: u.targetX,
            targetY: u.targetY,
            buildTargetId: u.buildTargetId,
            targetEntityId: u.targetEntityId,
            targetEntityKind: u.targetEntityKind,
            waypoints: u.waypoints ? u.waypoints.map((w) => ({ ...w })) : undefined,
          };
        }
        u.buildTargetId = undefined;
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
        u.waypoints = [];
        u.bellTargetBuildingId = b.id;
        const ap = this.getBuildingApproachPoint(b, u.x, u.y, 0.28);
        u.targetX = ap.x;
        u.targetY = ap.y;
        slotsLeft--;
        called++;
      }
      if (isLocalActor) {
        sfx.bell();
        this.alert(`دقّ جرس المدينة! يتجه ${called} عمال للاختباء`, `Town Bell rung! ${called} workers heading to shelter`);
      }
    } else {
      b.bellActive = false;
      const freed = this.ungarrisonAll(b.id);
      let recalled = 0;
      for (const u of this.units) {
        if (u.bellTargetBuildingId === b.id) {
          this.restoreWorkerFromBell(u);
          recalled++;
        }
      }
      const totalReturned = freed + recalled;
      if (isLocalActor) {
        sfx.bell();
        this.alert(`عاد ${totalReturned} عمال إلى أعمالهم`, `${totalReturned} workers returned to work`);
      }
    }
  }

  public toggleAutoReseedFarms(faction: FactionId): void {
    const ts = this.getFactionState(faction);
    ts.autoReseedFarms = !ts.autoReseedFarms;
    if (!this.pvpMode && faction === this.localFaction) {
      sfx.click();
      this.alert(
        ts.autoReseedFarms ? 'تفعيل إعادة زرع المزارع تلقائياً (+40%)' : 'إيقاف إعادة الزرع التلقائي',
        ts.autoReseedFarms ? 'Auto-Reseed Farms enabled (+40% yield)' : 'Auto-Reseed Farms disabled'
      );
    }
  }

  private normalizeEconomyPlan(plan?: Partial<EconomyAllocation>): EconomyAllocation {
    const keys: ResourceType[] = ['food', 'wood', 'stone', 'gold'];
    const raw: EconomyAllocation = {
      food: Math.max(0, Number(plan?.food ?? 25) || 0),
      wood: Math.max(0, Number(plan?.wood ?? 25) || 0),
      stone: Math.max(0, Number(plan?.stone ?? 25) || 0),
      gold: Math.max(0, Number(plan?.gold ?? 25) || 0),
    };
    const sum = raw.food + raw.wood + raw.stone + raw.gold;
    if (sum <= 0) return { food: 25, wood: 25, stone: 25, gold: 25 };
    const exact = keys.map((k) => ({ k, val: (raw[k] / sum) * 100 }));
    const out: EconomyAllocation = {
      food: Math.floor(exact[0].val),
      wood: Math.floor(exact[1].val),
      stone: Math.floor(exact[2].val),
      gold: Math.floor(exact[3].val),
    };
    let rem = 100 - (out.food + out.wood + out.stone + out.gold);
    exact
      .map((e) => ({ k: e.k, frac: e.val - out[e.k] }))
      .sort((a, b) => b.frac - a.frac)
      .forEach((e) => {
        if (rem > 0) {
          out[e.k] += 1;
          rem--;
        }
      });
    return out;
  }

  private getWorkerAssignedResource(u: Unit): ResourceType | 'builder' | 'idle' {
    if (u.buildTargetId) return 'builder';
    if (u.targetEntityKind === 'resource' && u.targetEntityId) {
      const node = this.resources.find((r) => r.id === u.targetEntityId && r.amount > 0);
      if (node) return node.resource;
      const sh = this.sheep.find((s) => s.id === u.targetEntityId && s.food > 0);
      if (sh) return 'food';
    }
    if (u.carryAmount > 0 && u.carryResource && (u.targetX !== undefined || u.targetEntityId)) {
      return u.carryResource;
    }
    return 'idle';
  }

  public getWorkerAllocation(faction: FactionId = this.localFaction): {
    food: number;
    wood: number;
    stone: number;
    gold: number;
    builders: number;
    total: number;
  } {
    const out = { food: 0, wood: 0, stone: 0, gold: 0, builders: 0, total: 0 };
    for (const u of this.units) {
      if (this.getEntityFaction(u) !== faction || u.type !== 'worker' || u.garrisonedInId) continue;
      out.total++;
      const role = this.getWorkerAssignedResource(u);
      if (role === 'builder') out.builders++;
      else if (role !== 'idle') out[role]++;
    }
    return out;
  }

  private assignWorkerToResourceType(w: Unit, res: ResourceType): boolean {
    let bestX: number | undefined;
    let bestY: number | undefined;
    let targetId: number | undefined;
    let bestDist = Infinity;

    const node = this.findNearestResourceNode(w.x, w.y, res);
    if (node) {
      bestX = node.tileX + 0.5;
      bestY = node.tileY + 0.5;
      targetId = node.id;
      bestDist = Math.hypot(bestX - w.x, bestY - w.y);
    }

    if (res === 'food') {
      for (const sh of this.sheep) {
        if (sh.owner !== w.team || sh.food <= 0) continue;
        const d = Math.hypot(sh.x - w.x, sh.y - w.y);
        if (d < bestDist) {
          bestDist = d;
          bestX = sh.x;
          bestY = sh.y;
          targetId = sh.id;
        }
      }
    }

    if (targetId === undefined || bestX === undefined || bestY === undefined) return false;
    if (w.carryAmount > 0 && w.carryResource && w.carryResource !== res) {
      w.carryAmount = 0;
      w.carryResource = undefined;
    }
    w.bellTargetBuildingId = undefined;
    w.bellReturnState = undefined;
    w.buildTargetId = undefined;
    w.waypoints = [];
    w.targetEntityKind = 'resource';
    w.targetEntityId = targetId;
    w.targetX = bestX;
    w.targetY = bestY;
    w.anchorX = bestX;
    w.anchorY = bestY;
    return true;
  }

  private applyAutoEconomy(faction: FactionId, forceRebalance: boolean): number {
    const ts = this.getFactionState(faction);
    if (!ts.autoEconomy) return 0;
    const team = this.getFactionTeam(faction);
    const plan = this.normalizeEconomyPlan(ts.economyPlan);
    ts.economyPlan = plan;

    const gatherers = this.units.filter(
      (u) =>
        this.getEntityFaction(u) === faction &&
        u.type === 'worker' &&
        !u.garrisonedInId &&
        !u.bellTargetBuildingId &&
        !u.buildTargetId
    );
    const n = gatherers.length;
    if (n === 0) return 0;

    const keys: ResourceType[] = ['food', 'wood', 'stone', 'gold'];
    const avail: Record<ResourceType, boolean> = {
      food:
        this.resources.some((r) => r.resource === 'food' && r.amount > 0) ||
        this.sheep.some((s) => s.owner === team && s.food > 0),
      wood: this.resources.some((r) => r.resource === 'wood' && r.amount > 0),
      stone: this.resources.some((r) => r.resource === 'stone' && r.amount > 0),
      gold: this.resources.some((r) => r.resource === 'gold' && r.amount > 0),
    };
    const availSum = keys.reduce((s, k) => s + (avail[k] ? plan[k] : 0), 0);
    if (availSum <= 0 && !keys.some((k) => avail[k])) return 0;

    const effPct: Record<ResourceType, number> = { food: 0, wood: 0, stone: 0, gold: 0 };
    if (availSum > 0) {
      keys.forEach((k) => {
        effPct[k] = avail[k] ? (plan[k] / availSum) * 100 : 0;
      });
    } else {
      const availKeys = keys.filter((k) => avail[k]);
      availKeys.forEach((k) => {
        effPct[k] = 100 / availKeys.length;
      });
    }

    const exact = keys.map((k) => ({ k, val: (n * effPct[k]) / 100 }));
    const targets: Record<ResourceType, number> = {
      food: Math.floor(exact[0].val),
      wood: Math.floor(exact[1].val),
      stone: Math.floor(exact[2].val),
      gold: Math.floor(exact[3].val),
    };
    let rem = n - (targets.food + targets.wood + targets.stone + targets.gold);
    // Distribute remainder slots: highest fractional remainder first, tie-broken by lowest current stockpile
    exact
      .filter((e) => effPct[e.k] > 0)
      .map((e) => ({ k: e.k, frac: e.val - targets[e.k], stock: ts.resources[e.k] }))
      .sort((a, b) => {
        if (Math.abs(b.frac - a.frac) > 0.001) return b.frac - a.frac;
        return a.stock - b.stock;
      })
      .forEach((e) => {
        if (rem > 0) {
          targets[e.k] += 1;
          rem--;
        }
      });

    const currentCounts: Record<ResourceType, number> = { food: 0, wood: 0, stone: 0, gold: 0 };
    const byRes: Record<ResourceType, Unit[]> = { food: [], wood: [], stone: [], gold: [] };
    const idlePool: Unit[] = [];

    for (const w of gatherers) {
      const role = this.getWorkerAssignedResource(w);
      if (role !== 'idle' && role !== 'builder') {
        currentCounts[role]++;
        byRes[role].push(w);
      } else if (forceRebalance || (!w.targetEntityId && w.targetX === undefined && w.targetY === undefined)) {
        idlePool.push(w);
      }
    }

    let moved = 0;
    if (forceRebalance) {
      const pool: Unit[] = [...idlePool];
      for (const k of keys) {
        const list = byRes[k];
        if (list.length > targets[k]) {
          // Keep workers carrying cargo of this resource; move excess empty-handed workers first
          list.sort((a, b) => (b.carryAmount > 0 && b.carryResource === k ? 1 : 0) - (a.carryAmount > 0 && a.carryResource === k ? 1 : 0));
          const excess = list.slice(targets[k]);
          currentCounts[k] = targets[k];
          pool.push(...excess);
        }
      }
      // Prefer empty-handed / idle workers first
      pool.sort((a, b) => (a.carryAmount || 0) - (b.carryAmount || 0));

      while (pool.length > 0) {
        const deficits = keys
          .map((k) => ({ k, def: targets[k] - currentCounts[k], stock: ts.resources[k] }))
          .filter((x) => x.def > 0 && avail[x.k])
          .sort((a, b) => b.def - a.def || a.stock - b.stock);
        if (deficits.length === 0) break;
        const targetRes = deficits[0].k;
        // Pick worker in pool nearest to the target resource node
        const refNode = this.findNearestResourceNode(pool[0].x, pool[0].y, targetRes);
        let bestIdx = 0;
        if (refNode) {
          let bestD = Infinity;
          pool.forEach((cand, idx) => {
            const d = Math.hypot(refNode.tileX + 0.5 - cand.x, refNode.tileY + 0.5 - cand.y);
            if (d < bestD) {
              bestD = d;
              bestIdx = idx;
            }
          });
        }
        const [worker] = pool.splice(bestIdx, 1);
        if (this.assignWorkerToResourceType(worker, targetRes)) {
          currentCounts[targetRes]++;
          moved++;
        }
      }
    } else {
      // Background tick: assign all idle workers to highest deficits
      for (const worker of idlePool) {
        const deficits = keys
          .map((k) => ({ k, def: targets[k] - currentCounts[k], stock: ts.resources[k] }))
          .filter((x) => avail[x.k])
          .sort((a, b) => b.def - a.def || a.stock - b.stock);
        if (deficits.length === 0) break;
        const targetRes = deficits[0].k;
        if (this.assignWorkerToResourceType(worker, targetRes)) {
          currentCounts[targetRes]++;
          moved++;
        }
      }
      // Also fix large drift (>= 2 workers over/under target)
      const over = keys.find((k) => currentCounts[k] - targets[k] >= 2);
      const under = keys
        .filter((k) => targets[k] - currentCounts[k] >= 2 && avail[k])
        .sort((a, b) => ts.resources[a] - ts.resources[b])[0];
      if (over && under) {
        const cand =
          byRes[over].find((w) => w.carryAmount === 0) ||
          byRes[over][byRes[over].length - 1];
        if (cand && this.assignWorkerToResourceType(cand, under)) {
          moved++;
        }
      }
    }
    return moved;
  }

  public setSmartAutoEconomy(
    enabled: boolean,
    plan?: Partial<EconomyAllocation>,
    faction: FactionId = this.localFaction,
    rebalanceNow = true
  ): void {
    const ts = this.getFactionState(faction);
    ts.autoEconomy = enabled;
    if (plan) {
      ts.economyPlan = this.normalizeEconomyPlan(plan);
    } else if (!ts.economyPlan) {
      ts.economyPlan = { food: 25, wood: 25, stone: 25, gold: 25 };
    }
    let moved = 0;
    if (enabled && rebalanceNow) {
      moved = this.applyAutoEconomy(faction, true);
    }
    if (faction === this.localFaction) {
      sfx.click();
      const ep = ts.economyPlan;
      this.alert(
        enabled
          ? `الاقتصاد الذكي مفعّل (${ep.food}% طعام · ${ep.wood}% خشب · ${ep.stone}% حجر · ${ep.gold}% ذهب)${moved > 0 ? ` — تم توجيه ${moved} عمال` : ''}`
          : 'تم إيقاف التوزيع التلقائي للعمال',
        enabled
          ? `Smart Auto-Economy ON (${ep.food}%F · ${ep.wood}%W · ${ep.stone}%S · ${ep.gold}%G)${moved > 0 ? ` — ${moved} workers assigned` : ''}`
          : 'Smart Auto-Economy disabled'
      );
    }
  }

  public issueAttackGround(unitIds: number[], tx: number, ty: number): void {
    const cx = clamp(tx, 1.2, this.mapSize - 1.2);
    const cy = clamp(ty, 1.2, this.mapSize - 1.2);
    let count = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.type !== 'catapult' || u.garrisonedInId) continue;
      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.targetX = undefined;
      u.targetY = undefined;
      u.attackGroundX = cx;
      u.attackGroundY = cy;
      count++;
    }
    if (count > 0) {
      this.spawnRing(cx, cy, '#f97316', 1.4);
      sfx.command();
      this.alert('قصف أرضي جارٍ — يمكن تحطيم الأشجار أيضاً!', 'Attacking ground — cuts down trees!');
    } else {
      this.alert('اختر منجنيقاً لاستخدام القصف الأرضي', 'Select a Catapult for Attack Ground');
    }
  }

  public issueConvertTarget(unitIds: number[], enemyUnitId: number, actorFaction: FactionId = this.localFaction): void {
    const actorTeam = this.getFactionTeam(actorFaction);
    const isLocalActor = !this.pvpMode && actorFaction === this.localFaction;
    const tgt = this.getUnit(enemyUnitId);
    if (!tgt || tgt.team === actorTeam || tgt.isGeneral || UNITS[tgt.type].category === 'siege' || tgt.type === 'worker') {
      if (isLocalActor) this.alert('لا يمكن تحويل هذه الوحدة', 'Cannot convert this unit');
      return;
    }
    let assigned = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || !UNITS[u.type].canConvert || u.garrisonedInId) continue;
      u.waypoints = [];
      u.retreating = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.targetEntityId = tgt.id;
      u.targetEntityKind = 'unit';
      u.targetX = undefined;
      u.targetY = undefined;
      assigned++;
    }
    if (assigned > 0) {
      this.spawnRing(tgt.x, tgt.y, '#fde047', 1.0);
      sfx.command();
    } else if (isLocalActor) {
      this.alert('اختر راهباً لتحويل وحدات العدو', 'Select a Monk to convert enemies');
    }
  }

  public issueGatherSheep(unitIds: number[], sheepId: number): void {
    const s = this.sheep.find((x) => x.id === sheepId && x.food > 0);
    if (!s) return;
    let count = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.type !== 'worker' || u.garrisonedInId) continue;
      u.buildTargetId = undefined;
      u.targetEntityId = sheepId;
      u.targetEntityKind = 'resource';
      u.targetX = s.x;
      u.targetY = s.y;
      count++;
    }
    if (count > 0) {
      this.spawnRing(s.x, s.y, '#fef08a', 0.8);
      sfx.command();
    }
  }

  private hasActiveTactic(u: Unit): boolean {
    return Boolean(
      u.counterTargeting ||
        u.syncMarch ||
        u.autoKite ||
        u.autoRetreat ||
        u.shieldWall ||
        u.holdFire ||
        (u.formation && u.formation !== 'none')
    );
  }

  private clearDragShapeMemory(u: Unit): void {
    u.dragShapeType = undefined;
    u.shapeHomeX = undefined;
    u.shapeHomeY = undefined;
    u.shapeDx = undefined;
    u.shapeDy = undefined;
    u.shapeFacing = undefined;
  }

  private clearFormMemory(u: Unit): void {
    u.formHomeX = undefined;
    u.formHomeY = undefined;
    u.formDx = undefined;
    u.formDy = undefined;
    u.formFacing = undefined;
  }

  private computeOptimalFacing(cx: number, cy: number, myTeam: Team): number {
    const nearEnemy =
      this.findNearestEnemyUnit(myTeam, cx, cy, 24) ||
      this.findNearestEnemyBuilding(myTeam, cx, cy, 24);
    let faceX: number;
    let faceY: number;
    if (nearEnemy) {
      faceX = 'x' in nearEnemy ? nearEnemy.x : nearEnemy.tileX + nearEnemy.size * 0.5;
      faceY = 'y' in nearEnemy ? nearEnemy.y : nearEnemy.tileY + nearEnemy.size * 0.5;
    } else {
      const oppBase = this.getFactionStart(myTeam === 'player' ? 'enemy' : 'player');
      faceX = oppBase.x;
      faceY = oppBase.y;
    }
    return Math.atan2(faceY - cy, faceX - cx);
  }

  public setFormation(
    form: FormationType,
    unitIds?: number[],
    actorFaction: FactionId = this.localFaction
  ): void {
    if (!unitIds || actorFaction === this.localFaction) {
      this.currentFormation = form;
    }
    const targetIds = unitIds ?? Array.from(this.selectedUnitIds);
    const combatUnits = targetIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit =>
        Boolean(u && this.getEntityFaction(u) === actorFaction && !u.garrisonedInId && u.type !== 'worker')
      );

    if (form === 'none') {
      for (const u of combatUnits) {
        u.formation = 'none';
        this.clearDragShapeMemory(u);
        if (!this.hasActiveTactic(u)) {
          this.clearFormMemory(u);
        }
      }
      if (!this.pvpMode && actorFaction === this.localFaction) sfx.click();
      return;
    }

    if (combatUnits.length > 0) {
      const cx = combatUnits.reduce((s, u) => s + u.x, 0) / combatUnits.length;
      const cy = combatUnits.reduce((s, u) => s + u.y, 0) / combatUnits.length;
      const angle = this.computeOptimalFacing(cx, cy, this.getFactionTeam(actorFaction));
      const offsets = this.getFormationOffsets(combatUnits, form, angle);

      combatUnits.forEach((u, i) => {
        const rawX = clamp(cx + offsets[i].x, 1.2, this.mapSize - 1.2);
        const rawY = clamp(cy + offsets[i].y, 1.2, this.mapSize - 1.2);
        const safe = this.canUnitStand(u, rawX, rawY)
          ? { x: rawX, y: rawY }
          : this.findSafeSpawnTile(rawX, rawY, u.team);
        this.clearDragShapeMemory(u);
        u.formation = form;
        u.formDx = offsets[i].x;
        u.formDy = offsets[i].y;
        u.formHomeX = safe.x;
        u.formHomeY = safe.y;
        u.formFacing = angle;
        u.autoScout = false;
        u.escortUnitId = undefined;
        u.protectBuildingId = undefined;
        u.attackGroundX = undefined;
        u.attackGroundY = undefined;
        u.patrolA = undefined;
        u.patrolB = undefined;
        u.patrolToB = undefined;
        u.retreating = false;
        u.waypoints = [];
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
        u.attackMoveX = undefined;
        u.attackMoveY = undefined;
        u.moveCommandActive = true;
        u.targetX = safe.x;
        u.targetY = safe.y;
        u.anchorX = safe.x;
        u.anchorY = safe.y;
        if (u.stance === 'hold') u.stance = 'aggressive';
      });
      this.spawnRing(cx, cy, '#38bdf8', 1.15);
    }
    if (!this.pvpMode && actorFaction === this.localFaction) sfx.click();
  }

  public setDragShape(shape: DragShape): void {
    this.dragShape = shape;
    sfx.click();
  }

  private getLayeredRank(u: Unit): { tier: 0 | 1 | 2 | 3; subOrder: number } {
    const cat = UNITS[u.type].category;
    // Tier 0: Vanguard shields & anti-cav spearmen / heavy frontline armor
    if (
      u.type === 'large_shield_bearer' ||
      u.type === 'spearman' ||
      u.type === 'heavy_infantry' ||
      u.type === 'teutonic_knight' ||
      u.type === 'templar' ||
      u.type === 'war_elephant'
    ) {
      const subOrder =
        u.type === 'large_shield_bearer'
          ? 0
          : u.type === 'spearman'
          ? 1
          : u.type === 'teutonic_knight' || u.type === 'templar'
          ? 2
          : 3;
      return { tier: 0, subOrder };
    }
    // Tier 1: Generals, Cavalry, Light Infantry skirmishers
    if (cat === 'cavalry' || cat === 'infantry' || u.isGeneral || u.type === 'scout') {
      const subOrder = u.isGeneral ? 0 : cat === 'infantry' ? 1 : 2;
      return { tier: 1, subOrder };
    }
    // Tier 2: Ranged firepower (Archers, Crossbowmen, Longbowmen, Janissaries, Chu Ko Nu, Mangudai)
    if (cat === 'ranged') {
      return { tier: 2, subOrder: u.type === 'crossbowman' ? 0 : 1 };
    }
    // Tier 3: Rearguard Siege Engines, Medics, Monks, Trade Carts
    const subOrder = u.type === 'medic' || u.type === 'monk' ? 0 : u.type === 'catapult' ? 2 : 1;
    return { tier: 3, subOrder };
  }

  private getFormationOffsets(
    units: Unit[],
    form: FormationType,
    angle: number
  ): { x: number; y: number }[] {
    const n = units.length;
    if (n <= 1 || form === 'none') {
      return units.map((_, i) => {
        const r = n > 1 ? Math.min(1.6, 0.32 * Math.sqrt(i)) : 0;
        const a = i * 2.39996;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      });
    }
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Forward vector = (cos, sin), Right vector = (-sin, cos)
    const toWorld = (fwd: number, right: number) => ({
      x: fwd * cos - right * sin,
      y: fwd * sin + right * cos,
    });
    const out: { x: number; y: number }[] = new Array(n);

    if (form === 'layered') {
      const tiers: { i: number; subOrder: number; shieldWall: boolean }[][] = [[], [], [], []];
      units.forEach((u, i) => {
        const r = this.getLayeredRank(u);
        tiers[r.tier].push({ i, subOrder: r.subOrder, shieldWall: Boolean(u.shieldWall) });
      });
      // Merge vanguard + melee slightly if one is empty so lines stay cohesive
      const activeRows: { items: { i: number; shieldWall: boolean }[]; baseFwd: number }[] = [];
      const rowDefs: { items: typeof tiers[number]; baseFwd: number }[] = [
        { items: tiers[0], baseFwd: 1.55 },
        { items: tiers[1], baseFwd: 0.65 },
        { items: tiers[2], baseFwd: -0.55 },
        { items: tiers[3], baseFwd: -1.75 },
      ];
      for (const rd of rowDefs) {
        if (rd.items.length === 0) continue;
        rd.items.sort((a, b) => a.subOrder - b.subOrder);
        activeRows.push({ items: rd.items, baseFwd: rd.baseFwd });
      }
      const maxCols = 9;
      for (const row of activeRows) {
        const subRowCount = Math.ceil(row.items.length / maxCols);
        for (let sr = 0; sr < subRowCount; sr++) {
          const slice = row.items.slice(sr * maxCols, (sr + 1) * maxCols);
          slice.forEach((item, k) => {
            const spacing = item.shieldWall ? 0.68 : 0.88;
            const right = (k - (slice.length - 1) / 2) * spacing;
            const shieldFwd = item.shieldWall ? 0.25 : 0;
            const fwd = row.baseFwd - sr * 0.82 + shieldFwd;
            out[item.i] = toWorld(fwd, right);
          });
        }
      }
      return out;
    }

    if (form === 'line') {
      const meleeIdx: { i: number; shieldWall: boolean }[] = [];
      const rangedIdx: { i: number; shieldWall: boolean }[] = [];
      units.forEach((u, i) => {
        const cat = UNITS[u.type].category;
        if (cat === 'ranged' || cat === 'siege' || u.type === 'monk' || u.type === 'trade_cart') {
          rangedIdx.push({ i, shieldWall: false });
        } else {
          meleeIdx.push({ i, shieldWall: Boolean(u.shieldWall) });
        }
      });
      const placeRow = (idxs: { i: number; shieldWall: boolean }[], fwdOffset: number) => {
        const cols = Math.max(1, idxs.length);
        idxs.forEach((item, k) => {
          const spacing = item.shieldWall ? 0.68 : 0.85;
          const right = (k - (cols - 1) / 2) * spacing;
          const shieldPush = item.shieldWall ? 0.35 : 0;
          out[item.i] = toWorld(fwdOffset + shieldPush, right);
        });
      };
      placeRow(meleeIdx, 0.45);
      placeRow(rangedIdx, -0.65);
      return out;
    }

    if (form === 'staggered') {
      const cols = Math.max(2, Math.ceil(Math.sqrt(n * 1.6)));
      units.forEach((_, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        const stagger = (row % 2) * 0.6;
        const right = (col - (cols - 1) / 2) * 1.35 + stagger - 0.3;
        const fwd = ((Math.ceil(n / cols) - 1) / 2 - row) * 1.25;
        out[i] = toWorld(fwd, right);
      });
      return out;
    }

    if (form === 'wedge') {
      const ordered = units
        .map((u, i) => ({
          i,
          rank:
            UNITS[u.type].category === 'cavalry'
              ? 0
              : UNITS[u.type].category === 'infantry'
              ? 1
              : 2,
        }))
        .sort((a, b) => a.rank - b.rank);
      let row = 0;
      let used = 0;
      while (used < ordered.length) {
        const rowCap = row * 2 + 1;
        const slice = ordered.slice(used, used + rowCap);
        slice.forEach((item, k) => {
          const right = (k - (slice.length - 1) / 2) * 0.85;
          const fwd = 0.8 - row * 0.85;
          out[item.i] = toWorld(fwd, right);
        });
        used += slice.length;
        row++;
      }
      return out;
    }

    // Box formation: soft/ranged inside, sturdy melee on perimeter
    const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
    const rows = Math.ceil(n / cols);
    const ordered = units
      .map((u, i) => ({
        i,
        isSoft:
          UNITS[u.type].category === 'ranged' ||
          UNITS[u.type].category === 'siege' ||
          u.type === 'monk' ||
          u.type === 'trade_cart',
      }))
      .sort((a, b) => Number(a.isSoft) - Number(b.isSoft));
    const slots: { x: number; y: number; dist: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const right = (c - (cols - 1) / 2) * 0.85;
        const fwd = ((rows - 1) / 2 - r) * 0.85;
        slots.push({ ...toWorld(fwd, right), dist: Math.hypot(fwd, right) });
      }
    }
    slots.sort((a, b) => b.dist - a.dist); // outer perimeter first
    ordered.forEach((item, idx) => {
      out[item.i] = { x: slots[idx].x, y: slots[idx].y };
    });
    return out;
  }

  public organizeArmy(
    unitIds?: number[],
    actorFaction: FactionId = this.localFaction
  ): void {
    const targetIds = unitIds ?? Array.from(this.selectedUnitIds);
    const combatUnits = targetIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && this.getEntityFaction(u) === actorFaction && !u.garrisonedInId && u.type !== 'worker'));
    if (combatUnits.length === 0) return;

    if (actorFaction === this.localFaction) {
      this.currentFormation = 'layered';
    }

    const cx = combatUnits.reduce((s, u) => s + u.x, 0) / combatUnits.length;
    const cy = combatUnits.reduce((s, u) => s + u.y, 0) / combatUnits.length;
    const angle = this.computeOptimalFacing(cx, cy, this.getFactionTeam(actorFaction));
    const offsets = this.getFormationOffsets(combatUnits, 'layered', angle);

    combatUnits.forEach((u, i) => {
      const rawX = clamp(cx + offsets[i].x, 1.2, this.mapSize - 1.2);
      const rawY = clamp(cy + offsets[i].y, 1.2, this.mapSize - 1.2);
      const safe = this.canUnitStand(u, rawX, rawY)
        ? { x: rawX, y: rawY }
        : this.findSafeSpawnTile(rawX, rawY, u.team);
      this.clearDragShapeMemory(u);
      u.formation = 'layered';
      u.formDx = offsets[i].x;
      u.formDy = offsets[i].y;
      u.formHomeX = safe.x;
      u.formHomeY = safe.y;
      u.formFacing = angle;
      u.autoScout = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.retreating = false;
      u.waypoints = [];
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.moveCommandActive = true;
      u.targetX = safe.x;
      u.targetY = safe.y;
      u.anchorX = safe.x;
      u.anchorY = safe.y;
      if (u.stance === 'hold') u.stance = 'aggressive';
    });

    this.spawnRing(cx, cy, '#38bdf8', 1.3);
    if (!this.pvpMode && actorFaction === this.localFaction) sfx.command();
  }

  public toggleUnitTactic(
    unitIds: number[],
    tactic: 'counterTargeting' | 'syncMarch' | 'autoKite' | 'autoRetreat' | 'shieldWall' | 'holdFire',
    actorFaction: FactionId = this.localFaction
  ): void {
    const units = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && this.getEntityFaction(u) === actorFaction && !u.garrisonedInId && u.type !== 'worker'));
    if (units.length === 0) return;

    const nextVal = !units.every((u) => Boolean(u[tactic]));
    const cx = units.reduce((s, u) => s + (u.targetX ?? u.x), 0) / units.length;
    const cy = units.reduce((s, u) => s + (u.targetY ?? u.y), 0) / units.length;

    for (const u of units) {
      u[tactic] = nextVal;
      if (tactic === 'holdFire' && nextVal) {
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
      }
      if (tactic === 'autoRetreat' && !nextVal) {
        u.retreating = false;
      }
      if (!nextVal && !this.hasActiveTactic(u)) {
        this.clearFormMemory(u);
      }
    }

    if (nextVal) {
      if (tactic === 'shieldWall') {
        const unformed = units.filter((u) => !u.dragShapeType && (!u.formation || u.formation === 'none'));
        if (unformed.length > 0) {
          const ucx = unformed.reduce((s, u) => s + u.x, 0) / unformed.length;
          const ucy = unformed.reduce((s, u) => s + u.y, 0) / unformed.length;
          const angle = this.computeOptimalFacing(ucx, ucy, this.getFactionTeam(actorFaction));
          const offsets = this.getFormationOffsets(unformed, 'layered', angle);
          unformed.forEach((u, i) => {
            const rawX = clamp(ucx + offsets[i].x, 1.2, this.mapSize - 1.2);
            const rawY = clamp(ucy + offsets[i].y, 1.2, this.mapSize - 1.2);
            const safe = this.canUnitStand(u, rawX, rawY)
              ? { x: rawX, y: rawY }
              : this.findSafeSpawnTile(rawX, rawY, u.team);
            u.formation = 'layered';
            u.formDx = offsets[i].x;
            u.formDy = offsets[i].y;
            u.formHomeX = safe.x;
            u.formHomeY = safe.y;
            u.formFacing = angle;
            u.autoScout = false;
            u.retreating = false;
            u.escortUnitId = undefined;
            u.protectBuildingId = undefined;
            u.attackGroundX = undefined;
            u.attackGroundY = undefined;
            u.patrolA = undefined;
            u.patrolB = undefined;
            u.patrolToB = undefined;
            u.moveCommandActive = true;
            u.targetX = safe.x;
            u.targetY = safe.y;
            u.anchorX = safe.x;
            u.anchorY = safe.y;
            u.targetEntityId = undefined;
            u.targetEntityKind = undefined;
            u.attackMoveX = undefined;
            u.attackMoveY = undefined;
            u.waypoints = [];
            if (u.stance === 'hold') u.stance = 'aggressive';
          });
        }
      }
      for (const u of units) {
        if (!u.dragShapeType && (u.formHomeX === undefined || u.formHomeY === undefined)) {
          const hx = u.targetX ?? u.x;
          const hy = u.targetY ?? u.y;
          u.formDx = hx - cx;
          u.formDy = hy - cy;
          u.formHomeX = hx;
          u.formHomeY = hy;
          u.formFacing = u.facing;
        }
      }
    }

    const color =
      tactic === 'shieldWall'
        ? '#f59e0b'
        : tactic === 'holdFire'
        ? '#94a3b8'
        : tactic === 'autoRetreat'
        ? '#34d399'
        : '#38bdf8';
    this.spawnRing(cx, cy, color, 0.9);
    if (!this.pvpMode && actorFaction === this.localFaction) sfx.click();
  }

  public issuePincerAttack(
    unitIds: number[],
    tx: number,
    ty: number,
    actorFaction?: FactionId
  ): void {
    const cx = clamp(tx, 1.5, this.mapSize - 1.5);
    const cy = clamp(ty, 1.5, this.mapSize - 1.5);
    const combatUnits = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit =>
        Boolean(u && !u.garrisonedInId && u.type !== 'worker' && (!actorFaction || this.getEntityFaction(u) === actorFaction))
      );
    if (combatUnits.length === 0) return;

    const avgX = combatUnits.reduce((s, u) => s + u.x, 0) / combatUnits.length;
    const avgY = combatUnits.reduce((s, u) => s + u.y, 0) / combatUnits.length;
    const theta = Math.atan2(cy - avgY, cx - avgX);
    const dist = Math.max(3.0, Math.hypot(cx - avgX, cy - avgY));
    const fwdX = Math.cos(theta);
    const fwdY = Math.sin(theta);
    const perpX = -Math.sin(theta);
    const perpY = Math.cos(theta);
    const wingSpread = clamp(dist * 0.45, 4.2, 8.5);
    const midX = avgX + fwdX * dist * 0.55;
    const midY = avgY + fwdY * dist * 0.55;

    const leftWing: Unit[] = [];
    const rightWing: Unit[] = [];
    const centerForce: Unit[] = [];

    for (const u of combatUnits) {
      const cat = UNITS[u.type].category;
      const isFlanker =
        cat === 'cavalry' || u.type === 'scout' || u.type === 'almogavar' || u.type === 'berserker';
      if (isFlanker) {
        if (leftWing.length <= rightWing.length) leftWing.push(u);
        else rightWing.push(u);
      } else {
        centerForce.push(u);
      }
    }

    // If uniform army (all foot or all cavalry), split into 25% Left / 50% Center / 25% Right
    if ((leftWing.length === 0 && rightWing.length === 0) || centerForce.length === 0) {
      leftWing.length = 0;
      rightWing.length = 0;
      centerForce.length = 0;
      if (combatUnits.length < 3) {
        centerForce.push(...combatUnits);
      } else {
        const wingEach = Math.max(1, Math.floor(combatUnits.length * 0.25));
        combatUnits.forEach((u, idx) => {
          if (idx < wingEach) leftWing.push(u);
          else if (idx >= combatUnits.length - wingEach) rightWing.push(u);
          else centerForce.push(u);
        });
      }
    }

    const prepUnit = (u: Unit) => {
      u.autoScout = false;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.buildTargetId = undefined;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.protectBuildingId = undefined;
      u.escortUnitId = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.retreating = false;
      this.clearDragShapeMemory(u);
      this.clearFormMemory(u);
      u.stance = 'aggressive';
    };

    const convergenceOffsets = this.getFormationOffsets(combatUnits, 'layered', theta);
    const convergenceMap = new Map<number, { dx: number; dy: number; x: number; y: number }>();
    combatUnits.forEach((u, i) => {
      const rx = clamp(cx + convergenceOffsets[i].x, 1.2, this.mapSize - 1.2);
      const ry = clamp(cy + convergenceOffsets[i].y, 1.2, this.mapSize - 1.2);
      const safe = this.canUnitStand(u, rx, ry) ? { x: rx, y: ry } : this.findSafeSpawnTile(rx, ry, u.team);
      convergenceMap.set(u.id, { dx: convergenceOffsets[i].x, dy: convergenceOffsets[i].y, x: safe.x, y: safe.y });
    });

    // Center pushes direct in layered ranks
    if (centerForce.length > 0) {
      centerForce.forEach((u) => {
        prepUnit(u);
        const slot = convergenceMap.get(u.id)!;
        u.waypoints = [];
        u.formation = 'layered';
        u.formDx = slot.dx;
        u.formDy = slot.dy;
        u.formHomeX = slot.x;
        u.formHomeY = slot.y;
        u.formFacing = theta;
        u.targetX = slot.x;
        u.targetY = slot.y;
        u.attackMoveX = slot.x;
        u.attackMoveY = slot.y;
        u.anchorX = slot.x;
        u.anchorY = slot.y;
      });
    }

    const assignFlankWing = (wing: Unit[], sideSign: 1 | -1) => {
      if (wing.length === 0) return;
      const wx = clamp(midX + perpX * wingSpread * sideSign, 1.5, this.mapSize - 1.5);
      const wy = clamp(midY + perpY * wingSpread * sideSign, 1.5, this.mapSize - 1.5);
      const fx = clamp(cx + perpX * 2.2 * sideSign - fwdX * 1.1, 1.4, this.mapSize - 1.4);
      const fy = clamp(cy + perpY * 2.2 * sideSign - fwdY * 1.1, 1.4, this.mapSize - 1.4);
      wing.forEach((u, idx) => {
        prepUnit(u);
        const spreadA = idx * 1.9;
        const jitter = wing.length > 1 ? Math.min(1.2, 0.35 * Math.sqrt(idx)) : 0;
        const wpRawX = clamp(wx + Math.cos(spreadA) * jitter, 1.4, this.mapSize - 1.4);
        const wpRawY = clamp(wy + Math.sin(spreadA) * jitter, 1.4, this.mapSize - 1.4);
        const wp = this.canUnitStand(u, wpRawX, wpRawY)
          ? { x: wpRawX, y: wpRawY }
          : this.findSafeSpawnTile(wpRawX, wpRawY, u.team);
        const endRawX = clamp(fx + Math.cos(spreadA) * jitter, 1.4, this.mapSize - 1.4);
        const endRawY = clamp(fy + Math.sin(spreadA) * jitter, 1.4, this.mapSize - 1.4);
        const endPt = this.canUnitStand(u, endRawX, endRawY)
          ? { x: endRawX, y: endRawY }
          : this.findSafeSpawnTile(endRawX, endRawY, u.team);
        const slot = convergenceMap.get(u.id)!;
        u.formation = 'layered';
        u.formDx = slot.dx;
        u.formDy = slot.dy;
        u.formHomeX = slot.x;
        u.formHomeY = slot.y;
        u.formFacing = theta;
        u.targetX = wp.x;
        u.targetY = wp.y;
        u.waypoints = [{ x: endPt.x, y: endPt.y, kind: 'attack' }];
        u.attackMoveX = endPt.x;
        u.attackMoveY = endPt.y;
        u.anchorX = slot.x;
        u.anchorY = slot.y;
      });
      this.spawnRing(wx, wy, '#38bdf8', 0.95);
    };

    assignFlankWing(leftWing, 1);
    assignFlankWing(rightWing, -1);
    this.spawnRing(cx, cy, '#ef4444', 1.25);
    sfx.horn();
  }

  public issueEscortUnit(
    unitIds: number[],
    targetUnitId: number,
    actorFaction?: FactionId
  ): void {
    const esc = this.getUnit(targetUnitId);
    if (!esc || esc.hp <= 0 || esc.garrisonedInId) return;
    if (actorFaction && esc.team !== this.getFactionTeam(actorFaction)) return;

    let count = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.id === esc.id || u.garrisonedInId || u.type === 'worker' || u.team !== esc.team) continue;
      if (actorFaction && this.getEntityFaction(u) !== actorFaction) continue;
      u.escortUnitId = esc.id;
      u.stance = 'aggressive';
      u.autoScout = false;
      u.retreating = false;
      u.protectBuildingId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      this.clearDragShapeMemory(u);
      this.clearFormMemory(u);
      u.waypoints = [];
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.targetX = undefined;
      u.targetY = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.anchorX = esc.x;
      u.anchorY = esc.y;
      count++;
    }
    if (count > 0) {
      this.spawnRing(esc.x, esc.y, '#38bdf8', 1.1);
      sfx.command();
    }
  }

  public triggerVolleyFire(
    unitIds?: number[],
    actorFaction: FactionId = this.localFaction
  ): void {
    const targetIds = unitIds ?? Array.from(this.selectedUnitIds);
    const units = targetIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && this.getEntityFaction(u) === actorFaction && !u.garrisonedInId && u.type !== 'worker'));
    if (units.length === 0) return;

    let firedRanged = 0;
    for (const u of units) {
      u.holdFire = false;
      u.volleyBoostTimer = 3.2;
      const cat = UNITS[u.type].category;
      if (cat === 'ranged' || cat === 'siege' || u.type === 'mangudai') {
        u.attackCooldown = 0;
        firedRanged++;
      }
    }
    const cx = units.reduce((s, u) => s + u.x, 0) / units.length;
    const cy = units.reduce((s, u) => s + u.y, 0) / units.length;
    this.spawnRing(cx, cy, '#f97316', 1.35);
    if (firedRanged > 0) sfx.arrow();
    sfx.horn();
  }

  public issueAttackMove(
    unitIds: number[],
    tx: number,
    ty: number,
    formationOverride?: FormationType
  ): void {
    const cx = clamp(tx, 1.2, this.mapSize - 1.2);
    const cy = clamp(ty, 1.2, this.mapSize - 1.2);
    const combatUnits = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && !u.garrisonedInId && u.type !== 'worker'));
    if (combatUnits.length === 0) return;

    const firstUnitForm = combatUnits.find((cu) => cu.formation && cu.formation !== 'none')?.formation;
    const form =
      formationOverride ?? (this.currentFormation !== 'none' ? this.currentFormation : firstUnitForm ?? 'none');
    const avgX = combatUnits.reduce((s, u) => s + u.x, 0) / combatUnits.length;
    const avgY = combatUnits.reduce((s, u) => s + u.y, 0) / combatUnits.length;
    const angle = Math.atan2(cy - avgY, cx - avgX);
    const offsets = this.getFormationOffsets(combatUnits, form, angle);

    combatUnits.forEach((u, i) => {
      const hasSavedShape =
        !formationOverride &&
        Boolean(u.dragShapeType && u.shapeDx !== undefined && u.shapeDy !== undefined);
      const hasSavedTacticForm =
        !hasSavedShape &&
        !formationOverride &&
        Boolean(this.hasActiveTactic(u) && (!u.formation || u.formation === 'none') && u.formDx !== undefined && u.formDy !== undefined);
      const rawOx = hasSavedShape
        ? clamp(cx + u.shapeDx!, 1.2, this.mapSize - 1.2)
        : hasSavedTacticForm
        ? clamp(cx + u.formDx!, 1.2, this.mapSize - 1.2)
        : clamp(cx + offsets[i].x, 1.2, this.mapSize - 1.2);
      const rawOy = hasSavedShape
        ? clamp(cy + u.shapeDy!, 1.2, this.mapSize - 1.2)
        : hasSavedTacticForm
        ? clamp(cy + u.formDy!, 1.2, this.mapSize - 1.2)
        : clamp(cy + offsets[i].y, 1.2, this.mapSize - 1.2);
      const safe = this.canUnitStand(u, rawOx, rawOy)
        ? { x: rawOx, y: rawOy }
        : this.findSafeSpawnTile(rawOx, rawOy, u.team);
      const ox = safe.x;
      const oy = safe.y;

      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.buildTargetId = undefined;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.protectBuildingId = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.stance = 'aggressive';
      if (!hasSavedShape && !hasSavedTacticForm) {
        u.formation = form;
      }
      u.attackMoveX = ox;
      u.attackMoveY = oy;
      u.targetX = ox;
      u.targetY = oy;
      u.anchorX = ox;
      u.anchorY = oy;
      if (hasSavedShape) {
        u.shapeHomeX = ox;
        u.shapeHomeY = oy;
      } else if (this.hasActiveTactic(u)) {
        u.formHomeX = ox;
        u.formHomeY = oy;
        u.formFacing = angle;
        if (!hasSavedTacticForm) {
          u.formDx = offsets[i].x;
          u.formDy = offsets[i].y;
        }
      }
    });

    this.spawnRing(cx, cy, '#ef4444', 1.05);
    sfx.command();
  }

  public issueDragShapeMove(
    unitIds: number[],
    shape: DragShape,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): void {
    const allUnits = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && !u.garrisonedInId));
    const combat = allUnits.filter((u) => u.type !== 'worker');
    const workers = allUnits.filter((u) => u.type === 'worker');

    if (combat.length > 0) {
      const res = computeShapeFormationSlots(shape, x0, y0, x1, y1, combat.length, this.mapSize);
      const mappedFormation: FormationType =
        shape === 'line'
          ? 'line'
          : shape === 'square' || shape === 'rectangle'
          ? 'box'
          : shape === 'triangle'
          ? 'wedge'
          : 'staggered';

      combat.forEach((u, i) => {
        const pt = res.slots[i] || res.center;
        const safe = this.canUnitStand(u, pt.x, pt.y)
          ? pt
          : this.findSafeSpawnTile(pt.x, pt.y, u.team);
        this.clearFormMemory(u);
        u.waypoints = [];
        u.autoScout = false;
        u.retreating = false;
        u.escortUnitId = undefined;
        u.attackGroundX = undefined;
        u.attackGroundY = undefined;
        u.buildTargetId = undefined;
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
        u.protectBuildingId = undefined;
        u.attackMoveX = undefined;
        u.attackMoveY = undefined;
        u.patrolA = undefined;
        u.patrolB = undefined;
        u.patrolToB = undefined;
        u.moveCommandActive = true;
        u.stance = 'aggressive';
        u.formation = mappedFormation;
        u.dragShapeType = shape;
        u.shapeDx = pt.x - res.center.x;
        u.shapeDy = pt.y - res.center.y;
        u.shapeHomeX = safe.x;
        u.shapeHomeY = safe.y;
        u.shapeFacing = res.faceAng;
        u.targetX = safe.x;
        u.targetY = safe.y;
        u.anchorX = safe.x;
        u.anchorY = safe.y;
        u.facing = res.faceAng;
      });
      this.spawnRing(res.center.x, res.center.y, '#38bdf8', 1.15);
      sfx.command();
    }
    if (workers.length > 0) {
      this.issueMoveCommand(
        workers.map((w) => w.id),
        x1,
        y1,
        'move',
        false
      );
    }
  }

  public issueDragLineMove(
    unitIds: number[],
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    shape: DragShape = this.dragShape
  ): void {
    this.issueDragShapeMove(unitIds, shape, x0, y0, x1, y1);
  }

  public pingAlly(tx: number, ty: number): boolean {
    if (!this.subTeams.ally) return false;
    const cx = clamp(tx, 1.5, this.mapSize - 1.5);
    const cy = clamp(ty, 1.5, this.mapSize - 1.5);
    this.spawnRing(cx, cy, '#06b6d4', 1.4);
    this.pushAttackPing(cx, cy, 'rally', false);
    if (this.pvpMode || this.isMultiplayer) {
      // Human teammate Co-op: alert & ping map without overriding teammate unit commands
      sfx.horn();
      this.alert('إشارة تكتيكية للحليف على الخريطة!', 'Tactical ping sent to ally!');
      return true;
    }
    this.subTeams.ally.targetX = cx;
    this.subTeams.ally.targetY = cy;
    const allyArmy = this.units.filter(
      (u) => this.getEntityFaction(u) === 'ally' && u.type !== 'worker' && u.type !== 'medic' && !u.garrisonedInId
    );
    allyArmy.slice(0, 12).forEach((u, idx) => {
      u.stance = 'aggressive';
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.targetX = clamp(cx + ((idx % 4) - 1.5) * 0.9, 1.2, this.mapSize - 1.2);
      u.targetY = clamp(cy + (Math.floor(idx / 4) - 1) * 0.9, 1.2, this.mapSize - 1.2);
      u.attackMoveX = u.targetX;
      u.attackMoveY = u.targetY;
    });
    sfx.horn();
    this.alert('إشارة للحليف: تتجه قواته نحو الهدف!', 'Ally Ping sent: allied forces marching!');
    return true;
  }

  public issueMoveCommand(
    unitIds: number[],
    tx: number,
    ty: number,
    mode: 'move' | 'attack' | 'patrol' | 'defend' = 'move',
    queue = false,
    formationOverride?: FormationType
  ): void {
    const cx = clamp(tx, 1.2, this.mapSize - 1.2);
    const cy = clamp(ty, 1.2, this.mapSize - 1.2);
    const units = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && !u.garrisonedInId));
    const combatUnits = units.filter((u) => u.type !== 'worker');
    const avgX = combatUnits.length ? combatUnits.reduce((s, u) => s + u.x, 0) / combatUnits.length : cx;
    const avgY = combatUnits.length ? combatUnits.reduce((s, u) => s + u.y, 0) / combatUnits.length : cy;
    const angle = Math.atan2(cy - avgY, cx - avgX);
    const firstUnitForm = combatUnits.find((cu) => cu.formation && cu.formation !== 'none')?.formation;
    const activeForm =
      formationOverride ?? (this.currentFormation !== 'none' ? this.currentFormation : firstUnitForm ?? 'none');
    const formOffsets =
      combatUnits.length > 0 ? this.getFormationOffsets(combatUnits, activeForm, angle) : [];
    let combatIdx = 0;

    const count = unitIds.length;
    let movedCombat = 0;
    let movedWorkers = 0;
    unitIds.forEach((id, i) => {
      const u = this.getUnit(id);
      if (!u || u.garrisonedInId) return;

      // Workers are strictly economic: ignore non-move combat commands without clearing their task
      if (u.type === 'worker' && mode !== 'move') return;

      let ox = cx;
      let oy = cy;
      const hasSavedShape =
        u.type !== 'worker' &&
        !formationOverride &&
        Boolean(u.dragShapeType && u.shapeDx !== undefined && u.shapeDy !== undefined);
      const hasSavedTacticForm =
        !hasSavedShape &&
        u.type !== 'worker' &&
        !formationOverride &&
        Boolean(this.hasActiveTactic(u) && (!u.formation || u.formation === 'none') && u.formDx !== undefined && u.formDy !== undefined);
      let slotOffset: { x: number; y: number } | undefined;

      if (hasSavedShape) {
        const rawOx = clamp(cx + u.shapeDx!, 1.2, this.mapSize - 1.2);
        const rawOy = clamp(cy + u.shapeDy!, 1.2, this.mapSize - 1.2);
        const safe = this.canUnitStand(u, rawOx, rawOy)
          ? { x: rawOx, y: rawOy }
          : this.findSafeSpawnTile(rawOx, rawOy, u.team);
        ox = safe.x;
        oy = safe.y;
      } else if (hasSavedTacticForm) {
        const rawOx = clamp(cx + u.formDx!, 1.2, this.mapSize - 1.2);
        const rawOy = clamp(cy + u.formDy!, 1.2, this.mapSize - 1.2);
        const safe = this.canUnitStand(u, rawOx, rawOy)
          ? { x: rawOx, y: rawOy }
          : this.findSafeSpawnTile(rawOx, rawOy, u.team);
        ox = safe.x;
        oy = safe.y;
      } else if (u.type !== 'worker' && formOffsets[combatIdx]) {
        slotOffset = formOffsets[combatIdx];
        const rawOx = clamp(cx + slotOffset.x, 1.2, this.mapSize - 1.2);
        const rawOy = clamp(cy + slotOffset.y, 1.2, this.mapSize - 1.2);
        const safe = this.canUnitStand(u, rawOx, rawOy)
          ? { x: rawOx, y: rawOy }
          : this.findSafeSpawnTile(rawOx, rawOy, u.team);
        ox = safe.x;
        oy = safe.y;
        combatIdx++;
      } else {
        const jitterR = count > 1 ? Math.min(1.6, 0.32 * Math.sqrt(i)) : 0;
        const jitterA = i * 2.39996;
        ox = clamp(cx + Math.cos(jitterA) * jitterR, 1.2, this.mapSize - 1.2);
        oy = clamp(cy + Math.sin(jitterA) * jitterR, 1.2, this.mapSize - 1.2);
      }

      // Classic Shift-Click Waypoint Queueing
      if (queue && (u.targetX !== undefined || u.buildTargetId || u.targetEntityId)) {
        if (!u.waypoints) u.waypoints = [];
        if (u.waypoints.length < 8) {
          u.waypoints.push({ x: ox, y: oy, kind: mode === 'attack' ? 'attack' : 'move' });
        }
        if (hasSavedShape && mode !== 'patrol') {
          u.shapeHomeX = ox;
          u.shapeHomeY = oy;
        } else if (!hasSavedShape && u.type !== 'worker' && mode !== 'patrol' && this.hasActiveTactic(u)) {
          u.formHomeX = ox;
          u.formHomeY = oy;
          u.formFacing = angle;
          if (!hasSavedTacticForm && slotOffset) {
            u.formDx = slotOffset.x;
            u.formDy = slotOffset.y;
          }
        }
        if (u.type === 'worker') movedWorkers++;
        else movedCombat++;
        return;
      }

      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.buildTargetId = undefined;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.protectBuildingId = undefined;
      u.attackMoveX = mode === 'attack' ? ox : undefined;
      u.attackMoveY = mode === 'attack' ? oy : undefined;
      if (mode !== 'patrol') {
        u.patrolA = undefined;
        u.patrolB = undefined;
        u.patrolToB = undefined;
      }

      if (u.type === 'worker') {
        u.bellTargetBuildingId = undefined;
        u.bellReturnState = undefined;
        u.moveCommandActive = true;
        u.targetX = ox;
        u.targetY = oy;
        u.patrolA = undefined;
        u.patrolB = undefined;
        u.patrolToB = undefined;
        u.anchorX = ox;
        u.anchorY = oy;
        movedWorkers++;
        return;
      }

      if (!hasSavedShape && !hasSavedTacticForm) u.formation = activeForm;
      u.moveCommandActive = mode === 'move';
      u.targetX = ox;
      u.targetY = oy;
      movedCombat++;

      if (mode === 'defend') {
        u.stance = 'defend';
        u.anchorX = hasSavedShape || hasSavedTacticForm || activeForm !== 'none' ? ox : cx;
        u.anchorY = hasSavedShape || hasSavedTacticForm || activeForm !== 'none' ? oy : cy;
        if (hasSavedShape) {
          u.shapeHomeX = ox;
          u.shapeHomeY = oy;
        } else if (this.hasActiveTactic(u)) {
          u.formHomeX = ox;
          u.formHomeY = oy;
          u.formFacing = angle;
          if (!hasSavedTacticForm && slotOffset) {
            u.formDx = slotOffset.x;
            u.formDy = slotOffset.y;
          }
        }
      } else if (mode === 'patrol') {
        u.stance = 'patrol';
        u.patrolA = {
          x:
            hasSavedShape && u.shapeHomeX !== undefined
              ? u.shapeHomeX
              : this.hasActiveTactic(u) && u.formHomeX !== undefined
              ? u.formHomeX
              : u.x,
          y:
            hasSavedShape && u.shapeHomeY !== undefined
              ? u.shapeHomeY
              : this.hasActiveTactic(u) && u.formHomeY !== undefined
              ? u.formHomeY
              : u.y,
        };
        u.patrolB = { x: ox, y: oy };
        u.patrolToB = true;
      } else {
        u.stance = 'aggressive';
        u.anchorX = ox;
        u.anchorY = oy;
        if (hasSavedShape) {
          u.shapeHomeX = ox;
          u.shapeHomeY = oy;
        } else if (this.hasActiveTactic(u)) {
          u.formHomeX = ox;
          u.formHomeY = oy;
          u.formFacing = angle;
          if (!hasSavedTacticForm && slotOffset) {
            u.formDx = slotOffset.x;
            u.formDy = slotOffset.y;
          }
        }
      }
    });
    if (movedCombat > 0 || movedWorkers > 0) {
      const ringColor =
        movedCombat === 0
          ? '#86efac'
          : mode === 'patrol'
          ? '#38bdf8'
          : mode === 'defend'
          ? '#f59e0b'
          : mode === 'attack'
          ? '#ef4444'
          : '#86efac';
      this.spawnRing(cx, cy, ringColor, 0.9);
      sfx.command();
    }
  }

  public issueHoldCommand(unitIds: number[]): void {
    let issued = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.type === 'worker') continue;
      u.stance = 'hold';
      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.anchorX = u.x;
      u.anchorY = u.y;
      u.targetX = undefined;
      u.targetY = undefined;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.protectBuildingId = undefined;
      u.buildTargetId = undefined;
      this.spawnRing(u.x, u.y, '#fbbf24', 0.7);
      issued++;
    }
    if (issued > 0) sfx.command();
  }

  public issueProtectBuilding(unitIds: number[], buildingId: number): void {
    const b = this.buildings.find((x) => x.id === buildingId);
    if (!b) return;
    const bx = b.tileX + b.size * 0.5;
    const by = b.tileY + b.size * 0.5;
    let issued = 0;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.team !== b.team || u.type === 'worker') continue;
      u.stance = 'protect';
      u.waypoints = [];
      u.autoScout = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.protectBuildingId = b.id;
      u.anchorX = bx;
      u.anchorY = by;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.targetX = bx + (Math.random() - 0.5) * (b.size + 1.4);
      u.targetY = by + (Math.random() - 0.5) * (b.size + 1.4);
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.buildTargetId = undefined;
      issued++;
    }
    if (issued > 0) {
      this.spawnRing(bx, by, '#60a5fa', b.size + 0.6);
      sfx.command();
    }
  }

  public issueAttackTarget(unitIds: number[], kind: 'unit' | 'building', targetId: number, queue = false): void {
    const attackers = unitIds
      .map((id) => this.getUnit(id))
      .filter((u): u is Unit => Boolean(u && !u.garrisonedInId && (!UNITS[u.type].isNonCombat || u.isGeneral)));
    if (attackers.length === 0) return;

    const pos = kind === 'unit' ? this.getUnit(targetId) : this.buildings.find((b) => b.id === targetId);
    const px = pos ? ('x' in pos ? pos.x : pos.tileX + pos.size * 0.5) : 0;
    const py = pos ? ('y' in pos ? pos.y : pos.tileY + pos.size * 0.5) : 0;

    const cx = attackers.reduce((s, u) => s + (u.targetX ?? u.x), 0) / attackers.length;
    const cy = attackers.reduce((s, u) => s + (u.targetY ?? u.y), 0) / attackers.length;
    let issued = 0;
    for (const u of attackers) {
      if (queue && (u.targetX !== undefined || u.targetEntityId)) {
        if (!u.waypoints) u.waypoints = [];
        if (u.waypoints.length < 10) {
          u.waypoints.push({ x: px, y: py, kind: 'attack', targetId, attackKind: kind });
        }
        issued++;
        continue;
      }
      if (!u.dragShapeType && this.hasActiveTactic(u) && (u.formHomeX === undefined || u.formHomeY === undefined)) {
        const hx = u.targetX ?? u.x;
        const hy = u.targetY ?? u.y;
        u.formDx = hx - cx;
        u.formDy = hy - cy;
        u.formHomeX = hx;
        u.formHomeY = hy;
        u.formFacing = u.facing;
      }
      u.waypoints = [];
      u.stance = 'aggressive';
      u.autoScout = false;
      u.holdFire = false;
      u.retreating = false;
      u.escortUnitId = undefined;
      u.protectBuildingId = undefined;
      u.attackGroundX = undefined;
      u.attackGroundY = undefined;
      u.patrolA = undefined;
      u.patrolB = undefined;
      u.patrolToB = undefined;
      u.moveCommandActive = false;
      u.attackMoveX = undefined;
      u.attackMoveY = undefined;
      u.targetEntityId = targetId;
      u.targetEntityKind = kind;
      u.targetX = undefined;
      u.targetY = undefined;
      u.buildTargetId = undefined;
      if (!this.hasActiveTactic(u)) {
        this.clearFormMemory(u);
      }
      issued++;
    }
    if (issued === 0) return;
    if (pos) this.spawnRing(px, py, '#ef4444', 0.95);
    sfx.command();
  }

  public issueGatherResource(unitIds: number[], nodeId: number, queue = false): void {
    const node = this.resources.find((r) => r.id === nodeId);
    if (!node) return;
    const nx = node.tileX + 0.5;
    const ny = node.tileY + 0.5;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.type !== 'worker') continue;
      if (queue && (u.buildTargetId || u.targetEntityId || u.targetX !== undefined)) {
        if (!u.waypoints) u.waypoints = [];
        if (u.waypoints.length < 10) {
          u.waypoints.push({ x: nx, y: ny, kind: 'resource', targetId: nodeId });
        }
        continue;
      }
      u.waypoints = [];
      u.bellTargetBuildingId = undefined;
      u.bellReturnState = undefined;
      u.buildTargetId = undefined;
      u.targetEntityId = nodeId;
      u.targetEntityKind = 'resource';
      u.targetX = nx;
      u.targetY = ny;
    }
    this.spawnRing(nx, ny, '#fcd34d', 0.8);
    sfx.command();
  }

  public issueBuildRepair(unitIds: number[], buildingId: number, queue = false): void {
    const b = this.buildings.find((x) => x.id === buildingId);
    if (!b) return;
    const bx = b.tileX + b.size * 0.5;
    const by = b.tileY + b.size * 0.5;
    for (const id of unitIds) {
      const u = this.getUnit(id);
      if (!u || u.type !== 'worker' || u.team !== b.team) continue;
      if (queue && (u.buildTargetId || u.targetEntityId || u.targetX !== undefined)) {
        if (!u.waypoints) u.waypoints = [];
        if (u.waypoints.length < 10) {
          u.waypoints.push({ x: bx, y: by, kind: 'build', targetId: b.id });
        }
        continue;
      }
      u.waypoints = [];
      u.bellTargetBuildingId = undefined;
      u.bellReturnState = undefined;
      u.buildTargetId = b.id;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
    }
    this.spawnRing(bx, by, '#86efac', 1.0);
    sfx.command();
  }

  private consumeNextWaypoint(u: Unit): boolean {
    while (u.waypoints && u.waypoints.length > 0) {
      const next = u.waypoints.shift()!;
      if (next.kind === 'build' && next.targetId && u.type === 'worker') {
        const b = this.buildings.find((x) => x.id === next.targetId && x.team === u.team && (!x.built || x.hp < x.maxHp));
        if (!b) continue;
        u.buildTargetId = b.id;
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
        u.targetX = b.tileX + b.size * 0.5;
        u.targetY = b.tileY + b.size * 0.5;
        return true;
      }
      if (next.kind === 'resource' && next.targetId && u.type === 'worker') {
        const node = this.resources.find((r) => r.id === next.targetId && r.amount > 0);
        if (!node) continue;
        u.buildTargetId = undefined;
        u.targetEntityId = node.id;
        u.targetEntityKind = 'resource';
        u.targetX = node.tileX + 0.5;
        u.targetY = node.tileY + 0.5;
        return true;
      }
      if (next.kind === 'attack' && next.targetId && u.type !== 'worker') {
        const ak = next.attackKind || 'unit';
        const aliveTarget =
          ak === 'unit'
            ? this.units.some((t) => t.id === next.targetId && t.team !== u.team && t.hp > 0 && !t.garrisonedInId)
            : this.buildings.some((t) => t.id === next.targetId && t.team !== u.team && t.hp > 0);
        if (!aliveTarget) continue;
        u.moveCommandActive = false;
        u.targetEntityId = next.targetId;
        u.targetEntityKind = ak;
        u.targetX = undefined;
        u.targetY = undefined;
        return true;
      }
      u.targetX = next.x;
      u.targetY = next.y;
      u.anchorX = next.x;
      u.anchorY = next.y;
      if (next.kind === 'attack' && u.type !== 'worker') {
        u.moveCommandActive = false;
        u.attackMoveX = next.x;
        u.attackMoveY = next.y;
        u.stance = 'aggressive';
      } else {
        u.moveCommandActive = true;
        u.attackMoveX = undefined;
        u.attackMoveY = undefined;
      }
      return true;
    }
    return false;
  }

  public getUnit(id: number): Unit | undefined {
    return this.units.find((u) => u.id === id);
  }

  public getBuildingAtTile(tx: number, ty: number): Building | undefined {
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    return this.buildings.find(
      (b) => ix >= b.tileX && ix < b.tileX + b.size && iy >= b.tileY && iy < b.tileY + b.size
    );
  }

  public getWallConnections(wall: Building): { n: boolean; e: boolean; s: boolean; w: boolean } {
    const has = (x: number, y: number) =>
      this.buildings.some((b) => b.type === 'wall' && b.team === wall.team && b.tileX === x && b.tileY === y);
    return {
      n: has(wall.tileX, wall.tileY - 1),
      e: has(wall.tileX + 1, wall.tileY),
      s: has(wall.tileX, wall.tileY + 1),
      w: has(wall.tileX - 1, wall.tileY),
    };
  }

  /** Compute effective unit stats including tech + nearby general aura + shield aura + beacon/motivation buffs.
   *  Note: General bonuses ONLY apply to compatible units, NEVER to buildings! */
  public getUnitEffectiveStats(u: Unit) {
    const uDef = UNITS[u.type];
    const gDef = u.generalId ? GENERALS[u.generalId] : null;
    const ts = this.getFactionState(this.getEntityFaction(u));

    let attack = gDef ? gDef.attack : uDef.attack;
    let armor = gDef ? gDef.armor : uDef.armor;
    let pierceArmor = gDef ? Math.max(2, gDef.armor - 1) : uDef.pierceArmor;
    let speed = gDef ? gDef.speed : uDef.speed;
    let range = gDef ? gDef.range : uDef.range;
    let cooldown = gDef ? gDef.cooldown : uDef.cooldown;
    let damageReduction = 0;
    let bonusVsCavalry = uDef.bonusVsCavalry || 1;
    let bonusVsWalls = uDef.bonusVsWalls || 1;
    let auraActive = false;

    // High Ground Sight/Range Advantage (+0.8 range from ridge/plateau elevation >= 2)
    if (!uDef.isNonCombat && this.getElevationAt(u.x, u.y) >= 2) {
      range += 0.8;
    }

    // Tech upgrades
    if (ts.techs.includes('forging') && !uDef.isNonCombat && range < 2) attack += 3;
    if (ts.techs.includes('scale_armor') && (uDef.category === 'infantry' || uDef.category === 'cavalry')) {
      armor += 2;
      pierceArmor += 1;
    }
    if (ts.techs.includes('fletching') && (u.type === 'archer' || u.type === 'crossbowman')) attack += 2;
    if (ts.techs.includes('bodkin_bolts') && (u.type === 'archer' || u.type === 'crossbowman')) {
      attack += 3;
      range += 0.6;
    }
    if (ts.techs.includes('bloodlines') && (uDef.category === 'cavalry' || u.type === 'scout')) speed *= 1.1;
    if (ts.techs.includes('siege_engineers') && uDef.category === 'siege') {
      attack = Math.round(attack * 1.25);
      if (u.type === 'catapult') range += 1;
    }
    // Classic AoE2 Unit Line Upgrades
    if (ts.techs.includes('elite_infantry') && uDef.category === 'infantry') {
      attack += 4;
      armor += 1;
    }
    if (ts.techs.includes('elite_archers') && (u.type === 'archer' || u.type === 'crossbowman')) {
      attack += 3;
      range += 1.0;
    }
    if (ts.techs.includes('elite_cavalry') && uDef.category === 'cavalry') {
      attack += 4;
      armor += 1;
    }

    // Imperial Crown Techs (Civilization-unique!)
    if (ts.techs.includes('desert_stirrups') && (uDef.category === 'cavalry' || u.type === 'scout')) {
      speed *= 1.2;
      attack += 4;
    }
    if (ts.techs.includes('imperial_bombard') && uDef.category === 'siege') {
      attack = Math.round(attack * 1.2);
      range += 1.0;
    }
    if (ts.techs.includes('cordoba_guilds') && uDef.category === 'ranged') {
      speed *= 1.18;
    }
    if (ts.techs.includes('immortal_mahouts') && uDef.category === 'cavalry') {
      speed *= 1.2;
    }
    if (ts.techs.includes('tumens_wrath') && (uDef.category === 'cavalry' || u.type === 'scout')) {
      attack = Math.round(attack * 1.25);
      speed *= 1.15;
    }
    if (ts.techs.includes('holy_zeal') && (uDef.category === 'infantry' || uDef.category === 'cavalry') && !uDef.isNonCombat) {
      attack += 4;
      cooldown = Math.max(0.55, cooldown - 0.15);
    }
    if (ts.techs.includes('chivalry_code') && uDef.category === 'cavalry') {
      armor += 3;
      pierceArmor += 2;
    }
    if (ts.techs.includes('crenellations') && (uDef.category === 'infantry' || uDef.category === 'ranged')) {
      armor += 2;
      pierceArmor += 2;
    }
    if (ts.techs.includes('viking_plunder') && uDef.category === 'infantry' && !uDef.isNonCombat) {
      attack += u.type === 'berserker' ? 7 : 4;
    }
    if (ts.techs.includes('rocketry') && uDef.category === 'siege') {
      attack = Math.round(attack * 1.35);
      cooldown *= 0.8;
    }

    // Unit Veterancy rank bonuses (stars earned from kills)
    if (u.vetRank && u.vetRank > 0) {
      attack = Math.round(attack * (1 + u.vetRank * 0.1));
    }

    // Nearby compatible General aura (strictly unit-to-unit!)
    let bestAtkMult = 0;
    let bestSpdMult = 0;
    for (const ally of this.units) {
      if (ally.team !== u.team || !ally.generalId || ally.garrisonedInId) continue;
      const ag = GENERALS[ally.generalId];
      if (!ag.compatibleUnits.includes(u.type) && ally.id !== u.id) continue;
      if (ally.id === u.id) continue; // general self aura not stacked onto self
      const dist = Math.hypot(ally.x - u.x, ally.y - u.y);
      if (dist <= ag.auraRadius) {
        auraActive = true;
        bestAtkMult = Math.max(bestAtkMult, ag.auraAttackBonus);
        armor += ag.auraArmorBonus;
        pierceArmor += Math.ceil(ag.auraArmorBonus * 0.6);
        bestSpdMult = Math.max(bestSpdMult, ag.auraSpeedBonus);
        range += ag.auraRangeBonus;
        damageReduction = Math.max(damageReduction, ag.auraDamageReduction);
        if (ag.auraBonusVsCavalry) bonusVsCavalry += ag.auraBonusVsCavalry;
        if (ag.auraBonusVsWalls) bonusVsWalls += ag.auraBonusVsWalls;
      }
    }
    attack = Math.round(attack * (1 + bestAtkMult));
    speed *= 1 + bestSpdMult;

    // Large Shield Bearer nearby protection aura
    for (const ally of this.units) {
      if (ally.team !== u.team || ally.type !== 'large_shield_bearer' || ally.id === u.id || ally.garrisonedInId) continue;
      if (Math.hypot(ally.x - u.x, ally.y - u.y) <= (UNITS.large_shield_bearer.shieldAuraRadius || 3.2)) {
        damageReduction = Math.max(damageReduction, UNITS.large_shield_bearer.shieldAuraReduction || 0.25);
        auraActive = true;
        break;
      }
    }

    // Motivation Center morale & Beacon Tower range buff
    for (const b of this.buildings) {
      if (b.team !== u.team || !b.built) continue;
      const dist = Math.hypot(b.tileX + b.size * 0.5 - u.x, b.tileY + b.size * 0.5 - u.y);
      if (b.type === 'motivation_center' && dist <= (BUILDINGS.motivation_center.auraRadius || 6)) {
        speed *= 1.15;
        cooldown *= 0.88;
        auraActive = true;
      } else if (b.type === 'beacon_tower' && dist <= (BUILDINGS.beacon_tower.auraRadius || 7.5)) {
        if (uDef.category === 'ranged') range += 0.8;
      }
    }

    // Civilization combat bonuses
    if (ts.civId === 'umayyad' && uDef.category === 'cavalry') {
      speed *= 1.12;
    } else if (
      ts.civId === 'crusader' &&
      (uDef.category === 'infantry' || uDef.category === 'cavalry') &&
      !uDef.isNonCombat
    ) {
      attack = Math.round(attack * 1.1);
    } else if (ts.civId === 'ottoman' && uDef.category === 'siege') {
      attack = Math.round(attack * 1.2);
    } else if (ts.civId === 'andalusian' && (u.type === 'archer' || u.type === 'crossbowman' || u.type === 'almogavar')) {
      range += 1.0;
    } else if (ts.civId === 'english' && (u.type === 'archer' || u.type === 'longbowman')) {
      range += 1.2;
    } else if (ts.civId === 'teutonic' && uDef.trainedAt === 'barracks') {
      armor += 2;
      pierceArmor += 2;
    } else if (ts.civId === 'viking' && uDef.category === 'infantry' && !uDef.isNonCombat) {
      cooldown /= 1.12;
    }

    // Active General Combat Ability Buffs
    if ((u.buffTimer || 0) > 0) {
      if (u.buffedAtkMult) attack = Math.round(attack * (1 + u.buffedAtkMult));
      if (u.buffedSpdMult) speed *= 1 + u.buffedSpdMult;
      if (u.buffedDmgRed) damageReduction = Math.max(damageReduction, u.buffedDmgRed);
      auraActive = true;
    }

    // Shield Wall tactical formation buff (infantry & shield units lock shields)
    if (
      u.shieldWall &&
      (uDef.category === 'infantry' ||
        u.type === 'large_shield_bearer' ||
        u.type === 'spearman' ||
        u.type === 'teutonic_knight' ||
        u.type === 'templar')
    ) {
      armor += 2;
      pierceArmor += 3;
      damageReduction = Math.min(0.55, Math.max(damageReduction, 0.22) + 0.1);
      speed *= 0.74;
      auraActive = true;
    }

    // Synchronized Volley Fire brief salvo boost
    if ((u.volleyBoostTimer || 0) > 0) {
      attack = Math.round(attack * 1.15);
      cooldown *= 0.85;
    }

    return {
      attack,
      armor,
      pierceArmor,
      speed,
      range,
      cooldown,
      damageReduction: Math.min(0.55, damageReduction),
      bonusVsCavalry,
      bonusVsWalls,
      auraActive,
    };
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    if (this.phase !== 'playing') {
      // Gently animate water/particles on title screen
      this.time += clampedDt;
      this.updateParticles(clampedDt);
      return;
    }

    // Multiplayer client runs smooth 60fps visual interpolation only; server owns simulation
    if (this.isMultiplayer && !this.pvpMode) {
      this.time += clampedDt;
      if (this.alertTimer > 0) {
        this.alertTimer -= clampedDt;
        if (this.alertTimer <= 0) this.alertText = null;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - clampedDt * 2.8);
      }
      for (const u of this.units) {
        if (u.garrisonedInId) continue;
        if (Math.hypot(u.vx, u.vy) > 0.04) {
          u.x = clamp(u.x + u.vx * clampedDt, 0.6, this.mapSize - 0.6);
          u.y = clamp(u.y + u.vy * clampedDt, 0.6, this.mapSize - 0.6);
          u.animTime += clampedDt;
        }
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - clampedDt * 4);
      }
      for (const b of this.buildings) {
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - clampedDt * 4);
      }
      for (const pr of this.projectiles) {
        pr.progress = Math.min(1, pr.progress + pr.speed * clampedDt);
      }
      this.updateParticles(clampedDt);
      this.fogTimer += clampedDt;
      if (this.fogTimer >= 0.16) {
        this.fogTimer = 0;
        this.updateFogOfWar();
      }
      return;
    }

    this.time += clampedDt;
    if (this.alertTimer > 0) {
      this.alertTimer -= clampedDt;
      if (this.alertTimer <= 0) this.alertText = null;
    }
    if (this.campaignDialogue.length > 0) {
      this.campaignDialogueTimer -= clampedDt;
      if (this.campaignDialogueTimer <= 0) {
        this.advanceCampaignDialogue(false);
      }
    }

    this.updateEnvironment(clampedDt);
    this.updateAges(clampedDt);
    this.updateBuildings(clampedDt);
    this.updatePassiveIncome(clampedDt);
    this.updateGates();
    this.rebuildBlockedGrid();
    this.updateSheep(clampedDt);
    this.updateNeutralSites(clampedDt);
    this.updateUnits(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updateTraps();
    this.updateParticles(clampedDt);

    // Update active radar pings
    for (const pg of this.attackPings) pg.life -= clampedDt;
    this.attackPings = this.attackPings.filter((pg) => pg.life > 0);

    // Periodic history snapshot every 15s for end-game graph
    this.historyTimer += clampedDt;
    if (this.historyTimer >= 15) {
      this.historyTimer = 0;
      this.recordHistoryPoint();
    }

    // Fog of war update (~6 Hz for silky 60fps performance)
    this.fogTimer += clampedDt;
    if (this.fogTimer >= 0.16) {
      this.fogTimer = 0;
      this.updateFogOfWar();
    }

    // Conquest mode landmark capture logic
    if (this.gameMode === 'conquest') {
      this.updateControlPoints(clampedDt);
    }

    // Smart Auto-Economy continuous worker distribution for human-controlled factions
    this.autoEcoTimer += clampedDt;
    if (this.autoEcoTimer >= 1.5) {
      this.autoEcoTimer = 0;
      if (this.teams.player.autoEconomy) this.applyAutoEconomy('player', false);
      if (this.pvpMode && this.teams.enemy.autoEconomy) this.applyAutoEconomy('enemy', false);
      if (this.pvpMode && this.subTeams.ally?.autoEconomy) this.applyAutoEconomy('ally', false);
    }

    // Multi-Faction AI tick (skipped in 1v1 PvP server matches; in Co-op runs ONLY for AI opponents)
    if (!this.pvpMode) {
      this.aiTimer += clampedDt;
      const aiInterval = this.difficulty === 'easy' ? 2.2 : this.difficulty === 'hard' ? 1.0 : 1.5;
      if (this.aiTimer >= aiInterval) {
        this.aiTimer = 0;
        this.runFactionAI('enemy');
        if (this.subTeams.ally) this.runFactionAI('ally');
        if (this.subTeams.enemy2) this.runFactionAI('enemy2');
      }

      if (this.gameMode === 'survival') {
        this.aiWaveTimer -= clampedDt;
        if (this.aiWaveTimer <= 0) {
          this.spawnSurvivalWave();
          this.aiWaveTimer = Math.max(24, 42 - this.waveNumber * 2);
        }
      } else {
        const eb = this.aiBrains.get('enemy');
        this.aiWaveTimer = eb ? Math.max(0, eb.nextAssaultAt - this.time) : Math.max(0, this.aiWaveTimer - clampedDt);
      }
    } else if (this.coopAiCount > 0) {
      this.aiTimer += clampedDt;
      const aiInterval = this.difficulty === 'easy' ? 2.2 : this.difficulty === 'hard' ? 1.0 : 1.5;
      if (this.aiTimer >= aiInterval) {
        this.aiTimer = 0;
        this.runFactionAI('enemy');
        if (this.coopAiCount >= 2 && this.subTeams.enemy2) {
          this.runFactionAI('enemy2');
        }
      }
      const eb = this.aiBrains.get('enemy');
      this.aiWaveTimer = eb ? Math.max(0, eb.nextAssaultAt - this.time) : 0;
    }

    // Check victory / defeat conditions
    const playerMain = this.buildings.some(
      (b) => b.team === 'player' && (b.type === 'town_center' || b.type === 'keep')
    );
    const enemyMain = this.buildings.some(
      (b) => b.team === 'enemy' && (b.type === 'town_center' || b.type === 'keep')
    );
    if (!playerMain && this.time > 3) {
      this.recordHistoryPoint();
      this.phase = 'defeat';
      sfx.defeat();
    } else if (this.gameMode === 'campaign' && this.campaignId) {
      this.updateCampaignObjectives();
      if (this.campaignObjectives.length > 0 && this.campaignObjectives.every((o) => o.done)) {
        this.recordHistoryPoint();
        this.phase = 'victory';
        sfx.missionComplete();
      }
    } else if (this.gameMode === 'conquest') {
      if (this.playerControlScore >= 100 || (!enemyMain && this.time > 3)) {
        this.recordHistoryPoint();
        this.phase = 'victory';
        sfx.victory();
      } else if (this.enemyControlScore >= 100) {
        this.recordHistoryPoint();
        this.phase = 'defeat';
        sfx.defeat();
      }
    } else if (this.gameMode === 'survival') {
      if (this.waveNumber >= this.maxWaves && this.units.filter((u) => u.team === 'enemy' && u.type !== 'worker').length <= 1) {
        this.recordHistoryPoint();
        this.phase = 'victory';
        sfx.victory();
      }
    } else if (!enemyMain && this.time > 3) {
      this.recordHistoryPoint();
      this.phase = 'victory';
      sfx.victory();
    }
  }

  public advanceCampaignDialogue(skipAll = false): void {
    if (skipAll || this.campaignDialogue.length <= 1) {
      this.campaignDialogue = [];
      this.campaignDialogueTimer = 0;
    } else {
      this.campaignDialogue.shift();
      this.campaignDialogueTimer = 18;
    }
  }

  private setupCampaignChapter(id: CampaignId): void {
    const ch = getCampaignChapter(id);
    if (ch) {
      this.alert(ch.title.ar, ch.title.en);
      if (ch.openingDialogue && ch.openingDialogue.length > 0) {
        this.campaignDialogue = ch.openingDialogue.map((d) => ({ ...d }));
        this.campaignDialogueTimer = 22;
      }
    }
    const ottSetup = OTTOMAN_MISSION_SETUPS[id];
    if (ottSetup) {
      if (ottSetup.bonusRes) {
        this.teams.player.resources.food += ottSetup.bonusRes.food || 0;
        this.teams.player.resources.wood += ottSetup.bonusRes.wood || 0;
        this.teams.player.resources.stone += ottSetup.bonusRes.stone || 0;
        this.teams.player.resources.gold += ottSetup.bonusRes.gold || 0;
      }
      if (ottSetup.startAge && ottSetup.startAge > this.teams.player.age) {
        this.teams.player.age = ottSetup.startAge;
      }
      if (ottSetup.enemyStartAge && ottSetup.enemyStartAge > this.teams.enemy.age) {
        this.teams.enemy.age = ottSetup.enemyStartAge;
      }
      if (ottSetup.extraSheep) {
        for (let i = 0; i < ottSetup.extraSheep; i++) {
          const safe = this.findSafeSpawnTile(this.playerStart.x + 5 + i, this.playerStart.y - 6, 'player');
          this.sheep.push({
            id: this.nextId++,
            x: safe.x,
            y: safe.y,
            owner: 'neutral',
            food: 100,
            maxFood: 100,
            animTime: i * 1.4,
          });
        }
      }
      if (ottSetup.extraPlayerUnits) {
        ottSetup.extraPlayerUnits.forEach((ut, idx) => {
          const safe = this.findSafeSpawnTile(
            this.playerStart.x + 2 + (idx % 3) * 1.4,
            this.playerStart.y - 3 - Math.floor(idx / 3) * 1.4,
            'player'
          );
          this.spawnUnit('player', ut, safe.x, safe.y);
        });
      }
      if (ottSetup.enemyForwardBuildings) {
        const offsets = [
          { dx: -5, dy: 5 },
          { dx: -3, dy: 7 },
          { dx: -7, dy: 3 },
          { dx: -6, dy: 6 },
        ];
        ottSetup.enemyForwardBuildings.forEach((bt, idx) => {
          const off = offsets[idx % offsets.length];
          this.placeSpacedBuildingImmediate('enemy', bt, this.enemyStart.x + off.dx, this.enemyStart.y + off.dy, 1);
        });
      }
      if (ottSetup.enemyExtraUnits) {
        ottSetup.enemyExtraUnits.forEach((ut, idx) => {
          const safe = this.findSafeSpawnTile(
            this.enemyStart.x - 3 - (idx % 3) * 1.3,
            this.enemyStart.y + 3 + Math.floor(idx / 3) * 1.3,
            'enemy'
          );
          this.spawnUnit('enemy', ut, safe.x, safe.y);
        });
      }
      this.campaignObjectives = createInitialOttomanObjectives(id);
      return;
    }
    const islSetup = ISLAMIC_MISSION_SETUPS[id];
    if (islSetup) {
      if (islSetup.bonusRes) {
        this.teams.player.resources.food += islSetup.bonusRes.food || 0;
        this.teams.player.resources.wood += islSetup.bonusRes.wood || 0;
        this.teams.player.resources.stone += islSetup.bonusRes.stone || 0;
        this.teams.player.resources.gold += islSetup.bonusRes.gold || 0;
      }
      if (islSetup.startAge && islSetup.startAge > this.teams.player.age) {
        this.teams.player.age = islSetup.startAge;
      }
      if (islSetup.enemyStartAge && islSetup.enemyStartAge > this.teams.enemy.age) {
        this.teams.enemy.age = islSetup.enemyStartAge;
      }
      if (islSetup.extraPlayerUnits) {
        islSetup.extraPlayerUnits.forEach((ut, idx) => {
          const safe = this.findSafeSpawnTile(
            this.playerStart.x + 2 + (idx % 3) * 1.4,
            this.playerStart.y - 3 - Math.floor(idx / 3) * 1.4,
            'player'
          );
          this.spawnUnit('player', ut, safe.x, safe.y);
        });
      }
      if (islSetup.enemyForwardBuildings) {
        const offsets = [
          { dx: -5, dy: 5 },
          { dx: -3, dy: 7 },
          { dx: -7, dy: 3 },
          { dx: -6, dy: 6 },
        ];
        islSetup.enemyForwardBuildings.forEach((bt, idx) => {
          const off = offsets[idx % offsets.length];
          this.placeSpacedBuildingImmediate('enemy', bt, this.enemyStart.x + off.dx, this.enemyStart.y + off.dy, 1);
        });
      }
      if (islSetup.enemyExtraUnits) {
        islSetup.enemyExtraUnits.forEach((ut, idx) => {
          const safe = this.findSafeSpawnTile(
            this.enemyStart.x - 3 - (idx % 3) * 1.3,
            this.enemyStart.y + 3 + Math.floor(idx / 3) * 1.3,
            'enemy'
          );
          this.spawnUnit('enemy', ut, safe.x, safe.y);
        });
      }
      this.campaignObjectives = createInitialIslamicObjectives(id);
      return;
    }
    if (id === 1) {
      // Extra neutral sheep near player & small border raid setup
      for (let i = 0; i < 2; i++) {
        const safe = this.findSafeSpawnTile(this.playerStart.x + 5 + i, this.playerStart.y - 6, 'player');
        this.sheep.push({
          id: this.nextId++,
          x: safe.x,
          y: safe.y,
          owner: 'neutral',
          food: 100,
          maxFood: 100,
          animTime: i * 1.4,
        });
      }
      this.campaignObjectives = [
        { id: 'c1_sheep', label: { ar: 'امتلك 4 أغنام', en: 'Herd 4 Sheep' }, progress: 0, target: 4, done: false },
        { id: 'c1_age2', label: { ar: 'تقدّم للعصر الإقطاعي', en: 'Reach Feudal Age' }, progress: 1, target: 2, done: false },
        { id: 'c1_army', label: { ar: 'درّب 5 مقاتلين أو اهزم 6 غزاة', en: 'Have 5 Soldiers or 6 Kills' }, progress: 3, target: 5, done: false },
      ];
    } else if (id === 2) {
      // Give Byzantine player an early Monk to hunt a relic
      const sp = this.findSafeSpawnTile(this.playerStart.x + 2, this.playerStart.y - 4, 'player');
      this.spawnUnit('player', 'monk', sp.x, sp.y);
      this.campaignObjectives = [
        { id: 'c2_def', label: { ar: 'ابنِ 6 أسوار أو أبراج', en: 'Own 6 Walls or Towers' }, progress: 4, target: 6, done: false },
        { id: 'c2_relic', label: { ar: 'أودع أثراً مقدساً بمركز العلاج', en: 'House 1 Relic in Healing Center' }, progress: 0, target: 1, done: false },
        { id: 'c2_kills', label: { ar: 'اهزم 12 عدواً', en: 'Defeat 12 Enemies' }, progress: 0, target: 12, done: false },
      ];
    } else if (id === 3) {
      this.teams.player.resources.gold += 80;
      this.campaignObjectives = [
        { id: 'c3_market', label: { ar: 'ابنِ السوق (Market)', en: 'Build a Market' }, progress: 0, target: 1, done: false },
        { id: 'c3_gold', label: { ar: 'اجمع 700 ذهب بالخزينة', en: 'Hold 700 Gold' }, progress: 0, target: 700, done: false },
        { id: 'c3_tc', label: { ar: 'دمّر مركز مدينة العدو', en: 'Destroy Enemy Town Center' }, progress: 0, target: 1, done: false },
      ];
    } else if (id === 4) {
      // Enemy starts with a forward Watchtower in highlands
      this.placeSpacedBuildingImmediate('enemy', 'watchtower', this.enemyStart.x - 6, this.enemyStart.y + 6, 1);
      this.campaignObjectives = [
        { id: 'c4_age3', label: { ar: 'تقدّم لعصر القلاع', en: 'Reach Castle Age' }, progress: 1, target: 3, done: false },
        { id: 'c4_gen', label: { ar: 'جنّد قائداً عسكرياً', en: 'Recruit a General' }, progress: 0, target: 1, done: false },
        { id: 'c4_cat', label: { ar: 'درّب منجنيقاً (Catapult)', en: 'Train a Catapult' }, progress: 0, target: 1, done: false },
        { id: 'c4_destroy', label: { ar: 'دمّر 4 مبانٍ معادية', en: 'Destroy 4 Enemy Buildings' }, progress: 0, target: 4, done: false },
      ];
    } else if (id === 5) {
      this.teams.player.resources.stone += 160;
      this.teams.player.resources.gold += 160;
      this.placeSpacedBuildingImmediate('enemy', 'guard_tower', this.enemyStart.x - 5, this.enemyStart.y + 5, 1);
      this.campaignObjectives = [
        { id: 'c5_age4', label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' }, progress: 1, target: 4, done: false },
        { id: 'c5_win', label: { ar: 'ابنِ العجيبة أو أسقط مركز العدو', en: 'Build Wonder or Raze Enemy TC' }, progress: 0, target: 1, done: false },
      ];
    } else if (id === 6) {
      this.teams.player.resources.wood += 120;
      this.teams.player.resources.gold += 120;
      this.placeSpacedBuildingImmediate('enemy', 'watchtower', this.enemyStart.x - 5, this.enemyStart.y + 5, 1);
      this.campaignObjectives = [
        { id: 'c6_tech', label: { ar: 'أتمّ 3 أبحاث علمية', en: 'Research 3 Technologies' }, progress: 0, target: 3, done: false },
        { id: 'c6_age3', label: { ar: 'تقدّم لعصر القلاع', en: 'Reach Castle Age' }, progress: 1, target: 3, done: false },
        { id: 'c6_ghazi', label: { ar: 'درّب 4 من فرسان الفتح', en: 'Train 4 Ghazi Champions' }, progress: 0, target: 4, done: false },
        { id: 'c6_kills', label: { ar: 'اهزم 15 مقاتلاً معادياً', en: 'Defeat 15 Enemies' }, progress: 0, target: 15, done: false },
      ];
    } else if (id === 7) {
      this.teams.player.resources.food += 100;
      this.teams.player.resources.wood += 140;
      this.placeSpacedBuildingImmediate('enemy', 'stable', this.enemyStart.x - 5, this.enemyStart.y + 3, 1);
      this.placeSpacedBuildingImmediate('enemy', 'barracks', this.enemyStart.x - 3, this.enemyStart.y + 6, 1);
      this.campaignObjectives = [
        { id: 'c7_farm', label: { ar: 'ابنِ 4 مزارع خصبة', en: 'Own 4 Built Farms' }, progress: 0, target: 4, done: false },
        { id: 'c7_camel', label: { ar: 'درّب 4 من هجانة الرماح', en: 'Train 4 Camel Lancers' }, progress: 0, target: 4, done: false },
        { id: 'c7_food', label: { ar: 'اجمع 600 طعام بالخزينة', en: 'Hold 600 Food' }, progress: 0, target: 600, done: false },
        { id: 'c7_mil', label: { ar: 'دمّر مبنيين عسكريين للعدو', en: 'Destroy 2 Enemy Military Buildings' }, progress: 0, target: 2, done: false },
      ];
    } else if (id === 8) {
      this.teams.player.resources.stone += 140;
      this.teams.player.resources.gold += 140;
      this.campaignObjectives = [
        { id: 'c8_wall', label: { ar: 'امتلك 10 قطع سور', en: 'Own 10 Wall Segments' }, progress: 4, target: 10, done: false },
        { id: 'c8_almo', label: { ar: 'درّب 5 من المغاور الأندلسي', en: 'Train 5 Andalusian Skirmishers' }, progress: 0, target: 5, done: false },
        { id: 'c8_gold', label: { ar: 'اجمع 900 ذهب بالخزينة', en: 'Hold 900 Gold' }, progress: 0, target: 900, done: false },
        { id: 'c8_kills', label: { ar: 'اهزم 18 عدواً', en: 'Defeat 18 Enemies' }, progress: 0, target: 18, done: false },
      ];
    } else if (id === 9) {
      this.teams.player.resources.wood += 180;
      this.teams.player.resources.stone += 140;
      this.teams.player.resources.gold += 180;
      this.placeSpacedBuildingImmediate('enemy', 'guard_tower', this.enemyStart.x - 5, this.enemyStart.y + 5, 1);
      this.placeSpacedBuildingImmediate('enemy', 'guard_tower', this.enemyStart.x - 3, this.enemyStart.y + 7, 1);
      this.campaignObjectives = [
        { id: 'c9_ws', label: { ar: 'ابنِ ورشة حصار وبرج مدفع', en: 'Build Siege Workshop & Cannon Tower' }, progress: 0, target: 2, done: false },
        { id: 'c9_jan', label: { ar: 'درّب 5 من الإنكشارية', en: 'Train 5 Janissaries' }, progress: 0, target: 5, done: false },
        { id: 'c9_destroy', label: { ar: 'دمّر 6 مبانٍ معادية', en: 'Destroy 6 Enemy Buildings' }, progress: 0, target: 6, done: false },
      ];
    } else if (id === 10) {
      this.teams.player.resources.food += 150;
      this.teams.player.resources.stone += 180;
      this.teams.player.resources.gold += 220;
      this.placeSpacedBuildingImmediate('enemy', 'archery_range', this.enemyStart.x - 5, this.enemyStart.y + 4, 1);
      this.campaignObjectives = [
        { id: 'c10_gen', label: { ar: 'جنّد قائداً عسكرياً', en: 'Recruit a General' }, progress: 0, target: 1, done: false },
        { id: 'c10_keep', label: { ar: 'ابنِ قلعة كبرى (Keep)', en: 'Build a Keep' }, progress: 0, target: 1, done: false },
        { id: 'c10_pal', label: { ar: 'درّب 5 من البالادين الملكي', en: 'Train 5 Royal Paladins' }, progress: 0, target: 5, done: false },
        { id: 'c10_tc', label: { ar: 'دمّر مركز مدينة العدو', en: 'Destroy Enemy Town Center' }, progress: 0, target: 1, done: false },
      ];
    } else if (id === 11) {
      this.teams.player.resources.wood += 180;
      this.teams.player.resources.stone += 120;
      this.teams.player.resources.gold += 140;
      this.campaignObjectives = [
        { id: 'c11_towers', label: { ar: 'امتلك 3 أبراج حراسة أو رماة', en: 'Own 3 Guard or Archer Towers' }, progress: 0, target: 3, done: false },
        { id: 'c11_lb', label: { ar: 'درّب 6 من رماة القوس الطويل', en: 'Train 6 Longbowmen' }, progress: 0, target: 6, done: false },
        { id: 'c11_kills', label: { ar: 'اهزم 22 محارباً شمالياً', en: 'Defeat 22 Norse Fighters' }, progress: 0, target: 22, done: false },
      ];
    } else if (id === 12) {
      this.teams.player.resources.food += 180;
      this.teams.player.resources.wood += 180;
      this.teams.player.resources.gold += 180;
      this.placeSpacedBuildingImmediate('enemy', 'guard_tower', this.enemyStart.x - 6, this.enemyStart.y + 5, 1);
      this.placeSpacedBuildingImmediate('enemy', 'barracks', this.enemyStart.x - 4, this.enemyStart.y + 6, 1);
      this.campaignObjectives = [
        { id: 'c12_age3', label: { ar: 'تقدّم لعصر القلاع', en: 'Reach Castle Age' }, progress: 1, target: 3, done: false },
        { id: 'c12_bers', label: { ar: 'درّب 8 من محاربي الهائج', en: 'Train 8 Berserkers' }, progress: 0, target: 8, done: false },
        { id: 'c12_ram', label: { ar: 'اصنع كبشي حصار (2)', en: 'Build 2 Battering Rams' }, progress: 0, target: 2, done: false },
        { id: 'c12_destroy', label: { ar: 'دمّر 6 مبانٍ جرمانية', en: 'Destroy 6 Enemy Buildings' }, progress: 0, target: 6, done: false },
      ];
    } else if (id === 13) {
      this.teams.player.resources.food += 160;
      this.teams.player.resources.stone += 180;
      this.teams.player.resources.gold += 200;
      this.campaignObjectives = [
        { id: 'c13_tech', label: { ar: 'ابحث الدروع الحرشفية أو الأسوار المحصّنة', en: 'Research Scale Armor or Fortified Walls' }, progress: 0, target: 1, done: false },
        { id: 'c13_teut', label: { ar: 'درّب 5 من فرسان التيوتون', en: 'Train 5 Teutonic Knights' }, progress: 0, target: 5, done: false },
        { id: 'c13_kills', label: { ar: 'اهزم 25 مقاتلاً معادياً', en: 'Defeat 25 Enemies' }, progress: 0, target: 25, done: false },
      ];
    } else if (id === 14) {
      this.teams.player.resources.food += 180;
      this.teams.player.resources.wood += 200;
      this.teams.player.resources.gold += 220;
      this.placeSpacedBuildingImmediate('enemy', 'keep', this.enemyStart.x - 5, this.enemyStart.y + 5, 1);
      this.campaignObjectives = [
        { id: 'c14_bld', label: { ar: 'ابنِ الجامعة وقاعة القادة', en: 'Build University & Generals Hall' }, progress: 0, target: 2, done: false },
        { id: 'c14_chu', label: { ar: 'درّب 7 من رماة التشو كو نو', en: 'Train 7 Chu Ko Nu' }, progress: 0, target: 7, done: false },
        { id: 'c14_gold', label: { ar: 'اجمع 1200 ذهب بالخزينة', en: 'Hold 1200 Gold' }, progress: 0, target: 1200, done: false },
        { id: 'c14_tc', label: { ar: 'دمّر مركز أو قلعة العدو', en: 'Destroy Enemy TC / Keep' }, progress: 0, target: 1, done: false },
      ];
    } else if (id === 15) {
      this.teams.player.resources.food += 220;
      this.teams.player.resources.wood += 220;
      this.teams.player.resources.stone += 220;
      this.teams.player.resources.gold += 260;
      this.placeSpacedBuildingImmediate('enemy', 'keep', this.enemyStart.x - 6, this.enemyStart.y + 5, 1);
      this.placeSpacedBuildingImmediate('enemy', 'guard_tower', this.enemyStart.x - 4, this.enemyStart.y + 7, 1);
      this.campaignObjectives = [
        { id: 'c15_age4', label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' }, progress: 1, target: 4, done: false },
        { id: 'c15_gen', label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' }, progress: 0, target: 2, done: false },
        { id: 'c15_kills', label: { ar: 'اهزم 30 عدواً في الميدان', en: 'Defeat 30 Enemies' }, progress: 0, target: 30, done: false },
        { id: 'c15_win', label: { ar: 'ابنِ العجيبة أو أسقط معقل العدو', en: 'Build Wonder or Raze Enemy Stronghold' }, progress: 0, target: 1, done: false },
      ];
    }
  }

  private updateCampaignObjectives(): void {
    const id = this.campaignId;
    if (!id) return;
    const ch = getCampaignChapter(id);
    if (!this.midDialogueShown && ch?.midDialogue && ch.midDialogue.length > 0 && this.campaignDialogue.length === 0) {
      const someDone = this.campaignObjectives.some((o) => o.done);
      if (someDone || this.time >= 65) {
        this.midDialogueShown = true;
        this.campaignDialogue = ch.midDialogue.map((d) => ({ ...d }));
        this.campaignDialogueTimer = 20;
      }
    }
    const pts = this.teams.player;
    const enemyMainAlive = this.buildings.some((b) => b.team === 'enemy' && (b.type === 'town_center' || b.type === 'keep'));
    if (OTTOMAN_MISSION_SETUPS[id]) {
      const relicsHousedPlayer = this.relics.filter((r) => {
        if (!r.buildingId) return false;
        const b = this.buildings.find((x) => x.id === r.buildingId);
        return b?.team === 'player';
      }).length;
      const neutralSitesPlayer = this.neutralSites.filter((s) => s.owner === 'player').length;
      const controlPointsPlayer = this.controlPoints.filter((cp) => cp.owner === 'player').length;
      const hasBuiltWonder = this.buildings.some((b) => b.team === 'player' && b.type === 'wonder' && b.built);
      updateOttomanMissionObjectives(id, this.campaignObjectives, {
        time: this.time,
        playerAge: pts.age,
        playerResources: pts.resources,
        playerTechs: pts.techs,
        playerKills: pts.kills,
        enemyBuildingsLost: this.teams.enemy.buildingsLost,
        enemyMainAlive,
        playerSheepCount: this.sheep.filter((s) => s.owner === 'player' && s.food > 0).length,
        playerArmyCount: this.units.filter((u) => u.team === 'player' && u.type !== 'worker' && u.type !== 'scout').length,
        countUnits: (types) => this.units.filter((u) => u.team === 'player' && types.includes(u.type)).length,
        countGenerals: () => this.units.filter((u) => u.team === 'player' && u.isGeneral).length,
        hasBuilding: (bt) => this.hasBuilding('player', bt),
        countBuiltBuildings: (types) =>
          this.buildings.filter((b) => b.team === 'player' && b.built && types.includes(b.type)).length,
        relicsHousedPlayer,
        neutralSitesPlayer,
        controlPointsPlayer,
        hasBuiltWonder,
      });
      return;
    }
    if (ISLAMIC_MISSION_SETUPS[id]) {
      const relicsHousedPlayer = this.relics.filter((r) => {
        if (!r.buildingId) return false;
        const b = this.buildings.find((x) => x.id === r.buildingId);
        return b?.team === 'player';
      }).length;
      const neutralSitesPlayer = this.neutralSites.filter((s) => s.owner === 'player').length;
      const controlPointsPlayer = this.controlPoints.filter((cp) => cp.owner === 'player').length;
      const hasBuiltWonder = this.buildings.some((b) => b.team === 'player' && b.type === 'wonder' && b.built);
      const playerBuiltBuildings = this.buildings.filter((b) => b.team === 'player' && b.built);
      updateIslamicMissionObjectives(id, this.campaignObjectives, {
        time: this.time,
        playerAge: pts.age,
        playerPop: pts.population,
        workerCount: this.units.filter((u) => u.team === 'player' && u.type === 'worker').length,
        resourcesGathered: pts.resourcesGathered,
        buildingsLevel2Count: playerBuiltBuildings.filter((b) => b.level >= 2).length,
        totalBuiltBuildings: playerBuiltBuildings.filter((b) => b.type !== 'wall').length,
        playerTcAlive: this.buildings.some((b) => b.team === 'player' && b.type === 'town_center'),
        enemyMilitaryDestroyed: this.enemyMilitaryDestroyed,
        playerResources: pts.resources,
        playerTechs: pts.techs,
        playerKills: pts.kills,
        enemyMainAlive,
        countUnits: (types) => this.units.filter((u) => u.team === 'player' && types.includes(u.type)).length,
        countGenerals: () => this.units.filter((u) => u.team === 'player' && u.isGeneral).length,
        hasBuilding: (bt) => this.hasBuilding('player', bt),
        countBuiltBuildings: (types) =>
          playerBuiltBuildings.filter((b) => types.includes(b.type)).length,
        relicsHousedPlayer,
        neutralSitesPlayer,
        controlPointsPlayer,
        hasBuiltWonder,
      });
      return;
    }
    const setObj = (oid: string, val: number, forceDone = false) => {
      const o = this.campaignObjectives.find((x) => x.id === oid);
      if (!o || o.done) return;
      o.progress = Math.min(o.target, Math.max(0, Math.floor(val)));
      if (forceDone || o.progress >= o.target) {
        o.progress = o.target;
        o.done = true;
      }
    };
    const countUnit = (t: UnitType) => this.units.filter((u) => u.team === 'player' && u.type === t).length;
    if (id === 1) {
      setObj('c1_sheep', this.sheep.filter((s) => s.owner === 'player' && s.food > 0).length);
      setObj('c1_age2', pts.age);
      const armyCount = this.units.filter((u) => u.team === 'player' && u.type !== 'worker' && u.type !== 'scout').length;
      setObj('c1_army', Math.max(armyCount, pts.kills >= 6 ? 5 : armyCount));
    } else if (id === 2) {
      const defs = this.buildings.filter(
        (b) =>
          b.team === 'player' &&
          b.built &&
          (b.type === 'wall' || b.type === 'watchtower' || b.type === 'guard_tower' || b.type === 'archer_tower' || b.type === 'keep')
      ).length;
      const relics = this.relics.filter((r) => {
        if (!r.buildingId) return false;
        const b = this.buildings.find((x) => x.id === r.buildingId);
        return b?.team === 'player';
      }).length;
      setObj('c2_def', defs);
      setObj('c2_relic', relics);
      setObj('c2_kills', !enemyMainAlive && this.time > 3 ? 12 : pts.kills);
    } else if (id === 3) {
      setObj('c3_market', this.hasBuilding('player', 'market') ? 1 : 0);
      setObj('c3_gold', pts.resources.gold);
      setObj('c3_tc', !enemyMainAlive && this.time > 3 ? 1 : 0);
    } else if (id === 4) {
      setObj('c4_age3', pts.age);
      setObj('c4_gen', this.units.some((u) => u.team === 'player' && u.isGeneral) ? 1 : 0);
      setObj('c4_cat', this.units.some((u) => u.team === 'player' && u.type === 'catapult') ? 1 : 0);
      setObj('c4_destroy', !enemyMainAlive && this.time > 3 ? 4 : this.teams.enemy.buildingsLost);
    } else if (id === 5) {
      setObj('c5_age4', pts.age);
      const hasBuiltWonder = this.buildings.some((b) => b.team === 'player' && b.type === 'wonder' && b.built);
      setObj('c5_win', hasBuiltWonder || (!enemyMainAlive && this.time > 3) ? 1 : 0);
    } else if (id === 6) {
      setObj('c6_tech', pts.techs.length);
      setObj('c6_age3', pts.age);
      setObj('c6_ghazi', countUnit('ghazi'));
      setObj('c6_kills', !enemyMainAlive && this.time > 3 ? 15 : pts.kills);
    } else if (id === 7) {
      setObj('c7_farm', this.buildings.filter((b) => b.team === 'player' && b.type === 'farm' && b.built).length);
      setObj('c7_camel', countUnit('camel_lancer'));
      setObj('c7_food', pts.resources.food);
      setObj('c7_mil', !enemyMainAlive && this.time > 3 ? 2 : this.teams.enemy.buildingsLost);
    } else if (id === 8) {
      setObj('c8_wall', this.buildings.filter((b) => b.team === 'player' && b.type === 'wall' && b.built).length);
      setObj('c8_almo', countUnit('almogavar'));
      setObj('c8_gold', pts.resources.gold);
      setObj('c8_kills', !enemyMainAlive && this.time > 3 ? 18 : pts.kills);
    } else if (id === 9) {
      setObj('c9_ws', (this.hasBuilding('player', 'siege_workshop') ? 1 : 0) + (this.hasBuilding('player', 'cannon_tower') ? 1 : 0));
      setObj('c9_jan', countUnit('janissary'));
      setObj('c9_destroy', !enemyMainAlive && this.time > 3 ? 6 : this.teams.enemy.buildingsLost);
    } else if (id === 10) {
      setObj('c10_gen', this.units.some((u) => u.team === 'player' && u.isGeneral) ? 1 : 0);
      setObj('c10_keep', this.hasBuilding('player', 'keep') ? 1 : 0);
      setObj('c10_pal', countUnit('paladin'));
      setObj('c10_tc', !enemyMainAlive && this.time > 3 ? 1 : 0);
    } else if (id === 11) {
      const tw = this.buildings.filter(
        (b) => b.team === 'player' && b.built && (b.type === 'guard_tower' || b.type === 'archer_tower')
      ).length;
      setObj('c11_towers', tw);
      setObj('c11_lb', countUnit('longbowman'));
      setObj('c11_kills', !enemyMainAlive && this.time > 3 ? 22 : pts.kills);
    } else if (id === 12) {
      setObj('c12_age3', pts.age);
      setObj('c12_bers', countUnit('berserker'));
      setObj('c12_ram', countUnit('battering_ram'));
      setObj('c12_destroy', !enemyMainAlive && this.time > 3 ? 6 : this.teams.enemy.buildingsLost);
    } else if (id === 13) {
      setObj('c13_tech', pts.techs.includes('scale_armor') || pts.techs.includes('fortified_walls') ? 1 : 0);
      setObj('c13_teut', countUnit('teutonic_knight'));
      setObj('c13_kills', !enemyMainAlive && this.time > 3 ? 25 : pts.kills);
    } else if (id === 14) {
      setObj('c14_bld', (this.hasBuilding('player', 'university') ? 1 : 0) + (this.hasBuilding('player', 'generals_hall') ? 1 : 0));
      setObj('c14_chu', countUnit('chukonu'));
      setObj('c14_gold', pts.resources.gold);
      setObj('c14_tc', !enemyMainAlive && this.time > 3 ? 1 : 0);
    } else if (id === 15) {
      setObj('c15_age4', pts.age);
      setObj('c15_gen', this.units.filter((u) => u.team === 'player' && u.isGeneral).length);
      setObj('c15_kills', !enemyMainAlive && this.time > 3 ? 30 : pts.kills);
      const hasBuiltWonder = this.buildings.some((b) => b.team === 'player' && b.type === 'wonder' && b.built);
      setObj('c15_win', hasBuiltWonder || (!enemyMainAlive && this.time > 3) ? 1 : 0);
    }
  }

  private updateControlPoints(dt: number): void {
    let playerHeld = 0;
    let enemyHeld = 0;
    for (const cp of this.controlPoints) {
      let pCount = 0;
      let eCount = 0;
      for (const u of this.units) {
        if (u.garrisonedInId || u.type === 'worker') continue;
        if (Math.hypot(u.x - cp.x, u.y - cp.y) <= 3.5) {
          if (u.team === 'player') pCount++;
          else eCount++;
        }
      }
      if (pCount > eCount) {
        cp.progress = Math.min(100, cp.progress + (pCount - eCount) * 9 * dt);
      } else if (eCount > pCount) {
        cp.progress = Math.max(-100, cp.progress - (eCount - pCount) * 9 * dt);
      }
      const prevOwner = cp.owner;
      if (cp.progress >= 100) cp.owner = 'player';
      else if (cp.progress <= -100) cp.owner = 'enemy';
      else if (Math.abs(cp.progress) < 20) cp.owner = 'neutral';

      if (prevOwner !== cp.owner && cp.owner !== 'neutral') {
        sfx.capture();
        this.pushAttackPing(cp.x, cp.y, 'capture', false);
        if (cp.owner === 'player') {
          this.alert(`سيطرت على ${cp.name.ar}!`, `Captured ${cp.name.en}!`);
        } else {
          this.alert(`استولى العدو على ${cp.name.ar}!`, `Enemy captured ${cp.name.en}!`);
        }
      }
      if (cp.owner === 'player') playerHeld++;
      else if (cp.owner === 'enemy') enemyHeld++;
    }
    if (playerHeld >= 2) this.playerControlScore = Math.min(100, this.playerControlScore + dt * (playerHeld === 3 ? 3.2 : 1.7));
    if (enemyHeld >= 2) this.enemyControlScore = Math.min(100, this.enemyControlScore + dt * (enemyHeld === 3 ? 2.6 : 1.3));
  }

  private spawnSurvivalWave(): void {
    this.waveNumber += 1;
    // Reward player for holding out into next wave (except wave 1)
    if (this.waveNumber > 1) {
      const reward = 90 + this.waveNumber * 25;
      this.teams.player.resources.food += reward;
      this.teams.player.resources.wood += reward;
      this.teams.player.resources.stone += Math.round(reward * 0.65);
      this.teams.player.resources.gold += Math.round(reward * 0.65);
    }

    const base = this.enemyStart;
    const playerTC = this.buildings.find((b) => b.team === 'player' && b.type === 'town_center') || this.buildings.find((b) => b.team === 'player');
    const tx = playerTC ? playerTC.tileX + playerTC.size * 0.5 : this.playerStart.x;
    const ty = playerTC ? playerTC.tileY + playerTC.size * 0.5 : this.playerStart.y;
    const countBase = (this.difficulty === 'easy' ? 3 : this.difficulty === 'hard' ? 6 : 4) + this.waveNumber * 2;
    const pool: UnitType[] =
      this.waveNumber >= 5
        ? ['heavy_infantry', 'crossbowman', 'heavy_cavalry', 'large_shield_bearer', 'spearman', 'catapult']
        : this.waveNumber >= 3
        ? ['heavy_infantry', 'archer', 'crossbowman', 'cavalry', 'spearman', 'battering_ram']
        : ['light_infantry', 'spearman', 'archer', 'light_cavalry'];

    this.rebuildBlockedGrid();
    for (let i = 0; i < countBase; i++) {
      const uType = pool[i % pool.length];
      const ang = (i / Math.max(1, countBase)) * Math.PI * 2;
      const rawX = clamp(base.x + Math.cos(ang) * 4.5, 2, this.mapSize - 2);
      const rawY = clamp(base.y + Math.sin(ang) * 4.5, 2, this.mapSize - 2);
      const safe = this.findSafeSpawnTile(rawX, rawY, 'enemy');
      const u = this.spawnUnit('enemy', uType, safe.x, safe.y);
      u.stance = 'aggressive';
      u.targetX = tx + (Math.random() - 0.5) * 2.5;
      u.targetY = ty + (Math.random() - 0.5) * 2.5;
    }
    sfx.waveHorn();
    this.pushAttackPing(base.x, base.y, 'wave', false);
    this.alert(`الموجة ${this.waveNumber}/${this.maxWaves} قادمة!`, `Wave ${this.waveNumber}/${this.maxWaves} incoming!`);
  }

  private updateAges(dt: number): void {
    const activeFactions: FactionId[] = ['player', 'enemy'];
    if (this.subTeams.ally) activeFactions.push('ally');
    if (this.subTeams.enemy2) activeFactions.push('enemy2');
    for (const faction of activeFactions) {
      const ts = this.getFactionState(faction);
      if (!ts.advancingToAge) continue;
      ts.ageProgress += dt;
      if (ts.ageProgress >= ts.ageTotalTime) {
        ts.age = ts.advancingToAge;
        ts.advancingToAge = undefined;
        ts.ageProgress = 0;
        if (faction === 'player') {
          sfx.ageUp();
          this.alert(`وصلت إلى ${AGES[ts.age].name.ar}!`, `Advanced to ${AGES[ts.age].name.en}!`);
        }
      }
    }
  }

  private updatePassiveIncome(dt: number): void {
    this.passiveTimer += dt;
    if (this.passiveTimer < 1) return;
    const step = this.passiveTimer;
    this.passiveTimer = 0;

    for (const b of this.buildings) {
      if (!b.built) continue;
      const def = BUILDINGS[b.type];
      const ts = this.getFactionState(this.getEntityFaction(b));
      const baghdadMult = ts.techs.includes('baghdad_scholars') ? 1.25 : 1;

      // Housed Relics inside Healing Center generate permanent gold!
      if (b.type === 'healing_center') {
        const housed = this.relics.filter((r) => r.buildingId === b.id).length;
        if (housed > 0) {
          const relicGold = housed * 1.8 * step * baghdadMult;
          ts.resources.gold += relicGold;
          ts.resourcesGathered += relicGold;
        }
      }
      // Umayyad Crown Tech: Observatory Science generates Gold from Universities
      if (b.type === 'university' && ts.techs.includes('observatory_science')) {
        const obsGold = 2.5 * step * baghdadMult;
        ts.resources.gold += obsGold;
        ts.resourcesGathered += obsGold;
      }
      if (!def.passiveIncome) continue;
      const lvlMult = 1 + (b.level - 1) * 0.35;
      const farmTech = b.type === 'farm' && ts.techs.includes('crop_rotation') ? 1.35 : 1;
      const reseedBonus = b.type === 'farm' && ts.autoReseedFarms ? 1.4 : 1;
      const abbasidFood =
        ts.civId === 'abbasid' && (b.type === 'farm' || b.type === 'mill') ? 1.15 : 1;
      const marketGuildMult =
        b.type === 'market' && ts.techs.includes('cordoba_guilds') ? 1.4 : 1;
      for (const k of ['food', 'wood', 'stone', 'gold'] as ResourceType[]) {
        const amt = def.passiveIncome[k];
        if (amt) {
          const gain =
            amt *
            step *
            lvlMult *
            farmTech *
            reseedBonus *
            baghdadMult *
            (k === 'food' ? abbasidFood : 1) *
            (k === 'gold' ? marketGuildMult : 1);
          ts.resources[k] += gain;
          ts.resourcesGathered += gain;
        }
      }
    }
    // Periodic auto-reseed wood upkeep (tiny fair cost for irrigated bonus)
    if (this.teams.player.autoReseedFarms) {
      this.autoReseedTimer += step;
      if (this.autoReseedTimer >= 30) {
        this.autoReseedTimer = 0;
        const farms = this.buildings.filter(
          (b) => this.getEntityFaction(b) === 'player' && b.built && b.type === 'farm'
        ).length;
        const cost = Math.min(farms * 10, this.teams.player.resources.wood);
        if (farms > 0 && cost > 0) this.teams.player.resources.wood -= cost;
      }
    }
  }

  private updateGates(): void {
    for (const wall of this.buildings) {
      if (wall.type !== 'wall' || wall.attachment !== 'gate') continue;
      if (wall.gateManual) {
        wall.gateOpen = Boolean(wall.gateManualOpen);
        continue;
      }
      const wx = wall.tileX + 0.5;
      const wy = wall.tileY + 0.5;
      const allyNear = this.units.some(
        (u) => u.team === wall.team && !u.garrisonedInId && Math.hypot(u.x - wx, u.y - wy) < 2.1
      );
      wall.gateOpen = allyNear;
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      if (!b.built) continue;

      const faction = this.getEntityFaction(b);
      const ts = this.getFactionState(faction);
      const def = BUILDINGS[b.type];

      // Auto-Recruit: silently re-queue the selected unit whenever idle and affordable
      if (b.queue.length === 0 && b.autoRecruitUnit && def.trains?.includes(b.autoRecruitUnit)) {
        this.queueUnit(faction, b.id, b.autoRecruitUnit, true);
      }

      // Process queue
      if (b.queue.length > 0) {
        const q = b.queue[0];
        const qRate =
          q.kind === 'tech' && ts.civId === 'islamic'
            ? 1.15
            : q.kind === 'unit' && ts.civId === 'chinese'
            ? 1.12
            : 1;
        q.progress += dt * qRate;
        if (q.progress >= q.totalTime) {
          b.queue.shift();
          if (q.kind === 'unit') {
            const sp = this.findSpawnPositionOutsideBuilding(b);
            const u = this.spawnUnit(faction, q.id as UnitType, sp.x, sp.y);
            if (u.type === 'worker' && b.rallyResource) {
              const rx = b.rallyX ?? sp.x;
              const ry = b.rallyY ?? sp.y;
              const node = this.findNearestResourceNode(rx, ry, b.rallyResource);
              if (node) {
                u.targetEntityId = node.id;
                u.targetEntityKind = 'resource';
                u.targetX = node.tileX + 0.5;
                u.targetY = node.tileY + 0.5;
              }
            } else if (b.rallyX !== undefined && b.rallyY !== undefined) {
              const rx = clamp(b.rallyX + (Math.random() - 0.5) * 0.8, 1.2, this.mapSize - 1.2);
              const ry = clamp(b.rallyY + (Math.random() - 0.5) * 0.8, 1.2, this.mapSize - 1.2);
              u.targetX = rx;
              u.targetY = ry;
              u.anchorX = rx;
              u.anchorY = ry;
              u.stance = 'aggressive';
            }
          } else if (q.kind === 'general') {
            const gid = q.id as GeneralId;
            const sp = this.findSpawnPositionOutsideBuilding(b);
            const gu = this.spawnUnit(faction, 'heavy_infantry', sp.x, sp.y, gid);
            if (b.rallyX !== undefined && b.rallyY !== undefined) {
              const rx = clamp(b.rallyX, 1.2, this.mapSize - 1.2);
              const ry = clamp(b.rallyY, 1.2, this.mapSize - 1.2);
              gu.targetX = rx;
              gu.targetY = ry;
              gu.anchorX = rx;
              gu.anchorY = ry;
              gu.stance = 'aggressive';
            }
            if (faction === 'player') {
              sfx.horn();
              this.alert(`انضم القائد ${GENERALS[gid].name.ar}`, `${GENERALS[gid].name.en} joined your army!`);
            }
          } else if (q.kind === 'tech') {
            const tid = q.id as TechId;
            if (!ts.techs.includes(tid)) ts.techs.push(tid);
            if (tid === 'masonry') {
              for (const ab of this.buildings) {
                if (this.getEntityFaction(ab) === faction) {
                  ab.maxHp = Math.round(ab.maxHp * 1.2);
                  ab.hp = Math.round(ab.hp * 1.2);
                }
              }
            } else if (tid === 'fortified_walls') {
              for (const ab of this.buildings) {
                if (this.getEntityFaction(ab) === faction && ab.type === 'wall') {
                  ab.maxHp = Math.round(ab.maxHp * 1.45);
                  ab.hp = Math.round(ab.hp * 1.45);
                }
              }
            } else if (tid === 'elite_infantry') {
              for (const au of this.units) {
                if (this.getEntityFaction(au) === faction && !au.isGeneral && UNITS[au.type].category === 'infantry') {
                  au.maxHp = Math.round(au.maxHp * 1.25);
                  au.hp = Math.min(au.maxHp, Math.round(au.hp * 1.25));
                }
              }
            } else if (tid === 'elite_archers') {
              for (const au of this.units) {
                if (this.getEntityFaction(au) === faction && !au.isGeneral && UNITS[au.type].category === 'ranged') {
                  au.maxHp = Math.round(au.maxHp * 1.2);
                  au.hp = Math.min(au.maxHp, Math.round(au.hp * 1.2));
                }
              }
            } else if (tid === 'elite_cavalry' || tid === 'immortal_mahouts') {
              for (const au of this.units) {
                if (this.getEntityFaction(au) === faction && !au.isGeneral && UNITS[au.type].category === 'cavalry') {
                  au.maxHp = Math.round(au.maxHp * 1.25);
                  au.hp = Math.min(au.maxHp, Math.round(au.hp * 1.25));
                }
              }
            } else if (tid === 'spies') {
              if (faction === 'player') {
                this.fog.fill(2);
                this.alert('كشف الجواسيس الخريطة بالكامل!', 'Spies revealed the entire map!');
              }
            }
            if (faction === 'player') {
              sfx.horn();
              this.alert(`اكتمل بحث ${TECHS[tid].name.ar}`, `${TECHS[tid].name.en} researched!`);
            }
          } else if (q.kind === 'upgrade') {
            const targetLevel = Math.min(
              def.maxLevel,
              Math.max(Number(q.id) || b.level + 1, this.getTeamBuildingLevel(faction, b.type) + 1)
            );
            if (!ts.buildingLevels) ts.buildingLevels = {};
            ts.buildingLevels[b.type] = targetLevel;
            for (const ab of this.buildings) {
              if (this.getEntityFaction(ab) === faction && ab.type === b.type) {
                while (ab.level < targetLevel) {
                  ab.level += 1;
                  const hpGain = Math.round(ab.maxHp * 0.35);
                  ab.maxHp += hpGain;
                  ab.hp = ab.built
                    ? Math.min(ab.maxHp, ab.hp + hpGain)
                    : Math.min(ab.maxHp, Math.max(25, Math.round(ab.hp * 1.35)));
                }
                if (ab.built) {
                  this.spawnRing(ab.tileX + ab.size * 0.5, ab.tileY + ab.size * 0.5, '#d4a94d', ab.size + 0.5);
                }
              }
            }
            if (faction === 'player') {
              sfx.build();
              this.alert(
                `تمت ترقية جميع ${def.name.ar} للمستوى ${targetLevel}`,
                `All ${def.name.en}s upgraded to Lv.${targetLevel}`
              );
            }
          }
          this.recalcPopulation(faction);
        }
      }

      // Healing Center passive aura (Byzantine +25% bonus)
      if (b.type === 'healing_center') {
        const radius = def.auraRadius || 5;
        const civHeal = ts.civId === 'byzantine' ? 1.25 : 1;
        const healAmt = (ts.techs.includes('field_medicine') ? 7.5 : 5) * civHeal * (1 + (b.level - 1) * 0.3) * dt;
        const bx = b.tileX + b.size * 0.5;
        const by = b.tileY + b.size * 0.5;
        for (const u of this.units) {
          if (u.team === b.team && u.hp < u.maxHp && Math.hypot(u.x - bx, u.y - by) <= radius) {
            u.hp = Math.min(u.maxHp, u.hp + healAmt);
          }
        }
      }

      // Beacon Tower reveals enemy traps
      if (b.type === 'beacon_tower') {
        const bx = b.tileX + 0.5;
        const by = b.tileY + 0.5;
        for (const tr of this.traps) {
          if (tr.triggered) continue;
          if (Math.hypot(tr.x - bx, tr.y - by) <= 12) {
            if (b.team === 'player') tr.revealedToPlayer = true;
            else tr.revealedToEnemy = true;
          }
        }
      }

      // Heal garrisoned units slowly inside building
      if (b.garrisonedUnits && b.garrisonedUnits.length > 0) {
        b.garrisonedUnits = b.garrisonedUnits.filter((id) => {
          const gu = this.getUnit(id);
          if (!gu || gu.hp <= 0) return false;
          if (gu.hp < gu.maxHp) gu.hp = Math.min(gu.maxHp, gu.hp + 3.5 * dt);
          return true;
        });
      }

      // Wonder Victory Countdown
      if (b.type === 'wonder' && b.built) {
        if (this.wonderOwner !== b.team) {
          this.wonderOwner = b.team;
          this.wonderTimeLeft = this.wonderMaxTime;
          this.wonderLastAlert = this.wonderMaxTime;
          sfx.wonder();
          this.pushAttackPing(b.tileX + 1.5, b.tileY + 1.5, 'capture', false);
          this.alert(
            b.team === 'player'
              ? 'اكتملت العجيبة! احمِها 180 ثانية للنصر!'
              : 'أقام العدو عجيبة! دمّرها قبل فوات الأوان!',
            b.team === 'player'
              ? 'Wonder completed! Defend it for 180s to win!'
              : 'Enemy built a Wonder! Destroy it!'
          );
        } else {
          this.wonderTimeLeft = Math.max(0, this.wonderTimeLeft - dt);
          const ceilT = Math.ceil(this.wonderTimeLeft);
          if ((ceilT === 60 || ceilT === 30 || ceilT === 10) && ceilT < this.wonderLastAlert) {
            this.wonderLastAlert = ceilT;
            this.alert(
              b.team === 'player' ? `متبقٍ ${ceilT}ث لنصر العجيبة!` : `${ceilT}ث حتى يفوز العدو بالعجيبة!`,
              b.team === 'player' ? `${ceilT}s left until Wonder Victory!` : `${ceilT}s until enemy Wonder Victory!`
            );
          }
          if (this.wonderTimeLeft <= 0) {
            this.recordHistoryPoint();
            this.phase = b.team === 'player' ? 'victory' : 'defeat';
            if (b.team === 'player') sfx.victory();
            else sfx.defeat();
          }
        }
      }

      // Tower / TC / Keep attack (+ bonus arrows per garrisoned unit!)
      if (def.attack && def.range && def.cooldown) {
        b.attackCooldown -= dt;
        if (b.attackCooldown <= 0) {
          const bx = b.tileX + b.size * 0.5;
          const by = b.tileY + b.size * 0.5;
          let range = def.range + (b.level - 1) * 0.45;
          if (ts.techs.includes('ballistics')) range += 1.2;
          if (ts.civId === 'andalusian' && b.type === 'archer_tower') range += 1.0;
          if (ts.civId === 'english' && (b.type === 'watchtower' || b.type === 'guard_tower')) range += 1.2;
          if (ts.techs.includes('imperial_bombard') && b.type === 'cannon_tower') range += 2.0;
          if (
            ts.techs.includes('crenellations') &&
            (b.type === 'watchtower' || b.type === 'guard_tower' || b.type === 'archer_tower' || b.type === 'keep')
          ) {
            range += 1.5;
          }
          const target = this.findNearestEnemyUnit(b.team, bx, by, range);
          if (target) {
            const garBonus = b.garrisonedUnits ? b.garrisonedUnits.length : 0;
            let dmg = def.attack + (b.level - 1) * 5 + Math.min(28, garBonus * 4);
            if (def.projectile === 'arrow' && ts.techs.includes('fletching')) dmg += 2;
            if (ts.techs.includes('murder_holes')) dmg = Math.round(dmg * 1.25);
            if (ts.civId === 'ottoman' && b.type === 'cannon_tower') dmg = Math.round(dmg * 1.2);
            if (ts.techs.includes('imperial_bombard') && b.type === 'cannon_tower') dmg += 20;
            if (
              ts.civId === 'teutonic' &&
              (b.type === 'watchtower' ||
                b.type === 'guard_tower' ||
                b.type === 'archer_tower' ||
                b.type === 'cannon_tower' ||
                b.type === 'keep')
            ) {
              dmg = Math.round(dmg * 1.2);
            }
            const hasGreekFire = ts.techs.includes('greek_fire');
            if (hasGreekFire) dmg = Math.round(dmg * 1.3);
            b.attackCooldown = def.cooldown;
            const kind = def.projectile === 'cannonball' ? 'cannonball' : def.projectile === 'bolt' ? 'bolt' : 'arrow';
            const splashR = kind === 'cannonball' ? (hasGreekFire ? 1.8 : 1.5) : hasGreekFire ? 1.2 : 0;
            const extraArrows = Math.min(3, Math.floor(garBonus / 2));
            for (let ai = 0; ai <= extraArrows; ai++) {
              this.fireProjectile(
                b.team,
                kind,
                bx + (ai - extraArrows * 0.5) * 0.25,
                by,
                target.x,
                target.y,
                ai === 0 ? dmg : Math.max(5, Math.round(dmg * 0.35)),
                ai === 0 ? splashR : 0,
                {
                  targetUnitId: target.id,
                  bonusVsArmor: kind === 'bolt' ? 1.35 : 1,
                }
              );
            }
            if (b.team === 'player' || this.isNearCamera(bx, by)) {
              if (kind === 'cannonball') sfx.cannon();
              else sfx.arrow();
            }
          }
        }
      }

      // Wall Attachment combat (Arrow Slit, Wall Ballista, Guard Walkway, Boiling Oil)
      if (b.type === 'wall' && b.attachment && b.attachment !== 'gate') {
        const aDef = WALL_ATTACHMENTS[b.attachment];
        if (aDef.attack && aDef.range && aDef.cooldown) {
          b.attachmentCooldown = (b.attachmentCooldown || 0) - dt;
          if (b.attachmentCooldown <= 0) {
            const wx = b.tileX + 0.5;
            const wy = b.tileY + 0.5;
            let range = aDef.range + (b.level - 1) * 0.35;
            if (b.attachment === 'wall_ballista' && ts.techs.includes('ballistics')) range += 1.2;
            const target = this.findNearestEnemyUnit(b.team, wx, wy, range);
            if (target) {
              let dmg = aDef.attack + (b.level - 1) * 4;
              if (b.attachment === 'boiling_oil' && ts.techs.includes('murder_holes')) dmg = Math.round(dmg * 1.25);
              if (aDef.projectile === 'arrow' && ts.techs.includes('fletching')) dmg += 2;
              b.attachmentCooldown = aDef.cooldown;
              const pKind =
                aDef.projectile === 'oil'
                  ? 'oil'
                  : aDef.projectile === 'bolt'
                  ? 'bolt'
                  : 'arrow';
              this.fireProjectile(b.team, pKind, wx, wy, target.x, target.y, dmg, aDef.splashRadius || 0, {
                targetUnitId: target.id,
                bonusVsArmor: pKind === 'bolt' ? 1.6 : 1,
              });
              if (pKind === 'oil') sfx.oil();
              else sfx.arrow();
            }
          }
        }
      }
    }
  }

  private updateUnits(dt: number): void {
    const unitsSnapshot = [...this.units];
    const syncMovers: { id: number; team: Team; x: number; y: number; speed: number }[] = [];
    for (const su of unitsSnapshot) {
      if (
        su.hp > 0 &&
        !su.garrisonedInId &&
        su.syncMarch &&
        !su.retreating &&
        (su.targetX !== undefined || (su.waypoints && su.waypoints.length > 0))
      ) {
        syncMovers.push({
          id: su.id,
          team: su.team,
          x: su.x,
          y: su.y,
          speed: this.getUnitEffectiveStats(su).speed,
        });
      }
    }
    const getMarchSpeed = (unit: Unit, baseSpeed: number): number => {
      if (!unit.syncMarch || unit.retreating || syncMovers.length <= 1) return baseSpeed;
      let minSpd = baseSpeed;
      for (const m of syncMovers) {
        if (m.team !== unit.team || m.id === unit.id) continue;
        if (Math.hypot(m.x - unit.x, m.y - unit.y) <= 14) {
          if (m.speed < minSpd) minSpd = m.speed;
        }
      }
      return minSpd;
    };

    for (const u of unitsSnapshot) {
      if (u.hp <= 0 || u.garrisonedInId) continue;
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
      u.attackCooldown = Math.max(0, u.attackCooldown - dt);
      if ((u.volleyBoostTimer || 0) > 0) u.volleyBoostTimer = Math.max(0, u.volleyBoostTimer! - dt);
      if ((u.abilityCooldown || 0) > 0) u.abilityCooldown = Math.max(0, u.abilityCooldown! - dt);
      if ((u.abilityActiveTimer || 0) > 0) u.abilityActiveTimer = Math.max(0, u.abilityActiveTimer! - dt);
      if ((u.buffTimer || 0) > 0) {
        u.buffTimer = Math.max(0, u.buffTimer! - dt);
        if (u.buffTimer === 0) {
          u.buffedAtkMult = undefined;
          u.buffedSpdMult = undefined;
          u.buffedDmgRed = undefined;
        }
      }

      const uDef = UNITS[u.type];
      const uFaction = this.getEntityFaction(u);
      const uTs = this.getFactionState(uFaction);
      const stats = this.getUnitEffectiveStats(u);

      // Viking Berserkers & French Chivalry Code Cavalry regenerate HP passively
      if ((u.type === 'berserker' || (uDef.category === 'cavalry' && uTs.techs.includes('chivalry_code'))) && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + 2.0 * dt);
      }

      // Scouts detect hidden enemy traps
      if (uDef.detectsTraps) {
        for (const tr of this.traps) {
          if (tr.triggered || tr.team === u.team) continue;
          const d = Math.hypot(tr.x - u.x, tr.y - u.y);
          if (d <= 6.5) {
            if (u.team === 'player' && !tr.revealedToPlayer) {
              tr.revealedToPlayer = true;
              this.spawnFloatingText(tr.x, tr.y, '!', '#fbbf24');
              this.alert('كشف الكشاف فخاً مخفياً!', 'Scout detected a hidden trap!');
            } else if (u.team === 'enemy') {
              tr.revealedToEnemy = true;
            }
          }
          // Disarm if Scout walks close
          if (d <= 1.25 && ((u.team === 'player' && tr.revealedToPlayer) || (u.team === 'enemy' && tr.revealedToEnemy))) {
            tr.triggered = true;
            this.spawnRing(tr.x, tr.y, '#10b981', 0.9);
          }
        }
      }

      // Worker behavior (STRICTLY NON-COMBAT!)
      if (u.type === 'worker') {
        this.updateWorker(u, dt, stats.speed);
        continue;
      }

      // Medic behavior (heals friendly injured units)
      if (u.type === 'medic') {
        this.updateMedic(u, dt, stats.speed);
        continue;
      }

      // Monk behavior (Relics, Conversion, & Healing)
      if (u.type === 'monk') {
        this.updateMonk(u, dt, stats.speed);
        continue;
      }

      // Trade Cart behavior (automatic Market <-> Trading Post gold route)
      if (u.type === 'trade_cart') {
        this.updateTradeCart(u, dt, stats.speed);
        continue;
      }

      // Scout Auto-Explore behavior
      if (u.type === 'scout' && u.autoScout && !u.targetEntityId) {
        this.updateAutoScout(u, dt, stats.speed);
        continue;
      }

      // Catapult Attack Ground (bombards target tile & cuts down trees!)
      if (u.type === 'catapult' && u.attackGroundX !== undefined && u.attackGroundY !== undefined) {
        const gx = u.attackGroundX;
        const gy = u.attackGroundY;
        const d = Math.hypot(gx - u.x, gy - u.y);
        u.facing = Math.atan2(gy - u.y, gx - u.x);
        if (d <= stats.range) {
          if (u.attackCooldown <= 0) {
            u.attackCooldown = stats.cooldown;
            this.fireProjectile(u.team, 'boulder', u.x, u.y, gx, gy, stats.attack, 1.65, { sourceId: u.id });
            if (u.team === 'player' || this.isNearCamera(u.x, u.y)) sfx.cannon();
          }
        } else {
          this.steerTowards(u, gx, gy, stats.speed, dt);
        }
        continue;
      }

      // Siege tower moving to board request
      if (u.targetEntityKind === 'unit' && u.targetEntityId) {
        const tgt = this.getUnit(u.targetEntityId);
        if (tgt && tgt.team === u.team && tgt.type === 'siege_tower' && tgt.hp > 0 && !tgt.garrisonedInId) {
          const cap = UNITS.siege_tower.transportCapacity || 5;
          if (tgt.passengers.length >= cap) {
            u.targetEntityId = undefined;
            u.targetEntityKind = undefined;
            u.targetX = undefined;
            u.targetY = undefined;
            u.vx = 0;
            u.vy = 0;
          } else {
            const dist = Math.hypot(tgt.x - u.x, tgt.y - u.y);
            if (dist <= 1.35) {
              u.garrisonedInId = tgt.id;
              u.targetEntityId = undefined;
              u.targetEntityKind = undefined;
              u.targetX = undefined;
              u.targetY = undefined;
              u.waypoints = [];
              u.vx = 0;
              u.vy = 0;
              if (!tgt.passengers.includes(u.id)) {
                tgt.passengers.push(u.id);
              }
              this.selectedUnitIds.delete(u.id);
              if (!this.pvpMode && uFaction === this.localFaction) {
                sfx.select();
              }
              continue;
            }
            this.steerTowards(u, tgt.x, tgt.y, stats.speed, dt);
            continue;
          }
        }
      }

      // Smart Triage & Auto-Retreat (< 30% HP pulls wounded troops toward Medic / Healing Center / Keep / Base)
      // Do not override an active player-ordered direct move
      if (u.autoRetreat && u.type !== 'battering_ram') {
        if (!u.retreating && !u.moveCommandActive && u.hp < u.maxHp * 0.3) {
          u.retreating = true;
          u.moveCommandActive = false;
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.attackMoveX = undefined;
          u.attackMoveY = undefined;
          u.waypoints = [];
          if (uFaction === this.localFaction) {
            this.spawnFloatingText(u.x, u.y, '↺', '#34d399');
          }
        } else if (u.retreating && u.hp >= u.maxHp * 0.72) {
          u.retreating = false;
          const homeX = u.dragShapeType ? u.shapeHomeX : this.hasActiveTactic(u) ? u.formHomeX : undefined;
          const homeY = u.dragShapeType ? u.shapeHomeY : this.hasActiveTactic(u) ? u.formHomeY : undefined;
          if (homeX !== undefined && homeY !== undefined) {
            u.anchorX = homeX;
            u.anchorY = homeY;
            u.targetX = homeX;
            u.targetY = homeY;
          } else {
            u.anchorX = u.x;
            u.anchorY = u.y;
          }
        }
      } else if (u.retreating) {
        u.retreating = false;
      }

      if (u.retreating) {
        let rx: number | undefined;
        let ry: number | undefined;
        let bestD = Infinity;
        for (const b of this.buildings) {
          if (b.team !== u.team || !b.built) continue;
          if (b.type !== 'healing_center' && b.type !== 'keep' && b.type !== 'town_center') continue;
          const bx = b.tileX + b.size * 0.5;
          const by = b.tileY + b.size * 0.5;
          const d = Math.hypot(bx - u.x, by - u.y) + (b.type === 'healing_center' ? -6 : 0);
          if (d < bestD) {
            bestD = d;
            rx = bx;
            ry = by;
          }
        }
        for (const med of this.units) {
          if (med.team !== u.team || med.id === u.id || med.garrisonedInId || (med.type !== 'medic' && med.type !== 'monk')) continue;
          const d = Math.hypot(med.x - u.x, med.y - u.y) - 4;
          if (d < bestD) {
            bestD = d;
            rx = med.x;
            ry = med.y;
          }
        }
        if (rx === undefined || ry === undefined) {
          const home = this.getFactionStart(uFaction);
          rx = home.x;
          ry = home.y;
        }
        if (Math.hypot(rx - u.x, ry - u.y) > 2.2) {
          this.steerTowards(u, rx, ry, stats.speed * 1.08, dt);
        }
        continue;
      }

      // Escort / Bodyguard target tracking
      let escortUnit: Unit | undefined;
      if (u.escortUnitId) {
        const candidateEsc = this.getUnit(u.escortUnitId);
        if (!candidateEsc || candidateEsc.hp <= 0 || candidateEsc.garrisonedInId || candidateEsc.team !== u.team) {
          u.escortUnitId = undefined;
        } else {
          escortUnit = candidateEsc;
        }
      }

      // Determine leash area for Hold / Defend / Protect / Patrol / Escort / Aggressive March
      let leashCenterX = u.anchorX;
      let leashCenterY = u.anchorY;
      let leashRadius = 9.0;
      if (escortUnit) {
        leashCenterX = escortUnit.x;
        leashCenterY = escortUnit.y;
        leashRadius = 5.4;
        u.anchorX = escortUnit.x;
        u.anchorY = escortUnit.y;
      } else if (u.stance === 'hold') {
        leashRadius = 0; // never chases
      } else if (u.stance === 'defend') {
        leashRadius = 4.6;
      } else if (u.stance === 'protect') {
        const pb = this.buildings.find((b) => b.id === u.protectBuildingId);
        if (pb) {
          leashCenterX = pb.tileX + pb.size * 0.5;
          leashCenterY = pb.tileY + pb.size * 0.5;
          leashRadius = 5.4;
        } else {
          u.stance = 'defend';
          leashRadius = 4.6;
        }
      } else if (u.stance === 'patrol') {
        leashRadius = 5.0;
      } else if (
        u.stance === 'aggressive' &&
        (u.attackMoveX !== undefined ||
          (!u.dragShapeType && !(this.hasActiveTactic(u) && u.formHomeX !== undefined)))
      ) {
        // Aggressive / Attack-Moving units always scan around their live position rather than an old spawn anchor
        leashCenterX = u.x;
        leashCenterY = u.y;
        leashRadius = Math.max(9.5, stats.range + 3.0);
      }

      // Resolve explicit target
      let targetUnit: Unit | undefined;
      let targetBuilding: Building | undefined;
      if (u.targetEntityKind === 'unit' && u.targetEntityId) {
        const tu = this.getUnit(u.targetEntityId);
        if (tu && tu.team !== u.team && tu.hp > 0 && !tu.garrisonedInId) {
          targetUnit = tu;
        } else {
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
        }
      } else if (u.targetEntityKind === 'building' && u.targetEntityId) {
        const tb = this.buildings.find((b) => b.id === u.targetEntityId);
        if (tb && tb.team !== u.team && tb.hp > 0) {
          targetBuilding = tb;
        } else {
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
        }
      }

      // Smart Auto-Targeting (skipped while executing a player-ordered direct move OR when Hold Fire is enabled)
      const isDirectMove = Boolean(u.moveCommandActive && u.targetX !== undefined && u.targetY !== undefined);
      const distFromAnchor = Math.hypot(u.x - leashCenterX, u.y - leashCenterY);
      if (!isDirectMove && !targetUnit && !u.holdFire && (!uDef.isNonCombat || u.isGeneral)) {
        const flankingMidRoute = Boolean(u.waypoints && u.waypoints.length > 0);
        const scanR =
          u.stance === 'hold'
            ? stats.range
            : flankingMidRoute
            ? Math.max(stats.range, 3.2)
            : Math.min(8.2, Math.max(stats.range + 0.8, 6.2));

        // Non-siege troops auto-attacking a building will still defend against nearby enemy soldiers first
        const explicitlyTargetingBuilding = targetBuilding && u.targetEntityKind === 'building';
        if (!explicitlyTargetingBuilding && uDef.category !== 'siege') {
          const eu = this.findBestAutoTarget(u, scanR, leashCenterX, leashCenterY, Math.max(leashRadius, stats.range + 0.6));
          if (eu) {
            targetUnit = eu;
            targetBuilding = undefined;
          }
        }

        if (!targetUnit && !targetBuilding) {
          // Battering rams & catapults prioritize structures when nearby
          if (u.type === 'battering_ram' || u.type === 'catapult') {
            const siegeScan = scanR + (u.counterTargeting ? 3.2 : 1.6);
            const eb = this.findNearestEnemyBuilding(u.team, u.x, u.y, siegeScan);
            if (eb && (u.stance !== 'hold' || Math.hypot(eb.tileX + eb.size * 0.5 - u.x, eb.tileY + eb.size * 0.5 - u.y) <= stats.range + 0.9)) {
              targetBuilding = eb;
            }
          }
          if (!targetBuilding && u.stance === 'aggressive' && !escortUnit) {
            const shouldScanBuilding =
              u.attackMoveX !== undefined ||
              (!u.targetX && ((!u.dragShapeType && !(this.hasActiveTactic(u) && u.formHomeX !== undefined)) || distFromAnchor <= 9.0));
            if (shouldScanBuilding) {
              const eb = this.findNearestEnemyBuilding(u.team, u.x, u.y, u.attackMoveX !== undefined ? Math.max(4.8, stats.range + 0.8) : 6.4);
              if (eb) targetBuilding = eb;
            }
          }
        }
      }

      // Enforce defensive / escort leash: stop chasing outside assigned area
      if (
        (escortUnit || u.stance === 'defend' || u.stance === 'protect') &&
        distFromAnchor > leashRadius + 0.8 &&
        !u.targetEntityId
      ) {
        this.steerTowards(u, leashCenterX, leashCenterY, stats.speed, dt);
        continue;
      }

      // Auto-Kite / Skirmish for ranged shooters (skipped during direct move orders)
      if (
        !isDirectMove &&
        (uDef.category === 'ranged' || u.type === 'mangudai') &&
        u.autoKite &&
        !u.holdFire &&
        u.stance !== 'hold' &&
        u.attackCooldown > 0.14
      ) {
        const threatRange = Math.max(2.1, stats.range * 0.52);
        const threat =
          targetUnit && Math.hypot(targetUnit.x - u.x, targetUnit.y - u.y) < threatRange
            ? targetUnit
            : this.findNearestEnemyUnit(u.team, u.x, u.y, threatRange);
        if (threat) {
          const dx = u.x - threat.x;
          const dy = u.y - threat.y;
          const dl = Math.hypot(dx, dy) || 1;
          const kx = clamp(u.x + (dx / dl) * 2.2, 1.2, this.mapSize - 1.2);
          const ky = clamp(u.y + (dy / dl) * 2.2, 1.2, this.mapSize - 1.2);
          this.steerTowards(u, kx, ky, stats.speed, dt);
          u.facing = Math.atan2(threat.y - u.y, threat.x - u.x);
          continue;
        }
      }

      // Attack enemy unit (holdFire blocks firing unless player manually assigned target)
      if (targetUnit) {
        const d = Math.hypot(targetUnit.x - u.x, targetUnit.y - u.y);
        u.facing = Math.atan2(targetUnit.y - u.y, targetUnit.x - u.x);
        if (d <= stats.range + 0.35) {
          if (u.attackCooldown <= 0 && !u.holdFire) {
            u.attackCooldown = stats.cooldown;
            this.performUnitAttackUnit(u, targetUnit, stats);
          }
        } else if (u.stance !== 'hold') {
          // Only chase if inside leash
          if (
            (u.stance === 'aggressive' && !escortUnit) ||
            Math.hypot(targetUnit.x - leashCenterX, targetUnit.y - leashCenterY) <= leashRadius + 0.5
          ) {
            const marchSpd = u.targetEntityId ? stats.speed : getMarchSpeed(u, stats.speed);
            this.steerTowards(u, targetUnit.x, targetUnit.y, marchSpd, dt);
          }
        }
        continue;
      }

      // Attack enemy building
      if (targetBuilding) {
        const bx = targetBuilding.tileX + targetBuilding.size * 0.5;
        const by = targetBuilding.tileY + targetBuilding.size * 0.5;
        const d = Math.hypot(bx - u.x, by - u.y) - targetBuilding.size * 0.45;
        u.facing = Math.atan2(by - u.y, bx - u.x);
        if (d <= stats.range + 0.4) {
          if (u.attackCooldown <= 0 && !u.holdFire) {
            u.attackCooldown = stats.cooldown;
            this.performUnitAttackBuilding(u, targetBuilding, stats);
          }
        } else if (u.stance !== 'hold') {
          const ap = this.getBuildingApproachPoint(targetBuilding, u.x, u.y, 0.25);
          this.steerTowards(u, ap.x, ap.y, stats.speed, dt, targetBuilding.id);
        }
        continue;
      }

      // Stay tightly beside Escort VIP when no threats nearby
      if (escortUnit) {
        const gAng = ((u.id * 2.39996) % (Math.PI * 2));
        const gx = clamp(escortUnit.x + Math.cos(gAng) * 1.9, 1.2, this.mapSize - 1.2);
        const gy = clamp(escortUnit.y + Math.sin(gAng) * 1.9, 1.2, this.mapSize - 1.2);
        if (Math.hypot(gx - u.x, gy - u.y) > 0.6) {
          const escSpd = Math.max(stats.speed, this.getUnitEffectiveStats(escortUnit).speed);
          this.steerTowards(u, gx, gy, escSpd, dt);
        } else {
          u.facing = escortUnit.facing;
        }
        continue;
      }

      // Patrol movement loop
      if (u.stance === 'patrol' && u.patrolA && u.patrolB) {
        const dest = u.patrolToB ? u.patrolB : u.patrolA;
        const d = Math.hypot(dest.x - u.x, dest.y - u.y);
        if (d < 0.45) {
          u.patrolToB = !u.patrolToB;
        } else {
          this.steerTowards(u, dest.x, dest.y, getMarchSpeed(u, stats.speed), dt);
        }
        continue;
      }

      // Normal move command + Attack-Move resumption + Shift Waypoint queue progression
      if (u.targetX !== undefined && u.targetY !== undefined) {
        const d = Math.hypot(u.targetX - u.x, u.targetY - u.y);
        if (d > 0.38) {
          this.steerTowards(u, u.targetX, u.targetY, getMarchSpeed(u, stats.speed), dt);
        } else if (this.consumeNextWaypoint(u)) {
          // advanced to next queued order
        } else {
          u.targetX = undefined;
          u.targetY = undefined;
          u.moveCommandActive = false;
          if (u.attackMoveX !== undefined && Math.hypot(u.attackMoveX - u.x, (u.attackMoveY ?? u.y) - u.y) < 0.8) {
            u.attackMoveX = undefined;
            u.attackMoveY = undefined;
          }
          if (
            u.dragShapeType &&
            u.shapeFacing !== undefined &&
            u.shapeHomeX !== undefined &&
            u.shapeHomeY !== undefined &&
            Math.hypot(u.shapeHomeX - u.x, u.shapeHomeY - u.y) < 0.7
          ) {
            u.facing = u.shapeFacing;
          } else if (
            this.hasActiveTactic(u) &&
            u.formFacing !== undefined &&
            u.formHomeX !== undefined &&
            u.formHomeY !== undefined &&
            Math.hypot(u.formHomeX - u.x, u.formHomeY - u.y) < 0.7
          ) {
            u.facing = u.formFacing;
          }
        }
      } else if (u.attackMoveX !== undefined && u.attackMoveY !== undefined) {
        u.moveCommandActive = false;
        if (Math.hypot(u.attackMoveX - u.x, u.attackMoveY - u.y) > 0.6) {
          u.targetX = u.attackMoveX;
          u.targetY = u.attackMoveY;
          u.anchorX = u.attackMoveX;
          u.anchorY = u.attackMoveY;
        } else {
          u.attackMoveX = undefined;
          u.attackMoveY = undefined;
        }
      } else if (this.consumeNextWaypoint(u)) {
        // advanced to next queued order
      } else if (
        u.dragShapeType &&
        u.shapeHomeX !== undefined &&
        u.shapeHomeY !== undefined &&
        u.stance !== 'hold' &&
        u.stance !== 'patrol' &&
        u.stance !== 'protect'
      ) {
        const dSlot = Math.hypot(u.shapeHomeX - u.x, u.shapeHomeY - u.y);
        if (dSlot > 0.52) {
          u.targetX = u.shapeHomeX;
          u.targetY = u.shapeHomeY;
          u.anchorX = u.shapeHomeX;
          u.anchorY = u.shapeHomeY;
          this.steerTowards(u, u.shapeHomeX, u.shapeHomeY, stats.speed, dt);
        } else if (u.shapeFacing !== undefined) {
          u.facing = u.shapeFacing;
        }
      } else if (
        this.hasActiveTactic(u) &&
        u.formHomeX !== undefined &&
        u.formHomeY !== undefined &&
        u.stance !== 'hold' &&
        u.stance !== 'patrol' &&
        u.stance !== 'protect'
      ) {
        const dSlot = Math.hypot(u.formHomeX - u.x, u.formHomeY - u.y);
        if (dSlot > 0.52) {
          u.targetX = u.formHomeX;
          u.targetY = u.formHomeY;
          u.anchorX = u.formHomeX;
          u.anchorY = u.formHomeY;
          this.steerTowards(u, u.formHomeX, u.formHomeY, getMarchSpeed(u, stats.speed), dt);
        } else if (u.formFacing !== undefined) {
          u.facing = u.formFacing;
        }
      } else if ((u.stance === 'defend' || u.stance === 'protect') && distFromAnchor > 1.8) {
        this.steerTowards(u, leashCenterX, leashCenterY, stats.speed, dt);
      }
    }

    // Soft separation between overlapping units (tuned gentler so crowds don't shove into buildings)
    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      if (a.garrisonedInId) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        if (b.garrisonedInId) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.0001 && d2 < 0.25) {
          const d = Math.sqrt(d2);
          const push = (0.5 - d) * 0.16;
          const nx = dx / d;
          const ny = dy / d;
          const aFree = !this.isNearSolidBuilding(a, a.x - nx * push, a.y - ny * push, 0.08);
          const bFree = !this.isNearSolidBuilding(b, b.x + nx * push, b.y + ny * push, 0.08);
          if (aFree && this.canUnitStand(a, a.x - nx * push, a.y - ny * push)) {
            a.x -= nx * push;
            a.y -= ny * push;
          }
          if (bFree && this.canUnitStand(b, b.x + nx * push, b.y + ny * push)) {
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    // Clean up dead units
    this.units = this.units.filter((u) => {
      if (u.hp <= 0) {
        this.selectedUnitIds.delete(u.id);
        this.steerState.delete(u.id);
        // Release siege tower passengers on destruction
        if (u.passengers.length > 0) {
          for (const pid of u.passengers) {
            const p = this.getUnit(pid);
            if (p) {
              p.garrisonedInId = undefined;
              p.x = u.x + (Math.random() - 0.5) * 0.8;
              p.y = u.y + (Math.random() - 0.5) * 0.8;
            }
          }
        }
        if (u.generalId) {
          const ts = this.getFactionState(this.getEntityFaction(u));
          ts.recruitedGenerals = ts.recruitedGenerals.filter((g) => g !== u.generalId);
        }
        this.spawnBurst(u.x, u.y, '#991b1b', 7, 'blood');
        return false;
      }
      return true;
    });
    this.recalcPopulation('player');
    this.recalcPopulation('enemy');
    if (this.subTeams.ally) this.recalcPopulation('ally');
    if (this.subTeams.enemy2) this.recalcPopulation('enemy2');
  }

  private updateWorker(u: Unit, dt: number, speed: number): void {
    // 0. Town Bell evacuation: walk to Town Center border and hide inside on arrival
    if (u.bellTargetBuildingId) {
      const b = this.buildings.find(
        (x) => x.id === u.bellTargetBuildingId && x.team === u.team && x.built && x.bellActive
      );
      if (!b) {
        this.restoreWorkerFromBell(u);
      } else {
        const bx = b.tileX + b.size * 0.5;
        const by = b.tileY + b.size * 0.5;
        const ap = this.getBuildingApproachPoint(b, u.x, u.y, 0.28);
        const half = b.size * 0.5;
        const atBorder =
          Math.hypot(ap.x - u.x, ap.y - u.y) <= 0.65 ||
          (Math.abs(u.x - bx) <= half + 0.65 && Math.abs(u.y - by) <= half + 0.65);
        if (atBorder) {
          const cap = BUILDINGS[b.type].garrisonCapacity || 10;
          if (!b.garrisonedUnits) b.garrisonedUnits = [];
          if (b.garrisonedUnits.length < cap) {
            b.garrisonedUnits.push(u.id);
            u.garrisonedInId = b.id;
            u.bellTargetBuildingId = undefined;
            u.targetX = undefined;
            u.targetY = undefined;
            u.vx = 0;
            u.vy = 0;
            this.selectedUnitIds.delete(u.id);
            if (!this.pvpMode && this.getEntityFaction(u) === this.localFaction) {
              sfx.select();
            }
          } else {
            this.restoreWorkerFromBell(u);
          }
        } else {
          this.steerTowards(u, ap.x, ap.y, speed * 1.1, dt, b.id);
        }
        return;
      }
    }

    const ts = this.getFactionState(this.getEntityFaction(u));
    const carryCap = (ts.techs.includes('wheelbarrow') ? 26 : 20) + (ts.techs.includes('baghdad_scholars') ? 8 : 0);
    const gatherSpeedBonus =
      (ts.techs.includes('wheelbarrow') ? 1.3 : 1) *
      (this.isNearBuildingType(u.team, u.x, u.y, 'motivation_center', 6) ? 1.25 : 1) *
      (ts.civId === 'persian' ? 1.15 : 1);

    // 1. Building / Repairing task
    if (u.buildTargetId) {
      const b = this.buildings.find((x) => x.id === u.buildTargetId && x.team === u.team);
      if (!b || (b.built && b.hp >= b.maxHp)) {
        u.buildTargetId = undefined;
        u.targetX = undefined;
        u.targetY = undefined;
        u.vx = 0;
        u.vy = 0;
        if (this.consumeNextWaypoint(u)) return;
      } else {
        const bx = b.tileX + b.size * 0.5;
        const by = b.tileY + b.size * 0.5;
        const dist = Math.hypot(bx - u.x, by - u.y) - b.size * 0.55;
        if (dist > 1.05) {
          const ap = this.getBuildingApproachPoint(b, u.x, u.y, 0.28);
          this.steerTowards(u, ap.x, ap.y, speed, dt, b.id);
        } else {
          u.animTime += dt * 7;
          u.facing = Math.atan2(by - u.y, bx - u.x);
          if (this.getEntityFaction(u) === 'player' && Math.random() < dt * 1.4) sfx.hammer();
          const def = BUILDINGS[b.type];
          if (!b.built) {
            const prog = dt / Math.max(4, def.buildTime);
            b.buildProgress = Math.min(1, b.buildProgress + prog);
            b.hp = Math.min(b.maxHp, b.hp + b.maxHp * prog * 0.85);
            if (b.buildProgress >= 1) {
              b.built = true;
              b.hp = Math.max(b.hp, Math.round(b.maxHp * 0.95));
              this.recalcPopulation(this.getEntityFaction(b));
              this.spawnRing(bx, by, '#d4a94d', b.size + 0.3);
            }
          } else {
            b.hp = Math.min(b.maxHp, b.hp + 28 * dt);
          }
          if (b.built && b.hp >= b.maxHp) {
            u.buildTargetId = undefined;
            u.targetX = undefined;
            u.targetY = undefined;
            u.vx = 0;
            u.vy = 0;
            this.consumeNextWaypoint(u);
          }
        }
        return;
      }
    }

    // 2. Carrying resources back to drop-off
    if (u.carryAmount >= carryCap && u.carryResource) {
      const drop = this.findNearestDropOff(u.team, u.x, u.y, u.carryResource);
      if (drop) {
        const dx = drop.tileX + drop.size * 0.5;
        const dy = drop.tileY + drop.size * 0.5;
        if (Math.hypot(dx - u.x, dy - u.y) - drop.size * 0.55 > 0.95) {
          const ap = this.getBuildingApproachPoint(drop, u.x, u.y, 0.28);
          this.steerTowards(u, ap.x, ap.y, speed, dt, drop.id);
        } else {
          ts.resources[u.carryResource] += u.carryAmount;
          ts.resourcesGathered += u.carryAmount;
          if (u.team === 'player') {
            this.spawnFloatingText(u.x, u.y, `+${Math.round(u.carryAmount)}`, '#fde68a');
          }
          u.carryAmount = 0;
        }
        return;
      }
    }

    // 3. Gathering from assigned resource node OR owned Sheep!
    if (u.targetEntityKind === 'resource' && u.targetEntityId) {
      const sh = this.sheep.find((x) => x.id === u.targetEntityId && x.food > 0);
      if (sh) {
        const sd = Math.hypot(sh.x - u.x, sh.y - u.y);
        if (sd > 1.2) {
          this.steerTowards(u, sh.x, sh.y, speed, dt);
        } else {
          u.animTime += dt * 7;
          u.facing = Math.atan2(sh.y - u.y, sh.x - u.x);
          u.gatherTimer += dt * gatherSpeedBonus * (ts.civId === 'french' ? 1.12 : 1);
          if (u.gatherTimer >= 0.55) {
            u.gatherTimer = 0;
            const grab = Math.min(sh.food, 8, carryCap - u.carryAmount);
            sh.food -= grab;
            u.carryResource = 'food';
            u.carryAmount += grab;
            if (sh.food <= 0) {
              this.sheep = this.sheep.filter((x) => x.id !== sh.id);
              const nextSh = this.sheep.find((x) => x.owner === u.team && x.food > 0 && Math.hypot(x.x - u.x, x.y - u.y) < 8);
              if (nextSh) {
                u.targetEntityId = nextSh.id;
              } else {
                u.targetEntityId = undefined;
                u.targetEntityKind = undefined;
              }
            }
          }
        }
        return;
      }
      const node = this.resources.find((r) => r.id === u.targetEntityId);
      if (!node || node.amount <= 0) {
        // Find next nearby node of same resource type
        const next = u.carryResource ? this.findNearestResourceNode(u.x, u.y, u.carryResource) : undefined;
        if (next) {
          u.targetEntityId = next.id;
        } else {
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.targetX = undefined;
          u.targetY = undefined;
          u.vx = 0;
          u.vy = 0;
        }
        return;
      }
      const dist = Math.hypot(node.tileX + 0.5 - u.x, node.tileY + 0.5 - u.y);
      if (dist > 1.25) {
        this.steerTowards(u, node.tileX + 0.5, node.tileY + 0.5, speed, dt);
      } else {
        u.animTime += dt * 7;
        u.facing = Math.atan2(node.tileY + 0.5 - u.y, node.tileX + 0.5 - u.x);
        u.gatherTimer += dt * gatherSpeedBonus;
        let techMult = 1;
        if (node.resource === 'wood' && ts.techs.includes('forestry')) techMult = 1.3;
        if (node.resource === 'wood' && ts.civId === 'viking') techMult *= 1.15;
        if (node.resource === 'stone' && ts.techs.includes('masonry')) techMult = 1.2;
        if (node.resource === 'gold' && ts.techs.includes('mining_picks')) techMult = 1.3;
        if (node.resource === 'gold' && ts.civId === 'umayyad') techMult *= 1.15;
        if (node.resource === 'food' && ts.techs.includes('crop_rotation')) techMult = 1.35;
        if (node.resource === 'food' && ts.civId === 'french') techMult *= 1.12;

        if (u.gatherTimer >= 0.7) {
          u.gatherTimer = 0;
          const grab = Math.min(node.amount, Math.round(5 * techMult), carryCap - u.carryAmount);
          node.amount -= grab;
          u.carryResource = node.resource;
          u.carryAmount += grab;
          if (node.amount <= 0) {
            this.resources = this.resources.filter((r) => r.id !== node.id);
          }
        }
      }
      return;
    }

    // 4. Move command
    if (u.targetX !== undefined && u.targetY !== undefined) {
      if (Math.hypot(u.targetX - u.x, u.targetY - u.y) > 0.3) {
        this.steerTowards(u, u.targetX, u.targetY, speed, dt);
      } else if (this.consumeNextWaypoint(u)) {
        // advanced to next queued order
      } else {
        u.targetX = undefined;
        u.targetY = undefined;
      }
    } else if (this.consumeNextWaypoint(u)) {
      // advanced to next queued order
    }
  }

  private updateAutoScout(u: Unit, dt: number, speed: number): void {
    // Check if current waypoint tile is still unexplored & safe
    const isUnsafe = (wx: number, wy: number) =>
      this.buildings.some(
        (b) =>
          b.team !== u.team &&
          b.built &&
          BUILDINGS[b.type].attack &&
          this.getFog(b.tileX + 0.5, b.tileY + 0.5) >= 1 &&
          Math.hypot(b.tileX + b.size * 0.5 - wx, b.tileY + b.size * 0.5 - wy) < 8.5
      );

    if (
      u.targetX === undefined ||
      u.targetY === undefined ||
      Math.hypot(u.targetX - u.x, u.targetY - u.y) < 1.3 ||
      this.getFog(u.targetX, u.targetY) > 0 ||
      isUnsafe(u.targetX, u.targetY)
    ) {
      let bestX: number | undefined;
      let bestY: number | undefined;
      let bestD = Infinity;
      for (let ty = 2; ty < this.mapSize - 2; ty += 2) {
        for (let tx = 2; tx < this.mapSize - 2; tx += 2) {
          if (this.getFog(tx, ty) !== 0) continue;
          if (!this.isTileWalkable(tx, ty)) continue;
          const px = tx + 0.5;
          const py = ty + 0.5;
          if (isUnsafe(px, py)) continue;
          const d = Math.hypot(px - u.x, py - u.y);
          if (d < bestD) {
            bestD = d;
            bestX = px;
            bestY = py;
          }
        }
      }
      if (bestX === undefined || bestY === undefined) {
        u.autoScout = false;
        u.targetX = undefined;
        u.targetY = undefined;
        if (u.team === 'player') {
          this.alert('أتمّ الكشاف استكشاف الخريطة!', 'Scout finished exploring the map!');
        }
        return;
      }
      u.targetX = bestX;
      u.targetY = bestY;
    }

    this.steerTowards(u, u.targetX, u.targetY, speed, dt);
  }

  private updateMedic(u: Unit, dt: number, speed: number): void {
    // Player-ordered direct move always takes precedence over auto-healing
    if (u.moveCommandActive && u.targetX !== undefined && u.targetY !== undefined) {
      if (Math.hypot(u.targetX - u.x, u.targetY - u.y) > 0.38) {
        this.steerTowards(u, u.targetX, u.targetY, speed, dt);
        return;
      }
      u.targetX = undefined;
      u.targetY = undefined;
      u.moveCommandActive = false;
    }

    const ts = this.teams[u.team];
    const healRange = UNITS.medic.range;
    const civHeal = ts.civId === 'byzantine' ? 1.25 : 1;
    const healAmt = (UNITS.medic.healAmount || 14) * (ts.techs.includes('field_medicine') ? 1.45 : 1) * civHeal;

    let hurtAlly: Unit | undefined;
    let bestD = 7.5;
    for (const ally of this.units) {
      if (ally.team !== u.team || ally.id === u.id || ally.garrisonedInId || ally.hp >= ally.maxHp) continue;
      const d = Math.hypot(ally.x - u.x, ally.y - u.y);
      if (d < bestD) {
        bestD = d;
        hurtAlly = ally;
      }
    }

    if (hurtAlly) {
      if (bestD <= healRange) {
        if (u.attackCooldown <= 0) {
          u.attackCooldown = UNITS.medic.cooldown;
          hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + healAmt);
          this.spawnBurst(hurtAlly.x, hurtAlly.y, '#34d399', 4, 'heal');
          this.spawnFloatingText(hurtAlly.x, hurtAlly.y, `+${Math.round(healAmt)}`, '#6ee7b7');
          if (u.team === 'player') sfx.heal();
        }
      } else if (u.stance !== 'hold') {
        this.steerTowards(u, hurtAlly.x, hurtAlly.y, speed, dt);
      }
      return;
    }

    if (u.targetX !== undefined && u.targetY !== undefined) {
      if (Math.hypot(u.targetX - u.x, u.targetY - u.y) > 0.38) {
        this.steerTowards(u, u.targetX, u.targetY, speed, dt);
      } else {
        u.targetX = undefined;
        u.targetY = undefined;
        u.moveCommandActive = false;
        if (u.dragShapeType && u.shapeFacing !== undefined) {
          u.facing = u.shapeFacing;
        } else if (this.hasActiveTactic(u) && u.formFacing !== undefined) {
          u.facing = u.formFacing;
        }
      }
    } else if (
      u.dragShapeType &&
      u.shapeHomeX !== undefined &&
      u.shapeHomeY !== undefined &&
      u.stance !== 'hold' &&
      Math.hypot(u.shapeHomeX - u.x, u.shapeHomeY - u.y) > 0.52
    ) {
      u.targetX = u.shapeHomeX;
      u.targetY = u.shapeHomeY;
      this.steerTowards(u, u.shapeHomeX, u.shapeHomeY, speed, dt);
    } else if (
      this.hasActiveTactic(u) &&
      u.formHomeX !== undefined &&
      u.formHomeY !== undefined &&
      u.stance !== 'hold' &&
      Math.hypot(u.formHomeX - u.x, u.formHomeY - u.y) > 0.52
    ) {
      u.targetX = u.formHomeX;
      u.targetY = u.formHomeY;
      this.steerTowards(u, u.formHomeX, u.formHomeY, speed, dt);
    }
  }

  private updateSheep(dt: number): void {
    for (const s of this.sheep) {
      if (s.food <= 0) continue;
      s.animTime += dt * 3;
      if (s.owner === 'neutral') {
        // Convert to first team whose unit walks close!
        for (const u of this.units) {
          if (u.garrisonedInId) continue;
          if (Math.hypot(u.x - s.x, u.y - s.y) <= 3.2) {
            s.owner = u.team;
            if (u.team === 'player') {
              this.spawnRing(s.x, s.y, '#fef08a', 0.8);
              this.alert('انضمت إليك أغنام جديدة (+طعام)!', 'Captured Sheep for quick food!');
              sfx.select();
            }
            break;
          }
        }
      } else {
        // Gently herd near team's Town Center so they're easy to harvest
        const tc = this.buildings.find((b) => b.team === s.owner && b.type === 'town_center' && b.built);
        if (tc) {
          const tx = tc.tileX + tc.size * 0.5 + 1.8;
          const ty = tc.tileY + tc.size * 0.5 + 1.4;
          const d = Math.hypot(tx - s.x, ty - s.y);
          if (d > 3.6 && d < 18) {
            const step = Math.min(d, 1.15 * dt);
            s.x += ((tx - s.x) / d) * step;
            s.y += ((ty - s.y) / d) * step;
          }
        }
      }
    }
  }

  private updateMonk(u: Unit, dt: number, speed: number): void {
    u.convertCooldown = Math.max(0, (u.convertCooldown || 0) - dt);

    // 0. Player-ordered direct move always takes precedence over automatic relic pickup/delivery or healing
    if (u.moveCommandActive && u.targetX !== undefined && u.targetY !== undefined) {
      if (u.carryingRelicId) {
        const carried = this.relics.find((r) => r.id === u.carryingRelicId);
        if (carried) {
          carried.x = u.x;
          carried.y = u.y;
        }
      }
      if (Math.hypot(u.targetX - u.x, u.targetY - u.y) > 0.38) {
        this.steerTowards(u, u.targetX, u.targetY, speed, dt);
        return;
      }
      u.targetX = undefined;
      u.targetY = undefined;
      u.moveCommandActive = false;
    }

    // 1. If carrying a Relic, bring it to nearest built Healing Center!
    if (u.carryingRelicId) {
      const rel = this.relics.find((r) => r.id === u.carryingRelicId);
      if (!rel) {
        u.carryingRelicId = undefined;
      } else {
        rel.x = u.x;
        rel.y = u.y;
        const hc = this.buildings
          .filter((b) => b.team === u.team && b.type === 'healing_center' && b.built)
          .sort((a, b) => Math.hypot(a.tileX - u.x, a.tileY - u.y) - Math.hypot(b.tileX - u.x, b.tileY - u.y))[0];
        if (hc) {
          const hx = hc.tileX + hc.size * 0.5;
          const hy = hc.tileY + hc.size * 0.5;
          if (Math.hypot(hx - u.x, hy - u.y) <= hc.size * 0.55 + 1.1) {
            rel.holderUnitId = undefined;
            rel.buildingId = hc.id;
            rel.x = hx;
            rel.y = hy;
            u.carryingRelicId = undefined;
            this.spawnRing(hx, hy, '#fde047', 1.4);
            if (u.team === 'player') {
              sfx.relic();
              this.alert('أودع الراهب أثراً مقدساً (+ذهب دائم)!', 'Relic garrisoned (+permanent Gold)!');
            }
          } else {
            const ap = this.getBuildingApproachPoint(hc, u.x, u.y, 0.25);
            this.steerTowards(u, ap.x, ap.y, speed, dt, hc.id);
          }
          return;
        }
      }
    }

    // 2. Explicit conversion target
    if (u.targetEntityKind === 'unit' && u.targetEntityId) {
      const tgt = this.getUnit(u.targetEntityId);
      if (!tgt || tgt.hp <= 0 || tgt.team === u.team || tgt.isGeneral || tgt.type === 'worker' || UNITS[tgt.type].category === 'siege') {
        u.targetEntityId = undefined;
        u.targetEntityKind = undefined;
      } else {
        const d = Math.hypot(tgt.x - u.x, tgt.y - u.y);
        if (d <= UNITS.monk.range) {
          if ((u.convertCooldown || 0) <= 0) {
            tgt.team = u.team;
            tgt.faction = this.getEntityFaction(u);
            tgt.targetEntityId = undefined;
            tgt.targetEntityKind = undefined;
            tgt.targetX = undefined;
            tgt.targetY = undefined;
            tgt.moveCommandActive = false;
            this.clearDragShapeMemory(tgt);
            this.clearFormMemory(tgt);
            tgt.stance = 'aggressive';
            u.convertCooldown = this.getFactionState(this.getEntityFaction(u)).civId === 'islamic' ? 11.2 : 14;
            u.targetEntityId = undefined;
            u.targetEntityKind = undefined;
            this.recalcPopulation('player');
            this.recalcPopulation('enemy');
            if (this.subTeams.ally) this.recalcPopulation('ally');
            if (this.subTeams.enemy2) this.recalcPopulation('enemy2');
            this.spawnBurst(tgt.x, tgt.y, '#fde047', 10, 'heal');
            this.spawnRing(tgt.x, tgt.y, '#fde047', 1.1);
            if (this.getEntityFaction(u) === 'player') {
              sfx.convert();
              this.alert('تحوّل جندي معادٍ إلى صفوفك!', 'Enemy unit converted to your side!');
            }
          }
        } else {
          this.steerTowards(u, tgt.x, tgt.y, speed, dt);
        }
        return;
      }
    }

    // 3. Pick up nearby ground Relic automatically
    if (!u.carryingRelicId) {
      const groundRelic = this.relics.find(
        (r) => !r.holderUnitId && !r.buildingId && Math.hypot(r.x - u.x, r.y - u.y) <= (u.targetX !== undefined ? 1.8 : 4.5)
      );
      if (groundRelic) {
        if (Math.hypot(groundRelic.x - u.x, groundRelic.y - u.y) <= 1.1) {
          groundRelic.holderUnitId = u.id;
          u.carryingRelicId = groundRelic.id;
          if (u.team === 'player') {
            sfx.relic();
            this.alert('حمل الراهب أثراً مقدساً! أعِده لمركز العلاج', 'Monk picked up a Relic! Return to Healing Center');
          }
        } else {
          this.steerTowards(u, groundRelic.x, groundRelic.y, speed, dt);
        }
        return;
      }
    }

    // 4. Otherwise heal nearby injured allies (just like Medic!)
    this.updateMedic(u, dt, speed);
  }

  private updateTradeCart(u: Unit, dt: number, speed: number): void {
    const markets = this.buildings.filter((b) => b.team === u.team && b.type === 'market' && b.built);
    if (markets.length === 0 || this.tradingPosts.length === 0) return;

    // Choose home market & farthest trading post for maximum gold payout!
    let market = markets.find((m) => m.id === u.tradeHomeMarketId) || markets[0];
    u.tradeHomeMarketId = market.id;

    let post = this.tradingPosts.find((p) => p.id === u.tradeTargetPostId);
    if (!post) {
      const mx = market.tileX + market.size * 0.5;
      const my = market.tileY + market.size * 0.5;
      post = [...this.tradingPosts].sort(
        (a, b) => Math.hypot(b.x - mx, b.y - my) - Math.hypot(a.x - mx, a.y - my)
      )[0];
      u.tradeTargetPostId = post.id;
    }

    if (u.tradeReturning) {
      const mx = market.tileX + market.size * 0.5;
      const my = market.tileY + market.size * 0.5;
      if (Math.hypot(mx - u.x, my - u.y) <= market.size * 0.55 + 1.2) {
        const routeDist = Math.hypot(post.x - mx, post.y - my);
        const uTs = this.getFactionState(this.getEntityFaction(u));
        const civTrade = (uTs.civId === 'andalusian' ? 1.15 : 1) * (uTs.techs.includes('cordoba_guilds') ? 1.4 : 1);
        const goldGain = Math.max(18, Math.round((routeDist * 1.45 + 10) * civTrade));
        uTs.resources.gold += goldGain;
        uTs.resourcesGathered += goldGain;
        if (this.getEntityFaction(u) === 'player') {
          this.spawnFloatingText(u.x, u.y, `+${goldGain}G`, '#facc15');
        }
        u.tradeReturning = false;
      } else {
        const ap = this.getBuildingApproachPoint(market, u.x, u.y, 0.25);
        this.steerTowards(u, ap.x, ap.y, speed, dt, market.id);
      }
    } else {
      if (Math.hypot(post.x - u.x, post.y - u.y) <= 1.6) {
        u.tradeReturning = true;
        if (u.team === 'player') {
          this.spawnRing(post.x, post.y, '#facc15', 0.9);
        }
      } else {
        this.steerTowards(u, post.x, post.y, speed, dt);
      }
    }
  }

  private performUnitAttackUnit(attacker: Unit, target: Unit, stats: ReturnType<RTSEngine['getUnitEffectiveStats']>): void {
    const uDef = UNITS[attacker.type];
    const tDef = UNITS[target.type];
    let raw = stats.attack;
    if (tDef.category === 'cavalry' && stats.bonusVsCavalry > 1) {
      raw *= stats.bonusVsCavalry;
    }
    if (uDef.bonusVsArmor && (tDef.armor >= 3 || tDef.pierceArmor >= 3)) {
      raw *= uDef.bonusVsArmor;
    }
    if (uDef.projectile && uDef.projectile !== 'none' && !attacker.isGeneral) {
      this.fireProjectile(
        attacker.team,
        uDef.projectile,
        attacker.x,
        attacker.y,
        target.x,
        target.y,
        raw,
        uDef.projectile === 'boulder' ? 1.5 : 0,
        { targetUnitId: target.id, sourceId: attacker.id }
      );
      if (attacker.team === 'player' || this.isNearCamera(attacker.x, attacker.y)) {
        if (uDef.projectile === 'boulder') sfx.cannon();
        else sfx.arrow();
      }
    } else {
      const elev = this.getElevationAt(attacker.x, attacker.y);
      this.applyDamageToUnit(target, raw, false, attacker.team, elev, attacker.id);
      if (attacker.team === 'player' || this.isNearCamera(attacker.x, attacker.y)) {
        if (uDef.category === 'cavalry') sfx.hoof();
        else if (uDef.category === 'infantry' || attacker.isGeneral) sfx.sword();
        else sfx.hit();
      }
    }
  }

  private performUnitAttackBuilding(attacker: Unit, target: Building, stats: ReturnType<RTSEngine['getUnitEffectiveStats']>): void {
    const uDef = UNITS[attacker.type];
    const attFaction = this.getEntityFaction(attacker);
    const attTs = this.getFactionState(attFaction);
    let raw = stats.attack;
    if (target.type === 'wall' && stats.bonusVsWalls > 1) {
      raw *= stats.bonusVsWalls;
    } else if (uDef.bonusVsBuildings) {
      raw *= uDef.bonusVsBuildings;
    }
    if (uDef.category === 'ranged' && attTs.techs.includes('incendiary_arrows')) {
      raw *= 2.2;
    }
    const bx = target.tileX + target.size * 0.5;
    const by = target.tileY + target.size * 0.5;
    if (uDef.projectile && uDef.projectile !== 'none' && !attacker.isGeneral) {
      this.fireProjectile(
        attacker.team,
        uDef.projectile,
        attacker.x,
        attacker.y,
        bx,
        by,
        raw,
        uDef.projectile === 'boulder' ? 1.5 : 0,
        { targetBuildingId: target.id, sourceId: attacker.id }
      );
      if (uDef.projectile === 'boulder') sfx.cannon();
      else sfx.arrow();
    } else {
      this.applyDamageToBuilding(target, raw, attFaction);
      sfx.hit();
    }
  }

  private getElevationAt(x: number, y: number): number {
    const tx = clamp(Math.floor(x), 0, this.mapSize - 1);
    const ty = clamp(Math.floor(y), 0, this.mapSize - 1);
    return this.tiles[ty]?.[tx]?.elevation ?? 1;
  }

  private applyDamageToUnit(
    target: Unit,
    rawDamage: number,
    isPierce: boolean,
    attackerTeam: Team,
    attackerElev?: number,
    attackerId?: number
  ): void {
    const tStats = this.getUnitEffectiveStats(target);
    const arm = isPierce ? tStats.pierceArmor : tStats.armor;
    let dmg = Math.max(1.5, rawDamage - arm * 0.7);
    dmg *= 1 - tStats.damageReduction;
    if (isPierce && target.shieldWall) dmg *= 0.75;
    // Classic AoE2 High-Ground Elevation Bonus (+25% downhill / -25% uphill)
    if (attackerElev !== undefined) {
      const tElev = this.getElevationAt(target.x, target.y);
      if (attackerElev > tElev) dmg *= 1.25;
      else if (attackerElev < tElev) dmg *= 0.75;
    }
    target.hp -= dmg;
    target.hitFlash = 1;
    if (this.getEntityFaction(target) === 'player') {
      this.pushAttackPing(target.x, target.y, 'attack', true);
    }
    if (target.hp <= 0) {
      this.teams[attackerTeam].kills += 1;
      // Drop carried Relic back to ground if Monk died
      if (target.carryingRelicId) {
        const rel = this.relics.find((r) => r.id === target.carryingRelicId);
        if (rel) {
          rel.holderUnitId = undefined;
          rel.x = target.x;
          rel.y = target.y;
        }
        target.carryingRelicId = undefined;
      }
      // Award Veterancy kill, star promotion, & Viking Plunder loot!
      if (attackerId) {
        const att = this.getUnit(attackerId);
        if (att && att.hp > 0) {
          const attFac = this.getEntityFaction(att);
          const attTs = this.getFactionState(attFac);
          if (attTs.techs.includes('viking_plunder')) {
            attTs.resources.gold += 15;
            attTs.resources.food += 10;
            if (attFac === 'player') {
              this.spawnFloatingText(target.x, target.y, '+15G', '#facc15');
            }
          }
          att.kills = (att.kills || 0) + 1;
          const prevRank = att.vetRank || 0;
          const nextRank: 0 | 1 | 2 | 3 = att.kills >= 9 ? 3 : att.kills >= 5 ? 2 : att.kills >= 2 ? 1 : 0;
          if (nextRank > prevRank) {
            att.vetRank = nextRank;
            att.maxHp += 12;
            att.hp = Math.min(att.maxHp, att.hp + 12);
            this.spawnFloatingText(att.x, att.y, '★', '#fde047');
          }
        }
      }
    }
  }

  private applyDamageToBuilding(target: Building, rawDamage: number, attackerFaction?: FactionId): void {
    const def = BUILDINGS[target.type];
    const attachArmor = target.attachment ? WALL_ATTACHMENTS[target.attachment].armorBonus : 0;
    const totalArmor = def.armor + attachArmor + (target.level - 1) * 1.5;
    const dmg = Math.max(2, rawDamage - totalArmor * 0.5);
    target.hp -= dmg;
    target.hitFlash = 1;
    if (this.getEntityFaction(target) === 'player') {
      this.pushAttackPing(target.tileX + target.size * 0.5, target.tileY + target.size * 0.5, 'attack', true);
    }
    if (target.hp <= 0) {
      const targetFaction = this.getEntityFaction(target);
      const ts = this.getFactionState(targetFaction);
      ts.buildingsLost += 1;
      if (target.team === 'enemy' && (def.category === 'military' || def.category === 'defense')) {
        this.enemyMilitaryDestroyed += 1;
      }
      // Release any generals that were still queued inside a destroyed Generals Hall
      for (const q of target.queue) {
        if (q.kind === 'general') {
          const gId = q.id as GeneralId;
          ts.recruitedGenerals = ts.recruitedGenerals.filter((id) => id !== gId);
        }
      }
      // Eject garrisoned units safely
      if (target.garrisonedUnits && target.garrisonedUnits.length > 0) {
        this.ungarrisonAll(target.id);
      }
      // Drop housed Relics back onto map
      const bx = target.tileX + target.size * 0.5;
      const by = target.tileY + target.size * 0.5;
      for (const r of this.relics) {
        if (r.buildingId === target.id) {
          r.buildingId = undefined;
          r.x = bx;
          r.y = by;
        }
      }
      // Raid Loot for destroying enemy structures!
      if (attackerFaction && this.getFactionTeam(attackerFaction) !== target.team) {
        const aTs = this.getFactionState(attackerFaction);
        const isMajor = target.type === 'town_center' || target.type === 'keep' || target.type === 'wonder';
        const isWall = target.type === 'wall';
        const lootG = isMajor ? 120 : isWall ? 8 : 35;
        const lootF = isMajor ? 100 : isWall ? 0 : 25;
        aTs.resources.gold += lootG;
        aTs.resources.food += lootF;
        if (attackerFaction === 'player') {
          this.spawnFloatingText(bx, by, `+${lootG}G`, '#facc15');
          if (!isWall) sfx.relic();
        }
      }
      // Clear Wonder state if Wonder was destroyed
      if (target.type === 'wonder' && this.wonderOwner === target.team) {
        this.wonderOwner = null;
        this.wonderTimeLeft = 0;
        this.alert('دُمّرت العجيبة!', 'The Wonder was destroyed!');
      }
      this.spawnBurst(bx, by, '#78716c', 14, 'smoke');
      if (this.selectedBuildingId === target.id) this.selectedBuildingId = null;
      this.buildings = this.buildings.filter((b) => b.id !== target.id);
      this.rebuildBlockedGrid();
      this.recalcPopulation(targetFaction);
    }
  }

  private fireProjectile(
    team: Team,
    kind: Projectile['kind'],
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    damage: number,
    splashRadius: number,
    extra: Partial<Projectile> = {}
  ): void {
    const dist = Math.hypot(tx - sx, ty - sy) || 1;
    const baseSpeed = kind === 'oil' ? 3.8 : kind === 'boulder' ? 5.2 : kind === 'cannonball' ? 8.5 : kind === 'bolt' ? 12 : 9.8;
    const speed = baseSpeed / Math.max(1, dist);
    this.projectiles.push({
      id: this.nextId++,
      team,
      kind,
      startX: sx,
      startY: sy,
      x: sx,
      y: sy,
      targetX: tx,
      targetY: ty,
      progress: 0,
      speed,
      arcHeight: kind === 'boulder' ? 2.4 : kind === 'oil' ? 1.0 : kind === 'cannonball' ? 0.6 : 0.85,
      damage,
      splashRadius,
      ...extra,
    });
  }

  private updateProjectiles(dt: number): void {
    const remaining: Projectile[] = [];
    for (const p of this.projectiles) {
      p.progress += p.speed * dt;
      if (p.targetUnitId && p.progress < 0.75) {
        const tu = this.getUnit(p.targetUnitId);
        if (tu && tu.hp > 0) {
          p.targetX = tu.x;
          p.targetY = tu.y;
        }
      }
      const t = Math.min(1, p.progress);
      p.x = p.startX + (p.targetX - p.startX) * t;
      p.y = p.startY + (p.targetY - p.startY) * t;

      if (p.progress >= 1) {
        // Impact!
        const isPierce = p.kind === 'arrow' || p.kind === 'bolt';
        const srcUnit = p.sourceId ? this.getUnit(p.sourceId) : undefined;
        const attFaction: FactionId = srcUnit ? this.getEntityFaction(srcUnit) : p.team;
        if (p.splashRadius > 0) {
          const color = p.kind === 'oil' ? '#ea580c' : '#f59e0b';
          this.spawnBurst(p.targetX, p.targetY, color, p.kind === 'oil' ? 12 : 9, p.kind === 'oil' ? 'oil' : 'smoke');
          for (const u of this.units) {
            if (u.team === p.team || u.garrisonedInId) continue;
            const d = Math.hypot(u.x - p.targetX, u.y - p.targetY);
            if (d <= p.splashRadius) {
              const falloff = 1 - (d / p.splashRadius) * 0.4;
              const stagMult = u.formation === 'staggered' ? 0.65 : 1;
              this.applyDamageToUnit(u, p.damage * falloff * stagMult, false, p.team, undefined, p.sourceId);
            }
          }
          if (p.kind === 'boulder' || p.kind === 'cannonball') {
            for (const b of [...this.buildings]) {
              if (b.team === p.team) continue;
              const bx = b.tileX + b.size * 0.5;
              const by = b.tileY + b.size * 0.5;
              if (Math.hypot(bx - p.targetX, by - p.targetY) <= p.splashRadius + b.size * 0.45) {
                this.applyDamageToBuilding(b, p.damage * (p.kind === 'boulder' ? 1.3 : 0.85), attFaction);
              }
            }
            // Classic AoE2 Catapult Tree Cutting: boulders flatten trees to open forest flanking paths!
            if (p.kind === 'boulder') {
              const before = this.resources.length;
              this.resources = this.resources.filter((r) => {
                if (r.kind !== 'tree') return true;
                return Math.hypot(r.tileX + 0.5 - p.targetX, r.tileY + 0.5 - p.targetY) > p.splashRadius + 0.2;
              });
              if (this.resources.length < before) {
                this.spawnBurst(p.targetX, p.targetY, '#854d0e', 6, 'smoke');
              }
            }
          }
        } else if (p.targetUnitId) {
          const tu = this.getUnit(p.targetUnitId);
          if (tu && tu.team !== p.team && tu.hp > 0) {
            let dmg = p.damage;
            if (p.bonusVsArmor && UNITS[tu.type].armor >= 3) dmg *= p.bonusVsArmor;
            const sElev = this.getElevationAt(p.startX, p.startY);
            this.applyDamageToUnit(tu, dmg, isPierce, p.team, sElev, p.sourceId);
          }
        } else if (p.targetBuildingId) {
          const tb = this.buildings.find((b) => b.id === p.targetBuildingId);
          if (tb && tb.team !== p.team) {
            this.applyDamageToBuilding(tb, p.damage, attFaction);
          }
        }
      } else {
        remaining.push(p);
      }
    }
    this.projectiles = remaining;
  }

  private updateTraps(): void {
    for (const tr of this.traps) {
      if (tr.triggered) continue;
      for (const u of this.units) {
        if (u.team === tr.team || u.garrisonedInId) continue;
        if (Math.hypot(u.x - tr.x, u.y - tr.y) <= tr.radius * 0.72) {
          tr.triggered = true;
          this.spawnBurst(tr.x, tr.y, '#ef4444', 12, 'spark');
          sfx.trap();
          for (const v of this.units) {
            if (v.team !== tr.team && Math.hypot(v.x - tr.x, v.y - tr.y) <= tr.radius) {
              this.applyDamageToUnit(v, tr.damage, false, tr.team);
            }
          }
          break;
        }
      }
    }
    this.traps = this.traps.filter((t) => !t.triggered);
  }

  private getBuildingInset(b: Building): number {
    return b.type === 'wall' ? 0.06 : 0.16;
  }

  private isBuildingSolidForUnit(b: Building, u: Unit): boolean {
    if (b.type === 'farm') return false;
    if (b.type === 'wall' && b.attachment === 'gate' && b.team === u.team && b.gateOpen) return false;
    return true;
  }

  private isPointInsideBuildingBox(b: Building, x: number, y: number, pad = 0): boolean {
    const inset = this.getBuildingInset(b) - pad;
    return (
      x > b.tileX + inset &&
      x < b.tileX + b.size - inset &&
      y > b.tileY + inset &&
      y < b.tileY + b.size - inset
    );
  }

  private isNearSolidBuilding(u: Unit, x: number, y: number, margin: number): boolean {
    for (const b of this.buildings) {
      if (!this.isBuildingSolidForUnit(b, u)) continue;
      if (this.isPointInsideBuildingBox(b, x, y, margin)) return true;
    }
    return false;
  }

  private getBuildingApproachPoint(b: Building, ux: number, uy: number, pad = 0.28): { x: number; y: number } {
    const x0 = b.tileX;
    const y0 = b.tileY;
    const x1 = b.tileX + b.size;
    const y1 = b.tileY + b.size;
    const cx = clamp(ux, x0, x1);
    const cy = clamp(uy, y0, y1);
    const dx = ux - cx;
    const dy = uy - cy;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      return {
        x: clamp(cx + (dx / d) * pad, 1.1, this.mapSize - 1.1),
        y: clamp(cy + (dy / d) * pad, 1.1, this.mapSize - 1.1),
      };
    }
    // Inside footprint: pick nearest side edge
    const dLeft = Math.abs(ux - x0);
    const dRight = Math.abs(x1 - ux);
    const dTop = Math.abs(uy - y0);
    const dBot = Math.abs(y1 - uy);
    const m = Math.min(dLeft, dRight, dTop, dBot);
    if (m === dLeft) return { x: clamp(x0 - pad, 1.1, this.mapSize - 1.1), y: clamp(uy, 1.1, this.mapSize - 1.1) };
    if (m === dRight) return { x: clamp(x1 + pad, 1.1, this.mapSize - 1.1), y: clamp(uy, 1.1, this.mapSize - 1.1) };
    if (m === dTop) return { x: clamp(ux, 1.1, this.mapSize - 1.1), y: clamp(y0 - pad, 1.1, this.mapSize - 1.1) };
    return { x: clamp(ux, 1.1, this.mapSize - 1.1), y: clamp(y1 + pad, 1.1, this.mapSize - 1.1) };
  }

  private segmentHitsSolidBuilding(
    u: Unit,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ignoreBuildingId?: number
  ): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.min(18, Math.max(3, Math.ceil(dist * 1.4)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      for (const b of this.buildings) {
        if (b.id === ignoreBuildingId || !this.isBuildingSolidForUnit(b, u)) continue;
        if (this.isPointInsideBuildingBox(b, px, py, 0.04)) return true;
      }
    }
    return false;
  }

  private computeBuildingAvoidance(u: Unit, ignoreBuildingId?: number): { ax: number; ay: number } {
    let ax = 0;
    let ay = 0;
    const feel = 0.42;
    for (const b of this.buildings) {
      if (b.id === ignoreBuildingId || !this.isBuildingSolidForUnit(b, u)) continue;
      const inset = this.getBuildingInset(b);
      const bx0 = b.tileX + inset;
      const by0 = b.tileY + inset;
      const bx1 = b.tileX + b.size - inset;
      const by1 = b.tileY + b.size - inset;
      const cx = clamp(u.x, bx0, bx1);
      const cy = clamp(u.y, by0, by1);
      const dx = u.x - cx;
      const dy = u.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < feel) {
        const w = (feel - d) / feel;
        ax += (dx / d) * w * 1.15;
        ay += (dy / d) * w * 1.15;
      }
    }
    return { ax, ay };
  }

  private rebuildBlockedGrid(): void {
    this.blockedGrid.fill(0);
    for (const b of this.buildings) {
      if (b.type === 'farm') continue;
      let mask = 3; // bit 1 = player, bit 2 = enemy
      if (b.type === 'wall' && b.attachment === 'gate' && b.gateOpen) {
        mask = b.team === 'player' ? 2 : 1;
      }
      const xEnd = Math.min(this.mapSize, b.tileX + b.size);
      const yEnd = Math.min(this.mapSize, b.tileY + b.size);
      for (let ty = Math.max(0, b.tileY); ty < yEnd; ty++) {
        const row = ty * this.mapSize;
        for (let tx = Math.max(0, b.tileX); tx < xEnd; tx++) {
          this.blockedGrid[row + tx] |= mask;
        }
      }
    }
  }

  private findSafeSpawnTile(rx: number, ry: number, team: Team): { x: number; y: number } {
    const baseTx = clamp(Math.floor(rx), 1, this.mapSize - 2);
    const baseTy = clamp(Math.floor(ry), 1, this.mapSize - 2);
    const teamBit = team === 'player' ? 1 : 2;
    const ok = (tx: number, ty: number) =>
      tx >= 1 &&
      ty >= 1 &&
      tx < this.mapSize - 1 &&
      ty < this.mapSize - 1 &&
      this.tiles[ty][tx].walkable &&
      (this.blockedGrid[ty * this.mapSize + tx] & teamBit) === 0;
    if (ok(baseTx, baseTy)) return { x: rx, y: ry };
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (ok(baseTx + dx, baseTy + dy)) return { x: baseTx + dx + 0.5, y: baseTy + dy + 0.5 };
        }
      }
    }
    return { x: rx, y: ry };
  }

  private isTileWalkableForUnit(u: Unit, tx: number, ty: number, ignoreBuildingId?: number): boolean {
    if (tx < 1 || ty < 1 || tx >= this.mapSize - 1 || ty >= this.mapSize - 1) return false;
    if (!this.tiles[ty][tx].walkable) return false;
    if (!ignoreBuildingId) {
      const bit = u.team === 'player' ? 1 : 2;
      return (this.blockedGrid[ty * this.mapSize + tx] & bit) === 0;
    }
    for (const b of this.buildings) {
      if (b.id === ignoreBuildingId || !this.isBuildingSolidForUnit(b, u)) continue;
      if (tx >= b.tileX && tx < b.tileX + b.size && ty >= b.tileY && ty < b.tileY + b.size) return false;
    }
    return true;
  }

  private computeTilePath(
    u: Unit,
    sx: number,
    sy: number,
    gx: number,
    gy: number,
    ignoreBuildingId?: number
  ): { x: number; y: number }[] {
    const startX = clamp(Math.floor(sx), 1, this.mapSize - 2);
    const startY = clamp(Math.floor(sy), 1, this.mapSize - 2);
    let goalX = clamp(Math.floor(gx), 1, this.mapSize - 2);
    let goalY = clamp(Math.floor(gy), 1, this.mapSize - 2);
    if (startX === goalX && startY === goalY) return [];

    // If goal tile is blocked, snap to nearest walkable neighbor
    if (!this.isTileWalkableForUnit(u, goalX, goalY, ignoreBuildingId)) {
      let found = false;
      for (let r = 1; r <= 2 && !found; r++) {
        for (let dy = -r; dy <= r && !found; dy++) {
          for (let dx = -r; dx <= r && !found; dx++) {
            if (this.isTileWalkableForUnit(u, goalX + dx, goalY + dy, ignoreBuildingId)) {
              goalX += dx;
              goalY += dy;
              found = true;
            }
          }
        }
      }
      if (!found) return [];
    }

    return findGridPathAStar({
      mapSize: this.mapSize,
      startX,
      startY,
      goalX,
      goalY,
      maxExpansions: this.mapSize >= 120 ? 380 : 260,
      isWalkable: (tx, ty) => this.isTileWalkableForUnit(u, tx, ty, ignoreBuildingId),
    });
  }

  private steerTowards(
    u: Unit,
    tx: number,
    ty: number,
    speed: number,
    dt: number,
    ignoreBuildingId?: number
  ): void {
    let destX = tx;
    let destY = ty;

    // Smart river ford routing when crossing diagonal river
    const directDist = Math.hypot(tx - u.x, ty - u.y);
    if (directDist > 1.5 && this.segmentHitsRiver(u.x, u.y, tx, ty) && this.fords.length > 0) {
      let bestFord = this.fords[0];
      let bestCost = Infinity;
      for (const f of this.fords) {
        const c = Math.hypot(f.x - u.x, f.y - u.y) + Math.hypot(tx - f.x, ty - f.y);
        if (c < bestCost) {
          bestCost = c;
          bestFord = f;
        }
      }
      if (Math.hypot(bestFord.x - u.x, bestFord.y - u.y) > 1.1) {
        destX = bestFord.x;
        destY = bestFord.y;
      }
    }

    let st = this.steerState.get(u.id);
    if (!st) {
      st = { side: u.id % 2 === 0 ? 1 : -1, path: [], goalX: destX, goalY: destY, recalcAt: 0 };
      this.steerState.set(u.id, st);
    }

    // Use lightweight cached A* waypoint when direct line hits a solid building
    let steerX = destX;
    let steerY = destY;
    const hitBuilding =
      directDist > 1.1 && this.segmentHitsSolidBuilding(u, u.x, u.y, destX, destY, ignoreBuildingId);
    if (hitBuilding) {
      const goalMoved = Math.hypot(destX - st.goalX, destY - st.goalY) > 1.35;
      if (goalMoved || this.time >= st.recalcAt || st.path.length === 0) {
        st.goalX = destX;
        st.goalY = destY;
        st.recalcAt = this.time + 0.45;
        st.path = this.computeTilePath(u, u.x, u.y, destX, destY, ignoreBuildingId);
      }
      while (st.path.length > 0 && Math.hypot(st.path[0].x - u.x, st.path[0].y - u.y) < 0.55) {
        st.path.shift();
      }
      if (st.path.length > 0) {
        steerX = st.path[0].x;
        steerY = st.path[0].y;
      }
    } else if (st.path.length > 0) {
      st.path = [];
    }

    const dx = steerX - u.x;
    const dy = steerY - u.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.05) return;

    let nx = dx / dist;
    let ny = dy / dist;

    // Gentle proactive repulsion from nearby solid building edges so units curve smoothly around corners
    if (dist > 0.65) {
      const { ax, ay } = this.computeBuildingAvoidance(u, ignoreBuildingId);
      if (ax !== 0 || ay !== 0) {
        const bx = nx + ax * 0.65;
        const by = ny + ay * 0.65;
        const bl = Math.hypot(bx, by);
        if (bl > 0.01) {
          nx = bx / bl;
          ny = by / bl;
        }
      }
    }

    u.facing = Math.atan2(ny, nx);
    u.animTime += dt * (4 + speed * 1.4);

    const step = Math.min(directDist, speed * dt);
    const s = st.side;
    const tryAngles = [0, 0.35 * s, -0.35 * s, 0.75 * s, -0.75 * s, 1.15 * s, -1.15 * s, 1.55 * s, -1.55 * s];
    for (const ang of tryAngles) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = nx * ca - ny * sa;
      const ry = nx * sa + ny * ca;
      const candX = u.x + rx * step;
      const candY = u.y + ry * step;
      if (this.canUnitStand(u, candX, candY)) {
        u.x = candX;
        u.y = candY;
        return;
      }
    }

    // Smooth axis-separated sliding along flat building edges
    if (Math.abs(nx) > 0.08 && this.canUnitStand(u, u.x + nx * step * 0.85, u.y)) {
      u.x += nx * step * 0.85;
      return;
    }
    if (Math.abs(ny) > 0.08 && this.canUnitStand(u, u.x, u.y + ny * step * 0.85)) {
      u.y += ny * step * 0.85;
      return;
    }

    // Completely blocked: flip bypass side for next frame and force quick path refresh
    st.side = -st.side;
    st.recalcAt = 0;
  }

  private segmentHitsRiver(x0: number, y0: number, x1: number, y1: number): boolean {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tx = Math.floor(x0 + (x1 - x0) * t);
      const ty = Math.floor(y0 + (y1 - y0) * t);
      if (tx >= 0 && ty >= 0 && tx < this.mapSize && ty < this.mapSize) {
        const ter = this.tiles[ty][tx].terrain;
        if (ter === 'river' || ter === 'water') return true;
      }
    }
    return false;
  }

  private findSpawnPositionOutsideBuilding(b: Building): { x: number; y: number } {
    const cx = b.tileX + b.size * 0.5;
    const cy = b.tileY + b.size * 0.5;
    const prefX = b.rallyX ?? cx + (b.team === 'player' ? 1 : -1);
    const prefY = b.rallyY ?? cy + (b.team === 'player' ? -1 : 1);

    // Gather all perimeter tiles strictly outside the building footprint
    const candidates: { x: number; y: number; d: number }[] = [];
    for (let ring = 1; ring <= 2; ring++) {
      for (let ty = b.tileY - ring; ty < b.tileY + b.size + ring; ty++) {
        for (let tx = b.tileX - ring; tx < b.tileX + b.size + ring; tx++) {
          const inside =
            tx >= b.tileX && tx < b.tileX + b.size && ty >= b.tileY && ty < b.tileY + b.size;
          if (inside) continue;
          if (tx < 1 || ty < 1 || tx >= this.mapSize - 1 || ty >= this.mapSize - 1) continue;
          if (!this.tiles[ty][tx].walkable) continue;
          const blocked = this.buildings.some(
            (bl) =>
              bl.type !== 'farm' &&
              !(bl.type === 'wall' && bl.attachment === 'gate' && bl.team === b.team && bl.gateOpen) &&
              tx >= bl.tileX &&
              tx < bl.tileX + bl.size &&
              ty >= bl.tileY &&
              ty < bl.tileY + bl.size
          );
          if (blocked) continue;
          const px = tx + 0.5;
          const py = ty + 0.5;
          candidates.push({ x: px, y: py, d: Math.hypot(px - prefX, py - prefY) + (ring - 1) * 3 });
        }
      }
      if (candidates.length > 0) break;
    }

    if (candidates.length > 0) {
      candidates.sort((a, c) => a.d - c.d);
      return { x: candidates[0].x, y: candidates[0].y };
    }
    return { x: clamp(cx + b.size * 0.65, 1.5, this.mapSize - 1.5), y: clamp(cy - b.size * 0.65, 1.5, this.mapSize - 1.5) };
  }

  private canUnitStand(u: Unit, x: number, y: number): boolean {
    if (x < 1 || y < 1 || x >= this.mapSize - 1 || y >= this.mapSize - 1) return false;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.tiles[iy][ix].walkable) return false;

    for (const b of this.buildings) {
      if (!this.isBuildingSolidForUnit(b, u)) continue;
      if (!this.isPointInsideBuildingBox(b, x, y, 0)) continue;
      // Allow a unit currently inside the inset box to step smoothly outward to the nearest edge
      if (this.isPointInsideBuildingBox(b, u.x, u.y, 0)) {
        const bx = b.tileX + b.size * 0.5;
        const by = b.tileY + b.size * 0.5;
        if (Math.hypot(x - bx, y - by) > Math.hypot(u.x - bx, u.y - by)) {
          continue;
        }
      }
      return false;
    }
    return true;
  }

  private updateNeutralSites(dt: number): void {
    for (const site of this.neutralSites) {
      let pCount = 0;
      let eCount = 0;
      for (const u of this.units) {
        if (u.garrisonedInId || u.type === 'worker') continue;
        if (Math.hypot(u.x - site.x, u.y - site.y) <= 3.6) {
          if (u.team === 'player') pCount++;
          else eCount++;
        }
      }
      if (pCount > eCount) {
        site.progress = Math.min(100, site.progress + (pCount - eCount) * 14 * dt);
      } else if (eCount > pCount) {
        site.progress = Math.max(-100, site.progress - (eCount - pCount) * 14 * dt);
      }
      const prevOwner = site.owner;
      if (site.progress >= 100) site.owner = 'player';
      else if (site.progress <= -100) site.owner = 'enemy';
      else if (Math.abs(site.progress) < 20) site.owner = 'neutral';

      if (prevOwner !== site.owner && site.owner !== 'neutral') {
        sfx.capture();
        this.pushAttackPing(site.x, site.y, 'capture', false);
        if (site.owner === 'player') {
          this.alert(
            site.kind === 'merc_camp'
              ? `سيطرت على ${site.name.ar} (جنود مجانيون)!`
              : `سيطرت على ${site.name.ar} (ذهب وحجر مستمر)!`,
            site.kind === 'merc_camp'
              ? `Captured ${site.name.en} (free mercenaries)!`
              : `Captured ${site.name.en} (Gold & Stone income)!`
          );
        } else {
          this.alert(`استولى العدو على ${site.name.ar}!`, `Enemy captured ${site.name.en}!`);
        }
      }

      if (site.owner !== 'neutral') {
        const ownerTeam = site.owner;
        if (site.kind === 'ancient_mine') {
          const ts = this.teams[ownerTeam];
          ts.resources.gold += 2.2 * dt;
          ts.resources.stone += 1.2 * dt;
        } else if (site.kind === 'merc_camp') {
          site.spawnTimer -= dt;
          if (site.spawnTimer <= 0) {
            site.spawnTimer = 24;
            const ts = this.teams[ownerTeam];
            if (ts.population + 1 <= ts.popCap) {
              const mercPool: UnitType[] = ['light_cavalry', 'crossbowman', 'heavy_infantry'];
              const pick = mercPool[Math.floor((this.time + site.id) % mercPool.length)];
              const safe = this.findSafeSpawnTile(site.x + 1.2, site.y + 1.2, ownerTeam);
              const merc = this.spawnUnit(ownerTeam, pick, safe.x, safe.y);
              merc.stance = 'aggressive';
              this.spawnRing(merc.x, merc.y, '#fbbf24', 1.2);
              if (ownerTeam === 'player') {
                this.spawnFloatingText(merc.x, merc.y, '+1', '#fde047');
                this.alert(`وصلت كتيبة مرتزقة من ${site.name.ar}!`, `Mercenary reinforced from ${site.name.en}!`);
              }
            }
          }
        }
      }
    }
  }

  // === HUMAN-LIKE STRATEGIC & TACTICAL AI COMMANDER ===
  private getAIBrain(faction: FactionId, start: { x: number; y: number }) {
    let brain = this.aiBrains.get(faction);
    if (!brain) {
      const firstDelay =
        this.aiPersonality === 'rusher'
          ? 24
          : this.aiPersonality === 'defender'
          ? 65
          : this.aiPersonality === 'boomer'
          ? 62
          : this.aiAggression === 'aggressive'
          ? 30
          : this.difficulty === 'easy'
          ? 64
          : this.difficulty === 'hard'
          ? 34
          : 46;
      brain = {
        strategy: this.aiPersonality === 'boomer' ? 'eco_boom' : this.aiPersonality === 'rusher' ? 'early_raid' : 'army_mass',
        phase: 'building',
        rallyX: clamp(start.x + (start.x < this.mapSize / 2 ? 7 : -7), 3, this.mapSize - 3),
        rallyY: clamp(start.y + (start.y < this.mapSize / 2 ? 7 : -7), 3, this.mapSize - 3),
        lastThreatTime: -99,
        nextAssaultAt: this.time + firstDelay,
        nextRaidAt: this.time + (this.aiPersonality === 'rusher' ? 22 : 38),
        nextScoutAt: 0,
        raidUnitIds: [],
        assaultUnitIds: [],
        intel: {
          enemyInfantry: 0,
          enemyCavalry: 0,
          enemyRanged: 0,
          enemySiege: 0,
          enemyPower: 0,
          enemyTowers: 0,
          enemyWalled: false,
          exposedWorkers: null,
          forwardEnemyArmy: null,
        },
      };
      this.aiBrains.set(faction, brain);
    }
    return brain;
  }

  private evaluateAIUnitPower(u: Unit): number {
    if (u.hp <= 0 || u.garrisonedInId) return 0;
    const def = UNITS[u.type];
    if (u.type === 'worker') return 1.5;
    if (u.type === 'scout') return 4;
    if (u.type === 'medic' || u.type === 'monk') return 6;
    if (u.type === 'trade_cart') return 0;
    const hpRatio = clamp(u.hp / Math.max(1, u.maxHp), 0.2, 1);
    const stats = this.getUnitEffectiveStats(u);
    const vetMult = 1 + (u.vetRank || 0) * 0.14 + (u.isGeneral ? 0.55 : 0);
    const baseScore =
      (stats.attack * 1.35 + u.maxHp * 0.08 + stats.armor * 2.2 + (def.pierceArmor || 0) * 1.6 + (stats.range > 2 ? 5 : 0)) *
      hpRatio *
      vetMult;
    return Math.max(6, Math.round(baseScore));
  }

  private computeAIRallyPoint(faction: FactionId, team: Team, tc: Building): { x: number; y: number } {
    const cx = tc.tileX + tc.size * 0.5;
    const cy = tc.tileY + tc.size * 0.5;
    const oppTC =
      this.buildings.find((b) => b.team !== team && (b.type === 'town_center' || b.type === 'keep')) ||
      this.buildings.find((b) => b.team !== team);
    const targetX = oppTC ? oppTC.tileX + oppTC.size * 0.5 : this.mapSize * 0.5;
    const targetY = oppTC ? oppTC.tileY + oppTC.size * 0.5 : this.mapSize * 0.5;
    const dx = targetX - cx;
    const dy = targetY - cy;
    const d = Math.hypot(dx, dy) || 1;
    const rawX = clamp(cx + (dx / d) * 8.2, 3, this.mapSize - 3);
    const rawY = clamp(cy + (dy / d) * 8.2, 3, this.mapSize - 3);
    const safe = this.findSafeSpawnTile(rawX, rawY, team);

    // Sync military production building rally points to staging zone
    for (const b of this.buildings) {
      if (this.getEntityFaction(b) !== faction || !b.built) continue;
      if (
        b.type === 'barracks' ||
        b.type === 'archery_range' ||
        b.type === 'stable' ||
        b.type === 'siege_workshop' ||
        b.type === 'generals_hall' ||
        b.type === 'healing_center'
      ) {
        b.rallyX = safe.x;
        b.rallyY = safe.y;
      }
    }
    return safe;
  }

  private updateAIIntel(
    team: Team,
    brain: AIBrainState,
    myUnits: Unit[],
    myBuildings: Building[]
  ): void {
    const isVisibleToAI = (x: number, y: number): boolean => {
      if (this.difficulty === 'hard') return true;
      for (const u of myUnits) {
        if (u.hp <= 0 || u.garrisonedInId) continue;
        const sight = (UNITS[u.type].sight || 6) + 5;
        if (Math.hypot(u.x - x, u.y - y) <= sight) return true;
      }
      for (const b of myBuildings) {
        if (b.hp <= 0) continue;
        const bx = b.tileX + b.size * 0.5;
        const by = b.tileY + b.size * 0.5;
        if (Math.hypot(bx - x, by - y) <= 13) return true;
      }
      return false;
    };

    const oppUnits = this.units.filter((u) => u.team !== team && u.hp > 0 && !u.garrisonedInId);
    const oppBuildings = this.buildings.filter((b) => b.team !== team && b.hp > 0);

    const mainB =
      oppBuildings.find((b) => b.type === 'wonder' && b.built) ||
      oppBuildings.find((b) => b.type === 'keep') ||
      oppBuildings.find((b) => b.type === 'town_center') ||
      oppBuildings[0];
    brain.intel.mainEnemyBId = mainB?.id;
    const mainX = mainB ? mainB.tileX + mainB.size * 0.5 : team === 'enemy' ? this.playerStart.x : this.enemyStart.x;
    const mainY = mainB ? mainB.tileY + mainB.size * 0.5 : team === 'enemy' ? this.playerStart.y : this.enemyStart.y;

    let inf = 0;
    let cav = 0;
    let rng = 0;
    let siege = 0;
    let power = 0;
    const exposedWorkersList: Unit[] = [];
    const forwardCombatList: Unit[] = [];

    for (const eu of oppUnits) {
      if (!isVisibleToAI(eu.x, eu.y)) continue;
      const cat = UNITS[eu.type].category;
      if (eu.type === 'worker') {
        const nearTowerOrTC = oppBuildings.some(
          (b) =>
            (b.type === 'town_center' || b.type === 'keep' || b.type === 'guard_tower' || b.type === 'cannon_tower') &&
            Math.hypot(b.tileX + b.size * 0.5 - eu.x, b.tileY + b.size * 0.5 - eu.y) <= 9.5
        );
        if (!nearTowerOrTC) exposedWorkersList.push(eu);
        continue;
      }
      power += this.evaluateAIUnitPower(eu);
      if (cat === 'cavalry') cav++;
      else if (cat === 'ranged') rng++;
      else if (cat === 'siege') siege++;
      else if (cat === 'infantry') inf++;

      if (Math.hypot(eu.x - mainX, eu.y - mainY) > 10.5) {
        forwardCombatList.push(eu);
      }
    }

    let towers = 0;
    let walls = 0;
    let bestFwdB: Building | undefined;
    let bestFwdDist = Infinity;
    for (const eb of oppBuildings) {
      const bx = eb.tileX + eb.size * 0.5;
      const by = eb.tileY + eb.size * 0.5;
      if (!isVisibleToAI(bx, by)) continue;
      if (eb.type === 'guard_tower' || eb.type === 'cannon_tower' || eb.type === 'watchtower' || eb.type === 'keep') towers++;
      if (eb.type === 'wall') walls++;
      const distFromMain = Math.hypot(bx - mainX, by - mainY);
      if (distFromMain > 7.5 && eb.type !== 'wall' && eb.type !== 'farm' && eb.type !== 'house') {
        const dRally = Math.hypot(bx - brain.rallyX, by - brain.rallyY);
        if (dRally < bestFwdDist) {
          bestFwdDist = dRally;
          bestFwdB = eb;
        }
      }
    }

    brain.intel.enemyInfantry = inf;
    brain.intel.enemyCavalry = cav;
    brain.intel.enemyRanged = rng;
    brain.intel.enemySiege = siege;
    brain.intel.enemyPower = power;
    brain.intel.enemyTowers = towers;
    brain.intel.enemyWalled = walls >= 4;
    brain.intel.forwardEnemyBId = bestFwdB?.id;

    if (exposedWorkersList.length >= 2) {
      const wx = exposedWorkersList.reduce((s, w) => s + w.x, 0) / exposedWorkersList.length;
      const wy = exposedWorkersList.reduce((s, w) => s + w.y, 0) / exposedWorkersList.length;
      brain.intel.exposedWorkers = { x: wx, y: wy, count: exposedWorkersList.length };
    } else {
      brain.intel.exposedWorkers = null;
    }

    if (forwardCombatList.length >= 3) {
      const fx = forwardCombatList.reduce((s, u) => s + u.x, 0) / forwardCombatList.length;
      const fy = forwardCombatList.reduce((s, u) => s + u.y, 0) / forwardCombatList.length;
      const fPow = forwardCombatList.reduce((s, u) => s + this.evaluateAIUnitPower(u), 0);
      brain.intel.forwardEnemyArmy = { x: fx, y: fy, power: fPow };
    } else {
      brain.intel.forwardEnemyArmy = null;
    }
  }

  private runFactionAI(faction: FactionId): void {
    const team = this.getFactionTeam(faction);
    const ts = this.getFactionState(faction);
    const start = this.getFactionStart(faction);
    const tc = this.buildings.find((b) => this.getEntityFaction(b) === faction && b.type === 'town_center' && b.built);
    if (!tc) return;

    const brain = this.getAIBrain(faction, start);
    const myUnits = this.units.filter((u) => this.getEntityFaction(u) === faction && u.hp > 0);
    const myBuildings = this.buildings.filter((b) => this.getEntityFaction(b) === faction && b.hp > 0);
    const workers = myUnits.filter((u) => u.type === 'worker');

    // Update staging rally point & battlefield intel
    const rally = this.computeAIRallyPoint(faction, team, tc);
    brain.rallyX = rally.x;
    brain.rallyY = rally.y;
    this.updateAIIntel(team, brain, myUnits, myBuildings);

    // 1. Base Defense & Town Bell management FIRST (highest human priority!)
    const baseThreat = this.aiManageBaseDefense(faction, team, tc, brain, myUnits, myBuildings);

    // 2. Smart Economy & Repairing & Building Placement
    this.aiManageEconomyAndBuild(faction, team, ts, tc, brain, workers, myBuildings, baseThreat > 0);

    // 3. Advance Age & Research Techs
    if (!ts.advancingToAge && ts.age < 4) {
      this.advanceAge(faction);
    }
    for (const b of myBuildings) {
      if (!b.built || b.queue.length > 0) continue;
      const bDef = BUILDINGS[b.type];
      if (bDef.techs) {
        for (const tid of bDef.techs) {
          const tDef = TECHS[tid];
          if (tDef.civOnly && tDef.civOnly !== ts.civId) continue;
          if (!ts.techs.includes(tid) && ts.age >= tDef.ageReq) {
            if (this.researchTech(faction, b.id, tid)) break;
          }
        }
      }
    }

    // 4. Recruit Counter-Army, Siege, Medics, Monks, Generals
    this.aiRecruitSmartArmy(faction, ts, brain, myUnits, myBuildings);

    // 5. Scouting & Relic Recovery
    this.aiManageScoutAndMonks(faction, team, brain, myUnits, myBuildings, start);

    // 6. Strategic Army Planning (Rallying, Raiding, Retreating, Coordinated Combined-Arms Assault)
    this.aiManageArmyStrategy(faction, team, ts, brain, myUnits, myBuildings, start, baseThreat > 0);
  }

  private aiManageBaseDefense(
    faction: FactionId,
    team: Team,
    tc: Building,
    brain: AIBrainState,
    myUnits: Unit[],
    myBuildings: Building[]
  ): number {
    const tcX = tc.tileX + tc.size * 0.5;
    const tcY = tc.tileY + tc.size * 0.5;

    // Detect all hostile combat units threatening any AI building or worker
    const threats: Unit[] = [];
    let workerThreatNear = false;
    for (const eu of this.units) {
      if (eu.team === team || eu.hp <= 0 || eu.garrisonedInId || eu.type === 'worker') continue;
      let nearAsset = false;
      let nearWorker = false;
      for (const b of myBuildings) {
        if (Math.hypot(b.tileX + b.size * 0.5 - eu.x, b.tileY + b.size * 0.5 - eu.y) <= 17) {
          nearAsset = true;
          if (b.type === 'town_center' && Math.hypot(tcX - eu.x, tcY - eu.y) <= 12) nearWorker = true;
          break;
        }
      }
      if (!nearAsset) {
        for (const w of myUnits) {
          if (w.type !== 'worker' || w.garrisonedInId) continue;
          if (Math.hypot(w.x - eu.x, w.y - eu.y) <= 11) {
            nearAsset = true;
            nearWorker = true;
            break;
          }
        }
      }
      if (nearAsset) {
        threats.push(eu);
        if (nearWorker) workerThreatNear = true;
      }
    }

    const threatPower = threats.reduce((s, t) => s + this.evaluateAIUnitPower(t), 0);

    // Smart Town Bell: shelter exposed workers under attack, release once area is clear
    if (workerThreatNear && threatPower >= 16) {
      brain.lastThreatTime = this.time;
      if (!tc.bellActive) {
        this.toggleTownBell(tc.id, faction);
      }
    } else if (threats.length === 0 && tc.bellActive && this.time - brain.lastThreatTime > 4.5) {
      this.toggleTownBell(tc.id, faction);
    }

    if (threats.length === 0) {
      if (brain.phase === 'defending') brain.phase = 'rallying';
      return 0;
    }

    brain.lastThreatTime = this.time;
    brain.phase = 'defending';
    brain.strategy = 'base_defense';

    const cx = threats.reduce((s, t) => s + t.x, 0) / threats.length;
    const cy = threats.reduce((s, t) => s + t.y, 0) / threats.length;

    const raidSet = new Set(brain.raidUnitIds);
    const assaultSet = new Set(brain.assaultUnitIds);
    const homeDefenders = myUnits.filter(
      (u) =>
        u.type !== 'worker' &&
        u.type !== 'scout' &&
        u.type !== 'medic' &&
        u.type !== 'monk' &&
        u.type !== 'trade_cart' &&
        !u.garrisonedInId &&
        !raidSet.has(u.id) &&
        !assaultSet.has(u.id)
    );
    const homePower = homeDefenders.reduce((s, u) => s + this.evaluateAIUnitPower(u), 0);

    // Recall field squads if home defense isn't strong enough to repel the invasion!
    const defenders = [...homeDefenders];
    if (homePower < threatPower * 1.15) {
      for (const u of myUnits) {
        if (
          u.type !== 'worker' &&
          u.type !== 'scout' &&
          u.type !== 'medic' &&
          u.type !== 'monk' &&
          u.type !== 'trade_cart' &&
          !u.garrisonedInId &&
          (raidSet.has(u.id) || assaultSet.has(u.id))
        ) {
          defenders.push(u);
          raidSet.delete(u.id);
          assaultSet.delete(u.id);
        }
      }
      brain.raidUnitIds = Array.from(raidSet);
      brain.assaultUnitIds = Array.from(assaultSet);
    }

    // Spread defenders smartly across the closest/countered threats (never pile all 10 onto 1 decoy)
    defenders.forEach((d, idx) => {
      let picked = threats[idx % threats.length];
      if (d.type === 'spearman' || d.type === 'camel_lancer') {
        const cavThreat = threats.find((t) => UNITS[t.type].category === 'cavalry');
        if (cavThreat) picked = cavThreat;
      } else if (UNITS[d.type].category === 'cavalry') {
        const softThreat = threats.find((t) => UNITS[t.type].category === 'ranged' || UNITS[t.type].category === 'siege');
        if (softThreat) picked = softThreat;
      }
      d.stance = 'aggressive';
      d.retreating = false;
      d.syncMarch = false;
      d.anchorX = cx;
      d.anchorY = cy;
      d.attackMoveX = picked.x;
      d.attackMoveY = picked.y;
      d.targetX = picked.x;
      d.targetY = picked.y;
      d.targetEntityKind = 'unit';
      d.targetEntityId = picked.id;
    });

    // Bring idle medics near defending troops
    for (const med of myUnits) {
      if (med.type === 'medic' && !med.garrisonedInId && !assaultSet.has(med.id)) {
        med.targetX = cx;
        med.targetY = cy;
      }
    }

    return threatPower;
  }

  private aiManageEconomyAndBuild(
    faction: FactionId,
    team: Team,
    ts: TeamState,
    tc: Building,
    brain: AIBrainState,
    workers: Unit[],
    myBuildings: Building[],
    baseUnderAttack: boolean
  ): void {
    const start = this.getFactionStart(faction);
    const personality = this.aiPersonality;

    // Prioritize unfinished buildings first, then damaged critical structures (when safe!)
    const unbuilt = myBuildings.find((b) => !b.built);
    const damaged = !baseUnderAttack
      ? myBuildings.find(
          (b) =>
            b.built &&
            b.hp < b.maxHp * 0.82 &&
            (b.type === 'town_center' || b.type === 'keep' || b.type === 'guard_tower' || b.type === 'cannon_tower')
        )
      : undefined;
    const buildJob = unbuilt || damaged;
    let assignedBuilders = buildJob ? workers.filter((w) => !w.garrisonedInId && w.buildTargetId === buildJob.id).length : 0;

    // Compute desired resource ratios based on current shortages & AI personality
    const needScores: Record<ResourceType, number> = {
      food: (ts.resources.food < 180 ? 3 : 1.5) + (workers.length < 10 ? 1 : 0),
      wood: (ts.resources.wood < 180 ? 3 : 1.4) + (personality === 'siege_master' ? 0.6 : 0),
      gold: (ts.resources.gold < 160 ? 2.4 : 1.2) + (ts.age >= 2 ? 1.0 : 0),
      stone: (ts.resources.stone < 120 ? 1.5 : 0.7) + (personality === 'defender' ? 1.2 : 0),
    };

    const currentCounts: Record<ResourceType, number> = { food: 0, wood: 0, stone: 0, gold: 0 };
    for (const w of workers) {
      if (w.garrisonedInId || w.bellTargetBuildingId) continue;
      const role = this.getWorkerAssignedResource(w);
      if (role !== 'idle' && role !== 'builder') currentCounts[role]++;
    }

    for (const w of workers) {
      if (w.garrisonedInId || w.bellTargetBuildingId) continue;
      if (!w.buildTargetId && buildJob && assignedBuilders < 2) {
        w.buildTargetId = buildJob.id;
        w.targetEntityId = undefined;
        w.targetEntityKind = undefined;
        assignedBuilders++;
        continue;
      }
      if (!w.buildTargetId && !w.targetEntityId && w.targetX === undefined) {
        const totalWorking = Math.max(1, currentCounts.food + currentCounts.wood + currentCounts.gold + currentCounts.stone);
        const totalWeight = needScores.food + needScores.wood + needScores.gold + needScores.stone;
        const order = (['food', 'wood', 'gold', 'stone'] as ResourceType[]).sort((a, b) => {
          const defA = (needScores[a] / totalWeight) * (totalWorking + 1) - currentCounts[a];
          const defB = (needScores[b] / totalWeight) * (totalWorking + 1) - currentCounts[b];
          return defB - defA;
        });

        let assigned = false;
        for (const res of order) {
          if (res === 'food') {
            const sh = this.sheep.find((s) => s.owner === team && s.food > 0 && Math.hypot(s.x - tc.tileX, s.y - tc.tileY) < 16);
            if (sh) {
              w.targetEntityId = sh.id;
              w.targetEntityKind = 'resource';
              currentCounts.food++;
              assigned = true;
              break;
            }
          }
          const n = this.findNearestResourceNode(w.x, w.y, res);
          if (n) {
            w.targetEntityId = n.id;
            w.targetEntityKind = 'resource';
            currentCounts[res]++;
            assigned = true;
            break;
          }
        }
        if (!assigned && order.includes('food')) {
          // Fallback to any resource
          const anyNode = this.resources.find((r) => r.amount > 0);
          if (anyNode) {
            w.targetEntityId = anyNode.id;
            w.targetEntityKind = 'resource';
          }
        }
      }
    }

    // Build houses proactively before getting population-blocked
    if (ts.population >= ts.popCap - 3 && ts.popCap < this.matchRules.popCap && !myBuildings.some((b) => !b.built && b.type === 'house')) {
      this.aiSmartPlaceBuilding(faction, 'house', brain);
    }

    // Train villagers up to strong human-like economy size
    const baseDesiredWorkers = this.difficulty === 'easy' ? 8 : this.difficulty === 'hard' ? 16 : 12;
    const desiredWorkers =
      personality === 'boomer' ? baseDesiredWorkers + 4 : personality === 'rusher' ? Math.max(8, baseDesiredWorkers - 2) : baseDesiredWorkers;
    if (workers.length < desiredWorkers && tc.queue.length < 2) {
      this.queueUnit(faction, tc.id, 'worker', true);
    }

    // Economic & Military build order (avoid starting more buildings if 2+ sites already unbuilt)
    if (myBuildings.filter((b) => !b.built).length >= 2) return;
    const countB = (t: BuildingType) => myBuildings.filter((b) => b.type === t).length;
    const nearFoodLeft = this.resources.some((r) => r.resource === 'food' && r.amount > 0 && Math.hypot(r.tileX - start.x, r.tileY - start.y) < 18);

    if (!nearFoodLeft && countB('farm') < Math.min(6, Math.ceil(workers.length * 0.45))) {
      this.aiSmartPlaceBuilding(faction, 'farm', brain);
    }

    if (personality === 'rusher') {
      if (countB('barracks') < 1) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (countB('lumber_mill') < 1) this.aiSmartPlaceBuilding(faction, 'lumber_mill', brain);
      else if (countB('mill') < 1) this.aiSmartPlaceBuilding(faction, 'mill', brain);
      else if (countB('barracks') < 2) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (ts.age >= 2 && countB('stable') < 1) this.aiSmartPlaceBuilding(faction, 'stable', brain);
      else if (ts.age >= 2 && countB('archery_range') < 1) this.aiSmartPlaceBuilding(faction, 'archery_range', brain);
      else if (ts.age >= 2 && countB('blacksmith') < 1) this.aiSmartPlaceBuilding(faction, 'blacksmith', brain);
      else if (ts.age >= 2 && countB('generals_hall') < 1) this.aiSmartPlaceBuilding(faction, 'generals_hall', brain);
      else if (ts.age >= 3 && countB('siege_workshop') < 1) this.aiSmartPlaceBuilding(faction, 'siege_workshop', brain);
    } else if (personality === 'defender') {
      if (countB('mill') < 1) this.aiSmartPlaceBuilding(faction, 'mill', brain);
      else if (countB('lumber_mill') < 1) this.aiSmartPlaceBuilding(faction, 'lumber_mill', brain);
      else if (countB('quarry') < 1 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'quarry', brain);
      else if (countB('barracks') < 1) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (countB('guard_tower') < 4 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'guard_tower', brain);
      else if (ts.age >= 2 && countB('archery_range') < 1) this.aiSmartPlaceBuilding(faction, 'archery_range', brain);
      else if (ts.age >= 2 && countB('blacksmith') < 1) this.aiSmartPlaceBuilding(faction, 'blacksmith', brain);
      else if (ts.age >= 3 && countB('healing_center') < 1) this.aiSmartPlaceBuilding(faction, 'healing_center', brain);
      else if (ts.age >= 3 && countB('siege_workshop') < 1) this.aiSmartPlaceBuilding(faction, 'siege_workshop', brain);
      else if (ts.age >= 4 && countB('cannon_tower') < 3) this.aiSmartPlaceBuilding(faction, 'cannon_tower', brain);
    } else if (personality === 'boomer') {
      if (countB('mill') < 1) this.aiSmartPlaceBuilding(faction, 'mill', brain);
      else if (countB('lumber_mill') < 1) this.aiSmartPlaceBuilding(faction, 'lumber_mill', brain);
      else if (countB('farm') < 4) this.aiSmartPlaceBuilding(faction, 'farm', brain);
      else if (countB('quarry') < 1 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'quarry', brain);
      else if (countB('gold_mine') < 1 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'gold_mine', brain);
      else if (countB('market') < 1 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'market', brain);
      else if (countB('barracks') < 1) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (ts.age >= 2 && countB('archery_range') < 1) this.aiSmartPlaceBuilding(faction, 'archery_range', brain);
      else if (ts.age >= 2 && countB('stable') < 1) this.aiSmartPlaceBuilding(faction, 'stable', brain);
      else if (ts.age >= 3 && countB('university') < 1) this.aiSmartPlaceBuilding(faction, 'university', brain);
      else if (ts.age >= 3 && countB('siege_workshop') < 1) this.aiSmartPlaceBuilding(faction, 'siege_workshop', brain);
      else if (ts.age >= 3 && countB('healing_center') < 1) this.aiSmartPlaceBuilding(faction, 'healing_center', brain);
    } else if (personality === 'siege_master') {
      if (countB('mill') < 1) this.aiSmartPlaceBuilding(faction, 'mill', brain);
      else if (countB('lumber_mill') < 1) this.aiSmartPlaceBuilding(faction, 'lumber_mill', brain);
      else if (countB('gold_mine') < 1 && ts.age >= 2) this.aiSmartPlaceBuilding(faction, 'gold_mine', brain);
      else if (countB('barracks') < 1) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (ts.age >= 2 && countB('blacksmith') < 1) this.aiSmartPlaceBuilding(faction, 'blacksmith', brain);
      else if (ts.age >= 2 && countB('archery_range') < 1) this.aiSmartPlaceBuilding(faction, 'archery_range', brain);
      else if (ts.age >= 3 && countB('siege_workshop') < 2) this.aiSmartPlaceBuilding(faction, 'siege_workshop', brain);
      else if (ts.age >= 3 && countB('university') < 1) this.aiSmartPlaceBuilding(faction, 'university', brain);
      else if (ts.age >= 3 && countB('generals_hall') < 1) this.aiSmartPlaceBuilding(faction, 'generals_hall', brain);
    } else {
      if (countB('mill') < 1) this.aiSmartPlaceBuilding(faction, 'mill', brain);
      else if (countB('lumber_mill') < 1) this.aiSmartPlaceBuilding(faction, 'lumber_mill', brain);
      else if (ts.age >= 1 && countB('farm') < 2) this.aiSmartPlaceBuilding(faction, 'farm', brain);
      else if (countB('barracks') < 1) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (ts.age >= 2 && countB('blacksmith') < 1) this.aiSmartPlaceBuilding(faction, 'blacksmith', brain);
      else if (ts.age >= 2 && countB('archery_range') < 1) this.aiSmartPlaceBuilding(faction, 'archery_range', brain);
      else if (ts.age >= 2 && countB('stable') < 1) this.aiSmartPlaceBuilding(faction, 'stable', brain);
      else if (ts.age >= 2 && countB('generals_hall') < 1) this.aiSmartPlaceBuilding(faction, 'generals_hall', brain);
      else if (ts.age >= 2 && countB('guard_tower') < 2) this.aiSmartPlaceBuilding(faction, 'guard_tower', brain);
      else if (ts.age >= 2 && countB('quarry') < 1) this.aiSmartPlaceBuilding(faction, 'quarry', brain);
      else if (ts.age >= 2 && countB('gold_mine') < 1) this.aiSmartPlaceBuilding(faction, 'gold_mine', brain);
      else if (ts.age >= 3 && countB('siege_workshop') < 1) this.aiSmartPlaceBuilding(faction, 'siege_workshop', brain);
      else if (ts.age >= 3 && countB('university') < 1) this.aiSmartPlaceBuilding(faction, 'university', brain);
      else if (ts.age >= 3 && countB('healing_center') < 1) this.aiSmartPlaceBuilding(faction, 'healing_center', brain);
      else if (ts.age >= 3 && countB('barracks') < 2) this.aiSmartPlaceBuilding(faction, 'barracks', brain);
      else if (ts.age >= 4 && countB('cannon_tower') < 1) this.aiSmartPlaceBuilding(faction, 'cannon_tower', brain);
    }

    // Attach wall defenses & expand defensive front walls
    const bareWall = myBuildings.find((b) => b.type === 'wall' && !b.attachment && b.built);
    if (bareWall) {
      if (ts.age >= 3) this.attachToWall(faction, bareWall.id, 'boiling_oil');
      else if (ts.age >= 2) this.attachToWall(faction, bareWall.id, 'wall_ballista');
      else this.attachToWall(faction, bareWall.id, 'arrow_slit');
    }
    const wallTarget = this.aiPersonality === 'defender' ? 16 : 8;
    if (ts.age >= 2 && countB('wall') < wallTarget && ts.resources.stone >= 70) {
      const dirX = start.x < this.mapSize / 2 ? 5 : -5;
      const dirY = start.y < this.mapSize / 2 ? 5 : -5;
      const wx = Math.floor(start.x + dirX);
      const wy = Math.floor(start.y + dirY);
      for (let i = -2; i <= 2; i++) {
        if (this.canPlaceBuilding(faction, 'wall', wx + i, wy)) {
          if (this.startBuild(faction, 'wall', wx + i, wy) && i === 0) {
            const placedWall = this.getBuildingAtTile(wx + i, wy);
            if (placedWall && placedWall.type === 'wall' && this.getEntityFaction(placedWall) === faction) {
              this.attachToWall(faction, placedWall.id, 'gate');
            }
          }
          break;
        }
      }
    }
  }

  private aiSmartPlaceBuilding(
    faction: FactionId,
    type: BuildingType,
    brain: AIBrainState
  ): void {
    const base = this.getFactionStart(faction);

    // 1. Place resource drop-offs near actual matching resource nodes!
    const resMap: Partial<Record<BuildingType, ResourceType>> = {
      lumber_mill: 'wood',
      gold_mine: 'gold',
      quarry: 'stone',
      mill: 'food',
    };
    const matchRes = resMap[type];
    if (matchRes) {
      const node = this.findNearestResourceNode(base.x, base.y, matchRes);
      if (node) {
        for (let r = 1; r <= 4; r++) {
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            const tx = Math.floor(node.tileX + Math.cos(ang) * r);
            const ty = Math.floor(node.tileY + Math.sin(ang) * r);
            if (this.canPlaceBuilding(faction, type, tx, ty)) {
              this.startBuild(faction, type, tx, ty);
              return;
            }
          }
        }
      }
    }

    // 2. Place defensive towers along forward approach toward enemy/rally point
    if (type === 'guard_tower' || type === 'cannon_tower' || type === 'watchtower' || type === 'keep') {
      const dx = brain.rallyX - base.x;
      const dy = brain.rallyY - base.y;
      const baseAng = Math.atan2(dy, dx);
      for (let i = 0; i < 14; i++) {
        const ang = baseAng + (Math.random() - 0.5) * 1.45;
        const r = 4.5 + Math.random() * 5.0;
        const tx = Math.floor(base.x + Math.cos(ang) * r);
        const ty = Math.floor(base.y + Math.sin(ang) * r);
        if (this.canPlaceBuilding(faction, type, tx, ty)) {
          this.startBuild(faction, type, tx, ty);
          return;
        }
      }
    }

    // 3. Place farms tightly around TC or Mill
    if (type === 'farm') {
      const mill = this.buildings.find((b) => this.getEntityFaction(b) === faction && (b.type === 'mill' || b.type === 'town_center') && b.built);
      const anchorX = mill ? mill.tileX + mill.size * 0.5 : base.x;
      const anchorY = mill ? mill.tileY + mill.size * 0.5 : base.y;
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 2.5 + Math.random() * 3.5;
        const tx = Math.floor(anchorX + Math.cos(ang) * r);
        const ty = Math.floor(anchorY + Math.sin(ang) * r);
        if (this.canPlaceBuilding(faction, type, tx, ty)) {
          this.startBuild(faction, type, tx, ty);
          return;
        }
      }
    }

    this.aiTryBuildFor(faction, type, 3, 8);
  }

  private aiRecruitSmartArmy(
    faction: FactionId,
    ts: TeamState,
    brain: AIBrainState,
    myUnits: Unit[],
    myBuildings: Building[]
  ): void {
    // Enable human-like unit micro behaviors on AI troops
    const smartMicro = this.difficulty !== 'easy';
    for (const u of myUnits) {
      if (u.type === 'worker' || u.type === 'trade_cart') continue;
      if (smartMicro && !u.counterTargeting) u.counterTargeting = true;
      if (smartMicro && (UNITS[u.type].category === 'ranged' || u.type === 'mangudai') && !u.autoKite) {
        u.autoKite = true;
      }
      if (this.difficulty === 'hard' && UNITS[u.type].category === 'cavalry' && !u.autoRetreat) {
        u.autoRetreat = true;
      }
    }

    // Recruit generals fairly
    const hall = myBuildings.find((b) => b.type === 'generals_hall' && b.built);
    if (hall && hall.queue.length === 0 && ts.recruitedGenerals.length < 2) {
      const avail = GENERAL_LIST.find((g) => !ts.recruitedGenerals.includes(g) && ts.age >= GENERALS[g].ageReq);
      if (avail) this.queueGeneral(faction, hall.id, avail);
    }

    const combatArmy = myUnits.filter((u) => u.type !== 'worker' && u.type !== 'trade_cart');
    const capArmy = this.difficulty === 'easy' ? 14 : this.difficulty === 'hard' ? 32 : 22;
    if (combatArmy.length >= capArmy) return;

    const intel = brain.intel;
    const totalOpp = Math.max(1, intel.enemyInfantry + intel.enemyCavalry + intel.enemyRanged + intel.enemySiege);
    const oppCavRatio = intel.enemyCavalry / totalOpp;
    const oppRngRatio = intel.enemyRanged / totalOpp;
    const oppInfRatio = intel.enemyInfantry / totalOpp;
    const uniqueUnit = CIVILIZATIONS[ts.civId].uniqueUnit;

    const mySiegeCount = combatArmy.filter((u) => UNITS[u.type].category === 'siege').length;
    const myScoutCount = combatArmy.filter((u) => u.type === 'scout').length;

    // Maintain 1 Scout from Stable in early/mid game for real map recon
    const stables = myBuildings.filter((b) => b.type === 'stable' && b.built && b.queue.length < 2);
    if (myScoutCount === 0 && stables.length > 0 && ts.age <= 3) {
      this.queueUnit(faction, stables[0].id, 'scout', true);
    }

    // Counter-picking at Barracks
    for (const barracks of myBuildings.filter((b) => b.type === 'barracks' && b.built && b.queue.length < 2)) {
      let pick: UnitType = 'light_infantry';
      if (oppCavRatio >= 0.3) {
        pick = 'spearman';
      } else if (oppRngRatio >= 0.35 && ts.age >= 2) {
        pick = 'large_shield_bearer';
      } else if (ts.age >= 3 && UNITS[uniqueUnit].trainedAt === 'barracks') {
        pick = uniqueUnit;
      } else if (ts.age >= 2) {
        pick = Math.random() > 0.3 ? 'heavy_infantry' : 'spearman';
      } else {
        pick = Math.random() > 0.45 ? 'spearman' : 'light_infantry';
      }
      this.queueUnit(faction, barracks.id, pick, true);
    }

    // Counter-picking at Archery Range
    for (const range of myBuildings.filter((b) => b.type === 'archery_range' && b.built && b.queue.length < 2)) {
      let pick: UnitType = 'archer';
      if (ts.age >= 3 && UNITS[uniqueUnit].trainedAt === 'archery_range' && Math.random() > 0.25) {
        pick = uniqueUnit;
      } else if (ts.age >= 3 && (oppInfRatio >= 0.35 || Math.random() > 0.35)) {
        pick = 'crossbowman';
      }
      this.queueUnit(faction, range.id, pick, true);
    }

    // Counter-picking at Stable
    for (const stable of stables) {
      let pick: UnitType = 'light_cavalry';
      if (ts.age >= 3 && UNITS[uniqueUnit].trainedAt === 'stable' && Math.random() > 0.25) {
        pick = uniqueUnit;
      } else if (oppRngRatio >= 0.3) {
        pick = ts.age >= 3 ? 'heavy_cavalry' : 'light_cavalry';
      } else if (ts.age >= 3) {
        pick = Math.random() > 0.35 ? 'heavy_cavalry' : 'cavalry';
      } else {
        pick = Math.random() > 0.45 ? 'cavalry' : 'light_cavalry';
      }
      this.queueUnit(faction, stable.id, pick, true);
    }

    // Train Siege Engines deliberately when facing towers/walls or preparing Siege Master push
    const needsSiege =
      intel.enemyTowers > 0 ||
      intel.enemyWalled ||
      this.aiPersonality === 'siege_master' ||
      (ts.age >= 3 && combatArmy.length >= 9);
    const maxSiege = this.aiPersonality === 'siege_master' ? 5 : 3;
    if (needsSiege && mySiegeCount < maxSiege) {
      const siegeShop = myBuildings.find((b) => b.type === 'siege_workshop' && b.built && b.queue.length < 2);
      if (siegeShop) {
        const sPick: UnitType =
          intel.enemyWalled && ts.age >= 4 && mySiegeCount === 2
            ? 'siege_tower'
            : mySiegeCount % 2 === 0
            ? 'catapult'
            : 'battering_ram';
        this.queueUnit(faction, siegeShop.id, sPick, true);
      }
    }

    // Support Medics & Monks
    const heal = myBuildings.find((b) => b.type === 'healing_center' && b.built && b.queue.length < 1);
    if (heal) {
      const medCount = combatArmy.filter((u) => u.type === 'medic').length;
      const monkCount = combatArmy.filter((u) => u.type === 'monk').length;
      if (medCount < 2) {
        this.queueUnit(faction, heal.id, 'medic', true);
      } else if (monkCount < 1 && ts.age >= 3 && this.relics.some((r) => !r.buildingId)) {
        this.queueUnit(faction, heal.id, 'monk', true);
      }
    }
  }

  private aiManageScoutAndMonks(
    faction: FactionId,
    team: Team,
    brain: AIBrainState,
    myUnits: Unit[],
    myBuildings: Building[],
    start: { x: number; y: number }
  ): void {
    // 1. Scout reconnaissance waypoints (evades enemy towers/TC!)
    const scouts = myUnits.filter((u) => u.type === 'scout' && !u.garrisonedInId);
    for (const sc of scouts) {
      const nearDanger = this.buildings.some(
        (b) =>
          b.team !== team &&
          b.built &&
          BUILDINGS[b.type].attack &&
          Math.hypot(b.tileX + b.size * 0.5 - sc.x, b.tileY + b.size * 0.5 - sc.y) <= 9.2
      );
      if (nearDanger) {
        sc.targetEntityId = undefined;
        sc.targetEntityKind = undefined;
        sc.targetX = brain.rallyX;
        sc.targetY = brain.rallyY;
        sc.anchorX = brain.rallyX;
        sc.anchorY = brain.rallyY;
        continue;
      }

      if (this.time >= brain.nextScoutAt || (sc.targetX === undefined && !sc.targetEntityId)) {
        brain.nextScoutAt = this.time + 10;
        const points: { x: number; y: number }[] = [];
        for (const ns of this.neutralSites) points.push({ x: ns.x, y: ns.y });
        for (const f of this.fords) points.push({ x: f.x, y: f.y });
        const oppStart = team === 'enemy' ? this.playerStart : this.enemyStart;
        // Orbit around enemy flanks at safe distance (~13 tiles from enemy TC)
        const ang = (this.time * 0.18 + faction.length) % (Math.PI * 2);
        points.push({
          x: clamp(oppStart.x + Math.cos(ang) * 13, 3, this.mapSize - 3),
          y: clamp(oppStart.y + Math.sin(ang) * 13, 3, this.mapSize - 3),
        });
        points.push({ x: this.mapSize * 0.5, y: this.mapSize * 0.5 });
        const pick = points[Math.floor((this.time / 10 + sc.id) % points.length)] || { x: start.x, y: start.y };
        const safe = this.findSafeSpawnTile(pick.x, pick.y, team);
        sc.stance = 'defend';
        sc.targetX = safe.x;
        sc.targetY = safe.y;
        sc.anchorX = safe.x;
        sc.anchorY = safe.y;
      }
    }

    // 2. Monks collect unclaimed Relics when Healing Center is built
    const hasMonastery = myBuildings.some((b) => b.type === 'healing_center' && b.built);
    if (hasMonastery) {
      const freeRelic = this.relics.find((r) => !r.holderUnitId && !r.buildingId);
      if (freeRelic) {
        const idleMonk = myUnits.find(
          (u) => u.type === 'monk' && !u.garrisonedInId && !u.carryingRelicId && u.targetX === undefined
        );
        if (idleMonk) {
          idleMonk.targetX = freeRelic.x;
          idleMonk.targetY = freeRelic.y;
        }
      }
    }
  }

  private aiManageArmyStrategy(
    faction: FactionId,
    team: Team,
    ts: TeamState,
    brain: AIBrainState,
    myUnits: Unit[],
    myBuildings: Building[],
    start: { x: number; y: number },
    baseUnderAttack: boolean
  ): void {
    // Trigger General active abilities when engaged in real combat!
    for (const u of myUnits) {
      if (!u.generalId || u.garrisonedInId || (u.abilityCooldown || 0) > 0) continue;
      let foesNear = 0;
      for (const eu of this.units) {
        if (eu.team !== team && eu.hp > 0 && !eu.garrisonedInId && Math.hypot(eu.x - u.x, eu.y - u.y) <= 7.2) {
          foesNear++;
          if (foesNear >= 2) break;
        }
      }
      if (foesNear >= 2) {
        this.activateGeneralAbility(u.id, faction);
      }
    }

    const combatPool = myUnits.filter(
      (u) =>
        u.type !== 'worker' &&
        u.type !== 'scout' &&
        u.type !== 'medic' &&
        u.type !== 'monk' &&
        u.type !== 'trade_cart' &&
        !u.garrisonedInId
    );
    const byId = new Map(combatPool.map((u) => [u.id, u]));

    // Prune dead units from active squads
    brain.assaultUnitIds = brain.assaultUnitIds.filter((id) => byId.has(id));
    brain.raidUnitIds = brain.raidUnitIds.filter((id) => byId.has(id));

    // A. Monitor active Assault Squad -> Tactical Retreat OR Dynamic Target Advancement
    if (brain.assaultUnitIds.length > 0 && !baseUnderAttack) {
      const squad = brain.assaultUnitIds.map((id) => byId.get(id)!);
      const sx = squad.reduce((s, u) => s + u.x, 0) / squad.length;
      const sy = squad.reduce((s, u) => s + u.y, 0) / squad.length;
      const localFriendPower = squad.reduce((s, u) => s + this.evaluateAIUnitPower(u), 0);

      let localEnemyPower = 0;
      for (const eu of this.units) {
        if (eu.team !== team && eu.hp > 0 && !eu.garrisonedInId && eu.type !== 'worker') {
          if (Math.hypot(eu.x - sx, eu.y - sy) <= 11.5) {
            localEnemyPower += this.evaluateAIUnitPower(eu);
          }
        }
      }
      let localTowerDanger = 0;
      for (const eb of this.buildings) {
        if (eb.team !== team && eb.hp > 0 && eb.built && BUILDINGS[eb.type].attack) {
          const bx = eb.tileX + eb.size * 0.5;
          const by = eb.tileY + eb.size * 0.5;
          if (Math.hypot(bx - sx, by - sy) <= (BUILDINGS[eb.type].range || 6) + 3) {
            localTowerDanger += eb.type === 'cannon_tower' ? 42 : eb.type === 'keep' ? 48 : 26;
          }
        }
      }
      const totalLocalDanger = localEnemyPower + localTowerDanger;
      const nearAlmostDeadMain = this.buildings.some(
        (b) =>
          b.team !== team &&
          (b.type === 'town_center' || b.type === 'keep') &&
          b.hp < b.maxHp * 0.25 &&
          Math.hypot(b.tileX + b.size * 0.5 - sx, b.tileY + b.size * 0.5 - sy) <= 10
      );

      // Tactical Retreat when outmatched or depleted instead of feeding!
      if (!nearAlmostDeadMain && (squad.length <= 3 || (totalLocalDanger > 25 && localFriendPower < totalLocalDanger * 0.52))) {
        brain.phase = 'regrouping';
        brain.nextAssaultAt = this.time + (this.difficulty === 'hard' ? 18 : 25);
        brain.assaultUnitIds = [];
        for (const u of squad) {
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.attackMoveX = undefined;
          u.attackMoveY = undefined;
          u.syncMarch = false;
          u.stance = 'defend';
          u.targetX = brain.rallyX + (Math.random() - 0.5) * 2.2;
          u.targetY = brain.rallyY + (Math.random() - 0.5) * 2.2;
          u.anchorX = brain.rallyX;
          u.anchorY = brain.rallyY;
        }
        // Pull back medics too
        for (const m of myUnits) {
          if (m.type === 'medic' && !m.garrisonedInId) {
            m.targetX = brain.rallyX;
            m.targetY = brain.rallyY;
          }
        }
      } else {
        // Check if current assault objective is cleared -> pick next logical target!
        const tx = brain.assaultTargetX ?? sx;
        const ty = brain.assaultTargetY ?? sy;
        const hostilesNearGoal =
          this.units.some((eu) => eu.team !== team && eu.hp > 0 && !eu.garrisonedInId && Math.hypot(eu.x - tx, eu.y - ty) <= 9) ||
          this.buildings.some(
            (eb) => eb.team !== team && eb.hp > 0 && Math.hypot(eb.tileX + eb.size * 0.5 - tx, eb.tileY + eb.size * 0.5 - ty) <= 8
          );
        if (!hostilesNearGoal) {
          const nextTarget = this.pickAIAssaultTarget(team, brain, sx, sy, squad.some((u) => UNITS[u.type].category === 'siege'));
          if (nextTarget) {
            brain.assaultTargetX = nextTarget.x;
            brain.assaultTargetY = nextTarget.y;
            brain.assaultTargetKind = nextTarget.kind;
            for (const u of squad) {
              u.stance = 'aggressive';
              u.targetX = nextTarget.x + (Math.random() - 0.5) * 2.5;
              u.targetY = nextTarget.y + (Math.random() - 0.5) * 2.5;
              u.attackMoveX = u.targetX;
              u.attackMoveY = u.targetY;
              u.anchorX = nextTarget.x;
              u.anchorY = nextTarget.y;
            }
          }
        }
      }
    }

    // B. Monitor active Cavalry Raid Squad -> Disengage if defenders converge!
    if (brain.raidUnitIds.length > 0 && !baseUnderAttack) {
      const raiders = brain.raidUnitIds.map((id) => byId.get(id)!);
      const rx = raiders.reduce((s, u) => s + u.x, 0) / raiders.length;
      const ry = raiders.reduce((s, u) => s + u.y, 0) / raiders.length;
      const raidPower = raiders.reduce((s, u) => s + this.evaluateAIUnitPower(u), 0);
      let defenderDanger = 0;
      for (const eu of this.units) {
        if (eu.team !== team && eu.hp > 0 && !eu.garrisonedInId && eu.type !== 'worker') {
          if (Math.hypot(eu.x - rx, eu.y - ry) <= 9.5) defenderDanger += this.evaluateAIUnitPower(eu);
        }
      }
      if (raiders.length <= 1 || defenderDanger > raidPower * 1.15) {
        brain.raidUnitIds = [];
        brain.nextRaidAt = this.time + 22;
        for (const u of raiders) {
          u.targetEntityId = undefined;
          u.targetEntityKind = undefined;
          u.attackMoveX = undefined;
          u.attackMoveY = undefined;
          u.targetX = brain.rallyX;
          u.targetY = brain.rallyY;
          u.anchorX = brain.rallyX;
          u.anchorY = brain.rallyY;
        }
      }
    }

    // If defending base, pause launching offensive plans
    if (baseUnderAttack) return;

    const assignedSet = new Set([...brain.assaultUnitIds, ...brain.raidUnitIds]);
    const reservePool = combatPool.filter((u) => !assignedSet.has(u.id));

    // C. Stage reserve troops cleanly around Rally Point (visible army massing!)
    for (const u of reservePool) {
      const distRally = Math.hypot(u.x - brain.rallyX, u.y - brain.rallyY);
      if (distRally > 5.5 && !u.targetEntityId && u.targetX === undefined) {
        u.stance = 'aggressive';
        u.targetX = brain.rallyX + (Math.random() - 0.5) * 2.6;
        u.targetY = brain.rallyY + (Math.random() - 0.5) * 2.6;
        u.anchorX = brain.rallyX;
        u.anchorY = brain.rallyY;
      } else if (distRally <= 5.5 && !u.targetEntityId) {
        u.anchorX = brain.rallyX;
        u.anchorY = brain.rallyY;
      }
    }

    // Keep idle medics staged at rally point when no assault squad is deployed
    if (brain.assaultUnitIds.length === 0) {
      for (const m of myUnits) {
        if (m.type === 'medic' && !m.garrisonedInId && m.targetX === undefined && Math.hypot(m.x - brain.rallyX, m.y - brain.rallyY) > 4.5) {
          m.targetX = brain.rallyX;
          m.targetY = brain.rallyY;
        }
      }
    }

    // Respect human player's ping on Allied AI in 2v1/2v2
    if (faction === 'ally' && this.subTeams.ally?.targetX !== undefined && this.subTeams.ally?.targetY !== undefined) {
      const px = this.subTeams.ally.targetX;
      const py = this.subTeams.ally.targetY;
      const nearFoe = this.findNearestEnemyUnit('player', px, py, 9) || this.findNearestEnemyBuilding('player', px, py, 9);
      if (!nearFoe && reservePool.some((u) => Math.hypot(u.x - px, u.y - py) < 4)) {
        this.subTeams.ally.targetX = undefined;
        this.subTeams.ally.targetY = undefined;
      } else if (reservePool.length >= 4 && brain.assaultUnitIds.length === 0) {
        const squad = reservePool.slice(0, Math.max(4, Math.floor(reservePool.length * 0.75)));
        brain.assaultUnitIds = squad.map((u) => u.id);
        brain.assaultTargetX = px;
        brain.assaultTargetY = py;
        for (const u of squad) {
          u.stance = 'aggressive';
          u.targetX = px + (Math.random() - 0.5) * 2;
          u.targetY = py + (Math.random() - 0.5) * 2;
          u.attackMoveX = u.targetX;
          u.attackMoveY = u.targetY;
          u.anchorX = px;
          u.anchorY = py;
        }
        return;
      }
    }

    // D. Opportunistic Cavalry Raid against exposed enemy workers
    if (
      brain.raidUnitIds.length === 0 &&
      this.time >= brain.nextRaidAt &&
      brain.intel.exposedWorkers &&
      this.aiPersonality !== 'defender'
    ) {
      const fastCav = reservePool.filter((u) => UNITS[u.type].category === 'cavalry' || u.type === 'mangudai');
      if (fastCav.length >= 3) {
        const raidForce = fastCav.slice(0, Math.min(5, fastCav.length));
        const wx = brain.intel.exposedWorkers.x;
        const wy = brain.intel.exposedWorkers.y;
        brain.raidUnitIds = raidForce.map((u) => u.id);
        brain.nextRaidAt = this.time + 36;
        brain.phase = 'raiding';
        for (const u of raidForce) {
          u.stance = 'aggressive';
          u.syncMarch = false;
          u.targetX = wx + (Math.random() - 0.5) * 1.8;
          u.targetY = wy + (Math.random() - 0.5) * 1.8;
          u.attackMoveX = u.targetX;
          u.attackMoveY = u.targetY;
          u.anchorX = wx;
          u.anchorY = wy;
        }
        return;
      }
    }

    // E. Conquest / Neutral Stronghold Capture when spare forces are waiting at rally
    const idleStaged = reservePool.filter((u) => !u.targetEntityId && Math.hypot(u.x - brain.rallyX, u.y - brain.rallyY) <= 7);
    if (this.gameMode === 'conquest' && idleStaged.length >= 5) {
      const targetCp = this.controlPoints.find((cp) => cp.owner !== team);
      if (targetCp) {
        for (const u of idleStaged.slice(0, 5)) {
          u.stance = 'aggressive';
          u.targetX = targetCp.x + (Math.random() - 0.5) * 1.8;
          u.targetY = targetCp.y + (Math.random() - 0.5) * 1.8;
          u.attackMoveX = u.targetX;
          u.attackMoveY = u.targetY;
          u.anchorX = targetCp.x;
          u.anchorY = targetCp.y;
        }
      }
    } else if (this.neutralSites.length > 0 && idleStaged.length >= 6 && brain.assaultUnitIds.length === 0) {
      const targetSite = this.neutralSites
        .filter((s) => s.owner !== team)
        .sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y))[0];
      if (targetSite) {
        for (const u of idleStaged.slice(0, 4)) {
          u.stance = 'aggressive';
          u.targetX = targetSite.x + (Math.random() - 0.5) * 1.6;
          u.targetY = targetSite.y + (Math.random() - 0.5) * 1.6;
          u.attackMoveX = u.targetX;
          u.attackMoveY = u.targetY;
          u.anchorX = targetSite.x;
          u.anchorY = targetSite.y;
        }
      }
    }

    // F. Launch Full Coordinated Assault ONLY when amassed, strong enough, and strategically ready!
    if (brain.assaultUnitIds.length > 0 || this.time < brain.nextAssaultAt) return;

    const minForceCount =
      (this.difficulty === 'easy' ? 6 : this.difficulty === 'hard' ? 11 : 8) +
      (this.aiPersonality === 'rusher' ? -2 : this.aiPersonality === 'defender' || this.aiPersonality === 'boomer' ? 3 : 0);

    const readyArmy = combatPool.filter((u) => !brain.raidUnitIds.includes(u.id));
    if (readyArmy.length < Math.max(4, minForceCount)) return;

    const readyPower = readyArmy.reduce((s, u) => s + this.evaluateAIUnitPower(u), 0);
    const hasSiege = readyArmy.some((u) => UNITS[u.type].category === 'siege');
    const hasSiegeShop = myBuildings.some((b) => b.type === 'siege_workshop' && b.built);

    // Wait for siege if opponent has towers/walls and we already own a Siege Workshop (unless overwhelming force)
    const reqRatio =
      this.aiPersonality === 'rusher' || this.aiAggression === 'aggressive'
        ? 0.92
        : this.aiPersonality === 'defender' || this.aiAggression === 'defensive'
        ? 1.28
        : 1.08;
    const nearPopCap = ts.population >= ts.popCap - 2;
    const enemyBaseStrength = brain.intel.enemyPower + brain.intel.enemyTowers * 22;

    if (!nearPopCap && readyPower < enemyBaseStrength * reqRatio) {
      brain.phase = 'rallying';
      brain.strategy = 'army_mass';
      return;
    }
    if (!nearPopCap && (brain.intel.enemyTowers >= 2 || brain.intel.enemyWalled) && hasSiegeShop && !hasSiege && readyPower < enemyBaseStrength * 1.55) {
      brain.phase = 'rallying';
      brain.strategy = 'siege_push';
      return;
    }

    const chosenTarget = this.pickAIAssaultTarget(team, brain, brain.rallyX, brain.rallyY, hasSiege);
    if (!chosenTarget) return;

    const sendRatio =
      this.aiPersonality === 'rusher'
        ? 0.9
        : this.aiPersonality === 'defender'
        ? 0.65
        : this.aiAggression === 'defensive'
        ? 0.68
        : 0.82;
    const sendCount = Math.max(minForceCount, Math.floor(readyArmy.length * sendRatio));
    // Sort so siege + frontline + ranged + generals deploy cleanly together
    const orderedArmy = [...readyArmy].sort((a, b) => {
      const aPri = a.isGeneral ? 0 : UNITS[a.type].category === 'siege' ? 1 : 2;
      const bPri = b.isGeneral ? 0 : UNITS[b.type].category === 'siege' ? 1 : 2;
      return aPri - bPri;
    });
    const assaultForce = orderedArmy.slice(0, sendCount);

    brain.assaultUnitIds = assaultForce.map((u) => u.id);
    brain.assaultTargetX = chosenTarget.x;
    brain.assaultTargetY = chosenTarget.y;
    brain.assaultTargetKind = chosenTarget.kind;
    brain.phase = 'assaulting';
    brain.strategy = hasSiege ? 'siege_push' : 'counter_offensive';
    brain.nextAssaultAt =
      this.time +
      (this.difficulty === 'easy' ? 58 : this.difficulty === 'hard' ? 32 : 44) *
        (this.aiPersonality === 'rusher' ? 0.75 : this.aiPersonality === 'defender' ? 1.25 : 1);

    // Split cavalry flankers slightly when attacking main base or forward defenses
    const cavFlankers = assaultForce.filter((u) => UNITS[u.type].category === 'cavalry');
    const mainForce = assaultForce.filter((u) => UNITS[u.type].category !== 'cavalry');
    const flankOffset = chosenTarget.kind === 'main_base' && cavFlankers.length >= 3;

    mainForce.forEach((u) => {
      u.stance = 'aggressive';
      u.retreating = false;
      u.syncMarch = mainForce.length >= 6;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.targetX = chosenTarget.x + (Math.random() - 0.5) * 2.8;
      u.targetY = chosenTarget.y + (Math.random() - 0.5) * 2.8;
      u.attackMoveX = u.targetX;
      u.attackMoveY = u.targetY;
      u.anchorX = chosenTarget.x;
      u.anchorY = chosenTarget.y;
    });

    const angle = Math.atan2(chosenTarget.y - brain.rallyY, chosenTarget.x - brain.rallyX) + Math.PI * 0.45;
    const flankX = clamp(chosenTarget.x + Math.cos(angle) * 5.5, 2, this.mapSize - 2);
    const flankY = clamp(chosenTarget.y + Math.sin(angle) * 5.5, 2, this.mapSize - 2);
    cavFlankers.forEach((u, i) => {
      const gx = flankOffset && i % 2 === 0 ? flankX : chosenTarget.x;
      const gy = flankOffset && i % 2 === 0 ? flankY : chosenTarget.y;
      u.stance = 'aggressive';
      u.retreating = false;
      u.syncMarch = !flankOffset;
      u.targetEntityId = undefined;
      u.targetEntityKind = undefined;
      u.targetX = gx + (Math.random() - 0.5) * 2.2;
      u.targetY = gy + (Math.random() - 0.5) * 2.2;
      u.attackMoveX = u.targetX;
      u.attackMoveY = u.targetY;
      u.anchorX = gx;
      u.anchorY = gy;
    });

    // Bring AI medics behind the assault column
    for (const m of myUnits) {
      if (m.type === 'medic' && !m.garrisonedInId) {
        m.targetX = chosenTarget.x;
        m.targetY = chosenTarget.y;
      }
    }

    if (team === 'enemy' && !this.pvpMode) {
      sfx.waveHorn();
      this.pushAttackPing(chosenTarget.x, chosenTarget.y, 'wave', false);
      const msgAr =
        chosenTarget.kind === 'army'
          ? 'جيش العدو يتقدم للاشتباك مع قواتك!'
          : chosenTarget.kind === 'forward'
          ? 'العدو يهاجم مواقعك الأمامية!'
          : 'قوات العدو تشن هجوماً استراتيجياً منسقاً!';
      const msgEn =
        chosenTarget.kind === 'army'
          ? 'Enemy army is advancing to engage your forces!'
          : chosenTarget.kind === 'forward'
          ? 'Enemy forces are attacking your forward outposts!'
          : 'Enemy forces are launching a coordinated strategic assault!';
      this.alert(msgAr, msgEn);
    }
  }

  private pickAIAssaultTarget(
    team: Team,
    brain: AIBrainState,
    fromX: number,
    fromY: number,
    hasSiege: boolean
  ): { x: number; y: number; kind: 'army' | 'workers' | 'forward' | 'tower' | 'main_base' | 'neutral' } | null {
    // 1. Fight opposing forward army on the field first!
    if (brain.intel.forwardEnemyArmy && brain.intel.forwardEnemyArmy.power >= 20) {
      return {
        x: brain.intel.forwardEnemyArmy.x,
        y: brain.intel.forwardEnemyArmy.y,
        kind: 'army',
      };
    }

    // 2. Strike exposed forward buildings / towers / production outposts
    if (brain.intel.forwardEnemyBId) {
      const fb = this.buildings.find((b) => b.id === brain.intel.forwardEnemyBId && b.hp > 0);
      if (fb) {
        return {
          x: fb.tileX + fb.size * 0.5,
          y: fb.tileY + fb.size * 0.5,
          kind: BUILDINGS[fb.type].attack ? 'tower' : 'forward',
        };
      }
    }

    // 3. Disrupt exposed enemy economy workers if we lack siege against heavy towers
    if (!hasSiege && brain.intel.exposedWorkers) {
      return {
        x: brain.intel.exposedWorkers.x,
        y: brain.intel.exposedWorkers.y,
        kind: 'workers',
      };
    }

    // 4. Push enemy Main Keep / Town Center / Wonder
    const mainB =
      (brain.intel.mainEnemyBId && this.buildings.find((b) => b.id === brain.intel.mainEnemyBId && b.hp > 0)) ||
      this.buildings.find((b) => b.team !== team && b.type === 'wonder' && b.built) ||
      this.buildings.find((b) => b.team !== team && (b.type === 'keep' || b.type === 'town_center')) ||
      this.buildings.find((b) => b.team !== team);
    if (mainB) {
      return {
        x: mainB.tileX + mainB.size * 0.5,
        y: mainB.tileY + mainB.size * 0.5,
        kind: 'main_base',
      };
    }

    // 5. Fallback: nearest visible enemy unit
    const anyEnemy = this.findNearestEnemyUnit(team, fromX, fromY, 999);
    if (anyEnemy) {
      return { x: anyEnemy.x, y: anyEnemy.y, kind: 'army' };
    }
    return null;
  }

  private aiTryBuildFor(faction: FactionId, type: BuildingType, minR: number, maxR: number): void {
    const base = this.getFactionStart(faction);
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const tx = Math.floor(base.x + Math.cos(ang) * r);
      const ty = Math.floor(base.y + Math.sin(ang) * r);
      if (this.canPlaceBuilding(faction, type, tx, ty)) {
        this.startBuild(faction, type, tx, ty);
        return;
      }
    }
  }

  private findBestAutoTarget(
    u: Unit,
    scanR: number,
    leashCenterX: number,
    leashCenterY: number,
    maxLeashDist: number
  ): Unit | undefined {
    const uDef = UNITS[u.type];
    const smart = Boolean(u.counterTargeting);
    let best: Unit | undefined;
    let bestScore = Infinity;
    for (const enemy of this.units) {
      if (enemy.team === u.team || enemy.hp <= 0 || enemy.garrisonedInId) continue;
      const d = Math.hypot(enemy.x - u.x, enemy.y - u.y);
      if (d > scanR) continue;
      if (u.stance !== 'hold' && Math.hypot(enemy.x - leashCenterX, enemy.y - leashCenterY) > maxLeashDist) continue;
      const eDef = UNITS[enemy.type];
      let score = d;
      if (u.type === 'spearman' || u.type === 'camel_lancer') {
        if (eDef.category === 'cavalry' || enemy.type === 'war_elephant') score -= smart ? 8.5 : 3.5;
      } else if (u.type === 'crossbowman' || u.type === 'janissary' || u.type === 'chukonu') {
        if (eDef.armor >= 3 || eDef.pierceArmor >= 3) score -= smart ? 7.2 : 2.8;
      } else if (u.type === 'archer' || u.type === 'longbowman' || u.type === 'mangudai') {
        if (enemy.hp < enemy.maxHp * 0.5) score -= smart ? 3.2 : 2.2;
        if (
          eDef.category === 'ranged' ||
          enemy.type === 'worker' ||
          enemy.type === 'medic' ||
          enemy.type === 'monk' ||
          enemy.type === 'light_infantry' ||
          enemy.type === 'berserker'
        ) {
          score -= smart ? 7.4 : 1.4;
        }
      } else if (uDef.category === 'cavalry') {
        if (
          eDef.category === 'ranged' ||
          eDef.category === 'siege' ||
          enemy.type === 'worker' ||
          enemy.type === 'medic' ||
          enemy.type === 'monk'
        ) {
          score -= smart ? 8.0 : 2.4;
        }
        if (enemy.type === 'spearman' || enemy.type === 'camel_lancer') score += smart ? 4.5 : 2.2;
      } else if (smart && (uDef.category === 'infantry' || u.type === 'large_shield_bearer')) {
        if (enemy.type === 'spearman' || eDef.category === 'siege' || eDef.category === 'infantry') {
          score -= 4.8;
        }
      }
      if (score < bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  private findNearestResourceNode(x: number, y: number, type: ResourceType): ResourceNode | undefined {
    let best: ResourceNode | undefined;
    let bestD = Infinity;
    for (const r of this.resources) {
      if (r.resource !== type || r.amount <= 0) continue;
      const d = Math.hypot(r.tileX + 0.5 - x, r.tileY + 0.5 - y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  private findNearestDropOff(team: Team, x: number, y: number, res: ResourceType): Building | undefined {
    let best: Building | undefined;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.team !== team || !b.built) continue;
      if (!BUILDINGS[b.type].dropOff?.includes(res)) continue;
      const d = Math.hypot(b.tileX + b.size * 0.5 - x, b.tileY + b.size * 0.5 - y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private findNearestWorker(faction: FactionId, x: number, y: number): Unit | undefined {
    let best: Unit | undefined;
    let bestD = Infinity;
    for (const u of this.units) {
      if (this.getEntityFaction(u) !== faction || u.type !== 'worker' || u.garrisonedInId || u.bellTargetBuildingId) continue;
      const d = Math.hypot(u.x - x, u.y - y) + (u.buildTargetId ? 8 : 0);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  private findNearestEnemyUnit(team: Team, x: number, y: number, range: number): Unit | undefined {
    let best: Unit | undefined;
    let bestD = range;
    for (const u of this.units) {
      if (u.team === team || u.hp <= 0 || u.garrisonedInId) continue;
      const d = Math.hypot(u.x - x, u.y - y);
      if (d <= bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  private findNearestEnemyBuilding(team: Team, x: number, y: number, range: number): Building | undefined {
    let best: Building | undefined;
    let bestScore = Infinity;
    for (const b of this.buildings) {
      if (b.team === team || b.hp <= 0) continue;
      const d = Math.hypot(b.tileX + b.size * 0.5 - x, b.tileY + b.size * 0.5 - y) - b.size * 0.4;
      if (d > range) continue;
      const priorityBonus =
        b.type === 'cannon_tower' || b.type === 'guard_tower' || b.type === 'watchtower' || b.type === 'keep'
          ? 2.2
          : b.type === 'barracks' || b.type === 'archery_range' || b.type === 'stable' || b.type === 'siege_workshop'
          ? 1.0
          : b.type === 'house' || b.type === 'farm'
          ? -1.2
          : 0;
      const score = d - priorityBonus;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  private isNearBuildingType(team: Team, x: number, y: number, type: BuildingType, radius: number): boolean {
    return this.buildings.some(
      (b) => b.team === team && b.built && b.type === type && Math.hypot(b.tileX + b.size * 0.5 - x, b.tileY + b.size * 0.5 - y) <= radius
    );
  }

  private isNearCamera(_x: number, _y: number): boolean {
    return true;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 1.8;
      this.particles.push({
        x,
        y,
        z: 0.25,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: 1.5 + Math.random() * 2.2,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: kind === 'smoke' ? 7 : kind === 'oil' ? 5 : 3.5,
        kind,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, size: number): void {
    this.particles.push({
      x,
      y,
      z: 0.05,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.45,
      maxLife: 0.45,
      color,
      size,
      kind: 'ring',
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.particles.push({
      x,
      y,
      z: 0.8,
      vx: 0,
      vy: 0,
      vz: 1.4,
      life: 0.9,
      maxLife: 0.9,
      color,
      size: 12,
      kind: 'text',
      text,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind !== 'text' && p.kind !== 'ring' && p.kind !== 'heal') {
        p.vz -= 6.5 * dt;
        if (p.z < 0) p.z = 0;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  public getHudSnapshot(): HudSnapshot {
    const viewTeam = this.localTeam;
    const viewFaction = this.localFaction || viewTeam;
    const oppTeam: Team = viewTeam === 'player' ? 'enemy' : 'player';
    let selectedSummary: SelectedSummary | null = null;
    if (this.selectedBuildingId !== null) {
      const b = this.buildings.find((x) => x.id === this.selectedBuildingId);
      if (b) {
        const bFaction = this.getEntityFaction(b);
        const bDef = BUILDINGS[b.type];
        const bTs = this.getFactionState(bFaction);
        const attachDef = b.attachment ? WALL_ATTACHMENTS[b.attachment] : undefined;
        const bArmor = Math.round((bDef.armor + (attachDef?.armorBonus || 0) + (b.level - 1) * 1.5) * 10) / 10;
        let bAttack: number | undefined;
        let bRange: number | undefined;
        let bCooldown: number | undefined;
        if (bDef.attack && bDef.range && bDef.cooldown) {
          const garBonus = b.garrisonedUnits ? b.garrisonedUnits.length : 0;
          let dmg = bDef.attack + (b.level - 1) * 5 + Math.min(28, garBonus * 4);
          if (bDef.projectile === 'arrow' && bTs.techs.includes('fletching')) dmg += 2;
          if (bTs.techs.includes('murder_holes')) dmg = Math.round(dmg * 1.25);
          if (bTs.civId === 'ottoman' && b.type === 'cannon_tower') dmg = Math.round(dmg * 1.2);
          if (bTs.techs.includes('imperial_bombard') && b.type === 'cannon_tower') dmg += 20;
          if (
            bTs.civId === 'teutonic' &&
            (b.type === 'watchtower' ||
              b.type === 'guard_tower' ||
              b.type === 'archer_tower' ||
              b.type === 'cannon_tower' ||
              b.type === 'keep')
          ) {
            dmg = Math.round(dmg * 1.2);
          }
          if (bTs.techs.includes('greek_fire')) dmg = Math.round(dmg * 1.3);
          let rng = bDef.range + (b.level - 1) * 0.45;
          if (bTs.techs.includes('ballistics')) rng += 1.2;
          if (bTs.civId === 'andalusian' && b.type === 'archer_tower') rng += 1.0;
          if (bTs.civId === 'english' && (b.type === 'watchtower' || b.type === 'guard_tower')) rng += 1.2;
          if (bTs.techs.includes('imperial_bombard') && b.type === 'cannon_tower') rng += 2.0;
          if (
            bTs.techs.includes('crenellations') &&
            (b.type === 'watchtower' || b.type === 'guard_tower' || b.type === 'archer_tower' || b.type === 'keep')
          ) {
            rng += 1.5;
          }
          bAttack = dmg;
          bRange = Number(rng.toFixed(1));
          bCooldown = bDef.cooldown;
        } else if (attachDef?.attack && attachDef?.range && attachDef?.cooldown) {
          bAttack = attachDef.attack + (b.level - 1) * 3;
          bRange = Number((attachDef.range + (bTs.techs.includes('ballistics') ? 1.2 : 0)).toFixed(1));
          bCooldown = attachDef.cooldown;
        }
        const bSight = (bDef.sight ?? 6) + (bTs.techs.includes('observatory_science') ? 3 : 0);
        const chain = b.type === 'wall' && bFaction === viewFaction ? this.getConnectedWalls(viewFaction, b.id) : [];
        selectedSummary = {
          kind: 'building',
          building: {
            id: b.id,
            type: b.type,
            team: b.team,
            faction: bFaction,
            hp: Math.ceil(b.hp),
            maxHp: b.maxHp,
            armor: bArmor,
            attack: bAttack,
            range: bRange,
            cooldown: bCooldown,
            sight: bSight,
            popBonus: bDef.popBonus,
            auraRadius: bDef.auraRadius,
            passiveIncome: bDef.passiveIncome
              ? Object.fromEntries(
                  Object.entries(bDef.passiveIncome).map(([k, v]) => [
                    k,
                    Number(((v || 0) * (1 + (b.level - 1) * 0.28)).toFixed(1)),
                  ])
                )
              : undefined,
            level: b.level,
            built: b.built,
            buildProgress: b.buildProgress,
            attachment: b.attachment,
            gateOpen: b.gateOpen,
            gateManual: b.gateManual,
            rallyX: b.rallyX,
            rallyY: b.rallyY,
            rallyResource: b.rallyResource,
            canRally: Boolean((bDef.trains && bDef.trains.length > 0) || bDef.trainsGenerals),
            builderCount: this.units.filter((u) => this.getEntityFaction(u) === viewFaction && u.type === 'worker' && u.buildTargetId === b.id).length,
            connectedWallCount: chain.length,
            connectedWallDamagedCount: chain.filter((w) => !w.built || w.hp < w.maxHp).length,
            garrisonedCount: b.garrisonedUnits ? b.garrisonedUnits.length : 0,
            garrisonCapacity: bDef.garrisonCapacity || 0,
            bellActive: Boolean(b.bellActive),
            relicCount: b.type === 'healing_center' ? this.relics.filter((r) => r.buildingId === b.id).length : 0,
            autoReseedFarms: Boolean(bTs.autoReseedFarms),
            autoRecruitUnit: b.autoRecruitUnit || null,
            typeUpgrading: this.isUpgradingBuildingType(bFaction, b.type),
            queue: b.queue.map((q) => ({ ...q })),
          },
          totalSelectedUnits: 0,
          hasWorkerSelected: false,
          allWorkersSelected: false,
        };
      } else {
        this.selectedBuildingId = null;
      }
    } else if (this.selectedUnitIds.size > 0) {
      const alive = Array.from(this.selectedUnitIds)
        .map((id) => this.getUnit(id))
        .filter((u): u is Unit => Boolean(u && u.hp > 0 && !u.garrisonedInId));
      if (alive.length > 0) {
        const p = alive[0];
        const uDef = UNITS[p.type];
        const uTs = this.getFactionState(this.getEntityFaction(p));
        const stats = this.getUnitEffectiveStats(p);
        const countsMap = new Map<string, { type: UnitType; generalId?: GeneralId; count: number }>();
        for (const u of alive) {
          const key = u.generalId ? `g:${u.generalId}` : u.type;
          const prev = countsMap.get(key);
          if (prev) prev.count += 1;
          else countsMap.set(key, { type: u.type, generalId: u.generalId, count: 1 });
        }
        selectedSummary = {
          kind: alive.length === 1 ? 'unit' : 'units',
          primaryUnit: {
            id: p.id,
            type: p.type,
            generalId: p.generalId,
            team: p.team,
            hp: Math.ceil(p.hp),
            maxHp: p.maxHp,
            attack: stats.attack,
            armor: stats.armor,
            pierceArmor: stats.pierceArmor,
            speed: Number(stats.speed.toFixed(1)),
            range: Number(stats.range.toFixed(1)),
            cooldown: Number(stats.cooldown.toFixed(2)),
            sight: uDef.sight + (uTs.techs.includes('observatory_science') ? 3 : 0),
            popCost: uDef.popCost,
            damageReduction: stats.damageReduction > 0 ? Math.round(stats.damageReduction * 100) : undefined,
            bonusVsCavalry: stats.bonusVsCavalry > 1 ? Number(stats.bonusVsCavalry.toFixed(2)) : undefined,
            bonusVsArmor: uDef.bonusVsArmor,
            bonusVsBuildings: uDef.bonusVsBuildings,
            bonusVsWalls: stats.bonusVsWalls > 1 ? Number(stats.bonusVsWalls.toFixed(2)) : undefined,
            healAmount: uDef.healAmount
              ? Math.round(uDef.healAmount * (uTs.techs.includes('field_medicine') ? 1.45 : 1))
              : undefined,
            stance: p.stance,
            formation: p.formation || this.currentFormation,
            passengers: p.passengers.length,
            transportCapacity: uDef.transportCapacity || 0,
            carryResource: p.carryResource,
            carryAmount: p.carryAmount,
            workerTask:
              p.type === 'worker'
                ? p.buildTargetId
                  ? 'build'
                  : p.targetEntityKind === 'resource' || p.carryAmount > 0
                  ? 'gather'
                  : p.targetX !== undefined
                  ? 'move'
                  : 'idle'
                : undefined,
            kills: p.kills || 0,
            vetRank: p.vetRank || 0,
            carryingRelic: Boolean(p.carryingRelicId),
            canConvert: Boolean(uDef.canConvert),
            convertReady: Boolean(uDef.canConvert && (p.convertCooldown || 0) <= 0),
            autoScout: Boolean(p.autoScout),
            abilityName: p.generalId ? GENERALS[p.generalId].ability.name : undefined,
            abilityDesc: p.generalId ? GENERALS[p.generalId].ability.desc : undefined,
            abilityCooldown: Math.ceil(p.abilityCooldown || 0),
            abilityMaxCooldown: p.generalId ? GENERALS[p.generalId].ability.cooldown : undefined,
            abilityActiveTimer: Math.ceil(p.abilityActiveTimer || 0),
            auraActive: stats.auraActive,
            counterTargeting: alive.every((u) => Boolean(u.counterTargeting)),
            syncMarch: alive.every((u) => Boolean(u.syncMarch)),
            autoKite: alive.every((u) => Boolean(u.autoKite)),
            autoRetreat: alive.every((u) => Boolean(u.autoRetreat)),
            retreating: alive.some((u) => Boolean(u.retreating)),
            escorting: alive.some((u) => Boolean(u.escortUnitId)),
            shieldWall: alive.every((u) => Boolean(u.shieldWall)),
            holdFire: alive.every((u) => Boolean(u.holdFire)),
            queuedOrderCount: alive.reduce((max, u) => Math.max(max, u.waypoints?.length || 0), 0),
          },
          unitCounts: Array.from(countsMap.values()),
          totalSelectedUnits: alive.length,
          hasWorkerSelected: alive.some((u) => this.getEntityFaction(u) === viewFaction && u.type === 'worker'),
          allWorkersSelected: alive.every((u) => this.getEntityFaction(u) === viewFaction && u.type === 'worker'),
          hasRangedSelected: alive.some((u) => UNITS[u.type].category === 'ranged' || u.type === 'mangudai'),
        };
      } else {
        this.selectedUnitIds.clear();
      }
    }

    const myTs = this.getFactionState(viewFaction);
    const oppTs = this.teams[oppTeam];
    const oppSubTs = oppTeam === 'enemy' ? this.subTeams.enemy2 : this.subTeams.ally;
    const displayPhase: GamePhase =
      this.isMultiplayer && viewTeam === 'enemy' && (this.phase === 'victory' || this.phase === 'defeat')
        ? this.phase === 'victory'
          ? 'defeat'
          : 'victory'
        : this.phase;

    return {
      phase: displayPhase,
      time: this.time,
      difficulty: this.difficulty,
      gameMode: this.gameMode,
      aiAggression: this.aiAggression,
      aiPersonality: this.aiPersonalityPreset,
      matchRules: { ...this.matchRules },
      mapType: this.mapType,
      mapSize: this.mapSizePreset,
      mapSizeTiles: this.mapSize,
      customMapName: this.customMapName,
      matchFormat: this.matchFormat,
      dragShape: this.dragShape,
      currentFormation: this.currentFormation,
      localTeam: viewTeam,
      localFaction: viewFaction,
      isMultiplayer: this.isMultiplayer,
      neutralSites: this.neutralSites.map((s) => ({ ...s })),
      hasAlly: Boolean(this.subTeams.ally),
      allyUnits: this.units.filter((u) => this.getEntityFaction(u) === 'ally').length,
      player: {
        ...myTs,
        resources: { ...myTs.resources },
        techs: [...myTs.techs],
        recruitedGenerals: [...myTs.recruitedGenerals],
      },
      enemyAge: Math.max(oppTs.age, oppSubTs?.age || 1) as AgeNumber,
      enemyPop: oppTs.population + (oppSubTs?.population || 0),
      enemyUnits: this.units.filter((u) => u.team === oppTeam).length,
      enemyBuildings: this.buildings.filter((b) => b.team === oppTeam).length,
      selectedUnitIds: Array.from(this.selectedUnitIds),
      selectedBuildingId: this.selectedBuildingId,
      selectedSummary,
      dragSelectMode: this.dragSelectMode,
      commandMode: this.commandMode,
      placingBuilding: this.placingBuilding,
      placingWallAttachment: this.placingWallAttachment,
      alertText: this.alertText,
      idleWorkerCount: this.getIdleWorkers().length,
      autoEconomy: Boolean(myTs.autoEconomy),
      economyPlan: myTs.economyPlan ? { ...myTs.economyPlan } : { food: 25, wood: 25, stone: 25, gold: 25 },
      workerAllocation: this.getWorkerAllocation(viewFaction),
      armyCount: this.getArmyUnitIds().length,
      armyCategoryCounts: this.getArmyCategoryCounts(),
      productionBuildingCount: this.getProductionBuildings().length,
      waveNumber: this.waveNumber,
      maxWaves: this.maxWaves,
      nextWaveIn: Math.max(0, Math.ceil(this.aiWaveTimer)),
      controlPoints: this.controlPoints.map((cp) => ({ ...cp })),
      playerControlScore: Math.round(viewTeam === 'player' ? this.playerControlScore : this.enemyControlScore),
      enemyControlScore: Math.round(viewTeam === 'player' ? this.enemyControlScore : this.playerControlScore),
      hasLastAlert: Boolean(this.lastAlertPos),
      activePingCount: this.attackPings.length,
      history: this.history.slice(-40),
      wonderOwner: this.wonderOwner,
      wonderTimeLeft: Math.ceil(this.wonderTimeLeft),
      wonderMaxTime: this.wonderMaxTime,
      relicsHeldPlayer: this.relics.filter((r) => {
        if (!r.buildingId) return false;
        const b = this.buildings.find((x) => x.id === r.buildingId);
        return b?.team === viewTeam;
      }).length,
      relicsHeldEnemy: this.relics.filter((r) => {
        if (!r.buildingId) return false;
        const b = this.buildings.find((x) => x.id === r.buildingId);
        return b?.team === oppTeam;
      }).length,
      totalRelics: this.relics.length,
      sheepCountPlayer: this.sheep.filter((s) => s.owner === viewTeam && s.food > 0).length,
      playerCiv: myTs.civId,
      enemyCiv: oppTs.civId,
      campaignId: this.campaignId,
      campaignObjectives: this.campaignObjectives.map((o) => ({ ...o })),
      campaignDialogue: this.campaignDialogue.length > 0 ? this.campaignDialogue.map((d) => ({ ...d })) : null,
      dayTimeNormalized: this.dayTime,
      dayPhase: this.getDayPhase(),
      weather: this.weather,
      stats: {
        playerUnits: this.units.filter((u) => u.team === viewTeam).length,
        playerBuildings: this.buildings.filter((b) => b.team === viewTeam).length,
        enemyUnits: this.units.filter((u) => u.team === oppTeam).length,
        enemyBuildings: this.buildings.filter((b) => b.team === oppTeam).length,
      },
    };
  }
}
