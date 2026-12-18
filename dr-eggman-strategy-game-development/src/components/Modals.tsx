import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  Crown,
  Flame,
  Navigation,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { DEATH_EGG_PHASES, LOCATIONS, LOC_MAP, RIVAL_PORTRAIT } from '../game/data';
import { getDeathEggEmeralds, getOwnedSolEmeralds, getRivalCombatPower, getTravelTurns, getUnitCombatPower, previewBattle, previewRivalDuel } from '../game/engine';
import { computeChoiceChance } from '../game/events';
import { loc, UI } from '../game/i18n';
import type { BattleStance, Difficulty, EmeraldId, GameSettings, GameState, Lang, RivalActorId } from '../game/types';
import { BadnikIcon, ChaosEmeraldSvg, EggmanCrest, MasterEmeraldSvg, PortraitSvg, SolEmeraldSvg } from './Art';
import { BlackoutMinigameHost } from './BlackoutMinigames';

/* ============================================================
 * TITLE SCREEN
 * ============================================================ */
export const TitleScreen: React.FC<{
  lang: Lang;
  difficulty: Difficulty;
  hasSave: boolean;
  onSetLang: (l: Lang) => void;
  onSetDifficulty: (d: Difficulty) => void;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}> = ({ lang, difficulty, hasSave, onSetLang, onSetDifficulty, onStartNew, onContinue, onOpenSettings }) => (
  <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-6 md:p-12">
    <div className="flex items-center justify-between pointer-events-auto">
      <div className="flex items-center gap-2.5">
        <EggmanCrest className="w-9 h-9 drop-shadow-[0_0_16px_rgba(255,31,75,0.7)]" />
        <span className="font-mono-num text-[10px] tracking-[0.35em] text-rose-300 uppercase">EGG-NET // ORBITAL CMD</span>
      </div>
      <div className="flex items-center gap-1 egg-panel rounded p-1">
        {(['ru', 'en'] as Lang[]).map((l) => (
          <button key={l} type="button" onClick={() => onSetLang(l)} className={`px-3 py-1 rounded font-display text-xs font-bold uppercase cursor-pointer ${lang === l ? 'bg-rose-600 text-white' : 'text-slate-300 hover:text-white'}`}>
            {l.toUpperCase()}
          </button>
        ))}
        <button type="button" onClick={onOpenSettings} className="p-1.5 rounded text-slate-200 hover:bg-[#1a2438] hover:text-amber-300 cursor-pointer" title="Settings">
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>

    <div className="max-w-xl pointer-events-auto space-y-6 my-auto">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#1d0b14] border border-rose-500 text-rose-200 font-mono-num text-[10px] tracking-[0.28em] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
          SONIC GRAND STRATEGY
        </div>
        <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight uppercase leading-[0.95] text-white drop-shadow-[0_8px_28px_rgba(0,0,0,1)]">
          {loc(lang, UI.titleMain)}
        </h1>
        <div className="font-display text-xl sm:text-2xl font-extrabold tracking-[0.26em] uppercase text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-amber-300 to-rose-500">
          {loc(lang, UI.titleSub)}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'genius', label: UI.diffGenius },
          { id: 'tyrant', label: UI.diffTyrant },
          { id: 'madman', label: UI.diffMadman },
        ] as const).map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onSetDifficulty(d.id)}
            className={`px-3.5 py-1.5 egg-cut-sm font-display text-xs font-bold tracking-widest uppercase border cursor-pointer ${
              difficulty === d.id ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-[#0b101c] text-slate-200 border-[#2f3d58] hover:border-rose-400'
            }`}
          >
            {loc(lang, d.label)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onStartNew}
          className="egg-cut px-7 py-3.5 bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:from-rose-500 hover:to-amber-500 text-white font-display text-sm sm:text-base font-black tracking-[0.18em] uppercase shadow-[0_0_32px_rgba(255,31,75,0.6)] flex items-center gap-2.5 hover:scale-[1.03] transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          {loc(lang, UI.newCampaign)}
        </button>
        {hasSave && (
          <button type="button" onClick={onContinue} className="egg-cut px-6 py-3.5 egg-panel hover:border-amber-400 text-amber-200 font-display text-sm font-extrabold tracking-[0.15em] uppercase cursor-pointer">
            {loc(lang, UI.continueCampaign)}
          </button>
        )}
      </div>
    </div>

    <div className="flex items-end justify-between gap-4">
      <div className="flex items-center gap-2">
        {['#19e67b', '#2596ff', '#ff2b55', '#ffd026', '#1ce8ff', '#b84dff', '#f0f7ff'].map((c) => (
          <ChaosEmeraldSvg key={c} color={c} size={22} />
        ))}
      </div>
      <div className="hidden sm:flex items-center gap-3 egg-panel-crimson egg-cut-sm p-2 pr-4">
        <PortraitSvg id="eggman" expression="smug" className="w-12 h-12 shrink-0" />
        <div className="font-display text-[11px] uppercase leading-tight">
          <div className="text-amber-300 font-extrabold">DR. IVO ROBOTNIK</div>
          <div className="text-slate-300 text-[9px] tracking-widest">IQ 300 // COMMANDER</div>
        </div>
      </div>
    </div>
  </div>
);

/* ============================================================
 * INTERACTIVE NARRATIVE EVENT MODAL — Once-in-a-lifetime scenes!
 * ============================================================ */
export const InteractiveEventModal: React.FC<{
  state: GameState;
  onNextLine: () => void;
  onSkipToChoices: () => void;
  onChoose: (choiceId: string) => void;
}> = ({ state, onNextLine, onSkipToChoices, onChoose }) => {
  const ev = state.activeEvent;
  if (!ev) return null;
  const { lang } = state;

  const isEpilogue = !!ev.resolved && !!ev.epilogueLines;
  const activeLines = isEpilogue ? ev.epilogueLines! : ev.lines;
  const line = activeLines[ev.lineIdx] ?? activeLines[0];
  const atLastLine = ev.lineIdx >= activeLines.length - 1;

  const barColors: Record<typeof ev.tone, string> = {
    crimson: 'from-rose-600 via-red-400 to-rose-600',
    amber: 'from-amber-500 via-yellow-300 to-amber-500',
    emerald: 'from-emerald-500 via-teal-300 to-emerald-500',
    cyan: 'from-sky-500 via-cyan-300 to-sky-500',
    purple: 'from-purple-600 via-fuchsia-400 to-purple-600',
    white: 'from-white via-cyan-200 to-white',
  };

  const choiceStyle: Record<string, string> = {
    crimson: 'bg-[#210d17] hover:bg-rose-900 border-rose-500 text-white',
    amber: 'bg-[#211909] hover:bg-amber-900 border-amber-400 text-amber-100',
    emerald: 'bg-[#092118] hover:bg-emerald-900 border-emerald-400 text-emerald-100',
    cyan: 'bg-[#081c28] hover:bg-sky-900 border-cyan-400 text-cyan-100',
    purple: 'bg-[#1a0d26] hover:bg-purple-900 border-purple-400 text-purple-100',
    neutral: 'bg-[#111726] hover:bg-[#1b243a] border-[#3b4a69] text-slate-200',
  };

  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-end sm:items-center justify-center p-3 sm:p-6">
      <div className="animate-slide-up egg-panel-crimson hud-scan egg-cut max-w-2xl w-full overflow-hidden border-2 border-[#a82443]">
        <div className={`h-1.5 bg-gradient-to-r ${barColors[ev.tone]}`} />
        <div className="px-5 pt-3.5 pb-2 border-b border-[#3a1623] bg-[#140a10] flex items-center justify-between gap-2">
          <div>
            <div className="font-mono-num text-[10px] font-bold tracking-[0.26em] uppercase text-amber-300">
              {loc(lang, ev.tag)}
            </div>
            <h2 className="font-display text-base sm:text-xl font-black uppercase tracking-wide text-white mt-0.5">
              {loc(lang, ev.title)}
            </h2>
          </div>
          {!isEpilogue && (
            <div className="flex items-center gap-1 shrink-0">
              {ev.lines.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === ev.lineIdx ? 'w-5 bg-amber-300' : i < ev.lineIdx ? 'w-2 bg-rose-400' : 'w-2 bg-slate-700'}`} />
              ))}
            </div>
          )}
        </div>

        <div className="p-5 bg-[#0c080d] space-y-4">
          {line && (
            <div className="flex items-start gap-4">
              <PortraitSvg id={line.speaker} expression={line.expression} className="w-22 h-22 sm:w-26 sm:h-26 shrink-0 shadow-2xl" />
              <div className="flex-1 min-w-0">
                <div className="font-display text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  {loc(lang, line.speakerName)}
                </div>
                <p className="text-sm text-slate-100 leading-relaxed mt-1.5">{loc(lang, line.text)}</p>
              </div>
            </div>
          )}

          {isEpilogue && (ev.epilogueOutcome === 'success' || ev.epilogueOutcome === 'fail' || (ev.epilogueRewards && ev.epilogueRewards.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {ev.epilogueOutcome === 'success' && (
                <span className="px-2.5 py-1 rounded bg-emerald-600 text-slate-950 font-display text-[10px] font-black uppercase tracking-wider">
                  ✓ {lang === 'ru' ? 'УСПЕХ' : 'SUCCESS'}
                </span>
              )}
              {ev.epilogueOutcome === 'fail' && (
                <span className="px-2.5 py-1 rounded bg-rose-600 text-white font-display text-[10px] font-black uppercase tracking-wider">
                  ✕ {lang === 'ru' ? 'ПРОВАЛ' : 'FAILED'}
                </span>
              )}
              {ev.epilogueRewards?.map((r, i) => (
                <span key={i} className="px-2.5 py-1 rounded bg-[#182236] border border-amber-400/60 font-mono-num text-[11px] font-bold text-amber-200">
                  {r}
                </span>
              ))}
            </div>
          )}

          {isEpilogue ? (
            <button
              type="button"
              onClick={onNextLine}
              className="w-full py-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {atLastLine ? loc(lang, UI.confirm) : <>{loc(lang, UI.next)} <ArrowRight className="w-4 h-4" /></>}
            </button>
          ) : atLastLine ? (
            <div className="space-y-2 pt-1">
              {ev.choices
                .filter((ch) => {
                  if (ch.reqTech && !state.researchedTechs.includes(ch.reqTech)) return false;
                  if (ch.reqUnitKind && !state.units.some((u) => u.kind === ch.reqUnitKind && u.disabledTurns === 0)) return false;
                  if (ch.reqFakeEmerald && state.fakeEmeraldsStock <= 0) return false;
                  return true;
                })
                .map((ch) => {
                  const canAfford =
                    (!ch.costRings || state.rings >= ch.costRings) &&
                    (!ch.costScrap || state.scrap >= ch.costScrap) &&
                    (!ch.costIntel || state.intel >= ch.costIntel) &&
                    (!ch.costScience || state.science >= ch.costScience);
                  let effPct = computeChoiceChance(state, ch);
                  if (effPct !== null && ev.id === 'ev_tower_ultimatum' && ch.id === 'bluff' && state.deathEgg.phase >= 3) {
                    effPct = Math.min(92, effPct + 35);
                  }
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onChoose(ch.id)}
                      className={`w-full px-4 py-2.5 rounded border text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-40 cursor-pointer ${choiceStyle[ch.tone ?? 'neutral']}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xs sm:text-sm font-bold">{loc(lang, ch.label)}</div>
                        {ch.sub && <div className="text-[11px] font-mono-num opacity-85 mt-0.5">{loc(lang, ch.sub)}</div>}
                      </div>
                      {effPct !== null && (
                        <span
                          className={`shrink-0 px-2 py-1 rounded font-mono-num text-xs font-black border ${
                            effPct >= 68
                              ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                              : effPct >= 45
                              ? 'bg-amber-950 border-amber-400 text-amber-300'
                              : 'bg-rose-950 border-rose-400 text-rose-300'
                          }`}
                        >
                          {effPct}%
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={onSkipToChoices} className="px-3 py-1.5 rounded bg-[#182236] hover:bg-[#23314d] text-slate-300 font-display text-[10px] font-bold uppercase cursor-pointer">
                {loc(lang, UI.skip)}
              </button>
              <button type="button" onClick={onNextLine} className="px-5 py-2 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer">
                {loc(lang, UI.next)} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * RIVAL INTERCEPT / ATTACK MODAL — Fight ANY hero directly!
 * ============================================================ */
export const RivalInterceptModal: React.FC<{
  state: GameState;
  rivalId: RivalActorId;
  onClose: () => void;
  onAttackNow: (unitId: string, stance: BattleStance) => void;
  onIntercept: (unitId: string) => void;
}> = ({ state, rivalId, onClose, onAttackNow, onIntercept }) => {
  const r = state.rivals[rivalId];
  const [stance, setStance] = useState<BattleStance>('standard');
  const { lang } = state;
  if (!r) return null;

  const hereUnits = state.units.filter((u) => !u.targetLocationId && u.locationId === r.locationId && u.disabledTurns === 0 && !u.actedThisTurn);
  const remoteUnits = state.units
    .filter((u) => u.disabledTurns === 0 && !hereUnits.includes(u))
    .sort((a, b) => getTravelTurns(state, a, r.locationId) - getTravelTurns(state, b, r.locationId));

  const [pickedUnitId, setPickedUnitId] = useState<string>(hereUnits[0]?.id ?? '');
  const prev = pickedUnitId ? previewRivalDuel(state, pickedUnitId, rivalId, stance) : null;

  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-center justify-center p-4">
      <div className="animate-slide-up egg-panel-crimson egg-cut max-w-lg w-full p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#401826] pb-3">
          <div className="flex items-center gap-3">
            <PortraitSvg id={RIVAL_PORTRAIT[rivalId]} className="w-16 h-16 shrink-0" />
            <div>
              <div className="text-[10px] font-mono-num text-rose-300 uppercase tracking-widest">
                {lang === 'ru' ? 'ПРЯМОЙ ПЕРЕХВАТ ЦЕЛИ' : 'DIRECT TARGET INTERCEPT'}
              </div>
              <h2 className="font-display text-xl font-black uppercase text-white flex items-center gap-2">
                {loc(lang, r.name)}
                {r.carryingEmeraldId && <ChaosEmeraldSvg color={state.emeralds[r.carryingEmeraldId].color} size={22} />}
                {r.carryingSolEmeraldId && <SolEmeraldSvg color={state.solEmeralds[r.carryingSolEmeraldId].color} size={18} />}
              </h2>
              <div className="text-[11px] text-slate-300">
                {loc(lang, LOC_MAP[r.locationId].name)} • <span className="font-mono-num text-sky-300 font-bold">PWR {getRivalCombatPower(state, r)}</span>
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {r.carryingEmeraldId && (
          <div className="p-2.5 rounded bg-emerald-950 border border-emerald-400 text-xs text-emerald-100 font-bold flex items-center gap-2">
            <ChaosEmeraldSvg color={state.emeralds[r.carryingEmeraldId].color} size={22} />
            {lang === 'ru' ? 'Победа мгновенно выбьет Изумруд Хаоса у этого врага!' : 'Victory rips the Chaos Emerald straight from their hands!'}
          </div>
        )}
        {r.carryingSolEmeraldId && (
          <div className="p-2.5 rounded bg-amber-950 border border-orange-400 text-xs text-amber-100 font-bold flex items-center gap-2">
            <SolEmeraldSvg color={state.solEmeralds[r.carryingSolEmeraldId].color} size={20} />
            {state.discoveredSolEmeralds
              ? lang === 'ru' ? 'Несёт Сол-Изумруд! Победа позволит забрать его!' : 'Carrying a Sol Emerald! Defeat her to claim it!'
              : lang === 'ru' ? 'Держит загадочный пылающий кристалл! Победите, чтобы забрать!' : 'Clutching a mysterious blazing crystal! Defeat her to seize it!'}
          </div>
        )}

        {hereUnits.length > 0 && (
          <div className="space-y-3">
            <div className="text-[10px] font-display uppercase tracking-widest text-amber-300 font-bold">
              {lang === 'ru' ? 'Атаковать прямо сейчас' : 'Attack Right Now'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hereUnits.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setPickedUnitId(u.id)}
                  className={`px-2.5 py-1.5 rounded border font-display text-[11px] font-bold cursor-pointer ${pickedUnitId === u.id ? 'bg-rose-600 border-amber-300 text-white' : 'egg-card text-slate-200'}`}
                >
                  {loc(lang, u.name)} ({getUnitCombatPower(state, u, undefined, true)})
                </button>
              ))}
            </div>
            {prev && (
              <>
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className="text-rose-300 font-bold">ATK {prev.attackPower} vs PWR {prev.defensePower}</span>
                  <span className={`text-lg font-black ${prev.winChance >= 60 ? 'text-emerald-300' : 'text-amber-300'}`}>{prev.winChance}%</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['overdrive', 'standard', 'feint'] as BattleStance[]).map((st) => (
                    <button key={st} type="button" onClick={() => setStance(st)} className={`py-1.5 rounded border font-display text-[10px] font-bold uppercase cursor-pointer ${stance === st ? 'bg-rose-700 border-amber-300 text-white' : 'egg-card text-slate-300'}`}>
                      {st === 'overdrive' ? (lang === 'ru' ? 'НАТИСК' : 'OVERDRIVE') : st === 'feint' ? (lang === 'ru' ? 'МАНЁВР' : 'FEINT') : lang === 'ru' ? 'СТАНДАРТ' : 'STANDARD'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onAttackNow(pickedUnitId, stance)}
                  className="w-full py-2.5 rounded bg-gradient-to-r from-rose-600 to-amber-500 text-slate-950 font-display text-xs font-black uppercase tracking-widest cursor-pointer"
                >
                  ⚔ {loc(lang, UI.attackHero)} {loc(lang, r.name)}!
                </button>
              </>
            )}
          </div>
        )}

        {remoteUnits.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#401826]">
            <div className="text-[10px] font-display uppercase tracking-widest text-slate-300 font-bold">
              {lang === 'ru' ? 'Послать в погоню (авто-бой по прибытии)' : 'Send Hunter (auto-duels on arrival)'}
            </div>
            {remoteUnits.map((u) => {
              const eta = getTravelTurns(state, u, r.targetLocationId ?? r.locationId);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onIntercept(u.id)}
                  className="w-full px-3 py-2 rounded egg-card hover:border-rose-400 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-display text-xs font-bold text-white flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-rose-400" />
                    {loc(lang, u.name)} <span className="font-mono-num text-[10px] text-rose-300">ATK {getUnitCombatPower(state, u, undefined, true)}</span>
                  </span>
                  <span className="font-mono-num text-[11px] text-amber-300 font-bold">{eta}{loc(lang, UI.turnsShort)} →</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================
 * SPOILER-FREE EMERALD STORAGE MODAL
 * (Never mentions blackout/explosion until player discovers it!)
 * ============================================================ */
export const EmeraldStorageModal: React.FC<{
  state: GameState;
  onAssign: (
    emeraldId: EmeraldId,
    target: { type: 'deathegg' } | { type: 'eggmobile' } | { type: 'location'; locationId: string },
    forceOverload?: boolean,
  ) => void;
}> = ({ state, onAssign }) => {
  const prompt = state.pendingEmerald;
  if (!prompt) return null;
  const em = state.emeralds[prompt.emeraldId];
  const { lang } = state;
  const deEmeralds = getDeathEggEmeralds(state);
  const cap = DEATH_EGG_PHASES[state.deathEgg.phase - 1].emeraldCapacity;
  const overCap = deEmeralds.length >= cap;
  const knowsRisk = state.deathEgg.discoveredOverload;
  const freeGenerators = LOCATIONS.filter(
    (l) =>
      state.locations[l.id].faction === 'eggman' &&
      state.locations[l.id].buildings.includes('generator') &&
      !Object.values(state.emeralds).some((e) => e.holder.type === 'location' && e.holder.locationId === l.id),
  );

  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-center justify-center p-4">
      <div className="animate-slide-up egg-panel-crimson egg-cut max-w-xl w-full p-5 space-y-4 border-2 border-emerald-400">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-lg bg-[#070b14] border border-[#2f3d58] flex items-center justify-center shrink-0">
            <ChaosEmeraldSvg color={em.color} size={58} className="animate-emerald-float" />
          </div>
          <div>
            <div className="font-mono-num text-[10px] tracking-[0.25em] text-emerald-300 uppercase font-bold">
              {lang === 'ru' ? 'ИЗУМРУД ХАОСА ЗАХВАЧЕН!' : 'CHAOS EMERALD ACQUIRED!'}
            </div>
            <h2 className="font-display text-xl font-black uppercase text-white mt-0.5">{loc(lang, em.name)}</h2>
            <div className="text-xs text-amber-200 mt-0.5">{loc(lang, em.bonusDesc)}</div>
          </div>
        </div>

        <div className="space-y-2">
          {/* Option 1: Death Egg — COMPLETELY SPOILER-FREE (shows X/7 until overload happens!) */}
          <button
            type="button"
            onClick={() => onAssign(em.id, { type: 'deathegg' }, overCap)}
            className={`w-full p-3 rounded border text-left flex items-center justify-between gap-3 cursor-pointer ${
              overCap && knowsRisk
                ? 'bg-rose-950 border-rose-500 hazard-stripe-red'
                : 'egg-card border-emerald-400 hover:bg-[#13211b]'
            }`}
          >
            <div className="flex items-center gap-3">
              <BadnikIcon id="death_egg" className="w-10 h-10 shrink-0" />
              <div>
                <div className="font-display text-xs font-extrabold uppercase text-white">
                  1. {lang === 'ru' ? 'Яйцо Смерти (Орбита)' : 'Death Egg Vault (Orbit)'} ({deEmeralds.length}/{knowsRisk ? cap : 7})
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  {overCap && knowsRisk
                    ? lang === 'ru' ? '⚠ ОПАСНО: ПЕРЕГРУЗКА! Вызовет резонанс, потерю Изумруда и БЛЭКАУТ!' : '⚠ DANGER: OVERLOAD! Triggers resonance, lost Emerald & BLACKOUT!'
                    : lang === 'ru' ? 'Центральное хранилище (+20 энергии). Защищено от наземных рейдов.' : 'Central reactor vault (+20 Power). Shielded from ground raids.'}
                </div>
              </div>
            </div>
            <span className={`font-display text-[10px] font-black uppercase px-2.5 py-1 rounded shrink-0 ${overCap && knowsRisk ? 'bg-rose-600 text-white' : 'bg-emerald-500 text-slate-950'}`}>
              {overCap && knowsRisk ? (lang === 'ru' ? 'РИСКНУТЬ' : 'FORCE') : lang === 'ru' ? 'ВЫБРАТЬ' : 'STORE'}
            </span>
          </button>

          {/* Option 2: Surface Base Generators */}
          {freeGenerators.map((g) => (
            <button key={g.id} type="button" onClick={() => onAssign(em.id, { type: 'location', locationId: g.id })} className="w-full p-3 rounded egg-card hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-3">
                <Zap className="w-8 h-8 text-amber-300 shrink-0" />
                <div>
                  <div className="font-display text-xs font-extrabold uppercase text-white">
                    2. {lang === 'ru' ? 'Генератор:' : 'Generator:'} {loc(lang, g.name)}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {lang === 'ru' ? '+20 энергии и +45% к доходу базы. Осторожно: привлекает рейды!' : '+20 Power & +45% base output. Caution: attracts raids!'}
                  </div>
                </div>
              </div>
              <span className="font-display text-[10px] font-bold uppercase px-2.5 py-1 rounded bg-amber-400 text-slate-950">
                {lang === 'ru' ? 'ВСТАВИТЬ' : 'SLOT'}
              </span>
            </button>
          ))}

          {/* Option 3: Eggmobile */}
          <button type="button" onClick={() => onAssign(em.id, { type: 'eggmobile' })} className="w-full p-3 rounded egg-card hover:border-rose-400 text-left flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-3">
              <BadnikIcon id="eggmobile" className="w-10 h-10 shrink-0" />
              <div>
                <div className="font-display text-xs font-extrabold uppercase text-white">
                  3. {lang === 'ru' ? 'Оставить в Эггмобиле' : 'Keep in Eggmobile'}
                </div>
                <div className="text-[10px] text-slate-300">
                  {lang === 'ru' ? '+28% к силе Эггмана и +скорость. Герои будут охотиться лично на вас!' : '+28% Eggman attack & speed. Heroes will actively ambush YOU for it!'}
                </div>
              </div>
            </div>
            <span className="font-display text-[10px] font-bold uppercase px-2.5 py-1 rounded bg-[#1d273e] text-white">
              {lang === 'ru' ? 'ВЗЯТЬ' : 'CARRY'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * SECTOR BATTLE PLANNER & UNIFIED BATTLE REPORT (with banter!)
 * ============================================================ */
export const BattlePlannerModal: React.FC<{
  state: GameState;
  unitId: string;
  locationId: string;
  onCancel: () => void;
  onLaunch: (stance: BattleStance) => void;
}> = ({ state, unitId, locationId, onCancel, onLaunch }) => {
  const [stance, setStance] = useState<BattleStance>('standard');
  const prev = previewBattle(state, unitId, locationId, stance);
  if (!prev) return null;
  const { lang } = state;
  const def = LOC_MAP[locationId];
  const u = state.units.find((x) => x.id === unitId)!;

  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-center justify-center p-4">
      <div className="animate-slide-up egg-panel-crimson egg-cut max-w-lg w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#401826] pb-3">
          <div>
            <div className="text-[10px] font-mono-num text-rose-300 uppercase tracking-widest">{lang === 'ru' ? 'ШТУРМ СЕКТОРА' : 'SECTOR ASSAULT'}</div>
            <h2 className="font-display text-lg font-black uppercase text-white">{loc(lang, def.name)}</h2>
          </div>
          <div className={`font-display text-3xl font-black font-mono-num ${prev.winChance >= 65 ? 'text-emerald-300' : prev.winChance >= 45 ? 'text-amber-300' : 'text-rose-400'}`}>
            {prev.winChance}%
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono-num">
            <span className="text-rose-300 font-bold">{loc(lang, u.name)}: ATK {prev.attackPower}</span>
            <span className="text-sky-300 font-bold">DEF {prev.defensePower}</span>
          </div>
          <div className="h-3 w-full rounded bg-sky-950 overflow-hidden flex">
            <div className="h-full bg-gradient-to-r from-rose-600 to-amber-400" style={{ width: `${Math.min(95, Math.max(5, (prev.attackPower / (prev.attackPower + prev.defensePower)) * 100))}%` }} />
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono-num">
            {prev.eggmanCommandBonus && <span className="px-1.5 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200">+35% EGGMAN CMD</span>}
            {prev.terrainBonusPct > 0 && <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200">+{prev.terrainBonusPct}% TERRAIN</span>}
            <span className="px-1.5 py-0.5 rounded bg-[#151e30] text-slate-200">{lang === 'ru' ? `Потери ~${prev.estCasualtiesPct}%` : `Est. loss ~${prev.estCasualtiesPct}%`}</span>
          </div>
        </div>

        {prev.rivalsPresent.length > 0 && (
          <div className="p-2.5 rounded bg-rose-950 border border-rose-500 text-xs text-rose-100 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{lang === 'ru' ? 'В обороне:' : 'Defended by:'} <strong>{prev.rivalsPresent.map((id) => loc(lang, state.rivals[id].name)).join(', ')}</strong></span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'overdrive', ru: 'НАТИСК', en: 'OVERDRIVE', sub: '+28% ATK', icon: Flame },
            { id: 'standard', ru: 'СТАНДАРТ', en: 'STANDARD', sub: 'Balanced', icon: Swords },
            { id: 'feint', ru: 'МАНЁВР', en: 'FEINT', sub: '-45% loss', icon: Shield },
          ] as const).map((st) => {
            const Icon = st.icon;
            return (
              <button key={st.id} type="button" onClick={() => setStance(st.id)} className={`p-2.5 rounded border text-center cursor-pointer ${stance === st.id ? 'bg-rose-800 border-amber-300 text-white' : 'egg-card text-slate-300'}`}>
                <Icon className="w-4 h-4 mx-auto mb-1 text-amber-300" />
                <div className="font-display text-[11px] font-bold uppercase">{lang === 'ru' ? st.ru : st.en}</div>
                <div className="text-[9px] text-slate-300 font-mono-num">{st.sub}</div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 rounded bg-[#182236] hover:bg-[#23314d] text-slate-200 font-display text-xs font-bold uppercase cursor-pointer">
            {loc(lang, UI.cancel)}
          </button>
          <button type="button" onClick={() => onLaunch(stance)} className="px-5 py-2 rounded bg-gradient-to-r from-rose-600 to-amber-500 text-slate-950 font-display text-xs font-black uppercase tracking-wider cursor-pointer">
            {loc(lang, UI.assault)}!
          </button>
        </div>
      </div>
    </div>
  );
};

export const BattleReportModal: React.FC<{
  state: GameState;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const rep = state.battleReport;
  if (!rep) return null;
  const { lang } = state;
  const def = LOC_MAP[rep.locationId];

  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-center justify-center p-4">
      <div className={`animate-slide-up egg-cut max-w-md w-full p-5 space-y-3.5 ${rep.victory ? 'egg-panel-crimson border-2 border-emerald-400' : 'egg-panel border-2 border-rose-500'}`}>
        <div className="flex items-center gap-3">
          <PortraitSvg id={rep.banter ? rep.banter.speaker : rep.victory ? 'eggman' : 'orbot'} expression={rep.victory ? 'smug' : 'alert'} className="w-16 h-16 shrink-0" />
          <div>
            {rep.isAmbush && (
              <div className="font-mono-num text-[9px] font-bold uppercase tracking-widest text-amber-300">
                ⚠ {lang === 'ru' ? 'ЗАСАДА НА ЭГГМАНА!' : 'HERO AMBUSH ON EGGMAN!'}
              </div>
            )}
            <div className={`font-display text-2xl font-black uppercase ${rep.victory ? 'text-emerald-300' : 'text-rose-400'}`}>
              {rep.victory ? (lang === 'ru' ? 'ПОБЕДА!' : 'VICTORY!') : lang === 'ru' ? 'ПОРАЖЕНИЕ' : 'DEFEAT'}
            </div>
            <div className="text-xs text-slate-200 uppercase font-display">
              {rep.isHeroDuel && rep.rivalName ? `VS ${loc(lang, rep.rivalName)}` : loc(lang, def.name)}
            </div>
          </div>
        </div>

        {rep.banter && (
          <div className="p-2.5 rounded bg-[#070a12] border border-[#2b3852] text-xs italic text-slate-100">
            <strong className="not-italic text-amber-300">{loc(lang, rep.banter.speakerName)}:</strong> «{loc(lang, rep.banter.text)}»
          </div>
        )}

        <p className="text-xs text-slate-200">{loc(lang, rep.note)}</p>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono-num egg-card p-2.5 rounded">
          <div>ATK {rep.attackPower} vs {rep.defensePower}</div>
          <div className="text-rose-300">{lang === 'ru' ? 'Потери' : 'Lost'}: {rep.lostUnitsCount} bot</div>
          {rep.victory && <div className="text-amber-300">+{rep.ringsLoot} Rings</div>}
          {rep.victory && <div className="text-slate-100">+{rep.scrapLoot} Scrap</div>}
        </div>

        {rep.capturedEmeraldId && (
          <div className="p-2.5 rounded bg-emerald-950 border border-emerald-400 flex items-center gap-2 text-xs text-emerald-100">
            <ChaosEmeraldSvg color={state.emeralds[rep.capturedEmeraldId].color} size={24} />
            <strong>{lang === 'ru' ? 'Захвачен Изумруд Хаоса!' : 'Chaos Emerald Seized!'}</strong>
          </div>
        )}
        {rep.capturedSolEmeraldId && (
          <div className="p-2.5 rounded bg-amber-950 border border-orange-400 flex items-center gap-2 text-xs text-amber-100">
            <SolEmeraldSvg color={state.solEmeralds[rep.capturedSolEmeraldId].color} size={22} />
            <strong>{loc(lang, state.solEmeralds[rep.capturedSolEmeraldId].name)}!</strong>
          </div>
        )}
        {rep.capturedMasterEmerald && (
          <div className="p-2.5 rounded bg-emerald-950 border-2 border-emerald-300 flex items-center gap-2.5 text-xs text-emerald-100">
            <MasterEmeraldSvg size={32} />
            <strong>{lang === 'ru' ? 'МАСТЕР-ИЗУМРУД ПОХИЩЕН!!' : 'MASTER EMERALD STOLEN!!'}</strong>
          </div>
        )}
        {rep.droppedEmeraldId && (
          <div className="p-2.5 rounded bg-rose-950 border border-rose-500 text-xs text-rose-100 font-bold">
            {lang === 'ru' ? '⚠ Вы потеряли Изумруд из Эггмобиля!' : '⚠ Lost your Emerald from the Eggmobile!'}
          </div>
        )}

        <button type="button" onClick={onClose} className="w-full py-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-xs font-black uppercase tracking-wider cursor-pointer">
          {loc(lang, UI.confirm)} {state.battleQueue.length > 0 ? `(+${state.battleQueue.length})` : ''}
        </button>
      </div>
    </div>
  );
};

/* ============================================================
 * DEATH EGG BLACKOUT OVERLAY (Minigames ON/OFF via Settings!)
 * ============================================================ */
export const BlackoutOverlay: React.FC<{
  state: GameState;
  settings: GameSettings;
  onRepairNode: (idx: 0 | 1 | 2, freeViaMinigame?: boolean) => void;
  onRecallEggman: () => void;
  onOpenSettings: () => void;
}> = ({ state, settings, onRepairNode, onRecallEggman, onOpenSettings }) => {
  const [activeNode, setActiveNode] = useState<0 | 1 | 2 | null>(null);
  if (!state.blackout.active) return null;
  const { lang, blackout } = state;
  const eggmanAtDe = state.units.some((u) => u.kind === 'eggman' && u.locationId === 'death_egg' && !u.targetLocationId);
  const scrapCost = eggmanAtDe ? 60 : 120;
  const ringCost = eggmanAtDe ? 80 : 150;
  const nodes = [
    { idx: 0 as const, ru: '01 // РЕЗЕРВНАЯ ШИНА', en: '01 // AUX POWER BUS', sub: { ru: 'Коммутация кабелей', en: 'Wire Patch' } },
    { idx: 1 as const, ru: '02 // СБРОС РЕЗОНАНСА', en: '02 // RESONANCE PURGE', sub: { ru: 'Фиксация фаз', en: 'Phase Lock' } },
    { idx: 2 as const, ru: '03 // ЗАЖИГАНИЕ ЯДРА', en: '03 // CORE IGNITION', sub: { ru: 'Код запуска', en: 'Code Keypad' } },
  ];

  const showMinigame = settings.blackoutMinigames && activeNode !== null && !blackout.nodesFixed[activeNode];

  return (
    <div className="fixed inset-0 z-40 pointer-events-none">
      <div className="absolute inset-0 animate-blackout-flicker" style={{ background: 'radial-gradient(circle at 38% 50%, rgba(10,2,4,0.06) 0%, rgba(5,1,2,0.74) 28%, rgba(2,0,1,0.98) 58%)' }} />
      <div className="absolute inset-0 hud-scan opacity-80" />
      <div className="absolute top-6 inset-x-0 flex justify-center px-4">
        <div className="px-5 py-2 border-2 border-rose-600 bg-black text-rose-500 font-mono-num text-xs sm:text-sm tracking-[0.28em] uppercase flex items-center gap-3 animate-pulse">
          <AlertOctagon className="w-4 h-4" />
          {lang === 'ru' ? 'КРИТИЧЕСКИЙ БЛЭКАУТ // СИСТЕМЫ ОТКЛЮЧЕНЫ' : 'CRITICAL BLACKOUT // ALL SYSTEMS OFFLINE'}
        </div>
      </div>
      <div className="pointer-events-auto absolute right-4 sm:right-10 top-1/2 -translate-y-1/2 w-[380px] max-w-[92vw] bg-[#060204] border-2 border-rose-600 p-5 space-y-4 shadow-[0_0_50px_rgba(225,29,72,0.5)]">
        <div className="flex items-center justify-between gap-2 border-b border-rose-800 pb-3">
          <div className="flex items-center gap-3">
            <BadnikIcon id="death_egg" className="w-11 h-11 opacity-70 grayscale" />
            <div>
              <div className="font-mono-num text-[10px] text-rose-400 tracking-widest uppercase">EMERGENCY BACKUP</div>
              <div className="font-display text-sm font-black text-rose-100 uppercase">{lang === 'ru' ? 'РУЧНОЙ ПЕРЕЗАПУСК' : 'MANUAL REBOOT'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded border border-rose-700 bg-rose-950 hover:bg-rose-800 text-rose-200 cursor-pointer"
            title={lang === 'ru' ? 'Настройки (вкл/выкл мини-игры)' : 'Settings (toggle minigames)'}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {showMinigame && activeNode !== null ? (
          <BlackoutMinigameHost
            nodeIndex={activeNode}
            lang={lang}
            eggmanBonus={eggmanAtDe}
            onBack={() => setActiveNode(null)}
            onComplete={() => {
              const done = activeNode;
              setActiveNode(null);
              onRepairNode(done, true);
            }}
          />
        ) : (
          <>
            <p className="text-xs text-rose-200 leading-relaxed font-mono-num">{loc(lang, blackout.cause)}</p>
            {blackout.lostEmeralds.length > 0 && (
              <div className="p-2.5 bg-rose-950 border border-rose-600 text-[11px] text-amber-300 font-mono-num">
                {lang === 'ru' ? 'Выброшено в космос / на планету:' : 'Ejected into space / surface:'}{' '}
                {blackout.lostEmeralds.map((id) => loc(lang, state.emeralds[id].name)).join(', ')}
              </div>
            )}
            {!eggmanAtDe && (
              <button type="button" onClick={onRecallEggman} className="w-full py-2 border border-amber-400 bg-amber-950 hover:bg-amber-900 text-amber-200 font-mono-num text-[10px] uppercase cursor-pointer">
                {settings.blackoutMinigames
                  ? lang === 'ru' ? 'ВЕРНУТЬ ЭГГМАНА (УПРОЩАЕТ МИНИ-ИГРЫ)' : 'RECALL EGGMAN (EASIER MINIGAMES)'
                  : lang === 'ru' ? 'ЭКСТРЕННО ВЕРНУТЬ ЭГГМАНА (-50% ЦЕНА)' : 'EMERGENCY RECALL EGGMAN (-50% COST)'}
              </button>
            )}
            <div className="space-y-2">
              {nodes.map((n) => {
                const fixed = blackout.nodesFixed[n.idx];
                return (
                  <button
                    key={n.idx}
                    type="button"
                    disabled={fixed}
                    onClick={() => {
                      if (settings.blackoutMinigames) setActiveNode(n.idx);
                      else onRepairNode(n.idx, false);
                    }}
                    className={`w-full p-3 border font-mono-num text-xs text-left flex items-center justify-between gap-2 cursor-pointer ${fixed ? 'bg-emerald-950 border-emerald-500 text-emerald-300' : 'bg-rose-950 border-rose-500 hover:bg-rose-800 text-rose-100'}`}
                  >
                    <div>
                      <div>{lang === 'ru' ? n.ru : n.en}</div>
                      {settings.blackoutMinigames && !fixed && (
                        <div className="text-[9px] text-amber-300/90 mt-0.5">{n.sub[lang]}</div>
                      )}
                    </div>
                    {fixed ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : settings.blackoutMinigames ? (
                      <span className="text-[10px] text-amber-300 flex items-center gap-1 font-bold">
                        <Wrench className="w-3 h-3" /> {lang === 'ru' ? 'ЧИНИТЬ' : 'FIX'}
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-300">{ringCost}R / {scrapCost}S</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="text-[9px] text-rose-400/80 font-mono-num text-center">
              {settings.blackoutMinigames
                ? lang === 'ru' ? 'Режим: Мини-игры (бесплатно). Переключить на покупку можно в ⚙.' : 'Mode: Minigames (free). Switch to Buy-to-Fix via ⚙.'
                : lang === 'ru' ? 'Режим: Покупка ремонта. Включить мини-игры можно в ⚙.' : 'Mode: Buy-to-Fix. Enable minigames via ⚙.'}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* ============================================================
 * SETTINGS MODAL (Accessible from HUD, Title & Blackout!)
 * ============================================================ */
export const SettingsModal: React.FC<{
  lang: Lang;
  settings: GameSettings;
  muted: boolean;
  onClose: () => void;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onSetLang: (l: Lang) => void;
  onClearSave: () => void;
  onDebug: (cmd: 'resources' | 'chaos' | 'sol' | 'master' | 'blackout' | 'event' | 'turns', eventId?: string) => void;
}> = ({ lang, settings, muted, onClose, onUpdate, onToggleMute, onSetLang, onClearSave, onDebug }) => {
  const [confirmClear, setConfirmClear] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] egg-scrim flex items-center justify-center p-4">
      <div className="animate-slide-up egg-panel egg-cut max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#253149] pb-3">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-300" />
            <h2 className="font-display text-base font-black uppercase tracking-widest text-white">
              {lang === 'ru' ? 'НАСТРОЙКИ' : 'SETTINGS'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {/* Blackout Minigames toggle */}
          <div className="p-3 rounded egg-card flex items-center justify-between gap-3">
            <div>
              <div className="font-display font-bold text-white uppercase">
                {lang === 'ru' ? 'Мини-игры ремонта (Яйцо Смерти)' : 'Repair Minigames (Death Egg)'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {lang === 'ru'
                  ? 'ВКЛ: 3 бесплатные мини-игры. ВЫКЛ: мгновенный ремонт за Кольца и Лом.'
                  : 'ON: 3 free interactive minigames. OFF: instant repair using Rings & Scrap.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ blackoutMinigames: !settings.blackoutMinigames })}
              className={`px-3 py-1.5 rounded font-display text-[10px] font-black uppercase border shrink-0 cursor-pointer ${
                settings.blackoutMinigames
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : 'bg-[#1a2235] border-[#3b4a69] text-slate-300'
              }`}
            >
              {settings.blackoutMinigames ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Default Auto-Assault */}
          <div className="p-3 rounded egg-card flex items-center justify-between gap-3">
            <div>
              <div className="font-display font-bold text-white uppercase">
                {lang === 'ru' ? 'Авто-атака новых корпусов' : 'Auto-Attack New Armies'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {lang === 'ru' ? 'Новые армии атакуют вражеский сектор сразу по прибытии.' : 'Newly deployed armies attack hostile sectors on arrival.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ defaultAutoAssault: !settings.defaultAutoAssault })}
              className={`px-3 py-1.5 rounded font-display text-[10px] font-black uppercase border shrink-0 cursor-pointer ${
                settings.defaultAutoAssault ? 'bg-rose-600 border-rose-400 text-white' : 'bg-[#1a2235] border-[#3b4a69] text-slate-300'
              }`}
            >
              {settings.defaultAutoAssault ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Audio */}
          <div className="p-3 rounded egg-card flex items-center justify-between gap-3">
            <div className="font-display font-bold text-white uppercase flex items-center gap-2">
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
              {lang === 'ru' ? 'Звук и синтезатор' : 'Audio & Synth FX'}
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-3 py-1.5 rounded font-display text-[10px] font-black uppercase border cursor-pointer ${
                !muted ? 'bg-emerald-500 border-emerald-300 text-slate-950' : 'bg-rose-950 border-rose-500 text-rose-200'
              }`}
            >
              {muted ? 'OFF' : 'ON'}
            </button>
          </div>

          {/* Language */}
          <div className="p-3 rounded egg-card flex items-center justify-between gap-3">
            <div className="font-display font-bold text-white uppercase">{lang === 'ru' ? 'Язык' : 'Language'}</div>
            <div className="flex gap-1">
              {(['ru', 'en'] as Lang[]).map((l) => (
                <button key={l} type="button" onClick={() => onSetLang(l)} className={`px-3 py-1 rounded font-display text-[10px] font-black uppercase cursor-pointer ${lang === l ? 'bg-rose-600 text-white' : 'bg-[#1a2235] text-slate-300'}`}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* ===== DEBUG LAB ===== */}
          <div className="pt-3 mt-1 border-t-2 border-dashed border-rose-500/60 space-y-2">
            <div className="font-display text-[11px] font-black uppercase text-rose-300 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" /> {lang === 'ru' ? 'ЛАБОРАТОРИЯ ДЕБАГА (TEST TOOLS)' : 'DEBUG LAB (TEST TOOLS)'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['resources', lang === 'ru' ? '+5000 всего' : '+5000 All Resources'],
                ['chaos', lang === 'ru' ? '+1 Изумруд Хаоса' : '+1 Chaos Emerald'],
                ['sol', lang === 'ru' ? '+1 Сол-Изумруд' : '+1 Sol Emerald'],
                ['master', lang === 'ru' ? 'Украсть Мастер' : 'Steal Master Emerald'],
                ['blackout', lang === 'ru' ? 'БЛЭКАУТ сейчас' : 'Trigger Blackout'],
                ['turns', lang === 'ru' ? '+5 ходов' : '+5 Turns'],
              ] as const).map(([cmd, label]) => (
                <button key={cmd} type="button" onClick={() => onDebug(cmd)} className="px-2 py-1.5 rounded bg-[#22101a] hover:bg-rose-700 border border-rose-700/70 text-rose-100 font-display text-[9px] font-bold uppercase cursor-pointer">
                  {label}
                </button>
              ))}
            </div>
            <div className="text-[9px] font-mono-num text-slate-400 uppercase">
              {lang === 'ru' ? 'Событие:' : 'Fire Event:'}
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto egg-scroll pr-1">
              {[
                ['intro', 'Intro'], ['first_emerald', 'First Emerald'], ['overload_discovery', 'Overload'],
                ['sol_emerald_first', 'First Sol'], ['master_emerald_stolen', 'Master Stolen'],
                ['master_disappearance', 'Master Vanishes'], ['deathegg_raid', 'Death Egg Raid'],
                ['pillar_sonic_shadow', 'Sonic/Shadow Pillar'], ['pillar_gun_convoy', 'G.U.N. Pillar'],
                ['ev_silver_arrives', 'Silver Arrives'], ['ev_sol_rift', 'Blaze & Sol Rift'],
                ['ev_knuckles_fury', 'Knuckles Fury'], ['ev_amy_uprising', 'Amy Uprising'],
                ['ev_tower_ultimatum', 'Tower Ultimatum'], ['ev_omega_breakout', 'Omega Breakout'],
                ['ev_sonic_call', 'Sonic Call'], ['act3_ascendant', 'Act III'],
              ].map(([id, label]) => (
                <button key={id} type="button" onClick={() => onDebug('event', id)} className="px-2 py-1 rounded bg-[#121a2b] hover:bg-cyan-800 border border-cyan-800/50 text-cyan-100 font-mono-num text-[9px] text-left truncate cursor-pointer">
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Clear Save */}
          <div className="pt-2 border-t border-[#253149]">
            {!confirmClear ? (
              <button type="button" onClick={() => setConfirmClear(true)} className="w-full py-2 rounded bg-[#181018] hover:bg-rose-950 border border-rose-800 text-rose-300 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> {lang === 'ru' ? 'Сбросить сохранение' : 'Clear Saved Campaign'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClearSave();
                  setConfirmClear(false);
                }}
                className="w-full py-2 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-[10px] font-black uppercase cursor-pointer"
              >
                {lang === 'ru' ? 'ПОДТВЕРДИТЬ УДАЛЕНИЕ СОХРАНЕНИЯ' : 'CONFIRM DELETE SAVE'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * ENDING MODAL
 * ============================================================ */
export const EndingModal: React.FC<{ state: GameState; onRestart: () => void }> = ({ state, onRestart }) => {
  if (!state.ending) return null;
  const { lang, ending } = state;
  const win = ending !== 'defeat';
  return (
    <div className="fixed inset-0 z-50 egg-scrim flex items-center justify-center p-4">
      <div className="animate-slide-up egg-panel-crimson egg-cut max-w-lg w-full p-6 text-center space-y-5">
        <div className="flex justify-center"><PortraitSvg id="eggman" expression={win ? 'smug' : 'angry'} className="w-28 h-28" /></div>
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 font-mono-num text-xs uppercase tracking-[0.3em] text-amber-300">
            {win ? <Crown className="w-4 h-4" /> : <Skull className="w-4 h-4 text-rose-400" />}
            {win ? (lang === 'ru' ? 'ТРИУМФ ИМПЕРИИ' : 'IMPERIAL TRIUMPH') : lang === 'ru' ? 'ПОРАЖЕНИЕ' : 'DEFEAT'}
          </div>
          <h2 className="font-display text-3xl font-black uppercase text-white">
            {ending === 'chaos_sovereignty' ? (lang === 'ru' ? 'ВЛАСТЬ ХАОСА!' : 'CHAOS SOVEREIGNTY!') : ending === 'iron_hegemony' ? (lang === 'ru' ? 'ЖЕЛЕЗНАЯ ГЕГЕМОНИЯ!' : 'IRON HEGEMONY!') : lang === 'ru' ? 'ИМПЕРИЯ ПАЛА' : 'EMPIRE SHATTERED'}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed pt-1">
            {ending === 'chaos_sovereignty'
              ? lang === 'ru' ? 'Луч Покорения озарил планету! G.U.N. и герои сложили оружие перед мощью Изумрудов Хаоса!' : 'The Subjugation Beam crowned the planet! G.U.N. and the Heroes bowed before the Chaos Emeralds!'
              : ending === 'iron_hegemony'
              ? lang === 'ru' ? 'Ваши бадники маршируют по Централ-Сити! Сталь и IQ 300 покорили мир!' : 'Your Badnik legions march through Central City! Steel and 300 IQ conquered the globe!'
              : lang === 'ru' ? 'Все базы утрачены... «Я ещё вернусь, проклятый синий ёж!!»' : 'Every base has fallen... “I will be back, you insufferable blue hedgehog!!”'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 font-mono-num text-xs egg-card p-3 rounded">
          <div><div className="text-[9px] text-slate-400">{loc(lang, UI.turn)}</div><div className="text-white font-bold text-base">{state.turn}</div></div>
          <div><div className="text-[9px] text-slate-400">{lang === 'ru' ? 'ПОБЕДЫ' : 'BATTLES'}</div><div className="text-emerald-300 font-bold text-base">{state.totalBattlesWon}</div></div>
          <div><div className="text-[9px] text-slate-400">{loc(lang, UI.emeralds)}</div><div className="text-amber-300 font-bold text-base">{state.totalEmeraldsCaptured}</div></div>
        </div>
        {(getOwnedSolEmeralds(state).length > 0 || state.masterEmerald?.holder.type === 'deathegg') && (
          <div className="flex items-center justify-center gap-3 text-xs font-mono-num text-amber-200">
            {getOwnedSolEmeralds(state).length > 0 && <span>SOL: {getOwnedSolEmeralds(state).length}/7</span>}
            {state.masterEmerald?.holder.type === 'deathegg' && <span className="text-emerald-300">★ MASTER EMERALD</span>}
          </div>
        )}
        <button type="button" onClick={onRestart} className="w-full py-3 rounded bg-gradient-to-r from-rose-600 to-amber-500 text-slate-950 font-display text-sm font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer">
          <RotateCcw className="w-4 h-4" /> {loc(lang, UI.newCampaign)}
        </button>
      </div>
    </div>
  );
};
