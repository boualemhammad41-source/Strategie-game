import { useState } from 'react';
import { Check, Copy, LogOut, RefreshCw, Users, Wifi } from 'lucide-react';
import {
  AI_PERSONALITIES,
  CIVILIZATIONS,
  CIV_LIST,
  DEFAULT_MATCH_RULES,
  MAP_SIZES,
  MAP_TYPES,
  POP_CAP_OPTIONS,
  STARTING_ERA_PRESETS,
  STARTING_RESOURCES_PRESETS,
} from '../game/catalog';
import { sfx } from '../game/sound';
import {
  getLanServerBaseUrl,
  isNativeMobileApp,
  setLanServerBaseUrl,
  type LanClient,
} from '../game/lanClient';
import type {
  AIPersonality,
  CivId,
  CustomMapData,
  Difficulty,
  FactionId,
  GameMode,
  LanInfoResponse,
  LanMode,
  LanRoomSummary,
  Lang,
  MapSize,
  MapType,
  MatchRules,
  PopCapOption,
  StartingEraPreset,
  StartingResourcesPreset,
  Team,
} from '../game/types';

export interface LanLobbyModalProps {
  lang: Lang;
  lanConnected: boolean;
  lanError: { ar: string; en: string } | null;
  lanInfo: LanInfoResponse | null;
  lanRoom: LanRoomSummary | null;
  lanRooms: LanRoomSummary[];
  lanSlotKey: 'host' | 'guest' | null;
  lanMode: LanMode;
  lanPingMs: number | null;
  copiedUrl: boolean;
  setCopiedUrl: (val: boolean) => void;
  playerName: string;
  setPlayerName: (val: string) => void;
  playerCiv: CivId;
  setPlayerCiv: (val: CivId) => void;
  enemyCiv: CivId;
  setEnemyCiv: (val: CivId) => void;
  mapType: MapType;
  setMapType: (val: MapType) => void;
  mapSize: MapSize;
  setMapSize: (val: MapSize) => void;
  gameMode: GameMode;
  setGameMode: (val: GameMode) => void;
  difficulty: Difficulty;
  setDifficulty: (val: Difficulty) => void;
  aiPersonality: AIPersonality;
  setAiPersonality: (val: AIPersonality) => void;
  matchRules: MatchRules;
  setMatchRules: React.Dispatch<React.SetStateAction<MatchRules>>;
  savedCustomMaps: CustomMapData[];
  selectedCustomMapId: string | null;
  setSelectedCustomMapId: (id: string | null) => void;
  joinCodeInput: string;
  setJoinCodeInput: (val: string) => void;
  setLanMode: (val: LanMode) => void;
  lanClient: LanClient;
  onClose: () => void;
  onLeaveRoom: () => void;
  setLanTeam: (team: Team | null) => void;
  setLanFaction: (faction: FactionId | null) => void;
}

export function LanLobbyModal({
  lang,
  lanConnected,
  lanError,
  lanInfo,
  lanRoom,
  lanRooms,
  lanSlotKey,
  lanMode,
  lanPingMs,
  copiedUrl,
  setCopiedUrl,
  playerName,
  setPlayerName,
  playerCiv,
  setPlayerCiv,
  enemyCiv,
  setEnemyCiv,
  mapType,
  setMapType,
  mapSize,
  setMapSize,
  gameMode,
  setGameMode,
  difficulty,
  setDifficulty,
  aiPersonality,
  setAiPersonality,
  matchRules,
  setMatchRules,
  savedCustomMaps,
  selectedCustomMapId,
  setSelectedCustomMapId,
  joinCodeInput,
  setJoinCodeInput,
  setLanMode,
  lanClient,
  onClose,
  onLeaveRoom,
}: LanLobbyModalProps) {
  const isAr = lang === 'ar';
  const isNative = isNativeMobileApp();
  const [serverInput, setServerInput] = useState<string>(() => getLanServerBaseUrl());
  const [serverErr, setServerErr] = useState(false);

  const handleApplyServerUrl = () => {
    const saved = setLanServerBaseUrl(serverInput);
    if (saved === null) {
      setServerErr(true);
      return;
    }
    setServerErr(false);
    setServerInput(saved);
    lanClient.disconnect();
    lanClient.connect(playerName);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto hud-scroll rounded-xl bg-[#181410] border border-sky-400/45 p-5 shadow-2xl text-start">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-sky-400" />
            <h2 className="text-lg font-bold text-[#f7f0e3]">
              {isAr ? 'معركة جماعية عبر شبكة Wi-Fi (LAN)' : 'Wi-Fi LAN PvP Multiplayer'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                lanConnected ? 'bg-emerald-900/70 text-emerald-200' : 'bg-amber-900/70 text-amber-200'
              }`}
            >
              {lanConnected ? (isAr ? 'متصل' : 'Connected') : isAr ? 'جاري الاتصال...' : 'Connecting...'}
            </span>
            <button
              onClick={onClose}
              className="px-2.5 py-1 rounded bg-[#26211c] text-xs font-semibold text-[#cbd5e1] hover:text-white"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>

        {lanError && (
          <div className="mt-3 px-3 py-2 rounded bg-red-950/80 border border-red-400/45 text-xs font-semibold text-red-200">
            {lanError[lang]}
          </div>
        )}

        {/* APK / Custom LAN Server URL */}
        {(isNative || serverInput) && !lanRoom && (
          <div className="mt-3 p-3 rounded-lg bg-amber-950/25 border border-amber-400/30 space-y-2">
            <div className="text-[11px] font-semibold text-amber-200">
              {isAr
                ? 'عنوان خادم الشبكة (مطلوب للعب الجماعي من تطبيق APK):'
                : 'LAN Server URL (required for multiplayer inside APK):'}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                dir="ltr"
                placeholder="http://192.168.1.10:3000"
                value={serverInput}
                onChange={(e) => {
                  setServerInput(e.target.value);
                  setServerErr(false);
                }}
                className="flex-1 px-2.5 py-1.5 rounded bg-black/50 border border-white/15 text-xs font-mono text-[#f7f0e3] focus:border-amber-400 focus:outline-none"
              />
              <button
                onClick={handleApplyServerUrl}
                className="px-3 py-1.5 rounded bg-[#d4a94d] text-[#141210] text-xs font-bold hover:brightness-110 shrink-0"
              >
                {isAr ? 'اتصال' : 'Connect'}
              </button>
            </div>
            {serverErr && (
              <div className="text-[10px] text-red-300 font-semibold">
                {isAr
                  ? 'أدخل عنواناً صحيحاً مثل http://192.168.1.10:3000'
                  : 'Enter a valid server URL like http://192.168.1.10:3000'}
              </div>
            )}
          </div>
        )}

        {/* Wi-Fi IP Share Info */}
        <div className="mt-3 p-3 rounded-lg bg-black/40 border border-sky-400/25">
          <div className="text-[11px] font-semibold text-sky-200 mb-1">
            {isAr
              ? 'لعب مع صديق على نفس شبكة Wi-Fi — افتح هذا الرابط في متصفح الجهاز الآخر:'
              : 'Play with a friend on the same Wi-Fi — open this URL on the other device:'}
          </div>
          {lanInfo && lanInfo.urls.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {lanInfo.urls.slice(0, 2).map((baseUrl) => {
                const shareUrl = lanRoom ? `${baseUrl}?room=${lanRoom.code}` : baseUrl;
                return (
                  <div
                    key={baseUrl}
                    className="flex items-center justify-between gap-2 bg-[#14110e] px-2.5 py-1.5 rounded border border-white/10"
                  >
                    <span className="text-xs font-mono text-[#fde68a] truncate select-all" dir="ltr">
                      {shareUrl}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(shareUrl)?.catch(() => {});
                        setCopiedUrl(true);
                        setTimeout(() => setCopiedUrl(false), 1800);
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-[#26211c] hover:bg-[#352e27] text-[10px] font-semibold text-[#f3ece0] shrink-0"
                    >
                      {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedUrl ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] font-mono text-[#cbd5e1]" dir="ltr">
              {getLanServerBaseUrl() || (isNative ? 'http://<host-lan-ip>:3000' : window.location.origin)}
              {lanRoom ? `?room=${lanRoom.code}` : ''}
            </div>
          )}
        </div>

        {!lanRoom ? (
          /* === HOST OR JOIN SCREEN === */
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#a8a29e] mb-1">
                  {isAr ? 'اسم القائد' : 'Commander Name'}
                </label>
                <input
                  type="text"
                  maxLength={22}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-xs text-[#f7f0e3] focus:border-[#d4a94d] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a8a29e] mb-1">
                  {isAr ? 'حضارتك' : 'Your Civilization'}
                </label>
                <select
                  value={playerCiv}
                  onChange={(e) => setPlayerCiv(e.target.value as CivId)}
                  className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-xs text-[#f7f0e3] focus:border-[#d4a94d] focus:outline-none"
                >
                  {CIV_LIST.map((cid) => (
                    <option key={cid} value={cid} className="bg-[#181410]">
                      {CIVILIZATIONS[cid].name[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Host New LAN Room */}
            <div className="p-3 rounded-lg bg-[#211c16] border border-[#d4a94d]/35 space-y-2.5">
              <div className="text-xs font-bold text-[#fde68a]">
                {isAr ? 'إنشاء غرفة جديدة على الشبكة (مضيف)' : 'Host a New LAN Match'}
              </div>

              <div>
                <div className="text-[11px] font-semibold text-[#a8a29e] mb-1">
                  {isAr ? 'نمط اللعب الجماعي' : 'Multiplayer Mode'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'pvp', ar: '1 ضد 1 (PvP)', en: '1v1 PvP' },
                      { id: 'coop_1ai', ar: '2 ضد ذكاء 1', en: '2v1 Co-op AI' },
                      { id: 'coop_2ai', ar: '2 ضد ذكائين', en: '2v2 Co-op AI' },
                    ] as { id: LanMode; ar: string; en: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setLanMode(opt.id)}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors border ${
                        lanMode === opt.id
                          ? opt.id === 'pvp'
                            ? 'bg-[#d4a94d] text-[#141210] border-[#d4a94d]'
                            : 'bg-teal-400 text-[#0f172a] border-teal-300'
                          : 'bg-black/40 text-[#cbd5e1] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedCustomMapId ? `custom:${selectedCustomMapId}` : mapType}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('custom:')) {
                      setSelectedCustomMapId(val.slice(7));
                    } else {
                      setSelectedCustomMapId(null);
                      setMapType(val as MapType);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded bg-black/45 border border-white/15 text-xs text-[#f7f0e3]"
                >
                  {MAP_TYPES.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#181410]">
                      {m.name[lang]}
                    </option>
                  ))}
                  {savedCustomMaps.length > 0 && (
                    <optgroup label={isAr ? 'خرائطك المخصصة' : 'Custom Maps'} className="bg-[#181410]">
                      {savedCustomMaps.map((cm) => (
                        <option key={cm.id} value={`custom:${cm.id}`} className="bg-[#181410]">
                          ★ {cm.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <select
                  value={gameMode === 'conquest' ? 'conquest' : 'classic'}
                  onChange={(e) => setGameMode(e.target.value as GameMode)}
                  className="px-2.5 py-1.5 rounded bg-black/45 border border-white/15 text-xs text-[#f7f0e3]"
                >
                  <option value="classic" className="bg-[#181410]">
                    {isAr ? 'كلاسيكي (تدمير القاعدة)' : 'Classic Skirmish'}
                  </option>
                  <option value="conquest" className="bg-[#181410]">
                    {isAr ? 'السيطرة على المعالم' : 'Conquest'}
                  </option>
                </select>
              </div>

              <div className={selectedCustomMapId ? 'opacity-55' : ''}>
                <div className="text-[10px] font-semibold text-[#a8a29e] mb-1">
                  {isAr ? 'حجم الخريطة:' : 'Map Size:'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {MAP_SIZES.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      disabled={Boolean(selectedCustomMapId)}
                      onClick={() => {
                        setMapSize(ms.id);
                        sfx.click();
                      }}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors border flex items-center justify-center gap-1 ${
                        mapSize === ms.id && !selectedCustomMapId
                          ? 'bg-[#d4a94d] text-[#141210] border-[#d4a94d]'
                          : 'bg-black/40 text-[#cbd5e1] border-white/10 hover:border-white/25 disabled:cursor-not-allowed'
                      }`}
                    >
                      <span>{ms.name[lang]}</span>
                      <span className="text-[9px] font-mono opacity-80">
                        {ms.tiles}×{ms.tiles}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={matchRules.startingResources}
                  onChange={(e) =>
                    setMatchRules((prev) => ({
                      ...prev,
                      startingResources: e.target.value as StartingResourcesPreset,
                    }))
                  }
                  className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                >
                  {STARTING_RESOURCES_PRESETS.map((sr) => (
                    <option key={sr.id} value={sr.id} className="bg-[#181410]">
                      {sr.name[lang]}
                    </option>
                  ))}
                </select>
                <select
                  value={matchRules.popCap}
                  onChange={(e) =>
                    setMatchRules((prev) => ({
                      ...prev,
                      popCap: Number(e.target.value) as PopCapOption,
                    }))
                  }
                  className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                >
                  {POP_CAP_OPTIONS.map((pc) => (
                    <option key={pc} value={pc} className="bg-[#181410]">
                      {isAr ? `سكان ${pc}` : `Pop ${pc}`}
                    </option>
                  ))}
                </select>
                <select
                  value={matchRules.startingEra}
                  onChange={(e) =>
                    setMatchRules((prev) => ({
                      ...prev,
                      startingEra: e.target.value as StartingEraPreset,
                    }))
                  }
                  className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                >
                  {STARTING_ERA_PRESETS.map((se) => (
                    <option key={se.id} value={se.id} className="bg-[#181410]">
                      {se.name[lang]}
                    </option>
                  ))}
                </select>
              </div>

              {lanMode !== 'pvp' && (
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="px-2 py-1.5 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                  >
                    <option value="easy" className="bg-[#181410]">
                      {isAr ? 'الذكاء: سهل' : 'AI: Easy'}
                    </option>
                    <option value="normal" className="bg-[#181410]">
                      {isAr ? 'الذكاء: متوسط' : 'AI: Normal'}
                    </option>
                    <option value="hard" className="bg-[#181410]">
                      {isAr ? 'الذكاء: صعب' : 'AI: Hard'}
                    </option>
                  </select>
                  <select
                    value={aiPersonality}
                    onChange={(e) => setAiPersonality(e.target.value as AIPersonality)}
                    className="px-2 py-1.5 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                  >
                    {AI_PERSONALITIES.map((ap) => (
                      <option key={ap.id} value={ap.id} className="bg-[#181410]">
                        {ap.name[lang]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={enemyCiv}
                    onChange={(e) => setEnemyCiv(e.target.value as CivId)}
                    className="px-2 py-1.5 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                  >
                    {CIV_LIST.map((cid) => (
                      <option key={cid} value={cid} className="bg-[#181410]">
                        {CIVILIZATIONS[cid].name[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                disabled={!lanConnected}
                onClick={() => {
                  const cm = selectedCustomMapId
                    ? savedCustomMaps.find((m) => m.id === selectedCustomMapId) || null
                    : null;
                  lanClient.send({
                    type: 'host_room',
                    name: playerName,
                    civId: playerCiv,
                    mapType,
                    mapSize,
                    customMap: cm,
                    gameMode: gameMode === 'conquest' ? 'conquest' : 'classic',
                    lanMode,
                    aiDifficulty: difficulty,
                    aiPersonality,
                    matchRules,
                    enemyCiv,
                  });
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#d4a94d] hover:bg-[#e5bf69] disabled:opacity-50 text-[#141210] font-bold text-sm transition-colors"
              >
                {isAr ? 'إنشاء غرفة LAN' : 'Host Wi-Fi Room'}
              </button>
            </div>

            {/* Join by Code */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={6}
                placeholder={isAr ? 'رمز الغرفة (مثل A7K2)' : 'Room Code (e.g. A7K2)'}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                className="flex-1 px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-xs font-mono uppercase text-[#f7f0e3] focus:border-sky-400 focus:outline-none"
                dir="ltr"
              />
              <button
                disabled={!lanConnected || joinCodeInput.trim().length < 3}
                onClick={() =>
                  lanClient.send({
                    type: 'join_room',
                    code: joinCodeInput.trim().toUpperCase(),
                    name: playerName,
                    civId: playerCiv,
                  })
                }
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-xs whitespace-nowrap"
              >
                {isAr ? 'انضمام بالرمز' : 'Join Code'}
              </button>
            </div>

            {/* Open Rooms on same Wi-Fi LAN */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#a8a29e] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-300" />
                  {isAr ? 'الغرف المتاحة على شبكة Wi-Fi' : 'Open Rooms on Your Wi-Fi LAN'}
                </span>
                <button
                  onClick={() => lanClient.send({ type: 'list_rooms' })}
                  className="flex items-center gap-1 text-sky-300 hover:text-sky-200"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>
              {lanRooms.length === 0 ? (
                <div className="p-3 rounded-lg bg-black/30 border border-white/10 text-center text-xs text-[#a8a29e]">
                  {isAr ? 'لا توجد غرف مفتوحة حالياً — أنشئ غرفة أو أدخل الرمز' : 'No open rooms yet — host one or enter a code'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto hud-scroll">
                  {lanRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-black/40 border border-white/15"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#f7f0e3] truncate">
                          <span className="truncate">{r.hostName}</span>
                          <span className="font-mono text-[#fde68a]">[{r.code}]</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              r.lanMode === 'pvp'
                                ? 'bg-red-950/70 text-red-200'
                                : 'bg-teal-950/80 text-teal-200'
                            }`}
                          >
                            {r.lanMode === 'coop_1ai'
                              ? isAr
                                ? '2 ضد ذكاء 1'
                                : '2v1 Co-op'
                              : r.lanMode === 'coop_2ai'
                              ? isAr
                                ? '2 ضد ذكائين'
                                : '2v2 Co-op'
                              : isAr
                              ? '1 ضد 1'
                              : '1v1 PvP'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#a8a29e]">
                          {r.customMapName || MAP_TYPES.find((m) => m.id === r.mapType)?.name[lang]} ·{' '}
                          {!r.customMapName && (
                            <>
                              {MAP_SIZES.find((s) => s.id === (r.mapSize || 'medium'))?.name[lang]} ·{' '}
                            </>
                          )}
                          {r.gameMode === 'conquest'
                            ? isAr
                              ? 'سيطرة'
                              : 'Conquest'
                            : isAr
                            ? 'كلاسيكي'
                            : 'Classic'}{' '}
                          ·{' '}
                          {isAr
                            ? `سكان ${(r.matchRules || DEFAULT_MATCH_RULES).popCap}`
                            : `Pop ${(r.matchRules || DEFAULT_MATCH_RULES).popCap}`}{' '}
                          · {r.playerCount}/{r.maxPlayers}
                        </div>
                      </div>
                      <button
                        disabled={r.status !== 'lobby' || r.playerCount >= r.maxPlayers}
                        onClick={() =>
                          lanClient.send({
                            type: 'join_room',
                            code: r.code,
                            name: playerName,
                            civId: playerCiv,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 text-white text-xs font-bold shrink-0"
                      >
                        {r.status !== 'lobby'
                          ? isAr
                            ? 'قيد اللعب'
                            : 'Playing'
                          : isAr
                          ? 'انضمام'
                          : 'Join'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* === INSIDE ROOM LOBBY === */
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between bg-[#211c16] border border-[#d4a94d]/40 rounded-lg p-3">
              <div>
                <div className="text-[10px] text-[#a8a29e]">{isAr ? 'رمز الغرفة' : 'Room Code'}</div>
                <div className="text-2xl font-mono font-bold tracking-widest text-[#fde68a]">{lanRoom.code}</div>
              </div>
              <div className="text-end text-xs text-[#cbd5e1]">
                <div className="font-semibold text-[#f7f0e3]">
                  {lanRoom.customMapName || MAP_TYPES.find((m) => m.id === lanRoom.mapType)?.name[lang]}
                  {!lanRoom.customMapName && (
                    <span className="text-[#d4a94d] text-[11px] ms-1.5">
                      ({MAP_SIZES.find((s) => s.id === (lanRoom.mapSize || 'medium'))?.name[lang]})
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-sky-300">
                  {lanRoom.lanMode === 'coop_1ai'
                    ? isAr
                      ? 'تعاوني: لاعبان ضد ذكاء 1'
                      : 'Co-op: 2 vs 1 AI'
                    : lanRoom.lanMode === 'coop_2ai'
                    ? isAr
                      ? 'تعاوني: لاعبان ضد ذكائين'
                      : 'Co-op: 2 vs 2 AIs'
                    : isAr
                    ? 'مواجهة: 1 ضد 1'
                    : '1v1 PvP'}
                  {' · '}
                  {lanRoom.gameMode === 'conquest'
                    ? isAr
                      ? 'السيطرة'
                      : 'Conquest'
                    : isAr
                    ? 'كلاسيكي'
                    : 'Classic'}
                  {typeof lanPingMs === 'number' ? ` · ${lanPingMs}ms` : ''}
                </div>
                <div className="text-[10px] text-[#d4a94d]/90 mt-0.5">
                  {STARTING_RESOURCES_PRESETS.find((sr) => sr.id === (lanRoom.matchRules?.startingResources || 'normal'))
                    ?.name[lang]}{' '}
                  · {isAr ? `سكان ${lanRoom.matchRules?.popCap || 80}` : `Pop ${lanRoom.matchRules?.popCap || 80}`} ·{' '}
                  {STARTING_ERA_PRESETS.find((se) => se.id === (lanRoom.matchRules?.startingEra || 'standard'))?.name[
                    lang
                  ]}
                </div>
                {lanRoom.lanMode !== 'pvp' && (
                  <div className="text-[10px] text-teal-300 mt-0.5">
                    {isAr ? 'ضد' : 'vs'} {CIVILIZATIONS[lanRoom.enemyCiv || 'byzantine'].name[lang]} ·{' '}
                    {AI_PERSONALITIES.find((ap) => ap.id === (lanRoom.aiPersonality || 'balanced'))?.name[lang]} (
                    {lanRoom.aiDifficulty === 'easy'
                      ? isAr
                        ? 'سهل'
                        : 'Easy'
                      : lanRoom.aiDifficulty === 'hard'
                      ? isAr
                        ? 'صعب'
                        : 'Hard'
                      : isAr
                      ? 'متوسط'
                      : 'Normal'}
                    )
                  </div>
                )}
              </div>
            </div>

            {/* Players 1 & 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['host', 'guest'] as const).map((slotKey) => {
                const slot = lanRoom.players.find(
                  (pl) =>
                    pl.slotKey === slotKey || (slotKey === 'host' ? pl.faction === 'player' : pl.faction !== 'player')
                );
                const isMe = lanSlotKey === slotKey;
                const isCoop = lanRoom.lanMode !== 'pvp';
                const cardClass =
                  slotKey === 'host'
                    ? 'bg-sky-950/30 border-sky-400/35'
                    : isCoop
                    ? 'bg-teal-950/30 border-teal-400/35'
                    : 'bg-red-950/30 border-red-400/35';
                const roleLabel =
                  slotKey === 'host'
                    ? isAr
                      ? 'المضيف (أزرق)'
                      : 'Host (Blue)'
                    : isCoop
                    ? isAr
                      ? 'الحليف (أخضر مائي)'
                      : 'Ally (Teal)'
                    : isAr
                    ? 'الضيف (أحمر)'
                    : 'Guest (Red)';
                return (
                  <div key={slotKey} className={`p-3 rounded-lg border ${cardClass}`}>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-bold text-[#f7f0e3]">
                        {roleLabel}
                        {isMe ? (isAr ? ' · أنت' : ' · You') : ''}
                      </span>
                      {slot && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            slot.ready ? 'bg-emerald-900/75 text-emerald-200' : 'bg-stone-800 text-stone-300'
                          }`}
                        >
                          {slot.ready ? (isAr ? 'جاهز ✓' : 'Ready ✓') : isAr ? 'يستعد' : 'Waiting'}
                        </span>
                      )}
                    </div>
                    {slot ? (
                      <>
                        <div className="text-sm font-bold text-[#fde68a] truncate">{slot.name}</div>
                        {isMe ? (
                          <select
                            value={slot.civId}
                            onChange={(e) => {
                              const nextCiv = e.target.value as CivId;
                              setPlayerCiv(nextCiv);
                              lanClient.send({ type: 'lobby_update', civId: nextCiv });
                            }}
                            className="mt-2 w-full px-2 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-[#f7f0e3]"
                          >
                            {CIV_LIST.map((cid) => (
                              <option key={cid} value={cid} className="bg-[#181410]">
                                {CIVILIZATIONS[cid].name[lang]} — {CIVILIZATIONS[cid].bonuses[2][lang]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="mt-1.5 text-xs text-[#cbd5e1]">
                            {CIVILIZATIONS[slot.civId].name[lang]}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="py-3 text-xs text-[#a8a29e]">
                        {isAr ? 'بانتظار انضمام اللاعب الثاني عبر Wi-Fi...' : 'Waiting for Player 2 to join over Wi-Fi...'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Host settings */}
            {lanSlotKey === 'host' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'pvp', ar: '1 ضد 1 (PvP)', en: '1v1 PvP' },
                      { id: 'coop_1ai', ar: '2 ضد ذكاء 1', en: '2v1 Co-op AI' },
                      { id: 'coop_2ai', ar: '2 ضد ذكائين', en: '2v2 Co-op AI' },
                    ] as { id: LanMode; ar: string; en: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setLanMode(opt.id);
                        lanClient.send({ type: 'lobby_update', lanMode: opt.id });
                      }}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors border ${
                        lanRoom.lanMode === opt.id
                          ? opt.id === 'pvp'
                            ? 'bg-[#d4a94d] text-[#141210] border-[#d4a94d]'
                            : 'bg-teal-400 text-[#0f172a] border-teal-300'
                          : 'bg-black/40 text-[#cbd5e1] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={
                      lanRoom.customMapName && selectedCustomMapId
                        ? `custom:${selectedCustomMapId}`
                        : lanRoom.mapType
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('custom:')) {
                        const cid = val.slice(7);
                        const cm = savedCustomMaps.find((m) => m.id === cid) || null;
                        setSelectedCustomMapId(cid);
                        lanClient.send({ type: 'lobby_update', customMap: cm });
                      } else {
                        const mt = val as MapType;
                        setSelectedCustomMapId(null);
                        setMapType(mt);
                        lanClient.send({ type: 'lobby_update', mapType: mt, customMap: null });
                      }
                    }}
                    className="px-2.5 py-2 rounded bg-black/45 border border-white/15 text-xs text-[#f7f0e3]"
                  >
                    {MAP_TYPES.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#181410]">
                        {m.name[lang]}
                      </option>
                    ))}
                    {savedCustomMaps.length > 0 && (
                      <optgroup label={isAr ? 'خرائطك المخصصة' : 'Custom Maps'} className="bg-[#181410]">
                        {savedCustomMaps.map((cm) => (
                          <option key={cm.id} value={`custom:${cm.id}`} className="bg-[#181410]">
                            ★ {cm.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <select
                    value={lanRoom.gameMode}
                    onChange={(e) => {
                      const gm = e.target.value as 'classic' | 'conquest';
                      setGameMode(gm);
                      lanClient.send({ type: 'lobby_update', gameMode: gm });
                    }}
                    className="px-2.5 py-2 rounded bg-black/45 border border-white/15 text-xs text-[#f7f0e3]"
                  >
                    <option value="classic" className="bg-[#181410]">
                      {isAr ? 'كلاسيكي' : 'Classic'}
                    </option>
                    <option value="conquest" className="bg-[#181410]">
                      {isAr ? 'سيطرة' : 'Conquest'}
                    </option>
                  </select>
                </div>

                <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 ${lanRoom.customMapName ? 'opacity-55' : ''}`}>
                  {MAP_SIZES.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      disabled={Boolean(lanRoom.customMapName)}
                      onClick={() => {
                        setMapSize(ms.id);
                        lanClient.send({ type: 'lobby_update', mapSize: ms.id });
                      }}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors border flex items-center justify-center gap-1 ${
                        (lanRoom.mapSize || 'medium') === ms.id && !lanRoom.customMapName
                          ? 'bg-[#d4a94d] text-[#141210] border-[#d4a94d]'
                          : 'bg-black/40 text-[#cbd5e1] border-white/10 hover:border-white/25 disabled:cursor-not-allowed'
                      }`}
                    >
                      <span>{ms.name[lang]}</span>
                      <span className="text-[9px] font-mono opacity-80">
                        {ms.tiles}×{ms.tiles}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={lanRoom.matchRules?.startingResources || 'normal'}
                    onChange={(e) => {
                      const nextRules: MatchRules = {
                        ...(lanRoom.matchRules || DEFAULT_MATCH_RULES),
                        startingResources: e.target.value as StartingResourcesPreset,
                      };
                      setMatchRules(nextRules);
                      lanClient.send({ type: 'lobby_update', matchRules: nextRules });
                    }}
                    className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                  >
                    {STARTING_RESOURCES_PRESETS.map((sr) => (
                      <option key={sr.id} value={sr.id} className="bg-[#181410]">
                        {sr.name[lang]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={lanRoom.matchRules?.popCap || 80}
                    onChange={(e) => {
                      const nextRules: MatchRules = {
                        ...(lanRoom.matchRules || DEFAULT_MATCH_RULES),
                        popCap: Number(e.target.value) as PopCapOption,
                      };
                      setMatchRules(nextRules);
                      lanClient.send({ type: 'lobby_update', matchRules: nextRules });
                    }}
                    className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                  >
                    {POP_CAP_OPTIONS.map((pc) => (
                      <option key={pc} value={pc} className="bg-[#181410]">
                        {isAr ? `سكان ${pc}` : `Pop ${pc}`}
                      </option>
                    ))}
                  </select>
                  <select
                    value={lanRoom.matchRules?.startingEra || 'standard'}
                    onChange={(e) => {
                      const nextRules: MatchRules = {
                        ...(lanRoom.matchRules || DEFAULT_MATCH_RULES),
                        startingEra: e.target.value as StartingEraPreset,
                      };
                      setMatchRules(nextRules);
                      lanClient.send({ type: 'lobby_update', matchRules: nextRules });
                    }}
                    className="px-2 py-1.5 rounded bg-black/45 border border-white/15 text-[11px] text-[#f7f0e3]"
                  >
                    {STARTING_ERA_PRESETS.map((se) => (
                      <option key={se.id} value={se.id} className="bg-[#181410]">
                        {se.name[lang]}
                      </option>
                    ))}
                  </select>
                </div>

                {lanRoom.lanMode !== 'pvp' && (
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={lanRoom.aiDifficulty}
                      onChange={(e) => {
                        const d = e.target.value as Difficulty;
                        setDifficulty(d);
                        lanClient.send({ type: 'lobby_update', aiDifficulty: d });
                      }}
                      className="px-2 py-2 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                    >
                      <option value="easy" className="bg-[#181410]">
                        {isAr ? 'الذكاء: سهل' : 'AI: Easy'}
                      </option>
                      <option value="normal" className="bg-[#181410]">
                        {isAr ? 'الذكاء: متوسط' : 'AI: Normal'}
                      </option>
                      <option value="hard" className="bg-[#181410]">
                        {isAr ? 'الذكاء: صعب' : 'AI: Hard'}
                      </option>
                    </select>
                    <select
                      value={lanRoom.aiPersonality || 'balanced'}
                      onChange={(e) => {
                        const ap = e.target.value as AIPersonality;
                        setAiPersonality(ap);
                        lanClient.send({ type: 'lobby_update', aiPersonality: ap });
                      }}
                      className="px-2 py-2 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                    >
                      {AI_PERSONALITIES.map((ap) => (
                        <option key={ap.id} value={ap.id} className="bg-[#181410]">
                          {ap.name[lang]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={lanRoom.enemyCiv}
                      onChange={(e) => {
                        const ec = e.target.value as CivId;
                        setEnemyCiv(ec);
                        lanClient.send({ type: 'lobby_update', enemyCiv: ec });
                      }}
                      className="px-2 py-2 rounded bg-black/45 border border-teal-400/30 text-xs text-[#f7f0e3]"
                    >
                      {CIV_LIST.map((cid) => (
                        <option key={cid} value={cid} className="bg-[#181410]">
                          {CIVILIZATIONS[cid].name[lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Lobby Action Buttons */}
            {(() => {
              const guestSlot = lanRoom.players.find((p) => p.slotKey === 'guest' || p.faction !== 'player');
              const guestReady = Boolean(guestSlot?.ready);
              const startLabel =
                lanRoom.lanMode === 'coop_1ai'
                  ? isAr
                    ? 'ابدأ معركة 2 ضد ذكاء واحد!'
                    : 'Start 2v1 Co-op Match!'
                  : lanRoom.lanMode === 'coop_2ai'
                  ? isAr
                    ? 'ابدأ معركة 2 ضد ذكائين!'
                    : 'Start 2v2 Co-op Match!'
                  : isAr
                  ? 'ابدأ المباراة ضد صديقك!'
                  : 'Start PvP Match!';
              return (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {lanSlotKey === 'guest' && (
                    <button
                      onClick={() => lanClient.send({ type: 'lobby_update', ready: !guestReady })}
                      className={`flex-1 py-2.5 px-4 rounded-lg font-bold text-sm transition-colors ${
                        guestReady ? 'bg-emerald-700 text-white' : 'bg-[#d4a94d] text-[#141210]'
                      }`}
                    >
                      {guestReady
                        ? isAr
                          ? 'جاهز ✓ (اضغط للإلغاء)'
                          : 'Ready ✓ (Click to Unready)'
                        : isAr
                        ? 'تأكيد الجاهزية'
                        : 'Mark Ready'}
                    </button>
                  )}
                  {lanSlotKey === 'host' && (
                    <button
                      disabled={!guestReady}
                      onClick={() => lanClient.send({ type: 'start_match' })}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-[#d4a94d] hover:bg-[#e5bf69] disabled:opacity-45 text-[#141210] font-bold text-sm"
                    >
                      {guestReady
                        ? startLabel
                        : isAr
                        ? 'بانتظار جاهزية اللاعب الثاني...'
                        : 'Waiting for Player 2 Ready...'}
                    </button>
                  )}
                  <button
                    onClick={onLeaveRoom}
                    className="flex items-center gap-1 px-3 py-2.5 rounded-lg bg-[#26211c] text-xs font-semibold text-red-300 hover:bg-[#342d26]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مغادرة' : 'Leave'}</span>
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
