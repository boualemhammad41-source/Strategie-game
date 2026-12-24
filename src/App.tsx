import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LanLobbyModal } from './components/LanLobbyModal';
import { MapEditor } from './components/MapEditor';
import {
  AI_PERSONALITIES,
  CAMPAIGN_CHAPTERS,
  CIV_LIST,
  CIVILIZATIONS,
  DEFAULT_MATCH_RULES,
  getCampaignChapter,
  ISLAMIC_CALIPHATE_CHAPTERS,
  MAP_SIZES,
  MAP_TYPES,
  OTTOMAN_CHAPTERS,
  POP_CAP_OPTIONS,
  STARTING_ERA_PRESETS,
  STARTING_RESOURCES_PRESETS,
  UNITS,
} from './game/catalog';
import { biomeToMapType, loadSavedCustomMaps } from './game/customMaps';
import { RTSEngine } from './game/engine';
import { Camera, renderGame, renderMinimap, screenToTile, TILE_H, tileToWorld } from './game/renderer';
import { sfx } from './game/sound';
import { fetchLanInfo, LanClient } from './game/lanClient';
import {
  AIAggression,
  AIPersonality,
  ArmyFilterCategory,
  BuildingType,
  CampaignId,
  CampaignTrackId,
  CivId,
  CommandMode,
  ControlGroupRole,
  ControlGroupSummary,
  CustomMapData,
  Difficulty,
  DragShape,
  FactionId,
  FormationType,
  GameMode,
  GeneralId,
  HudSnapshot,
  LanInfoResponse,
  LanMode,
  LanRoomSummary,
  Lang,
  MapSize,
  MapType,
  MatchFormat,
  MatchRules,
  PopCapOption,
  StartingEraPreset,
  StartingResourcesPreset,
  Team,
  TechId,
  Unit,
  UnitType,
  WallAttachmentType,
} from './game/types';
import {
  CheckCircle2,
  Crown,
  Lock,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sword,
  Swords,
  Wifi,
} from 'lucide-react';

const PREFS_KEY = 'crown_bastion_prefs_v1';
const SAVE_KEY = 'crown_bastion_save_v1';
const SAVE_GROUPS_KEY = 'crown_bastion_groups_v1';
const CAMPAIGN_DONE_KEY = 'crown_bastion_campaign_v1';

const getViewportSize = () => ({
  w: Math.max(1, Math.round(window.visualViewport?.width || window.innerWidth)),
  h: Math.max(1, Math.round(window.visualViewport?.height || window.innerHeight)),
});

function readSavedPrefs(): Record<string, any> {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RTSEngine>(new RTSEngine());
  const camRef = useRef<Camera>({ x: 0, y: 0, zoom: 1.0 });
  const initialPrefsRef = useRef<Record<string, any> | null>(null);
  if (initialPrefsRef.current === null) {
    initialPrefsRef.current = readSavedPrefs();
  }
  const savedPrefs = initialPrefsRef.current;

  const [lang, setLang] = useState<Lang>(() => (savedPrefs.lang === 'en' ? 'en' : 'ar'));
  const [difficulty, setDifficulty] = useState<Difficulty>(() =>
    savedPrefs.difficulty === 'easy' || savedPrefs.difficulty === 'hard' ? savedPrefs.difficulty : 'normal'
  );
  const [muted, setMuted] = useState<boolean>(() => Boolean(savedPrefs.muted));

  const [gameMode, setGameMode] = useState<GameMode>(() =>
    savedPrefs.gameMode === 'survival' || savedPrefs.gameMode === 'conquest' || savedPrefs.gameMode === 'campaign'
      ? savedPrefs.gameMode
      : 'classic'
  );
  const [aiAggression, setAiAggression] = useState<AIAggression>(() =>
    savedPrefs.aiAggression === 'defensive' || savedPrefs.aiAggression === 'aggressive'
      ? savedPrefs.aiAggression
      : 'balanced'
  );
  const [playerCiv, setPlayerCiv] = useState<CivId>(() =>
    CIV_LIST.includes(savedPrefs.playerCiv) ? savedPrefs.playerCiv : 'islamic'
  );
  const [enemyCiv, setEnemyCiv] = useState<CivId>(() =>
    CIV_LIST.includes(savedPrefs.enemyCiv) ? savedPrefs.enemyCiv : 'byzantine'
  );
  const [campaignChapter, setCampaignChapter] = useState<CampaignId>(() =>
    Number.isInteger(savedPrefs.campaignChapter) && getCampaignChapter(savedPrefs.campaignChapter)
      ? (savedPrefs.campaignChapter as CampaignId)
      : 1
  );
  const [campaignTrack, setCampaignTrack] = useState<CampaignTrackId>(() =>
    campaignChapter >= 201 ? 'islamic_caliphate' : campaignChapter >= 101 ? 'ottoman' : 'world'
  );
  const [completedChapters, setCompletedChapters] = useState<CampaignId[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(CAMPAIGN_DONE_KEY) || '[]');
      if (Array.isArray(raw)) {
        return raw.filter((n): n is CampaignId => Number.isInteger(n) && Boolean(getCampaignChapter(n)));
      }
      return [];
    } catch {
      return [];
    }
  });
  const [mapType, setMapType] = useState<MapType>(() =>
    MAP_TYPES.some((m) => m.id === savedPrefs.mapType) ? (savedPrefs.mapType as MapType) : 'river_crossing'
  );
  const [mapSize, setMapSize] = useState<MapSize>(() =>
    savedPrefs.mapSize === 'small' || savedPrefs.mapSize === 'large' || savedPrefs.mapSize === 'huge'
      ? savedPrefs.mapSize
      : 'medium'
  );
  const [matchFormat, setMatchFormat] = useState<MatchFormat>(() =>
    savedPrefs.matchFormat === '1v2' || savedPrefs.matchFormat === '2v2' ? savedPrefs.matchFormat : '1v1'
  );
  const [matchRules, setMatchRules] = useState<MatchRules>(() => {
    const mr = savedPrefs.matchRules;
    if (mr && typeof mr === 'object') {
      const sr: StartingResourcesPreset =
        mr.startingResources === 'low' ||
        mr.startingResources === 'high' ||
        mr.startingResources === 'deathmatch'
          ? mr.startingResources
          : 'normal';
      const pc: PopCapOption = POP_CAP_OPTIONS.includes(mr.popCap) ? mr.popCap : DEFAULT_MATCH_RULES.popCap;
      const se: StartingEraPreset =
        mr.startingEra === 'war_ready' ||
        mr.startingEra === 'age3' ||
        mr.startingEra === 'age4'
          ? mr.startingEra
          : 'standard';
      return { startingResources: sr, popCap: pc, startingEra: se };
    }
    return { ...DEFAULT_MATCH_RULES };
  });
  const [aiPersonality, setAiPersonality] = useState<AIPersonality>(() =>
    AI_PERSONALITIES.some((p) => p.id === savedPrefs.aiPersonality)
      ? (savedPrefs.aiPersonality as AIPersonality)
      : 'balanced'
  );
  const [queueMode, setQueueMode] = useState<boolean>(false);
  const queueModeRef = useRef<boolean>(false);
  useEffect(() => {
    queueModeRef.current = queueMode;
  }, [queueMode]);
  const [hasSave, setHasSave] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  });
  const [playerName, setPlayerName] = useState<string>(() =>
    typeof savedPrefs.playerName === 'string' && savedPrefs.playerName.trim()
      ? savedPrefs.playerName
      : 'Commander'
  );
  const [autoFullscreenRotate, setAutoFullscreenRotate] = useState<boolean>(
    () => savedPrefs.autoFullscreenRotate !== false
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(document.fullscreenElement));
  const [fsPromptNeeded, setFsPromptNeeded] = useState<boolean>(false);
  const [setupTab, setSetupTab] = useState<'civs' | 'map' | 'rules' | 'ai'>('civs');

  // Wi-Fi LAN PvP State
  const lanClientRef = useRef<LanClient>(new LanClient());
  const [lanOpen, setLanOpen] = useState<boolean>(() => {
    try {
      return Boolean(new URLSearchParams(window.location.search).get('room'));
    } catch {
      return false;
    }
  });
  const [lanConnected, setLanConnected] = useState<boolean>(false);
  const [lanInfo, setLanInfo] = useState<LanInfoResponse | null>(null);
  const [lanRooms, setLanRooms] = useState<LanRoomSummary[]>([]);
  const [lanRoom, setLanRoom] = useState<LanRoomSummary | null>(null);
  const [lanTeam, setLanTeam] = useState<Team | null>(null);
  const [lanFaction, setLanFaction] = useState<FactionId | null>(null);
  const [lanSlotKey, setLanSlotKey] = useState<'host' | 'guest' | null>(null);
  const lanSlotKeyRef = useRef<'host' | 'guest' | null>(null);
  const [lanMode, setLanMode] = useState<LanMode>('pvp');
  const [lanPingMs, setLanPingMs] = useState<number | null>(null);
  const [lanError, setLanError] = useState<{ ar: string; en: string } | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() => {
    try {
      return (new URLSearchParams(window.location.search).get('room') || '').toUpperCase().slice(0, 6);
    } catch {
      return '';
    }
  });
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  // Custom Map Editor State
  const [savedCustomMaps, setSavedCustomMaps] = useState<CustomMapData[]>(() => loadSavedCustomMaps());
  const [selectedCustomMapId, setSelectedCustomMapId] = useState<string | null>(null);
  const [mapEditorOpen, setMapEditorOpen] = useState<boolean>(false);
  const [editingCustomMap, setEditingCustomMap] = useState<CustomMapData | null>(null);
  const activeCustomMapRef = useRef<CustomMapData | null>(null);

  const [gameSpeed, setGameSpeed] = useState<1 | 1.5 | 2>(1);
  const [buildDrawerSignal, setBuildDrawerSignal] = useState(0);
  const [controlGroups, setControlGroups] = useState<ControlGroupSummary[]>(() =>
    Array.from({ length: 5 }, () => ({ count: 0, hpRatio: 0, role: 'mixed' as ControlGroupRole, active: false }))
  );
  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current.getHudSnapshot());

  // Interaction refs (kept out of React state for 60fps smoothness)
  const autoEnteredFsRef = useRef<boolean>(false);
  const prevLandscapeRef = useRef<boolean>(
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const gameSpeedRef = useRef<1 | 1.5 | 2>(1);
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const dragBoxRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const wallDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const wallDragTilesRef = useRef<{ x: number; y: number }[] | null>(null);
  const lineDragRef = useRef<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    button: number;
    moved: boolean;
    id: number;
  } | null>(null);
  const dragFormationTileRef = useRef<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    count: number;
    shape: DragShape;
  } | null>(null);
  const idleCycleRef = useRef(0);
  const prodCycleRef = useRef(0);
  const controlGroupsRef = useRef<number[][]>([[], [], [], [], []]);
  const lastGroupTapRef = useRef<{ slot: number; time: number } | null>(null);
  const lastFilterTapRef = useRef<{ category: ArmyFilterCategory; time: number } | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; button: number; moved: boolean; id: number } | null>(null);
  const lastTapRef = useRef<{ time: number; unitId: number; unitKey: string } | null>(null);
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const pinchMidRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    gameSpeedRef.current = gameSpeed;
  }, [gameSpeed]);

  const computeControlGroupSummary = useCallback((ids: number[], eng: RTSEngine): ControlGroupSummary => {
    const aliveUnits = ids.map((id) => eng.getUnit(id)).filter((u): u is Unit => Boolean(u));
    if (aliveUnits.length === 0) {
      return { count: 0, hpRatio: 0, role: 'mixed', active: false };
    }
    let hpSum = 0;
    const roleCounts: Record<ControlGroupRole, number> = {
      infantry: 0,
      ranged: 0,
      cavalry: 0,
      siege: 0,
      worker: 0,
      general: 0,
      monk: 0,
      mixed: 0,
    };
    let allSelected = true;
    for (const u of aliveUnits) {
      hpSum += u.hp / Math.max(1, u.maxHp);
      if (!eng.selectedUnitIds.has(u.id)) allSelected = false;
      if (u.isGeneral) {
        roleCounts.general += 1;
      } else {
        const cat = UNITS[u.type].category;
        if (cat === 'special') {
          if (u.type === 'medic' || u.type === 'monk') roleCounts.monk += 1;
          else if (u.type === 'scout') roleCounts.cavalry += 1;
          else roleCounts.worker += 1;
        } else {
          roleCounts[cat] += 1;
        }
      }
    }
    let topRole: ControlGroupRole = 'mixed';
    let topCount = 0;
    for (const r of ['general', 'siege', 'cavalry', 'ranged', 'infantry', 'monk', 'worker'] as ControlGroupRole[]) {
      if (roleCounts[r] > topCount) {
        topCount = roleCounts[r];
        topRole = r;
      }
    }
    const role: ControlGroupRole = topCount / aliveUnits.length >= 0.55 ? topRole : 'mixed';
    return {
      count: aliveUnits.length,
      hpRatio: Math.max(0, Math.min(1, hpSum / aliveUnits.length)),
      role,
      active: allSelected,
    };
  }, []);

  const syncHud = useCallback(() => {
    const eng = engineRef.current;
    // Prune dead units from control groups & compute live squad summaries
    const nextGroups = controlGroupsRef.current.map((grp, idx) => {
      const alive = grp.filter((id) => Boolean(eng.getUnit(id)));
      controlGroupsRef.current[idx] = alive;
      return computeControlGroupSummary(alive, eng);
    });
    setControlGroups((prev) =>
      prev.every(
        (v, i) =>
          v.count === nextGroups[i].count &&
          v.role === nextGroups[i].role &&
          v.active === nextGroups[i].active &&
          Math.round(v.hpRatio * 40) === Math.round(nextGroups[i].hpRatio * 40)
      )
        ? prev
        : nextGroups
    );
    setHud(eng.getHudSnapshot());
  }, [computeControlGroupSummary]);

  // Persist user preferences
  useEffect(() => {
    sfx.muted = muted;
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          lang,
          difficulty,
          muted,
          gameMode,
          aiAggression,
          playerCiv,
          enemyCiv,
          campaignChapter,
          mapType,
          mapSize,
          matchFormat,
          matchRules,
          aiPersonality,
          playerName,
          autoFullscreenRotate,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [lang, difficulty, muted, gameMode, aiAggression, playerCiv, enemyCiv, campaignChapter, mapType, mapSize, matchFormat, matchRules, aiPersonality, playerName, autoFullscreenRotate]);

  // Persist completed campaign chapters on victory
  useEffect(() => {
    if (hud.phase === 'victory' && hud.gameMode === 'campaign' && hud.campaignId) {
      const chapId = hud.campaignId;
      setCompletedChapters((prev) => {
        if (prev.includes(chapId)) return prev;
        const next = [...prev, chapId].sort((a, b) => a - b) as CampaignId[];
        try {
          localStorage.setItem(CAMPAIGN_DONE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    }
  }, [hud.phase, hud.gameMode, hud.campaignId]);

  // Center camera on player starting kingdom
  const focusOnTile = useCallback((tx: number, ty: number) => {
    const p = tileToWorld(tx, ty, 1);
    camRef.current.x = p.x;
    camRef.current.y = p.y;
  }, []);

  // === FULLSCREEN & AUTO-ROTATE TO FULLSCREEN ===
  const getFullscreenEl = (): Element | null => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return doc.fullscreenElement || doc.webkitFullscreenElement || null;
  };

  const requestFullscreenSafe = useCallback(async (fromAutoRotate = false) => {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (getFullscreenEl()) {
      setFsPromptNeeded(false);
      return true;
    }
    try {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      } else {
        return false;
      }
      autoEnteredFsRef.current = fromAutoRotate;
      setFsPromptNeeded(false);
      return true;
    } catch {
      if (fromAutoRotate) {
        setFsPromptNeeded(true);
      }
      return false;
    }
  }, []);

  const exitFullscreenSafe = useCallback(async () => {
    const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
    if (!getFullscreenEl()) return;
    try {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
    } catch {
      // ignore exit errors
    }
    autoEnteredFsRef.current = false;
    setFsPromptNeeded(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (getFullscreenEl()) {
      void exitFullscreenSafe();
    } else {
      void requestFullscreenSafe(false);
    }
  }, [exitFullscreenSafe, requestFullscreenSafe]);

  useEffect(() => {
    const syncFs = () => {
      const active = Boolean(getFullscreenEl());
      setIsFullscreen(active);
      if (active) setFsPromptNeeded(false);
      else autoEnteredFsRef.current = false;
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  useEffect(() => {
    const isCurrentlyLandscape = () => {
      if (window.screen?.orientation?.type) {
        return window.screen.orientation.type.startsWith('landscape');
      }
      return window.innerWidth > window.innerHeight;
    };

    const handleRotate = () => {
      const nowLand = isCurrentlyLandscape();
      const wasLand = prevLandscapeRef.current;
      prevLandscapeRef.current = nowLand;
      if (!autoFullscreenRotate) return;
      if (!wasLand && nowLand) {
        if (!getFullscreenEl()) {
          void requestFullscreenSafe(true);
        }
      } else if (wasLand && !nowLand) {
        setFsPromptNeeded(false);
        if (getFullscreenEl() && autoEnteredFsRef.current) {
          void exitFullscreenSafe();
        }
      }
    };

    const mq = window.matchMedia('(orientation: landscape)');
    window.addEventListener('orientationchange', handleRotate);
    window.addEventListener('resize', handleRotate);
    mq.addEventListener?.('change', handleRotate);
    window.screen?.orientation?.addEventListener?.('change', handleRotate);
    return () => {
      window.removeEventListener('orientationchange', handleRotate);
      window.removeEventListener('resize', handleRotate);
      mq.removeEventListener?.('change', handleRotate);
      window.screen?.orientation?.removeEventListener?.('change', handleRotate);
    };
  }, [autoFullscreenRotate, exitFullscreenSafe, requestFullscreenSafe]);

  // === WI-FI LAN MULTIPLAYER CLIENT LIFECYCLE ===
  useEffect(() => {
    const client = lanClientRef.current;
    client.setCallbacks({
      onOpen: () => {
        setLanConnected(true);
        setLanError(null);
        client.send({ type: 'list_rooms' });
      },
      onClose: () => {
        setLanConnected(false);
      },
      onRooms: (rooms) => {
        setLanRooms(rooms);
      },
      onRoomJoined: (room, team, faction) => {
        const slotKey: 'host' | 'guest' = faction === 'player' ? 'host' : 'guest';
        lanSlotKeyRef.current = slotKey;
        setLanRoom(room);
        setLanTeam(team);
        setLanFaction(faction);
        setLanSlotKey(slotKey);
        setLanMode(room.lanMode || 'pvp');
        setLanError(null);
        setLanOpen(true);
      },
      onRoomUpdate: (room) => {
        setLanRoom(room);
        setLanMode(room.lanMode || 'pvp');
        const key = lanSlotKeyRef.current;
        if (key) {
          const me = room.players.find(
            (p) => p.slotKey === key || (key === 'host' ? p.faction === 'player' : p.faction !== 'player')
          );
          if (me) {
            setLanTeam(me.team);
            setLanFaction(me.faction || me.team);
          }
        }
      },
      onRoomLeft: (reason) => {
        lanSlotKeyRef.current = null;
        setLanRoom(null);
        setLanTeam(null);
        setLanFaction(null);
        setLanSlotKey(null);
        if (reason === 'host_left') {
          setLanError({ ar: 'غادر المضيف غرفة اللعب', en: 'Host closed the LAN room' });
        }
      },
      onMatchStart: (payload) => {
        sfx.unlock();
        sfx.horn();
        controlGroupsRef.current = [[], [], [], [], []];
        setLanOpen(false);
        setLanError(null);
        activeCustomMapRef.current = payload.customMap || null;
        const eng = engineRef.current;
        const myFaction: FactionId = payload.faction || payload.team;
        eng.startPvPMatch({
          seed: payload.seed,
          mapType: payload.mapType,
          mapSize: payload.mapSize || 'medium',
          gameMode: payload.gameMode,
          playerCiv: payload.playerCiv,
          enemyCiv: payload.enemyCiv,
          allyCiv: payload.allyCiv,
          enemy2Civ: payload.enemy2Civ,
          lanMode: payload.lanMode || 'pvp',
          aiDifficulty: payload.aiDifficulty || 'normal',
          aiPersonality: payload.aiPersonality || 'balanced',
          matchRules: payload.matchRules || DEFAULT_MATCH_RULES,
          isServer: false,
          localTeam: payload.team,
          localFaction: myFaction,
          customMap: payload.customMap || null,
        });
        const base = eng.getFactionStart(myFaction);
        const offset = payload.team === 'player' ? 2 : -2;
        focusOnTile(base.x + offset, base.y - offset);
        camRef.current.zoom = window.innerWidth < 640 ? 0.78 : 0.96;
        syncHud();
      },
      onState: (state) => {
        const eng = engineRef.current;
        if (!eng.isMultiplayer) return;
        eng.applyNetState(state);
        syncHud();
      },
      onPing: (ms) => {
        setLanPingMs(ms);
      },
      onError: (ar, en) => {
        setLanError({ ar, en });
      },
    });
  }, [focusOnTile, syncHud]);

  useEffect(() => {
    if (lanOpen) {
      lanClientRef.current.connect(playerName);
      fetchLanInfo().then((info) => {
        if (info) setLanInfo(info);
      });
    }
  }, [lanOpen, playerName]);

  useEffect(() => {
    return () => {
      lanClientRef.current.disconnect();
    };
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    focusOnTile(eng.playerStart.x + 3, eng.playerStart.y - 3);
  }, [focusOnTile]);

  // Main simulation + rendering loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    let rotateTimer: number | null = null;
    const handleResize = () => {
      const c = canvasRef.current;
      if (!c) return;
      const { w, h } = getViewportSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      const ctx = c.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const handleOrientationResize = () => {
      handleResize();
      if (rotateTimer !== null) window.clearTimeout(rotateTimer);
      rotateTimer = window.setTimeout(handleResize, 180);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', handleResize);

    const saveCurrentGame = (silent = false) => {
      try {
        localStorage.setItem(SAVE_KEY, engineRef.current.serializeState());
        try {
          localStorage.setItem(SAVE_GROUPS_KEY, JSON.stringify(controlGroupsRef.current));
        } catch {
          // ignore optional groups save error
        }
        setHasSave(true);
        if (!silent) {
          engineRef.current.alert('تم حفظ المعركة بنجاح', 'Battle saved');
          sfx.click();
          syncHud();
        }
      } catch {
        if (!silent) {
          engineRef.current.alert('تعذر الحفظ (ذاكرة المتصفح ممتلئة)', 'Save failed (storage full)');
          syncHud();
        }
      }
    };

    const handleControlGroup = (slot: number, assign: boolean) => {
      const idx = slot - 1;
      const eng = engineRef.current;
      if (idx < 0 || idx > 4) return;
      if (assign) {
        const ids = Array.from(eng.selectedUnitIds);
        controlGroupsRef.current[idx] = ids;
        sfx.select();
        eng.alert(`تم حفظ المجموعة ${slot} (${ids.length})`, `Saved Group ${slot} (${ids.length})`);
        syncHud();
        return;
      }
      const alive = controlGroupsRef.current[idx].filter((id) => Boolean(eng.getUnit(id)));
      controlGroupsRef.current[idx] = alive;
      if (alive.length === 0) return;
      eng.selectedBuildingId = null;
      eng.selectedUnitIds.clear();
      for (const id of alive) eng.selectedUnitIds.add(id);
      const now = performance.now();
      const prev = lastGroupTapRef.current;
      if (prev && prev.slot === slot && now - prev.time < 450) {
        let sx = 0;
        let sy = 0;
        let n = 0;
        for (const id of alive) {
          const u = eng.getUnit(id);
          if (u) {
            sx += u.x;
            sy += u.y;
            n += 1;
          }
        }
        if (n > 0) focusOnTile(sx / n, sy / n);
      }
      lastGroupTapRef.current = { slot, time: now };
      sfx.select();
      syncHud();
    };

    let autoSaveTick = 0;
    const autoSaveCheck = (dt: number) => {
      if (engineRef.current.phase !== 'playing' || engineRef.current.isMultiplayer) return;
      autoSaveTick += dt;
      if (autoSaveTick >= 45) {
        autoSaveTick = 0;
        saveCurrentGame(true);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      const lower = e.key.toLowerCase();
      keysRef.current.add(lower);
      const eng = engineRef.current;
      if (e.key === 'Escape') {
        eng.placingBuilding = null;
        eng.placingWallAttachment = null;
        eng.commandMode = 'none';
        wallDragStartRef.current = null;
        wallDragTilesRef.current = null;
        lineDragRef.current = null;
        dragFormationTileRef.current = null;
        syncHud();
      } else if (e.key === ' ' && eng.phase === 'playing') {
        e.preventDefault();
        const home = eng.getFactionStart(eng.localFaction || eng.localTeam);
        focusOnTile(home.x, home.y);
      } else if (lower === 'h' && eng.phase === 'playing' && eng.lastAlertPos) {
        focusOnTile(eng.lastAlertPos.x, eng.lastAlertPos.y);
        sfx.click();
      } else if (lower === 'x' && eng.phase === 'playing' && eng.selectedUnitIds.size > 0) {
        const hasCombat = Array.from(eng.selectedUnitIds).some((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        });
        if (hasCombat) {
          eng.placingBuilding = null;
          eng.placingWallAttachment = null;
          eng.commandMode = eng.commandMode === 'attack_move' ? 'none' : 'attack_move';
          sfx.click();
          syncHud();
        }
      } else if (lower === 'g' && eng.phase === 'playing') {
        const ids = eng.getArmyUnitIds();
        if (ids.length > 0) {
          eng.selectedBuildingId = null;
          eng.selectedUnitIds.clear();
          for (const id of ids) eng.selectedUnitIds.add(id);
          const first = eng.getUnit(ids[0]);
          if (first) focusOnTile(first.x, first.y);
          sfx.click();
          syncHud();
        }
      } else if (e.key === '.' && eng.phase === 'playing') {
        const idle = eng.getIdleWorkers();
        if (idle.length > 0) {
          const w = idle[idleCycleRef.current % idle.length];
          idleCycleRef.current += 1;
          eng.selectedBuildingId = null;
          eng.selectedUnitIds.clear();
          eng.selectedUnitIds.add(w.id);
          focusOnTile(w.x, w.y);
          sfx.click();
          syncHud();
        }
      } else if (e.key === 'Tab' && eng.phase === 'playing') {
        const list = eng.getProductionBuildings();
        if (list.length > 0) {
          e.preventDefault();
          const b = list[prodCycleRef.current % list.length];
          prodCycleRef.current += 1;
          eng.selectedUnitIds.clear();
          eng.selectedBuildingId = b.id;
          focusOnTile(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5);
          sfx.click();
          syncHud();
        }
      } else if (lower === 'b' && eng.phase === 'playing') {
        const myFaction = eng.localFaction || eng.localTeam;
        const hasWorker = Array.from(eng.selectedUnitIds).some((id) => {
          const u = eng.getUnit(id);
          return u && eng.getEntityFaction(u) === myFaction && u.type === 'worker';
        });
        if (hasWorker) {
          setBuildDrawerSignal((n) => n + 1);
          sfx.click();
        }
      } else if (eng.phase === 'playing' && ['1', '2', '3', '4', '5'].includes(e.key)) {
        const slot = Number(e.key);
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          handleControlGroup(slot, true);
        } else {
          handleControlGroup(slot, false);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const eng = engineRef.current;
      const cam = camRef.current;
      const { w, h } = getViewportSize();

      // Gentle camera pan on title screen
      if (eng.phase === 'title') {
        const midX = (eng.playerStart.x + eng.enemyStart.x) * 0.5 + Math.sin(now * 0.00018) * 10;
        const midY = (eng.playerStart.y + eng.enemyStart.y) * 0.5 + Math.cos(now * 0.00015) * 6;
        const mp = tileToWorld(midX, midY, 1);
        cam.x = mp.x;
        cam.y = mp.y;
        cam.zoom = w < 640 || h <= 540 ? 0.72 : 0.92;
      } else if (eng.phase === 'playing') {
        // Keyboard panning
        const panSpeed = (460 / cam.zoom) * dt;
        const k = keysRef.current;
        if (k.has('w') || k.has('arrowup')) cam.y -= panSpeed;
        if (k.has('s') || k.has('arrowdown')) cam.y += panSpeed;
        if (k.has('a') || k.has('arrowleft')) cam.x -= panSpeed;
        if (k.has('d') || k.has('arrowright')) cam.x += panSpeed;
      }

      // Clamp camera to world bounds
      cam.x = Math.max(-eng.mapSize * 27, Math.min(eng.mapSize * 27, cam.x));
      cam.y = Math.max(0, Math.min(eng.mapSize * TILE_H, cam.y));
      cam.zoom = Math.max(0.45, Math.min(1.85, cam.zoom));

      eng.update(dt * gameSpeedRef.current);
      autoSaveCheck(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderGame(
          ctx,
          eng,
          cam,
          w,
          h,
          hoverTileRef.current,
          dragBoxRef.current,
          wallDragTilesRef.current,
          dragFormationTileRef.current
        );
      }

      const mini = minimapRef.current;
      const mctx = mini?.getContext('2d');
      if (mini && mctx && eng.phase === 'playing' && Math.floor(now / 200) !== Math.floor((now - dt * 1000) / 200)) {
        renderMinimap(mctx, eng, cam, w, h, mini.width);
      }

      hudTick += dt;
      if (hudTick >= 0.14) {
        hudTick = 0;
        syncHud();
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      if (rotateTimer !== null) window.clearTimeout(rotateTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [focusOnTile, syncHud]);

  // === INPUT HELPERS ===
  const getVisibleUnitsOfType = (unit: Unit): number[] => {
    const eng = engineRef.current;
    const cam = camRef.current;
    const { w, h } = getViewportSize();
    const out: number[] = [];
    const myFaction = eng.localFaction || eng.localTeam;
    for (const u of eng.units) {
      if (eng.getEntityFaction(u) !== myFaction || u.garrisonedInId) continue;
      if (unit.generalId ? u.generalId !== unit.generalId : u.type !== unit.type || Boolean(u.generalId)) {
        continue;
      }
      const p = tileToWorld(u.x - 0.5, u.y - 0.5, eng.tiles[Math.floor(u.y)]?.[Math.floor(u.x)]?.elevation ?? 1);
      const sx = (p.x - cam.x) * cam.zoom + w * 0.5;
      const sy = (p.y - cam.y) * cam.zoom + h * 0.5;
      if (sx >= -30 && sx <= w + 30 && sy >= -30 && sy <= h + 30) {
        out.push(u.id);
      }
    }
    return out;
  };

  const findUnitAtScreen = (sx: number, sy: number): Unit | undefined => {
    const eng = engineRef.current;
    const cam = camRef.current;
    const { w, h } = getViewportSize();
    let best: Unit | undefined;
    let bestD = 26;
    for (const u of eng.units) {
      if (u.garrisonedInId) continue;
      if (u.team !== eng.localTeam && eng.getFog(u.x, u.y) < 2) continue;
      const elev = eng.tiles[Math.floor(u.y)]?.[Math.floor(u.x)]?.elevation ?? 1;
      const p = tileToWorld(u.x - 0.5, u.y - 0.5, elev);
      const ux = (p.x - cam.x) * cam.zoom + w * 0.5;
      const uy = (p.y + TILE_H * 0.25 - cam.y) * cam.zoom + h * 0.5;
      const d = Math.hypot(ux - sx, uy - sy);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  };

  const findResourceAtTile = (tx: number, ty: number) => {
    return engineRef.current.resources.find(
      (r) => Math.hypot(r.tileX + 0.5 - tx, r.tileY + 0.5 - ty) < 1.0
    );
  };

  const dispatchAction = {
    move: (unitIds: number[], x: number, y: number, mode: 'move' | 'attack' | 'patrol' | 'defend' = 'move', queue = false) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'move', unitIds, x, y, mode, queue, formation: eng.currentFormation });
        sfx.command();
      } else {
        eng.issueMoveCommand(unitIds, x, y, mode, queue);
      }
    },
    attackMove: (unitIds: number[], x: number, y: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'attack_move', unitIds, x, y, formation: eng.currentFormation });
        sfx.command();
      } else {
        eng.issueAttackMove(unitIds, x, y);
      }
    },
    dragShape: (unitIds: number[], shape: DragShape, x0: number, y0: number, x1: number, y1: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'drag_shape', unitIds, shape, x0, y0, x1, y1 });
        sfx.command();
      } else {
        eng.issueDragShapeMove(unitIds, shape, x0, y0, x1, y1);
      }
    },
    attackTarget: (unitIds: number[], kind: 'unit' | 'building', targetId: number, queue = false) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'attack_target', unitIds, kind, targetId, queue });
        sfx.command();
      } else {
        eng.issueAttackTarget(unitIds, kind, targetId, queue);
      }
    },
    attackGround: (unitIds: number[], x: number, y: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'attack_ground', unitIds, x, y });
        sfx.command();
      } else {
        eng.issueAttackGround(unitIds, x, y);
      }
    },
    convert: (unitIds: number[], targetUnitId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'convert', unitIds, targetUnitId });
        sfx.command();
      } else {
        eng.issueConvertTarget(unitIds, targetUnitId, eng.localTeam);
      }
    },
    gatherResource: (unitIds: number[], nodeId: number, queue = false) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'gather_resource', unitIds, nodeId, queue });
        sfx.command();
      } else {
        eng.issueGatherResource(unitIds, nodeId, queue);
      }
    },
    gatherSheep: (unitIds: number[], sheepId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'gather_sheep', unitIds, sheepId });
        sfx.command();
      } else {
        eng.issueGatherSheep(unitIds, sheepId);
      }
    },
    buildRepair: (unitIds: number[], buildingId: number, queue = false) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'build_repair', unitIds, buildingId, queue });
        sfx.command();
      } else {
        eng.issueBuildRepair(unitIds, buildingId, queue);
      }
    },
    clearWaypoints: (unitIds: number[]) => {
      const eng = engineRef.current;
      if (unitIds.length === 0) return;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'clear_waypoints', unitIds });
        sfx.click();
      } else {
        eng.clearUnitWaypoints(unitIds);
      }
    },
    setAutoRecruit: (buildingId: number, unitType: UnitType | null) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'set_auto_recruit', buildingId, unitType });
        sfx.click();
      } else {
        eng.setBuildingAutoRecruit(eng.localFaction || eng.localTeam, buildingId, unitType);
      }
    },
    hold: (unitIds: number[]) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'hold', unitIds });
        sfx.command();
      } else {
        eng.issueHoldCommand(unitIds);
      }
    },
    protect: (unitIds: number[], buildingId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'protect', unitIds, buildingId });
        sfx.command();
      } else {
        eng.issueProtectBuilding(unitIds, buildingId);
      }
    },
    boardSiege: (unitIds: number[], towerId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'board_siege', unitIds, towerId });
        sfx.command();
      } else {
        eng.issueBoardSiegeTower(unitIds, towerId);
      }
    },
    disembarkSiege: (towerId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'disembark_siege', towerId });
        sfx.horn();
      } else {
        eng.disembarkSiegeTower(towerId, eng.localTeam);
      }
    },
    garrison: (unitIds: number[], buildingId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'garrison', unitIds, buildingId });
        sfx.select();
      } else {
        eng.garrisonUnitsInBuilding(unitIds, buildingId);
      }
    },
    ungarrison: (buildingId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'ungarrison', buildingId });
        sfx.command();
      } else {
        eng.ungarrisonAll(buildingId);
      }
    },
    demolishBuilding: (buildingId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'demolish_building', buildingId });
        eng.selectedBuildingId = null;
        sfx.command();
      } else {
        eng.demolishBuilding(buildingId, eng.localFaction || eng.localTeam);
      }
    },
    killUnits: (unitIds: number[]) => {
      const eng = engineRef.current;
      if (unitIds.length === 0) return;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'kill_units', unitIds });
        sfx.command();
      } else {
        eng.killUnits(unitIds, eng.localFaction || eng.localTeam);
      }
    },
    pincerAttack: (unitIds: number[], x: number, y: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'pincer_attack', unitIds, x, y });
        sfx.horn();
      } else {
        eng.issuePincerAttack(unitIds, x, y, eng.localFaction || eng.localTeam);
      }
    },
    escortUnit: (unitIds: number[], targetUnitId: number) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'escort_unit', unitIds, targetUnitId });
        sfx.command();
      } else {
        eng.issueEscortUnit(unitIds, targetUnitId, eng.localFaction || eng.localTeam);
      }
    },
    startBuild: (buildingType: BuildingType, tileX: number, tileY: number, queue = false): boolean => {
      const eng = engineRef.current;
      const myFaction = eng.localFaction || eng.localTeam;
      if (eng.isMultiplayer) {
        if (!eng.canPlaceBuilding(myFaction, buildingType, tileX, tileY)) {
          eng.alert('لا يمكن البناء في هذا الموقع', 'Cannot build here');
          return false;
        }
        lanClientRef.current.sendCmd({
          type: 'start_build',
          buildingType,
          tileX,
          tileY,
          workerIds: Array.from(eng.selectedUnitIds),
          queue,
        });
        sfx.build();
        return true;
      }
      return eng.startBuild(myFaction, buildingType, tileX, tileY, undefined, queue);
    },
    wallLine: (coords: { x: number; y: number }[]) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({
          type: 'wall_line',
          coords,
          workerIds: Array.from(eng.selectedUnitIds),
        });
        sfx.build();
      } else {
        eng.startBuildWallLine(coords, eng.localFaction || eng.localTeam);
      }
    },
    attachWall: (wallId: number, attachment: WallAttachmentType) => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'attach_wall', wallId, attachment });
        sfx.build();
      } else {
        eng.attachToWall(eng.localFaction || eng.localTeam, wallId, attachment);
      }
    },
    setRally: (buildingId: number, x: number, y: number, resource?: 'food' | 'wood' | 'stone' | 'gold') => {
      const eng = engineRef.current;
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'set_rally', buildingId, x, y, resource });
        sfx.command();
      } else {
        eng.setBuildingRally(buildingId, x, y, resource, eng.localFaction || eng.localTeam);
      }
    },
  };

  const handleRightClickCommand = (sx: number, sy: number, queue = false) => {
    const eng = engineRef.current;
    const myTeam = eng.localTeam;
    const myFaction = eng.localFaction || myTeam;
    if (eng.placingBuilding || eng.placingWallAttachment) {
      eng.placingBuilding = null;
      eng.placingWallAttachment = null;
      wallDragStartRef.current = null;
      wallDragTilesRef.current = null;
      syncHud();
      return;
    }
    const { w: vw, h: vh } = getViewportSize();
    const tile = screenToTile(sx, sy, vw, vh, camRef.current);
    if (eng.selectedUnitIds.size === 0 && eng.selectedBuildingId !== null) {
      const sb = eng.buildings.find((b) => b.id === eng.selectedBuildingId && eng.getEntityFaction(b) === myFaction && b.built);
      if (sb) {
        const hitRes = findResourceAtTile(tile.x, tile.y);
        dispatchAction.setRally(sb.id, tile.x, tile.y, sb.type === 'town_center' && hitRes ? hitRes.resource : undefined);
        syncHud();
      }
      return;
    }
    if (eng.selectedUnitIds.size === 0) return;
    const ids = Array.from(eng.selectedUnitIds);

    const hitUnit = findUnitAtScreen(sx, sy);
    if (hitUnit) {
      if (hitUnit.team !== myTeam) {
        const hasCombat = ids.some((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        });
        if (hasCombat) {
          dispatchAction.attackTarget(ids, 'unit', hitUnit.id, queue);
        } else {
          eng.alert('العمال غير قتاليين ومهمتهم جمع الموارد فقط', 'Workers are non-combat and only gather resources');
        }
        syncHud();
        return;
      } else if (hitUnit.type === 'siege_tower' && hitUnit.team === myTeam) {
        dispatchAction.boardSiege(ids, hitUnit.id);
        syncHud();
        return;
      }
    }

    const hitBuilding = eng.getBuildingAtTile(tile.x, tile.y);
    if (hitBuilding) {
      if (hitBuilding.team !== myTeam) {
        const hasCombat = ids.some((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        });
        if (hasCombat) {
          dispatchAction.attackTarget(ids, 'building', hitBuilding.id, queue);
        } else {
          eng.alert('العمال غير قتاليين ومهمتهم جمع الموارد فقط', 'Workers are non-combat and only gather resources');
        }
        syncHud();
        return;
      } else if (!hitBuilding.built || hitBuilding.hp < hitBuilding.maxHp) {
        dispatchAction.buildRepair(ids, hitBuilding.id, queue);
        syncHud();
        return;
      }
    }

    const hitRes = findResourceAtTile(tile.x, tile.y);
    if (hitRes && ids.some((id) => eng.getUnit(id)?.type === 'worker')) {
      dispatchAction.gatherResource(ids, hitRes.id, queue);
      syncHud();
      return;
    }

    dispatchAction.move(ids, tile.x, tile.y, 'move', queue);
    syncHud();
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    sfx.unlock();
    if (fsPromptNeeded) {
      void requestFullscreenSafe(true);
    }
    const eng = engineRef.current;
    if (eng.phase !== 'playing') return;

    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouchesRef.current.size === 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragBoxRef.current = null;
      lineDragRef.current = null;
      dragFormationTileRef.current = null;
      return;
    }

    if (e.button === 2) {
      if (eng.selectedUnitIds.size > 0 && !eng.placingBuilding && !eng.placingWallAttachment) {
        lineDragRef.current = {
          x0: e.clientX,
          y0: e.clientY,
          x1: e.clientX,
          y1: e.clientY,
          button: 2,
          moved: false,
          id: e.pointerId,
        };
      } else {
        handleRightClickCommand(e.clientX, e.clientY, e.shiftKey || queueModeRef.current);
      }
      return;
    }

    if (e.button === 0 && eng.commandMode === 'drag_line' && eng.selectedUnitIds.size > 0) {
      lineDragRef.current = {
        x0: e.clientX,
        y0: e.clientY,
        x1: e.clientX,
        y1: e.clientY,
        button: 0,
        moved: false,
        id: e.pointerId,
      };
      return;
    }

    pointerDownRef.current = { x: e.clientX, y: e.clientY, button: e.button, moved: false, id: e.pointerId };
    if (eng.placingBuilding === 'wall' && e.button === 0) {
      const { w: vw, h: vh } = getViewportSize();
      const startTile = screenToTile(e.clientX, e.clientY, vw, vh, camRef.current);
      wallDragStartRef.current = { x: Math.floor(startTile.x), y: Math.floor(startTile.y) };
      wallDragTilesRef.current = [{ x: Math.floor(startTile.x), y: Math.floor(startTile.y) }];
      return;
    }
    if (eng.dragSelectMode && e.button === 0 && !eng.placingBuilding && !eng.placingWallAttachment && eng.commandMode === 'none') {
      dragBoxRef.current = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { w: vw, h: vh } = getViewportSize();
    hoverTileRef.current = screenToTile(e.clientX, e.clientY, vw, vh, camRef.current);

    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom centered around pinch midpoint
    if (activeTouchesRef.current.size === 2 && pinchDistRef.current) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const prevZoom = camRef.current.zoom;
      const factor = dist / pinchDistRef.current;
      const nextZoom = Math.max(0.45, Math.min(1.85, prevZoom * factor));
      // Keep world point under pinch midpoint anchored smoothly
      const w = vw;
      const h = vh;
      const worldMidX = (midX - w * 0.5) / prevZoom + camRef.current.x;
      const worldMidY = (midY - h * 0.5) / prevZoom + camRef.current.y;
      camRef.current.zoom = nextZoom;
      camRef.current.x = worldMidX - (midX - w * 0.5) / nextZoom;
      camRef.current.y = worldMidY - (midY - h * 0.5) / nextZoom;
      if (pinchMidRef.current) {
        camRef.current.x -= (midX - pinchMidRef.current.x) / nextZoom;
        camRef.current.y -= (midY - pinchMidRef.current.y) / nextZoom;
      }
      pinchDistRef.current = dist;
      pinchMidRef.current = { x: midX, y: midY };
      return;
    }

    if (lineDragRef.current && lineDragRef.current.id === e.pointerId) {
      const ld = lineDragRef.current;
      ld.x1 = e.clientX;
      ld.y1 = e.clientY;
      if (Math.hypot(ld.x1 - ld.x0, ld.y1 - ld.y0) > 14) {
        ld.moved = true;
        const eng = engineRef.current;
        const t0 = screenToTile(ld.x0, ld.y0, vw, vh, camRef.current);
        const t1 = screenToTile(ld.x1, ld.y1, vw, vh, camRef.current);
        const combatCount = Array.from(eng.selectedUnitIds).filter((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        }).length;
        dragFormationTileRef.current = {
          x0: t0.x,
          y0: t0.y,
          x1: t1.x,
          y1: t1.y,
          count: Math.max(1, combatCount || eng.selectedUnitIds.size),
          shape: eng.dragShape,
        };
      }
      return;
    }

    const pd = pointerDownRef.current;
    if (!pd || pd.id !== e.pointerId) return;

    const dx = e.clientX - pd.x;
    const dy = e.clientY - pd.y;
    if (Math.hypot(dx, dy) > 6) pd.moved = true;

    const eng = engineRef.current;
    if (wallDragStartRef.current && eng.placingBuilding === 'wall') {
      const curTile = hoverTileRef.current;
      if (curTile) {
        wallDragTilesRef.current = eng.computeWallLine(
          wallDragStartRef.current.x,
          wallDragStartRef.current.y,
          curTile.x,
          curTile.y
        );
      }
      return;
    }
    if (dragBoxRef.current) {
      dragBoxRef.current.x1 = e.clientX;
      dragBoxRef.current.y1 = e.clientY;
    } else if (pd.moved && (pd.button === 1 || (!eng.dragSelectMode && !eng.placingBuilding && !eng.placingWallAttachment))) {
      // Pan camera smoothly when drag-select is OFF (perfect for mobile!)
      camRef.current.x -= dx / camRef.current.zoom;
      camRef.current.y -= dy / camRef.current.zoom;
      pd.x = e.clientX;
      pd.y = e.clientY;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchDistRef.current = null;
      pinchMidRef.current = null;
    }

    const eng = engineRef.current;
    const { w: vw, h: vh } = getViewportSize();

    if (lineDragRef.current && lineDragRef.current.id === e.pointerId) {
      const ld = lineDragRef.current;
      lineDragRef.current = null;
      dragFormationTileRef.current = null;
      if (ld.moved && eng.phase === 'playing' && eng.selectedUnitIds.size > 0) {
        const t0 = screenToTile(ld.x0, ld.y0, vw, vh, camRef.current);
        const t1 = screenToTile(ld.x1, ld.y1, vw, vh, camRef.current);
        dispatchAction.dragShape(Array.from(eng.selectedUnitIds), eng.dragShape, t0.x, t0.y, t1.x, t1.y);
        if (eng.commandMode === 'drag_line') eng.commandMode = 'none';
        syncHud();
      } else if (ld.button === 2) {
        handleRightClickCommand(e.clientX, e.clientY, e.shiftKey || queueModeRef.current);
      } else if (eng.phase === 'playing' && eng.selectedUnitIds.size > 0) {
        const tile = screenToTile(e.clientX, e.clientY, vw, vh, camRef.current);
        dispatchAction.move(Array.from(eng.selectedUnitIds), tile.x, tile.y, 'move', e.shiftKey || queueModeRef.current);
        eng.commandMode = 'none';
        syncHud();
      }
      return;
    }

    const pd = pointerDownRef.current;
    pointerDownRef.current = null;

    // Complete wall drag-build line
    if (wallDragStartRef.current && wallDragTilesRef.current && eng.placingBuilding === 'wall') {
      const line = wallDragTilesRef.current;
      wallDragStartRef.current = null;
      wallDragTilesRef.current = null;
      dispatchAction.wallLine(line);
      syncHud();
      return;
    }

    // Complete drag-box selection
    if (dragBoxRef.current) {
      const box = dragBoxRef.current;
      dragBoxRef.current = null;
      const minX = Math.min(box.x0, box.x1);
      const maxX = Math.max(box.x0, box.x1);
      const minY = Math.min(box.y0, box.y1);
      const maxY = Math.max(box.y0, box.y1);
      if (maxX - minX > 12 || maxY - minY > 12) {
        const w = vw;
        const h = vh;
        const cam = camRef.current;
        eng.selectedBuildingId = null;
        eng.selectedUnitIds.clear();
        const pad = 12;
        const boxFaction = eng.localFaction || eng.localTeam;
        for (const u of eng.units) {
          if (eng.getEntityFaction(u) !== boxFaction || u.garrisonedInId) continue;
          const elev = eng.tiles[Math.floor(u.y)]?.[Math.floor(u.x)]?.elevation ?? 1;
          const p = tileToWorld(u.x - 0.5, u.y - 0.5, elev);
          const sx = (p.x - cam.x) * cam.zoom + w * 0.5;
          const sy = (p.y + TILE_H * 0.25 - cam.y) * cam.zoom + h * 0.5;
          if (sx >= minX - pad && sx <= maxX + pad && sy >= minY - pad && sy <= maxY + pad) {
            eng.selectedUnitIds.add(u.id);
          }
        }
        syncHud();
        return;
      }
    }

    if (!pd || pd.moved || pd.button !== 0 || eng.phase !== 'playing') return;

    const myTeam = eng.localTeam;
    const myFaction = eng.localFaction || myTeam;
    const tile = screenToTile(e.clientX, e.clientY, vw, vh, camRef.current);

    // 1. Building placement
    if (eng.placingBuilding) {
      const placed = dispatchAction.startBuild(eng.placingBuilding, tile.x, tile.y, e.shiftKey || queueModeRef.current);
      // Keep wall mode active so players can easily lay continuous connected walls!
      if (placed && eng.placingBuilding !== 'wall' && !(e.shiftKey || queueModeRef.current)) {
        eng.placingBuilding = null;
      }
      syncHud();
      return;
    }

    // 2. Wall Attachment placement directly ON a wall segment
    if (eng.placingWallAttachment) {
      const wall = eng.getBuildingAtTile(tile.x, tile.y);
      if (wall && wall.type === 'wall' && eng.getEntityFaction(wall) === myFaction) {
        dispatchAction.attachWall(wall.id, eng.placingWallAttachment);
        eng.selectedBuildingId = wall.id;
        eng.selectedUnitIds.clear();
        eng.placingWallAttachment = null;
      } else {
        eng.alert('اختر قطعة سور حجرية لتركيب الملحق عليها', 'Click directly on a stone wall segment');
      }
      syncHud();
      return;
    }

    // 2b. Set building rally point (with smart TC resource auto-gather)
    if (eng.commandMode === 'set_rally' && eng.selectedBuildingId !== null) {
      const sb = eng.buildings.find((b) => b.id === eng.selectedBuildingId);
      const hitRes = sb?.type === 'town_center' ? findResourceAtTile(tile.x, tile.y) : undefined;
      dispatchAction.setRally(eng.selectedBuildingId, tile.x, tile.y, hitRes?.resource);
      eng.commandMode = 'none';
      syncHud();
      return;
    }

    // 2c. Ally Ping command (works with or without unit selection)
    if (eng.commandMode === 'ally_ping') {
      if (eng.isMultiplayer) {
        lanClientRef.current.sendCmd({ type: 'ally_ping', x: tile.x, y: tile.y });
        sfx.horn();
      } else {
        eng.pingAlly(tile.x, tile.y);
      }
      eng.commandMode = 'none';
      syncHud();
      return;
    }

    // 3. Explicit army command mode (mobile-friendly!)
    if (eng.commandMode !== 'none' && eng.selectedUnitIds.size > 0) {
      const ids = Array.from(eng.selectedUnitIds);
      const mode = eng.commandMode;
      const hasCombat = ids.some((id) => {
        const u = eng.getUnit(id);
        return u && u.type !== 'worker';
      });
      const isQueue = e.shiftKey || queueModeRef.current;
      if (mode === 'move') {
        dispatchAction.move(ids, tile.x, tile.y, 'move', isQueue);
      } else if (mode === 'garrison') {
        const b = eng.getBuildingAtTile(tile.x, tile.y);
        if (b && b.team === myTeam) {
          dispatchAction.garrison(ids, b.id);
        } else {
          eng.alert('اختر مبنى دفاعياً أو مركز المدينة للتحصّن', 'Tap a friendly Tower, Keep, or Town Center');
        }
      } else if (mode === 'attack_ground') {
        dispatchAction.attackGround(ids, tile.x, tile.y);
      } else if (mode === 'convert') {
        const u = findUnitAtScreen(e.clientX, e.clientY);
        if (u && u.team !== myTeam) dispatchAction.convert(ids, u.id);
        else eng.alert('اضغط على جندي معادٍ لتحويله', 'Tap an enemy unit to convert');
      } else if (
        !hasCombat &&
        (mode === 'defend' ||
          mode === 'patrol' ||
          mode === 'protect' ||
          mode === 'attack' ||
          mode === 'attack_move' ||
          mode === 'board_siege' ||
          mode === 'pincer' ||
          mode === 'escort')
      ) {
        eng.alert('العمال غير قتاليين ومهمتهم جمع الموارد فقط', 'Workers are non-combat and only gather resources');
      } else if (mode === 'pincer') {
        dispatchAction.pincerAttack(ids, tile.x, tile.y);
      } else if (mode === 'escort') {
        const u = findUnitAtScreen(e.clientX, e.clientY);
        if (u && u.team === myTeam) {
          dispatchAction.escortUnit(ids, u.id);
        } else {
          eng.alert('اضغط على وحدة صديقة لمرافقتها وحمايتها', 'Tap a friendly unit to escort');
        }
      } else if (mode === 'defend') {
        dispatchAction.move(ids, tile.x, tile.y, 'defend', isQueue);
      } else if (mode === 'patrol') {
        dispatchAction.move(ids, tile.x, tile.y, 'patrol');
      } else if (mode === 'protect') {
        const b = eng.getBuildingAtTile(tile.x, tile.y);
        if (b && b.team === myTeam) {
          dispatchAction.protect(ids, b.id);
        } else {
          eng.alert('اختر مبنى تابعاً لك لحمايته', 'Select one of your buildings to protect');
        }
      } else if (mode === 'attack_move') {
        dispatchAction.attackMove(ids, tile.x, tile.y);
      } else if (mode === 'attack') {
        const u = findUnitAtScreen(e.clientX, e.clientY);
        const b = eng.getBuildingAtTile(tile.x, tile.y);
        if (u && u.team !== myTeam) dispatchAction.attackTarget(ids, 'unit', u.id, isQueue);
        else if (b && b.team !== myTeam) dispatchAction.attackTarget(ids, 'building', b.id, isQueue);
        else dispatchAction.move(ids, tile.x, tile.y, 'attack', isQueue);
      } else if (mode === 'board_siege') {
        const u = findUnitAtScreen(e.clientX, e.clientY);
        if (u && u.team === myTeam && u.type === 'siege_tower') {
          dispatchAction.boardSiege(ids, u.id);
        } else {
          eng.alert('اضغط على برج حصار صديق', 'Tap a friendly Siege Tower');
        }
      }
      eng.commandMode = 'none';
      syncHud();
      return;
    }

    // 4. Unit Selection + Double-click same-type / Double-click additive selection!
    const hitUnit = findUnitAtScreen(e.clientX, e.clientY);
    if (hitUnit) {
      if (eng.getEntityFaction(hitUnit) === myFaction) {
        const now = performance.now();
        const unitKey = hitUnit.generalId ? `g:${hitUnit.generalId}` : hitUnit.type;
        const prev = lastTapRef.current;
        const isDouble = prev && now - prev.time < 360 && prev.unitKey === unitKey;

        if (isDouble) {
          const visibleIds = getVisibleUnitsOfType(hitUnit);
          if (hitUnit.type === 'worker') {
            eng.selectedUnitIds.clear();
          } else {
            for (const sid of Array.from(eng.selectedUnitIds)) {
              const su = eng.getUnit(sid);
              if (!su || su.type === 'worker') eng.selectedUnitIds.delete(sid);
            }
            let hasDifferentCombatType = false;
            for (const sid of eng.selectedUnitIds) {
              const su = eng.getUnit(sid);
              if (su) {
                const sk = su.generalId ? `g:${su.generalId}` : su.type;
                if (sk !== unitKey) {
                  hasDifferentCombatType = true;
                  break;
                }
              }
            }
            if (!hasDifferentCombatType) {
              eng.selectedUnitIds.clear();
            }
          }
          eng.selectedBuildingId = null;
          for (const vid of visibleIds) eng.selectedUnitIds.add(vid);
          lastTapRef.current = null;
          sfx.click();
        } else {
          eng.selectedBuildingId = null;
          eng.selectedUnitIds.clear();
          eng.selectedUnitIds.add(hitUnit.id);
          lastTapRef.current = { time: now, unitId: hitUnit.id, unitKey };
          sfx.click();
        }
        syncHud();
        return;
      } else if (eng.selectedUnitIds.size > 0) {
        const ids = Array.from(eng.selectedUnitIds);
        const hasCombat = ids.some((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        });
        if (hasCombat) {
          dispatchAction.attackTarget(ids, 'unit', hitUnit.id, e.shiftKey || queueModeRef.current);
        } else {
          eng.alert('العمال غير قتاليين ومهمتهم جمع الموارد فقط', 'Workers are non-combat and only gather resources');
        }
        syncHud();
        return;
      }
    }

    // 5. Building Selection (or attack enemy building if combat units selected)
    const hitBuilding = eng.getBuildingAtTile(tile.x, tile.y);
    if (hitBuilding) {
      if (hitBuilding.team !== myTeam && eng.selectedUnitIds.size > 0) {
        const ids = Array.from(eng.selectedUnitIds);
        const hasCombat = ids.some((id) => {
          const u = eng.getUnit(id);
          return u && u.type !== 'worker';
        });
        if (hasCombat) {
          dispatchAction.attackTarget(ids, 'building', hitBuilding.id, e.shiftKey || queueModeRef.current);
        } else {
          eng.alert('العمال غير قتاليين ومهمتهم جمع الموارد فقط', 'Workers are non-combat and only gather resources');
        }
      } else {
        eng.selectedUnitIds.clear();
        eng.selectedBuildingId = hitBuilding.id;
        sfx.click();
      }
      syncHud();
      return;
    }

    // 6. Quick tap owned Sheep or resource node with workers selected -> gather!
    const hasWorkerSel = eng.selectedUnitIds.size > 0 && Array.from(eng.selectedUnitIds).some((id) => eng.getUnit(id)?.type === 'worker');
    if (hasWorkerSel) {
      const hitSheep = eng.sheep.find((s) => s.food > 0 && Math.hypot(s.x - tile.x, s.y - tile.y) <= 1.25);
      if (hitSheep) {
        dispatchAction.gatherSheep(Array.from(eng.selectedUnitIds), hitSheep.id);
        syncHud();
        return;
      }
      const hitRes = findResourceAtTile(tile.x, tile.y);
      if (hitRes) {
        dispatchAction.gatherResource(Array.from(eng.selectedUnitIds), hitRes.id, e.shiftKey || queueModeRef.current);
        syncHud();
        return;
      }
    }

    // 7. Tap empty ground: move selected units directly (Shift+Click or Queue mode chains waypoints!)
    if (eng.selectedUnitIds.size > 0) {
      dispatchAction.move(Array.from(eng.selectedUnitIds), tile.x, tile.y, 'move', e.shiftKey || queueModeRef.current);
      syncHud();
      return;
    }

    eng.selectedBuildingId = null;
    syncHud();
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    camRef.current.zoom = Math.max(0.45, Math.min(1.85, camRef.current.zoom * factor));
  };

  const handleMinimapClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    focusOnTile(rx * engineRef.current.mapSize, ry * engineRef.current.mapSize);
  };

  const handleSaveGame = () => {
    try {
      localStorage.setItem(SAVE_KEY, engineRef.current.serializeState());
      try {
        localStorage.setItem(SAVE_GROUPS_KEY, JSON.stringify(controlGroupsRef.current));
      } catch {
        // ignore optional groups save error
      }
      setHasSave(true);
      engineRef.current.alert('تم حفظ المعركة بنجاح', 'Battle saved');
      sfx.click();
      syncHud();
    } catch {
      engineRef.current.alert('تعذر الحفظ (ذاكرة المتصفح ممتلئة)', 'Save failed (storage full)');
      syncHud();
    }
  };

  const handleLoadGame = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      sfx.unlock();
      if (engineRef.current.loadState(raw)) {
        let restoredGroups: number[][] = [[], [], [], [], []];
        try {
          const gRaw = JSON.parse(localStorage.getItem(SAVE_GROUPS_KEY) || 'null');
          if (Array.isArray(gRaw) && gRaw.length === 5) {
            restoredGroups = gRaw.map((grp) =>
              Array.isArray(grp)
                ? grp.filter((id): id is number => typeof id === 'number' && Boolean(engineRef.current.getUnit(id)))
                : []
            );
          }
        } catch {
          restoredGroups = [[], [], [], [], []];
        }
        controlGroupsRef.current = restoredGroups;
        focusOnTile(engineRef.current.playerStart.x + 2, engineRef.current.playerStart.y - 2);
        sfx.horn();
        syncHud();
      } else {
        setHasSave(false);
      }
    } catch {
      setHasSave(false);
    }
  };

  const handleControlGroupClick = (slot: number, assign: boolean) => {
    const idx = slot - 1;
    const eng = engineRef.current;
    if (idx < 0 || idx > 4) return;
    if (assign) {
      const ids = Array.from(eng.selectedUnitIds);
      controlGroupsRef.current[idx] = ids;
      sfx.select();
      eng.alert(`تم حفظ المجموعة ${slot} (${ids.length})`, `Saved Group ${slot} (${ids.length})`);
      syncHud();
      return;
    }
    const alive = controlGroupsRef.current[idx].filter((id) => Boolean(eng.getUnit(id)));
    controlGroupsRef.current[idx] = alive;
    if (alive.length === 0) return;
    eng.selectedBuildingId = null;
    eng.selectedUnitIds.clear();
    for (const id of alive) eng.selectedUnitIds.add(id);
    const now = performance.now();
    const prev = lastGroupTapRef.current;
    if (prev && prev.slot === slot && now - prev.time < 450) {
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (const id of alive) {
        const u = eng.getUnit(id);
        if (u) {
          sx += u.x;
          sy += u.y;
          n += 1;
        }
      }
      if (n > 0) focusOnTile(sx / n, sy / n);
    }
    lastGroupTapRef.current = { slot, time: now };
    sfx.select();
    syncHud();
  };

  const startNewGame = (
    diff: Difficulty = difficulty,
    mode: GameMode = gameMode,
    agg: AIAggression = aiAggression,
    pCiv: CivId = playerCiv,
    eCiv: CivId = enemyCiv,
    chapId: CampaignId = campaignChapter,
    mType: MapType = mapType,
    mFmt: MatchFormat = matchFormat,
    customMapOverride?: CustomMapData | null,
    mSize: MapSize = mapSize,
    rules: MatchRules = matchRules,
    personality: AIPersonality = aiPersonality
  ) => {
    sfx.unlock();
    sfx.horn();
    controlGroupsRef.current = [[], [], [], [], []];
    const resolvedCustom =
      mode === 'campaign'
        ? null
        : customMapOverride !== undefined
        ? customMapOverride
        : selectedCustomMapId
        ? savedCustomMaps.find((m) => m.id === selectedCustomMapId) || null
        : null;
    activeCustomMapRef.current = resolvedCustom;
    engineRef.current.reset(
      diff,
      true,
      mode,
      agg,
      pCiv,
      eCiv,
      mode === 'campaign' ? chapId : null,
      mType,
      mFmt,
      undefined,
      resolvedCustom,
      undefined,
      mSize,
      rules,
      personality
    );
    focusOnTile(engineRef.current.playerStart.x + 2, engineRef.current.playerStart.y - 2);
    camRef.current.zoom = window.innerWidth < 640 ? 0.78 : 0.96;
    syncHud();
  };

  const isAr = lang === 'ar';
  const getTrackChapters = (track: CampaignTrackId) =>
    track === 'islamic_caliphate'
      ? ISLAMIC_CALIPHATE_CHAPTERS
      : track === 'ottoman'
      ? OTTOMAN_CHAPTERS
      : CAMPAIGN_CHAPTERS;
  const activeTrackChapters = getTrackChapters(campaignTrack);
  const activeChapterDef =
    activeTrackChapters.find((c) => c.id === campaignChapter) || activeTrackChapters[0];
  const selectCampaignTrack = (track: CampaignTrackId) => {
    setCampaignTrack(track);
    const list = getTrackChapters(track);
    if (!list.some((c) => c.id === campaignChapter)) {
      const unlockedList = list.filter(
        (c) => c.id === 1 || c.id === 101 || c.id === 201 || completedChapters.includes(c.id - 1)
      );
      const next = unlockedList[unlockedList.length - 1] || list[0];
      setCampaignChapter(next.id);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#141210]" onContextMenu={(e) => e.preventDefault()}>
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onWheel={handleWheel}
        className="block w-full h-full touch-none"
      />

      {/* === TITLE & MATCH SETUP SCREEN (COMPACT TABBED, NO LONG SCROLL) === */}
      {hud.phase === 'title' && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-t from-black/82 via-black/48 to-black/62 p-2 sm:p-4 setup-modal-wrap"
        >
          <div className="w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-2xl bg-[#161310]/94 backdrop-blur-md border border-[#d4a94d]/48 shadow-2xl overflow-hidden setup-modal-shell">
            {/* Compact Header Bar */}
            <header className="shrink-0 flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 border-b border-white/10 bg-[#1d1814]/80 setup-modal-header">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-6 h-6 text-[#d4a94d] shrink-0" />
                <div className="min-w-0 text-start">
                  <h1 className={`text-lg sm:text-xl font-bold text-[#f7f0e3] leading-tight truncate ${isAr ? 'font-display-ar' : 'font-display-en'}`}>
                    {isAr ? 'التاج والحصن' : 'Crown & Bastion'}
                  </h1>
                  <p className="hidden sm:block text-[10.5px] text-[#a8a29e] truncate leading-tight">
                    {isAr
                      ? '14 حضارة · 26 مبنى · 31 وحدة · 8 قادة · 3 حملات قصصية'
                      : '14 Civs · 26 Buildings · 31 Units · 8 Generals · 3 Campaigns'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setAutoFullscreenRotate((v) => !v)}
                  className={`flex items-center gap-1 px-2 py-1.5 rounded-md text-[10.5px] font-semibold transition-colors border ${
                    autoFullscreenRotate
                      ? 'bg-amber-950/75 text-amber-200 border-amber-400/40'
                      : 'bg-[#26211c] text-[#a8a29e] border-white/10 hover:text-[#f3ece0]'
                  }`}
                  title={isAr ? 'ملء الشاشة تلقائياً عند تدوير الهاتف' : 'Auto fullscreen on screen rotation'}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'تدوير تلقائي' : 'Rotate FS'}</span>
                </button>
                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 rounded-md bg-[#26211c] border border-white/10 text-[#e7e5e4] hover:bg-[#352e27]"
                  title={isFullscreen ? (isAr ? 'إنهاء ملء الشاشة' : 'Exit Fullscreen') : (isAr ? 'ملء الشاشة' : 'Fullscreen')}
                  aria-label="Fullscreen"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                  className="px-2.5 py-1.5 rounded-md bg-[#26211c] border border-[#d4a94d]/30 text-[11px] text-[#d4a94d] font-bold hover:bg-[#352e27] whitespace-nowrap"
                >
                  {lang === 'ar' ? 'EN' : 'AR'}
                </button>
              </div>
            </header>

            {/* Mode Switcher Bar */}
            <div className="shrink-0 px-3.5 sm:px-5 pt-2.5 pb-1.5 setup-modal-modebar">
              <div className="grid grid-cols-4 gap-1 p-1 bg-black/40 border border-white/10 rounded-lg">
                {(['classic', 'survival', 'conquest', 'campaign'] as GameMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setGameMode(m);
                      sfx.click();
                    }}
                    className={`py-1.5 px-2 rounded-md text-[11.5px] font-bold transition-colors whitespace-nowrap ${
                      gameMode === m
                        ? 'bg-[#d4a94d] text-[#141210]'
                        : 'text-[#cbd5e1] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {m === 'classic'
                      ? isAr ? 'كلاسيكي' : 'Classic'
                      : m === 'survival'
                      ? isAr ? 'موجات' : 'Survival'
                      : m === 'conquest'
                      ? isAr ? 'سيطرة' : 'Conquest'
                      : isAr ? 'حملة' : 'Campaign'}
                  </button>
                ))}
              </div>
            </div>

            {gameMode === 'campaign' ? (
              /* === STORY CAMPAIGN SELECTOR (FIXED SPLIT LAYOUT) === */
              <div className="flex-1 min-h-0 flex flex-col px-3.5 sm:px-5 py-1.5 gap-2 text-start overflow-hidden">
                <div className="shrink-0 grid grid-cols-3 gap-1 p-1 bg-black/40 rounded-lg border border-white/10">
                  <button
                    onClick={() => selectCampaignTrack('world')}
                    className={`py-1.5 px-1.5 rounded-md text-[10.5px] sm:text-[11px] font-bold transition-colors truncate ${
                      campaignTrack === 'world'
                        ? 'bg-[#d4a94d] text-[#141210]'
                        : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {isAr ? 'العالمية (15)' : 'World (15)'}
                  </button>
                  <button
                    onClick={() => selectCampaignTrack('ottoman')}
                    className={`py-1.5 px-1.5 rounded-md text-[10.5px] sm:text-[11px] font-bold transition-colors truncate ${
                      campaignTrack === 'ottoman'
                        ? 'bg-[#b91c1c] text-white border border-[#facc15]/45'
                        : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {isAr ? 'العثمانية (30)' : 'Ottoman (30)'}
                  </button>
                  <button
                    onClick={() => selectCampaignTrack('islamic_caliphate')}
                    className={`py-1.5 px-1.5 rounded-md text-[10.5px] sm:text-[11px] font-bold transition-colors truncate ${
                      campaignTrack === 'islamic_caliphate'
                        ? 'bg-emerald-700 text-amber-100 border border-[#facc15]/55'
                        : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {isAr ? 'الفتوحات (30)' : 'Conquests (30)'}
                  </button>
                </div>

                <div className="shrink-0 flex items-center justify-between text-[10.5px] font-semibold text-[#a8a29e] px-0.5">
                  <span className="truncate">
                    {campaignTrack === 'islamic_caliphate'
                      ? isAr ? 'ملحمة الأمويين والعباسيين (30 فصلاً)' : 'Umayyad & Abbasid Conquests (30 Ch.)'
                      : campaignTrack === 'ottoman'
                      ? isAr ? 'ملحمة الحروب العثمانية (30 فصلاً)' : 'Ottoman Wars Saga (30 Ch.)'
                      : isAr ? 'الحملة العالمية المتتالية (15 فصلاً)' : 'World Saga (15 Ch.)'}
                  </span>
                  <span className="tabular-nums text-[#d4a94d] shrink-0">
                    {activeTrackChapters.filter((c) => completedChapters.includes(c.id)).length}/{activeTrackChapters.length}
                  </span>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-5 gap-2 overflow-hidden">
                  <div className="sm:col-span-3 flex flex-col gap-1 max-h-[195px] sm:max-h-[295px] overflow-y-auto hud-scroll pe-1">
                    {activeTrackChapters.map((ch) => {
                      const unlocked =
                        ch.id === 1 ||
                        ch.id === 101 ||
                        ch.id === 201 ||
                        completedChapters.includes((ch.id - 1) as CampaignId);
                      const done = completedChapters.includes(ch.id);
                      const active = activeChapterDef.id === ch.id;
                      const chCiv = CIVILIZATIONS[ch.civId];
                      const chEnemy = CIVILIZATIONS[ch.enemyCivId];
                      return (
                        <button
                          key={ch.id}
                          disabled={!unlocked}
                          onClick={() => setCampaignChapter(ch.id)}
                          className={`w-full text-start px-2.5 py-2 rounded-lg border transition-colors ${
                            !unlocked
                              ? 'bg-black/25 border-white/5 opacity-50 cursor-not-allowed'
                              : active
                              ? 'bg-[#2a2219] border-[#d4a94d]'
                              : 'bg-black/35 border-white/10 hover:border-[#d4a94d]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {done ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : !unlocked ? (
                                <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              ) : (
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: chCiv.accent }}
                                />
                              )}
                              <span className="text-[11.5px] font-bold text-[#f7f0e3] truncate">{ch.title[lang]}</span>
                            </div>
                            <span className="text-[9.5px] font-semibold text-[#cbd5e1] whitespace-nowrap shrink-0">
                              {chCiv.name[lang]} · {chEnemy.name[lang]}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#a8a29e] mt-0.5 truncate">{ch.subtitle[lang]}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="sm:col-span-2 p-2.5 rounded-lg bg-black/40 border border-[#d4a94d]/28 flex flex-col gap-2 overflow-y-auto hud-scroll max-h-[160px] sm:max-h-[295px]">
                    <div>
                      <div className="text-xs font-bold text-[#fde68a]">{activeChapterDef.title[lang]}</div>
                      <div className="text-[10.5px] text-[#f5e7c6] leading-relaxed mt-1">
                        {activeChapterDef.storyPrologue[lang]}
                      </div>
                    </div>
                    {activeChapterDef.openingDialogue && activeChapterDef.openingDialogue[0] && (
                      <div className="text-[10px] text-[#fde68a]/90 bg-white/5 rounded px-2 py-1.5 leading-relaxed">
                        <span className="font-bold">{activeChapterDef.openingDialogue[0].speaker[lang]}: </span>
                        <span className="text-[#e7e5e4]">{activeChapterDef.openingDialogue[0].text[lang]}</span>
                      </div>
                    )}
                    <div className="text-[10.5px] text-[#cbd5e1] leading-relaxed pt-1.5 border-t border-white/10 mt-auto">
                      <span className="font-bold text-[#d4a94d] me-1">{isAr ? 'المهمة:' : 'Mission:'}</span>
                      {activeChapterDef.brief[lang]}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* === SKIRMISH / SURVIVAL / CONQUEST TABBED SETUP (ZERO LONG SCROLL) === */
              <div className="flex-1 min-h-0 flex flex-col px-3.5 sm:px-5 pt-1 pb-2 gap-2 text-start overflow-hidden">
                {/* Compact Live Summary Strip (tap any item to jump to its tab) */}
                <div className="shrink-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-[#cbd5e1] px-2 py-1.5 rounded-lg bg-black/30 border border-white/10 tabular-nums">
                  <button
                    type="button"
                    onClick={() => setSetupTab('civs')}
                    className="flex items-center gap-1 hover:text-[#fde68a] transition-colors"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CIVILIZATIONS[playerCiv].accent }} />
                    <span className="font-bold text-[#f7f0e3]">{CIVILIZATIONS[playerCiv].name[lang]}</span>
                    <span className="text-[#8f887f]">{isAr ? 'ضد' : 'vs'}</span>
                    <span className="font-semibold text-[#e7e5e4]">{CIVILIZATIONS[enemyCiv].name[lang]}</span>
                  </button>
                  <span className="text-white/20">·</span>
                  <button
                    type="button"
                    onClick={() => setSetupTab('map')}
                    className="hover:text-[#fde68a] transition-colors"
                  >
                    {selectedCustomMapId
                      ? savedCustomMaps.find((cm) => cm.id === selectedCustomMapId)?.name || (isAr ? 'مخصصة' : 'Custom')
                      : `${MAP_SIZES.find((s) => s.id === mapSize)?.tiles}×${MAP_SIZES.find((s) => s.id === mapSize)?.tiles} · ${MAP_TYPES.find((m) => m.id === mapType)?.name[lang]}`}
                  </button>
                  <span className="text-white/20">·</span>
                  <button
                    type="button"
                    onClick={() => setSetupTab('rules')}
                    className="text-[#fde68a] font-semibold hover:underline"
                  >
                    {STARTING_ERA_PRESETS.find((e) => e.id === matchRules.startingEra)?.name[lang]} ·{' '}
                    {matchRules.popCap} {isAr ? 'سكان' : 'Pop'}
                  </button>
                  <span className="text-white/20">·</span>
                  <button
                    type="button"
                    onClick={() => setSetupTab('ai')}
                    className="hover:text-[#fde68a] transition-colors"
                  >
                    {difficulty === 'easy'
                      ? isAr ? 'سهل' : 'Easy'
                      : difficulty === 'normal'
                      ? isAr ? 'متوسط' : 'Norm'
                      : isAr ? 'صعب' : 'Hard'}{' '}
                    {gameMode !== 'survival' ? `· ${matchFormat}` : ''}
                  </button>
                </div>

                {/* 4 Instant Setup Tabs */}
                <div className="shrink-0 grid grid-cols-4 gap-1">
                  {(
                    [
                      ['civs', isAr ? 'الحضارات' : 'Civs', Shield],
                      ['map', isAr ? 'الخريطة' : 'Map', MapIcon],
                      ['rules', isAr ? 'القواعد' : 'Rules', SlidersHorizontal],
                      ['ai', isAr ? 'الخصم' : 'AI', Swords],
                    ] as ['civs' | 'map' | 'rules' | 'ai', string, React.ComponentType<{ className?: string }>][]
                  ).map(([tid, label, IconComp]) => {
                    const active = setupTab === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => {
                          setSetupTab(tid);
                          sfx.click();
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-[11.5px] font-bold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#2c241b] border-[#d4a94d] text-[#fde68a]'
                            : 'bg-[#1d1915] border-white/10 text-[#a8a29e] hover:text-[#f3ece0] hover:border-white/25'
                        }`}
                      >
                        <IconComp className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Tab Content Area */}
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-y-auto hud-scroll">
                  {setupTab === 'civs' && (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {CIV_LIST.map((cid) => {
                          const civ = CIVILIZATIONS[cid];
                          const selected = playerCiv === cid;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                setPlayerCiv(cid);
                                if (enemyCiv === cid) {
                                  const alt = CIV_LIST.find((x) => x !== cid) || 'byzantine';
                                  setEnemyCiv(alt);
                                }
                                sfx.click();
                              }}
                              className={`px-2 py-2 rounded-lg border text-start transition-colors ${
                                selected
                                  ? 'bg-[#2c2319] border-[#d4a94d]'
                                  : 'bg-black/35 border-white/10 hover:border-white/30'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: civ.accent }} />
                                <span className="text-[11px] font-bold text-[#f7f0e3] truncate">{civ.name[lang]}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Civ Bonuses (clean unboxed hairline rows) */}
                      <div className="px-3 py-2 rounded-lg bg-black/40 border border-[#d4a94d]/28">
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: CIVILIZATIONS[playerCiv].accent }}
                            />
                            <span className="text-xs font-bold text-[#fde68a] truncate">
                              {CIVILIZATIONS[playerCiv].name[lang]}
                            </span>
                          </div>
                          <span className="text-[10px] text-[#a8a29e] truncate">
                            {CIVILIZATIONS[playerCiv].tagline[lang]}
                          </span>
                        </div>
                        <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-1 text-[10.5px]">
                          {CIVILIZATIONS[playerCiv].bonuses.map((b, bi) => (
                            <div
                              key={bi}
                              className={`leading-snug ${bi === 2 ? 'text-[#fde68a] font-semibold' : 'text-[#d6cfc4]'}`}
                            >
                              • {b[lang]}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Enemy Civilization Selector */}
                      <div className="flex items-center gap-2">
                        <label htmlFor="enemy-civ-select" className="text-[11px] font-semibold text-[#a8a29e] whitespace-nowrap shrink-0">
                          {isAr ? 'حضارة الخصم' : 'Enemy Civ'}
                        </label>
                        <div className="flex-1 flex items-center gap-2 bg-black/40 border border-white/15 rounded-lg px-2.5 py-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: CIVILIZATIONS[enemyCiv].accent }}
                          />
                          <select
                            id="enemy-civ-select"
                            value={enemyCiv}
                            onChange={(e) => setEnemyCiv(e.target.value as CivId)}
                            className="w-full bg-transparent text-xs font-semibold text-[#f7f0e3] focus:outline-none cursor-pointer"
                          >
                            {CIV_LIST.map((cid) => (
                              <option key={cid} value={cid} className="bg-[#181410] text-[#f7f0e3]">
                                {CIVILIZATIONS[cid].name[lang]} — {CIVILIZATIONS[cid].bonuses[2][lang]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {setupTab === 'map' && (
                    <div className="flex flex-col gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          <span>{isAr ? 'حجم الخريطة' : 'Map Size'}</span>
                          <span className="text-[#d4a94d]">
                            {selectedCustomMapId
                              ? isAr ? 'حسب الخريطة المخصصة' : 'From custom map'
                              : MAP_SIZES.find((s) => s.id === mapSize)?.desc[lang]}
                          </span>
                        </div>
                        <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 ${selectedCustomMapId ? 'opacity-55' : ''}`}>
                          {MAP_SIZES.map((ms) => {
                            const active = mapSize === ms.id && !selectedCustomMapId;
                            return (
                              <button
                                key={ms.id}
                                type="button"
                                disabled={Boolean(selectedCustomMapId)}
                                onClick={() => {
                                  setMapSize(ms.id);
                                  sfx.click();
                                }}
                                className={`py-2.5 px-2 rounded-lg border transition-colors flex flex-col items-center justify-center gap-0.5 ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#e7e5e4] hover:border-[#d4a94d]/50 disabled:cursor-not-allowed'
                                }`}
                              >
                                <span className="text-xs font-bold">{ms.name[lang]}</span>
                                <span className={`text-[10px] font-mono tabular-nums ${active ? 'text-[#141210]/80' : 'text-[#a8a29e]'}`}>
                                  {ms.tiles}×{ms.tiles}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          <span>{isAr ? 'تضاريس الخريطة' : 'Map Terrain'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const cur = selectedCustomMapId
                                ? savedCustomMaps.find((cm) => cm.id === selectedCustomMapId) || null
                                : null;
                              setEditingCustomMap(cur);
                              setMapEditorOpen(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2a2219] hover:bg-[#3a2f22] border border-[#d4a94d]/50 text-[#fde68a] text-[10.5px] font-bold whitespace-nowrap"
                          >
                            <MapIcon className="w-3 h-3" />
                            <span>{isAr ? 'محرر الخرائط' : 'Map Editor'}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                          {MAP_TYPES.map((m) => {
                            const active = !selectedCustomMapId && mapType === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCustomMapId(null);
                                  setMapType(m.id);
                                  sfx.click();
                                }}
                                title={m.desc[lang]}
                                className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-colors truncate ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#cbd5e1] hover:border-[#d4a94d]/45 hover:text-white'
                                }`}
                              >
                                {m.name[lang]}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-[10.5px] text-[#a8a29e] mt-1.5 px-0.5">
                          {selectedCustomMapId
                            ? savedCustomMaps.find((cm) => cm.id === selectedCustomMapId)?.name || ''
                            : MAP_TYPES.find((m) => m.id === mapType)?.desc[lang]}
                        </div>
                      </div>

                      {savedCustomMaps.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-white/10">
                          <span className="text-[10.5px] font-semibold text-[#a8a29e]">
                            {isAr ? 'خرائطك المخصصة:' : 'Custom Maps:'}
                          </span>
                          {savedCustomMaps.map((cm) => {
                            const active = selectedCustomMapId === cm.id;
                            return (
                              <div
                                key={cm.id}
                                className={`flex items-center rounded-md border ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#f3ece0] hover:border-[#d4a94d]/50'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedCustomMapId(cm.id)}
                                  className="px-2 py-1 text-[10.5px] font-bold truncate max-w-[130px]"
                                >
                                  {cm.name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCustomMap(cm);
                                    setMapEditorOpen(true);
                                  }}
                                  className={`px-1.5 py-1 border-s ${
                                    active ? 'border-[#141210]/20 hover:bg-black/10' : 'border-white/10 hover:bg-white/10'
                                  }`}
                                  title={isAr ? 'تعديل الخريطة' : 'Edit Map'}
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {setupTab === 'rules' && (
                    <div className="flex flex-col gap-3">
                      {/* Starting Age (All 4 Ages) */}
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          <span>{isAr ? 'إختيار العصر' : 'Starting Age'}</span>
                          <span className="text-[#d4a94d]">
                            {STARTING_ERA_PRESETS.find((e) => e.id === matchRules.startingEra)?.desc[lang]}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {STARTING_ERA_PRESETS.map((se) => {
                            const active = matchRules.startingEra === se.id;
                            return (
                              <button
                                key={se.id}
                                type="button"
                                onClick={() => {
                                  setMatchRules((prev) => ({ ...prev, startingEra: se.id }));
                                  sfx.click();
                                }}
                                className={`py-2.5 px-2 rounded-lg border transition-colors flex flex-col items-center justify-center leading-tight ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#e7e5e4] hover:border-[#d4a94d]/50'
                                }`}
                              >
                                <span className="text-xs font-bold">{se.name[lang]}</span>
                                <span className={`text-[10px] mt-0.5 tabular-nums ${active ? 'text-[#141210]/75' : 'text-[#a8a29e]'}`}>
                                  {isAr ? `العصر ${se.age}` : `Age ${se.age}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Starting Resources */}
                      <div>
                        <div className="text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          {isAr ? 'الموارد عند البداية' : 'Starting Resources'}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {STARTING_RESOURCES_PRESETS.map((sr) => {
                            const active = matchRules.startingResources === sr.id;
                            return (
                              <button
                                key={sr.id}
                                type="button"
                                onClick={() => {
                                  setMatchRules((prev) => ({ ...prev, startingResources: sr.id }));
                                  sfx.click();
                                }}
                                className={`py-2 px-2 rounded-lg border transition-colors flex flex-col items-center leading-tight ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#e7e5e4] hover:border-[#d4a94d]/50'
                                }`}
                              >
                                <span className="text-xs font-bold">{sr.name[lang]}</span>
                                <span className={`text-[9.5px] mt-0.5 tabular-nums ${active ? 'text-[#141210]/80' : 'text-[#a8a29e]'}`}>
                                  {sr.resources.food}F · {sr.resources.gold}G
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Max Population Cap (1-tap segmented row up to 300) */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          <span>{isAr ? 'الحد الأقصى للسكان' : 'Max Population'}</span>
                          <span className="text-[#d4a94d] tabular-nums">{matchRules.popCap}</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {POP_CAP_OPTIONS.map((pc) => {
                            const active = matchRules.popCap === pc;
                            return (
                              <button
                                key={pc}
                                type="button"
                                onClick={() => {
                                  setMatchRules((prev) => ({ ...prev, popCap: pc }));
                                  sfx.click();
                                }}
                                className={`py-2 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                                  active
                                    ? 'bg-[#d4a94d] border-[#fde68a] text-[#141210]'
                                    : 'bg-black/35 border-white/10 text-[#e7e5e4] hover:border-[#d4a94d]/50'
                                }`}
                              >
                                {pc}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {setupTab === 'ai' && (
                    <div className="flex flex-col gap-3">
                      <div className={`grid grid-cols-1 ${gameMode !== 'survival' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
                        {/* Difficulty */}
                        <div>
                          <div className="text-[11px] font-semibold text-[#a8a29e] mb-1">
                            {isAr ? 'مستوى الصعوبة' : 'Difficulty'}
                          </div>
                          <div className="grid grid-cols-3 gap-1 p-1 bg-black/40 border border-white/10 rounded-lg">
                            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  setDifficulty(d);
                                  sfx.click();
                                }}
                                className={`py-2 px-1.5 rounded-md text-[11px] font-bold transition-colors ${
                                  difficulty === d ? 'bg-[#d4a94d] text-[#141210]' : 'text-[#cbd5e1] hover:text-white'
                                }`}
                              >
                                {d === 'easy'
                                  ? isAr ? 'سهل' : 'Easy'
                                  : d === 'normal'
                                  ? isAr ? 'متوسط' : 'Norm'
                                  : isAr ? 'صعب' : 'Hard'}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Match Format */}
                        {gameMode !== 'survival' && (
                          <div>
                            <div className="text-[11px] font-semibold text-[#a8a29e] mb-1">
                              {isAr ? 'نظام الفرق' : 'Teams'}
                            </div>
                            <div className="grid grid-cols-3 gap-1 p-1 bg-black/40 border border-white/10 rounded-lg">
                              {(['1v1', '1v2', '2v2'] as MatchFormat[]).map((fmt) => (
                                <button
                                  key={fmt}
                                  type="button"
                                  onClick={() => {
                                    setMatchFormat(fmt);
                                    sfx.click();
                                  }}
                                  className={`py-2 px-1.5 rounded-md text-[11px] font-bold transition-colors tabular-nums ${
                                    matchFormat === fmt ? 'bg-teal-400 text-[#0f172a]' : 'text-[#cbd5e1] hover:text-white'
                                  }`}
                                >
                                  {fmt}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* AI Aggression */}
                        <div>
                          <div className="text-[11px] font-semibold text-[#a8a29e] mb-1">
                            {isAr ? 'سلوك العدو' : 'Aggression'}
                          </div>
                          <div className="grid grid-cols-3 gap-1 p-1 bg-black/40 border border-white/10 rounded-lg">
                            {(['defensive', 'balanced', 'aggressive'] as AIAggression[]).map((a) => (
                              <button
                                key={a}
                                type="button"
                                onClick={() => {
                                  setAiAggression(a);
                                  sfx.click();
                                }}
                                className={`py-2 px-1.5 rounded-md text-[11px] font-bold transition-colors ${
                                  aiAggression === a ? 'bg-sky-500 text-[#0f172a]' : 'text-[#cbd5e1] hover:text-white'
                                }`}
                              >
                                {a === 'defensive'
                                  ? isAr ? 'دفاعي' : 'Def'
                                  : a === 'balanced'
                                  ? isAr ? 'متوازن' : 'Bal'
                                  : isAr ? 'هجومي' : 'Agg'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* AI Personality (6 detailed cards) */}
                      <div>
                        <div className="text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                          {isAr ? 'شخصية الذكاء الاصطناعي' : 'AI Personality'}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {AI_PERSONALITIES.map((ap) => {
                            const active = aiPersonality === ap.id;
                            return (
                              <button
                                key={ap.id}
                                type="button"
                                onClick={() => {
                                  setAiPersonality(ap.id);
                                  sfx.click();
                                }}
                                className={`text-start px-2.5 py-2 rounded-lg border transition-colors ${
                                  active
                                    ? 'bg-[#2c2319] border-amber-400 text-[#fde68a]'
                                    : 'bg-black/35 border-white/10 text-[#f3ece0] hover:border-amber-400/45'
                                }`}
                              >
                                <div className="text-[11.5px] font-bold truncate">{ap.name[lang]}</div>
                                <div className={`text-[9.5px] mt-0.5 leading-snug ${active ? 'text-[#f5e7c6]/85' : 'text-[#a8a29e]'}`}>
                                  {ap.desc[lang]}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sticky Action Footer (Always Visible Without Scrolling) */}
            <footer className="shrink-0 px-3.5 sm:px-5 py-2.5 border-t border-white/10 bg-[#1a1612]/90 flex flex-col gap-1.5 setup-modal-footer">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() =>
                    startNewGame(difficulty, gameMode, aiAggression, playerCiv, enemyCiv, campaignChapter, mapType, matchFormat)
                  }
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#d4a94d] hover:bg-[#e5bf69] active:scale-[0.99] text-[#141210] font-bold text-sm transition-all shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {gameMode === 'campaign'
                      ? isAr ? `ابدأ الفصل ${campaignChapter}` : `Start Chapter ${campaignChapter}`
                      : isAr ? 'ابدأ المعركة' : 'Start Battle'}
                  </span>
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLanOpen(true)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-sky-900/75 hover:bg-sky-800/85 border border-sky-400/50 text-sky-100 font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
                  >
                    <Wifi className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>{isAr ? 'Wi-Fi (LAN)' : 'Wi-Fi LAN'}</span>
                  </button>
                  {hasSave && (
                    <button
                      onClick={handleLoadGame}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-900/75 hover:bg-emerald-800/85 border border-emerald-400/45 text-emerald-100 font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'متابعة' : 'Continue'}</span>
                    </button>
                  )}
                </div>
              </div>
            </footer>
          </div>
        </div>
      )}

      {/* === WI-FI LAN MULTIPLAYER LOBBY MODAL === */}
      {lanOpen && (
        <LanLobbyModal
          lang={lang}
          lanConnected={lanConnected}
          lanError={lanError}
          lanInfo={lanInfo}
          lanRoom={lanRoom}
          lanRooms={lanRooms}
          lanSlotKey={lanSlotKey}
          lanMode={lanMode}
          lanPingMs={lanPingMs}
          copiedUrl={copiedUrl}
          setCopiedUrl={setCopiedUrl}
          playerName={playerName}
          setPlayerName={setPlayerName}
          playerCiv={playerCiv}
          setPlayerCiv={setPlayerCiv}
          enemyCiv={enemyCiv}
          setEnemyCiv={setEnemyCiv}
          mapType={mapType}
          setMapType={setMapType}
          mapSize={mapSize}
          setMapSize={setMapSize}
          gameMode={gameMode}
          setGameMode={setGameMode}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          aiPersonality={aiPersonality}
          setAiPersonality={setAiPersonality}
          matchRules={matchRules}
          setMatchRules={setMatchRules}
          savedCustomMaps={savedCustomMaps}
          selectedCustomMapId={selectedCustomMapId}
          setSelectedCustomMapId={setSelectedCustomMapId}
          joinCodeInput={joinCodeInput}
          setJoinCodeInput={setJoinCodeInput}
          setLanMode={setLanMode}
          lanClient={lanClientRef.current}
          setLanTeam={setLanTeam}
          setLanFaction={setLanFaction}
          onClose={() => {
            if (lanRoom) {
              lanClientRef.current.send({ type: 'leave_room' });
            }
            setLanOpen(false);
          }}
          onLeaveRoom={() => {
            lanClientRef.current.send({ type: 'leave_room' });
            lanSlotKeyRef.current = null;
            setLanRoom(null);
            setLanTeam(null);
            setLanFaction(null);
            setLanSlotKey(null);
          }}
        />
      )}

      {/* === AUTO-FULLSCREEN ROTATE FALLBACK PROMPT === */}
      {fsPromptNeeded && !isFullscreen && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-[#171411]/95 border border-[#d4a94d] rounded-full px-3 py-1.5 shadow-xl">
          <button
            onClick={() => void requestFullscreenSafe(true)}
            className="flex items-center gap-1.5 text-xs font-bold text-[#fde68a]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'اضغط لتفعيل ملء الشاشة' : 'Tap for Fullscreen'}</span>
          </button>
          <button
            onClick={() => setFsPromptNeeded(false)}
            className="text-xs text-[#a8a29e] hover:text-white px-1"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* === ACTIVE GAME HUD === */}
      {hud.phase !== 'title' && (
        <GameHUD
          hud={hud}
          lang={lang}
          muted={muted}
          minimapRef={minimapRef}
          controlGroups={controlGroups}
          gameSpeed={gameSpeed}
          buildDrawerSignal={buildDrawerSignal}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          lanPingMs={hud.isMultiplayer ? lanPingMs : null}
          onLanRematch={() => {
            if (hud.isMultiplayer) {
              lanClientRef.current.send({ type: 'rematch' });
              engineRef.current.isMultiplayer = false;
              engineRef.current.phase = 'title';
              setLanOpen(true);
              syncHud();
            }
          }}
          onCycleGameSpeed={() => {
            setGameSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
            sfx.click();
          }}
          onZoomIn={() => {
            camRef.current.zoom = Math.min(1.85, camRef.current.zoom * 1.18);
          }}
          onZoomOut={() => {
            camRef.current.zoom = Math.max(0.45, camRef.current.zoom * 0.85);
          }}
          onCancelQueueItem={(buildingId: number, index: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'cancel_queue', buildingId, index });
              sfx.click();
            } else {
              eng.cancelQueueItem(eng.localTeam, buildingId, index);
            }
            syncHud();
          }}
          onToggleTownBell={(buildingId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'town_bell', buildingId });
              sfx.bell();
            } else {
              eng.toggleTownBell(buildingId, eng.localTeam);
            }
            syncHud();
          }}
          onUngarrisonAll={(buildingId: number) => {
            dispatchAction.ungarrison(buildingId);
            syncHud();
          }}
          onDemolishBuilding={(buildingId: number) => {
            dispatchAction.demolishBuilding(buildingId);
            syncHud();
          }}
          onToggleAutoReseedFarms={() => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'auto_reseed' });
              sfx.click();
            } else {
              eng.toggleAutoReseedFarms(eng.localTeam);
            }
            syncHud();
          }}
          onReturnToTitle={() => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.send({ type: 'leave_room' });
              lanSlotKeyRef.current = null;
              setLanRoom(null);
              setLanTeam(null);
              setLanFaction(null);
              setLanSlotKey(null);
            }
            eng.reset(
              difficulty,
              false,
              gameMode,
              aiAggression,
              playerCiv,
              enemyCiv,
              campaignChapter,
              mapType,
              matchFormat,
              undefined,
              null,
              undefined,
              mapSize,
              matchRules,
              aiPersonality
            );
            controlGroupsRef.current = [[], [], [], [], []];
            setControlGroups(
              Array.from({ length: 5 }, () => ({ count: 0, hpRatio: 0, role: 'mixed', active: false }))
            );
            syncHud();
          }}
          onControlGroupClick={handleControlGroupClick}
          onSaveGame={handleSaveGame}
          onJumpToLastAlert={() => {
            const pos = engineRef.current.lastAlertPos;
            if (pos) {
              focusOnTile(pos.x, pos.y);
              sfx.click();
            }
          }}
          onUpgradeConnectedWalls={(wallId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'upgrade_walls', wallId });
              sfx.build();
            } else {
              eng.upgradeConnectedWalls(eng.localTeam, wallId);
            }
            syncHud();
          }}
          onRepairConnectedWalls={(wallId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'repair_walls', wallId });
              sfx.command();
            } else {
              eng.repairConnectedWalls(eng.localTeam, wallId);
            }
            syncHud();
          }}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onToggleMute={() => setMuted((m) => !m)}
          onTogglePause={() => {
            const eng = engineRef.current;
            eng.phase = eng.phase === 'paused' ? 'playing' : 'paused';
            syncHud();
          }}
          onRestart={() =>
            startNewGame(
              difficulty,
              hud.gameMode,
              aiAggression,
              playerCiv,
              enemyCiv,
              hud.campaignId || campaignChapter,
              hud.mapType,
              hud.matchFormat,
              activeCustomMapRef.current,
              hud.mapSize,
              hud.matchRules,
              hud.aiPersonality
            )
          }
          onToggleAutoScout={() => {
            const eng = engineRef.current;
            const ids = Array.from(eng.selectedUnitIds);
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'auto_scout', unitIds: ids });
              sfx.click();
            } else {
              eng.toggleAutoScout(ids, eng.localTeam);
            }
            syncHud();
          }}
          onActivateGeneralAbility={(unitId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'general_ability', unitId });
              sfx.ability();
            } else {
              eng.activateGeneralAbility(unitId, eng.localTeam);
            }
            syncHud();
          }}
          onSetFormation={(formation: FormationType) => {
            const eng = engineRef.current;
            eng.currentFormation = formation;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({
                type: 'set_formation',
                unitIds: Array.from(eng.selectedUnitIds),
                formation,
              });
              sfx.click();
            } else {
              eng.setFormation(formation);
            }
            syncHud();
          }}
          onOrganizeArmy={() => {
            const eng = engineRef.current;
            const ids = Array.from(eng.selectedUnitIds);
            eng.currentFormation = 'layered';
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'organize_army', unitIds: ids });
              sfx.command();
            } else {
              eng.organizeArmy(ids, eng.localFaction || eng.localTeam);
            }
            syncHud();
          }}
          onToggleUnitTactic={(tactic) => {
            const eng = engineRef.current;
            const ids = Array.from(eng.selectedUnitIds);
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'toggle_unit_tactic', unitIds: ids, tactic });
              sfx.click();
            } else {
              eng.toggleUnitTactic(ids, tactic, eng.localFaction || eng.localTeam);
            }
            syncHud();
          }}
          onVolleyFire={() => {
            const eng = engineRef.current;
            const ids = Array.from(eng.selectedUnitIds);
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'volley_fire', unitIds: ids });
              sfx.horn();
            } else {
              eng.triggerVolleyFire(ids, eng.localFaction || eng.localTeam);
            }
            syncHud();
          }}
          onNextCampaignChapter={(nextId: CampaignId) => {
            setCampaignChapter(nextId);
            setCampaignTrack(nextId >= 101 ? 'ottoman' : 'world');
            startNewGame(difficulty, 'campaign', aiAggression, playerCiv, enemyCiv, nextId);
          }}
          onAdvanceCampaignDialogue={(skipAll?: boolean) => {
            engineRef.current.advanceCampaignDialogue(Boolean(skipAll));
            syncHud();
          }}
          onToggleDragSelect={() => {
            engineRef.current.dragSelectMode = !engineRef.current.dragSelectMode;
            syncHud();
          }}
          onSetCommandMode={(mode: CommandMode) => {
            const eng = engineRef.current;
            eng.placingBuilding = null;
            eng.placingWallAttachment = null;
            eng.commandMode = eng.commandMode === mode ? 'none' : mode;
            syncHud();
          }}
          onSelectDragShape={(shape: DragShape) => {
            const eng = engineRef.current;
            eng.placingBuilding = null;
            eng.placingWallAttachment = null;
            if (eng.commandMode === 'drag_line' && eng.dragShape === shape) {
              eng.commandMode = 'none';
            } else {
              eng.setDragShape(shape);
              eng.commandMode = 'drag_line';
            }
            syncHud();
          }}
          onHoldPosition={() => {
            const eng = engineRef.current;
            dispatchAction.hold(Array.from(eng.selectedUnitIds));
            eng.commandMode = 'none';
            syncHud();
          }}
          onClearSelection={() => {
            const eng = engineRef.current;
            eng.selectedUnitIds.clear();
            eng.selectedBuildingId = null;
            eng.commandMode = 'none';
            syncHud();
          }}
          onStartPlaceBuilding={(type: BuildingType | null) => {
            const eng = engineRef.current;
            eng.placingBuilding = type;
            eng.placingWallAttachment = null;
            eng.commandMode = 'none';
            syncHud();
          }}
          onStartPlaceAttachment={(type: WallAttachmentType | null) => {
            const eng = engineRef.current;
            eng.placingWallAttachment = type;
            eng.placingBuilding = null;
            eng.commandMode = 'none';
            syncHud();
          }}
          onAttachToSelectedWall={(type: WallAttachmentType) => {
            const eng = engineRef.current;
            if (eng.selectedBuildingId !== null) {
              dispatchAction.attachWall(eng.selectedBuildingId, type);
              syncHud();
            }
          }}
          onToggleGateManual={(wallId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'toggle_gate', wallId });
              sfx.click();
            } else {
              eng.toggleGateManual(wallId, eng.localTeam);
            }
            syncHud();
          }}
          onSetGateAuto={(wallId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'set_gate_auto', wallId });
              sfx.click();
            } else {
              eng.setGateAuto(wallId, eng.localTeam);
            }
            syncHud();
          }}
          onQueueUnit={(buildingId: number, unit: UnitType) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'queue_unit', buildingId, unitType: unit });
              sfx.click();
            } else {
              eng.queueUnit(eng.localTeam, buildingId, unit);
            }
            syncHud();
          }}
          onQueueGeneral={(buildingId: number, general: GeneralId) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'queue_general', buildingId, generalId: general });
              sfx.click();
            } else {
              eng.queueGeneral(eng.localTeam, buildingId, general);
            }
            syncHud();
          }}
          onResearchTech={(buildingId: number, tech: TechId) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'research_tech', buildingId, techId: tech });
              sfx.click();
            } else {
              eng.researchTech(eng.localTeam, buildingId, tech);
            }
            syncHud();
          }}
          onUpgradeBuilding={(buildingId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'upgrade_building', buildingId });
              sfx.build();
            } else {
              eng.upgradeBuilding(eng.localTeam, buildingId);
            }
            syncHud();
          }}
          onAdvanceAge={() => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'advance_age' });
              sfx.horn();
            } else {
              eng.advanceAge(eng.localTeam);
            }
            syncHud();
          }}
          onMarketTrade={(res, mode) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'market_trade', res, mode });
              sfx.click();
            } else {
              eng.marketTrade(eng.localTeam, res, mode);
            }
            syncHud();
          }}
          onDisembarkSiege={(towerId: number) => {
            dispatchAction.disembarkSiege(towerId);
            syncHud();
          }}
          onLayTrap={() => {
            const eng = engineRef.current;
            const firstId = Array.from(eng.selectedUnitIds)[0];
            const u = firstId ? eng.getUnit(firstId) : undefined;
            if (u) {
              if (eng.isMultiplayer) {
                lanClientRef.current.sendCmd({ type: 'lay_trap', unitId: u.id });
                sfx.build();
              } else {
                eng.placeTrapAtUnit(eng.localTeam, u.x, u.y);
              }
              syncHud();
            }
          }}
          onMinimapClick={handleMinimapClick}
          onSelectIdleWorker={() => {
            const eng = engineRef.current;
            const idle = eng.getIdleWorkers();
            if (idle.length === 0) {
              eng.alert('لا يوجد عمال خاملون حالياً', 'No idle workers right now');
              syncHud();
              return;
            }
            const w = idle[idleCycleRef.current % idle.length];
            idleCycleRef.current += 1;
            eng.selectedBuildingId = null;
            eng.selectedUnitIds.clear();
            eng.selectedUnitIds.add(w.id);
            focusOnTile(w.x, w.y);
            sfx.click();
            syncHud();
          }}
          onSelectAllArmy={() => {
            const eng = engineRef.current;
            const ids = eng.getArmyUnitIds();
            if (ids.length === 0) {
              eng.alert('لا توجد وحدات جيش بعد', 'No army units recruited yet');
              syncHud();
              return;
            }
            eng.selectedBuildingId = null;
            eng.selectedUnitIds.clear();
            for (const id of ids) eng.selectedUnitIds.add(id);
            const first = eng.getUnit(ids[0]);
            if (first) focusOnTile(first.x, first.y);
            sfx.click();
            syncHud();
          }}
          onSelectArmyCategory={(category: ArmyFilterCategory) => {
            const eng = engineRef.current;
            const ids = eng.getArmyUnitIdsByCategory(category);
            if (ids.length === 0) {
              const labels: Record<ArmyFilterCategory, [string, string]> = {
                infantry: ['لا توجد وحدات مشاة متاحة', 'No infantry units available'],
                ranged: ['لا توجد وحدات رماة متاحة', 'No ranged units available'],
                cavalry: ['لا توجد وحدات فرسان متاحة', 'No cavalry units available'],
                siege: ['لا توجد آلات حصار متاحة', 'No siege units available'],
              };
              eng.alert(labels[category][0], labels[category][1]);
              syncHud();
              return;
            }
            eng.selectedBuildingId = null;
            eng.selectedUnitIds.clear();
            for (const id of ids) eng.selectedUnitIds.add(id);
            const now = performance.now();
            const prev = lastFilterTapRef.current;
            if (prev && prev.category === category && now - prev.time < 450) {
              let sx = 0;
              let sy = 0;
              let n = 0;
              for (const id of ids) {
                const u = eng.getUnit(id);
                if (u) {
                  sx += u.x;
                  sy += u.y;
                  n += 1;
                }
              }
              if (n > 0) focusOnTile(sx / n, sy / n);
            }
            lastFilterTapRef.current = { category, time: now };
            sfx.select();
            syncHud();
          }}
          onCycleProductionBuilding={() => {
            const eng = engineRef.current;
            const list = eng.getProductionBuildings();
            if (list.length === 0) return;
            const b = list[prodCycleRef.current % list.length];
            prodCycleRef.current += 1;
            eng.selectedUnitIds.clear();
            eng.selectedBuildingId = b.id;
            focusOnTile(b.tileX + b.size * 0.5, b.tileY + b.size * 0.5);
            sfx.click();
            syncHud();
          }}
          onSendExtraWorker={(buildingId: number) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'extra_worker', buildingId });
              sfx.command();
            } else {
              eng.sendExtraWorkerToBuilding(buildingId, eng.localTeam);
            }
            syncHud();
          }}
          onSetSmartAutoEconomy={(enabled, plan) => {
            const eng = engineRef.current;
            if (eng.isMultiplayer) {
              lanClientRef.current.sendCmd({ type: 'set_auto_economy', enabled, plan });
              sfx.click();
            } else {
              eng.setSmartAutoEconomy(enabled, plan, eng.localFaction || eng.localTeam, true);
            }
            syncHud();
          }}
          queueMode={queueMode}
          onToggleQueueMode={() => {
            setQueueMode((q) => !q);
            sfx.click();
          }}
          onClearWaypoints={() => {
            dispatchAction.clearWaypoints(Array.from(engineRef.current.selectedUnitIds));
            syncHud();
          }}
          onKillUnits={() => {
            dispatchAction.killUnits(Array.from(engineRef.current.selectedUnitIds));
            syncHud();
          }}
          onSetAutoRecruit={(buildingId: number, unitType: UnitType | null) => {
            dispatchAction.setAutoRecruit(buildingId, unitType);
            syncHud();
          }}
        />
      )}

      {/* === INTERACTIVE CUSTOM MAP EDITOR === */}
      {mapEditorOpen && (
        <MapEditor
          lang={lang}
          savedMaps={savedCustomMaps}
          initialMap={editingCustomMap}
          onSavedMapsChange={(nextMaps) => {
            setSavedCustomMaps(nextMaps);
            if (selectedCustomMapId && !nextMaps.some((m) => m.id === selectedCustomMapId)) {
              setSelectedCustomMapId(null);
            }
          }}
          onPlayMap={(cm) => {
            setSelectedCustomMapId(cm.id);
            setMapEditorOpen(false);
            const targetMode = gameMode === 'campaign' ? 'classic' : gameMode;
            if (gameMode === 'campaign') setGameMode('classic');
            startNewGame(
              difficulty,
              targetMode,
              aiAggression,
              playerCiv,
              enemyCiv,
              campaignChapter,
              biomeToMapType(cm.biome),
              matchFormat,
              cm
            );
          }}
          onClose={() => setMapEditorOpen(false)}
        />
      )}
    </div>
  );
}

