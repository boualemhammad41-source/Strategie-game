export type Lang = 'ar' | 'en';
export type Team = 'player' | 'enemy';
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type GameMode = 'classic' | 'survival' | 'conquest' | 'campaign';
export type AIAggression = 'defensive' | 'balanced' | 'aggressive';
export type AIPersonality = 'balanced' | 'rusher' | 'defender' | 'boomer' | 'siege_master' | 'random';
export type StartingResourcesPreset = 'low' | 'normal' | 'high' | 'deathmatch';
export type PopCapOption = 60 | 80 | 120 | 160 | 300;
export type StartingEraPreset = 'standard' | 'war_ready' | 'age3' | 'age4';

export interface MatchRules {
  startingResources: StartingResourcesPreset;
  popCap: PopCapOption;
  startingEra: StartingEraPreset;
}

export type CivId =
  | 'umayyad'
  | 'byzantine'
  | 'mongol'
  | 'crusader'
  | 'islamic'
  | 'abbasid'
  | 'ottoman'
  | 'persian'
  | 'andalusian'
  | 'french'
  | 'english'
  | 'teutonic'
  | 'viking'
  | 'chinese';
export type WeatherType = 'clear' | 'mist' | 'rain' | 'storm';
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type CampaignTrackId = 'world' | 'ottoman' | 'islamic_caliphate';
export type CampaignId = number;
export type ControlGroupRole =
  | 'infantry'
  | 'ranged'
  | 'cavalry'
  | 'siege'
  | 'worker'
  | 'general'
  | 'monk'
  | 'mixed';

export type ArmyFilterCategory = 'infantry' | 'ranged' | 'cavalry' | 'siege';

export interface ControlGroupSummary {
  count: number;
  hpRatio: number;
  role: ControlGroupRole;
  active: boolean;
}
export type MapType = 'river_crossing' | 'twin_rivers' | 'black_forest' | 'desert_oasis' | 'siege_arena';
export type MapSize = 'small' | 'medium' | 'large' | 'huge';
export type MatchFormat = '1v1' | '1v2' | '2v1' | '2v2';
export type LanMode = 'pvp' | 'coop_1ai' | 'coop_2ai';
export type FormationType = 'none' | 'line' | 'box' | 'wedge' | 'staggered' | 'layered';
export type DragShape = 'line' | 'circle' | 'triangle' | 'rectangle' | 'square';
export type FactionId = 'player' | 'ally' | 'enemy' | 'enemy2';

export interface LanPlayerInfo {
  slotKey?: 'host' | 'guest';
  team: Team;
  faction: FactionId;
  name: string;
  civId: CivId;
  ready: boolean;
  connected: boolean;
}

export interface LanRoomSummary {
  code: string;
  hostName: string;
  mapType: MapType;
  mapSize?: MapSize;
  gameMode: 'classic' | 'conquest';
  lanMode: LanMode;
  aiDifficulty: Difficulty;
  aiPersonality?: AIPersonality;
  matchRules?: MatchRules;
  enemyCiv: CivId;
  customMapName?: string | null;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'playing' | 'ended';
  players: LanPlayerInfo[];
}

export interface LanInfoResponse {
  port: number;
  urls: string[];
  lanIps: string[];
}

export interface MapTypeDef {
  id: MapType;
  name: LocalizedText;
  desc: LocalizedText;
  biome: 'temperate' | 'forest' | 'desert' | 'arena';
}

export interface NeutralSite {
  id: number;
  kind: 'merc_camp' | 'ancient_mine';
  name: LocalizedText;
  x: number;
  y: number;
  owner: Team | 'neutral';
  ownerFaction?: FactionId;
  capturingFaction?: FactionId;
  progress: number; // -100 enemy .. 0 neutral .. +100 player
  spawnTimer: number;
}

export interface CivDef {
  id: CivId;
  name: LocalizedText;
  tagline: LocalizedText;
  accent: string;
  uniqueUnit: UnitType;
  bonuses: LocalizedText[];
}

export interface CampaignObjective {
  id: string;
  label: LocalizedText;
  progress: number;
  target: number;
  done: boolean;
}

export interface CampaignDialogueLine {
  speaker: LocalizedText;
  speakerTitle?: LocalizedText;
  text: LocalizedText;
}

export interface CampaignChapterDef {
  id: CampaignId;
  track?: CampaignTrackId;
  chapterNumber?: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  storyPrologue: LocalizedText;
  brief: LocalizedText;
  civId: CivId;
  enemyCivId: CivId;
  difficulty: Difficulty;
  seed: number;
  mapType?: MapType;
  mapSize?: MapSize;
  aiPersonality?: AIPersonality;
  openingDialogue?: CampaignDialogueLine[];
  midDialogue?: CampaignDialogueLine[];
  victoryDialogue?: LocalizedText;
}

export interface ControlPoint {
  id: number;
  name: LocalizedText;
  x: number;
  y: number;
  owner: Team | 'neutral';
  progress: number; // -100 enemy .. 0 neutral .. +100 player
}

export interface AttackPing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  kind: 'attack' | 'wave' | 'capture' | 'rally';
}

export interface HistoryPoint {
  t: number;
  playerRes: number;
  enemyRes: number;
  playerUnits: number;
  enemyUnits: number;
  playerKills: number;
  enemyKills: number;
}

export interface LocalizedText {
  ar: string;
  en: string;
}

export type TerrainType =
  | 'plains'
  | 'forest'
  | 'hill'
  | 'rocky'
  | 'valley'
  | 'river'
  | 'water'
  | 'ford';

export type ResourceType = 'food' | 'wood' | 'stone' | 'gold';

export interface Resources {
  food: number;
  wood: number;
  stone: number;
  gold: number;
}

export interface EconomyAllocation {
  food: number;
  wood: number;
  stone: number;
  gold: number;
}

export type ResourceNodeKind = 'berries' | 'tree' | 'stone' | 'gold' | 'fish' | 'deer';

export interface ResourceNode {
  id: number;
  kind: ResourceNodeKind;
  resource: ResourceType;
  tileX: number;
  tileY: number;
  amount: number;
  maxAmount: number;
  variant: number;
}

export interface TileLandmark {
  kind: 'ruins' | 'monolith' | 'wildflowers' | 'reeds' | 'boulder' | 'camp';
  variant: number;
}

export interface MapTile {
  x: number;
  y: number;
  terrain: TerrainType;
  elevation: number; // 0 = water, 1 = valley/plain, 2 = hill, 3 = rocky peak
  walkable: boolean;
  buildable: boolean;
  landmark?: TileLandmark;
  variant: number;
}

export type EditorBiome = 'temperate' | 'forest' | 'desert' | 'arena';

export interface CustomResourcePlacement {
  kind: ResourceNodeKind;
  x: number;
  y: number;
  amount?: number;
}

export interface CustomNeutralSitePlacement {
  kind: NeutralSite['kind'];
  x: number;
  y: number;
  name?: LocalizedText;
}

export interface CustomMapData {
  id: string;
  name: string;
  biome: EditorBiome;
  size: number;
  terrainRows: string[];
  resources: CustomResourcePlacement[];
  playerStart: { x: number; y: number };
  enemyStart: { x: number; y: number };
  controlPoints?: { x: number; y: number }[];
  neutralSites?: CustomNeutralSitePlacement[];
  updatedAt: number;
}

export type BuildingCategory = 'economic' | 'military' | 'defense' | 'wall';

export type BuildingType =
  // Main & Economic (10)
  | 'town_center'
  | 'house'
  | 'farm'
  | 'warehouse'
  | 'lumber_mill'
  | 'quarry'
  | 'gold_mine'
  | 'mill'
  | 'market'
  | 'motivation_center'
  // Military & Tech (8)
  | 'barracks'
  | 'archery_range'
  | 'stable'
  | 'siege_workshop'
  | 'blacksmith'
  | 'healing_center'
  | 'university'
  | 'generals_hall'
  // Defense & Towers (6)
  | 'guard_tower'
  | 'watchtower'
  | 'archer_tower'
  | 'cannon_tower'
  | 'beacon_tower'
  | 'keep'
  // Walls (1)
  | 'wall'
  // Wonder (1)
  | 'wonder';

export type WallAttachmentType =
  | 'gate'
  | 'arrow_slit'
  | 'wall_ballista'
  | 'guard_walkway'
  | 'boiling_oil';

export type UnitCategory = 'worker' | 'infantry' | 'ranged' | 'cavalry' | 'special' | 'siege' | 'general';

export type UnitType =
  | 'worker'
  // Infantry (4)
  | 'light_infantry'
  | 'heavy_infantry'
  | 'spearman'
  | 'large_shield_bearer'
  // Ranged (2)
  | 'archer'
  | 'crossbowman'
  // Cavalry (3)
  | 'cavalry'
  | 'light_cavalry'
  | 'heavy_cavalry'
  // Specialized (4)
  | 'scout'
  | 'medic'
  | 'monk'
  | 'trade_cart'
  // Siege (3)
  | 'catapult'
  | 'battering_ram'
  | 'siege_tower'
  // Civilization Unique Units (14)
  | 'mamluk'
  | 'cataphract'
  | 'mangudai'
  | 'templar'
  | 'ghazi'
  | 'camel_lancer'
  | 'janissary'
  | 'war_elephant'
  | 'almogavar'
  | 'paladin'
  | 'longbowman'
  | 'teutonic_knight'
  | 'berserker'
  | 'chukonu';

export type GeneralId =
  | 'citadel_defender'
  | 'tactician'
  | 'grand_strategist'
  | 'ironclad_vanguard'
  | 'phalanx_warden'
  | 'shadow_archer'
  | 'siege_architect'
  | 'storm_marshal';

export type TechId =
  | 'wheelbarrow'
  | 'forestry'
  | 'masonry'
  | 'mining_picks'
  | 'crop_rotation'
  | 'forging'
  | 'scale_armor'
  | 'fletching'
  | 'bodkin_bolts'
  | 'bloodlines'
  | 'siege_engineers'
  | 'field_medicine'
  | 'fortified_walls'
  | 'murder_holes'
  | 'ballistics'
  | 'conscription'
  | 'spies'
  | 'elite_infantry'
  | 'elite_archers'
  | 'elite_cavalry'
  // 14 Imperial Age Unique Civilization "Crown" Techs
  | 'observatory_science'
  | 'desert_stirrups'
  | 'baghdad_scholars'
  | 'imperial_bombard'
  | 'cordoba_guilds'
  | 'greek_fire'
  | 'immortal_mahouts'
  | 'tumens_wrath'
  | 'holy_zeal'
  | 'chivalry_code'
  | 'incendiary_arrows'
  | 'crenellations'
  | 'viking_plunder'
  | 'rocketry';

export type AgeNumber = 1 | 2 | 3 | 4;

export type CommandMode =
  | 'none'
  | 'move'
  | 'attack'
  | 'attack_move'
  | 'drag_line'
  | 'ally_ping'
  | 'attack_ground'
  | 'convert'
  | 'garrison'
  | 'hold'
  | 'defend'
  | 'protect'
  | 'patrol'
  | 'board_siege'
  | 'set_rally'
  | 'pincer'
  | 'escort';

export interface Relic {
  id: number;
  x: number;
  y: number;
  holderUnitId?: number;
  buildingId?: number; // housed inside Healing Center
}

export interface TradingPost {
  id: number;
  name: LocalizedText;
  x: number;
  y: number;
}

export interface Sheep {
  id: number;
  x: number;
  y: number;
  owner: Team | 'neutral';
  food: number;
  maxFood: number;
  animTime: number;
  targetX?: number;
  targetY?: number;
}

export interface Waypoint {
  x: number;
  y: number;
  kind: 'move' | 'attack' | 'build' | 'resource';
  targetId?: number;
  attackKind?: 'unit' | 'building';
}

export type UnitStance = 'aggressive' | 'hold' | 'defend' | 'protect' | 'patrol';

export interface BuildingDef {
  id: BuildingType;
  category: BuildingCategory;
  name: LocalizedText;
  shortDesc: LocalizedText;
  cost: Resources;
  size: number; // tile footprint (size x size)
  hp: number;
  armor: number;
  buildTime: number; // seconds
  ageReq: AgeNumber;
  prereq?: BuildingType;
  popBonus?: number;
  attack?: number;
  range?: number; // in tiles
  cooldown?: number; // seconds
  sight?: number;
  dropOff?: ResourceType[];
  trains?: UnitType[];
  trainsGenerals?: boolean;
  techs?: TechId[];
  passiveIncome?: Partial<Resources>; // per second
  auraRadius?: number;
  maxLevel: number;
  isWall?: boolean;
  isWonder?: boolean;
  garrisonCapacity?: number;
  projectile?: 'arrow' | 'bolt' | 'cannonball' | 'none';
}

export interface WallAttachmentDef {
  id: WallAttachmentType;
  name: LocalizedText;
  shortDesc: LocalizedText;
  cost: Resources;
  ageReq: AgeNumber;
  hpBonus: number;
  armorBonus: number;
  attack?: number;
  range?: number;
  cooldown?: number;
  splashRadius?: number;
  projectile?: 'arrow' | 'bolt' | 'oil' | 'none';
}

export interface UnitDef {
  id: UnitType;
  category: UnitCategory;
  name: LocalizedText;
  role: LocalizedText;
  cost: Resources;
  popCost: number;
  trainTime: number;
  hp: number;
  attack: number;
  armor: number;
  pierceArmor: number;
  speed: number; // tiles per second
  range: number; // tiles
  cooldown: number; // seconds
  sight: number; // tiles
  ageReq: AgeNumber;
  trainedAt: BuildingType;
  bonusVsCavalry?: number;
  bonusVsArmor?: number;
  bonusVsBuildings?: number;
  bonusVsWalls?: number;
  shieldAuraRadius?: number;
  shieldAuraReduction?: number; // 0..0.5
  healAmount?: number;
  detectsTraps?: boolean;
  canConvert?: boolean;
  canCarryRelic?: boolean;
  isTradeCart?: boolean;
  transportCapacity?: number;
  isNonCombat?: boolean;
  civOnly?: CivId;
  projectile?: 'arrow' | 'bolt' | 'boulder' | 'none';
}

export interface GeneralAbilityDef {
  name: LocalizedText;
  desc: LocalizedText;
  cooldown: number;
  duration: number;
  radius: number;
  color: string;
}

export interface GeneralDef {
  id: GeneralId;
  name: LocalizedText;
  title: LocalizedText;
  desc: LocalizedText;
  cost: Resources;
  popCost: number;
  trainTime: number;
  ageReq: AgeNumber;
  hp: number;
  attack: number;
  armor: number;
  speed: number;
  range: number;
  cooldown: number;
  sight: number;
  auraRadius: number;
  compatibleUnits: UnitType[];
  auraAttackBonus: number; // multiplicative e.g. 0.25 = +25%
  auraArmorBonus: number; // flat armor added
  auraSpeedBonus: number; // multiplicative
  auraRangeBonus: number; // flat tiles
  auraDamageReduction: number; // 0..0.3
  auraBonusVsCavalry?: number;
  auraBonusVsWalls?: number;
  ability: GeneralAbilityDef;
  color: string;
  crest: 'shield' | 'fox' | 'crown' | 'hammer' | 'spear' | 'bow' | 'catapult' | 'lightning';
}

export interface TechDef {
  id: TechId;
  name: LocalizedText;
  desc: LocalizedText;
  cost: Resources;
  researchTime: number;
  ageReq: AgeNumber;
  building: BuildingType;
  civOnly?: CivId;
}

export interface AgeDef {
  age: AgeNumber;
  name: LocalizedText;
  cost: Resources;
  time: number;
  reqBuildings: number; // min non-wall buildings
}

export interface TrainQueueItem {
  kind: 'unit' | 'general' | 'tech' | 'age' | 'upgrade';
  id: string;
  progress: number;
  totalTime: number;
}

export interface Building {
  id: number;
  type: BuildingType;
  team: Team;
  faction?: FactionId;
  tileX: number;
  tileY: number;
  size: number;
  hp: number;
  maxHp: number;
  level: number;
  built: boolean;
  buildProgress: number; // 0..1
  attackCooldown: number;
  queue: TrainQueueItem[];
  rallyX?: number;
  rallyY?: number;
  rallyResource?: ResourceType;
  // Wall specific
  attachment?: WallAttachmentType;
  attachmentCooldown?: number;
  gateOpen?: boolean;
  gateManual?: boolean; // true if manually locked open/closed
  gateManualOpen?: boolean;
  // Garrison & Town Bell
  garrisonedUnits?: number[];
  bellActive?: boolean;
  autoRecruitUnit?: UnitType | null;
  hitFlash: number;
}

export interface Unit {
  id: number;
  type: UnitType;
  generalId?: GeneralId;
  team: Team;
  faction?: FactionId;
  x: number; // continuous tile coords
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  facing: number; // radians
  animTime: number;
  hitFlash: number;
  // Order / Stance
  targetX?: number;
  targetY?: number;
  moveCommandActive?: boolean;
  attackMoveX?: number;
  attackMoveY?: number;
  // Formation & persistent drawn shape memory
  formation?: FormationType;
  dragShapeType?: DragShape;
  shapeHomeX?: number;
  shapeHomeY?: number;
  shapeDx?: number;
  shapeDy?: number;
  shapeFacing?: number;
  // Persistent tactical & formation slot memory
  formHomeX?: number;
  formHomeY?: number;
  formDx?: number;
  formDy?: number;
  formFacing?: number;
  targetEntityId?: number;
  targetEntityKind?: 'unit' | 'building' | 'resource';
  protectBuildingId?: number;
  stance: UnitStance;
  anchorX: number;
  anchorY: number;
  patrolA?: { x: number; y: number };
  patrolB?: { x: number; y: number };
  patrolToB?: boolean;
  // Worker specific
  carryResource?: ResourceType;
  carryAmount: number;
  gatherTimer: number;
  buildTargetId?: number;
  // Siege Tower transport & Building garrison
  passengers: number[]; // unit IDs boarded inside
  garrisonedInId?: number; // if inside siege tower or building
  bellTargetBuildingId?: number; // Town Center a worker is walking toward when Town Bell rings
  bellReturnState?: {
    x: number;
    y: number;
    targetX?: number;
    targetY?: number;
    buildTargetId?: number;
    targetEntityId?: number;
    targetEntityKind?: 'unit' | 'building' | 'resource';
    waypoints?: Waypoint[];
  };
  // Veterancy
  kills?: number;
  vetRank?: 0 | 1 | 2 | 3;
  // Monk / Relic / Conversion
  carryingRelicId?: number;
  convertCooldown?: number;
  // Trade Cart
  tradeTargetPostId?: number;
  tradeReturning?: boolean;
  tradeHomeMarketId?: number;
  // Catapult Attack Ground
  attackGroundX?: number;
  attackGroundY?: number;
  // Shift Waypoints
  waypoints?: Waypoint[];
  // Auto-Scout & Active General Abilities
  autoScout?: boolean;
  abilityCooldown?: number;
  abilityActiveTimer?: number;
  buffedAtkMult?: number;
  buffedSpdMult?: number;
  buffedDmgRed?: number;
  buffTimer?: number;
  // Smart Tactical Micro-Automation
  counterTargeting?: boolean;
  syncMarch?: boolean;
  autoKite?: boolean;
  autoRetreat?: boolean;
  retreating?: boolean;
  escortUnitId?: number;
  shieldWall?: boolean;
  holdFire?: boolean;
  volleyBoostTimer?: number;
  // General visual
  isGeneral?: boolean;
}

export interface Projectile {
  id: number;
  team: Team;
  faction?: FactionId;
  kind: 'arrow' | 'bolt' | 'cannonball' | 'boulder' | 'oil';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number; // progress per second
  arcHeight: number;
  damage: number;
  splashRadius: number;
  bonusVsCavalry?: number;
  bonusVsArmor?: number;
  bonusVsBuildings?: number;
  bonusVsWalls?: number;
  sourceId?: number;
  targetUnitId?: number;
  targetBuildingId?: number;
}

export interface Trap {
  id: number;
  team: Team;
  x: number;
  y: number;
  damage: number;
  radius: number;
  revealedToPlayer: boolean;
  revealedToEnemy: boolean;
  triggered: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'spark' | 'smoke' | 'blood' | 'dust' | 'oil' | 'heal' | 'ring' | 'text';
  text?: string;
}

export interface TeamState {
  team: Team;
  faction?: FactionId;
  civId: CivId;
  resources: Resources;
  age: AgeNumber;
  advancingToAge?: AgeNumber;
  ageProgress: number;
  ageTotalTime: number;
  techs: TechId[];
  recruitedGenerals: GeneralId[]; // alive or queued
  population: number;
  popCap: number;
  kills: number;
  buildingsLost: number;
  unitsTrained: number;
  resourcesGathered: number;
  autoReseedFarms?: boolean;
  autoEconomy?: boolean;
  economyPlan?: EconomyAllocation;
  buildingLevels?: Partial<Record<BuildingType, number>>;
}

export interface HudSnapshot {
  phase: GamePhase;
  time: number;
  difficulty: Difficulty;
  gameMode: GameMode;
  mapType: MapType;
  mapSize: MapSize;
  mapSizeTiles: number;
  customMapName?: string | null;
  matchFormat: MatchFormat;
  aiAggression: AIAggression;
  aiPersonality: AIPersonality;
  matchRules: MatchRules;
  player: TeamState;
  enemyAge: AgeNumber;
  enemyPop: number;
  enemyUnits: number;
  enemyBuildings: number;
  selectedUnitIds: number[];
  selectedBuildingId: number | null;
  selectedSummary: SelectedSummary | null;
  dragSelectMode: boolean;
  commandMode: CommandMode;
  dragShape: DragShape;
  currentFormation: FormationType;
  localTeam: Team;
  localFaction: FactionId;
  isMultiplayer: boolean;
  placingBuilding: BuildingType | null;
  placingWallAttachment: WallAttachmentType | null;
  alertText: LocalizedText | null;
  idleWorkerCount: number;
  autoEconomy: boolean;
  economyPlan: EconomyAllocation;
  workerAllocation: { food: number; wood: number; stone: number; gold: number; builders: number; total: number };
  armyCount: number;
  armyCategoryCounts: Record<ArmyFilterCategory, number>;
  productionBuildingCount: number;
  waveNumber: number;
  maxWaves: number;
  nextWaveIn: number;
  controlPoints: ControlPoint[];
  neutralSites: NeutralSite[];
  playerControlScore: number;
  enemyControlScore: number;
  hasLastAlert: boolean;
  activePingCount: number;
  history: HistoryPoint[];
  // AoE2 Classic additions
  wonderOwner: Team | null;
  wonderTimeLeft: number;
  wonderMaxTime: number;
  relicsHeldPlayer: number;
  relicsHeldEnemy: number;
  totalRelics: number;
  sheepCountPlayer: number;
  // Expansion: Civilizations, Campaign, Environment, Multi-faction
  playerCiv: CivId;
  enemyCiv: CivId;
  hasAlly: boolean;
  allyUnits: number;
  campaignId: CampaignId | null;
  campaignObjectives: CampaignObjective[];
  campaignDialogue: CampaignDialogueLine[] | null;
  dayTimeNormalized: number;
  dayPhase: DayPhase;
  weather: WeatherType;
  stats: {
    playerUnits: number;
    playerBuildings: number;
    enemyUnits: number;
    enemyBuildings: number;
  };
}

export interface SelectedSummary {
  kind: 'none' | 'unit' | 'units' | 'building';
  building?: {
    id: number;
    type: BuildingType;
    team: Team;
    faction?: FactionId;
    hp: number;
    maxHp: number;
    armor: number;
    attack?: number;
    range?: number;
    cooldown?: number;
    sight: number;
    popBonus?: number;
    auraRadius?: number;
    passiveIncome?: Partial<Resources>;
    level: number;
    built: boolean;
    buildProgress: number;
    attachment?: WallAttachmentType;
    gateOpen?: boolean;
    gateManual?: boolean;
    rallyX?: number;
    rallyY?: number;
    rallyResource?: ResourceType;
    canRally?: boolean;
    builderCount?: number;
    connectedWallCount?: number;
    connectedWallDamagedCount?: number;
    garrisonedCount?: number;
    garrisonCapacity?: number;
    bellActive?: boolean;
    relicCount?: number;
    autoReseedFarms?: boolean;
    autoRecruitUnit?: UnitType | null;
    typeUpgrading?: boolean;
    queue: TrainQueueItem[];
  };
  primaryUnit?: {
    id: number;
    type: UnitType;
    generalId?: GeneralId;
    team: Team;
    hp: number;
    maxHp: number;
    attack: number;
    armor: number;
    pierceArmor: number;
    speed: number;
    range: number;
    cooldown: number;
    sight: number;
    popCost: number;
    damageReduction?: number;
    bonusVsCavalry?: number;
    bonusVsArmor?: number;
    bonusVsBuildings?: number;
    bonusVsWalls?: number;
    healAmount?: number;
    stance: UnitStance;
    formation: FormationType;
    passengers: number;
    transportCapacity: number;
    carryResource?: ResourceType;
    carryAmount: number;
    workerTask?: 'idle' | 'gather' | 'build' | 'move';
    kills?: number;
    vetRank?: number;
    carryingRelic?: boolean;
    canConvert?: boolean;
    convertReady?: boolean;
    autoScout?: boolean;
    abilityName?: LocalizedText;
    abilityDesc?: LocalizedText;
    abilityCooldown?: number;
    abilityMaxCooldown?: number;
    abilityActiveTimer?: number;
    auraActive: boolean;
    counterTargeting?: boolean;
    syncMarch?: boolean;
    autoKite?: boolean;
    autoRetreat?: boolean;
    retreating?: boolean;
    escorting?: boolean;
    shieldWall?: boolean;
    holdFire?: boolean;
    queuedOrderCount?: number;
  };
  unitCounts?: { type: UnitType; generalId?: GeneralId; count: number }[];
  totalSelectedUnits: number;
  hasWorkerSelected: boolean;
  allWorkersSelected: boolean;
  hasRangedSelected?: boolean;
}
