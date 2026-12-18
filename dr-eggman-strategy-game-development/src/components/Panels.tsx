import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crosshair,
  Eye,
  Factory,
  FlaskConical,
  Lock,
  Plus,
  Send,
  Shield,
  Sparkles,
  Swords,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ARTIFACTS,
  BADNIKS,
  BADNIK_LIST,
  DEATH_EGG_PHASES,
  EGG_CARRIER_COST,
  FAKE_EMERALD_COST,
  LOCATIONS,
  LOC_MAP,
  RIVAL_PORTRAIT,
  TECH_LIST,
} from '../game/data';
import {
  getDeathEggEmeralds,
  getMaxArmies,
  getOwnedEmeralds,
  getOwnedSolEmeralds,
  getRivalCombatPower,
  getRosterPower,
  getUnitCombatPower,
  isEmeraldOwnedByEggman,
} from '../game/engine';
import { loc, UI } from '../game/i18n';
import type {
  BadnikCategory,
  BadnikId,
  EconomySummary,
  EmeraldId,
  GameState,
  RivalActorId,
  TechBranch,
  TechId,
} from '../game/types';
import { BadnikIcon, ChaosEmeraldSvg, MasterEmeraldSvg, PortraitSvg, SolEmeraldSvg } from './Art';

/* ============================================================
 * FACTORY PANEL — 16 Badniks, Egg Carrier, Fake Emeralds & Armies
 * ============================================================ */
export const FactoryPanel: React.FC<{
  state: GameState;
  eco: EconomySummary;
  onClose: () => void;
  onQueueBadnik: (id: BadnikId, qty: number) => void;
  onReinforceAll: (unitId: string) => void;
  onCreateArmy: (locationId: string) => void;
  onBuildEggCarrier: () => void;
  onCraftFakeEmerald: () => void;
}> = ({ state, eco, onClose, onQueueBadnik, onReinforceAll, onCreateArmy, onBuildEggCarrier, onCraftFakeEmerald }) => {
  const { lang } = state;
  const [cat, setCat] = useState<'all' | BadnikCategory>('all');
  const ownedSurface = LOCATIONS.filter((l) => l.kind !== 'orbit' && state.locations[l.id].faction === 'eggman');
  const [spawnLoc, setSpawnLoc] = useState<string>(ownedSurface[0]?.id ?? 'metropolis');

  const reserveTotal = Object.values(state.reserve).reduce((a, b) => a + (b ?? 0), 0);
  const filtered = cat === 'all' ? BADNIK_LIST : BADNIK_LIST.filter((b) => b.category === cat);
  const cats: { id: 'all' | BadnikCategory; label: { ru: string; en: string } }[] = [
    { id: 'all', label: { ru: 'ВСЕ', en: 'ALL' } },
    { id: 'scout', label: { ru: 'РАЗВЕДКА', en: 'SCOUT' } },
    { id: 'infantry', label: { ru: 'ПЕХОТА', en: 'INFANTRY' } },
    { id: 'aerial', label: { ru: 'АВИАЦИЯ', en: 'AERIAL' } },
    { id: 'amphibious', label: { ru: 'АМФИБИИ', en: 'NAVAL' } },
    { id: 'heavy', label: { ru: 'ТЯЖЁЛЫЕ', en: 'HEAVY' } },
    { id: 'elite', label: { ru: 'ЭЛИТА', en: 'ELITE' } },
  ];

  const canBuildCarrier =
    !state.eggCarrierBuilt &&
    state.researchedTechs.includes('egg_carrier_frame') &&
    state.rings >= EGG_CARRIER_COST.rings &&
    state.scrap >= EGG_CARRIER_COST.scrap;

  const hasFakeTech = state.researchedTechs.includes('fake_emerald');
  const canCraftFake =
    hasFakeTech &&
    state.rings >= FAKE_EMERALD_COST.rings &&
    state.scrap >= FAKE_EMERALD_COST.scrap &&
    state.science >= FAKE_EMERALD_COST.science;

  return (
    <div className="fixed inset-0 z-30 egg-scrim flex items-center justify-center p-3 pt-[68px] pb-[20px]">
      <div className="animate-slide-up w-full h-full max-w-[1340px] egg-panel hud-scan egg-cut flex flex-col overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-rose-600 via-amber-400 to-rose-600" />
        <div className="px-5 py-3 border-b border-[#253149] bg-[#0c111d] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Factory className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-extrabold tracking-widest uppercase text-white">
                {lang === 'ru' ? 'ИМПЕРСКИЙ ЗАВОД БАДНИКОВ' : 'IMPERIAL BADNIK FOUNDRY'}
              </h2>
              <div className="text-[10px] font-mono-num text-slate-300">
                {loc(lang, UI.assembly)}: <span className="text-amber-300 font-bold">{state.assemblyLeft}</span>/{eco.assemblyMax}
                {' • '}{loc(lang, UI.power)}: <span className={eco.powerNet >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>{eco.powerProduced}/{eco.powerConsumed}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {cats.map((c) => (
              <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`px-2.5 py-1 rounded font-display text-[10px] font-bold uppercase cursor-pointer ${cat === c.id ? 'bg-rose-600 text-white' : 'bg-[#161f32] text-slate-200 hover:bg-[#22304c]'}`}>
                {loc(lang, c.label)}
              </button>
            ))}
            <button type="button" onClick={onClose} className="ml-2 p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-100 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_330px] bg-[#080c15]">
          <div className="overflow-y-auto egg-scroll p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
            {/* Egg Carrier card */}
            {!state.eggCarrierBuilt && (
              <div className="sm:col-span-2 xl:col-span-3 rounded p-3 bg-[#1d0e16] border border-amber-400 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BadnikIcon id="egg_carrier" className="w-14 h-14 shrink-0" />
                  <div>
                    <div className="font-display text-sm font-extrabold text-amber-200 uppercase">
                      {lang === 'ru' ? 'Флагман «EGG CARRIER»' : 'Flagship EGG CARRIER'}
                    </div>
                    <div className="text-[11px] text-slate-200">
                      {lang === 'ru' ? 'Летающая крепость-авианосец (ATK 520 + трюм + огромный радар).' : 'Flying fortress carrier (ATK 520 + Badnik bay + massive radar).'}
                    </div>
                  </div>
                </div>
                <button type="button" disabled={!canBuildCarrier} onClick={onBuildEggCarrier} className="px-4 py-2 rounded bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-display text-xs font-black uppercase cursor-pointer">
                  {state.researchedTechs.includes('egg_carrier_frame')
                    ? `${loc(lang, UI.build)} (${EGG_CARRIER_COST.rings}R / ${EGG_CARRIER_COST.scrap}S)`
                    : lang === 'ru' ? 'НУЖНА ТЕХН.: ВЕРФЬ ЯЙЦЕНОСЦА' : 'REQ TECH: EGG CARRIER'}
                </button>
              </div>
            )}

            {/* Fake Chaos Emerald Decoy card */}
            {hasFakeTech && (
              <div className="sm:col-span-2 xl:col-span-3 rounded p-3 bg-[#171208] border border-emerald-400 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ChaosEmeraldSvg color="#facc15" size={40} />
                  <div>
                    <div className="font-display text-sm font-extrabold text-emerald-200 uppercase">
                      {lang === 'ru' ? `Фальшивый Изумруд-ловушка (в запасе: ${state.fakeEmeraldsStock})` : `Fake Chaos Emerald Trap (stock: ${state.fakeEmeraldsStock})`}
                    </div>
                    <div className="text-[11px] text-slate-200">
                      {lang === 'ru' ? 'Закладывается в любой сектор. Приманивает героев и G.U.N., оглушая на 6 ходов!' : 'Plant in any sector. Lures Heroes & G.U.N. into a 6-turn stun blast!'}
                    </div>
                  </div>
                </div>
                <button type="button" disabled={!canCraftFake} onClick={onCraftFakeEmerald} className="px-4 py-2 rounded bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 font-display text-xs font-black uppercase cursor-pointer">
                  +1 ({FAKE_EMERALD_COST.rings}R / {FAKE_EMERALD_COST.scrap}S / {FAKE_EMERALD_COST.science}SC)
                </button>
              </div>
            )}

            {filtered.map((b) => {
              const unlocked = !b.reqTech || state.researchedTechs.includes(b.reqTech);
              const inRes = state.reserve[b.id] ?? 0;
              const maxCan = unlocked
                ? Math.min(
                    Math.floor(state.assemblyLeft / b.assembly),
                    b.rings > 0 ? Math.floor(state.rings / b.rings) : 9999,
                    b.scrap > 0 ? Math.floor(state.scrap / b.scrap) : 9999,
                  )
                : 0;
              return (
                <div key={b.id} className={`rounded p-3 border flex flex-col justify-between gap-2.5 ${unlocked ? 'egg-card hover:border-rose-400' : 'bg-[#0a0d16] border-[#192235] opacity-60'}`}>
                  <div className="flex items-start gap-2.5">
                    <div className="w-12 h-12 rounded bg-[#070a12] border border-[#253149] flex items-center justify-center shrink-0">
                      <BadnikIcon id={b.id} className="w-10 h-10" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-bold text-white uppercase truncate">{loc(lang, b.name)}</span>
                        {inRes > 0 && <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-200 font-bold">×{inRes}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 font-mono-num text-[10px] text-slate-200">
                        <span className="text-rose-300 font-bold">ATK {b.attack}</span>
                        <span className="text-sky-300">DEF {b.defense}</span>
                        {b.antiHero > 0 && <span className="text-amber-300 font-bold">AH+{b.antiHero}</span>}
                      </div>
                      <p className="text-[10px] text-slate-300 mt-1 leading-snug">{loc(lang, b.desc)}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-num bg-[#070a12] px-2 py-1 rounded border border-[#1d273b]">
                      <span className="text-amber-300 font-bold">{b.rings}R</span>
                      <span className="text-slate-100">{b.scrap}S</span>
                      <span className="text-cyan-300">ASM {b.assembly}</span>
                    </div>
                    {unlocked ? (
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 5, 20].map((q) => (
                          <button key={q} type="button" disabled={maxCan < q} onClick={() => onQueueBadnik(b.id, q)} className="py-1 rounded bg-[#182236] hover:bg-rose-600 disabled:opacity-30 text-white font-mono-num text-[10px] font-bold cursor-pointer">
                            +{q}
                          </button>
                        ))}
                        <button type="button" disabled={maxCan <= 0} onClick={() => onQueueBadnik(b.id, maxCan)} className="py-1 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white font-display text-[9px] font-black uppercase cursor-pointer">
                          MAX ({maxCan})
                        </button>
                      </div>
                    ) : (
                      <div className="py-1 rounded bg-[#070a12] border border-[#1d273b] text-center font-mono-num text-[9px] text-slate-400 flex items-center justify-center gap-1">
                        <Lock className="w-3 h-3" /> {lang === 'ru' ? 'ТРЕБУЕТСЯ ТЕХНОЛОГИЯ' : 'TECH REQUIRED'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-l border-[#253149] bg-[#0b101c] p-4 overflow-y-auto egg-scroll space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-amber-300">{lang === 'ru' ? 'РЕЗЕРВ БАДНИКОВ' : 'BADNIK RESERVE'}</h3>
                <span className="font-mono-num text-sm font-bold text-white">{reserveTotal}</span>
              </div>
              {reserveTotal > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(Object.entries(state.reserve) as [BadnikId, number][]).filter(([, c]) => c > 0).map(([bid, c]) => (
                    <span key={bid} className="px-2 py-0.5 rounded bg-[#161f32] border border-[#2f3d58] font-mono-num text-[10px] text-slate-100">
                      {loc(lang, BADNIKS[bid].name)} ×{c}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 mt-1">{lang === 'ru' ? 'Соберите бадников слева.' : 'Build Badniks on the left.'}</div>
              )}
            </div>

            <div className="rounded p-3 egg-card space-y-2">
              <div className="font-display text-[11px] font-bold uppercase text-white flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-rose-400" />
                {lang === 'ru' ? 'Новый ударный корпус' : 'Deploy New Army'} ({state.units.filter((u) => u.kind === 'army').length}/{getMaxArmies(state)})
              </div>
              <select value={spawnLoc} onChange={(e) => setSpawnLoc(e.target.value)} className="w-full bg-[#070a12] border border-[#334155] rounded px-2 py-1.5 text-xs text-white">
                {ownedSurface.map((l) => <option key={l.id} value={l.id}>{loc(lang, l.name)}</option>)}
              </select>
              <button type="button" disabled={reserveTotal === 0 || state.units.filter((u) => u.kind === 'army').length >= getMaxArmies(state)} onClick={() => onCreateArmy(spawnLoc)} className="w-full py-2 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-display text-[10px] font-black uppercase cursor-pointer">
                {lang === 'ru' ? `ВЫВЕСТИ ВЕСЬ РЕЗЕРВ (${reserveTotal})` : `DEPLOY ALL RESERVE (${reserveTotal})`}
              </button>
            </div>

            <div className="space-y-2">
              <div className="font-display text-[10px] font-bold uppercase tracking-widest text-slate-300">{lang === 'ru' ? 'Пополнить отряды' : 'Reinforce Active Units'}</div>
              {state.units.filter((u) => u.kind !== 'metal_sonic' && u.kind !== 'sage').map((u) => (
                <div key={u.id} className="p-2.5 rounded egg-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[11px] font-bold text-white">{loc(lang, u.name)}</span>
                    <span className="font-mono-num text-[10px] text-rose-300 font-bold">ATK {getUnitCombatPower(state, u)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>{loc(lang, LOC_MAP[u.locationId].name)}</span>
                    <span className="font-mono-num">{getRosterPower(state, u.roster).count} bot</span>
                  </div>
                  <button type="button" disabled={reserveTotal === 0} onClick={() => onReinforceAll(u.id)} className="w-full py-1.5 rounded bg-[#182236] hover:bg-emerald-600 disabled:opacity-35 text-white font-display text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                    <Send className="w-3 h-3" /> {lang === 'ru' ? 'ПЕРЕБРОСИТЬ РЕЗЕРВ' : 'TRANSFER RESERVE'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * LAB PANEL — Pure Robots & Gameplay-Changing Techs!
 * ============================================================ */
export const LabPanel: React.FC<{
  state: GameState;
  eco: EconomySummary;
  onClose: () => void;
  onResearch: (id: TechId) => void;
}> = ({ state, eco, onClose, onResearch }) => {
  const { lang } = state;
  const knowsOverload = state.deathEgg.discoveredOverload;
  const branches: { id: TechBranch; label: { ru: string; en: string }; accent: string }[] = [
    { id: 'robotics', label: { ru: 'БАДНИКИ', en: 'ROBOTICS' }, accent: 'text-rose-300 border-rose-500' },
    { id: 'elites', label: { ru: 'ЭЛИТА И ТИТАНЫ', en: 'ELITES & TITANS' }, accent: 'text-amber-300 border-amber-400' },
    { id: 'gadgets', label: { ru: 'ГАДЖЕТЫ', en: 'GADGETS' }, accent: 'text-cyan-300 border-cyan-400' },
    { id: 'orbital', label: { ru: 'DEATH EGG И ОРБИТА', en: 'DEATH EGG & ORBIT' }, accent: 'text-purple-300 border-purple-400' },
  ];

  return (
    <div className="fixed inset-0 z-30 egg-scrim flex items-center justify-center p-3 pt-[68px] pb-[20px]">
      <div className="animate-slide-up w-full h-full max-w-[1340px] egg-panel hud-scan egg-cut flex flex-col overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-cyan-500 via-purple-500 to-rose-500" />
        <div className="px-5 py-3 border-b border-[#253149] bg-[#0c111d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FlaskConical className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-base font-extrabold tracking-widest uppercase text-white">
                {lang === 'ru' ? 'НАУЧНАЯ ЛАБОРАТОРИЯ (РОБОТЫ И ГАДЖЕТЫ)' : 'IMPERIAL LAB (ROBOTS & GADGETS)'}
              </h2>
              <div className="text-[10px] font-mono-num text-slate-300">
                {loc(lang, UI.science)}: <span className="text-cyan-300 font-bold">{state.science}</span> (+{eco.scienceIncome}) •{' '}
                {loc(lang, UI.rings)}: <span className="text-amber-300 font-bold">{state.rings}</span>
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto egg-scroll p-4 bg-[#080c15] space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {branches.map((br) => (
              <div key={br.id} className="space-y-2.5">
                <div className={`font-display text-xs font-extrabold tracking-widest uppercase pb-1.5 border-b-2 ${br.accent}`}>
                  {loc(lang, br.label)}
                </div>
                {TECH_LIST.filter((t) => t.branch === br.id && (!t.hiddenUntilOverload || knowsOverload)).map((t) => {
                  const done = state.researchedTechs.includes(t.id);
                  const reqOk = (!t.reqTech || state.researchedTechs.includes(t.reqTech)) && (!t.reqArtifact || state.artifacts.includes(t.reqArtifact));
                  const canAfford = state.science >= t.science && state.rings >= t.rings;
                  return (
                    <div key={t.id} className={`rounded p-3 border ${done ? 'bg-[#0a1f17] border-emerald-400' : reqOk ? 'egg-card hover:border-cyan-400' : 'bg-[#0a0d16] border-[#1a2234] opacity-60'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-xs font-bold text-white uppercase leading-tight">{loc(lang, t.name)}</span>
                        {done && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </div>
                      <div className="text-[10px] font-mono-num text-amber-300 font-bold mt-1">{loc(lang, t.effectShort)}</div>
                      <p className="text-[10px] text-slate-300 mt-1 leading-snug">{loc(lang, t.desc)}</p>
                      {!done && (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[10px] text-cyan-300 font-bold">{t.science} SC / <span className="text-amber-300">{t.rings}R</span></span>
                          <button type="button" disabled={!reqOk || !canAfford} onClick={() => onResearch(t.id)} className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 disabled:opacity-35 text-slate-950 font-display text-[9px] font-black uppercase cursor-pointer">
                            {reqOk ? loc(lang, UI.research) : t.reqArtifact ? (lang === 'ru' ? 'АРТЕФАКТ' : 'ARTIFACT') : lang === 'ru' ? 'ЗАКРЫТО' : 'LOCKED'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="border-t border-[#253149] pt-3">
            <div className="font-display text-xs font-bold uppercase tracking-widest text-purple-300 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> {lang === 'ru' ? 'АРТЕФАКТЫ' : 'ARTIFACTS'} ({state.artifacts.length}/5)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {Object.values(ARTIFACTS).map((a) => {
                const owned = state.artifacts.includes(a.id);
                return (
                  <div key={a.id} className={`rounded p-2.5 border ${owned ? 'bg-[#1c102b] border-purple-400' : 'bg-[#0a0d16] border-[#1d273b] opacity-60'}`}>
                    <div className="font-display text-[11px] font-bold text-white uppercase">{owned ? loc(lang, a.name) : '???'}</div>
                    <div className="text-[10px] text-purple-200 mt-0.5">{owned ? loc(lang, a.bonus) : lang === 'ru' ? 'Ищите в загадках на карте' : 'Found in map mysteries'}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * DEATH EGG PANEL — Spoiler-free until overload is discovered!
 * ============================================================ */
export const DeathEggPanel: React.FC<{
  state: GameState;
  eco: EconomySummary;
  onClose: () => void;
  onUpgrade: () => void;
  onRecalibrate: () => void;
  onInstallDampener: () => void;
  onTransferEmerald: (emeraldId: EmeraldId, target: { type: 'deathegg' } | { type: 'eggmobile' } | { type: 'location'; locationId: string }, force?: boolean) => void;
  onAssignSpecialGem: (kind: 'sol' | 'master', solId: string | null, target: { type: 'deathegg' } | { type: 'eggmobile' } | { type: 'location'; locationId: string }) => void;
  onFireVictoryBeam: () => void;
  onStartOrbitalStrike: () => void;
}> = ({ state, eco, onClose, onUpgrade, onRecalibrate, onInstallDampener, onTransferEmerald, onAssignSpecialGem, onFireVictoryBeam, onStartOrbitalStrike }) => {
  const { lang, deathEgg } = state;
  const deEmeralds = getDeathEggEmeralds(state);
  const ownedEmeralds = getOwnedEmeralds(state);
  const ownedSol = getOwnedSolEmeralds(state);
  const curPhase = DEATH_EGG_PHASES[deathEgg.phase - 1];
  const nextPhase = deathEgg.phase < 5 ? DEATH_EGG_PHASES[deathEgg.phase] : null;
  // STRICT: zero stability or cap spoilers before overload is discovered!
  const knowsRisk = deathEgg.discoveredOverload;
  const dampR = 450 + deathEgg.dampeners * 250;
  const dampS = 350 + deathEgg.dampeners * 200;

  const ownedGenerators = LOCATIONS.filter(
    (l) => state.locations[l.id].faction === 'eggman' && state.locations[l.id].buildings.includes('generator') && !Object.values(state.emeralds).some((e) => e.holder.type === 'location' && e.holder.locationId === l.id),
  );
  const canUpgrade = !!nextPhase && (!nextPhase.reqTech || state.researchedTechs.includes(nextPhase.reqTech)) && state.rings >= nextPhase.rings && state.scrap >= nextPhase.scrap;
  const canWin = deathEgg.phase >= 5 && (deEmeralds.length >= 5 || ownedSol.length >= 5);
  const hasME = state.masterEmerald?.holder.type === 'deathegg';

  const orbitalModules: { id: TechId; ru: string; en: string }[] = [
    { id: 'tractor_beam', ru: 'Луч Захвата (+70R/+90S)', en: 'Tractor Array (+70R/+90S)' },
    { id: 'badnik_drop_pods', ru: 'Десантные Капсулы (1 х.)', en: 'Drop Pods (1T launch)' },
    { id: 'egg_fleet_dock', ru: 'Доки Флота (+45 ASM)', en: 'Fleet Dock (+45 ASM)' },
    { id: 'gravity_well', ru: 'Грави-Колодец (-скор. врагов)', en: 'Gravity Well (slows rivals)' },
    { id: 'eclipse_amplifier', ru: 'Усилитель «Затмение» (-75%)', en: 'Eclipse Amp (-75% strike)' },
  ];

  return (
    <div className="fixed inset-0 z-30 egg-scrim flex items-center justify-center p-3 pt-[68px] pb-[20px]">
      <div className="animate-slide-up w-full h-full max-w-[1280px] egg-panel-crimson hud-scan egg-cut flex flex-col overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-rose-600 via-white to-rose-600" />
        <div className="px-5 py-3 border-b border-[#401826] bg-[#140a10] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BadnikIcon id="death_egg" className="w-9 h-9" />
            <div>
              <h2 className="font-display text-base font-extrabold tracking-widest uppercase text-white">{loc(lang, curPhase.name)}</h2>
              <div className="text-[10px] font-mono-num text-rose-200">
                {lang === 'ru' ? 'Хранилище' : 'Emerald Vault'}:{' '}
                <span className="text-amber-300 font-bold">
                  {deEmeralds.length}/{knowsRisk ? curPhase.emeraldCapacity : 7}
                </span>{' '}
                • ⚡+{curPhase.powerOutput}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto egg-scroll p-5 bg-[#0a070b] grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
          <div className="space-y-4">
            <div className="relative h-[260px] rounded bg-[#05060b] border border-[#5c192b] flex items-center justify-center overflow-hidden">
              <div className="absolute w-48 h-48 rounded-full border border-rose-500/35 animate-radar-spin" />
              <div className="absolute w-32 h-32 rounded-full border border-dashed border-amber-400/40" />
              {hasME ? (
                <MasterEmeraldSvg size={64} className="relative z-10 animate-emerald-float" />
              ) : (
                <BadnikIcon id="death_egg" className="w-20 h-20 relative z-10" />
              )}
              {Array.from({ length: 7 }).map((_, i) => {
                const ang = (i / 7) * Math.PI * 2 - Math.PI / 2;
                const unlocked = !knowsRisk || i < curPhase.emeraldCapacity;
                const em = deEmeralds[i];
                return (
                  <div key={i} className="absolute flex items-center justify-center w-11 h-11 rounded-full border-2 bg-[#070a12]" style={{ transform: `translate(${Math.cos(ang) * 92}px, ${Math.sin(ang) * 92}px)`, borderColor: em ? em.color : unlocked ? '#facc15' : '#2b3852' }}>
                    {em ? <ChaosEmeraldSvg color={em.color} size={28} /> : unlocked ? <ChaosEmeraldSvg color="#64748b" size={24} empty /> : <Lock className="w-3.5 h-3.5 text-slate-600" />}
                  </div>
                );
              })}
            </div>

            {knowsRisk ? (
              <div className="rounded p-3.5 egg-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold uppercase text-white flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-rose-400" /> {lang === 'ru' ? 'Стабильность' : 'Stability'}
                  </span>
                  <span className={`font-mono-num text-sm font-bold ${deathEgg.stability > 60 ? 'text-emerald-300' : deathEgg.stability > 30 ? 'text-amber-300' : 'text-rose-400 animate-pulse'}`}>
                    {deathEgg.stability}% ({eco.stabilityDelta >= 0 ? `+${eco.stabilityDelta}` : eco.stabilityDelta}/{loc(lang, UI.turnsShort)})
                  </span>
                </div>
                <div className="h-2.5 w-full rounded bg-[#05070c] overflow-hidden">
                  <div className={`h-full ${deathEgg.stability > 60 ? 'bg-emerald-400' : deathEgg.stability > 30 ? 'bg-amber-400' : 'bg-rose-500'}`} style={{ width: `${deathEgg.stability}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={state.rings < 220 || state.scrap < 140} onClick={onRecalibrate} className="py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                    <Wrench className="w-3 h-3" /> +28% (220/140)
                  </button>
                  <button type="button" disabled={deathEgg.dampeners >= 5 || state.rings < dampR || state.scrap < dampS} onClick={onInstallDampener} className="py-1.5 rounded bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                    <Zap className="w-3 h-3" /> {lang === 'ru' ? `Демпфер ${deathEgg.dampeners}/5` : `Dampener ${deathEgg.dampeners}/5`}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded p-3.5 egg-card space-y-2">
                <div className="font-display text-xs font-bold uppercase text-amber-300 tracking-wider">
                  {lang === 'ru' ? 'Орбитальные модули (Лаба)' : 'Orbital Modules (Lab)'}
                </div>
                <div className="space-y-1">
                  {orbitalModules.map((mod) => {
                    const active = state.researchedTechs.includes(mod.id);
                    return (
                      <div key={mod.id} className={`flex items-center justify-between text-[10px] font-mono-num px-2 py-1 rounded ${active ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/40' : 'bg-[#070a12] text-slate-500'}`}>
                        <span>{lang === 'ru' ? mod.ru : mod.en}</span>
                        {active ? <Check className="w-3 h-3 text-emerald-400" /> : <span>—</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {knowsRisk && (
              <div className="flex flex-wrap gap-1">
                {orbitalModules.filter((m) => state.researchedTechs.includes(m.id)).map((mod) => (
                  <span key={mod.id} className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 font-mono-num text-[9px] text-emerald-200">
                    ✓ {lang === 'ru' ? mod.ru : mod.en}
                  </span>
                ))}
              </div>
            )}

            {deathEgg.phase >= 3 && (
              <button type="button" disabled={deathEgg.orbitalStrikeCooldown > 0} onClick={onStartOrbitalStrike} className="w-full py-2.5 rounded bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-display text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer">
                <Crosshair className="w-4 h-4" />
                {deathEgg.orbitalStrikeCooldown > 0 ? `${loc(lang, UI.orbitalStrike)} (${deathEgg.orbitalStrikeCooldown}${loc(lang, UI.turnsShort)})` : `${loc(lang, UI.orbitalStrike)} — ${lang === 'ru' ? 'ВЫБРАТЬ ЦЕЛЬ' : 'SELECT TARGET'}`}
              </button>
            )}

            {canWin && (
              <button type="button" onClick={onFireVictoryBeam} className="w-full py-3 rounded bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500 text-slate-950 font-display text-sm font-black uppercase tracking-widest animate-pulse cursor-pointer">
                {lang === 'ru' ? 'ВЫСТРЕЛ ЛУЧА ПОКОРЕНИЯ!' : 'FIRE SUBJUGATION BEAM!'}
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {DEATH_EGG_PHASES.map((p) => {
                const done = p.phase <= deathEgg.phase;
                const isNext = p.phase === deathEgg.phase + 1;
                return (
                  <div key={p.phase} className={`rounded p-3 border ${done ? 'bg-[#0a1f17] border-emerald-400' : isNext ? 'egg-card-crimson border-amber-400' : 'bg-[#0c0d14] border-[#1f2636] opacity-60'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-white uppercase">{loc(lang, p.name)}</span>
                      <span className="font-mono-num text-[10px] text-amber-300 font-bold">
                        {knowsRisk ? `${p.emeraldCapacity} EM` : `⚡+${p.powerOutput}`}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 mt-1">{loc(lang, knowsRisk ? p.desc : p.preDesc)}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono-num">
                      <span className="text-emerald-300">{loc(lang, knowsRisk ? p.unlockNote : p.preUnlockNote)}</span>
                      {isNext && (
                        <button type="button" disabled={!canUpgrade} onClick={onUpgrade} className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-display text-[9px] font-black uppercase cursor-pointer">
                          {p.reqTech && !state.researchedTechs.includes(p.reqTech)
                            ? (lang === 'ru' ? 'НУЖНА ТЕХНОЛОГИЯ' : 'TECH REQUIRED')
                            : `${p.rings}R / ${p.scrap}S`}
                        </button>
                      )}
                      {done && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#401826]">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-amber-300">
                {lang === 'ru' ? 'ВАШИ ИЗУМРУДЫ' : 'YOUR EMERALDS'} ({ownedEmeralds.length}/7)
              </h3>
              {ownedEmeralds.length === 0 ? (
                <div className="text-xs text-slate-400 p-4 rounded egg-card">
                  {lang === 'ru' ? 'Пока нет Изумрудов. Отправляйте Эггмана проверять загадки из диалогов!' : 'No Emeralds yet. Follow the mysterious leads from Orbot’s dialogues!'}
                </div>
              ) : (
                <div className="space-y-2">
                  {ownedEmeralds.map((em) => {
                    const over = em.holder.type !== 'deathegg' && deEmeralds.length >= curPhase.emeraldCapacity;
                    return (
                      <div key={em.id} className="rounded p-2.5 egg-card flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ChaosEmeraldSvg color={em.color} size={30} />
                          <div>
                            <div className="font-display text-xs font-bold text-white uppercase">{loc(lang, em.name)}</div>
                            <div className="text-[10px] text-emerald-300">
                              {em.holder.type === 'deathegg' ? 'Death Egg' : em.holder.type === 'eggmobile' ? (lang === 'ru' ? 'Эггмобиль' : 'Eggmobile') : em.holder.type === 'location' ? loc(lang, LOC_MAP[em.holder.locationId].name) : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {em.holder.type !== 'deathegg' && (
                            <button type="button" onClick={() => onTransferEmerald(em.id, { type: 'deathegg' }, over)} className={`px-2 py-1 rounded font-display text-[9px] font-bold uppercase cursor-pointer ${over && knowsRisk ? 'bg-rose-700 text-white border border-amber-300' : 'bg-[#182236] hover:bg-rose-600 text-white'}`}>
                              {over && knowsRisk ? '⚠ DEATH EGG (OVERLOAD!)' : '→ DEATH EGG'}
                            </button>
                          )}
                          {em.holder.type !== 'eggmobile' && (
                            <button type="button" onClick={() => onTransferEmerald(em.id, { type: 'eggmobile' })} className="px-2 py-1 rounded bg-[#182236] hover:bg-amber-400 hover:text-slate-950 text-white font-display text-[9px] font-bold uppercase cursor-pointer">
                              → {lang === 'ru' ? 'ЭГГМОБИЛЬ' : 'EGGMOBILE'}
                            </button>
                          )}
                          {ownedGenerators.slice(0, 2).map((g) => (
                            <button key={g.id} type="button" onClick={() => onTransferEmerald(em.id, { type: 'location', locationId: g.id })} className="px-2 py-1 rounded bg-[#182236] hover:bg-emerald-600 text-white font-display text-[9px] font-bold uppercase cursor-pointer">
                              → {loc(lang, g.name)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sol Emeralds Section — ONLY visible once player actually gets their 1st Sol Emerald! */}
            {state.discoveredSolEmeralds && (
              <div className="space-y-2 pt-2 border-t border-orange-500/40">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-orange-300">
                  {lang === 'ru' ? 'СОЛ-ИЗУМРУДЫ' : 'SOL EMERALDS'} ({ownedSol.length}/7)
                </h3>
                <div className="grid grid-cols-7 gap-2 egg-card p-2.5 rounded border-orange-500/40">
                  {Object.values(state.solEmeralds).map((se) => {
                    const owned = se.holder.type === 'deathegg';
                    return (
                      <div key={se.id} className="flex flex-col items-center justify-center gap-1" title={owned ? loc(lang, se.bonusDesc) : '???'}>
                        <SolEmeraldSvg color={se.color} size={24} empty={!owned} />
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ownedSol.map((se) => (
                    <span key={se.id} className="px-2 py-0.5 rounded bg-amber-950 border border-orange-400/60 text-[9px] font-mono-num text-amber-200">
                      {loc(lang, se.bonusDesc)}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.values(state.solEmeralds).filter((se) => se.holder.type !== 'sol_dimension' && se.holder.type !== 'rival' && se.holder.type !== 'mystery').map((se) => (
                    <div key={se.id} className="w-full p-2 rounded bg-[#170e08] border border-orange-500/50 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SolEmeraldSvg color={se.color} size={24} />
                        <span className="font-display text-[11px] font-bold text-white uppercase">{loc(lang, se.name)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {se.holder.type !== 'deathegg' && (
                          <button type="button" onClick={() => onAssignSpecialGem('sol', se.id, { type: 'deathegg' })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-rose-600 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ CORE</button>
                        )}
                        {se.holder.type !== 'eggmobile' && (
                          <button type="button" onClick={() => onAssignSpecialGem('sol', se.id, { type: 'eggmobile' })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-amber-500 hover:text-slate-950 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ POCKET</button>
                        )}
                        {ownedGenerators.slice(0, 2).map((g) => (
                          <button key={g.id} type="button" onClick={() => onAssignSpecialGem('sol', se.id, { type: 'location', locationId: g.id })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-emerald-600 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ {loc(lang, g.name)}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Master Emerald Pedestal — ONLY visible once player actually steals it! */}
            {state.discoveredMasterEmerald && (
              <div className="pt-2 border-t border-emerald-500/40">
                <div className={`p-3 rounded border flex items-center gap-3 ${hasME ? 'bg-emerald-950/60 border-emerald-400' : 'egg-card border-emerald-700/50 opacity-75'}`}>
                  <MasterEmeraldSvg size={44} empty={!hasME} className="shrink-0" />
                  <div>
                    <div className="font-display text-xs font-black uppercase text-emerald-200">
                      {lang === 'ru' ? 'МАСТЕР-ИЗУМРУД' : 'MASTER EMERALD'}
                    </div>
                    <div className="text-[10px] text-slate-200 mt-0.5">
                      {hasME
                        ? lang === 'ru' ? 'В центральном ядре: +60⚡, +20% ATK всех бадников!' : 'Vaulted in core: +60⚡, +20% all Badnik ATK!'
                        : lang === 'ru' ? 'Утрачен — можно вернуть из укрытия/базы!' : 'Lost — recover it from its hiding place!'}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {state.masterEmerald.holder.type !== 'deathegg' && (
                        <button type="button" onClick={() => onAssignSpecialGem('master', null, { type: 'deathegg' })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-rose-600 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ CORE</button>
                      )}
                      {state.masterEmerald.holder.type !== 'eggmobile' && (
                        <button type="button" onClick={() => onAssignSpecialGem('master', null, { type: 'eggmobile' })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-amber-500 hover:text-slate-950 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ POCKET</button>
                      )}
                      {ownedGenerators.slice(0, 2).map((g) => (
                        <button key={g.id} type="button" onClick={() => onAssignSpecialGem('master', null, { type: 'location', locationId: g.id })} className="px-2 py-1 rounded bg-[#1a2235] hover:bg-emerald-600 text-white font-display text-[9px] font-bold uppercase cursor-pointer">→ {loc(lang, g.name)}</button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * INTEL PANEL — Emeralds, ALL 15 Rivals (+ATTACK), Diplomacy & Log
 * ============================================================ */
export const IntelPanel: React.FC<{
  state: GameState;
  eco: EconomySummary;
  onClose: () => void;
  onFocusLocation: (locId: string) => void;
  onAttackRival: (rivalId: RivalActorId) => void;
  onPlacateShadow: () => void;
  onBribeRouge: () => void;
  onBribeChaotix: () => void;
}> = ({ state, eco, onClose, onFocusLocation, onAttackRival, onPlacateShadow, onBribeRouge, onBribeChaotix }) => {
  const { lang, rivalProgress: rp } = state;
  const activeRivals = Object.values(state.rivals).filter((r) => r.active);

  return (
    <div className="fixed inset-0 z-30 egg-scrim flex items-center justify-center p-3 pt-[68px] pb-[20px]">
      <div className="animate-slide-up w-full h-full max-w-[1340px] egg-panel hud-scan egg-cut flex flex-col overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-sky-500 via-emerald-400 to-rose-500" />
        <div className="px-5 py-3 border-b border-[#253149] bg-[#0c111d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Eye className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-extrabold tracking-widest uppercase text-white">
                {lang === 'ru' ? 'ДОСЬЕ // 7 ИЗУМРУДОВ И ДИПЛОМАТИЯ' : 'DOSSIER // 7 EMERALDS & DIPLOMACY'}
              </h2>
              <div className="text-[10px] font-mono-num text-slate-300">
                {loc(lang, UI.intel)}: <span className="text-emerald-300 font-bold">{state.intel}</span> (+{eco.intelIncome})
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded bg-[#182236] hover:bg-rose-600 text-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto egg-scroll p-4 bg-[#080c15] grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Col 1: 7 Emeralds + Spotted Rivals Quick Attack */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-widest text-emerald-300">
              {lang === 'ru' ? '7 ИЗУМРУДОВ ХАОСА' : '7 CHAOS EMERALDS'}
            </h3>
            <div className="space-y-1.5">
              {Object.values(state.emeralds).map((em) => {
                const owned = isEmeraldOwnedByEggman(em);
                let label = lang === 'ru' ? '??? — След не найден' : '??? — No trace yet';
                let fid: string | null = null;
                if (em.holder.type === 'deathegg') { label = 'Death Egg'; fid = 'death_egg'; }
                else if (em.holder.type === 'eggmobile') { label = lang === 'ru' ? 'В Эггмобиле' : 'In Eggmobile'; fid = state.units.find((u) => u.kind === 'eggman')?.locationId ?? null; }
                else if (em.holder.type === 'location') { label = loc(lang, LOC_MAP[em.holder.locationId].name); fid = em.holder.locationId; }
                else if (em.knownToEggman) {
                  if (em.holder.type === 'gun_vault') { label = `G.U.N. (${loc(lang, LOC_MAP[em.holder.locationId].name)})`; fid = em.holder.locationId; }
                  else if (em.holder.type === 'rival') { const r = state.rivals[em.holder.actorId]; label = loc(lang, r.name); fid = r.spotted ? r.locationId : em.suspectedLocationId; }
                  else { label = loc(lang, LOC_MAP[em.holder.locationId].name); fid = em.holder.locationId; }
                }
                return (
                  <div key={em.id} className={`p-2 rounded border flex items-center gap-2.5 ${owned ? 'bg-[#0a1f17] border-emerald-400' : em.knownToEggman ? 'egg-card border-amber-400' : 'bg-[#0a0d16] border-[#1d273b] opacity-75'}`}>
                    <ChaosEmeraldSvg color={em.color} size={24} empty={!em.knownToEggman && !owned} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-[11px] font-bold text-white uppercase truncate">{owned || em.knownToEggman ? loc(lang, em.name) : '???'}</div>
                      <div className="text-[10px] text-slate-300 truncate">{label}</div>
                    </div>
                    {fid && (
                      <button type="button" onClick={() => { onFocusLocation(fid!); onClose(); }} className="px-2 py-1 rounded bg-[#182236] hover:bg-amber-400 hover:text-slate-950 text-white font-display text-[9px] font-bold uppercase cursor-pointer">LOC</button>
                    )}
                  </div>
                );
              })}
            </div>

            <h3 className="font-display text-xs font-bold uppercase tracking-widest text-rose-300 pt-2">
              {lang === 'ru' ? 'АКТИВНЫЕ ГЕРОИ И КОРПУСА' : 'ACTIVE HEROES & CORPS'} ({activeRivals.length})
            </h3>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto egg-scroll pr-1">
              {activeRivals.map((r) => (
                <div key={r.id} className="p-2 rounded egg-card flex items-center gap-2">
                  <PortraitSvg id={RIVAL_PORTRAIT[r.id]} className="w-8 h-8 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-[10px] font-bold text-white flex items-center gap-1">
                      <span className="truncate">{loc(lang, r.name)}</span>
                      {r.carryingEmeraldId && <ChaosEmeraldSvg color={state.emeralds[r.carryingEmeraldId].color} size={13} />}
                      {r.carryingSolEmeraldId && state.discoveredSolEmeralds && <SolEmeraldSvg color={state.solEmeralds[r.carryingSolEmeraldId].color} size={11} />}
                    </div>
                    <div className="text-[9px] font-mono-num text-slate-300">
                      PWR {getRivalCombatPower(state, r)} • {r.cooldown > 0 ? `KO (${r.cooldown}T)` : r.spotted ? loc(lang, LOC_MAP[r.locationId].name) : '???'}
                    </div>
                  </div>
                  {r.spotted && r.cooldown === 0 && (
                    <button type="button" onClick={() => { onClose(); onAttackRival(r.id); }} className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-[9px] font-black uppercase flex items-center gap-1 cursor-pointer">
                      <Swords className="w-3 h-3" /> {loc(lang, UI.attackHero)}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Col 2: A-LIFE Projects & Diplomacy */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-widest text-sky-300">
              {lang === 'ru' ? 'СУПЕР-ПРОЕКТЫ И ДИПЛОМАТИЯ' : 'SUPER-PROJECTS & DIPLOMACY'}
            </h3>
            <div className="rounded p-3 egg-card border-sky-500/60 space-y-2">
              <div className="flex items-center gap-2.5">
                <PortraitSvg id="tower" className="w-11 h-11 shrink-0" />
                <div>
                  <div className="font-display text-xs font-bold text-sky-200 uppercase">G.U.N.</div>
                  <div className="font-mono-num text-[10px] text-slate-200">ALERT {rp.gunAlert}% • VENDETTA {rp.gunVendetta}%</div>
                </div>
              </div>
              {[{ l: 'DIABLON (+25% ATK)', v: rp.gunDiablon }, { l: 'AEGIS (+35% Capital DEF)', v: rp.gunAegis }, { l: 'Flying Fortress', v: rp.gunFortressShip }].map((p) => (
                <div key={p.l}>
                  <div className="flex justify-between text-[9px] font-mono-num text-slate-200"><span>{p.l}</span><span>{p.v}%</span></div>
                  <div className="h-1.5 rounded bg-[#05070c] overflow-hidden mt-0.5"><div className="h-full bg-sky-400" style={{ width: `${p.v}%` }} /></div>
                </div>
              ))}
            </div>

            <div className="rounded p-3 egg-card border-cyan-500/50 space-y-2">
              <div className="flex items-center gap-2.5">
                <PortraitSvg id="sonic" className="w-11 h-11 shrink-0" />
                <div>
                  <div className="font-display text-xs font-bold text-cyan-200 uppercase">{lang === 'ru' ? 'КОМАНДА СОНИКА' : 'TEAM SONIC'}</div>
                  <div className="font-mono-num text-[10px] text-slate-200">TORNADO-X: {rp.tornadoX}% • VENDETTA {rp.heroesVendetta}%</div>
                </div>
              </div>
              <div className="h-1.5 rounded bg-[#05070c] overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${rp.tornadoX}%` }} /></div>
              <div className="mt-2 p-2 rounded bg-rose-950/50 border border-rose-600/60">
                <div className="flex justify-between text-[10px] font-mono-num text-rose-100">
                  <span>{lang === 'ru' ? '⚠ УГРОЗА ШТУРМА ЯЙЦА СМЕРТИ' : '⚠ DEATH EGG SIEGE PRESSURE'}</span>
                  <strong>{rp.deathEggRaid}%</strong>
                </div>
                <div className="h-1.5 rounded bg-[#05070c] overflow-hidden mt-1">
                  <div className={`h-full ${rp.deathEggRaid > 62 ? 'bg-rose-500 animate-pulse' : 'bg-orange-400'}`} style={{ width: `${rp.deathEggRaid}%` }} />
                </div>
                <div className="text-[9px] text-slate-300 mt-1">
                  {lang === 'ru' ? 'Растёт, когда вы складываете Изумруды на орбите. При 100% — штурм цитадели!' : 'Builds when you hoard Emeralds in orbit. At 100% — the citadel gets stormed!'}
                </div>
              </div>
            </div>

            <div className="rounded p-3 egg-card-crimson space-y-2">
              <div className="flex items-center gap-2.5">
                <PortraitSvg id="shadow" className="w-11 h-11 shrink-0" />
                <div>
                  <div className="font-display text-xs font-bold text-rose-200 uppercase">{lang === 'ru' ? 'ШЕДОУ' : 'SHADOW'}</div>
                  <div className="font-mono-num text-[10px] text-slate-200">{lang === 'ru' ? 'Лояльность' : 'Placation'}: <strong className={rp.shadowPlacation < 42 ? 'text-rose-400' : 'text-emerald-300'}>{rp.shadowPlacation}%</strong></div>
                </div>
              </div>
              <button type="button" disabled={state.rings < 260 || state.intel < 20} onClick={onPlacateShadow} className="w-full py-1.5 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white font-display text-[10px] font-bold uppercase cursor-pointer">
                {lang === 'ru' ? 'УМИРОТВОРИТЬ (+24% | 260R/20I)' : 'PLACATE (+24% | 260R/20I)'}
              </button>
            </div>

            <div className="rounded p-3 egg-card border-fuchsia-500/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PortraitSvg id="rouge" className="w-10 h-10 shrink-0" />
                <div>
                  <div className="font-display text-xs font-bold text-fuchsia-200 uppercase">{lang === 'ru' ? 'РУЖ' : 'ROUGE'}</div>
                  <div className="text-[10px] text-slate-300">{lang === 'ru' ? 'Наводка на 1 Изумруд' : 'Buy 1 Emerald tip'}</div>
                </div>
              </div>
              <button type="button" disabled={state.rings < 380 || state.intel < 20} onClick={onBribeRouge} className="px-2.5 py-1.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-35 text-white font-display text-[9px] font-bold uppercase cursor-pointer">380R/20I</button>
            </div>

            <div className="rounded p-3 egg-card border-emerald-500/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PortraitSvg id="vector" className="w-10 h-10 shrink-0" />
                <div>
                  <div className="font-display text-xs font-bold text-emerald-200 uppercase">{lang === 'ru' ? 'ХАОТИКС' : 'TEAM CHAOTIX'}</div>
                  <div className="text-[10px] text-slate-300">{lang === 'ru' ? 'Оплатить им аренду (мир 5 х.)' : 'Pay their rent (truce 5T)'}</div>
                </div>
              </div>
              <button type="button" disabled={state.rings < 320} onClick={onBribeChaotix} className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-display text-[9px] font-bold uppercase cursor-pointer">320R</button>
            </div>
          </div>

          {/* Col 3: Objectives & Log */}
          <div className="space-y-3 flex flex-col">
            <div className="rounded p-3 egg-card border-amber-400/60 space-y-1.5">
              <div className="font-display text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> {lang === 'ru' ? 'ЦЕЛИ ПОБЕДЫ' : 'VICTORY OBJECTIVES'}
              </div>
              <div className="text-[11px] text-slate-100">
                1. <strong className="text-rose-300">{lang === 'ru' ? 'Власть Хаоса:' : 'Chaos Sovereignty:'}</strong>{' '}
                {lang === 'ru'
                  ? `Яйцо Смерти Фаза 5 (${state.deathEgg.phase}/5) + 5 Изумрудов (${eco.deathEggEmeralds}/5)${state.discoveredSolEmeralds ? ` или 5 Сол (${eco.solEmeraldOwnedCount}/5)` : ''}.`
                  : `Death Egg Ph.5 (${state.deathEgg.phase}/5) + 5 Emeralds (${eco.deathEggEmeralds}/5)${state.discoveredSolEmeralds ? ` or 5 Sol (${eco.solEmeraldOwnedCount}/5)` : ''}.`}
              </div>
              <div className="text-[11px] text-slate-100">
                2. <strong className="text-amber-300">{lang === 'ru' ? 'Железная Гегемония:' : 'Iron Hegemony:'}</strong>{' '}
                {lang === 'ru' ? `Контроль 60% (${Math.round((eco.ownedCount / eco.surfaceTotal) * 100)}%) + Централ-Сити.` : `Control 60% (${Math.round((eco.ownedCount / eco.surfaceTotal) * 100)}%) + Central City.`}
              </div>
            </div>
            <h3 className="font-display text-xs font-bold uppercase tracking-widest text-slate-300">{lang === 'ru' ? 'ЖУРНАЛ ОПЕРАЦИЙ' : 'OPERATIONS LOG'}</h3>
            <div className="flex-1 min-h-[240px] max-h-[420px] overflow-y-auto egg-scroll rounded egg-card p-2.5 space-y-1.5">
              {state.log.map((entry, idx) => (
                <div key={idx} className="text-[11px] leading-snug border-b border-[#1c263b] pb-1">
                  <span className="font-mono-num text-[9px] text-slate-400 mr-1.5">[{loc(lang, UI.turnsShort)}{entry.turn}]</span>
                  <span className={entry.tone === 'emerald' ? 'text-emerald-300' : entry.tone === 'combat' ? 'text-rose-300' : entry.tone === 'alife' ? 'text-sky-300' : entry.tone === 'story' ? 'text-amber-200' : 'text-slate-200'}>
                    {loc(lang, entry.text)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
