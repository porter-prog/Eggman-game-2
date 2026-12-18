import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Cog,
  Crosshair,
  Eye,
  Factory,
  FlaskConical,
  Globe2,
  Home,
  Map as MapIcon,
  Orbit,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { BadnikIcon, ChaosEmeraldSvg, EggmanCrest, MasterEmeraldSvg, PortraitSvg, SolEmeraldSvg } from './components/Art';
import { LocationDrawer } from './components/LocationDrawer';
import {
  BattlePlannerModal,
  BattleReportModal,
  BlackoutOverlay,
  EmeraldStorageModal,
  EndingModal,
  InteractiveEventModal,
  RivalInterceptModal,
  SettingsModal,
  TitleScreen,
} from './components/Modals';
import { DeathEggPanel, FactoryPanel, IntelPanel, LabPanel } from './components/Panels';
import { WorldViewport, type WorldViewportHandle } from './components/WorldViewport';
import { sfx } from './game/audio';
import { LOC_MAP } from './game/data';
import {
  advanceNarrativeLine,
  assignEmerald,
  bribeChaotix,
  bribeRouge,
  assignSpecialGem,
  buildEggCarrier,
  cancelMove,
  chooseNarrativeOption,
  computeEconomy,
  constructBuilding,
  craftFakeEmerald,
  createArmy,
  debugGrantGem,
  debugGrantResources,
  debugTriggerBlackout,
  debugTriggerEvent,
  createInitialState,
  deployCloak,
  dismissBattleReport,
  dismissToast,
  endTurn,
  fireCyberEmp,
  fireOrbitalStrike,
  fireVictoryBeam,
  getOwnedEmeralds,
  getOwnedSolEmeralds,
  getTravelTurns,
  getUnitCombatPower,
  installDampener,
  interceptRival,
  moveUnit,
  performUnitAction,
  placateShadow,
  plantFakeEmerald,
  queueBadnik,
  recallEggmanToDeathEgg,
  recalibrateDeathEgg,
  reinforceAllToUnit,
  reinforceGarrison,
  repairBlackoutNode,
  researchTech,
  resolveAssault,
  resolveRivalDuel,
  skipToChoices,
  startNewCampaign,
  toggleAutoAssault,
  upgradeDeathEgg,
  warpEggman,
} from './game/engine';
import { loc, UI } from './game/i18n';
import type {
  ActiveTab,
  Difficulty,
  GameSettings,
  GameState,
  Lang,
  LayerToggles,
  MapFilter,
  MapMode,
  RivalActorId,
} from './game/types';

const SAVE_KEY = 'eggman_sovereign_save_v3';
const SETTINGS_KEY = 'eggman_sovereign_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  blackoutMinigames: true,
  defaultAutoAssault: true,
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || typeof parsed.turn !== 'number' || !parsed.mysteries || !parsed.seenEvents || !parsed.solEmeralds || !parsed.masterEmerald) return null;
    return { ...parsed, started: false, toasts: [], pillars: [] };
  } catch {
    return null;
  }
}

export function App() {
  const saved = useMemo(() => loadSavedState(), []);
  const [hasSave, setHasSave] = useState<boolean>(!!saved);
  const [state, setState] = useState<GameState>(() => saved ?? createInitialState('tyrant', 'ru'));

  const [tab, setTab] = useState<ActiveTab>('map');
  const [mapMode, setMapMode] = useState<MapMode>('globe');
  const [mapFilter, setMapFilter] = useState<MapFilter>('orbital');
  const [layers, setLayers] = useState<LayerToggles>({
    gun: true,
    eggman: true,
    neutral: true,
    forces: true,
    crises: true,
    orbit: true,
    arcs: true,
  });

  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
  const [armedUnitId, setArmedUnitId] = useState<string | null>(null);
  const [orbitalStrikeMode, setOrbitalStrikeMode] = useState(false);
  const [warpMode, setWarpMode] = useState(false);
  const [battleTarget, setBattleTarget] = useState<{ unitId: string; locationId: string } | null>(null);
  const [rivalModalId, setRivalModalId] = useState<RivalActorId | null>(null);
  const [muted, setMuted] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    sfx.click();
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const viewportRef = useRef<WorldViewportHandle | null>(null);
  const eco = useMemo(() => computeEconomy(state), [state]);
  const ownedEmeralds = useMemo(() => getOwnedEmeralds(state), [state]);
  const ownedSolEmeralds = useMemo(() => getOwnedSolEmeralds(state), [state]);
  const hasMasterEmerald = state.masterEmerald?.holder.type === 'deathegg';

  useEffect(() => {
    if (!state.started || state.ending) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, toasts: [], pillars: [] }));
      setHasSave(true);
    } catch { /* ignore */ }
  }, [state]);

  useEffect(() => {
    if (state.blackout.active) {
      document.title = '⚠ [BLACKOUT] // DEATH EGG OFFLINE';
      setTab('map'); setMapMode('globe'); setSelectedLocId(null); setArmedUnitId(null);
      setOrbitalStrikeMode(false); setWarpMode(false); setBattleTarget(null); setRivalModalId(null);
    } else {
      document.title = 'EGGMAN EMPIRE // CHAOS SOVEREIGN';
    }
  }, [state.blackout.active]);

  useEffect(() => {
    if (state.toasts.length === 0) return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        const next = prev.toasts.filter((x) => now - x.createdAt < 6500);
        return next.length === prev.toasts.length ? prev : { ...prev, toasts: next };
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [state.toasts.length]);

  const focusLocation = useCallback((locId: string) => {
    const def = LOC_MAP[locId];
    if (!def) return;
    setTab('map');
    setSelectedLocId(locId);
    viewportRef.current?.focusOn(def.u, def.v);
  }, []);

  const handleSelectLocation = useCallback(
    (locId: string) => {
      if (state.blackout.active) return;
      if (warpMode) {
        setState((prev) => warpEggman(prev, locId));
        setWarpMode(false);
        setSelectedLocId(locId);
        return;
      }
      if (orbitalStrikeMode) {
        if (state.locations[locId]?.faction !== 'eggman') {
          setState((prev) => fireOrbitalStrike(prev, locId));
          setOrbitalStrikeMode(false);
          setSelectedLocId(locId);
        }
        return;
      }
      if (armedUnitId) {
        setState((prev) => moveUnit(prev, armedUnitId, locId));
        setArmedUnitId(null);
        setSelectedLocId(locId);
        return;
      }
      sfx.click();
      setSelectedLocId(locId);
      const def = LOC_MAP[locId];
      if (def) viewportRef.current?.focusOn(def.u, def.v);
    },
    [armedUnitId, orbitalStrikeMode, warpMode, state.blackout.active, state.locations],
  );

  const handleRightClickLocation = useCallback(
    (locId: string) => {
      if (state.blackout.active) return;
      if (armedUnitId) {
        setState((prev) => moveUnit(prev, armedUnitId, locId));
        setArmedUnitId(null);
        return;
      }
      // Smart quick-order: pick closest ready combat army (or Eggman if sending to a mystery!)
      const hasMyst = state.mysteries.some((m) => !m.resolved && m.locationId === locId);
      const ready = state.units.filter((u) => u.disabledTurns === 0 && !u.targetLocationId);
      if (ready.length === 0) return;
      let pick = ready[0];
      if (hasMyst) {
        const eg = ready.find((u) => u.kind === 'eggman');
        if (eg) pick = eg;
      } else {
        const combat = ready.filter((u) => u.kind === 'army' || u.kind === 'egg_carrier' || u.kind === 'metal_sonic');
        const pool = combat.length > 0 ? combat : ready;
        pool.sort((a, b) => getTravelTurns(state, a, locId) - getTravelTurns(state, b, locId));
        pick = pool[0];
      }
      setState((prev) => moveUnit(prev, pick.id, locId));
    },
    [armedUnitId, state],
  );

  const handleSelectUnit = useCallback(
    (unitId: string) => {
      if (state.blackout.active) return;
      const u = state.units.find((x) => x.id === unitId);
      if (!u || u.disabledTurns > 0) return;
      sfx.click();
      // Clicking a unit pin or card IMMEDIATELY arms it for 1-click movement!
      setArmedUnitId((cur) => (cur === unitId ? null : unitId));
      const focusId = u.targetLocationId ?? u.locationId;
      setSelectedLocId(focusId);
      const def = LOC_MAP[focusId];
      if (def) viewportRef.current?.focusOn(def.u, def.v);
    },
    [state.blackout.active, state.units],
  );

  const handleSelectRival = useCallback(
    (rivalId: RivalActorId) => {
      if (state.blackout.active) return;
      if (armedUnitId) {
        setState((prev) => interceptRival(prev, armedUnitId, rivalId));
        setArmedUnitId(null);
        return;
      }
      sfx.click();
      setRivalModalId(rivalId);
    },
    [armedUnitId, state.blackout.active],
  );

  const handleEndTurn = useCallback(() => {
    if (state.blackout.active || state.pendingEmerald || state.battleReport || state.activeEvent || state.ending) return;
    setArmedUnitId(null);
    setOrbitalStrikeMode(false);
    setWarpMode(false);
    setState((prev) => endTurn(prev));
  }, [state.blackout.active, state.pendingEmerald, state.battleReport, state.activeEvent, state.ending]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (!state.started || state.ending) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape') {
        if (armedUnitId) setArmedUnitId(null);
        else if (orbitalStrikeMode) setOrbitalStrikeMode(false);
        else if (warpMode) setWarpMode(false);
        else if (battleTarget) setBattleTarget(null);
        else if (rivalModalId) setRivalModalId(null);
        else if (tab !== 'map') setTab('map');
        else if (selectedLocId) setSelectedLocId(null);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (state.activeEvent) {
          e.preventDefault();
          const ev = state.activeEvent;
          if (ev.resolved || ev.lineIdx < ev.lines.length - 1) setState((p) => advanceNarrativeLine(p));
          return;
        }
        if (state.battleReport) {
          e.preventDefault();
          setState((p) => dismissBattleReport(p));
          return;
        }
        if (state.blackout.active) return;
        if (e.key === 'Enter') handleEndTurn();
        return;
      }
      if (state.blackout.active) return;
      if (e.key === '1') { sfx.tab(); setTab('map'); }
      if (e.key === '2') { sfx.tab(); setTab('factory'); }
      if (e.key === '3') { sfx.tab(); setTab('lab'); }
      if (e.key === '4') { sfx.tab(); setTab('deathegg'); }
      if (e.key === '5') { sfx.tab(); setTab('intel'); }
      if (e.key === 'g' || e.key === 'G' || e.key === 'п' || e.key === 'П') { sfx.click(); setMapMode((m) => (m === 'globe' ? 'flat' : 'globe')); }
      if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') handleSelectUnit('eggman');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.started, state.ending, state.blackout.active, state.activeEvent, state.battleReport, settingsOpen, armedUnitId, orbitalStrikeMode, warpMode, battleTarget, rivalModalId, tab, selectedLocId, handleEndTurn, handleSelectUnit]);

  const { lang } = state;
  const showHud = state.started && !state.blackout.active;
  const eggmanUnit = state.units.find((u) => u.kind === 'eggman');
  const armedUnit = armedUnitId ? state.units.find((u) => u.id === armedUnitId) ?? null : null;
  const hasWarp = state.researchedTechs.includes('warp_topaz');

  const toggleLayer = (key: keyof LayerToggles) => { sfx.click(); setLayers((p) => ({ ...p, [key]: !p[key] })); };

  const handleStartNew = () => {
    sfx.startAmbient(); sfx.emerald();
    const fresh = startNewCampaign(state.difficulty, state.lang);
    setState(fresh); setTab('map'); setMapMode('globe'); setSelectedLocId('metropolis'); setArmedUnitId(null);
    viewportRef.current?.focusOn(LOC_MAP.metropolis.u, LOC_MAP.metropolis.v, 3.85);
  };

  const handleContinue = () => {
    sfx.startAmbient(); sfx.tab();
    const loaded = loadSavedState();
    if (loaded) {
      setState({ ...loaded, started: true, lang: state.lang }); setTab('map');
      const eg = loaded.units.find((u) => u.kind === 'eggman');
      const fid = eg ? eg.targetLocationId ?? eg.locationId : 'metropolis';
      viewportRef.current?.focusOn(LOC_MAP[fid].u, LOC_MAP[fid].v, 3.9);
    }
  };

  const tabItems: { id: ActiveTab; label: { ru: string; en: string }; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'map', label: UI.tabMap, icon: Globe2 },
    { id: 'factory', label: UI.tabFactory, icon: Factory },
    { id: 'lab', label: UI.tabLab, icon: FlaskConical },
    { id: 'deathegg', label: UI.tabDeathEgg, icon: Orbit, badge: state.deathEgg.faultActive ? 1 : undefined },
    { id: 'intel', label: UI.tabIntel, icon: Eye },
  ];

  // 4 clean, genuinely useful filters (thermal removed!)
  const filterItems: { id: MapFilter; label: { ru: string; en: string }; dot: string }[] = [
    { id: 'orbital', label: UI.filterOrbital, dot: '#38bdf8' },
    { id: 'tactical', label: UI.filterTactical, dot: '#2563eb' },
    { id: 'emerald', label: UI.filterEmerald, dot: '#19e67b' },
    { id: 'political', label: UI.filterPolitical, dot: '#f5b324' },
  ];

  const layerItems: { key: keyof LayerToggles; label: { ru: string; en: string }; color: string }[] = [
    { key: 'gun', label: UI.layerGun, color: '#2b9cff' },
    { key: 'eggman', label: UI.layerEggman, color: '#ff2447' },
    { key: 'neutral', label: UI.layerNeutral, color: '#18d98a' },
    { key: 'forces', label: UI.layerForces, color: '#f7c948' },
    { key: 'crises', label: UI.layerCrises, color: '#ff7a1a' },
    { key: 'orbit', label: UI.layerOrbit, color: '#38bdf8' },
    { key: 'arcs', label: UI.layerArcs, color: '#e2e8f0' },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#04070e]">
      <WorldViewport
        ref={viewportRef}
        state={state}
        mode={mapMode}
        filter={mapFilter}
        layers={layers}
        selectedLocationId={selectedLocId}
        dispatchUnitId={armedUnitId}
        orbitalStrikeMode={orbitalStrikeMode}
        warpMode={warpMode}
        isTitleScreen={!state.started}
        onSelectLocation={handleSelectLocation}
        onRightClickLocation={handleRightClickLocation}
        onSelectUnit={handleSelectUnit}
        onSelectRival={handleSelectRival}
      />

      {!state.started && (
        <TitleScreen
          lang={state.lang}
          difficulty={state.difficulty}
          hasSave={hasSave}
          onSetLang={(l: Lang) => { sfx.click(); setState((p) => ({ ...p, lang: l })); }}
          onSetDifficulty={(d: Difficulty) => { sfx.click(); setState((p) => ({ ...p, difficulty: d })); }}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenSettings={() => { sfx.click(); setSettingsOpen(true); }}
        />
      )}

      {/* SOLID TOP COMMAND BAR */}
      {showHud && (
        <header className="fixed top-2.5 inset-x-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto egg-panel egg-cut-sm px-2.5 py-1.5 flex items-center gap-2 min-w-0">
            <EggmanCrest className="w-7 h-7 shrink-0" />
            <div className="hidden sm:block leading-tight pr-2 border-r border-[#2b3852]">
              <div className="font-display text-xs font-black text-white tracking-wider">{loc(lang, UI.turn)} {state.turn}</div>
              <div className="font-mono-num text-[9px] text-rose-300 uppercase">{loc(lang, UI.act)} {state.act === 1 ? 'I' : state.act === 2 ? 'II' : 'III'}</div>
            </div>
            <nav className="flex items-center gap-1">
              {tabItems.map((it) => {
                const Icon = it.icon;
                const active = tab === it.id;
                return (
                  <button key={it.id} type="button" onClick={() => { sfx.tab(); setTab(it.id); }} className={`relative px-2 sm:px-2.5 py-1.5 rounded font-display text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 cursor-pointer ${active ? 'bg-rose-600 text-white' : 'text-slate-200 hover:bg-[#1a2438]'}`}>
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{loc(lang, it.label)}</span>
                    {it.badge && <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping absolute -top-0.5 -right-0.5" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pointer-events-auto hidden xl:flex egg-panel egg-cut-sm px-3.5 py-1.5 items-center gap-4 font-mono-num text-xs">
            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border-2 border-amber-400" /><span className="text-amber-300 font-bold">{state.rings}</span><span className={`text-[9px] ${eco.ringsIncome >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{eco.ringsIncome >= 0 ? `+${eco.ringsIncome}` : eco.ringsIncome}</span></div>
            <div className="flex items-center gap-1.5"><Cog className="w-3.5 h-3.5 text-slate-300" /><span className="text-white font-bold">{state.scrap}</span><span className="text-[9px] text-slate-300">+{eco.scrapIncome}</span></div>
            <div className="flex items-center gap-1.5"><FlaskConical className="w-3.5 h-3.5 text-cyan-300" /><span className="text-cyan-200 font-bold">{state.science}</span><span className="text-[9px] text-cyan-300">+{eco.scienceIncome}</span></div>
            <div className="flex items-center gap-1.5"><Eye className="w-3.5 h-3.5 text-emerald-300" /><span className="text-emerald-200 font-bold">{state.intel}</span><span className="text-[9px] text-emerald-300">+{eco.intelIncome}</span></div>
            <div className="flex items-center gap-1"><Zap className={`w-3.5 h-3.5 ${eco.powerNet >= 0 ? 'text-amber-300' : 'text-rose-500 animate-pulse'}`} /><span className={`font-bold ${eco.powerNet >= 0 ? 'text-white' : 'text-rose-400'}`}>{eco.powerProduced}/{eco.powerConsumed}</span></div>
            {/* Emeralds Widget — clicks open DEATH EGG vault! Sol Emeralds appear below only after getting 1st; Master Emerald appears to the right only after stealing it! */}
            <button
              type="button"
              onClick={() => { sfx.tab(); setTab('deathegg'); }}
              className="flex items-center gap-2 pl-2.5 border-l border-[#2b3852] hover:opacity-90 cursor-pointer"
              title={lang === 'ru' ? 'Открыть хранилище Яйца Смерти' : 'Open Death Egg Vault'}
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1">
                  {ownedEmeralds.slice(0, 7).map((e) => <ChaosEmeraldSvg key={e.id} color={e.color} size={15} />)}
                  {Array.from({ length: 7 - ownedEmeralds.length }).map((_, i) => <span key={i} className="w-2 h-2 rotate-45 border border-slate-500 bg-[#05070c]" />)}
                  <span className="ml-1 text-[10px] text-emerald-300 font-bold">{ownedEmeralds.length}/7</span>
                </div>
                {state.discoveredSolEmeralds && (
                  <div className="flex items-center gap-1">
                    {Object.values(state.solEmeralds).map((se) => (
                      <SolEmeraldSvg key={se.id} color={se.color} size={10} empty={se.holder.type !== 'deathegg'} />
                    ))}
                    <span className="ml-1 text-[9px] text-orange-300 font-bold">{ownedSolEmeralds.length}/7</span>
                  </div>
                )}
              </div>
              {state.discoveredMasterEmerald && (
                <div className="pl-1.5 border-l border-emerald-500/40 flex items-center" title={lang === 'ru' ? 'Мастер-Изумруд' : 'Master Emerald'}>
                  <MasterEmeraldSvg size={28} empty={!hasMasterEmerald} />
                </div>
              )}
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <div className="egg-panel egg-cut-sm p-1 flex items-center gap-0.5">
              <button type="button" onClick={() => { sfx.click(); setState((p) => ({ ...p, lang: lang === 'ru' ? 'en' : 'ru' })); }} className="px-2 py-1 rounded hover:bg-[#1a2438] font-mono-num text-[10px] font-bold text-slate-100 cursor-pointer">{lang.toUpperCase()}</button>
              <button type="button" onClick={() => { sfx.click(); setSettingsOpen(true); }} className="p-1.5 rounded hover:bg-[#1a2438] text-slate-100 hover:text-amber-300 cursor-pointer" title="Settings"><Settings className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setMuted(sfx.toggleMute())} className="p-1.5 rounded hover:bg-[#1a2438] text-slate-100 cursor-pointer">{muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}</button>
              <button type="button" onClick={() => setState((p) => ({ ...p, started: false }))} className="p-1.5 rounded hover:bg-[#1a2438] text-slate-100 cursor-pointer"><Home className="w-3.5 h-3.5" /></button>
            </div>
            <button type="button" onClick={handleEndTurn} className="egg-cut-sm px-3.5 sm:px-4 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-amber-500 text-white font-display text-[11px] font-black tracking-wider uppercase flex items-center gap-1 cursor-pointer">
              <span>{loc(lang, UI.endTurn)}</span><ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      )}

      {/* COMPACT RESOURCES ON SMALL SCREENS */}
      {showHud && (
        <div className="xl:hidden fixed top-[58px] left-1/2 -translate-x-1/2 z-20 egg-panel rounded px-3 py-1 flex items-center gap-3 font-mono-num text-[10px]">
          <span className="text-amber-300 font-bold">{state.rings}R</span>
          <span className="text-white font-bold">{state.scrap}S</span>
          <span className="text-cyan-300 font-bold">{state.science}SC</span>
          <span className="text-emerald-300 font-bold">{state.intel}I</span>
          <span className={eco.powerNet >= 0 ? 'text-white' : 'text-rose-400'}>⚡{eco.powerProduced}/{eco.powerConsumed}</span>
          <button type="button" onClick={() => { sfx.tab(); setTab('deathegg'); }} className="flex items-center gap-1.5 cursor-pointer">
            <span className="text-emerald-300 font-bold">◆{ownedEmeralds.length}/7</span>
            {state.discoveredSolEmeralds && <span className="text-orange-300 font-bold">▪{ownedSolEmeralds.length}/7</span>}
            {state.discoveredMasterEmerald && <MasterEmeraldSvg size={16} empty={!hasMasterEmerald} />}
          </button>
        </div>
      )}

      {/* MAP MODE & 4 FILTERS */}
      {showHud && tab === 'map' && (
        <div className="fixed top-[62px] xl:top-[66px] left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 mt-7 xl:mt-0 px-2">
          <div className="egg-panel rounded-full p-1 flex items-center gap-0.5">
            <button type="button" onClick={() => { sfx.click(); setMapMode('globe'); }} className={`px-2.5 py-1 rounded-full font-display text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer ${mapMode === 'globe' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:text-white'}`}>
              <Globe2 className="w-3 h-3" /> {loc(lang, UI.modeGlobe)}
            </button>
            <button type="button" onClick={() => { sfx.click(); setMapMode('flat'); }} className={`px-2.5 py-1 rounded-full font-display text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer ${mapMode === 'flat' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:text-white'}`}>
              <MapIcon className="w-3 h-3" /> {loc(lang, UI.modeFlat)}
            </button>
          </div>
          <div className="egg-panel rounded-full p-1 flex items-center gap-0.5">
            {filterItems.map((f) => {
              const active = mapFilter === f.id;
              return (
                <button key={f.id} type="button" onClick={() => { sfx.click(); setMapFilter(f.id); }} className={`px-2.5 py-1 rounded-full font-display text-[10px] font-bold uppercase flex items-center gap-1.5 cursor-pointer ${active ? 'bg-[#1f2c47] text-white border border-slate-500' : 'text-slate-300 hover:text-white'}`}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: f.dot, boxShadow: active ? `0 0 8px ${f.dot}` : 'none' }} />
                  <span className="hidden sm:inline">{loc(lang, f.label)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ARMED UNIT / TARGETING BANNER */}
      {showHud && (armedUnit || orbitalStrikeMode || warpMode) && (
        <div className="fixed top-[106px] xl:top-[102px] left-1/2 -translate-x-1/2 z-30 egg-panel-crimson egg-cut-sm px-4 py-1.5 flex items-center gap-3 border-2 border-amber-400">
          <Crosshair className="w-4 h-4 text-amber-300" />
          <span className="font-display text-[11px] font-black uppercase tracking-wider text-amber-200">
            {warpMode
              ? lang === 'ru' ? 'ВАРП-ТОПАЗ: КЛИКНИТЕ ЛЮБУЮ ТОЧКУ (0 Х.)' : 'WARP TOPAZ: CLICK ANY LOCATION (0T)'
              : orbitalStrikeMode
              ? lang === 'ru' ? 'ВЫБЕРИТЕ ЦЕЛЬ ДЛЯ ОРБИТАЛЬНОГО УДАРА' : 'SELECT TARGET FOR ORBITAL STRIKE'
              : armedUnit
              ? lang === 'ru' ? `${armedUnit.name.ru} — КЛИКНИТЕ ЦЕЛЬ ИЛИ ГЕРОЯ` : `${armedUnit.name.en} — CLICK LOCATION OR HERO`
              : ''}
          </span>
          <button type="button" onClick={() => { setArmedUnitId(null); setOrbitalStrikeMode(false); setWarpMode(false); }} className="p-0.5 rounded bg-[#26324d] hover:bg-rose-600 text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* LEFT-SIDE EFFORTLESS SQUAD DOCK (Click = arm unit immediately! Auto-attack toggle!) */}
      {showHud && tab === 'map' && (
        <div className="fixed left-3 top-[116px] z-20 flex flex-col gap-1.5 w-[218px] max-w-[44vw]">
          <button type="button" onClick={() => { sfx.tab(); setTab('intel'); }} className="egg-panel egg-cut-sm px-2.5 py-1.5 border-l-2 border-l-amber-400 text-left hover:border-amber-300 cursor-pointer">
            <div className="font-mono-num text-[8px] tracking-[0.22em] text-amber-300 uppercase font-bold">
              {loc(lang, UI.act)} {state.act === 1 ? 'I' : state.act === 2 ? 'II' : 'III'} // OBJ
            </div>
            <div className="text-[10px] text-slate-100 leading-tight mt-0.5">
              {state.act === 1
                ? lang === 'ru' ? `1 Изумруд (${ownedEmeralds.length}/1) или 6 баз (${eco.ownedCount}/6)` : `1 Emerald (${ownedEmeralds.length}/1) or 6 bases (${eco.ownedCount}/6)`
                : state.act === 2
                ? lang === 'ru' ? `Фаза 4 (${state.deathEgg.phase}/4) / 4 Изумр. (${ownedEmeralds.length}/4)` : `Ph.4 (${state.deathEgg.phase}/4) / 4 Gems (${ownedEmeralds.length}/4)`
                : lang === 'ru' ? `Фаза 5 + 5 Изумр. или 60% (${Math.round((eco.ownedCount / eco.surfaceTotal) * 100)}%)` : `Ph.5 + 5 Gems or 60% (${Math.round((eco.ownedCount / eco.surfaceTotal) * 100)}%)`}
            </div>
          </button>

          {state.units.filter((u) => u.disabledTurns === 0).slice(0, 7).map((u) => {
            const isEgg = u.kind === 'eggman';
            const armed = armedUnitId === u.id;
            return (
              <div key={u.id} className={`egg-cut-sm flex items-center gap-1 p-1 pr-1.5 border transition-colors ${armed ? 'bg-[#2a121d] border-amber-400' : isEgg ? 'egg-panel-crimson' : 'egg-panel'}`}>
                <button type="button" onClick={() => handleSelectUnit(u.id)} className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer px-1">
                  {isEgg ? (
                    <PortraitSvg id="eggman" expression="smug" className="w-6.5 h-6.5 rounded-full shrink-0" />
                  ) : u.kind === 'metal_sonic' ? (
                    <PortraitSvg id="metal_sonic" expression="angry" className="w-6.5 h-6.5 rounded-full shrink-0" />
                  ) : u.kind === 'sage' ? (
                    <PortraitSvg id="sage" className="w-6.5 h-6.5 rounded-full shrink-0" />
                  ) : u.kind === 'egg_carrier' ? (
                    <BadnikIcon id="egg_carrier" className="w-6 h-6 shrink-0" />
                  ) : (
                    <BadnikIcon id="eggpawn" className="w-5.5 h-5.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className={`font-display text-[10px] font-extrabold uppercase truncate ${isEgg ? 'text-amber-300' : 'text-white'}`}>
                      {loc(lang, u.name)}
                    </div>
                    <div className="font-mono-num text-[9px] text-slate-300 truncate">
                      {u.targetLocationId
                        ? `→ ${loc(lang, LOC_MAP[u.targetLocationId].name)} (${u.eta}${loc(lang, UI.turnsShort)})`
                        : `ATK ${getUnitCombatPower(state, u)} • ${loc(lang, LOC_MAP[u.locationId].name)}`}
                    </div>
                  </div>
                </button>
                {u.targetLocationId && (
                  <button
                    type="button"
                    onClick={() => { sfx.click(); setState((p) => cancelMove(p, u.id)); }}
                    className="px-1.5 py-0.5 rounded bg-rose-950 hover:bg-rose-700 border border-rose-400 text-white font-mono-num text-[9px] font-black shrink-0 cursor-pointer"
                    title={lang === 'ru' ? 'Отменить приказ' : 'Cancel order'}
                  >
                    ✕
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { sfx.click(); setState((p) => toggleAutoAssault(p, u.id)); }}
                  className={`px-1 py-0.5 rounded font-mono-num text-[8px] font-black border shrink-0 cursor-pointer ${u.autoAssault ? 'bg-rose-700 border-rose-400 text-white' : 'bg-[#121929] border-[#334155] text-slate-400'}`}
                  title={lang === 'ru' ? 'Авто-атака при прибытии' : 'Auto-attack on arrival'}
                >
                  {u.autoAssault ? '⚔' : '—'}
                </button>
              </div>
            );
          })}

          {hasWarp && eggmanUnit && eggmanUnit.disabledTurns === 0 && (
            <button
              type="button"
              disabled={state.warpCooldown > 0}
              onClick={() => { sfx.click(); setWarpMode((w) => !w); setArmedUnitId(null); }}
              className="egg-cut-sm px-2.5 py-1.5 bg-cyan-950 hover:bg-cyan-900 disabled:opacity-45 border border-cyan-400 text-cyan-200 font-display text-[9px] font-black uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
            >
              <Zap className="w-3 h-3" />
              {state.warpCooldown > 0 ? `WARP (${state.warpCooldown}${loc(lang, UI.turnsShort)})` : lang === 'ru' ? 'ВАРП-ТОПАЗ (0 Х.)' : 'WARP TOPAZ (0T)'}
            </button>
          )}

          {state.mysteries.length > 0 && (
            <div className="mt-1 space-y-1">
              {state.mysteries.slice(0, 4).map((m) => (
                <button key={m.id} type="button" onClick={() => focusLocation(m.locationId)} className="w-full egg-panel egg-cut-sm px-2.5 py-1.5 flex items-center gap-1.5 border border-amber-400 hover:bg-[#1c1609] text-left cursor-pointer">
                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="font-display text-[9px] font-bold text-amber-100 truncate flex-1">{loc(lang, LOC_MAP[m.locationId].name)}</span>
                  {m.turnsLeft !== null && <span className="font-mono-num text-[9px] text-amber-300 font-bold shrink-0">{m.turnsLeft}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM LAYER TOGGLES */}
      {showHud && tab === 'map' && !state.activeEvent && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 egg-panel rounded-full px-2 py-1 flex items-center gap-1 max-w-[96vw] overflow-x-auto">
          {layerItems.map((it) => {
            const on = layers[it.key];
            return (
              <button
                key={it.key}
                type="button"
                onClick={() => toggleLayer(it.key)}
                className={`px-2.5 py-1 rounded-full font-display text-[10px] font-bold uppercase flex items-center gap-1.5 whitespace-nowrap border cursor-pointer ${on ? 'bg-[#141c2e] text-white' : 'bg-transparent text-slate-500 border-transparent opacity-60 hover:opacity-90'}`}
                style={{ borderColor: on ? it.color : 'transparent' }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: on ? it.color : '#475569' }} />
                {loc(lang, it.label)}
              </button>
            );
          })}
        </div>
      )}

      {/* TOAST STACK */}
      {showHud && state.toasts.length > 0 && (
        <div className="fixed left-3 bottom-14 z-30 flex flex-col gap-1.5 max-w-[295px] pointer-events-none">
          {state.toasts.slice(0, 3).map((t) => (
            <div
              key={t.id}
              onClick={() => { if (t.focusLocationId) focusLocation(t.focusLocationId); setState((p) => dismissToast(p, t.id)); }}
              className={`pointer-events-auto animate-slide-up egg-panel egg-cut-sm px-3 py-2 border-l-4 cursor-pointer ${t.tone === 'emerald' || t.tone === 'success' ? 'border-l-emerald-400' : t.tone === 'danger' ? 'border-l-rose-500' : t.tone === 'warn' ? 'border-l-amber-400' : 'border-l-sky-400'}`}
            >
              <div className="font-display text-[11px] font-bold text-white uppercase">{loc(lang, t.title)}</div>
              {t.body && <div className="text-[10px] text-slate-200 leading-snug mt-0.5">{loc(lang, t.body)}</div>}
            </div>
          ))}
        </div>
      )}

      {/* LOCATION DRAWER */}
      {showHud && tab === 'map' && selectedLocId && (
        <LocationDrawer
          state={state}
          locationId={selectedLocId}
          onClose={() => setSelectedLocId(null)}
          onDispatchUnit={(uid, dest) => setState((p) => moveUnit(p, uid, dest))}
          onCancelMove={(unitId: string) => setState((p) => cancelMove(p, unitId))}
          onStartDispatchMode={(uid) => { sfx.click(); setArmedUnitId(uid); }}
          onToggleAutoAssault={(uid) => { sfx.click(); setState((p) => toggleAutoAssault(p, uid)); }}
          onUnitAction={(uid, action) => setState((p) => performUnitAction(p, uid, action))}
          onOpenBattle={(uid, lid) => { sfx.click(); setBattleTarget({ unitId: uid, locationId: lid }); }}
          onAttackRival={(rid) => { sfx.click(); setRivalModalId(rid); }}
          onConstruct={(lid, bid) => setState((p) => constructBuilding(p, lid, bid))}
          onReinforceGarrison={(lid) => setState((p) => reinforceGarrison(p, lid))}
          onOrbitalStrike={(lid) => setState((p) => fireOrbitalStrike(p, lid))}
          onPlantDecoy={(lid) => setState((p) => plantFakeEmerald(p, lid))}
          onDeployCloak={(lid) => setState((p) => deployCloak(p, lid))}
          onFireEmp={(lid) => setState((p) => fireCyberEmp(p, lid))}
          onOpenDeathEggTab={() => { sfx.tab(); setTab('deathegg'); }}
          onTransferEmeraldToLoc={(lid) => {
            const movable = ownedEmeralds.find((e) => e.holder.type === 'eggmobile' || e.holder.type === 'deathegg');
            if (movable) setState((p) => assignEmerald(p, movable.id, { type: 'location', locationId: lid }));
            else setTab('deathegg');
          }}
        />
      )}

      {/* FULL OVERLAY PANELS (with solid dark scrim!) */}
      {showHud && tab === 'factory' && (
        <FactoryPanel
          state={state} eco={eco} onClose={() => setTab('map')}
          onQueueBadnik={(id, q) => setState((p) => queueBadnik(p, id, q))}
          onReinforceAll={(uid) => setState((p) => reinforceAllToUnit(p, uid))}
          onCreateArmy={(lid) => setState((p) => createArmy(p, lid, p.reserve, settings.defaultAutoAssault))}
          onBuildEggCarrier={() => setState((p) => buildEggCarrier(p))}
          onCraftFakeEmerald={() => setState((p) => craftFakeEmerald(p))}
        />
      )}
      {showHud && tab === 'lab' && <LabPanel state={state} eco={eco} onClose={() => setTab('map')} onResearch={(id) => setState((p) => researchTech(p, id))} />}
      {showHud && tab === 'deathegg' && (
        <DeathEggPanel
          state={state} eco={eco} onClose={() => setTab('map')}
          onUpgrade={() => setState((p) => upgradeDeathEgg(p))}
          onRecalibrate={() => setState((p) => recalibrateDeathEgg(p))}
          onInstallDampener={() => setState((p) => installDampener(p))}
          onTransferEmerald={(emId, target, force) => setState((p) => assignEmerald(p, emId, target, force))}
          onAssignSpecialGem={(kind, solId, target) => setState((p) => assignSpecialGem(p, kind, solId as never, target))}
          onFireVictoryBeam={() => setState((p) => fireVictoryBeam(p))}
          onStartOrbitalStrike={() => { setTab('map'); setOrbitalStrikeMode(true); }}
        />
      )}
      {showHud && tab === 'intel' && (
        <IntelPanel
          state={state} eco={eco} onClose={() => setTab('map')}
          onFocusLocation={focusLocation}
          onAttackRival={(rid) => { sfx.click(); setRivalModalId(rid); }}
          onPlacateShadow={() => setState((p) => placateShadow(p))}
          onBribeRouge={() => setState((p) => bribeRouge(p))}
          onBribeChaotix={() => setState((p) => bribeChaotix(p))}
        />
      )}

      {/* STRICT PRIORITY MODAL QUEUE */}
      {state.started && (
        <>
          <BlackoutOverlay
            state={state}
            settings={settings}
            onRepairNode={(idx, free) => setState((p) => repairBlackoutNode(p, idx, free))}
            onRecallEggman={() => setState((p) => recallEggmanToDeathEgg(p))}
            onOpenSettings={() => { sfx.click(); setSettingsOpen(true); }}
          />
          {state.ending ? (
            <EndingModal state={state} onRestart={handleStartNew} />
          ) : state.activeEvent ? (
            <InteractiveEventModal
              state={state}
              onNextLine={() => { sfx.click(); setState((p) => advanceNarrativeLine(p)); }}
              onSkipToChoices={() => { sfx.click(); setState((p) => skipToChoices(p)); }}
              onChoose={(cid) => {
                const res = chooseNarrativeOption(state, cid);
                const out = res.next.activeEvent?.epilogueOutcome;
                if (out === 'fail') sfx.alert();
                else if (out === 'success') sfx.ring();
                else sfx.click();
                setState(res.next);
                if (res.focusLocId) {
                  const def = LOC_MAP[res.focusLocId];
                  if (def) viewportRef.current?.focusOn(def.u, def.v);
                }
              }}
            />
          ) : state.battleReport ? (
            <BattleReportModal state={state} onClose={() => setState((p) => dismissBattleReport(p))} />
          ) : state.pendingEmerald ? (
            <EmeraldStorageModal state={state} onAssign={(emId, target, force) => setState((p) => assignEmerald(p, emId, target, force))} />
          ) : rivalModalId ? (
            <RivalInterceptModal
              state={state}
              rivalId={rivalModalId}
              onClose={() => setRivalModalId(null)}
              onAttackNow={(uid, stance) => {
                setState((p) => resolveRivalDuel(p, uid, rivalModalId, stance));
                setRivalModalId(null);
              }}
              onIntercept={(uid) => {
                setState((p) => interceptRival(p, uid, rivalModalId));
                setRivalModalId(null);
              }}
            />
          ) : battleTarget ? (
            <BattlePlannerModal
              state={state}
              unitId={battleTarget.unitId}
              locationId={battleTarget.locationId}
              onCancel={() => setBattleTarget(null)}
              onLaunch={(stance) => {
                setState((p) => resolveAssault(p, battleTarget.unitId, battleTarget.locationId, stance));
                setBattleTarget(null);
              }}
            />
          ) : null}
        </>
      )}

      {settingsOpen && (
        <SettingsModal
          lang={lang}
          settings={settings}
          muted={muted}
          onClose={() => { sfx.click(); setSettingsOpen(false); }}
          onUpdate={updateSettings}
          onToggleMute={() => setMuted(sfx.toggleMute())}
          onSetLang={(l) => { sfx.click(); setState((p) => ({ ...p, lang: l })); }}
          onClearSave={() => {
            try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
            setHasSave(false);
            setSettingsOpen(false);
            sfx.alert();
          }}
          onDebug={(cmd, eventId) => {
            sfx.click();
            setState((p) => {
              if (cmd === 'resources') return debugGrantResources(p);
              if (cmd === 'chaos' || cmd === 'sol' || cmd === 'master') return debugGrantGem(p, cmd);
              if (cmd === 'blackout') return debugTriggerBlackout(p);
              if (cmd === 'event') return debugTriggerEvent(p, eventId ?? 'intro');
              if (cmd === 'turns') {
                let n = p;
                for (let i = 0; i < 5; i++) {
                  while (n.activeEvent) {
                    const active = n.activeEvent;
                    n = skipToChoices(n);
                    n = chooseNarrativeOption(n, active.choices[0].id).next;
                    if (n.activeEvent?.resolved) n = advanceNarrativeLine(n);
                  }
                  n = endTurn(n);
                }
                return n;
              }
              return p;
            });
          }}
        />
      )}

      {state.chaosFlashKey > 0 && <div key={state.chaosFlashKey} className="pointer-events-none fixed inset-0 z-[100] bg-white animate-chaos-flash" />}
    </div>
  );
}

export default App;
