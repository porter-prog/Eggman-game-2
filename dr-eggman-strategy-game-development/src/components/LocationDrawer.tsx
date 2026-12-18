import React from 'react';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Cpu,
  EyeOff,
  Flame,
  Hammer,
  Navigation,
  Search,
  Shield,
  Sparkles,
  Swords,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { BUILDINGS, LOC_MAP, RIVAL_PORTRAIT, TERRAIN_LABELS } from '../game/data';
import {
  getDeathEggEmeralds,
  getEmeraldAtLocation,
  getOwnedEmeralds,
  getRivalCombatPower,
  getRosterPower,
  getTravelTurns,
  getUnitCombatPower,
} from '../game/engine';
import { loc, UI } from '../game/i18n';
import type { BuildingId, GameState, PortraitId, RivalActorId } from '../game/types';
import { ChaosEmeraldSvg, PortraitSvg, SolEmeraldSvg } from './Art';

interface LocationDrawerProps {
  state: GameState;
  locationId: string;
  onClose: () => void;
  onDispatchUnit: (unitId: string, destId: string) => void;
  onCancelMove: (unitId: string) => void;
  onStartDispatchMode: (unitId: string) => void;
  onToggleAutoAssault: (unitId: string) => void;
  onUnitAction: (
    unitId: string,
    action: 'explore' | 'investigate' | 'sabotage' | 'overclock' | 'repair' | 'command' | 'sage_hack',
  ) => void;
  onOpenBattle: (unitId: string, locationId: string) => void;
  onAttackRival: (rivalId: RivalActorId) => void;
  onConstruct: (locationId: string, buildingId: BuildingId) => void;
  onReinforceGarrison: (locationId: string) => void;
  onOrbitalStrike: (locationId: string) => void;
  onPlantDecoy: (locationId: string) => void;
  onDeployCloak: (locationId: string) => void;
  onFireEmp: (locationId: string) => void;
  onOpenDeathEggTab: () => void;
  onTransferEmeraldToLoc: (locationId: string) => void;
}

export const LocationDrawer: React.FC<LocationDrawerProps> = ({
  state,
  locationId,
  onClose,
  onDispatchUnit,
  onCancelMove,
  onStartDispatchMode,
  onToggleAutoAssault,
  onUnitAction,
  onOpenBattle,
  onAttackRival,
  onConstruct,
  onReinforceGarrison,
  onOrbitalStrike,
  onPlantDecoy,
  onDeployCloak,
  onFireEmp,
  onOpenDeathEggTab,
  onTransferEmeraldToLoc,
}) => {
  const def = LOC_MAP[locationId];
  const ls = state.locations[locationId];
  if (!def || !ls) return null;
  const { lang } = state;

  const isEggman = ls.faction === 'eggman';
  const isGun = ls.faction === 'gun';
  const isDeathEgg = def.id === 'death_egg';
  const mysteriesHere = state.mysteries.filter((m) => !m.resolved && m.locationId === locationId);
  const unitsHere = state.units.filter((u) => !u.targetLocationId && u.locationId === locationId && u.disabledTurns === 0);
  const rivalsHere = Object.values(state.rivals).filter(
    (r) => r.active && r.spotted && r.cooldown === 0 && !r.targetLocationId && r.locationId === locationId,
  );
  const remoteUnits = state.units
    .filter((u) => u.disabledTurns === 0 && (u.locationId !== locationId || !!u.targetLocationId))
    .sort((a, b) => getTravelTurns(state, a, locationId) - getTravelTurns(state, b, locationId));

  const emeraldHere = getEmeraldAtLocation(state, locationId);
  const deEmeralds = isDeathEgg ? getDeathEggEmeralds(state) : [];
  const hasMystery = mysteriesHere.length > 0;
  const hasRepair = ls.damaged || (isDeathEgg && state.deathEgg.faultActive);
  const canOrbitalStrike = !isEggman && state.deathEgg.phase >= 3 && state.deathEgg.orbitalStrikeCooldown === 0 && !state.blackout.active;
  const cloakTurns = state.cloakedLocations[locationId] ?? 0;
  const empTurns = state.empLocations[locationId] ?? 0;
  const hasDecoy = state.decoyLocations.includes(locationId);

  const closestCombatArmy = remoteUnits.find((u) => !u.targetLocationId && (u.kind === 'army' || u.kind === 'egg_carrier' || u.kind === 'metal_sonic'));
  const accentBar = isEggman ? 'bg-rose-500' : isGun ? 'bg-sky-400' : 'bg-emerald-400';

  return (
    <aside className="animate-slide-left fixed right-3 top-[66px] bottom-[66px] w-[360px] max-w-[92vw] z-30 egg-panel hud-scan egg-cut-bl flex flex-col overflow-hidden">
      <div className={`h-1.5 w-full ${accentBar}`} />

      {/* Header */}
      <div className="px-4 pt-3 pb-2.5 border-b border-[#253149] flex items-start justify-between gap-2 bg-[#0c111d]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-display font-bold tracking-widest uppercase px-1.5 py-0.5 rounded ${
                isEggman
                  ? 'bg-rose-900 text-rose-100 border border-rose-500'
                  : isGun
                  ? 'bg-sky-900 text-sky-100 border border-sky-500'
                  : 'bg-emerald-900 text-emerald-100 border border-emerald-500'
              }`}
            >
              {isEggman ? loc(lang, UI.facEggman) : isGun ? loc(lang, UI.facGun) : loc(lang, UI.facNeutral)}
            </span>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">{loc(lang, TERRAIN_LABELS[def.terrain])}</span>
          </div>
          <h2 className="font-display text-lg font-extrabold tracking-wide text-white uppercase mt-1 truncate">
            {loc(lang, def.name)}
          </h2>
          <div className="text-[11px] text-slate-400">{loc(lang, def.region)}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded bg-[#1a2235] hover:bg-rose-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto egg-scroll px-4 py-3 space-y-3.5 text-xs bg-[#090d16]">
        <p className="text-[11px] text-slate-300 leading-relaxed">{loc(lang, def.lore)}</p>

        {/* Yields & Defense */}
        <div className="grid grid-cols-4 gap-1.5 egg-card rounded p-2 text-center font-mono-num">
          <div>
            <div className="text-[9px] text-slate-400 uppercase">{loc(lang, UI.rings)}</div>
            <div className="text-amber-300 font-bold">+{def.baseRings}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">{loc(lang, UI.scrap)}</div>
            <div className="text-slate-100 font-bold">+{def.baseScrap}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">{loc(lang, UI.science)}</div>
            <div className="text-cyan-300 font-bold">+{def.baseScience}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">DEF</div>
            <div className={`font-bold ${ls.sabotagedTurns > 0 || empTurns > 0 ? 'text-amber-400' : 'text-rose-300'}`}>
              {ls.garrison}
            </div>
          </div>
        </div>

        {/* Status tags */}
        {(ls.overclockTurns > 0 || ls.sabotagedTurns > 0 || ls.damaged || cloakTurns > 0 || empTurns > 0 || hasDecoy) && (
          <div className="flex flex-wrap gap-1.5">
            {ls.overclockTurns > 0 && <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200 text-[10px] font-mono-num">+80% ({ls.overclockTurns}{loc(lang, UI.turnsShort)})</span>}
            {cloakTurns > 0 && <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-400 text-cyan-200 text-[10px] font-mono-num">CLOAKED ({cloakTurns}{loc(lang, UI.turnsShort)})</span>}
            {empTurns > 0 && <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-400 text-purple-200 text-[10px] font-mono-num">EMP -40% DEF ({empTurns}{loc(lang, UI.turnsShort)})</span>}
            {hasDecoy && <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-mono-num font-bold">FAKE EMERALD TRAP</span>}
            {ls.sabotagedTurns > 0 && <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-400 text-purple-200 text-[10px] font-mono-num">SABOTAGED ({ls.sabotagedTurns}{loc(lang, UI.turnsShort)})</span>}
            {ls.damaged && <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200 text-[10px] font-mono-num">{lang === 'ru' ? 'ПОВРЕЖДЕНО (-35%)' : 'DAMAGED (-35%)'}</span>}
          </div>
        )}

        {/* Death Egg shortcut */}
        {isDeathEgg && (
          <div className="egg-card-crimson rounded p-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] text-rose-200 font-display uppercase tracking-wider font-bold">
                {lang === 'ru' ? `Яйцо Смерти • Фаза ${state.deathEgg.phase}/5` : `Death Egg • Phase ${state.deathEgg.phase}/5`}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {deEmeralds.map((e) => <ChaosEmeraldSvg key={e.id} color={e.color} size={18} />)}
                {deEmeralds.length === 0 && <span className="text-[10px] text-slate-400">{lang === 'ru' ? 'Пусто' : 'Empty'}</span>}
              </div>
            </div>
            <button type="button" onClick={onOpenDeathEggTab} className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-[10px] font-bold uppercase cursor-pointer">
              {lang === 'ru' ? 'ОТКРЫТЬ' : 'MANAGE'}
            </button>
          </div>
        )}

        {/* Quick slot Emerald into owned Generator */}
        {isEggman && !emeraldHere && ls.buildings.includes('generator') &&
          getOwnedEmeralds(state).some((e) => e.holder.type === 'eggmobile' || e.holder.type === 'deathegg') && (
            <button
              type="button"
              onClick={() => onTransferEmeraldToLoc(locationId)}
              className="w-full py-2 px-3 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-400 text-emerald-100 font-display text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              {lang === 'ru' ? 'Вставить Изумруд в Генератор (+20⚡, +45%)' : 'Slot Emerald in Generator (+20⚡, +45%)'}
            </button>
          )}

        {/* Socketed / Vaulted Emerald (only if known or owned!) */}
        {emeraldHere && (emeraldHere.knownToEggman || isEggman) && (
          <div className="rounded p-2.5 bg-emerald-950 border border-emerald-400 flex items-center gap-2.5">
            <ChaosEmeraldSvg color={emeraldHere.color} size={32} className="animate-emerald-float shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-[11px] font-bold text-white uppercase">{loc(lang, emeraldHere.name)}</div>
              <div className="text-[10px] text-emerald-200">
                {emeraldHere.holder.type === 'gun_vault'
                  ? lang === 'ru' ? 'В хранилище G.U.N. — захватите сектор!' : 'Inside G.U.N. Vault — capture to seize!'
                  : lang === 'ru' ? 'В генераторе (+20⚡, +45% дохода)' : 'In Generator (+20⚡, +45% yield)'}
              </div>
            </div>
          </div>
        )}

        {/* Active Cryptic Mysteries Here */}
        {mysteriesHere.map((m) => (
          <div key={m.id} className={`rounded p-2.5 border ${m.kind === 'pillar' ? 'bg-slate-800 border-white' : 'bg-[#1a1308] border-amber-400'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-display text-[11px] font-bold uppercase text-amber-200">
                {m.kind === 'pillar' ? <Sparkles className="w-3.5 h-3.5 text-white" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                <span>{loc(lang, m.title)}</span>
              </div>
              {m.turnsLeft !== null && (
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-black text-amber-300 font-bold">
                  {m.turnsLeft}{loc(lang, UI.turnsShort)}
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-200 mt-1 leading-snug">{loc(lang, m.clue)}</div>
            <div className="mt-1.5">
              <span className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded font-bold ${m.publicVisible ? 'bg-rose-900 text-rose-100' : 'bg-cyan-950 text-cyan-200'}`}>
                {m.publicVisible ? (lang === 'ru' ? 'ВИДЯТ ВСЕ ФРАКЦИИ!' : 'PUBLIC — ALL FACTIONS!') : lang === 'ru' ? 'ВАША ЗАЦЕПКА' : 'YOUR LEAD'}
              </span>
            </div>
          </div>
        ))}

        {/* Spotted Rivals Here — DIRECT ATTACK / INTERCEPT EVEN ON OWNED TURF! */}
        {rivalsHere.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-display uppercase tracking-widest text-rose-300 font-bold">
              {lang === 'ru' ? 'Обнаруженные цели' : 'Detected Targets'}
            </div>
            {rivalsHere.map((r) => (
              <div key={r.id} className="p-2.5 rounded egg-card-crimson space-y-2">
                <div className="flex items-center gap-2.5">
                  <PortraitSvg id={RIVAL_PORTRAIT[r.id]} className="w-11 h-11 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-xs font-bold text-white flex items-center gap-1.5">
                      <span className="truncate">{loc(lang, r.name)}</span>
                      {r.carryingEmeraldId && <ChaosEmeraldSvg color={state.emeralds[r.carryingEmeraldId].color} size={16} />}
                      {r.carryingSolEmeraldId && state.discoveredSolEmeralds && <SolEmeraldSvg color={state.solEmeralds[r.carryingSolEmeraldId].color} size={13} />}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{loc(lang, r.role)}</div>
                  </div>
                  <div className="font-mono-num text-xs font-bold text-sky-300">PWR {getRivalCombatPower(state, r)}</div>
                </div>
                {r.carryingEmeraldId && (
                  <div className="text-[10px] font-mono-num text-emerald-300 font-bold">
                    ◆ {lang === 'ru' ? 'НЕСЁТ ИЗУМРУД ХАОСА — ВЫБЕЙТЕ В БОЮ!' : 'CARRYING A CHAOS EMERALD — SEIZE IT!'}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onAttackRival(r.id)}
                  className="w-full py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  {loc(lang, UI.attackHero)} {loc(lang, r.name)}!
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Quick 1-click "Send Closest Army to Attack!" */}
        {!isEggman && unitsHere.length === 0 && closestCombatArmy && (
          <button
            type="button"
            onClick={() => onDispatchUnit(closestCombatArmy.id, locationId)}
            className="w-full py-2 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            {lang === 'ru'
              ? `ПОСЛАТЬ ${closestCombatArmy.name.ru} (${getTravelTurns(state, closestCombatArmy, locationId)}х)`
              : `SEND ${closestCombatArmy.name.en} (${getTravelTurns(state, closestCombatArmy, locationId)}T)`}
          </button>
        )}

        {/* Friendly Units Stationed Here */}
        {unitsHere.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-display uppercase tracking-widest text-amber-300 font-bold">
              {lang === 'ru' ? 'Ваши силы в секторе' : 'Your Units Here'}
            </div>
            {unitsHere.map((u) => {
              const pow = getUnitCombatPower(state, u, def.terrain, rivalsHere.length > 0);
              const cnt = getRosterPower(state, u.roster).count;
              const portrait: PortraitId | null =
                u.kind === 'eggman' ? 'eggman' : u.kind === 'metal_sonic' ? 'metal_sonic' : u.kind === 'sage' ? 'sage' : null;
              return (
                <div key={u.id} className="rounded egg-card-crimson p-2.5 space-y-2">
                  <div className="flex items-center gap-2">
                    {portrait && <PortraitSvg id={portrait} className="w-10 h-10 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xs font-bold text-white truncate">{loc(lang, u.name)}</div>
                      <div className="flex items-center gap-2 text-[10px] font-mono-num text-slate-200">
                        <span className="text-rose-300 font-bold">ATK {pow}</span>
                        <span>HP {u.hp}%</span>
                        {cnt > 0 && <span className="text-amber-300">{cnt} bot</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleAutoAssault(u.id)}
                      className={`px-1.5 py-1 rounded font-mono-num text-[8px] font-bold uppercase border cursor-pointer ${u.autoAssault ? 'bg-rose-900 border-rose-400 text-rose-100' : 'bg-[#141c2e] border-[#334155] text-slate-300'}`}
                      title={lang === 'ru' ? 'Авто-атака при прибытии' : 'Auto-attack on arrival'}
                    >
                      {u.autoAssault ? '⚔ AUTO' : 'HOLD'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDispatchMode(u.id)}
                      className="px-2 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[9px] font-black uppercase flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      {loc(lang, UI.dispatch)}
                    </button>
                  </div>

                  {u.actedThisTurn ? (
                    <div className="text-[10px] font-mono-num text-slate-400 text-center py-1 bg-[#070a12] rounded uppercase">
                      {loc(lang, UI.acted)}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {hasMystery && (
                        <button
                          type="button"
                          onClick={() => onUnitAction(u.id, 'investigate')}
                          className="col-span-2 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5" />
                          {loc(lang, UI.investigate)}
                        </button>
                      )}
                      {!isEggman && (
                        <button
                          type="button"
                          onClick={() => onOpenBattle(u.id, locationId)}
                          className="col-span-2 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-display text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          {loc(lang, UI.assault)}
                        </button>
                      )}
                      {u.kind === 'sage' && !isEggman && (
                        <button
                          type="button"
                          onClick={() => onUnitAction(u.id, 'sage_hack')}
                          className="col-span-2 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-display text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Cpu className="w-3.5 h-3.5" />
                          {lang === 'ru' ? 'СЭЙДЖ: КИБЕР-ВЗЛОМ (-40% DEF)' : 'SAGE: CYBER-BREACH (-40% DEF)'}
                        </button>
                      )}
                      {hasRepair && (
                        <button type="button" onClick={() => onUnitAction(u.id, 'repair')} className="py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <Wrench className="w-3 h-3" /> {loc(lang, UI.repair)}
                        </button>
                      )}
                      {!ls.explored && !isEggman && (
                        <button type="button" onClick={() => onUnitAction(u.id, 'explore')} className="py-1.5 rounded bg-[#182236] hover:bg-[#22304c] text-white border border-[#334155] font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <Compass className="w-3 h-3 text-cyan-300" /> {loc(lang, UI.explore)}
                        </button>
                      )}
                      {!isEggman && (
                        <button type="button" onClick={() => onUnitAction(u.id, 'sabotage')} className="py-1.5 rounded bg-[#182236] hover:bg-[#22304c] text-white border border-[#334155] font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <Flame className="w-3 h-3 text-orange-400" /> {loc(lang, UI.sabotage)}
                        </button>
                      )}
                      {isEggman && !isDeathEgg && (
                        <button type="button" onClick={() => onUnitAction(u.id, 'overclock')} className="py-1.5 rounded bg-amber-950 hover:bg-amber-900 text-amber-200 border border-amber-400 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <Zap className="w-3 h-3" /> {loc(lang, UI.overclock)}
                        </button>
                      )}
                      {u.kind === 'eggman' && unitsHere.length > 1 && (
                        <button type="button" onClick={() => onUnitAction(u.id, 'command')} className="py-1.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-400 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <Shield className="w-3 h-3" /> {loc(lang, UI.command)}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Active Gameplay Gadgets */}
        {(state.fakeEmeraldsStock > 0 || state.researchedTechs.includes('cloaking_field') || state.researchedTechs.includes('cyber_emp') || canOrbitalStrike) && (
          <div className="space-y-1.5 pt-1 border-t border-[#253149]">
            <div className="text-[10px] font-display uppercase tracking-widest text-cyan-300 font-bold">
              {lang === 'ru' ? 'Спец-гаджеты' : 'Active Gadgets'}
            </div>
            {state.fakeEmeraldsStock > 0 && !hasDecoy && !isDeathEgg && (
              <button type="button" onClick={() => onPlantDecoy(locationId)} className="w-full py-1.5 rounded bg-amber-950 hover:bg-amber-900 border border-amber-400 text-amber-200 font-display text-[10px] font-bold uppercase cursor-pointer">
                ◆ {lang === 'ru' ? `Заложить Фальшивый Изумруд (${state.fakeEmeraldsStock})` : `Plant Fake Emerald (${state.fakeEmeraldsStock})`}
              </button>
            )}
            {isEggman && !isDeathEgg && state.researchedTechs.includes('cloaking_field') && cloakTurns === 0 && (
              <button type="button" disabled={state.rings < 260 || state.intel < 15} onClick={() => onDeployCloak(locationId)} className="w-full py-1.5 rounded bg-cyan-950 hover:bg-cyan-900 disabled:opacity-40 border border-cyan-400 text-cyan-200 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                <EyeOff className="w-3 h-3" /> {lang === 'ru' ? 'Купол маскировки (260R/15I)' : 'Deploy Cloak (260R/15I)'}
              </button>
            )}
            {!isEggman && state.researchedTechs.includes('cyber_emp') && empTurns === 0 && (
              <button type="button" disabled={state.rings < 300 || state.intel < 20} onClick={() => onFireEmp(locationId)} className="w-full py-1.5 rounded bg-purple-950 hover:bg-purple-900 disabled:opacity-40 border border-purple-400 text-purple-200 font-display text-[10px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                <Cpu className="w-3 h-3" /> {lang === 'ru' ? 'Кибер-ЭМИ (-40% DEF | 300R/20I)' : 'Fire Cyber-EMP (-40% DEF | 300R/20I)'}
              </button>
            )}
            {canOrbitalStrike && (
              <button type="button" onClick={() => onOrbitalStrike(locationId)} className="w-full py-2 rounded bg-orange-600 hover:bg-orange-500 text-white font-display text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer">
                <Crosshair className="w-3.5 h-3.5" /> {loc(lang, UI.orbitalStrike)} ({state.researchedTechs.includes('eclipse_amplifier') ? '-75%' : '-58%'} DEF)
              </button>
            )}
          </div>
        )}

        {/* Send Remote Units Here */}
        {remoteUnits.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-display uppercase tracking-widest text-slate-400 font-bold">
              {lang === 'ru' ? 'Направить сюда' : 'Send Unit Here'}
            </div>
            {remoteUnits.map((u) => {
              const eta = getTravelTurns(state, u, locationId);
              const isComing = u.targetLocationId === locationId;
              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={isComing}
                  onClick={() => onDispatchUnit(u.id, locationId)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded egg-card hover:border-amber-400 text-left disabled:opacity-55 cursor-pointer"
                >
                  <span className="font-display text-[11px] font-semibold text-white truncate">
                    {loc(lang, u.name)} {u.autoAssault && !isEggman ? <span className="text-rose-400">⚔</span> : ''}
                  </span>
                  <span className="font-mono-num text-[10px] text-amber-300 shrink-0 ml-2 flex items-center gap-1">
                    {isComing ? (
                      <>
                        {`${loc(lang, UI.inTransit)} (${u.eta}${loc(lang, UI.turnsShort)})`}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); onCancelMove(u.id); }}
                          className="px-1.5 py-0.5 rounded bg-rose-900 hover:bg-rose-600 border border-rose-400 text-white font-display text-[9px] font-black cursor-pointer"
                        >
                          ✕ {lang === 'ru' ? 'ОТМЕНИТЬ' : 'CANCEL'}
                        </span>
                      </>
                    ) : (
                      `${eta}${loc(lang, UI.turnsShort)} →`
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Owned Sector Infrastructure */}
        {isEggman && def.maxBuildings > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#253149]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display uppercase tracking-widest text-slate-200 font-bold flex items-center gap-1.5">
                <Hammer className="w-3 h-3 text-amber-300" />
                {lang === 'ru' ? 'Постройки' : 'Buildings'} ({ls.buildings.length}/{def.maxBuildings})
              </span>
              <button
                type="button"
                disabled={state.rings < 200 || state.scrap < 180}
                onClick={() => onReinforceGarrison(locationId)}
                className="text-[9px] font-mono-num px-2 py-0.5 rounded bg-[#182236] hover:bg-rose-600 disabled:opacity-40 text-white border border-[#334155] cursor-pointer"
              >
                +170 DEF (200/180)
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ls.buildings.map((bid, i) => (
                <span key={`${bid}-${i}`} className="px-2 py-1 rounded bg-rose-950 border border-rose-500 text-[10px] font-display text-rose-100">
                  {loc(lang, BUILDINGS[bid].short)}
                </span>
              ))}
              {Array.from({ length: def.maxBuildings - ls.buildings.length }).map((_, i) => (
                <span key={`empty-${i}`} className="px-2 py-1 rounded border border-dashed border-[#334155] text-[10px] text-slate-500">
                  {lang === 'ru' ? 'Пустой слот' : 'Empty'}
                </span>
              ))}
            </div>
            {ls.buildings.length < def.maxBuildings && (
              <div className="space-y-1.5">
                {Object.values(BUILDINGS).map((b) => {
                  if (ls.buildings.filter((x) => x === b.id).length >= b.maxPerLoc) return null;
                  const ok = state.rings >= b.rings && state.scrap >= b.scrap;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!ok}
                      onClick={() => onConstruct(locationId, b.id)}
                      className="w-full p-2 rounded egg-card hover:border-amber-400 disabled:opacity-40 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-[11px] font-bold text-white">{loc(lang, b.name)}</span>
                        <span className="font-mono-num text-[10px] text-amber-300 shrink-0">
                          {b.rings}R/{b.scrap}S{' '}
                          <span className={b.powerDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            {b.powerDelta >= 0 ? `+${b.powerDelta}⚡` : `${b.powerDelta}⚡`}
                          </span>
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{loc(lang, b.desc)}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
