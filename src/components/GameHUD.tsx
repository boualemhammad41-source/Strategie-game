import React, { useEffect, useState } from 'react';
import {
  AGES,
  BUILDING_LIST_BY_CATEGORY,
  BUILDINGS,
  canAfford,
  CIVILIZATIONS,
  GENERAL_LIST,
  GENERALS,
  getCampaignChapter,
  getUpgradeCost,
  MAP_TYPES,
  TECHS,
  UNITS,
  WALL_ATTACHMENT_LIST,
  WALL_ATTACHMENTS,
} from '../game/catalog';
import {
  ArmyFilterCategory,
  BuildingType,
  CampaignId,
  CivId,
  CommandMode,
  ControlGroupRole,
  ControlGroupSummary,
  DragShape,
  EconomyAllocation,
  FormationType,
  GeneralId,
  HudSnapshot,
  Lang,
  Resources,
  ResourceType,
  TechId,
  UnitType,
  WallAttachmentType,
} from '../game/types';
import {
  ArrowUpCircle,
  Bell,
  Castle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Crown,
  DoorOpen,
  EyeOff,
  Flag,
  Flame,
  Footprints,
  GitFork,
  Hammer,
  HardHat,
  HeartPulse,
  Info,
  Layers,
  ListPlus,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Mountain,
  MousePointerClick,
  Pause,
  Play,
  RectangleHorizontal,
  RefreshCw,
  Repeat,
  RotateCcw,
  Save,
  Scale,
  Shield,
  ShieldAlert,
  Skull,
  Square,
  SquareDashedMousePointer,
  Sun,
  Sunrise,
  Sunset,
  Sword,
  Target,
  Trash2,
  Trees,
  Triangle,
  Users,
  Volume2,
  VolumeX,
  Wheat,
  Wifi,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

function getCivBuildingCost(civ: CivId, type: BuildingType): Resources {
  const base = BUILDINGS[type].cost;
  if (civ === 'ottoman' && (type === 'siege_workshop' || type === 'cannon_tower')) {
    return {
      food: Math.round(base.food * 0.85),
      wood: Math.round(base.wood * 0.85),
      stone: Math.round(base.stone * 0.85),
      gold: Math.round(base.gold * 0.85),
    };
  }
  if (civ === 'english' && type === 'farm') {
    return { ...base, wood: Math.round(base.wood * 0.85) };
  }
  if (civ === 'islamic' && base.wood > 0) {
    return { ...base, wood: Math.round(base.wood * 0.9) };
  }
  return base;
}

function getCivTechCost(civ: CivId, tid: TechId): Resources {
  const base = TECHS[tid].cost;
  if (civ === 'abbasid') {
    return {
      food: Math.round(base.food * 0.85),
      wood: Math.round(base.wood * 0.85),
      stone: Math.round(base.stone * 0.85),
      gold: Math.round(base.gold * 0.85),
    };
  }
  return base;
}

interface GameHUDProps {
  hud: HudSnapshot;
  lang: Lang;
  muted: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  controlGroups: ControlGroupSummary[];
  gameSpeed: 1 | 1.5 | 2;
  buildDrawerSignal: number;
  onCycleGameSpeed: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCancelQueueItem: (buildingId: number, index: number) => void;
  onToggleTownBell: (buildingId: number) => void;
  onUngarrisonAll: (buildingId: number) => void;
  onDemolishBuilding: (buildingId: number) => void;
  onToggleAutoReseedFarms: () => void;
  onReturnToTitle: () => void;
  onControlGroupClick: (slot: number, assign: boolean) => void;
  onSaveGame: () => void;
  onJumpToLastAlert: () => void;
  onUpgradeConnectedWalls: (wallId: number) => void;
  onRepairConnectedWalls: (wallId: number) => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleDragSelect: () => void;
  onSetCommandMode: (mode: CommandMode) => void;
  onSelectDragShape: (shape: DragShape) => void;
  onHoldPosition: () => void;
  onClearSelection: () => void;
  onStartPlaceBuilding: (type: BuildingType | null) => void;
  onStartPlaceAttachment: (type: WallAttachmentType | null) => void;
  onAttachToSelectedWall: (type: WallAttachmentType) => void;
  onToggleGateManual: (wallId: number) => void;
  onSetGateAuto: (wallId: number) => void;
  onQueueUnit: (buildingId: number, unit: UnitType) => void;
  onQueueGeneral: (buildingId: number, general: GeneralId) => void;
  onResearchTech: (buildingId: number, tech: TechId) => void;
  onUpgradeBuilding: (buildingId: number) => void;
  onAdvanceAge: () => void;
  onMarketTrade: (res: 'food' | 'wood' | 'stone', mode: 'buy' | 'sell') => void;
  onDisembarkSiege: (towerId: number) => void;
  onLayTrap: () => void;
  onMinimapClick: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onSelectIdleWorker: () => void;
  onSelectAllArmy: () => void;
  onSelectArmyCategory: (category: ArmyFilterCategory) => void;
  onCycleProductionBuilding: () => void;
  onSendExtraWorker: (buildingId: number) => void;
  onSetSmartAutoEconomy: (enabled: boolean, plan?: Partial<EconomyAllocation>) => void;
  onToggleAutoScout: () => void;
  onActivateGeneralAbility: (unitId: number) => void;
  onSetFormation: (formation: FormationType) => void;
  onOrganizeArmy: () => void;
  onToggleUnitTactic: (tactic: 'counterTargeting' | 'syncMarch' | 'autoKite' | 'autoRetreat' | 'shieldWall' | 'holdFire') => void;
  onVolleyFire: () => void;
  onNextCampaignChapter?: (nextId: CampaignId) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  lanPingMs?: number | null;
  onLanRematch?: () => void;
  queueMode: boolean;
  onToggleQueueMode: () => void;
  onClearWaypoints: () => void;
  onKillUnits: () => void;
  onSetAutoRecruit: (buildingId: number, unitType: UnitType | null) => void;
  onAdvanceCampaignDialogue?: (skipAll?: boolean) => void;
}

type BuildTab = 'economic' | 'military' | 'defense' | 'wall';

function CostLine({ cost, have }: { cost: Resources; have: Resources }) {
  const items: { key: keyof Resources; label: string; color: string }[] = [
    { key: 'food', label: 'F', color: '#f87171' },
    { key: 'wood', label: 'W', color: '#d97706' },
    { key: 'stone', label: 'S', color: '#d6d3d1' },
    { key: 'gold', label: 'G', color: '#facc15' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums leading-none">
      {items.map((it) => {
        const val = cost[it.key];
        if (!val) return null;
        const ok = have[it.key] >= val;
        return (
          <span key={it.key} style={{ color: ok ? it.color : '#ef4444' }} className="font-semibold">
            {val}
            {it.label}
          </span>
        );
      })}
    </div>
  );
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  lang,
  muted,
  minimapRef,
  controlGroups,
  gameSpeed,
  buildDrawerSignal,
  onCycleGameSpeed,
  onZoomIn,
  onZoomOut,
  onCancelQueueItem,
  onToggleTownBell,
  onUngarrisonAll,
  onDemolishBuilding,
  onToggleAutoReseedFarms,
  onReturnToTitle,
  onControlGroupClick,
  onSaveGame,
  onJumpToLastAlert,
  onUpgradeConnectedWalls,
  onRepairConnectedWalls,
  onToggleLang,
  onToggleMute,
  onTogglePause,
  onRestart,
  onToggleDragSelect,
  onSetCommandMode,
  onSelectDragShape,
  onHoldPosition,
  onClearSelection,
  onStartPlaceBuilding,
  onStartPlaceAttachment,
  onAttachToSelectedWall,
  onToggleGateManual,
  onSetGateAuto,
  onQueueUnit,
  onQueueGeneral,
  onResearchTech,
  onUpgradeBuilding,
  onAdvanceAge,
  onMarketTrade,
  onDisembarkSiege,
  onLayTrap,
  onMinimapClick,
  onSelectIdleWorker,
  onSelectAllArmy,
  onSelectArmyCategory,
  onCycleProductionBuilding,
  onSendExtraWorker,
  onSetSmartAutoEconomy,
  onToggleAutoScout,
  onActivateGeneralAbility,
  onSetFormation,
  onOrganizeArmy,
  onToggleUnitTactic,
  onVolleyFire,
  onNextCampaignChapter,
  isFullscreen,
  onToggleFullscreen,
  lanPingMs,
  onLanRematch,
  queueMode,
  onToggleQueueMode,
  onClearWaypoints,
  onKillUnits,
  onSetAutoRecruit,
  onAdvanceCampaignDialogue,
}) => {
  const [buildTab, setBuildTab] = useState<BuildTab>('economic');
  const [dockOpen, setDockOpen] = useState(true);
  const [showBuildDrawer, setShowBuildDrawer] = useState(false);
  const [ecoModalOpen, setEcoModalOpen] = useState(false);
  const [unitTab, setUnitTab] = useState<'orders' | 'formations' | 'tactics' | 'build' | 'info'>('orders');
  const [bldTab, setBldTab] = useState<'train' | 'tech' | 'manage' | 'info'>('train');

  useEffect(() => {
    if (buildDrawerSignal > 0) {
      setShowBuildDrawer((v) => {
        const next = !v;
        setUnitTab(next ? 'build' : 'orders');
        return next;
      });
      setDockOpen(true);
    }
  }, [buildDrawerSignal]);

  const isAr = lang === 'ar';
  const t = (ar: string, en: string) => (isAr ? ar : en);
  const dir = isAr ? 'rtl' : 'ltr';
  const p = hud.player;
  const sel = hud.selectedSummary;
  const nextAge = p.age < 4 ? AGES[(p.age + 1) as 2 | 3 | 4] : null;
  const nextAgeCost: Resources | null = nextAge
    ? p.civId === 'crusader'
      ? {
          food: Math.round(nextAge.cost.food * 0.9),
          wood: Math.round(nextAge.cost.wood * 0.9),
          stone: Math.round(nextAge.cost.stone * 0.9),
          gold: Math.round(nextAge.cost.gold * 0.9),
        }
      : nextAge.cost
    : null;
  const canAdvanceAge = Boolean(nextAgeCost && !p.advancingToAge && canAfford(p.resources, nextAgeCost));
  const playerCivDef = CIVILIZATIONS[hud.playerCiv];
  const dayLabel =
    hud.dayPhase === 'dawn'
      ? t('فجر', 'Dawn')
      : hud.dayPhase === 'day'
      ? t('نهار', 'Day')
      : hud.dayPhase === 'dusk'
      ? t('غروب', 'Dusk')
      : t('ليل', 'Night');
  const weatherLabel =
    hud.weather === 'rain'
      ? t('مطر', 'Rain')
      : hud.weather === 'storm'
      ? t('عاصفة', 'Storm')
      : hud.weather === 'mist'
      ? t('ضباب', 'Mist')
      : '';

  const localTeam = hud.localTeam;
  const localFaction = hud.localFaction || localTeam;
  const selectedWall =
    sel?.kind === 'building' && sel.building?.type === 'wall' && (sel.building.faction || sel.building.team) === localFaction
      ? sel.building
      : null;
  const hasWorkerSelected = Boolean(sel?.hasWorkerSelected);
  const allWorkersSelected = Boolean(sel?.allWorkersSelected);
  const workerBuildOpen = showBuildDrawer && hasWorkerSelected;

  const selBld = sel?.kind === 'building' ? sel.building : undefined;
  const selBldDef = selBld ? BUILDINGS[selBld.type] : undefined;
  const isOwnBld = Boolean(selBld && (selBld.faction || selBld.team) === localFaction);
  const bldTrains = selBldDef?.trains?.filter((ut) => !UNITS[ut].civOnly || UNITS[ut].civOnly === p.civId) || [];
  const bldCanMountWall = Boolean(selBld && selBld.type === 'wall' && !selBld.attachment);
  const bldHasTrainTab = Boolean(
    isOwnBld && selBld?.built && (bldTrains.length > 0 || selBldDef?.trainsGenerals || bldCanMountWall)
  );
  const bldTechs = selBldDef?.techs?.filter((tid) => !TECHS[tid].civOnly || TECHS[tid].civOnly === p.civId) || [];
  const bldHasTechTab = Boolean(isOwnBld && selBld?.built && (bldTechs.length > 0 || selBld?.type === 'market'));

  useEffect(() => {
    if (selBld) {
      if (isOwnBld && selBld.built) {
        if (bldHasTrainTab) setBldTab('train');
        else if (bldHasTechTab) setBldTab('tech');
        else setBldTab('manage');
      } else if (isOwnBld) {
        setBldTab('manage');
      } else {
        setBldTab('info');
      }
      setShowBuildDrawer(false);
    }
  }, [selBld?.id, selBld?.built, isOwnBld, bldHasTrainTab, bldHasTechTab]);

  useEffect(() => {
    if (sel?.kind !== 'building' && sel?.primaryUnit) {
      if (!hasWorkerSelected && unitTab === 'build') {
        setUnitTab('orders');
      } else if (allWorkersSelected && (unitTab === 'formations' || unitTab === 'tactics')) {
        setUnitTab('orders');
      }
    }
  }, [sel?.kind, sel?.primaryUnit?.id, hasWorkerSelected, allWorkersSelected, unitTab]);

  const effectiveBldTab: 'train' | 'tech' | 'manage' | 'info' =
    bldTab === 'train' && bldHasTrainTab
      ? 'train'
      : bldTab === 'tech' && bldHasTechTab
      ? 'tech'
      : bldTab === 'manage' && isOwnBld
      ? 'manage'
      : bldTab === 'info'
      ? 'info'
      : bldHasTrainTab
      ? 'train'
      : bldHasTechTab
      ? 'tech'
      : isOwnBld
      ? 'manage'
      : 'info';

  const effectiveUnitTab: 'orders' | 'formations' | 'tactics' | 'build' | 'info' =
    workerBuildOpen
      ? 'build'
      : unitTab === 'build' && hasWorkerSelected
      ? 'build'
      : (unitTab === 'formations' || unitTab === 'tactics') && !allWorkersSelected
      ? unitTab
      : unitTab === 'info'
      ? 'info'
      : 'orders';

  const formatPassiveIncome = (inc?: Partial<Resources>) => {
    if (!inc) return '';
    const parts: string[] = [];
    if (inc.food) parts.push(`+${inc.food}F`);
    if (inc.wood) parts.push(`+${inc.wood}W`);
    if (inc.stone) parts.push(`+${inc.stone}S`);
    if (inc.gold) parts.push(`+${inc.gold}G`);
    return parts.length ? `${parts.join(' ')}/s` : '';
  };

  const workerTaskLabel = (task?: 'idle' | 'gather' | 'build' | 'move') =>
    task === 'idle'
      ? t('خامل', 'Idle')
      : task === 'build'
      ? t('يبني', 'Building')
      : task === 'gather'
      ? t('يجمع', 'Gathering')
      : t('يتحرك', 'Moving');

  const resLabel = (res?: ResourceType) =>
    res === 'food'
      ? t('طعام', 'Food')
      : res === 'wood'
      ? t('خشب', 'Wood')
      : res === 'stone'
      ? t('حجارة', 'Stone')
      : t('ذهب', 'Gold');

  useEffect(() => {
    if (!hasWorkerSelected && showBuildDrawer) {
      setShowBuildDrawer(false);
    }
  }, [hasWorkerSelected, showBuildDrawer]);

  const setResourceRatio = (targetKey: ResourceType, rawVal: number, splitRestEvenly = false) => {
    const val = Math.max(0, Math.min(100, Math.round(rawVal)));
    const allKeys: ResourceType[] = ['food', 'wood', 'stone', 'gold'];
    const others = allKeys.filter((k) => k !== targetKey);
    const rem = 100 - val;
    const cur = hud.economyPlan;
    const otherSum = others.reduce((s, k) => s + cur[k], 0);
    const next: EconomyAllocation = { ...cur, [targetKey]: val };

    const exactOthers = others.map((k) => ({
      k,
      val:
        splitRestEvenly || otherSum <= 0
          ? rem / others.length
          : (cur[k] / otherSum) * rem,
    }));
    exactOthers.forEach((o) => {
      next[o.k] = Math.floor(o.val);
    });
    let left = rem - others.reduce((s, k) => s + next[k], 0);
    exactOthers
      .map((o) => ({ k: o.k, frac: o.val - next[o.k] }))
      .sort((a, b) => b.frac - a.frac)
      .forEach((o) => {
        if (left > 0) {
          next[o.k] += 1;
          left--;
        }
      });
    onSetSmartAutoEconomy(true, next);
  };

  const applyLowestNeedPlan = () => {
    const order = (['food', 'wood', 'stone', 'gold'] as ResourceType[]).sort(
      (a, b) => p.resources[a] - p.resources[b]
    );
    const next: EconomyAllocation = { food: 25, wood: 25, stone: 25, gold: 25 };
    const weights = [40, 30, 20, 10];
    order.forEach((k, idx) => {
      next[k] = weights[idx];
    });
    onSetSmartAutoEconomy(true, next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 h-[100dvh] max-h-[100dvh] w-full overflow-hidden flex flex-col justify-between hud-shell" dir={dir}>
      {/* === TOP RESOURCE & UTILITY BAR === */}
      <header className="pointer-events-auto shrink-0 flex items-center justify-between gap-2 bg-[#171411]/94 backdrop-blur-sm border-b border-[#d4a94d]/28 px-2.5 py-1.5 text-xs hud-topbar">
        <div className="flex items-center gap-3 overflow-x-auto hud-scroll tabular-nums min-w-0 hud-topbar-resources">
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={t('طعام', 'Food')}>
            <Wheat className="w-3.5 h-3.5 text-red-400" />
            <span className="font-semibold text-[#f3ece0]">{Math.floor(p.resources.food)}</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={t('خشب', 'Wood')}>
            <Trees className="w-3.5 h-3.5 text-amber-500" />
            <span className="font-semibold text-[#f3ece0]">{Math.floor(p.resources.wood)}</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={t('حجارة', 'Stone')}>
            <Mountain className="w-3.5 h-3.5 text-stone-300" />
            <span className="font-semibold text-[#f3ece0]">{Math.floor(p.resources.stone)}</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={t('ذهب', 'Gold')}>
            <Coins className="w-3.5 h-3.5 text-yellow-400" />
            <span className="font-semibold text-[#f3ece0]">{Math.floor(p.resources.gold)}</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0 text-[#cbd5e1]" title={t('السكان', 'Population')}>
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span className="font-semibold">
              {p.population}/{p.popCap}
            </span>
          </div>
          <span className="hidden min-[480px]:inline text-[#d4a94d]/50">·</span>
          <div className="hidden min-[480px]:flex items-center gap-1 whitespace-nowrap shrink-0">
            <Crown className="w-3.5 h-3.5 text-[#d4a94d]" />
            <span className="text-[#f3ece0] font-semibold">{AGES[p.age].name[lang]}</span>
            {p.advancingToAge ? (
              <span className="text-sky-300 tabular-nums">
                {Math.round((p.ageProgress / Math.max(1, p.ageTotalTime)) * 100)}%
              </span>
            ) : nextAge && nextAgeCost ? (
              <button
                onClick={onAdvanceAge}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  canAdvanceAge
                    ? 'bg-[#d4a94d] text-[#141210] hover:bg-[#e5bf69]'
                    : 'bg-[#2a241f] text-[#a8a29e] hover:bg-[#362f28]'
                }`}
                title={`${nextAgeCost.food}F ${nextAgeCost.wood}W ${nextAgeCost.stone}S ${nextAgeCost.gold}G`}
              >
                {t('تطوير', 'Age Up')}
              </button>
            ) : null}
          </div>
          <span className="hidden lg:inline text-[#d4a94d]/50">·</span>
          <div className="hidden lg:flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[#cbd5e1]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: playerCivDef.accent }} />
            <span className="font-semibold text-[#f3ece0]">{playerCivDef.name[lang]}</span>
            <span className="text-[#d4a94d]/45">·</span>
            {hud.weather === 'storm' ? (
              <CloudLightning className="w-3.5 h-3.5 text-sky-300" />
            ) : hud.weather === 'rain' ? (
              <CloudRain className="w-3.5 h-3.5 text-sky-300" />
            ) : hud.weather === 'mist' ? (
              <CloudFog className="w-3.5 h-3.5 text-stone-300" />
            ) : hud.dayPhase === 'dawn' ? (
              <Sunrise className="w-3.5 h-3.5 text-amber-300" />
            ) : hud.dayPhase === 'dusk' ? (
              <Sunset className="w-3.5 h-3.5 text-orange-300" />
            ) : hud.dayPhase === 'night' ? (
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-yellow-300" />
            )}
            <span>
              {dayLabel}
              {weatherLabel ? ` · ${weatherLabel}` : ''}
            </span>
            {hud.matchFormat !== '1v1' && (
              <>
                <span className="text-[#d4a94d]/45">·</span>
                <span className="px-1.5 py-0.5 rounded bg-teal-950/70 border border-teal-400/40 text-teal-200 font-bold text-[10px]">
                  {hud.matchFormat}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 hud-topbar-actions">
          {hud.isMultiplayer && (
            <div
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-emerald-950/80 border border-emerald-400/40 text-[10px] font-bold text-emerald-200 tabular-nums whitespace-nowrap shrink-0"
              title={t('متصل عبر شبكة Wi-Fi (LAN)', 'Connected via Wi-Fi LAN')}
            >
              <Wifi className="w-3 h-3 text-emerald-300" />
              <span>{hud.matchFormat === '2v1' ? '2v1 Co-op' : hud.matchFormat === '2v2' ? '2v2 Co-op' : 'PvP'}</span>
              {typeof lanPingMs === 'number' && <span>{lanPingMs}ms</span>}
            </div>
          )}
          <button
            onClick={onToggleDragSelect}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              hud.dragSelectMode
                ? 'bg-[#d4a94d] text-[#141210]'
                : 'bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]'
            }`}
            title={t('تبديل التحديد بالسحب', 'Toggle Drag Box Selection')}
          >
            <SquareDashedMousePointer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {hud.dragSelectMode ? t('تحديد: تشغيل', 'Box: ON') : t('تحديد: إيقاف', 'Box: OFF')}
            </span>
          </button>

          {!hud.isMultiplayer && (
            <button
              onClick={onCycleGameSpeed}
              className={`px-2 py-1 rounded text-[11px] font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                gameSpeed > 1
                  ? 'bg-amber-900/75 text-amber-200 border border-amber-400/40'
                  : 'bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]'
              }`}
              title={t('سرعة اللعبة', 'Game Speed')}
            >
              {gameSpeed}×
            </button>
          )}

          {!hud.isMultiplayer && (
            <button
              onClick={onSaveGame}
              className="p-1.5 rounded bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]"
              title={t('حفظ المعركة', 'Save Battle')}
              aria-label="Save"
            >
              <Save className="w-3.5 h-3.5 text-emerald-300" />
            </button>
          )}
          <button
            onClick={onToggleFullscreen}
            className={`p-1.5 rounded transition-colors ${
              isFullscreen ? 'bg-[#d4a94d] text-[#141210]' : 'bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]'
            }`}
            title={isFullscreen ? t('إنهاء ملء الشاشة', 'Exit Fullscreen') : t('ملء الشاشة', 'Fullscreen')}
            aria-label="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onToggleLang}
            className="px-2 py-1 rounded bg-[#26211c] text-[#d4a94d] text-[11px] font-bold hover:bg-[#332c25] whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button
            onClick={onToggleMute}
            className="p-1.5 rounded bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]"
            aria-label="Audio"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onTogglePause}
            className="p-1.5 rounded bg-[#26211c] text-[#e7e5e4] hover:bg-[#332c25]"
            aria-label="Pause"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* === ALERT BANNER & MINIMAP === */}
      <div className="relative flex-1 min-h-0 overflow-hidden flex items-start justify-between p-2 pointer-events-none hud-middle-row">
        {/* Placement / Mode Indicator */}
        <div className="flex flex-col gap-1.5 max-w-[260px] max-h-full overflow-y-auto hud-scroll min-w-0 hud-left-rail">
          {(hud.placingBuilding || hud.placingWallAttachment || hud.commandMode !== 'none') && (
            <div className="pointer-events-auto flex items-center gap-2 bg-[#171411]/90 border border-[#d4a94d]/50 rounded px-2.5 py-1.5 text-xs">
              <span className="text-[#f3ece0] font-semibold">
                {hud.placingBuilding === 'wall'
                  ? t('اسحب لرسم خط سور متصل', 'Drag to draw a connected wall line')
                  : hud.placingBuilding
                  ? `${t('بناء:', 'Place:')} ${BUILDINGS[hud.placingBuilding].name[lang]}`
                  : hud.placingWallAttachment
                  ? `${t('تركيب على السور:', 'Mount on Wall:')} ${WALL_ATTACHMENTS[hud.placingWallAttachment].name[lang]}`
                  : hud.commandMode === 'move'
                  ? t('اضغط الوجهة للحركة', 'Tap destination to move')
                  : hud.commandMode === 'attack'
                  ? t('اضغط الهدف للهجوم', 'Tap target to attack')
                  : hud.commandMode === 'attack_move'
                  ? t('اضغط الوجهة للهجوم أثناء التقدم (X)', 'Tap destination to Attack-Move (X)')
                  : hud.commandMode === 'drag_line'
                  ? hud.dragShape === 'circle'
                    ? t('اسحب على الخريطة لرسم دائرة اصطفاف الجيش', 'Drag across map to draw a Circle formation')
                    : hud.dragShape === 'triangle'
                    ? t('اسحب على الخريطة لرسم مثلث اصطفاف الجيش', 'Drag across map to draw a Triangle formation')
                    : hud.dragShape === 'rectangle'
                    ? t('اسحب على الخريطة لرسم مستطيل اصطفاف الجيش', 'Drag across map to draw a Rectangle formation')
                    : hud.dragShape === 'square'
                    ? t('اسحب على الخريطة لرسم مربع اصطفاف الجيش', 'Drag across map to draw a Square formation')
                    : t('اسحب على الخريطة لرسم خط اصطفاف الجيش', 'Drag across map to draw a Battle Line')
                  : hud.commandMode === 'ally_ping'
                  ? t('اضغط على الخريطة لتوجيه جيش الحليف', 'Tap map to rally Allied forces')
                  : hud.commandMode === 'attack_ground'
                  ? t('اضغط نقطة أرضية لقصفها (يقطع الأشجار أيضاً!)', 'Tap ground to bombard (cuts trees too!)')
                  : hud.commandMode === 'convert'
                  ? t('اضغط على جندي معادٍ لتحويله', 'Tap enemy unit to convert')
                  : hud.commandMode === 'garrison'
                  ? t('اضغط على مركز المدينة أو برج للتحصّن', 'Tap Town Center or Tower to garrison')
                  : hud.commandMode === 'defend'
                  ? t('اضغط موقع الدفاع', 'Tap area to defend')
                  : hud.commandMode === 'protect'
                  ? t('اضغط المبنى لحمايته', 'Tap friendly building to protect')
                  : hud.commandMode === 'patrol'
                  ? t('اضغط نقطة الدورية', 'Tap patrol waypoint')
                  : hud.commandMode === 'board_siege'
                  ? t('اضغط برج الحصار للصعود', 'Tap Siege Tower to board')
                  : hud.commandMode === 'pincer'
                  ? t('اضغط الهدف لتطويقه بحركة الكماشة (وسط + جناحين)', 'Tap target to launch 3-prong Pincer flank')
                  : hud.commandMode === 'escort'
                  ? t('اضغط على وحدة صديقة (منجنيق/قائد/راهب) لمرافقتها وحمايتها', 'Tap a friendly unit (Siege/General/Monk) to escort')
                  : hud.commandMode === 'set_rally'
                  ? t('اضغط نقطة التجمع (أو انقر على مورد لجمع العمال تلقائياً)', 'Tap rally point (or resource node for auto-gather)')
                  : ''}
              </span>
              <button
                onClick={() => {
                  onStartPlaceBuilding(null);
                  onStartPlaceAttachment(null);
                  onSetCommandMode('none');
                }}
                className="p-0.5 text-red-400 hover:text-red-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {hud.alertText && (
            <div className="bg-[#171411]/88 border border-[#d4a94d]/40 rounded px-2.5 py-1 text-xs font-semibold text-[#fde68a]">
              {hud.alertText[lang]}
            </div>
          )}

          {/* Wonder Victory Countdown Pill */}
          {hud.wonderOwner && (
            <div className={`bg-[#171411]/92 border rounded px-2.5 py-1 text-[11px] font-bold tabular-nums flex items-center gap-1.5 ${
              hud.wonderOwner === localTeam
                ? 'border-yellow-400/70 text-yellow-200'
                : 'border-red-500/70 text-red-200'
            }`}>
              <Crown className="w-3.5 h-3.5" />
              <span>
                {hud.wonderOwner === localTeam
                  ? t(`نصر العجيبة: ${formatTime(hud.wonderTimeLeft)}`, `Wonder Victory: ${formatTime(hud.wonderTimeLeft)}`)
                  : t(`عجيبة العدو: ${formatTime(hud.wonderTimeLeft)}`, `Enemy Wonder: ${formatTime(hud.wonderTimeLeft)}`)}
              </span>
            </div>
          )}

          {/* Relics Counter (when relics collected or held) */}
          {(hud.relicsHeldPlayer > 0 || hud.relicsHeldEnemy > 0) && (
            <div className="bg-[#171411]/88 border border-amber-400/40 rounded px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
              {t(`الآثار: ${hud.relicsHeldPlayer}/${hud.totalRelics}`, `Relics: ${hud.relicsHeldPlayer}/${hud.totalRelics}`)}
            </div>
          )}

          {/* Capturable Neutral Strongholds Status */}
          {hud.neutralSites.length > 0 && (
            <div className="bg-[#171411]/88 border border-[#d4a94d]/30 rounded px-2.5 py-0.5 text-[10px] font-semibold text-[#e7e5e4] tabular-nums flex items-center gap-1.5">
              <span className="text-[#d4a94d]">{t('المعاقل', 'Sites')}:</span>
              <div className="flex items-center gap-1">
                {hud.neutralSites.map((s) => (
                  <span
                    key={s.id}
                    title={`${s.name[lang]} (${s.kind === 'merc_camp' ? t('مرتزقة', 'Mercs') : t('منجم', 'Mine')})`}
                    className={`inline-block w-2 h-2 rounded-sm ${
                      s.owner === localTeam
                        ? 'bg-sky-400'
                        : s.owner === 'neutral'
                        ? 'bg-amber-400/70'
                        : 'bg-red-400'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Campaign Chapter Objectives Panel */}
          {hud.gameMode === 'campaign' && hud.campaignObjectives.length > 0 && (
            <div className="bg-[#171411]/90 border border-[#d4a94d]/45 rounded px-2.5 py-1.5 text-[11px] text-[#f3ece0] tabular-nums flex flex-col gap-1">
              {hud.campaignId && (
                <div className="text-[10px] font-bold text-[#fde68a] truncate">
                  {getCampaignChapter(hud.campaignId)?.title[lang]}
                </div>
              )}
              {hud.campaignObjectives.map((obj) => (
                <div key={obj.id} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex items-center gap-1 min-w-0">
                    {obj.done ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-3 h-3 text-stone-400 shrink-0" />
                    )}
                    <span className={obj.done ? 'text-emerald-200 line-through opacity-80 truncate' : 'text-[#e7e5e4] truncate'}>
                      {obj.label[lang]}
                    </span>
                  </span>
                  <span className={obj.done ? 'text-emerald-300 font-bold shrink-0' : 'text-[#cbd5e1] shrink-0'}>
                    {Math.min(obj.progress, obj.target)}/{obj.target}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Campaign Interactive Story Dialogue Card */}
          {hud.gameMode === 'campaign' &&
            hud.phase === 'playing' &&
            hud.campaignDialogue &&
            hud.campaignDialogue.length > 0 && (
              <div className="pointer-events-auto bg-[#17130f]/95 border border-[#d4a94d]/75 rounded-lg px-3 py-2 text-start shadow-xl max-w-[300px] sm:max-w-[340px]">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Crown className="w-3.5 h-3.5 text-[#d4a94d] shrink-0" />
                    <span className="text-[11px] font-bold text-[#fde68a] truncate">
                      {hud.campaignDialogue[0].speaker[lang]}
                    </span>
                    {hud.campaignDialogue[0].speakerTitle && (
                      <span className="text-[9px] text-[#a8a29e] truncate">
                        · {hud.campaignDialogue[0].speakerTitle[lang]}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => onAdvanceCampaignDialogue?.(true)}
                    className="p-0.5 text-[#a8a29e] hover:text-white shrink-0"
                    title={t('إغلاق الحوار', 'Close Dialogue')}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-[11px] text-[#f5efe4] leading-relaxed">
                  {hud.campaignDialogue[0].text[lang]}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-[9px] text-[#a8a29e] tabular-nums">
                    {hud.campaignDialogue.length > 1
                      ? t(`متبقي ${hud.campaignDialogue.length - 1}`, `${hud.campaignDialogue.length - 1} more`)
                      : ''}
                  </span>
                  <button
                    onClick={() => onAdvanceCampaignDialogue?.(false)}
                    className="px-2 py-0.5 rounded bg-[#d4a94d] text-[#141210] text-[10px] font-bold hover:bg-[#e5bf69]"
                  >
                    {hud.campaignDialogue.length > 1 ? t('التالي', 'Next') : t('حسناً', 'Got it')}
                  </button>
                </div>
              </div>
            )}

          {/* Mode Objective Pill (Survival / Conquest) */}
          {hud.gameMode === 'survival' && (
            <div className="bg-[#171411]/88 border border-amber-500/45 rounded px-2.5 py-1 text-[11px] font-semibold text-amber-200 tabular-nums">
              {t(`الموجة ${hud.waveNumber}/${hud.maxWaves}`, `Wave ${hud.waveNumber}/${hud.maxWaves}`)} ·{' '}
              {t(`التالية: ${hud.nextWaveIn}ث`, `Next: ${hud.nextWaveIn}s`)}
            </div>
          )}
          {hud.gameMode === 'conquest' && (
            <div className="bg-[#171411]/88 border border-sky-400/45 rounded px-2.5 py-1 text-[11px] font-semibold text-[#f3ece0] tabular-nums flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-sky-300">{t('أنت', 'You')}: {Math.round(hud.playerControlScore)}%</span>
                <span className="text-white/30">|</span>
                <span className="text-red-300">{t('العدو', 'Enemy')}: {Math.round(hud.enemyControlScore)}%</span>
              </div>
              {hud.controlPoints.length > 0 && (
                <div className="flex items-center gap-1.5 text-[10px]">
                  {hud.controlPoints.map((cp) => (
                    <span
                      key={cp.id}
                      className="flex items-center gap-1 text-[#cbd5e1]"
                      title={cp.name[lang]}
                    >
                      <span
                        className={`inline-block w-2 h-2 rounded-full ${
                          cp.owner === localTeam
                            ? 'bg-sky-400'
                            : cp.owner === 'neutral'
                            ? 'bg-stone-400'
                            : 'bg-red-400'
                        }`}
                      />
                    </span>
                  ))}
                  <span className="text-[#a8a29e] truncate">{t('المعالم', 'Landmarks')}</span>
                </div>
              )}
            </div>
          )}

          {/* Control Groups 1–5 (Double-tap/press jumps camera + squad icon + mini HP bar) */}
          <div className="pointer-events-auto flex items-start gap-1 pt-0.5 hud-control-groups">
            {controlGroups.map((grp, idx) => {
              const slot = idx + 1;
              const cnt = grp.count;
              const hasSelection = hud.selectedUnitIds.length > 0;
              const hpPct = Math.round(grp.hpRatio * 100);
              const hpColor =
                grp.hpRatio > 0.6 ? 'bg-emerald-400' : grp.hpRatio > 0.28 ? 'bg-amber-400' : 'bg-red-500';
              const renderRoleIcon = (role: ControlGroupRole) => {
                const cls = 'w-2.5 h-2.5 shrink-0';
                switch (role) {
                  case 'infantry':
                    return <Sword className={`${cls} text-amber-200`} />;
                  case 'ranged':
                    return <Crosshair className={`${cls} text-sky-300`} />;
                  case 'cavalry':
                    return <Zap className={`${cls} text-yellow-300`} />;
                  case 'siege':
                    return <Flame className={`${cls} text-orange-400`} />;
                  case 'worker':
                    return <Hammer className={`${cls} text-stone-300`} />;
                  case 'general':
                    return <Crown className={`${cls} text-yellow-400`} />;
                  case 'monk':
                    return <HeartPulse className={`${cls} text-emerald-300`} />;
                  default:
                    return <Users className={`${cls} text-amber-100`} />;
                }
              };
              return (
                <div key={slot} className="flex flex-col items-center gap-0.5">
                  <button
                    onClick={() => onControlGroupClick(slot, false)}
                    className={`min-w-[38px] h-[30px] px-1.5 py-0.5 rounded border text-[10px] font-bold tabular-nums transition-colors flex flex-col justify-between items-center ${
                      cnt > 0
                        ? grp.active
                          ? 'bg-[#3d3121]/95 border-[#facc15] text-[#fef08a] shadow-sm'
                          : 'bg-[#2a241d]/92 border-[#d4a94d]/55 text-[#fde68a] hover:bg-[#3a3126]'
                        : 'bg-[#171411]/75 border-white/10 text-[#a8a29e]'
                    }`}
                    title={t(
                      `مجموعة ${slot} (Ctrl+${slot} للحفظ · ضغط مزدوج لنقل الكاميرا)`,
                      `Group ${slot} (Ctrl+${slot} to assign · Double-tap to focus camera)`
                    )}
                  >
                    <div className="flex items-center gap-0.5 leading-none">
                      <span>{slot}</span>
                      {cnt > 0 && (
                        <>
                          {renderRoleIcon(grp.role)}
                          <span className="text-[9px] text-[#f5e7c6]/90">{cnt}</span>
                        </>
                      )}
                    </div>
                    <div className="w-full h-[3px] rounded-full bg-black/55 overflow-hidden">
                      {cnt > 0 && (
                        <div
                          className={`h-full ${hpColor} transition-all duration-150`}
                          style={{ width: `${hpPct}%` }}
                        />
                      )}
                    </div>
                  </button>
                  {hasSelection && (
                    <button
                      onClick={() => onControlGroupClick(slot, true)}
                      className="w-full h-[14px] rounded bg-[#1d2226]/90 border border-sky-400/35 text-[9px] leading-none text-sky-200 hover:bg-sky-900/70"
                      title={t(`حفظ التحديد في المجموعة ${slot}`, `Save selection to Group ${slot}`)}
                    >
                      +
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimap + Quick Actions (stacked on portrait/desktop, side-by-side on phone landscape) */}
        <div className="pointer-events-auto shrink-0 hud-right-rail">
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <div className="rounded overflow-hidden border border-[#d4a94d]/45 bg-[#171411] shadow-lg">
              <canvas
                ref={minimapRef}
                width={116}
                height={116}
                onPointerDown={onMinimapClick}
                onPointerMove={(e) => {
                  if (e.buttons === 1) onMinimapClick(e);
                }}
                className="block w-[92px] h-[92px] sm:w-[116px] sm:h-[116px] cursor-crosshair hud-minimap-canvas"
              />
            </div>
            <div className="flex items-center justify-between gap-1 w-[92px] sm:w-[116px] hud-minimap-meta">
              <div className="text-[10px] text-[#e7e5e4]/80 bg-[#171411]/75 px-1 py-0.5 rounded tabular-nums truncate">
                {formatTime(hud.time)} · {t('ع', 'E')}{AGES[hud.enemyAge].age}
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  onClick={onZoomOut}
                  className="w-5 h-5 rounded bg-[#171411]/85 border border-white/15 text-[11px] font-bold text-[#e7e5e4] hover:bg-[#2a241d] leading-none"
                  title={t('تصغير الخريطة', 'Zoom Out')}
                  aria-label="Zoom out"
                >
                  −
                </button>
                <button
                  onClick={onZoomIn}
                  className="w-5 h-5 rounded bg-[#171411]/85 border border-white/15 text-[11px] font-bold text-[#e7e5e4] hover:bg-[#2a241d] leading-none"
                  title={t('تكبير الخريطة', 'Zoom In')}
                  aria-label="Zoom in"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Quick Control Buttons */}
          <div className="hud-quick-controls">
            <button
              onClick={onSelectIdleWorker}
              className={`flex items-center justify-between gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
                hud.idleWorkerCount > 0
                  ? 'bg-[#2a2219]/92 border-amber-400/60 text-amber-200 hover:bg-[#3a2e20]'
                  : 'bg-[#171411]/85 border-white/10 text-[#a8a29e]'
              }`}
              title={t('الانتقال إلى عامل خامل', 'Jump to Idle Worker')}
            >
              <span className="flex items-center gap-1 truncate">
                <HardHat className="w-3 h-3 shrink-0" />
                <span className="truncate">{t('خامل', 'Idle')}</span>
              </span>
              <span className="tabular-nums font-bold">{hud.idleWorkerCount}</span>
            </button>
            <button
              onClick={() => {
                if (!hud.autoEconomy) {
                  onSetSmartAutoEconomy(true, hud.economyPlan);
                }
                setEcoModalOpen((v) => !v);
              }}
              className={`flex items-center justify-between gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
                hud.autoEconomy
                  ? 'bg-emerald-950/92 border-emerald-400/65 text-emerald-200 hover:bg-emerald-900/90'
                  : 'bg-[#171411]/88 border-[#d4a94d]/30 text-[#f3ece0] hover:border-[#d4a94d]/70'
              }`}
              title={t('الاقتصاد الذكي: تقسيم العمال بنسب مئوية على الموارد', 'Smart Auto-Economy: split workers across resources by percentage')}
            >
              <span className="flex items-center gap-1 truncate">
                <Scale className="w-3 h-3 shrink-0 text-emerald-400" />
                <span className="truncate">{t('اقتصاد ذكي', 'Smart Eco')}</span>
              </span>
              <span className="tabular-nums font-bold text-[9px]">
                {hud.autoEconomy ? `${hud.workerAllocation.total}` : 'OFF'}
              </span>
            </button>
            <button
              onClick={onSelectAllArmy}
              className="flex items-center justify-between gap-1 px-2 py-1 rounded bg-[#171411]/88 border border-[#d4a94d]/30 text-[10px] font-semibold text-[#f3ece0] hover:border-[#d4a94d]/70"
              title={t('تحديد جميع وحدات الجيش', 'Select All Army')}
            >
              <span className="flex items-center gap-1 truncate">
                <Sword className="w-3 h-3 shrink-0 text-[#d4a94d]" />
                <span className="truncate">{t('الجيش', 'Army')}</span>
              </span>
              <span className="tabular-nums font-bold">{hud.armyCount}</span>
            </button>
            <div className="grid grid-cols-2 gap-1 hud-army-filters">
              {(
                [
                  {
                    id: 'infantry' as ArmyFilterCategory,
                    label: t('مشاة', 'Inf'),
                    full: t('المشاة فقط (ضغط مزدوج للكاميرا)', 'Infantry only (double-tap for camera)'),
                    icon: <Shield className="w-2.5 h-2.5 shrink-0 text-amber-200" />,
                    activeCls: 'bg-amber-900/85 border-amber-300/85 text-amber-100',
                  },
                  {
                    id: 'ranged' as ArmyFilterCategory,
                    label: t('رماة', 'Rng'),
                    full: t('الرماة فقط (ضغط مزدوج للكاميرا)', 'Ranged only (double-tap for camera)'),
                    icon: <Crosshair className="w-2.5 h-2.5 shrink-0 text-sky-300" />,
                    activeCls: 'bg-sky-950/90 border-sky-300/85 text-sky-100',
                  },
                  {
                    id: 'cavalry' as ArmyFilterCategory,
                    label: t('فرسان', 'Cav'),
                    full: t('الفرسان فقط (ضغط مزدوج للكاميرا)', 'Cavalry only (double-tap for camera)'),
                    icon: <Zap className="w-2.5 h-2.5 shrink-0 text-yellow-300" />,
                    activeCls: 'bg-yellow-950/90 border-yellow-300/85 text-yellow-100',
                  },
                  {
                    id: 'siege' as ArmyFilterCategory,
                    label: t('حصار', 'Sge'),
                    full: t('آلات الحصار فقط (ضغط مزدوج للكاميرا)', 'Siege only (double-tap for camera)'),
                    icon: <Flame className="w-2.5 h-2.5 shrink-0 text-orange-400" />,
                    activeCls: 'bg-orange-950/90 border-orange-300/85 text-orange-100',
                  },
                ]
              ).map((item) => {
                const cnt = hud.armyCategoryCounts[item.id];
                const isSelectedKind =
                  cnt > 0 &&
                  hud.selectedUnitIds.length === cnt &&
                  hud.selectedSummary?.unitCounts?.every(
                    (uc) => !uc.generalId && UNITS[uc.type]?.category === item.id
                  );
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectArmyCategory(item.id)}
                    className={`flex flex-col items-center justify-center px-1 py-1 rounded border text-[9px] font-semibold leading-tight transition-colors ${
                      cnt === 0
                        ? 'bg-[#171411]/65 border-white/10 text-[#78716c]'
                        : isSelectedKind
                        ? item.activeCls
                        : 'bg-[#1e1914]/90 border-[#d4a94d]/35 text-[#f3ece0] hover:border-[#d4a94d]/80'
                    }`}
                    title={item.full}
                  >
                    <span className="flex items-center gap-0.5">
                      {item.icon}
                      <span className="tabular-nums font-bold">{cnt}</span>
                    </span>
                    <span className="truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={onCycleProductionBuilding}
              className="flex items-center justify-between gap-1 px-2 py-1 rounded bg-[#171411]/88 border border-sky-400/30 text-[10px] font-semibold text-sky-200 hover:border-sky-400/70"
              title={t('التنقل بين مباني الإنتاج', 'Cycle Production Buildings')}
            >
              <span className="flex items-center gap-1 truncate">
                <Castle className="w-3 h-3 shrink-0" />
                <span className="truncate">{t('الإنتاج', 'Train')}</span>
              </span>
              <span className="tabular-nums font-bold">{hud.productionBuildingCount}</span>
            </button>
            {hud.hasAlly && (
              <button
                onClick={() => onSetCommandMode('ally_ping')}
                className={`flex items-center justify-between gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
                  hud.commandMode === 'ally_ping'
                    ? 'bg-teal-600 border-teal-300 text-[#0f172a]'
                    : 'bg-[#171411]/88 border-teal-400/40 text-teal-200 hover:border-teal-300'
                }`}
                title={t('إرسال إشارة تكتيكية للحليف على الخريطة', 'Send tactical ping to ally on the map')}
              >
                <span className="flex items-center gap-1 truncate">
                  <Flag className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('حليف', 'Ally')}</span>
                </span>
                <span className="tabular-nums font-bold">{hud.allyUnits}</span>
              </button>
            )}
            {hud.hasLastAlert && (
              <button
                onClick={onJumpToLastAlert}
                className={`flex items-center justify-between gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
                  hud.activePingCount > 0
                    ? 'bg-red-950/90 border-red-400/80 text-red-200 animate-pulse'
                    : 'bg-[#171411]/88 border-red-400/35 text-red-300 hover:border-red-400/70'
                }`}
                title={t('الانتقال إلى آخر تنبيه (H)', 'Jump to Last Alert (H)')}
              >
                <span className="flex items-center gap-1 truncate">
                  <Bell className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('تنبيه', 'Alert')}</span>
                </span>
                <span className="tabular-nums font-bold">{hud.activePingCount || '!'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* === BOTTOM COMMAND & STATS DECK (FIXED TABBED, ZERO-SCROLL) === */}
      <footer className="pointer-events-auto shrink-0 bg-[#171411]/96 backdrop-blur-md border-t border-[#d4a94d]/35 px-2 pt-1.5 pb-1.5 shadow-[0_-8px_24px_rgba(0,0,0,0.45)] hud-bottom-dock">
        {/* === TOP DOCK BAR: CONTEXTUAL TABS + CONTROLS === */}
        <div className="flex items-center justify-between gap-1.5 mb-1.5 hud-dock-bar">
          <div className="flex items-center gap-1 min-w-0 flex-wrap hud-dock-tabs hud-scroll">
            {selBld ? (
              <>
                {bldHasTrainTab && (
                  <DockTab
                    active={dockOpen && effectiveBldTab === 'train'}
                    onClick={() => {
                      setBldTab('train');
                      setDockOpen(true);
                    }}
                    icon={bldCanMountWall ? <Castle className="w-3.5 h-3.5" /> : <Sword className="w-3.5 h-3.5" />}
                    label={bldCanMountWall ? t('ملحقات', 'Mounts') : t('تدريب', 'Train')}
                    badge={selBld.queue.length > 0 ? selBld.queue.length : undefined}
                  />
                )}
                {bldHasTechTab && (
                  <DockTab
                    active={dockOpen && effectiveBldTab === 'tech'}
                    onClick={() => {
                      setBldTab('tech');
                      setDockOpen(true);
                    }}
                    icon={selBld.type === 'market' ? <Scale className="w-3.5 h-3.5" /> : <Crown className="w-3.5 h-3.5" />}
                    label={selBld.type === 'market' ? t('سوق', 'Market') : t('أبحاث', 'Tech')}
                  />
                )}
                {isOwnBld && (
                  <DockTab
                    active={dockOpen && effectiveBldTab === 'manage'}
                    onClick={() => {
                      setBldTab('manage');
                      setDockOpen(true);
                    }}
                    icon={<Wrench className="w-3.5 h-3.5" />}
                    label={t('إدارة', 'Manage')}
                  />
                )}
                <DockTab
                  active={dockOpen && effectiveBldTab === 'info'}
                  onClick={() => {
                    setBldTab('info');
                    setDockOpen(true);
                  }}
                  icon={<Info className="w-3.5 h-3.5" />}
                  label={t('معلومات', 'Stats')}
                />
              </>
            ) : sel?.primaryUnit ? (
              <>
                <DockTab
                  active={dockOpen && effectiveUnitTab === 'orders'}
                  onClick={() => {
                    setShowBuildDrawer(false);
                    setUnitTab('orders');
                    setDockOpen(true);
                  }}
                  icon={<MousePointerClick className="w-3.5 h-3.5" />}
                  label={t('أوامر', 'Orders')}
                />
                {hasWorkerSelected && (
                  <DockTab
                    active={dockOpen && effectiveUnitTab === 'build'}
                    onClick={() => {
                      setShowBuildDrawer(true);
                      setUnitTab('build');
                      setDockOpen(true);
                    }}
                    icon={<Hammer className="w-3.5 h-3.5" />}
                    label={t('بناء', 'Build')}
                    accent
                  />
                )}
                {!allWorkersSelected && (
                  <>
                    <DockTab
                      active={dockOpen && effectiveUnitTab === 'formations'}
                      onClick={() => {
                        setShowBuildDrawer(false);
                        setUnitTab('formations');
                        setDockOpen(true);
                      }}
                      icon={<Layers className="w-3.5 h-3.5" />}
                      label={t('تشكيلات', 'Form')}
                    />
                    <DockTab
                      active={dockOpen && effectiveUnitTab === 'tactics'}
                      onClick={() => {
                        setShowBuildDrawer(false);
                        setUnitTab('tactics');
                        setDockOpen(true);
                      }}
                      icon={<Target className="w-3.5 h-3.5" />}
                      label={t('تكتيكات', 'Tactics')}
                    />
                  </>
                )}
                <DockTab
                  active={dockOpen && effectiveUnitTab === 'info'}
                  onClick={() => {
                    setShowBuildDrawer(false);
                    setUnitTab('info');
                    setDockOpen(true);
                  }}
                  icon={<Info className="w-3.5 h-3.5" />}
                  label={t('معلومات', 'Stats')}
                />
              </>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d4a94d]">
                <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('الأوامر والقيادة', 'Command Deck')}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {nextAge && !p.advancingToAge && (
              <button
                onClick={onAdvanceAge}
                className={`min-[480px]:hidden px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap shrink-0 min-h-[30px] ${
                  canAdvanceAge ? 'bg-[#d4a94d] text-[#141210]' : 'bg-[#26211c] text-[#a8a29e]'
                }`}
              >
                {t(`عصر ${p.age + 1}`, `Age ${p.age + 1}`)}
              </button>
            )}
            {sel && sel.kind !== 'none' && (
              <button
                onClick={onClearSelection}
                className="p-1.5 rounded bg-[#26211c] text-[#a8a29e] hover:text-white hover:bg-[#342d26] min-h-[30px] min-w-[30px] flex items-center justify-center"
                aria-label={t('إلغاء التحديد', 'Clear Selection')}
                title={t('إلغاء التحديد', 'Clear Selection')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="p-1.5 rounded bg-[#26211c] text-[#d4a94d] hover:bg-[#342d26] min-h-[30px] min-w-[30px] flex items-center justify-center"
              aria-label="Toggle Panel"
            >
              {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* === DOCK BODY (FIXED TABS, NO SCROLL WALL) === */}
        {dockOpen && (
          <div className="hud-dock-body">
            {!sel || sel.kind === 'none' ? (
              <div className="flex items-center justify-between gap-2 py-1 px-1 text-[11px] text-[#a8a29e] leading-snug">
                <span className="truncate sm:whitespace-normal">
                  {t(
                    'اضغط لتحديد وحدة ثم انقر على الخريطة لتحريكها · حدد العمال للبناء · اضغط مرتين لتحديد كل وحدات نفس النوع.',
                    'Tap a unit then tap the map to move · Select workers to build · Double-tap a unit for all of the same type.'
                  )}
                </span>
              </div>
            ) : selBld && selBldDef ? (
              /* === SELECTED BUILDING DECK === */
              <div className="flex flex-col min-[600px]:flex-row gap-1.5">
                {/* Compact Inspector Summary */}
                <div className="min-[600px]:w-52 lg:w-64 shrink-0 bg-[#201c17] border border-[#d4a94d]/22 rounded-md px-2 py-1.5 flex flex-col justify-between hud-inspector-card">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-[#fde68a] truncate">
                          {selBldDef.name[lang]}
                        </span>
                        <span className="text-[10px] font-semibold text-[#cbd5e1] tabular-nums shrink-0">
                          Lv.{selBld.level}
                        </span>
                        {selBld.attachment && (
                          <span className="text-[10px] text-sky-300 truncate">
                            · {WALL_ATTACHMENTS[selBld.attachment].name[lang]}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold tabular-nums text-[#e7e5e4] shrink-0">
                        {selBld.hp}/{selBld.maxHp}
                        {!selBld.built ? ` · ${Math.round(selBld.buildProgress * 100)}%` : ''}
                      </span>
                    </div>

                    <div className="mt-1 h-1.5 bg-black/55 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-150 ${
                          isOwnBld
                            ? 'bg-emerald-400'
                            : selBld.team === localTeam
                            ? 'bg-teal-400'
                            : 'bg-red-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, (selBld.hp / Math.max(1, selBld.maxHp)) * 100))}%` }}
                      />
                    </div>

                    {/* Zero-pill inline tabular-nums stats */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tabular-nums text-[#cbd5e1]">
                      <span>
                        <span className="text-[#8f887f]">{t('درع', 'ARM')}</span> {selBld.armor}
                      </span>
                      {(selBld.attack || 0) > 0 && (
                        <span>
                          <span className="text-[#8f887f]">{t('هجوم', 'ATK')}</span>{' '}
                          <span className="text-amber-300 font-semibold">{selBld.attack}</span>
                        </span>
                      )}
                      {(selBld.range || 0) > 0 && (
                        <span>
                          <span className="text-[#8f887f]">{t('مدى', 'RNG')}</span> {selBld.range}
                        </span>
                      )}
                      <span>
                        <span className="text-[#8f887f]">{t('رؤية', 'SGT')}</span> {selBld.sight}
                      </span>
                      {(selBld.popBonus || 0) > 0 && (
                        <span className="text-emerald-300">
                          +{selBld.popBonus} {t('سكان', 'Pop')}
                        </span>
                      )}
                      {(selBld.garrisonCapacity || 0) > 0 && (
                        <span className="text-sky-300">
                          {t('حامية', 'Gar')} {selBld.garrisonedCount || 0}/{selBld.garrisonCapacity}
                        </span>
                      )}
                      {selBld.passiveIncome && formatPassiveIncome(selBld.passiveIncome) && (
                        <span className="text-[#fde68a] font-semibold">
                          {formatPassiveIncome(selBld.passiveIncome)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Active Queue Bar (with 100% refund cancel buttons) */}
                  {selBld.queue.length > 0 && (
                    <div className="mt-1.5 pt-1 border-t border-white/10">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-sky-300 tabular-nums">
                        <span className="truncate font-semibold">
                          {selBld.queue[0].kind === 'unit'
                            ? UNITS[selBld.queue[0].id as UnitType].name[lang]
                            : selBld.queue[0].kind === 'general'
                            ? GENERALS[selBld.queue[0].id as GeneralId].name[lang]
                            : selBld.queue[0].kind === 'tech'
                            ? TECHS[selBld.queue[0].id as TechId].name[lang]
                            : t('ترقية المبنى', 'Upgrading')}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span>({selBld.queue.length})</span>
                          {isOwnBld && (
                            <button
                              onClick={() => onCancelQueueItem(selBld.id, 0)}
                              className="px-1.5 rounded bg-red-900/75 text-red-200 hover:bg-red-800 leading-tight"
                              title={t('إلغاء واسترداد الموارد 100%', 'Cancel & refund 100%')}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-0.5 h-1 bg-black/50 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{
                            width: `${(selBld.queue[0].progress / Math.max(0.1, selBld.queue[0].totalTime)) * 100}%`,
                          }}
                        />
                      </div>
                      {selBld.queue.length > 1 && isOwnBld && (
                        <div className="mt-1 flex items-center gap-1 flex-wrap">
                          {selBld.queue.slice(1, 5).map((qi, idx) => (
                            <button
                              key={`${qi.kind}-${qi.id}-${idx}`}
                              onClick={() => onCancelQueueItem(selBld.id, idx + 1)}
                              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#14110e] border border-white/10 text-[9px] text-[#cbd5e1] hover:border-red-400/50 hover:text-red-200"
                              title={t('إلغاء واسترداد الموارد', 'Cancel & refund')}
                            >
                              <span className="truncate max-w-[58px]">
                                {qi.kind === 'unit'
                                  ? UNITS[qi.id as UnitType].name[lang]
                                  : qi.kind === 'general'
                                  ? GENERALS[qi.id as GeneralId].name[lang]
                                  : qi.kind === 'tech'
                                  ? TECHS[qi.id as TechId].name[lang]
                                  : t('ترقية', 'Upgrade')}
                              </span>
                              <span className="text-red-300">×</span>
                            </button>
                          ))}
                          {selBld.queue.length > 5 && (
                            <span className="text-[9px] text-[#a8a29e] tabular-nums">
                              +{selBld.queue.length - 5}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Active Building Tab Content */}
                <div className="flex-1 min-w-0">
                  {effectiveBldTab === 'train' && isOwnBld && selBld.built && (
                    <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1">
                      {bldCanMountWall &&
                        WALL_ATTACHMENT_LIST.map((att) => {
                          const def = WALL_ATTACHMENTS[att];
                          const okAge = p.age >= def.ageReq;
                          return (
                            <button
                              key={att}
                              onClick={() => onAttachToSelectedWall(att)}
                              className={`text-start px-2 py-1.5 rounded border min-h-[46px] transition-colors ${
                                okAge
                                  ? 'bg-[#221d18] border-sky-400/35 hover:border-sky-300'
                                  : 'bg-[#1b1815] border-white/10 opacity-55'
                              }`}
                            >
                              <div className="flex items-center gap-1 text-[11px] font-bold text-sky-200 truncate">
                                {att === 'boiling_oil' ? (
                                  <Flame className="w-3 h-3 text-orange-400 shrink-0" />
                                ) : (
                                  <Castle className="w-3 h-3 shrink-0" />
                                )}
                                <span className="truncate">{def.name[lang]}</span>
                              </div>
                              <CostLine cost={def.cost} have={p.resources} />
                            </button>
                          );
                        })}

                      {bldTrains.map((ut) => {
                        const def = UNITS[ut];
                        const okAge = p.age >= def.ageReq;
                        const displayCost =
                          p.civId === 'mongol' && ut === 'light_cavalry'
                            ? { ...def.cost, food: Math.round(def.cost.food * 0.85) }
                            : def.cost;
                        const isAuto = selBld.autoRecruitUnit === ut;
                        return (
                          <div key={ut} className="relative">
                            <button
                              onClick={() => onQueueUnit(selBld.id, ut)}
                              className={`w-full text-start px-2 py-1.5 pe-7 rounded border min-h-[46px] transition-colors ${
                                isAuto
                                  ? 'bg-[#1c2820] border-emerald-400/75 hover:border-emerald-300'
                                  : okAge
                                  ? def.civOnly
                                    ? 'bg-[#2a2117] border-[#d4a94d]/55 hover:border-[#d4a94d]'
                                    : 'bg-[#221d18] border-[#d4a94d]/25 hover:border-[#d4a94d]/70'
                                  : 'bg-[#1b1815] border-white/10 opacity-55'
                              }`}
                              title={def.role[lang]}
                            >
                              <div className="text-[11px] font-bold text-[#f3ece0] truncate leading-tight">
                                {def.civOnly ? '★ ' : ''}
                                {def.name[lang]}
                              </div>
                              <CostLine cost={displayCost} have={p.resources} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSetAutoRecruit(selBld.id, isAuto ? null : ut);
                              }}
                              title={
                                isAuto
                                  ? t('إيقاف التجنيد التلقائي لهذا الجندي', 'Disable Auto-Recruit for this unit')
                                  : t('تفعيل التجنيد التلقائي', 'Enable Auto-Recruit')
                              }
                              className={`absolute top-1.5 end-1 p-1 rounded border transition-colors ${
                                isAuto
                                  ? 'bg-emerald-500 border-emerald-300 text-[#0f172a]'
                                  : 'bg-[#14110e]/90 border-white/15 text-[#cbd5e1] hover:border-emerald-400/60 hover:text-emerald-200'
                              }`}
                            >
                              <Repeat className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}

                      {selBldDef.trainsGenerals &&
                        GENERAL_LIST.map((gid) => {
                          const g = GENERALS[gid];
                          const recruited = p.recruitedGenerals.includes(gid);
                          const okAge = p.age >= g.ageReq;
                          return (
                            <button
                              key={gid}
                              onClick={() => onQueueGeneral(selBld.id, gid)}
                              disabled={recruited}
                              className={`text-start px-2 py-1.5 rounded border min-h-[46px] transition-colors ${
                                recruited
                                  ? 'bg-[#1a1815] border-emerald-500/30 opacity-60'
                                  : okAge
                                  ? 'bg-[#241f1a] border-[#d4a94d]/40 hover:border-[#d4a94d]'
                                  : 'bg-[#1b1815] border-white/10 opacity-55'
                              }`}
                              title={g.desc[lang]}
                            >
                              <div className="text-[11px] font-bold truncate leading-tight" style={{ color: g.color }}>
                                {g.name[lang]}
                              </div>
                              {recruited ? (
                                <div className="text-[10px] text-emerald-300 mt-0.5">{t('تم التجنيد', 'Recruited')}</div>
                              ) : (
                                <CostLine cost={g.cost} have={p.resources} />
                              )}
                            </button>
                          );
                        })}
                    </div>
                  )}

                  {effectiveBldTab === 'tech' && isOwnBld && selBld.built && (
                    <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 gap-1">
                      {bldTechs.map((tid) => {
                        const tech = TECHS[tid];
                        const done = p.techs.includes(tid);
                        const okAge = p.age >= tech.ageReq;
                        const isCrown = Boolean(tech.civOnly);
                        return (
                          <button
                            key={tid}
                            onClick={() => onResearchTech(selBld.id, tid)}
                            disabled={done}
                            className={`text-start px-2 py-1.5 rounded border min-h-[50px] transition-colors ${
                              done
                                ? 'bg-[#1a1f1b] border-emerald-500/35 opacity-65'
                                : okAge
                                ? isCrown
                                  ? 'bg-[#2a2115] border-[#d4a94d]/75 hover:border-[#fde047]'
                                  : 'bg-[#1d2226] border-sky-400/30 hover:border-sky-400'
                                : 'bg-[#1b1815] border-white/10 opacity-55'
                            }`}
                            title={tech.desc[lang]}
                          >
                            <div className={`text-[11px] font-bold truncate leading-tight ${isCrown ? 'text-[#fde68a]' : 'text-sky-200'}`}>
                              {isCrown ? '♛ ' : ''}
                              {tech.name[lang]} {done ? '✓' : ''}
                            </div>
                            <CostLine cost={getCivTechCost(p.civId, tid)} have={p.resources} />
                            <div className="text-[9px] text-[#a8a29e] truncate">{tech.desc[lang]}</div>
                          </button>
                        );
                      })}

                      {selBld.type === 'market' &&
                        (['food', 'wood', 'stone'] as ('food' | 'wood' | 'stone')[]).map((res) => (
                          <div key={res} className="bg-[#221d18] border border-[#d4a94d]/30 rounded px-2 py-1.5 flex flex-col gap-1">
                            <div className="text-[11px] font-bold text-[#fde68a]">
                              {res === 'food' ? t('طعام', 'Food') : res === 'wood' ? t('خشب', 'Wood') : t('حجارة', 'Stone')}
                            </div>
                            <div className="flex gap-1">
                              <button
                                onClick={() => onMarketTrade(res, 'buy')}
                                className="flex-1 py-1 rounded bg-emerald-900/75 text-[10px] font-bold text-emerald-200 hover:bg-emerald-800"
                              >
                                {t('شراء', 'Buy')}
                              </button>
                              <button
                                onClick={() => onMarketTrade(res, 'sell')}
                                className="flex-1 py-1 rounded bg-amber-900/75 text-[10px] font-bold text-amber-200 hover:bg-amber-800"
                              >
                                {t('بيع', 'Sell')}
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {effectiveBldTab === 'manage' && isOwnBld && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selBld.built && selBld.type === 'town_center' && (
                        <CmdBtn
                          active={Boolean(selBld.bellActive)}
                          onClick={() => onToggleTownBell(selBld.id)}
                          label={selBld.bellActive ? t('إخراج العمال', 'Release Bell') : t('جرس المدينة', 'Town Bell')}
                          icon={<Bell className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && (selBld.garrisonCapacity || 0) > 0 && (selBld.garrisonedCount || 0) > 0 && (
                        <CmdBtn
                          active={false}
                          onClick={() => onUngarrisonAll(selBld.id)}
                          label={`${t('إخلاء', 'Ungarrison')} (${selBld.garrisonedCount}/${selBld.garrisonCapacity})`}
                          icon={<Users className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && (selBld.type === 'mill' || selBld.type === 'town_center') && (
                        <CmdBtn
                          active={Boolean(selBld.autoReseedFarms)}
                          onClick={onToggleAutoReseedFarms}
                          label={selBld.autoReseedFarms ? t('زرع تلقائي: ✓', 'Auto-Reseed: ON') : t('زرع تلقائي', 'Auto-Reseed')}
                          icon={<Wheat className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && selBld.type === 'town_center' && (
                        <CmdBtn
                          active={hud.autoEconomy}
                          onClick={() => {
                            if (!hud.autoEconomy) onSetSmartAutoEconomy(true, hud.economyPlan);
                            setEcoModalOpen(true);
                          }}
                          label={t('اقتصاد ذكي', 'Smart Eco')}
                          icon={<Scale className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && selBld.autoRecruitUnit && (
                        <button
                          onClick={() => onSetAutoRecruit(selBld.id, null)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold bg-emerald-950/80 border-emerald-400/55 text-emerald-200 hover:bg-emerald-900/80 min-h-[36px] whitespace-nowrap"
                          title={t('إيقاف التجنيد التلقائي', 'Disable Auto-Recruit')}
                        >
                          <Repeat className="w-3.5 h-3.5" />
                          <span>
                            {t('إيقاف تلقائي:', 'Stop Auto:')} {UNITS[selBld.autoRecruitUnit].name[lang]}
                          </span>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                      {(!selBld.built || selBld.hp < selBld.maxHp) && (
                        <CmdBtn
                          active={false}
                          onClick={() => onSendExtraWorker(selBld.id)}
                          label={`${selBld.built ? t('إصلاح +عامل', 'Repair +1') : t('بناء +عامل', 'Build +1')}${
                            selBld.builderCount ? ` (${selBld.builderCount})` : ''
                          }`}
                          icon={<HardHat className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && selBld.canRally && (
                        <CmdBtn
                          active={hud.commandMode === 'set_rally'}
                          onClick={() => onSetCommandMode('set_rally')}
                          label={`${t('نقطة التجمع', 'Rally')}${
                            selBld.rallyResource
                              ? ` (${selBld.rallyResource === 'food' ? 'F' : selBld.rallyResource === 'wood' ? 'W' : selBld.rallyResource === 'stone' ? 'S' : 'G'})`
                              : ''
                          }`}
                          icon={<Flag className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && selBld.level < selBldDef.maxLevel && (
                        <button
                          onClick={() => onUpgradeBuilding(selBld.id)}
                          disabled={Boolean(selBld.typeUpgrading)}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors min-h-[36px] whitespace-nowrap ${
                            selBld.typeUpgrading
                              ? 'bg-[#1f1b17] border-amber-400/25 text-amber-300/70 cursor-not-allowed'
                              : 'bg-[#2e2821] border-[#d4a94d]/50 text-[#fde68a] hover:bg-[#3a3228]'
                          }`}
                          title={t('ترقية جميع المباني من هذا النوع', 'Upgrades all buildings of this type')}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          <span>
                            {selBld.typeUpgrading
                              ? t('جاري الترقية...', 'Upgrading...')
                              : `${t('ترقية الكل', 'Upgrade All')} (${getUpgradeCost(selBldDef, selBld.level + 1).stone}S)`}
                          </span>
                        </button>
                      )}
                      {selBld.type === 'wall' && (selBld.connectedWallDamagedCount || 0) > 0 && (
                        <CmdBtn
                          active={false}
                          onClick={() => onRepairConnectedWalls(selBld.id)}
                          label={t(`إصلاح السور (${selBld.connectedWallDamagedCount})`, `Repair Wall (${selBld.connectedWallDamagedCount})`)}
                          icon={<Wrench className="w-3.5 h-3.5" />}
                        />
                      )}
                      {selBld.built && selBld.attachment === 'gate' && (
                        <>
                          <CmdBtn
                            active={Boolean(selBld.gateOpen)}
                            onClick={() => onToggleGateManual(selBld.id)}
                            label={selBld.gateOpen ? t('إغلاق البوابة', 'Close Gate') : t('فتح البوابة', 'Open Gate')}
                            icon={<DoorOpen className="w-3.5 h-3.5" />}
                          />
                          {selBld.gateManual && (
                            <CmdBtn
                              active={false}
                              onClick={() => onSetGateAuto(selBld.id)}
                              label={t('تلقائي', 'Auto')}
                            />
                          )}
                        </>
                      )}
                      <button
                        onClick={() => onDemolishBuilding(selBld.id)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-950/80 border border-red-500/45 text-xs font-semibold text-red-200 hover:bg-red-900/80 min-h-[36px] whitespace-nowrap"
                        title={t('هدم المبنى فوراً', 'Demolish building immediately')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('هدم', 'Demolish')}</span>
                      </button>
                    </div>
                  )}

                  {effectiveBldTab === 'info' && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[11px] text-[#d6cfc4] leading-snug">
                        {selBld.attachment
                          ? WALL_ATTACHMENTS[selBld.attachment].shortDesc[lang]
                          : selBldDef.shortDesc[lang]}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-x-3 gap-y-1 bg-[#1e1a16] border border-white/10 rounded-md px-2.5 py-1.5">
                        <StatItem label={t('الصحة', 'HP')} value={`${selBld.hp}/${selBld.maxHp}`} tone="emerald" />
                        <StatItem label={t('الدرع', 'Armor')} value={`${selBld.armor}`} />
                        <StatItem label={t('المستوى', 'Level')} value={`${selBld.level}/${selBldDef.maxLevel}`} tone="gold" />
                        <StatItem label={t('الرؤية', 'Sight')} value={`${selBld.sight}`} />
                        {(selBld.attack || 0) > 0 && (
                          <StatItem label={t('الهجوم', 'Attack')} value={`${selBld.attack}`} tone="amber" />
                        )}
                        {(selBld.range || 0) > 0 && (
                          <StatItem label={t('المدى', 'Range')} value={`${selBld.range}`} />
                        )}
                        {(selBld.cooldown || 0) > 0 && (
                          <StatItem label={t('سرعة الرمي', 'Cooldown')} value={`${selBld.cooldown!.toFixed(1)}s`} />
                        )}
                        {(selBld.popBonus || 0) > 0 && (
                          <StatItem label={t('سكان', 'Pop Bonus')} value={`+${selBld.popBonus}`} tone="emerald" />
                        )}
                        {(selBld.garrisonCapacity || 0) > 0 && (
                          <StatItem
                            label={t('الحامية', 'Garrison')}
                            value={`${selBld.garrisonedCount || 0}/${selBld.garrisonCapacity}`}
                            tone="sky"
                          />
                        )}
                        {(selBld.auraRadius || 0) > 0 && (
                          <StatItem label={t('الهالة', 'Aura')} value={`${selBld.auraRadius}`} tone="gold" />
                        )}
                        {selBld.passiveIncome && formatPassiveIncome(selBld.passiveIncome) && (
                          <StatItem label={t('إنتاج تلقائي', 'Income')} value={formatPassiveIncome(selBld.passiveIncome)} tone="gold" />
                        )}
                        {!selBld.built && (
                          <StatItem label={t('البناء', 'Build')} value={`${Math.round(selBld.buildProgress * 100)}%`} tone="amber" />
                        )}
                        {(selBld.builderCount || 0) > 0 && (
                          <StatItem label={t('العمال', 'Builders')} value={`${selBld.builderCount}`} />
                        )}
                        {(selBld.relicCount || 0) > 0 && (
                          <StatItem label={t('الآثار', 'Relics')} value={`${selBld.relicCount}`} tone="gold" />
                        )}
                        {selBld.type === 'wall' && (selBld.connectedWallCount || 0) > 1 && (
                          <StatItem label={t('أسوار متصلة', 'Connected')} value={`${selBld.connectedWallCount}`} />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : sel.primaryUnit ? (
              /* === SELECTED UNIT(S) / WORKER(S) DECK === */
              <div className="flex flex-col min-[600px]:flex-row gap-1.5">
                {/* Compact Inspector Summary */}
                <div className="min-[600px]:w-52 lg:w-64 shrink-0 bg-[#201c17] border border-[#d4a94d]/22 rounded-md px-2 py-1.5 flex flex-col justify-between hud-inspector-card">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div
                        className="text-xs font-bold truncate"
                        style={{ color: sel.primaryUnit.generalId ? GENERALS[sel.primaryUnit.generalId].color : '#fde68a' }}
                      >
                        {sel.primaryUnit.generalId
                          ? GENERALS[sel.primaryUnit.generalId].name[lang]
                          : UNITS[sel.primaryUnit.type].name[lang]}
                        {sel.totalSelectedUnits > 1 ? ` ×${sel.totalSelectedUnits}` : ''}
                      </div>
                      <span className="text-[10px] font-semibold tabular-nums text-[#e7e5e4] shrink-0">
                        {sel.primaryUnit.hp}/{sel.primaryUnit.maxHp}
                      </span>
                    </div>

                    <div className="mt-1 h-1.5 bg-black/55 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-[width] duration-150"
                        style={{ width: `${Math.max(0, Math.min(100, (sel.primaryUnit.hp / Math.max(1, sel.primaryUnit.maxHp)) * 100))}%` }}
                      />
                    </div>

                    {/* Zero-pill inline tabular-nums stats */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tabular-nums text-[#cbd5e1]">
                      {allWorkersSelected ? (
                        <>
                          {sel.primaryUnit.workerTask && (
                            <span
                              className={`font-bold ${
                                sel.primaryUnit.workerTask === 'idle'
                                  ? 'text-amber-300'
                                  : sel.primaryUnit.workerTask === 'build'
                                  ? 'text-sky-300'
                                  : sel.primaryUnit.workerTask === 'gather'
                                  ? 'text-emerald-300'
                                  : 'text-[#e7e5e4]'
                              }`}
                            >
                              {workerTaskLabel(sel.primaryUnit.workerTask)}
                            </span>
                          )}
                          {sel.primaryUnit.carryAmount > 0 && sel.primaryUnit.carryResource && (
                            <span className="text-[#fde68a] font-semibold">
                              {Math.round(sel.primaryUnit.carryAmount)} {resLabel(sel.primaryUnit.carryResource)}
                            </span>
                          )}
                          <span>
                            <span className="text-[#8f887f]">{t('سرعة', 'SPD')}</span> {sel.primaryUnit.speed.toFixed(1)}
                          </span>
                          <span>
                            <span className="text-[#8f887f]">{t('رؤية', 'SGT')}</span> {sel.primaryUnit.sight}
                          </span>
                          <span>
                            <span className="text-[#8f887f]">{t('درع', 'ARM')}</span> {sel.primaryUnit.armor}/{sel.primaryUnit.pierceArmor}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            <span className="text-[#8f887f]">{t('هجوم', 'ATK')}</span>{' '}
                            <span className="text-amber-300 font-semibold">{sel.primaryUnit.attack}</span>
                          </span>
                          <span>
                            <span className="text-[#8f887f]">{t('درع', 'ARM')}</span> {sel.primaryUnit.armor}/{sel.primaryUnit.pierceArmor}
                          </span>
                          <span>
                            <span className="text-[#8f887f]">{t('مدى', 'RNG')}</span> {sel.primaryUnit.range}
                          </span>
                          <span>
                            <span className="text-[#8f887f]">{t('سرعة', 'SPD')}</span> {sel.primaryUnit.speed.toFixed(1)}
                          </span>
                          {(sel.primaryUnit.vetRank || 0) > 0 && (
                            <span className="text-yellow-300 font-bold">
                              {'★'.repeat(sel.primaryUnit.vetRank || 0)} ({sel.primaryUnit.kills || 0})
                            </span>
                          )}
                          {sel.primaryUnit.carryingRelic && (
                            <span className="text-yellow-200 font-bold">{t('أثر مقدس', 'Relic')}</span>
                          )}
                          {sel.primaryUnit.auraActive && (
                            <span className="text-amber-300 font-semibold">{t('هالة', 'Aura')}</span>
                          )}
                          {(sel.primaryUnit.abilityActiveTimer || 0) > 0 && (
                            <span className="text-yellow-300 font-bold">
                              {Math.ceil(sel.primaryUnit.abilityActiveTimer!)}s
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {sel.unitCounts && sel.unitCounts.length > 1 && (
                    <div className="mt-1 pt-1 border-t border-white/10 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#a8a29e] tabular-nums">
                      {sel.unitCounts.slice(0, 5).map((uc) => (
                        <span key={uc.generalId || uc.type}>
                          {uc.generalId ? GENERALS[uc.generalId].name[lang] : UNITS[uc.type].name[lang]}: {uc.count}
                        </span>
                      ))}
                      {sel.unitCounts.length > 5 && <span>+{sel.unitCounts.length - 5}</span>}
                    </div>
                  )}
                </div>

                {/* Active Unit Tab Content */}
                <div className="flex-1 min-w-0">
                  {effectiveUnitTab === 'build' && hasWorkerSelected && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        {(
                          [
                            ['economic', t('اقتصاد (10)', 'Economy')],
                            ['military', t('جيش (8)', 'Military')],
                            ['defense', t('دفاع (6)', 'Defense')],
                            ['wall', t('أسوار وملحقات', 'Walls')],
                          ] as [BuildTab, string][]
                        ).map(([tabId, label]) => (
                          <button
                            key={tabId}
                            onClick={() => setBuildTab(tabId)}
                            className={`px-2 py-1 rounded text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              buildTab === tabId
                                ? 'bg-[#3b332b] text-[#fde68a] border border-[#d4a94d]/65'
                                : 'bg-[#211d18] text-[#cbd5e1] border border-transparent hover:bg-[#2c2620]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1">
                        {BUILDING_LIST_BY_CATEGORY[buildTab].map((bType) => {
                          const def = BUILDINGS[bType];
                          const ageOk = p.age >= def.ageReq;
                          const active = hud.placingBuilding === bType;
                          return (
                            <button
                              key={bType}
                              onClick={() => onStartPlaceBuilding(active ? null : bType)}
                              className={`text-start px-1.5 py-1 rounded border transition-colors ${
                                active
                                  ? 'bg-[#3b3022] border-[#d4a94d]'
                                  : ageOk
                                  ? 'bg-[#221d18] border-[#d4a94d]/22 hover:border-[#d4a94d]/65'
                                  : 'bg-[#1b1815] border-white/10 opacity-55'
                              }`}
                            >
                              <div className="text-[10.5px] font-bold text-[#f3ece0] truncate leading-tight">
                                {def.name[lang]}
                              </div>
                              <CostLine cost={getCivBuildingCost(p.civId, bType)} have={p.resources} />
                              {!ageOk && (
                                <div className="text-[9px] text-amber-400 truncate leading-none mt-0.5">
                                  {AGES[def.ageReq].name[lang]}
                                </div>
                              )}
                            </button>
                          );
                        })}

                        {buildTab === 'wall' &&
                          WALL_ATTACHMENT_LIST.map((att) => {
                            const def = WALL_ATTACHMENTS[att];
                            const ageOk = p.age >= def.ageReq;
                            const active = hud.placingWallAttachment === att;
                            return (
                              <button
                                key={att}
                                onClick={() => {
                                  if (selectedWall) onAttachToSelectedWall(att);
                                  else onStartPlaceAttachment(active ? null : att);
                                }}
                                className={`text-start px-1.5 py-1 rounded border transition-colors ${
                                  active
                                    ? 'bg-[#3b3022] border-[#d4a94d]'
                                    : ageOk
                                    ? 'bg-[#221d18] border-sky-400/25 hover:border-sky-400/65'
                                    : 'bg-[#1b1815] border-white/10 opacity-55'
                                }`}
                                title={def.shortDesc[lang]}
                              >
                                <div className="text-[10.5px] font-bold text-sky-200 truncate leading-tight">
                                  {def.name[lang]}
                                </div>
                                <CostLine cost={def.cost} have={p.resources} />
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {effectiveUnitTab === 'orders' && (
                    <div className="flex flex-wrap items-center gap-1">
                      {hasWorkerSelected && (
                        <>
                          <CmdBtn
                            active={false}
                            onClick={() => {
                              setShowBuildDrawer(true);
                              setUnitTab('build');
                              setDockOpen(true);
                            }}
                            label={t('بناء', 'Build')}
                            icon={<Hammer className="w-3.5 h-3.5" />}
                          />
                          <CmdBtn
                            active={hud.autoEconomy}
                            onClick={() => {
                              if (!hud.autoEconomy) onSetSmartAutoEconomy(true, hud.economyPlan);
                              setEcoModalOpen(true);
                            }}
                            label={t('اقتصاد ذكي', 'Smart Eco')}
                            icon={<Scale className="w-3.5 h-3.5" />}
                          />
                        </>
                      )}

                      <CmdBtn active={hud.commandMode === 'move'} onClick={() => onSetCommandMode('move')} label={t('تحرك', 'Move')} />

                      {!allWorkersSelected && (
                        <>
                          <CmdBtn active={hud.commandMode === 'attack'} onClick={() => onSetCommandMode('attack')} label={t('هجوم', 'Attack')} icon={<Sword className="w-3.5 h-3.5" />} />
                          <CmdBtn active={hud.commandMode === 'attack_move'} onClick={() => onSetCommandMode('attack_move')} label={t('زحف قتالي', 'Atk-Move')} icon={<Crosshair className="w-3.5 h-3.5" />} />
                          <CmdBtn active={sel.primaryUnit.stance === 'hold'} onClick={onHoldPosition} label={t('ثبات', 'Hold')} icon={<Shield className="w-3.5 h-3.5" />} />
                          <CmdBtn active={hud.commandMode === 'defend'} onClick={() => onSetCommandMode('defend')} label={t('دفاع', 'Defend')} icon={<Crosshair className="w-3.5 h-3.5" />} />
                          <CmdBtn active={hud.commandMode === 'protect'} onClick={() => onSetCommandMode('protect')} label={t('حماية مبنى', 'Protect')} icon={<Castle className="w-3.5 h-3.5" />} />
                          <CmdBtn active={hud.commandMode === 'patrol'} onClick={() => onSetCommandMode('patrol')} label={t('دورية', 'Patrol')} />
                        </>
                      )}

                      <CmdBtn
                        active={hud.commandMode === 'garrison'}
                        onClick={() => onSetCommandMode('garrison')}
                        label={t('تحصّن', 'Garrison')}
                        icon={<Castle className="w-3.5 h-3.5" />}
                      />

                      <button
                        onClick={onToggleQueueMode}
                        title={t(
                          'وضع الطابور (Shift): إضافة أوامر متسلسلة',
                          'Queue Mode (Shift): Chain move, attack, gather, and build orders'
                        )}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          queueMode
                            ? 'bg-sky-500 border-sky-300 text-[#0f172a]'
                            : 'bg-[#221d18] border-sky-400/35 text-sky-200 hover:bg-sky-950/60'
                        }`}
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>{t('طابور', 'Queue')}</span>
                      </button>

                      {(sel.primaryUnit.queuedOrderCount || 0) > 0 && (
                        <button
                          onClick={onClearWaypoints}
                          title={t('مسح جميع الأوامر المجدولة', 'Clear queued orders')}
                          className="flex items-center gap-1 px-2 py-1.5 rounded border border-rose-400/45 bg-rose-950/70 text-xs font-semibold text-rose-200 hover:bg-rose-900/80 whitespace-nowrap shrink-0 min-h-[34px]"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>
                            {t('مسح', 'Clear')} ({sel.primaryUnit.queuedOrderCount})
                          </span>
                        </button>
                      )}

                      {/* Special Unit Actions */}
                      {!allWorkersSelected && sel.primaryUnit.generalId && sel.primaryUnit.abilityName && (
                        <button
                          onClick={() => onActivateGeneralAbility(sel.primaryUnit!.id)}
                          disabled={(sel.primaryUnit.abilityCooldown || 0) > 0}
                          title={sel.primaryUnit.abilityDesc?.[lang] || ''}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[34px] tabular-nums border ${
                            (sel.primaryUnit.abilityActiveTimer || 0) > 0
                              ? 'bg-amber-500 text-[#141210] border-amber-200'
                              : (sel.primaryUnit.abilityCooldown || 0) > 0
                              ? 'bg-[#1e1a16] text-[#a8a29e] border-white/10 opacity-70 cursor-not-allowed'
                              : 'bg-[#362b17] text-[#fde68a] border-[#d4a94d] hover:bg-[#493a1f]'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>
                            {sel.primaryUnit.abilityName[lang]}
                            {(sel.primaryUnit.abilityCooldown || 0) > 0
                              ? ` (${Math.ceil(sel.primaryUnit.abilityCooldown!)}s)`
                              : ''}
                          </span>
                        </button>
                      )}

                      {!allWorkersSelected && sel.primaryUnit.type === 'siege_tower' && sel.primaryUnit.passengers > 0 && (
                        <CmdBtn
                          active={false}
                          onClick={() => onDisembarkSiege(sel.primaryUnit!.id)}
                          label={`${t('إنزال المشاة', 'Deploy')} (${sel.primaryUnit.passengers})`}
                        />
                      )}
                      {!allWorkersSelected && UNITS[sel.primaryUnit.type].category === 'infantry' && (
                        <CmdBtn
                          active={hud.commandMode === 'board_siege'}
                          onClick={() => onSetCommandMode('board_siege')}
                          label={t('صعود برج', 'Board Siege')}
                        />
                      )}
                      {!allWorkersSelected && sel.primaryUnit.type === 'scout' && (
                        <>
                          <CmdBtn
                            active={Boolean(sel.primaryUnit.autoScout)}
                            onClick={onToggleAutoScout}
                            label={t('استكشاف', 'Auto-Scout')}
                            icon={<Compass className="w-3.5 h-3.5" />}
                          />
                          <CmdBtn active={false} onClick={onLayTrap} label={t('فخ (35W 15S)', 'Trap (35W 15S)')} />
                        </>
                      )}
                      {!allWorkersSelected && sel.primaryUnit.type === 'catapult' && (
                        <CmdBtn
                          active={hud.commandMode === 'attack_ground'}
                          onClick={() => onSetCommandMode('attack_ground')}
                          label={t('قصف أرضي', 'Atk Ground')}
                          icon={<Flame className="w-3.5 h-3.5" />}
                        />
                      )}
                      {!allWorkersSelected && sel.primaryUnit.canConvert && (
                        <CmdBtn
                          active={hud.commandMode === 'convert'}
                          onClick={() => onSetCommandMode('convert')}
                          label={sel.primaryUnit.convertReady ? t('تحويل عدو', 'Convert') : t('يشحن...', 'Charging')}
                          icon={<Crown className="w-3.5 h-3.5" />}
                        />
                      )}

                      <button
                        onClick={onKillUnits}
                        title={t('قتل الوحدات المحددة فوراً', 'Kill selected units immediately')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-500/45 bg-red-950/75 text-xs font-semibold text-red-200 hover:bg-red-900/85 whitespace-nowrap shrink-0 min-h-[34px]"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>{t('قتل', 'Kill')}</span>
                      </button>
                    </div>
                  )}

                  {effectiveUnitTab === 'formations' && !allWorkersSelected && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-semibold text-[#8f887f] me-1">{t('التشكيل:', 'Formation:')}</span>
                        {(
                          [
                            ['none', t('حر', 'Free'), t('بدون تشكيل محدد', 'No rigid formation')],
                            ['layered', t('منظّم', 'Ranked'), t('صفوف ذكية', 'Smart ranks')],
                            ['line', t('خط', 'Line'), t('تشكيل خطي عريض', 'Wide battle line')],
                            ['box', t('مربع', 'Box'), t('تشكيل دفاعي متراص', 'Compact box')],
                            ['wedge', t('سهم', 'Wedge'), t('رأس حربة للاختراق', 'Spearhead wedge')],
                            ['staggered', t('متباعد', 'Spread'), t('متباعد (-35% ضرر قصف)', 'Spread (-35% splash)')],
                          ] as [FormationType, string, string][]
                        ).map(([fid, label, title]) => {
                          const isAct = (sel.primaryUnit?.formation || hud.currentFormation) === fid;
                          return (
                            <button
                              key={fid}
                              onClick={() => onSetFormation(fid)}
                              title={title}
                              className={`px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap min-h-[34px] ${
                                isAct
                                  ? 'bg-[#d4a94d] border-[#d4a94d] text-[#141210]'
                                  : 'bg-[#221d18] border-[#d4a94d]/25 text-[#cbd5e1] hover:border-[#d4a94d]/60'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                        <button
                          onClick={onOrganizeArmy}
                          title={t('تنظيم الجيش تلقائياً', 'Auto-Organize Ranks')}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                            (sel.primaryUnit?.formation || hud.currentFormation) === 'layered'
                              ? 'bg-sky-500 border-sky-300 text-[#0f172a]'
                              : 'bg-[#222830] border-sky-400/35 text-sky-200 hover:bg-sky-900/60'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>{t('تنظيم الصفوف', 'Organize')}</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-semibold text-[#8f887f] me-1">{t('رسم بالسحب:', 'Drag Shape:')}</span>
                        {(
                          [
                            ['line', t('صف', 'Line'), Minus, t('اسحب لرسم صف خطي', 'Drag to draw a Line')],
                            ['circle', t('دائري', 'Circle'), Circle, t('اسحب لرسم دائرة مقاتلين', 'Drag to draw a Circle')],
                            ['triangle', t('مثلث', 'Triangle'), Triangle, t('اسحب لرسم مثلث هجومي', 'Drag to draw a Triangle')],
                            ['rectangle', t('مستطيل', 'Rect'), RectangleHorizontal, t('اسحب لرسم مستطيل منتظم', 'Drag to draw a Rectangle')],
                            ['square', t('مربع', 'Square'), Square, t('اسحب لرسم مربع دفاعي', 'Drag to draw a Square')],
                          ] as [DragShape, string, React.ComponentType<{ className?: string }>, string][]
                        ).map(([shapeId, label, IconComp, title]) => {
                          const isShapeActive = hud.commandMode === 'drag_line' && hud.dragShape === shapeId;
                          return (
                            <button
                              key={shapeId}
                              onClick={() => onSelectDragShape(shapeId)}
                              title={title}
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                                isShapeActive
                                  ? 'bg-[#d4a94d] border-[#d4a94d] text-[#141210]'
                                  : 'bg-[#221d18] border-[#d4a94d]/25 text-[#f3ece0] hover:border-[#d4a94d]/60'
                              }`}
                            >
                              <IconComp className="w-3.5 h-3.5" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {effectiveUnitTab === 'tactics' && !allWorkersSelected && (
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        onClick={() => onToggleUnitTactic('counterTargeting')}
                        title={t('استهداف مضاد ذكي', 'Smart Counter-Targeting')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          sel.primaryUnit.counterTargeting
                            ? 'bg-emerald-500 border-emerald-300 text-[#0f172a]'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-emerald-400/50'
                        }`}
                      >
                        <Target className="w-3.5 h-3.5" />
                        <span>{t('تخصص ذكي', 'Counter')}</span>
                      </button>

                      <button
                        onClick={() => onToggleUnitTactic('syncMarch')}
                        title={t('مسير موحّد بسرعة أبطأ وحدة', 'March in Sync')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          sel.primaryUnit.syncMarch
                            ? 'bg-sky-400 border-sky-200 text-[#0f172a]'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-sky-400/50'
                        }`}
                      >
                        <Footprints className="w-3.5 h-3.5" />
                        <span>{t('مسير موحّد', 'Sync March')}</span>
                      </button>

                      {(sel.hasRangedSelected || sel.primaryUnit.autoKite) && (
                        <button
                          onClick={() => onToggleUnitTactic('autoKite')}
                          title={t('كرّ وفرّ تلقائي للرماة', 'Auto-Kite for ranged troops')}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                            sel.primaryUnit.autoKite
                              ? 'bg-cyan-400 border-cyan-200 text-[#0f172a]'
                              : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-cyan-400/50'
                          }`}
                        >
                          <Wind className="w-3.5 h-3.5" />
                          <span>{t('كرّ وفرّ', 'Auto-Kite')}</span>
                        </button>
                      )}

                      <button
                        onClick={() => onSetCommandMode('pincer')}
                        title={t('مناورة الكماشة', 'Pincer Maneuver')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          hud.commandMode === 'pincer'
                            ? 'bg-rose-500 border-rose-300 text-white'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-rose-400/50'
                        }`}
                      >
                        <GitFork className="w-3.5 h-3.5" />
                        <span>{t('كماشة', 'Pincer')}</span>
                      </button>

                      <button
                        onClick={() => onToggleUnitTactic('autoRetreat')}
                        title={t('انسحاب المصابين تحت 30% صحة للعلاج', 'Smart Triage Retreat (<30% HP)')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          sel.primaryUnit.autoRetreat
                            ? 'bg-emerald-400 border-emerald-200 text-[#0f172a]'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-emerald-400/50'
                        }`}
                      >
                        <HeartPulse className="w-3.5 h-3.5" />
                        <span>{t('انسحاب المصابين', 'Auto-Retreat')}</span>
                      </button>

                      <button
                        onClick={() => onSetCommandMode('escort')}
                        title={t('مرافقة وحماية وحدة صديقة', 'Escort friendly unit')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          hud.commandMode === 'escort'
                            ? 'bg-sky-500 border-sky-300 text-[#0f172a]'
                            : sel.primaryUnit.escorting
                            ? 'bg-sky-900/80 border-sky-400/60 text-sky-200'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-sky-400/50'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{t('مرافقة', 'Escort')}</span>
                      </button>

                      <button
                        onClick={() => onToggleUnitTactic('shieldWall')}
                        title={t('جدار الدروع (+2 درع، -30% ضرر سهام)', 'Shield Wall (+2 armor, -30% pierce)')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          sel.primaryUnit.shieldWall
                            ? 'bg-amber-400 border-amber-200 text-[#141210]'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-amber-400/50'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>{t('جدار الدروع', 'Shield Wall')}</span>
                      </button>

                      <button
                        onClick={() => onToggleUnitTactic('holdFire')}
                        title={t('منع الإطلاق للكمين', 'Hold Fire for ambush')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                          sel.primaryUnit.holdFire
                            ? 'bg-slate-300 border-white text-[#0f172a]'
                            : 'bg-[#221d18] border-white/15 text-[#e7e5e4] hover:border-slate-300/50'
                        }`}
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t('منع الإطلاق', 'Hold Fire')}</span>
                      </button>

                      <button
                        onClick={onVolleyFire}
                        title={t('وابل متزامن فوري لجميع الرماة والمنجنيق', 'Synchronized ranged salvo')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[34px] bg-orange-600/90 text-white hover:bg-orange-500 border border-orange-300/45"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>{t('وابل متزامن', 'Volley')}</span>
                      </button>
                    </div>
                  )}

                  {effectiveUnitTab === 'info' && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[11px] text-[#d6cfc4] leading-snug">
                        {sel.primaryUnit.generalId
                          ? `${GENERALS[sel.primaryUnit.generalId].title[lang]} — ${GENERALS[sel.primaryUnit.generalId].desc[lang]}`
                          : allWorkersSelected
                          ? t('وحدة اقتصادية غير قتالية متخصصة في الجمع والبناء والإصلاح.', 'Non-combat economic unit specialized in gathering, building, and repairing.')
                          : UNITS[sel.primaryUnit.type].role[lang]}
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-x-3 gap-y-1 bg-[#1e1a16] border border-white/10 rounded-md px-2.5 py-1.5">
                        <StatItem label={t('الصحة', 'HP')} value={`${sel.primaryUnit.hp}/${sel.primaryUnit.maxHp}`} tone="emerald" />
                        {allWorkersSelected ? (
                          <>
                            <StatItem
                              label={t('الحالة', 'Status')}
                              value={workerTaskLabel(sel.primaryUnit.workerTask)}
                              tone={sel.primaryUnit.workerTask === 'idle' ? 'amber' : 'sky'}
                            />
                            <StatItem
                              label={t('الحمولة', 'Carry')}
                              value={
                                sel.primaryUnit.carryAmount > 0 && sel.primaryUnit.carryResource
                                  ? `${Math.round(sel.primaryUnit.carryAmount)} ${resLabel(sel.primaryUnit.carryResource)}`
                                  : '0'
                              }
                              tone="gold"
                            />
                            <StatItem label={t('السرعة', 'Speed')} value={sel.primaryUnit.speed.toFixed(2)} />
                            <StatItem label={t('درع/رمي', 'ARM / P.ARM')} value={`${sel.primaryUnit.armor} / ${sel.primaryUnit.pierceArmor}`} />
                            <StatItem label={t('الرؤية', 'Sight')} value={`${sel.primaryUnit.sight}`} />
                            <StatItem label={t('السكان', 'Pop')} value={`${sel.primaryUnit.popCost}`} />
                          </>
                        ) : (
                          <>
                            <StatItem label={t('الهجوم', 'Attack')} value={`${sel.primaryUnit.attack}`} tone="amber" />
                            <StatItem label={t('درع/رمي', 'ARM / P.ARM')} value={`${sel.primaryUnit.armor} / ${sel.primaryUnit.pierceArmor}`} />
                            <StatItem label={t('المدى', 'Range')} value={`${sel.primaryUnit.range}`} />
                            <StatItem label={t('سرعة الهجوم', 'Cooldown')} value={`${sel.primaryUnit.cooldown.toFixed(2)}s`} />
                            <StatItem label={t('السرعة', 'Speed')} value={sel.primaryUnit.speed.toFixed(2)} />
                            <StatItem label={t('الرؤية', 'Sight')} value={`${sel.primaryUnit.sight}`} />
                            <StatItem label={t('السكان', 'Pop')} value={`${sel.primaryUnit.popCost}`} />
                            {(sel.primaryUnit.damageReduction || 0) > 0 && (
                              <StatItem label={t('تخفيض الضرر', 'Dmg Red.')} value={`${Math.round(sel.primaryUnit.damageReduction! * 100)}%`} tone="sky" />
                            )}
                            {(sel.primaryUnit.bonusVsCavalry || 1) > 1 && (
                              <StatItem label={t('ضد الفرسان', 'vs Cav')} value={`×${sel.primaryUnit.bonusVsCavalry!.toFixed(1)}`} tone="gold" />
                            )}
                            {(sel.primaryUnit.bonusVsArmor || 1) > 1 && (
                              <StatItem label={t('ضد الدروع', 'vs Armor')} value={`×${sel.primaryUnit.bonusVsArmor!.toFixed(1)}`} tone="gold" />
                            )}
                            {(sel.primaryUnit.bonusVsBuildings || 1) > 1 && (
                              <StatItem label={t('ضد المباني', 'vs Bld')} value={`×${sel.primaryUnit.bonusVsBuildings!.toFixed(1)}`} tone="gold" />
                            )}
                            {(sel.primaryUnit.bonusVsWalls || 1) > 1 && (
                              <StatItem label={t('ضد الأسوار', 'vs Walls')} value={`×${sel.primaryUnit.bonusVsWalls!.toFixed(1)}`} tone="gold" />
                            )}
                            {(sel.primaryUnit.healAmount || 0) > 0 && (
                              <StatItem label={t('الشفاء', 'Heal')} value={`+${sel.primaryUnit.healAmount}`} tone="emerald" />
                            )}
                            {(sel.primaryUnit.kills || 0) > 0 && (
                              <StatItem label={t('القتلى', 'Kills')} value={`${sel.primaryUnit.kills}`} tone="amber" />
                            )}
                            {(sel.primaryUnit.vetRank || 0) > 0 && (
                              <StatItem label={t('الرتبة', 'Rank')} value={'★'.repeat(sel.primaryUnit.vetRank!)} tone="gold" />
                            )}
                            {sel.primaryUnit.transportCapacity > 0 && (
                              <StatItem
                                label={t('السعة', 'Transport')}
                                value={`${sel.primaryUnit.passengers}/${sel.primaryUnit.transportCapacity}`}
                                tone="sky"
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </footer>

      {/* === SMART AUTO-ECONOMY WORKER DISTRIBUTION MODAL === */}
      {ecoModalOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setEcoModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto hud-scroll bg-[#171411] border border-[#d4a94d]/45 rounded-xl p-4 shadow-2xl text-[#f3ece0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-[#fde68a]">
                    {t('الاقتصاد الذكي — توزيع العمال', 'Smart Auto-Economy — Worker Ratios')}
                  </h3>
                  <p className="text-[11px] text-[#a8a29e]">
                    {t(
                      'قسّم عمالك بنسب مئوية؛ وأي عامل متبقٍ يعمل في المورد الأقل تلقائياً.',
                      'Split workers by %; remainder workers automatically gather your lowest resource.'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onSetSmartAutoEconomy(!hud.autoEconomy, hud.economyPlan)}
                  className={`px-2.5 py-1 rounded text-xs font-bold border transition-colors ${
                    hud.autoEconomy
                      ? 'bg-emerald-500 border-emerald-300 text-[#0f172a]'
                      : 'bg-[#25201a] border-white/15 text-[#cbd5e1]'
                  }`}
                >
                  {hud.autoEconomy ? t('مفعّل ✓', 'ON ✓') : t('متوقف', 'OFF')}
                </button>
                <button
                  onClick={() => setEcoModalOpen(false)}
                  className="p-1 rounded bg-[#25201a] text-[#a8a29e] hover:text-white"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Worker Distribution Summary */}
            <div className="mt-2.5 grid grid-cols-5 gap-1.5 bg-[#110f0d] border border-white/10 rounded-lg p-2 text-center text-[11px] tabular-nums">
              <div>
                <div className="text-[#a8a29e] text-[10px]">{t('الكل', 'Total')}</div>
                <div className="font-bold text-white">{hud.workerAllocation.total}</div>
              </div>
              <div>
                <div className="text-red-300 text-[10px]">{t('طعام', 'Food')}</div>
                <div className="font-bold text-red-400">{hud.workerAllocation.food}</div>
              </div>
              <div>
                <div className="text-amber-400 text-[10px]">{t('خشب', 'Wood')}</div>
                <div className="font-bold text-amber-500">{hud.workerAllocation.wood}</div>
              </div>
              <div>
                <div className="text-stone-300 text-[10px]">{t('حجر', 'Stone')}</div>
                <div className="font-bold text-stone-200">{hud.workerAllocation.stone}</div>
              </div>
              <div>
                <div className="text-yellow-300 text-[10px]">{t('ذهب', 'Gold')}</div>
                <div className="font-bold text-yellow-400">{hud.workerAllocation.gold}</div>
              </div>
            </div>

            {/* Diverse Ratio Presets */}
            <div className="mt-3">
              <div className="text-[11px] font-bold text-[#d4a94d] mb-1.5">
                {t('توزيعات متنوعة جاهزة (انقر للتطبيق فوراً):', 'Diverse Presets (Click to apply immediately):')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 25, wood: 25, stone: 25, gold: 25 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-[#d4a94d]/35 hover:border-[#d4a94d] text-start"
                >
                  <div className="text-[11px] font-bold text-[#fde68a]">{t('متوازن 25% × 4', 'Balanced 25% × 4')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('25% لكل مورد بالتساوي', '25% Food · Wood · Stone · Gold')}</div>
                </button>
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 17, wood: 17, stone: 16, gold: 50 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-yellow-400/35 hover:border-yellow-400 text-start"
                >
                  <div className="text-[11px] font-bold text-yellow-300">{t('50% ذهب + 50% متنوع', '50% Gold + 50% Rest')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('نصف للذهب والنصف للبقية', '50%G · 17%F · 17%W · 16%S')}</div>
                </button>
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 50, wood: 17, stone: 16, gold: 17 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-red-400/35 hover:border-red-400 text-start"
                >
                  <div className="text-[11px] font-bold text-red-300">{t('50% طعام + 50% متنوع', '50% Food + 50% Rest')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('تدريب عمال وجنود بسرعة', '50%F · 17%W · 16%S · 17%G')}</div>
                </button>
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 17, wood: 50, stone: 16, gold: 17 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-amber-500/35 hover:border-amber-400 text-start"
                >
                  <div className="text-[11px] font-bold text-amber-300">{t('50% خشب + 50% متنوع', '50% Wood + 50% Rest')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('بناء ورماة وأسلحة حصار', '50%W · 17%F · 16%S · 17%G')}</div>
                </button>
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 17, wood: 17, stone: 50, gold: 16 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-stone-400/35 hover:border-stone-300 text-start"
                >
                  <div className="text-[11px] font-bold text-stone-200">{t('50% حجر + 50% متنوع', '50% Stone + 50% Rest')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('قلاع وأسوار وأبراج دفاع', '50%S · 17%F · 17%W · 16%G')}</div>
                </button>
                <button
                  onClick={() => onSetSmartAutoEconomy(true, { food: 40, wood: 15, stone: 5, gold: 40 })}
                  className="px-2 py-1.5 rounded bg-[#231e18] border border-sky-400/35 hover:border-sky-400 text-start"
                >
                  <div className="text-[11px] font-bold text-sky-300">{t('حشد جيش (40/40)', 'War Economy')}</div>
                  <div className="text-[10px] text-[#a8a29e]">{t('40% طعام · 40% ذهب · 15% خشب', '40%F · 40%G · 15%W · 5%S')}</div>
                </button>
              </div>
              <button
                onClick={applyLowestNeedPlan}
                className="mt-1.5 w-full px-2.5 py-1.5 rounded bg-emerald-950/75 border border-emerald-400/45 hover:bg-emerald-900/80 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-300" />
                <span>{t('توجيه تلقائي حسب المورد الأقل لديك الآن (40/30/20/10)', 'Auto-Focus Lowest Resources Now (40/30/20/10)')}</span>
              </button>
            </div>

            {/* Per-Resource Fine Control Sliders */}
            <div className="mt-3 space-y-2">
              <div className="text-[11px] font-bold text-[#d4a94d]">
                {t('تخصيص النسب يدوياً (المجموع 100% دائماً):', 'Custom Percentages (Always sums to 100%):')}
              </div>
              {(
                [
                  ['food', t('طعام', 'Food'), Wheat, '#f87171'],
                  ['wood', t('خشب', 'Wood'), Trees, '#f59e0b'],
                  ['stone', t('حجارة', 'Stone'), Mountain, '#d6d3d1'],
                  ['gold', t('ذهب', 'Gold'), Coins, '#facc15'],
                ] as [ResourceType, string, React.ComponentType<{ className?: string }>, string][]
              ).map(([rk, label, IconComp, color]) => {
                const pct = hud.economyPlan[rk];
                const cnt = hud.workerAllocation[rk];
                return (
                  <div key={rk} className="bg-[#110f0d] border border-white/10 rounded-lg px-2.5 py-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold" style={{ color }}>
                        <IconComp className="w-3.5 h-3.5" />
                        <span>{label}</span>
                        <span className="text-[10px] text-[#a8a29e] font-normal">
                          ({cnt} {t('عامل', 'workers')})
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setResourceRatio(rk, 50, true)}
                          className="px-1.5 py-0.5 rounded bg-[#231e18] border border-white/15 text-[10px] font-bold text-[#fde68a] hover:border-[#d4a94d]"
                          title={t('50% لهذا المورد و50% على البقية', '50% here & split 50% across others')}
                        >
                          50%
                        </button>
                        <button
                          onClick={() => setResourceRatio(rk, 0)}
                          className="px-1.5 py-0.5 rounded bg-[#231e18] border border-white/10 text-[10px] text-[#a8a29e] hover:text-white"
                        >
                          0%
                        </button>
                        <button
                          onClick={() => setResourceRatio(rk, pct - 5)}
                          className="w-5 h-5 rounded bg-[#25201a] border border-white/15 text-xs font-bold leading-none"
                        >
                          -
                        </button>
                        <span className="w-9 text-center font-bold tabular-nums text-[#f3ece0]">{pct}%</span>
                        <button
                          onClick={() => setResourceRatio(rk, pct + 5)}
                          className="w-5 h-5 rounded bg-[#25201a] border border-white/15 text-xs font-bold leading-none"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={pct}
                      onChange={(e) => setResourceRatio(rk, Number(e.target.value))}
                      className="w-full h-1.5 mt-1 accent-[#d4a94d] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-white/10">
              <button
                onClick={() => onSetSmartAutoEconomy(true, hud.economyPlan)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#d4a94d] text-[#141210] font-bold text-xs hover:bg-[#e5be63]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('إعادة توزيع العمال الآن', 'Rebalance Workers Now')}</span>
              </button>
              <button
                onClick={() => {
                  onSetSmartAutoEconomy(false, hud.economyPlan);
                  setEcoModalOpen(false);
                }}
                className="px-3 py-2 rounded-lg bg-[#25201a] border border-white/15 text-xs font-semibold text-[#cbd5e1] hover:bg-[#312b23]"
              >
                {t('إيقاف وإغلاق', 'Disable & Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === PAUSE / VICTORY / DEFEAT MODAL === */}
      {(hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-lg bg-[#1c1814] border border-[#d4a94d]/50 p-6 text-center shadow-2xl">
            <h2 className={`text-2xl font-bold mb-2 ${isAr ? 'font-display-ar' : 'font-display-en'} ${
              hud.phase === 'victory' ? 'text-[#fde047]' : hud.phase === 'defeat' ? 'text-red-400' : 'text-[#f3ece0]'
            }`}>
              {hud.phase === 'victory'
                ? t('نصر مجيد!', 'Victory!')
                : hud.phase === 'defeat'
                ? t('هزيمة', 'Defeat')
                : t('اللعبة متوقفة', 'Paused')}
            </h2>
            <div className="text-[11px] text-[#a8a29e] mb-2">
              {hud.gameMode === 'classic'
                ? t('معركة كلاسيكية', 'Classic Skirmish')
                : hud.gameMode === 'survival'
                ? t('بقاء الأمواج', 'Wave Survival')
                : hud.gameMode === 'campaign'
                ? (getCampaignChapter(hud.campaignId || 1)?.title[lang] ||
                  t(`حملة · الفصل ${hud.campaignId || 1}`, `Campaign · Ch. ${hud.campaignId || 1}`))
                : t('السيطرة على المعالم', 'Conquest')}{' '}
              {hud.matchFormat !== '1v1' ? `(${hud.matchFormat}) ` : ''}
              · {hud.customMapName || MAP_TYPES.find((m) => m.id === hud.mapType)?.name[lang] || ''}{' '}
              · {CIVILIZATIONS[hud.playerCiv].name[lang]} vs {CIVILIZATIONS[hud.enemyCiv].name[lang]}{' '}
              ·{' '}
              {hud.difficulty === 'easy'
                ? t('سهل', 'Easy')
                : hud.difficulty === 'hard'
                ? t('صعب', 'Hard')
                : t('متوسط', 'Normal')}
            </div>

            <div className="grid grid-cols-2 gap-2 my-3 text-xs tabular-nums bg-[#14110e] rounded p-3 border border-white/10">
              <div className="text-[#a8a29e] text-start">{t('الوقت', 'Time')}</div>
              <div className="text-[#f3ece0] font-semibold text-end">{formatTime(hud.time)}</div>
              <div className="text-[#a8a29e] text-start">{t('قتلى العدو', 'Enemies Defeated')}</div>
              <div className="text-[#f3ece0] font-semibold text-end">{p.kills}</div>
              <div className="text-[#a8a29e] text-start">{t('وحدات مدرّبة', 'Units Trained')}</div>
              <div className="text-[#f3ece0] font-semibold text-end">{p.unitsTrained}</div>
              <div className="text-[#a8a29e] text-start">{t('موارد مجمّعة', 'Resources Gathered')}</div>
              <div className="text-[#f3ece0] font-semibold text-end">{Math.round(p.resourcesGathered)}</div>
              <div className="text-[#a8a29e] text-start">{t('مباني مفقودة', 'Buildings Lost')}</div>
              <div className="text-[#f3ece0] font-semibold text-end">{p.buildingsLost}</div>
              {hud.gameMode === 'survival' && (
                <>
                  <div className="text-[#a8a29e] text-start">{t('الموجات', 'Waves')}</div>
                  <div className="text-amber-300 font-semibold text-end">{hud.waveNumber}/{hud.maxWaves}</div>
                </>
              )}
            </div>

            {hud.history.length >= 2 && (
              <div className="my-3 bg-[#14110e] border border-white/10 rounded p-2">
                <div className="flex items-center justify-between text-[10px] text-[#a8a29e] mb-1">
                  <span>{t('تطور الجيش عبر الوقت', 'Army Timeline')}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-sky-300">● {t('أنت', 'You')}</span>
                    <span className="text-red-400">● {t('العدو', 'Enemy')}</span>
                  </span>
                </div>
                <HistoryChart history={hud.history} />
              </div>
            )}

            {hud.phase === 'victory' &&
              hud.gameMode === 'campaign' &&
              hud.campaignId &&
              getCampaignChapter(hud.campaignId)?.victoryDialogue && (
                <div className="my-3 p-2.5 rounded-lg bg-[#241c13] border border-[#d4a94d]/50 text-start text-xs text-[#f5e7c6] leading-relaxed">
                  {getCampaignChapter(hud.campaignId)!.victoryDialogue![lang]}
                </div>
              )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {hud.phase === 'victory' &&
                hud.gameMode === 'campaign' &&
                hud.campaignId &&
                ((hud.campaignId >= 1 && hud.campaignId < 15) ||
                  (hud.campaignId >= 101 && hud.campaignId < 130) ||
                  (hud.campaignId >= 201 && hud.campaignId < 230)) &&
                onNextCampaignChapter && (
                  <button
                    onClick={() => onNextCampaignChapter((hud.campaignId! + 1) as CampaignId)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#d4a94d] text-[#141210] font-bold text-sm hover:bg-[#e5bf69]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {t('الفصل التالي', 'Next Chapter')}
                  </button>
                )}
              {hud.phase === 'paused' && (
                <>
                  <button
                    onClick={onTogglePause}
                    className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#d4a94d] text-[#141210] font-bold text-sm hover:bg-[#e5bf69]"
                  >
                    <Play className="w-4 h-4" />
                    {t('متابعة', 'Resume')}
                  </button>
                  {!hud.isMultiplayer && (
                    <button
                      onClick={onSaveGame}
                      className="flex items-center gap-1.5 px-3 py-2 rounded bg-emerald-900/80 text-emerald-100 border border-emerald-400/40 font-semibold text-sm hover:bg-emerald-800"
                    >
                      <Save className="w-4 h-4" />
                      {t('حفظ', 'Save')}
                    </button>
                  )}
                </>
              )}
              {hud.isMultiplayer ? (
                onLanRematch && (
                  <button
                    onClick={onLanRematch}
                    className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#2d2620] text-[#f3ece0] border border-[#d4a94d]/35 font-semibold text-sm hover:bg-[#3a3129]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t('العودة لغرفة اللعب', 'Back to Lobby')}
                  </button>
                )
              ) : (
                <button
                  onClick={onRestart}
                  className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#2d2620] text-[#f3ece0] border border-[#d4a94d]/35 font-semibold text-sm hover:bg-[#3a3129]"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t('معركة جديدة', 'New Battle')}
                </button>
              )}
              <button
                onClick={onReturnToTitle}
                className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#1d1915] text-[#cbd5e1] border border-white/15 font-semibold text-sm hover:bg-[#2a241e]"
              >
                {t('القائمة الرئيسية', 'Main Menu')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function HistoryChart({ history }: { history: HudSnapshot['history'] }) {
  const w = 280;
  const h = 68;
  const maxU = Math.max(10, ...history.map((d) => Math.max(d.playerUnits, d.enemyUnits)));
  const toPts = (key: 'playerUnits' | 'enemyUnits') =>
    history
      .map((d, i) => {
        const x = (i / Math.max(1, history.length - 1)) * w;
        const y = h - 4 - (d[key] / maxU) * (h - 10);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[68px] block">
      <line x1={0} y1={h - 4} x2={w} y2={h - 4} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
      <polyline fill="none" stroke="#38bdf8" strokeWidth={2} points={toPts('playerUnits')} />
      <polyline fill="none" stroke="#f87171" strokeWidth={2} points={toPts('enemyUnits')} />
    </svg>
  );
}

function DockTab({
  active,
  onClick,
  label,
  icon,
  badge,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  accent?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 min-h-[30px] border ${
        active
          ? 'bg-[#d4a94d] border-[#d4a94d] text-[#141210]'
          : accent
          ? 'bg-[#26211c] border-[#d4a94d]/45 text-[#fde68a] hover:bg-[#342d26]'
          : 'bg-[#221d18] border-white/10 text-[#cbd5e1] hover:bg-[#2f2821] hover:text-[#f3ece0]'
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span
          className={`px-1 rounded text-[9px] font-bold tabular-nums leading-tight ${
            active ? 'bg-[#141210]/20 text-[#141210]' : 'bg-sky-500/25 text-sky-200'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function StatItem({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'emerald' | 'amber' | 'sky' | 'gold';
}) {
  const valCls =
    tone === 'emerald'
      ? 'text-emerald-300'
      : tone === 'amber'
      ? 'text-amber-300'
      : tone === 'sky'
      ? 'text-sky-300'
      : tone === 'gold'
      ? 'text-[#fde68a]'
      : 'text-[#f3ece0]';
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-[9.5px] text-[#8f887f]">{label}</span>
      <span className={`text-[11px] font-bold tabular-nums ${valCls}`}>{value}</span>
    </div>
  );
}

function CmdBtn({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] border ${
        active
          ? 'bg-[#d4a94d] border-[#d4a94d] text-[#141210]'
          : 'bg-[#26211c] text-[#f3ece0] border-[#d4a94d]/25 hover:border-[#d4a94d]/65'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
