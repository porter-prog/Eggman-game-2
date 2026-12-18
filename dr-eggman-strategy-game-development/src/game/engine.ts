import { sfx } from './audio';
import {
  BADNIKS,
  BUILDINGS,
  DEATH_EGG_PHASES,
  EGG_CARRIER_COST,
  EMERALD_DEFS,
  FAKE_EMERALD_COST,
  LOCATIONS,
  LOC_MAP,
  SOL_EMERALD_DEFS,
  TECHS,
} from './data';
import {
  applyEventChoice,
  buildMysteryResolution,
  getDuelBanter,
  grantMasterEmerald,
  grantSolEmerald,
  makeCoreEvent,
  pickAvailableSolEmerald,
  pickHiddenEmerald,
  pickNextWorldEvent,
} from './events';
import type {
  ActiveNarrativeEvent,
  BadnikId,
  BadnikRoster,
  BattlePreview,
  BattleReport,
  BattleStance,
  BiText,
  BuildingId,
  Difficulty,
  EconomySummary,
  EmeraldId,
  EmeraldState,
  GameState,
  Lang,
  LocationState,
  PillarFx,
  PlayerUnit,
  RivalActor,
  RivalActorId,
  SolEmeraldId,
  SolEmeraldState,
  TechId,
  ToastItem,
} from './types';

let uidSeq = 1;
const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${uidSeq++}`;

function clone(s: GameState): GameState {
  return structuredClone(s);
}

export function sphereDistance(u1: number, v1: number, u2: number, v2: number): number {
  const lat1 = (0.5 - v1) * Math.PI;
  const lat2 = (0.5 - v2) * Math.PI;
  const dLon = (u2 - u1) * Math.PI * 2;
  const sinDLat = Math.sin((lat2 - lat1) / 2);
  const sinDLon = Math.sin(dLon / 2);
  const a = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function locDistance(aId: string, bId: string): number {
  const a = LOC_MAP[aId];
  const b = LOC_MAP[bId];
  if (!a || !b) return 1.5;
  return sphereDistance(a.u, a.v, b.u, b.v) + Math.abs(a.altitude - b.altitude) * 0.85;
}

export function isEmeraldOwnedByEggman(e: EmeraldState): boolean {
  return e.holder.type === 'deathegg' || e.holder.type === 'location' || e.holder.type === 'eggmobile';
}

export function getOwnedEmeralds(state: GameState): EmeraldState[] {
  return Object.values(state.emeralds).filter(isEmeraldOwnedByEggman);
}

export function getOwnedSolEmeralds(state: GameState): SolEmeraldState[] {
  return Object.values(state.solEmeralds ?? {}).filter((e) => e.holder.type === 'deathegg');
}

export function getDeathEggEmeralds(state: GameState): EmeraldState[] {
  return Object.values(state.emeralds).filter((e) => e.holder.type === 'deathegg');
}

export function getEggmobileEmeralds(state: GameState): EmeraldState[] {
  return Object.values(state.emeralds).filter((e) => e.holder.type === 'eggmobile');
}

export function getEmeraldAtLocation(state: GameState, locationId: string): EmeraldState | null {
  for (const e of Object.values(state.emeralds)) {
    if ((e.holder.type === 'location' || e.holder.type === 'gun_vault') && e.holder.locationId === locationId) {
      return e;
    }
  }
  return null;
}

export function getUnitSpeedFactor(state: GameState, unit: PlayerUnit): number {
  const solBoost = state.solEmeralds?.sol_cyan?.holder.type === 'deathegg' ? 1.15 : 1.0;
  if (unit.kind === 'metal_sonic') return 2.3 * solBoost;
  if (unit.kind === 'sage') return 2.9;
  if (unit.kind === 'eggman') {
    let spd = 1.65;
    if (state.researchedTechs.includes('eggmobile_pod')) spd += 0.3;
    if (state.emeralds.cyan.holder.type === 'eggmobile') spd += 0.4;
    if (getEggmobileEmeralds(state).length > 0) spd += 0.15;
    return spd;
  }
  if (unit.kind === 'egg_carrier') return 1.25;
  const entries = Object.entries(unit.roster) as [BadnikId, number][];
  let total = 0;
  let sum = 0;
  for (const [bid, cnt] of entries) {
    if (!cnt) continue;
    total += cnt;
    sum += cnt * BADNIKS[bid].speed;
  }
  if (total === 0) return 1.1;
  return 0.72 + (sum / total) * 0.22;
}

export function getTravelTurns(state: GameState, unit: PlayerUnit, destId: string): number {
  if (unit.locationId === destId) return 0;
  // Orbital Drop Pods: launch from Death Egg to anywhere in 1 turn!
  if (unit.locationId === 'death_egg' && state.researchedTechs.includes('badnik_drop_pods')) return 1;
  const dist = locDistance(unit.locationId, destId);
  const spd = getUnitSpeedFactor(state, unit) * (state.solEmeralds?.sol_cyan?.holder.type === 'deathegg' && unit.kind !== 'metal_sonic' ? 1.15 : 1.0);
  return Math.max(1, Math.min(4, Math.ceil((dist * 1.15) / spd)));
}

export function getRosterPower(
  state: GameState,
  roster: BadnikRoster,
  terrain?: string,
  hasRivalHero?: boolean,
): { atk: number; def: number; count: number; terrainBonusPct: number } {
  let atk = 0;
  let def = 0;
  let count = 0;
  let favoredCount = 0;
  const hasArmor = state.researchedTechs.includes('armored_chassis');
  const hasSingularity = state.researchedTechs.includes('ancient_singularity');
  const hasBlackArms = state.artifacts.includes('black_arms_core');
  const hasRedEmerald = isEmeraldOwnedByEggman(state.emeralds.red);
  const hasCoffee = state.coffeeOverclockTurns > 0;
  const isHeroicHero = hasRivalHero;

  for (const [bid, cnt] of Object.entries(roster) as [BadnikId, number][]) {
    if (!cnt || cnt <= 0) continue;
    const b = BADNIKS[bid];
    count += cnt;
    let uAtk = b.attack;
    let uDef = b.defense;
    // Badniks are mass-produced and genuinely brittle against actual heroes & G.U.N. mechs now!
    if (isHeroicHero) {
      uDef *= 0.72;
      uAtk *= 0.9;
      uAtk += b.antiHero * 1.4;
    }
    if (terrain && b.favoredTerrain?.includes(terrain as never)) {
      uAtk *= 1.25;
      uDef *= 1.15;
      favoredCount += cnt;
    }
      if (hasArmor) uDef *= 1.15;
    if (hasBlackArms && b.category === 'elite') uAtk *= 1.15;
    atk += uAtk * cnt;
    def += uDef * cnt;
  }
  // Rebalanced: Hegemony costs more than one unupgraded army!
  atk *= 0.78;
  def *= 0.85;
  if (hasRedEmerald) { atk *= 1.1; def *= 1.06; }
  if (state.solEmeralds?.sol_red?.holder.type === 'deathegg') atk *= 1.08;
  if (state.masterEmerald?.holder.type === 'deathegg') atk *= 1.14;
  if (state.deathEgg.phase >= 4) atk *= 1.14;
  if (hasCoffee) atk *= 1.12;
  if (hasSingularity) atk *= 1.3;
  const terrainBonusPct = count > 0 ? Math.round((favoredCount / count) * 25) : 0;
  return { atk: Math.round(atk), def: Math.round(def), count, terrainBonusPct };
}

export function getUnitCombatPower(state: GameState, unit: PlayerUnit, terrain?: string, hasRivalHero?: boolean): number {
  const { atk } = getRosterPower(state, unit.roster, terrain, hasRivalHero);
  let base = 0;
  if (unit.kind === 'eggman') {
    base = 128 + unit.xp * 8;
    if (state.researchedTechs.includes('egg_dragoon')) base += 220;
    if (state.researchedTechs.includes('eggmobile_pod')) base *= 1.2;
    if (state.artifacts.includes('black_arms_core')) base *= 1.12;
    if (getEggmobileEmeralds(state).length > 0) base *= 1.2;
    if (isEmeraldOwnedByEggman(state.emeralds.green)) base *= 1.1;
  } else if (unit.kind === 'metal_sonic') {
    base = 260 + unit.xp * 12 + (unit.neoOverclock ? 200 : 0);
    if (hasRivalHero) base *= 1.25;
  } else if (unit.kind === 'egg_carrier') {
    base = state.researchedTechs.includes('egg_fleet_dock') ? 448 : 380;
  } else if (unit.kind === 'sage') {
    base = 140;
  }
  const hpFactor = Math.max(0.35, unit.hp / 100);
  return Math.round((base + atk) * hpFactor);
}

export function getRivalCombatPower(state: GameState, r: RivalActor): number {
  let p = r.power;
  if (r.carryingEmeraldId) p *= 1.3;
  if (r.carryingSolEmeraldId) p *= 1.28;
  if (r.faction === 'heroes' && state.rivalProgress.tornadoX >= 100) p *= 1.25;
  if (r.faction === 'gun' && (state.rivalProgress.gunDiablon >= 100 || state.rivalProgress.gunAegis >= 100)) p *= 1.3;
  if (r.id === 'knuckles' && state.rivalProgress.knucklesVendetta > 40) p *= 1.35;
  if (r.id === 'shadow' && state.rivalProgress.shadowPlacation < 35) p *= 1.3;
  const actScale = state.act === 3 ? 1.4 : state.act === 2 ? 1.18 : 1.0;
  return Math.round(p * actScale);
}

/** Every rival standing in one sector fights as ONE squad — never dribbled in one by one! */
export function getRivalSquadPower(state: GameState, locationId: string, includeRival?: RivalActorId): number {
  const squad = Object.values(state.rivals).filter(
    (r) => r.active && r.cooldown === 0 && r.locationId === locationId && !r.targetLocationId && isRivalHostile(state, r) && r.id !== includeRival,
  );
  if (squad.length === 0) return 0;
  const sum = squad.reduce((acc, r) => acc + getRivalCombatPower(state, r), 0);
  return Math.round(sum * (1 + (squad.length - 1) * 0.5)); // Team-up bonus; two heroes are far deadlier than one
}

export function computeEconomy(state: GameState): EconomySummary {
  const diffMult = state.difficulty === 'genius' ? 1.05 : state.difficulty === 'madman' ? 0.62 : 0.82;
  let rings = 0;
  let scrap = 0;
  let science = 0;
  let intel = 8;
  let powerProduced = state.blackout.active ? 0 : DEATH_EGG_PHASES[state.deathEgg.phase - 1].powerOutput;
  let powerConsumed = 0;
  let assemblyMax = 52;
  let ownedCount = 0;
  let surfaceTotal = 0;

  if (state.blackout.active) intel = 0;

  for (const def of LOCATIONS) {
    const ls = state.locations[def.id];
    if (def.kind !== 'orbit') surfaceTotal++;
    if (ls.faction !== 'eggman') continue;
    if (def.kind !== 'orbit') ownedCount++;

    let mult = diffMult;
    if (ls.overclockTurns > 0) mult *= 1.8;
    if (ls.sabotagedTurns > 0) mult *= 0.6;
    if (ls.damaged) mult *= 0.65;

    const socketedEmerald = Object.values(state.emeralds).find(
      (e) => e.holder.type === 'location' && e.holder.locationId === def.id,
    );
    if (socketedEmerald) {
      mult *= 1.45;
      powerProduced += socketedEmerald.id === 'white' ? 25 : 20;
    }

    let lr = def.baseRings;
    let lsc = def.baseScrap;
    let lsci = def.baseScience;

    for (const bid of ls.buildings) {
      const b = BUILDINGS[bid];
      if (b.powerDelta > 0) powerProduced += b.powerDelta;
      else powerConsumed += Math.abs(b.powerDelta);
      if (b.assemblyBonus) assemblyMax += b.assemblyBonus;
      if (b.scrapBonus) lsc += b.scrapBonus;
      if (b.ringsBonus) lr += b.ringsBonus;
      if (b.scienceBonus) lsci += b.scienceBonus;
      if (b.intelBonus) intel += b.intelBonus;
    }

    rings += lr * mult;
    scrap += lsc * mult;
    science += lsci * mult;
  }

  const deEmeralds = getDeathEggEmeralds(state);
  const ownedSol = getOwnedSolEmeralds(state);
  if (!state.blackout.active) {
    for (const e of deEmeralds) powerProduced += e.id === 'white' ? 25 : 20;
    for (const se of ownedSol) powerProduced += se.id === 'sol_white' ? 20 : 15;
    if (state.masterEmerald?.holder.type === 'deathegg') powerProduced += 60;
    if (state.deathEgg.phase >= 2) assemblyMax += 25;
    if (state.researchedTechs.includes('tractor_beam')) {
      rings += 70;
      scrap += 90;
    }
    if (state.researchedTechs.includes('egg_fleet_dock')) assemblyMax += 45;
  }

  let totalBadnikPower = 0;
  let totalBadnikCount = 0;
  const addRoster = (r: BadnikRoster) => {
    for (const [bid, cnt] of Object.entries(r) as [BadnikId, number][]) {
      if (!cnt) continue;
      totalBadnikCount += cnt;
      totalBadnikPower += BADNIKS[bid].power * cnt * 0.1;
    }
  };
  addRoster(state.reserve);
  for (const u of state.units) {
    addRoster(u.roster);
    if (u.kind === 'egg_carrier') totalBadnikPower += 8;
    if (u.kind === 'metal_sonic') totalBadnikPower += 4;
  }
  powerConsumed += Math.round(totalBadnikPower);

  if (state.researchedTechs.includes('ancient_singularity')) powerProduced += 40;
  if (state.artifacts.includes('little_planet_gear')) assemblyMax += 30;
  if (state.solEmeralds?.sol_green?.holder.type === 'deathegg') assemblyMax += 25;
  if (isEmeraldOwnedByEggman(state.emeralds.blue)) science *= 1.12;
  if (state.solEmeralds?.sol_blue?.holder.type === 'deathegg') science *= 1.12;
  if (isEmeraldOwnedByEggman(state.emeralds.yellow)) rings *= 1.2;
  if (state.solEmeralds?.sol_yellow?.holder.type === 'deathegg') rings *= 1.15;
  if (isEmeraldOwnedByEggman(state.emeralds.purple)) intel += 18;
  if (state.solEmeralds?.sol_purple?.holder.type === 'deathegg') intel += 15;

  const powerNet = powerProduced - powerConsumed;
  if (powerNet < 0) {
    assemblyMax = Math.max(20, Math.round(assemblyMax * 0.65));
    science *= 0.75;
    scrap *= 0.8;
  }

  const upkeepRings = Math.round(totalBadnikCount * 0.46 + (state.eggCarrierBuilt ? 45 : 0));

  const cap = DEATH_EGG_PHASES[state.deathEgg.phase - 1].emeraldCapacity;
  let stabilityDelta = 4;
  if (deEmeralds.length >= 2 && state.deathEgg.discoveredOverload) {
    let drain = (deEmeralds.length - 1) * 7.5;
    if (state.researchedTechs.includes('chaos_dampeners_1')) drain *= 0.6;
    if (state.researchedTechs.includes('chaos_dampeners_2')) drain *= 0.45;
    if (state.masterEmerald?.holder.type === 'deathegg') drain *= 0.5;
    stabilityDelta = -Math.round(drain) + state.deathEgg.dampeners * 3;
    if (state.researchedTechs.includes('sage_protocol')) stabilityDelta += 6;
    if (state.artifacts.includes('echidna_tablet')) stabilityDelta += 2;
    if (deEmeralds.some((e) => e.id === 'white')) stabilityDelta += 3;
    if (state.solEmeralds?.sol_white?.holder.type === 'deathegg') stabilityDelta += 4;
    if (state.deathEgg.faultActive) stabilityDelta -= 9;
  } else if (state.deathEgg.faultActive) {
    stabilityDelta = -5;
  }

  return {
    ringsIncome: Math.round(rings - upkeepRings),
    scrapIncome: Math.round(scrap),
    scienceIncome: Math.round(science),
    intelIncome: Math.round(intel),
    powerProduced: Math.round(powerProduced),
    powerConsumed: Math.round(powerConsumed),
    powerNet: Math.round(powerNet),
    assemblyMax: Math.round(assemblyMax),
    ownedCount,
    surfaceTotal,
    emeraldOwnedCount: getOwnedEmeralds(state).length,
    solEmeraldOwnedCount: ownedSol.length,
    deathEggEmeralds: deEmeralds.length,
    deathEggCapacity: cap,
    stabilityDelta,
    upkeepRings,
  };
}

function addToast(state: GameState, tone: ToastItem['tone'], title: BiText, body?: BiText, focusLocationId?: string) {
  state.toasts = [
    { id: uid('toast'), tone, title, body, focusLocationId, createdAt: Date.now() },
    ...state.toasts.slice(0, 4),
  ];
}

function addLog(state: GameState, tone: GameState['log'][number]['tone'], text: BiText) {
  state.log = [{ turn: state.turn, tone, text }, ...state.log.slice(0, 69)];
}

function pushEvent(state: GameState, ev: ActiveNarrativeEvent | null, markSeen = true, urgentFront = false) {
  if (!ev) return;
  if (markSeen) {
    if (state.seenEvents.includes(ev.id)) return;
    state.seenEvents.push(ev.id);
  }
  if (!state.activeEvent) state.activeEvent = ev;
  else if (urgentFront) {
    state.eventQueue.unshift(state.activeEvent);
    state.activeEvent = ev;
  } else state.eventQueue.push(ev);
}

function pushBattleReport(state: GameState, rep: BattleReport) {
  if (!state.battleReport) state.battleReport = rep;
  else state.battleQueue.push(rep);
}

function triggerPillarOfLight(state: GameState, locationId: string, variantId: string | null, reason: BiText, emeraldId?: EmeraldId) {
  const def = LOC_MAP[locationId];
  if (!def) return;
  state.chaosFlashKey += 1;
  const fx: PillarFx = {
    id: uid('pillar'),
    u: def.u,
    v: def.v,
    altitude: def.altitude,
    label: def.name,
    createdAt: Date.now(),
    durationMs: 13000,
  };
  state.pillars = [...state.pillars.filter((p) => Date.now() - p.createdAt < p.durationMs), fx];
  sfx.pillarOfLight();

  if (locationId !== 'death_egg') {
    const hasExisting = state.mysteries.some((m) => !m.resolved && m.locationId === locationId && m.kind === 'pillar');
    if (!hasExisting) {
      const mId = uid('pil');
      if (emeraldId && !isEmeraldOwnedByEggman(state.emeralds[emeraldId])) {
        state.emeralds[emeraldId].holder = { type: 'mystery', mysteryId: mId, locationId };
        state.emeralds[emeraldId].knownToEggman = true;
        state.emeralds[emeraldId].suspectedLocationId = locationId;
      }
      state.mysteries.push({
        id: mId,
        eventKey: 'mys_pillar',
        kind: 'pillar',
        title: { ru: 'СТОЛП БЕЛОГО СВЕТА!', en: 'PILLAR OF WHITE LIGHT!' },
        clue: reason,
        locationId,
        publicVisible: true,
        turnsLeft: 5,
        maxTurns: 5,
        emeraldId,
        urgent: true,
        accent: '#ffffff',
      });
    }
  }

  if (variantId && !state.seenEvents.includes(variantId)) {
    pushEvent(state, makeCoreEvent(variantId, locationId), true, variantId === 'overload_discovery');
  }
  addLog(state, 'emerald', reason);
}

function updateVisibility(state: GameState) {
  const radarSources: { id: string; radius: number; hasRadar: boolean }[] = [];
  for (const def of LOCATIONS) {
    const ls = state.locations[def.id];
    if (ls.faction === 'eggman') {
      ls.revealed = true;
      const hasRadar = ls.buildings.includes('radar') || def.id === 'death_egg';
      radarSources.push({ id: def.id, radius: def.id === 'death_egg' ? 0.56 : hasRadar ? 0.52 : 0.25, hasRadar });
    }
  }
  for (const u of state.units) {
    if (!u.targetLocationId && u.disabledTurns === 0) {
      radarSources.push({
        id: u.locationId,
        radius: u.kind === 'egg_carrier' ? 0.52 : u.kind === 'sage' ? 0.65 : 0.3,
        hasRadar: u.kind === 'sage' || u.kind === 'egg_carrier',
      });
    }
  }

  for (const actor of Object.values(state.rivals)) {
    if (!actor.active) {
      actor.spotted = false;
      continue;
    }
    let seen = actor.spottedTurns > 0 || !!actor.isFlyingFortress || state.locations[actor.locationId]?.faction === 'eggman';
    if (!seen && !state.blackout.active) {
      for (const rs of radarSources) {
        if (actor.stealth && !rs.hasRadar && locDistance(actor.locationId, rs.id) > 0.14) continue;
        if (locDistance(actor.locationId, rs.id) <= rs.radius + (actor.carryingEmeraldId ? 0.16 : 0)) {
          seen = true;
          break;
        }
      }
    }
    if (!seen) {
      for (const m of state.mysteries) {
        if (!m.resolved && m.publicVisible && locDistance(actor.locationId, m.locationId) < 0.14) {
          seen = true;
          break;
        }
      }
    }
    actor.spotted = seen && !state.blackout.active;
  }
}

export function createInitialState(difficulty: Difficulty = 'tyrant', lang: Lang = 'ru'): GameState {
  const locations: Record<string, LocationState> = {};
  for (const def of LOCATIONS) {
    locations[def.id] = {
      id: def.id,
      faction: def.initialFaction,
      buildings: [...(def.initialBuildings ?? [])],
      garrison: def.baseDefense,
      explored: def.initialFaction === 'eggman',
      overclockTurns: 0,
      sabotagedTurns: 0,
      damaged: false,
      revealed: def.initialFaction === 'eggman' || def.initialFaction === 'gun' || def.isCapital === true,
    };
  }

  const startRings = difficulty === 'genius' ? 2300 : difficulty === 'madman' ? 1200 : 1750;
  const startScrap = difficulty === 'genius' ? 1700 : difficulty === 'madman' ? 850 : 1250;
  const startSci = difficulty === 'genius' ? 170 : difficulty === 'madman' ? 80 : 120;

  // ALL 7 physical Chaos Emeralds start genuinely HIDDEN & MYSTERIOUS (zero spoiler on Turn 1!)
  const emeralds: Record<EmeraldId, EmeraldState> = {
    green: { id: 'green', ...EMERALD_DEFS.green, holder: { type: 'hidden', locationId: 'rail_canyon' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    blue: { id: 'blue', ...EMERALD_DEFS.blue, holder: { type: 'gun_vault', locationId: 'prison_island' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    red: { id: 'red', ...EMERALD_DEFS.red, holder: { type: 'hidden', locationId: 'lava_reef' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    yellow: { id: 'yellow', ...EMERALD_DEFS.yellow, holder: { type: 'hidden', locationId: 'sandopolis' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    cyan: { id: 'cyan', ...EMERALD_DEFS.cyan, holder: { type: 'hidden', locationId: 'holoska' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    purple: { id: 'purple', ...EMERALD_DEFS.purple, holder: { type: 'hidden', locationId: 'oil_ocean' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
    white: { id: 'white', ...EMERALD_DEFS.white, holder: { type: 'rival', actorId: 'shadow' }, knownToEggman: false, suspectedLocationId: null, contactedIds: [] },
  };

  // Balanced starting forces — strong enough to start contesting neighbors, NOT enough to steamroll without building!
  const units: PlayerUnit[] = [
    {
      id: 'eggman',
      kind: 'eggman',
      name: { ru: 'Д-р Эггман', en: 'Dr. Eggman' },
      locationId: 'metropolis',
      fromLocationId: null,
      targetLocationId: null,
      eta: 0,
      totalTravel: 0,
      actedThisTurn: false,
      hp: 100,
      xp: 0,
      roster: { motobug: 10, crabmeat: 8 },
      commandActive: false,
      disabledTurns: 0,
      autoAssault: false, // Eggman defaults to scout/investigate; toggle ON to auto-assault!
      interceptRivalId: null,
    },
    {
      id: 'army_alpha',
      kind: 'army',
      name: { ru: 'Корпус «Альфа»', en: 'Corps Alpha' },
      locationId: 'scrap_brain',
      fromLocationId: null,
      targetLocationId: null,
      eta: 0,
      totalTravel: 0,
      actedThisTurn: false,
      hp: 100,
      xp: 0,
      roster: { motobug: 16, crabmeat: 14, caterkiller: 8 },
      commandActive: false,
      disabledTurns: 0,
      autoAssault: true, // Robots AUTOMATICALLY attack when arriving at an enemy sector!
      interceptRivalId: null,
    },
  ];

  const sc = difficulty === 'genius' ? 0.85 : difficulty === 'madman' ? 1.25 : 1.0;
  const rivals: Record<RivalActorId, RivalActor> = {
    sonic: {
      id: 'sonic', name: { ru: 'Соник', en: 'Sonic' }, faction: 'heroes',
      role: { ru: 'Команда Соника • Перехватчик', en: 'Team Sonic • Interceptor' },
      locationId: 'south_island', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(360 * sc), active: true, spotted: true, spottedTurns: 2, cooldown: 0, carryingEmeraldId: null,
    },
    tails: {
      id: 'tails', name: { ru: 'Тейлз', en: 'Tails' }, faction: 'heroes',
      role: { ru: 'Команда Соника • Торнадо', en: 'Team Sonic • Tornado' },
      locationId: 'mystic_ruins', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(230 * sc), active: true, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    knuckles: {
      id: 'knuckles', name: { ru: 'Наклз', en: 'Knuckles' }, faction: 'heroes',
      role: { ru: 'Команда Соника • Хранитель', en: 'Team Sonic • Guardian' },
      locationId: 'angel_island', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(340 * sc), active: true, spotted: true, spottedTurns: 2, cooldown: 0, carryingEmeraldId: null,
    },
    amy: {
      id: 'amy', name: { ru: 'Эми Роуз', en: 'Amy Rose' }, faction: 'heroes',
      role: { ru: 'Сопротивление • Молот Пико-Пико', en: 'Resistance • Piko Piko Hammer' },
      locationId: 'station_square', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(260 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    shadow: {
      id: 'shadow', name: { ru: 'Шедоу', en: 'Shadow' }, faction: 'shadow',
      role: { ru: 'Команда Дарк • Хаос-Контроль', en: 'Team Dark • Chaos Control' },
      locationId: 'ark', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(440 * sc), active: true, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: 'white',
    },
    rouge: {
      id: 'rouge', name: { ru: 'Руж', en: 'Rouge' }, faction: 'mercenary',
      role: { ru: 'Охотница за сокровищами', en: 'Jewel Thief / Agent' },
      locationId: 'casinopolis', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(250 * sc), active: true, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    omega: {
      id: 'omega', name: { ru: 'E-123 Омега', en: 'E-123 Omega' }, faction: 'heroes',
      role: { ru: 'Истребитель роботов Эггмана', en: 'Eggman-Robot Annihilator' },
      locationId: 'shamar', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(410 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    vector: {
      id: 'vector', name: { ru: 'Вектор', en: 'Vector' }, faction: 'chaotix',
      role: { ru: 'Хаотикс • Шеф-детектив', en: 'Team Chaotix • Chief Detective' },
      locationId: 'sunset_hill', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(270 * sc), active: true, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    espio: {
      id: 'espio', name: { ru: 'Эспио', en: 'Espio' }, faction: 'chaotix',
      role: { ru: 'Хаотикс • Стелс-ниндзя', en: 'Team Chaotix • Stealth Ninja' },
      locationId: 'sunset_hill', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(290 * sc), active: true, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null, stealth: true,
    },
    blaze: {
      id: 'blaze', name: { ru: 'Блейз', en: 'Blaze' }, faction: 'sol',
      role: { ru: 'Принцесса Сол • Пирокинез', en: 'Sol Princess • Pyrokinesis' },
      locationId: 'mystic_ruins', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(420 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    silver: {
      id: 'silver', name: { ru: 'Сильвер', en: 'Silver' }, faction: 'heroes',
      role: { ru: 'Гость из будущего • Психокинез', en: 'Time Traveler • Psychokinesis' },
      locationId: 'soleanna', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(400 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    gun_alpha: {
      id: 'gun_alpha', name: { ru: 'G.U.N. «Валькирия»', en: 'G.U.N. Valkyrie' }, faction: 'gun',
      role: { ru: 'Ударный корпус', en: 'Strike Task Force' },
      locationId: 'spagonia', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(330 * sc), active: true, spotted: true, spottedTurns: 3, cooldown: 0, carryingEmeraldId: null,
    },
    gun_beta: {
      id: 'gun_beta', name: { ru: 'G.U.N. «Эгида»', en: 'G.U.N. Aegis' }, faction: 'gun',
      role: { ru: 'Охранная дивизия', en: 'Defense Division' },
      locationId: 'apotos', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(310 * sc), active: true, spotted: true, spottedTurns: 3, cooldown: 0, carryingEmeraldId: null,
    },
    gun_gamma: {
      id: 'gun_gamma', name: { ru: 'G.U.N. «Авангард»', en: 'G.U.N. Vanguard' }, faction: 'gun',
      role: { ru: 'Тяжёлый штурмовой корпус', en: 'Heavy Counter-Offensive Corps' },
      locationId: 'savannah_citadel', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(360 * sc), active: true, spotted: true, spottedTurns: 2, cooldown: 0, carryingEmeraldId: null,
    },
    gun_hunter: {
      id: 'gun_hunter', name: { ru: 'G.U.N. «Охотник»', en: 'G.U.N. Hunter-Unit' }, faction: 'gun',
      role: { ru: 'Орбитальный истребитель бадников', en: 'Orbital Badnik-Hunter Mech' },
      locationId: 'central_city', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(400 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
    gun_fortress_ship: {
      id: 'gun_fortress_ship', name: { ru: 'Летающая Крепость G.U.N.', en: 'G.U.N. Flying Fortress' }, faction: 'gun',
      role: { ru: 'Супер-флагман Федерации', en: 'Federation Super-Carrier' },
      locationId: 'prison_island', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(820 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null, isFlyingFortress: true,
    },
    dark_rogue: {
      id: 'dark_rogue', name: { ru: 'Тёмная Рысь', en: 'Dark Rogue' }, faction: 'mercenary',
      role: { ru: 'Наёмная охотница за Изумрудами', en: 'Mercenary Emerald Bounty Hunter' },
      locationId: 'mirage_saloon', fromLocationId: null, targetLocationId: null, eta: 0, totalTravel: 0,
      power: Math.round(380 * sc), active: false, spotted: false, spottedTurns: 0, cooldown: 0, carryingEmeraldId: null,
    },
  };

  const solEmeralds: Record<SolEmeraldId, SolEmeraldState> = Object.fromEntries(
    (Object.keys(SOL_EMERALD_DEFS) as SolEmeraldId[]).map((id) => [
      id,
      { id, ...SOL_EMERALD_DEFS[id], holder: { type: 'sol_dimension' } },
    ]),
  ) as Record<SolEmeraldId, SolEmeraldState>;

  const state: GameState = {
    started: false,
    lang,
    difficulty,
    turn: 1,
    act: 1,
    rings: startRings,
    scrap: startScrap,
    science: startSci,
    intel: 40,
    assemblyLeft: 155,
    reserve: { motobug: 20, crabmeat: 12, chopper: 8 },
    eggCarrierBuilt: false,
    fakeEmeraldsStock: 0,
    decoyLocations: [],
    cloakedLocations: {},
    empLocations: {},
    warpCooldown: 0,
    coffeeOverclockTurns: 0,
    sageDeployed: false,
    locations,
    units,
    rivals,
    emeralds,
    solEmeralds,
    masterEmerald: { holder: { type: 'angel_island' }, stolenEver: false },
    discoveredSolEmeralds: false,
    discoveredMasterEmerald: false,
    mysteries: [],
    researchedTechs: [],
    artifacts: [],
    deathEgg: {
      phase: 1,
      stability: 100,
      dampeners: 0,
      orbitalStrikeCooldown: 0,
      faultActive: false,
      discoveredOverload: false, // STRICTLY hidden until the player discovers it!
    },
    blackout: {
      active: false,
      cause: { ru: '', en: '' },
      nodesFixed: [false, false, false],
      lostEmeralds: [],
    },
    chaosFlashKey: 0,
    rivalProgress: {
      gunAlert: 20,
      gunVendetta: 0,
      gunDiablon: 0,
      gunAegis: 0,
      gunFortressShip: 0,
      heroesAlert: 15,
      heroesVendetta: 0,
      tornadoX: 0,
      shadowPlacation: 54,
      shadowWarpLevel: 1,
      rougeTrust: 25,
      chaotixBribed: 0,
      knucklesVendetta: 0,
      gunRespawnTimer: 0,
      deathEggRaid: 0,
    },
    seenEvents: [],
    nextEventTurn: 2, // First intriguing mystery lead arrives naturally on Turn 2!
    eventQueue: [],
    activeEvent: null,
    firstEmeraldStored: false,
    pendingEmerald: null,
    battleReport: null,
    battleQueue: [],
    ending: null,
    pillars: [],
    toasts: [],
    log: [
      {
        turn: 1,
        tone: 'story',
        text: {
          ru: 'Яйцо Смерти вышло на орбиту. Изумруды Хаоса скрыты — ловите зацепки и сокрушите G.U.N.!',
          en: 'The Death Egg reached orbit. The Chaos Emeralds are hidden — chase leads and crush G.U.N.!',
        },
      },
    ],
    totalBattlesWon: 0,
    totalEmeraldsCaptured: 0,
    rumorFlags: [],
  };

  state.assemblyLeft = computeEconomy(state).assemblyMax;
  updateVisibility(state);
  return state;
}

export function startNewCampaign(difficulty: Difficulty, lang: Lang): GameState {
  const s = createInitialState(difficulty, lang);
  s.started = true;
  pushEvent(s, makeCoreEvent('intro'), true);
  return s;
}

export function advanceNarrativeLine(state: GameState): GameState {
  const s = clone(state);
  const ev = s.activeEvent;
  if (!ev) return s;
  if (ev.epilogueLines && ev.resolved) {
    if (ev.lineIdx < ev.epilogueLines.length - 1) {
      ev.lineIdx += 1;
      return s;
    }
    s.activeEvent = s.eventQueue.shift() ?? null;
    return s;
  }
  if (ev.lineIdx < ev.lines.length - 1) {
    ev.lineIdx += 1;
  }
  return s;
}

export function skipToChoices(state: GameState): GameState {
  const s = clone(state);
  const ev = s.activeEvent;
  if (!ev) return s;
  if (ev.resolved) {
    s.activeEvent = s.eventQueue.shift() ?? null;
    return s;
  }
  ev.lineIdx = Math.max(0, ev.lines.length - 1);
  return s;
}

export function chooseNarrativeOption(
  state: GameState,
  choiceId: string,
): { next: GameState; focusLocId?: string } {
  const s = clone(state);
  const ev = s.activeEvent;
  if (!ev) return { next: s };

  if (choiceId === 'ok') {
    s.activeEvent = s.eventQueue.shift() ?? null;
    return { next: s, focusLocId: ev.focusLocationId };
  }

  const hadPending = !!s.pendingEmerald;
  const hadSol = s.discoveredSolEmeralds;
  const hadME = s.discoveredMasterEmerald;
  const res = applyEventChoice(s, ev, choiceId);
  if (!hadPending && s.pendingEmerald && !s.seenEvents.includes('first_emerald')) {
    pushEvent(s, makeCoreEvent('first_emerald'), true);
  }
  if (!hadSol && s.discoveredSolEmeralds && !s.seenEvents.includes('sol_emerald_first')) {
    pushEvent(s, makeCoreEvent('sol_emerald_first'), true);
  }
  if (!hadME && s.discoveredMasterEmerald && !s.seenEvents.includes('master_emerald_stolen')) {
    pushEvent(s, makeCoreEvent('master_emerald_stolen'), true);
  }
  updateVisibility(s);
  if (res.lines.length > 0) {
    ev.resolved = true;
    ev.lineIdx = 0;
    ev.epilogueLines = res.lines;
    ev.epilogueRewards = res.rewards;
    ev.epilogueOutcome = res.outcome;
    return { next: s, focusLocId: res.focusLocId };
  }
  if (res.rewards.length > 0) {
    addToast(s, 'info', ev.title, { ru: res.rewards.join(' • '), en: res.rewards.join(' • ') }, res.focusLocId);
  }
  s.activeEvent = s.eventQueue.shift() ?? null;
  return { next: s, focusLocId: res.focusLocId };
}

export function dismissBattleReport(state: GameState): GameState {
  const s = clone(state);
  s.battleReport = s.battleQueue.shift() ?? null;
  return s;
}

export function toggleAutoAssault(state: GameState, unitId: string): GameState {
  const s = clone(state);
  const u = s.units.find((x) => x.id === unitId);
  if (u) u.autoAssault = !u.autoAssault;
  return s;
}

/** Recall a unit mid-flight (any number of turns remaining) — fixes misclicks and long-haul cancellations. */
export function cancelMove(state: GameState, unitId: string): GameState {
  const s = clone(state);
  const u = s.units.find((x) => x.id === unitId);
  if (!u || !u.targetLocationId) return s;
  u.targetLocationId = null;
  u.fromLocationId = null;
  u.eta = 0;
  u.totalTravel = 0;
  u.interceptRivalId = null;
  u.actedThisTurn = false;
  sfx.click();
  addToast(
    s,
    'info',
    { ru: `Приказ отменён: ${u.name.ru}`, en: `Order Canceled: ${u.name.en}` },
    { ru: 'Отряд возвращён в исходный сектор.', en: 'Unit held at its previous sector.' },
    u.locationId,
  );
  return s;
}

export function moveUnit(state: GameState, unitId: string, destId: string): GameState {
  const s = clone(state);
  if (s.blackout.active && destId !== 'death_egg') return s;
  const u = s.units.find((x) => x.id === unitId);
  if (!u || u.disabledTurns > 0) return s;
  if (u.locationId === destId && !u.targetLocationId) {
    // Already here! If autoAssault is on & enemy sector/rival, fight right away!
    const ls = s.locations[destId];
    const rivalHere = Object.values(s.rivals).find(
      (r) => r.active && r.spotted && r.cooldown === 0 && !r.targetLocationId && r.locationId === destId && isRivalHostile(s, r),
    );
    if (!u.actedThisTurn && u.autoAssault) {
      if (ls.faction !== 'eggman') return resolveAssault(s, unitId, destId, 'standard');
      if (rivalHere) return resolveRivalDuel(s, unitId, rivalHere.id, 'standard');
    }
    return s;
  }
  const turns = getTravelTurns(s, u, destId);
  u.fromLocationId = u.locationId;
  u.targetLocationId = destId;
  u.eta = turns;
  u.totalTravel = turns;
  u.commandActive = false;
  u.interceptRivalId = null;
  sfx.dispatch();
  addToast(
    s,
    'info',
    { ru: `${u.name.ru} → ${LOC_MAP[destId].name.ru}`, en: `${u.name.en} → ${LOC_MAP[destId].name.en}` },
    {
      ru: `Прибытие: ${turns} х.${u.autoAssault && s.locations[destId].faction !== 'eggman' ? ' (авто-атака)' : ''}`,
      en: `ETA: ${turns}T${u.autoAssault && s.locations[destId].faction !== 'eggman' ? ' (auto-attack)' : ''}`,
    },
    destId,
  );
  return s;
}

/** Order ANY unit to directly hunt & attack a specific rival hero/corps (works anywhere, even on owned turf!) */
export function interceptRival(state: GameState, unitId: string, rivalId: RivalActorId): GameState {
  const s = clone(state);
  if (s.blackout.active) return s;
  const u = s.units.find((x) => x.id === unitId);
  const r = s.rivals[rivalId];
  if (!u || !r || !r.active || r.cooldown > 0 || u.disabledTurns > 0) return s;

  const targetLoc = r.targetLocationId ?? r.locationId;
  if (u.locationId === r.locationId && !u.targetLocationId && !u.actedThisTurn) {
    return resolveRivalDuel(s, unitId, rivalId, 'standard');
  }
  const turns = getTravelTurns(s, u, targetLoc);
  u.fromLocationId = u.locationId;
  u.targetLocationId = targetLoc;
  u.eta = turns;
  u.totalTravel = turns;
  u.interceptRivalId = rivalId;
  sfx.dispatch();
  addToast(
    s,
    'warn',
    { ru: `ПЕРЕХВАТ: ${r.name.ru}!`, en: `INTERCEPT: ${r.name.en}!` },
    { ru: `${u.name.ru} вышел на охоту (${turns} х.)`, en: `${u.name.en} hunting target (${turns}T)` },
    targetLoc,
  );
  return s;
}

export function isRivalHostile(state: GameState, r: RivalActor): boolean {
  if (!r.active || r.cooldown > 0) return false;
  if ((r.trickedTurns ?? 0) > 0 || (r.bribedTurns ?? 0) > 0) return false;
  if (r.faction === 'shadow' && state.rivalProgress.shadowPlacation >= 62 && !r.carryingEmeraldId) return false;
  return true;
}

export function previewRivalDuel(
  state: GameState,
  attackerUnitId: string,
  rivalId: RivalActorId,
  stance: BattleStance,
): BattlePreview | null {
  const u = state.units.find((x) => x.id === attackerUnitId);
  const r = state.rivals[rivalId];
  if (!u || !r) return null;
  const def = LOC_MAP[r.locationId];
  let atk = getUnitCombatPower(state, u, def?.terrain, true);
  const eggman = state.units.find((x) => x.kind === 'eggman');
  const eggmanCommandBonus =
    u.kind !== 'eggman' && !!eggman && !eggman.targetLocationId && eggman.locationId === r.locationId && eggman.disabledTurns === 0;
  if (eggmanCommandBonus) atk *= 1.18;
  if (computeEconomy(state).powerNet < 0) atk *= 0.82;
  if (stance === 'overdrive') atk *= 1.28;
  if (stance === 'feint') atk *= 0.84;

  const defense = Math.max(getRivalCombatPower(state, r), getRivalSquadPower(state, r.locationId));
  atk = Math.round(atk);
  const ratio = atk / Math.max(1, defense);
  const winChance = Math.max(5, Math.min(92, Math.round(48 + (ratio - 1) * 42)));
  let estCas = Math.round((defense / Math.max(1, atk + defense)) * 58);
  if (stance === 'overdrive') estCas = Math.round(estCas * 1.35);
  if (stance === 'feint') estCas = Math.round(estCas * 0.55);
  estCas = Math.max(6, Math.min(82, estCas));

  return {
    locationId: r.locationId,
    attackerUnitId,
    targetRivalId: rivalId,
    stance,
    eggmanCommandBonus,
    attackPower: atk,
    defensePower: defense,
    winChance,
    terrainBonusPct: 0,
    rivalsPresent: [rivalId],
    estCasualtiesPct: estCas,
    carryingEmeraldId: r.carryingEmeraldId,
    carryingSolEmeraldId: r.carryingSolEmeraldId ?? null,
  };
}

function resolveRivalDuelInPlace(
  s: GameState,
  attackerUnitId: string,
  rivalId: RivalActorId,
  stance: BattleStance,
  isAmbush = false,
) {
  const prev = previewRivalDuel(s, attackerUnitId, rivalId, stance);
  if (!prev) return;
  const u = s.units.find((x) => x.id === attackerUnitId)!;
  const r = s.rivals[rivalId];
  u.actedThisTurn = true;
  u.interceptRivalId = null;

  const victory = Math.random() * 100 <= prev.winChance;
  const casFrac = (prev.estCasualtiesPct / 100) * (victory ? 0.65 + Math.random() * 0.3 : 1.0 + Math.random() * 0.3);
  let lostUnitsCount = 0;
  for (const [bid, cnt] of Object.entries(u.roster) as [BadnikId, number][]) {
    if (!cnt) continue;
    const lost = Math.min(cnt, Math.round(cnt * casFrac));
    u.roster[bid] = cnt - lost;
    lostUnitsCount += lost;
  }

  let capturedEmeraldId: EmeraldId | null = null;
  let capturedSolEmeraldId: SolEmeraldId | null = null;
  let droppedEmeraldId: EmeraldId | null = null;
  let pillarTriggered = false;

  // Sonic X first-contact check if both carry an Emerald!
  const eggEms = u.kind === 'eggman' ? getEggmobileEmeralds(s) : [];
  if (eggEms.length > 0 && r.carryingEmeraldId) {
    const e1 = eggEms[0];
    const e2 = s.emeralds[r.carryingEmeraldId];
    if (!e1.contactedIds.includes(e2.id)) {
      e1.contactedIds.push(e2.id);
      e2.contactedIds.push(e1.id);
      pillarTriggered = true;
      triggerPillarOfLight(
        s,
        r.locationId,
        null,
        {
          ru: `Столкновение ${u.name.ru} и ${r.name.ru} с двумя Изумрудами вызвало столб белого света!`,
          en: `${u.name.en} and ${r.name.en} clashed holding two Emeralds — unleashing a pillar of white light!`,
        },
      );
    }
  }

  if (victory) {
    s.totalBattlesWon += 1;
    u.xp += 3;
    u.hp = Math.max(35, u.hp - Math.round(casFrac * 22));
    r.cooldown = r.isFlyingFortress ? 10 : 5;
    if (r.isFlyingFortress) {
      r.active = false;
      s.rivalProgress.gunFortressShip = 0;
    }
    if (r.faction === 'heroes') s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 15);
    if (r.faction === 'gun') s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 12);
    if (r.faction === 'shadow') s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 22);

    if (r.carryingEmeraldId) {
      capturedEmeraldId = r.carryingEmeraldId;
      const em = s.emeralds[capturedEmeraldId];
      em.stolenFrom = r.faction;
      em.knownToEggman = true;
      em.holder = { type: 'eggmobile' };
      r.carryingEmeraldId = null;
      if (r.faction === 'heroes') s.rivalProgress.heroesVendetta = Math.min(100, s.rivalProgress.heroesVendetta + 65);
      if (r.faction === 'gun') s.rivalProgress.gunVendetta = Math.min(100, s.rivalProgress.gunVendetta + 60);
      s.totalEmeraldsCaptured += 1;
      s.pendingEmerald = {
        emeraldId: em.id,
        sourceLocationId: r.locationId,
        isFirstTime: !s.firstEmeraldStored,
      };
      if (!s.seenEvents.includes('first_emerald')) pushEvent(s, makeCoreEvent('first_emerald'), true);
      sfx.emerald();
    }

    if (r.carryingSolEmeraldId) {
      capturedSolEmeraldId = r.carryingSolEmeraldId;
      r.carryingSolEmeraldId = null;
      const wasFirstSol = !s.discoveredSolEmeralds;
      grantSolEmerald(s, capturedSolEmeraldId);
      if (wasFirstSol) pushEvent(s, makeCoreEvent('sol_emerald_first'), true);
      sfx.emerald();
    }

    const lootMult = s.researchedTechs.includes('tractor_beam') ? 1.3 : 1.0;
    const lootR = Math.round((220 + r.power * 0.45) * lootMult);
    const lootS = Math.round(140 * lootMult);
    s.rings += lootR;
    s.scrap += lootS;
    r.locationId = r.faction === 'gun' ? 'central_city' : r.faction === 'shadow' ? 'ark' : r.faction === 'chaotix' ? 'sunset_hill' : r.faction === 'sol' ? 'mystic_ruins' : 'south_island';
    r.targetLocationId = null;

    pushBattleReport(s, {
      locationId: prev.locationId,
      isHeroDuel: true,
      isAmbush,
      rivalId,
      rivalName: r.name,
      attackerName: u.name,
      victory: true,
      stance,
      attackPower: prev.attackPower,
      defensePower: prev.defensePower,
      lostUnitsCount,
      ringsLoot: lootR,
      scrapLoot: lootS,
      scienceLoot: 45,
      capturedEmeraldId,
      capturedSolEmeraldId,
      droppedEmeraldId: null,
      defeatedRivals: [rivalId],
      pillarTriggered,
      banter: getDuelBanter(rivalId, true),
      note: capturedSolEmeraldId
        ? { ru: `${r.name.ru} повержена! Вы выбили ${s.solEmeralds[capturedSolEmeraldId].name.ru}!`, en: `${r.name.en} defeated! You seized the ${s.solEmeralds[capturedSolEmeraldId].name.en}!` }
        : capturedEmeraldId
        ? { ru: `${r.name.ru} разбит! Изумруд Хаоса выбит прямо из его рук!`, en: `${r.name.en} defeated! Chaos Emerald ripped straight from their grasp!` }
        : { ru: `${r.name.ru} повержен и отступил на ${r.cooldown} ходов!`, en: `${r.name.en} defeated and out of action for ${r.cooldown} turns!` },
    });
    s.science += 45;
  } else {
    u.hp = Math.max(25, u.hp - Math.round(casFrac * 38));
    if (u.kind === 'eggman' && eggEms.length > 0) {
      const dropChance = isAmbush
        ? s.researchedTechs.includes('eggmobile_pod')
          ? 0.45
          : 0.85
        : s.researchedTechs.includes('eggmobile_pod')
        ? 0.25
        : 0.65;
      if (Math.random() < dropChance) {
        const lost = eggEms[0];
        droppedEmeraldId = lost.id;
        if (r.faction === 'gun') {
          lost.holder = { type: 'gun_vault', locationId: s.locations.prison_island.faction === 'gun' ? 'prison_island' : 'central_city' };
        } else {
          r.carryingEmeraldId = lost.id;
          lost.holder = { type: 'rival', actorId: r.id };
        }
        lost.suspectedLocationId = r.locationId;
        lost.knownToEggman = true;
        r.spotted = true;
        r.spottedTurns = 4;
      }
    }
    if (u.kind === 'eggman' && u.hp <= 30) {
      u.locationId = 'death_egg';
      u.disabledTurns = 2;
      u.hp = 60;
    }
    pushBattleReport(s, {
      locationId: prev.locationId,
      isHeroDuel: true,
      isAmbush,
      rivalId,
      rivalName: r.name,
      attackerName: u.name,
      victory: false,
      stance,
      attackPower: prev.attackPower,
      defensePower: prev.defensePower,
      lostUnitsCount,
      ringsLoot: 0,
      scrapLoot: 0,
      scienceLoot: 0,
      capturedEmeraldId: null,
      droppedEmeraldId,
      defeatedRivals: [],
      pillarTriggered,
      banter: getDuelBanter(rivalId, false),
      note: droppedEmeraldId
        ? { ru: `${r.name.ru} выхватил ваш Изумруд из Эггмобиля и скрылся!`, en: `${r.name.en} snatched your Emerald straight out of the Eggmobile!` }
        : { ru: `${r.name.ru} отбил атаку! Пришлите подкрепление или элиту.`, en: `${r.name.en} held their ground! Bring reinforcements or elites.` },
    });
  }
  sfx.battle(victory);
}

export function resolveRivalDuel(
  state: GameState,
  attackerUnitId: string,
  rivalId: RivalActorId,
  stance: BattleStance,
): GameState {
  const s = clone(state);
  resolveRivalDuelInPlace(s, attackerUnitId, rivalId, stance, false);
  updateVisibility(s);
  return s;
}

export function previewBattle(
  state: GameState,
  attackerUnitId: string,
  locationId: string,
  stance: BattleStance,
): BattlePreview | null {
  const u = state.units.find((x) => x.id === attackerUnitId);
  const def = LOC_MAP[locationId];
  const ls = state.locations[locationId];
  if (!u || !def || !ls) return null;

  const rivalsPresent = Object.values(state.rivals)
    .filter((r) => r.active && r.cooldown === 0 && r.locationId === locationId && !r.targetLocationId && isRivalHostile(state, r))
    .map((r) => r.id);

  const hasHero = rivalsPresent.length > 0;
  let atk = getUnitCombatPower(state, u, def.terrain, hasHero);
  const { terrainBonusPct } = getRosterPower(state, u.roster, def.terrain, hasHero);

  // Co-located allied bonus (Eggman +35%, other stationed armies +55% support!)
  for (const ally of state.units) {
    if (ally.id === u.id || ally.targetLocationId || ally.locationId !== locationId || ally.disabledTurns > 0) continue;
    if (ally.kind === 'eggman') atk *= 1.18;
    else atk += getUnitCombatPower(state, ally, def.terrain, hasHero) * 0.32;
  }
  const eggmanCommandBonus = state.units.some(
    (ally) => ally.id !== u.id && ally.kind === 'eggman' && !ally.targetLocationId && ally.locationId === locationId && ally.disabledTurns === 0,
  );

  if (computeEconomy(state).powerNet < 0) atk *= 0.8;
  if (stance === 'overdrive') atk *= 1.28;
  if (stance === 'feint') atk *= 0.84;

  let defense = ls.garrison;
  if (ls.sabotagedTurns > 0) defense *= 0.62;
  if ((state.empLocations[locationId] ?? 0) > 0) defense *= 0.6;
  if (ls.faction === 'gun' && state.rivalProgress.gunAegis >= 100 && def.isCapital) defense *= 1.35;
  // All rivals in one sector attack/defend together as a squad, never one at a time!
  defense += getRivalSquadPower(state, locationId);

  atk = Math.round(atk);
  defense = Math.round(Math.max(45, defense));
  const ratio = atk / Math.max(1, defense);
  const winChance = Math.max(4, Math.min(92, Math.round(47 + (ratio - 1) * 42)));

  let estCas = Math.round((defense / Math.max(1, atk + defense)) * 72);
  if (stance === 'overdrive') estCas = Math.round(estCas * 1.35);
  if (stance === 'feint') estCas = Math.round(estCas * 0.55);
  if (eggmanCommandBonus) estCas = Math.round(estCas * 0.8);
  estCas = Math.max(7, Math.min(84, estCas));

  return {
    locationId,
    attackerUnitId,
    stance,
    eggmanCommandBonus,
    attackPower: atk,
    defensePower: defense,
    winChance,
    terrainBonusPct,
    rivalsPresent,
    estCasualtiesPct: estCas,
  };
}

function resolveAssaultInPlace(s: GameState, attackerUnitId: string, locationId: string, stance: BattleStance) {
  const prev = previewBattle(s, attackerUnitId, locationId, stance);
  if (!prev) return;
  const u = s.units.find((x) => x.id === attackerUnitId)!;
  const def = LOC_MAP[locationId];
  const ls = s.locations[locationId];
  if (u.actedThisTurn) return;

  u.actedThisTurn = true;
  const victory = Math.random() * 100 <= prev.winChance;
  const casFrac = (prev.estCasualtiesPct / 100) * (victory ? 0.72 + Math.random() * 0.3 : 1.05 + Math.random() * 0.35);
  let lostUnitsCount = 0;
  for (const [bid, cnt] of Object.entries(u.roster) as [BadnikId, number][]) {
    if (!cnt) continue;
    const lost = Math.min(cnt, Math.round(cnt * casFrac));
    u.roster[bid] = cnt - lost;
    lostUnitsCount += lost;
  }

  let ringsLoot = 0;
  let scrapLoot = 0;
  let scienceLoot = 0;
  let capturedEmeraldId: EmeraldId | null = null;
  let capturedSolEmeraldId: SolEmeraldId | null = null;
  let capturedMasterEmerald = false;
  let droppedEmeraldId: EmeraldId | null = null;
  let pillarTriggered = false;
  const defeatedRivals: RivalActorId[] = [];
  const eggEmeralds = u.kind === 'eggman' ? getEggmobileEmeralds(s) : [];

  if (victory) {
    const oldFaction = ls.faction;
    ls.faction = 'eggman';
    ls.garrison = Math.max(95, Math.round(def.baseDefense * 0.34));
    ls.explored = true;
    ls.revealed = true;
    ls.sabotagedTurns = 0;
    ls.capturedTurn = s.turn;
    u.xp += 2;
    u.hp = Math.max(40, u.hp - Math.round(casFrac * 24));
    s.totalBattlesWon += 1;

    const lootMult = s.researchedTechs.includes('tractor_beam') ? 1.3 : 1.0;
    ringsLoot = Math.round(def.baseRings * (2.0 + Math.random() * 0.7) * lootMult);
    scrapLoot = Math.round(def.baseScrap * (1.7 + Math.random() * 0.6) * lootMult);
    scienceLoot = Math.round(def.baseScience * 1.4);
    s.rings += ringsLoot;
    s.scrap += scrapLoot;
    s.science += scienceLoot;

    // REAL PUSHBACK: Taking a G.U.N. sector alerts G.U.N. & fortifies nearby G.U.N. cities!
    if (oldFaction === 'gun') {
      s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 16);
      for (const other of LOCATIONS) {
        if (s.locations[other.id].faction === 'gun' && locDistance(locationId, other.id) < 0.65) {
          s.locations[other.id].garrison = Math.min(other.baseDefense * 1.6, s.locations[other.id].garrison + 85);
        }
      }
      addToast(s, 'warn', { ru: 'G.U.N. УСИЛИВАЮТ ФРОНТ!', en: 'G.U.N. LOCKDOWN!' }, { ru: 'Соседние города Федерации срочно укрепили гарнизоны.', en: 'Nearby Federation cities rapidly reinforced.' });
    }
    if (locationId === 'ark') s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 40);

    const claim = (em: EmeraldState, stolenFrom?: EmeraldState['stolenFrom']) => {
      capturedEmeraldId = em.id;
      em.stolenFrom = stolenFrom ?? null;
      em.knownToEggman = true;
      em.holder = { type: 'eggmobile' };
      s.totalEmeraldsCaptured += 1;
      s.pendingEmerald = { emeraldId: em.id, sourceLocationId: locationId, isFirstTime: !s.firstEmeraldStored };
      if (!s.seenEvents.includes('first_emerald')) pushEvent(s, makeCoreEvent('first_emerald'), true);
      sfx.emerald();
    };

    const vaultEm = Object.values(s.emeralds).find((e) => e.holder.type === 'gun_vault' && e.holder.locationId === locationId);
    if (vaultEm) {
      claim(vaultEm, 'gun');
      s.rivalProgress.gunVendetta = Math.min(100, s.rivalProgress.gunVendetta + 60);
    }

    for (const rid of prev.rivalsPresent) {
      const r = s.rivals[rid];
      defeatedRivals.push(rid);
      r.cooldown = r.isFlyingFortress ? 9 : 4;
      if (r.isFlyingFortress) { r.active = false; s.rivalProgress.gunFortressShip = 0; }
      if (r.faction === 'heroes') s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 14);
      if (r.faction === 'shadow') s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 22);
      if (r.carryingEmeraldId && !capturedEmeraldId) {
        const em = s.emeralds[r.carryingEmeraldId];
        r.carryingEmeraldId = null;
        claim(em, r.faction);
        if (r.faction === 'heroes') s.rivalProgress.heroesVendetta = Math.min(100, s.rivalProgress.heroesVendetta + 65);
      }
      if (r.carryingSolEmeraldId && !capturedSolEmeraldId) {
        capturedSolEmeraldId = r.carryingSolEmeraldId;
        r.carryingSolEmeraldId = null;
        const wasFirst = !s.discoveredSolEmeralds;
        grantSolEmerald(s, capturedSolEmeraldId);
        if (wasFirst) pushEvent(s, makeCoreEvent('sol_emerald_first'), true);
        sfx.emerald();
      }
      r.locationId = r.faction === 'gun' ? 'central_city' : r.faction === 'shadow' ? 'ark' : r.faction === 'sol' ? 'mystic_ruins' : 'south_island';
    }

    // Steal Master Emerald when conquering Angel Island (or recovering it from where it fell)!
    if (
      (locationId === 'angel_island' && s.masterEmerald.holder.type === 'angel_island') ||
      (s.masterEmerald.holder.type === 'hidden' && s.masterEmerald.holder.locationId === locationId)
    ) {
      capturedMasterEmerald = true;
      const wasFirstME = !s.discoveredMasterEmerald;
      grantMasterEmerald(s);
      if (wasFirstME) pushEvent(s, makeCoreEvent('master_emerald_stolen'), true);
      sfx.emerald();
    }

    if (!capturedEmeraldId) {
      const hiddenEm = Object.values(s.emeralds).find((e) => e.holder.type === 'hidden' && e.holder.locationId === locationId);
      if (hiddenEm) claim(hiddenEm);
    }

    addLog(s, 'combat', {
      ru: `Победа! ${def.name.ru} захвачен Империей (+${ringsLoot}R, +${scrapLoot}S).`,
      en: `Victory! ${def.name.en} captured (+${ringsLoot}R, +${scrapLoot}S).`,
    });
  } else {
    ls.garrison = Math.max(85, Math.round(ls.garrison * (stance === 'overdrive' ? 0.72 : 0.85)));
    u.hp = Math.max(25, u.hp - Math.round(casFrac * 42));
    if (u.kind === 'eggman' && eggEmeralds.length > 0 && stance !== 'feint') {
      const dropChance = s.researchedTechs.includes('eggmobile_pod') ? 0.28 : 0.68;
      if (Math.random() < dropChance) {
        const lost = eggEmeralds[0];
        droppedEmeraldId = lost.id;
        if (prev.rivalsPresent.length > 0) {
          const w = s.rivals[prev.rivalsPresent[0]];
          w.carryingEmeraldId = lost.id;
          lost.holder = { type: 'rival', actorId: w.id };
        } else if (ls.faction === 'gun') {
          lost.holder = { type: 'gun_vault', locationId };
        } else {
          lost.holder = { type: 'hidden', locationId };
        }
        lost.suspectedLocationId = locationId;
        lost.knownToEggman = true;
      }
    }
    if (u.kind === 'eggman' && u.hp <= 30) {
      u.locationId = 'death_egg';
      u.disabledTurns = 2;
      u.hp = 60;
    }
    addLog(s, 'combat', {
      ru: `Штурм ${def.name.ru} отбит! Гарнизон врага: ${ls.garrison}.`,
      en: `Assault on ${def.name.en} repelled! Garrison: ${ls.garrison}.`,
    });
  }

  sfx.battle(victory);
  pushBattleReport(s, {
    locationId,
    attackerName: u.name,
    victory,
    stance,
    attackPower: prev.attackPower,
    defensePower: prev.defensePower,
    lostUnitsCount,
    ringsLoot,
    scrapLoot,
    scienceLoot,
    capturedEmeraldId,
    capturedSolEmeraldId,
    capturedMasterEmerald,
    droppedEmeraldId,
    defeatedRivals,
    pillarTriggered,
    banter: prev.rivalsPresent.length > 0 ? getDuelBanter(prev.rivalsPresent[0], victory) : undefined,
    note: victory
      ? { ru: 'Имперский флаг поднят! Не забудьте укрепить гарнизон от контратак.', en: 'Imperial banner raised! Reinforce the garrison against counter-attacks.' }
      : { ru: 'Оборона устояла. Соберите больше бадников или проведите диверсию/ЭМИ.', en: 'Defenses held. Build more Badniks or deploy sabotage/EMP first.' },
  });
}

export function resolveAssault(state: GameState, attackerUnitId: string, locationId: string, stance: BattleStance): GameState {
  const s = clone(state);
  resolveAssaultInPlace(s, attackerUnitId, locationId, stance);
  updateVisibility(s);
  checkProgressionAndEndings(s);
  return s;
}

export function performUnitAction(
  state: GameState,
  unitId: string,
  action: 'explore' | 'investigate' | 'sabotage' | 'overclock' | 'repair' | 'command' | 'sage_hack',
): GameState {
  const s = clone(state);
  const u = s.units.find((x) => x.id === unitId);
  if (!u || u.targetLocationId || u.actedThisTurn || u.disabledTurns > 0) return s;
  const def = LOC_MAP[u.locationId];
  const ls = s.locations[u.locationId];
  if (!def || !ls) return s;

  u.actedThisTurn = true;
  const isEggman = u.kind === 'eggman';
  const isMetal = u.kind === 'metal_sonic';

  if (action === 'overclock' && ls.faction === 'eggman') {
    ls.overclockTurns = 3;
    s.assemblyLeft += isEggman ? 50 : 25;
    sfx.ring();
    addToast(s, 'success', { ru: 'База разогнана!', en: 'Base Overclocked!' }, { ru: `${def.name.ru}: +80% дохода на 3 х.`, en: `${def.name.en}: +80% output for 3T.` }, def.id);
  } else if (action === 'command' && isEggman) {
    u.commandActive = true;
    sfx.click();
    addToast(s, 'success', { ru: 'Командование', en: 'Command Stance' }, { ru: 'Союзные армии здесь: +35% к атаке.', en: 'Allied armies here: +35% ATK.' });
  } else if (action === 'repair') {
    ls.damaged = false;
    ls.sabotagedTurns = 0;
    if (def.id === 'death_egg') {
      s.deathEgg.faultActive = false;
      s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 30);
    }
    s.mysteries = s.mysteries.filter((m) => !(m.locationId === def.id && (m.kind === 'fault' || m.kind === 'crisis')));
    s.scrap += 90;
    sfx.powerRestore();
    addToast(s, 'success', { ru: 'Ремонт завершён', en: 'Systems Repaired' }, def.name, def.id);
  } else if (action === 'sage_hack' && u.kind === 'sage') {
    s.empLocations[def.id] = 3;
    ls.sabotagedTurns = 3;
    s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 20);
    s.rivalProgress.gunAegis = Math.max(0, s.rivalProgress.gunAegis - 20);
    s.rivalProgress.gunFortressShip = Math.max(0, s.rivalProgress.gunFortressShip - 18);
    s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 15);
    sfx.scan();
    addToast(s, 'emerald', { ru: 'СЭЙДЖ: КИБЕР-ВЗЛОМ!', en: 'SAGE: CYBER-BREACH!' }, { ru: `${def.name.ru} парализован (-40% DEF), проекты G.U.N. отброшены!`, en: `${def.name.en} locked down (-40% DEF), G.U.N. projects stalled!` }, def.id);
  } else if (action === 'sabotage' && ls.faction !== 'eggman') {
    const chance = isEggman ? 0.85 : isMetal ? 0.78 : 0.62;
    if (Math.random() <= chance) {
      ls.sabotagedTurns = 3;
      ls.garrison = Math.max(80, Math.round(ls.garrison * 0.72));
      const loot = 160 + Math.round(Math.random() * 140);
      s.rings += loot;
      s.intel += 20;
      if (ls.faction === 'gun') s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 15);
      sfx.battle(true);
      addToast(s, 'success', { ru: 'Диверсия удалась!', en: 'Sabotage Success!' }, { ru: `-28% DEF, +${loot}R, +20 Intel`, en: `-28% DEF, +${loot}R, +20 Intel` }, def.id);
    } else {
      u.hp = Math.max(35, u.hp - 18);
      sfx.alert();
      addToast(s, 'warn', { ru: 'Диверсия сорвана', en: 'Sabotage Foiled' }, { ru: '-18 HP', en: '-18 HP' });
    }
  } else if (action === 'explore') {
    ls.explored = true;
    const rings = 130 + Math.round(Math.random() * 150);
    const scrap = 100 + Math.round(Math.random() * 120);
    const sci = isEggman ? 45 : 22;
    s.rings += rings;
    s.scrap += scrap;
    s.science += sci;
    s.intel += 14;
    u.xp += 1;
    // Check if player stumbled straight onto a hidden Emerald!
    const hidden = Object.values(s.emeralds).find((e) => e.holder.type === 'hidden' && e.holder.locationId === def.id);
    if (hidden) {
      hidden.knownToEggman = true;
      hidden.suspectedLocationId = def.id;
      hidden.holder = { type: 'eggmobile' };
      s.totalEmeraldsCaptured += 1;
      s.pendingEmerald = { emeraldId: hidden.id, sourceLocationId: def.id, isFirstTime: !s.firstEmeraldStored };
      if (!s.seenEvents.includes('first_emerald')) pushEvent(s, makeCoreEvent('first_emerald'), true);
      sfx.emerald();
      addToast(s, 'emerald', { ru: 'НЕВЕРОЯТНАЯ НАХОДКА!', en: 'STUMBLED ON AN EMERALD!' }, hidden.name, def.id);
      return s;
    }
    sfx.ring();
    addToast(s, 'info', { ru: `Осмотр: ${def.name.ru}`, en: `Survey: ${def.name.en}` }, { ru: `+${rings}R, +${scrap}S, +${sci} SCI`, en: `+${rings}R, +${scrap}S, +${sci} SCI` }, def.id);
  } else if (action === 'investigate') {
    const m = s.mysteries.find((x) => !x.resolved && x.locationId === def.id);
    if (m) {
      m.resolved = true;
      s.mysteries = s.mysteries.filter((x) => !x.resolved);
      const hadSol = s.discoveredSolEmeralds;
      const hadME = s.discoveredMasterEmerald;
      const scene = buildMysteryResolution(s, m, isEggman || isMetal);
      pushEvent(s, scene, false);
      if (s.pendingEmerald) {
        sfx.emerald();
        if (!s.seenEvents.includes('first_emerald')) pushEvent(s, makeCoreEvent('first_emerald'), true);
      } else if (!hadSol && s.discoveredSolEmeralds) {
        sfx.emerald();
        pushEvent(s, makeCoreEvent('sol_emerald_first'), true);
      } else if (!hadME && s.discoveredMasterEmerald) {
        sfx.emerald();
        pushEvent(s, makeCoreEvent('master_emerald_stolen'), true);
      } else {
        sfx.scan();
      }
      u.xp += 3;
    }
  }

  updateVisibility(s);
  return s;
}

export function assignEmerald(
  state: GameState,
  emeraldId: EmeraldId,
  target: { type: 'deathegg' } | { type: 'eggmobile' } | { type: 'location'; locationId: string },
  forceOverload = false,
): GameState {
  const s = clone(state);
  const em = s.emeralds[emeraldId];
  if (!em) return s;

  if (target.type === 'deathegg') {
    const currentInDe = getDeathEggEmeralds(s).filter((e) => e.id !== emeraldId);
    const cap = DEATH_EGG_PHASES[s.deathEgg.phase - 1].emeraldCapacity;

    // Before discovering overload, player doesn't know about the cap — dropping a 2nd Emerald triggers the surprise!
    const willOverload = currentInDe.length + 1 > cap;
    if (willOverload && s.deathEgg.discoveredOverload && !forceOverload) return s;

    if (willOverload) {
      // === SURPRISE SONIC X OVERLOAD & TOTAL BLACKOUT! ===
      const lost: EmeraldId[] = [emeraldId];
      if (currentInDe.length > 0 && Math.random() < 0.7) {
        lost.push(currentInDe[currentInDe.length - 1].id);
      }
      const surfacePool = LOCATIONS.filter((l) => l.kind === 'land' && s.locations[l.id].faction !== 'eggman');
      for (const lid of lost) {
        const le = s.emeralds[lid];
        if (Math.random() < 0.45) {
          const mId = uid('sp');
          le.holder = { type: 'mystery', mysteryId: mId, locationId: 'ark' };
          le.knownToEggman = true;
          le.suspectedLocationId = 'ark';
          s.mysteries.push({
            id: mId,
            eventKey: 'mys_space',
            kind: 'space_drift',
            title: { ru: 'Изумруд дрейфует в космосе!', en: 'Emerald Drifting in Space!' },
            clue: { ru: `${le.name.ru} выброшен на орбиту у Колонии ARK!`, en: `${le.name.en} was blown into orbit near ARK!` },
            locationId: 'ark',
            publicVisible: true,
            turnsLeft: 6,
            maxTurns: 6,
            emeraldId: lid,
            urgent: true,
            accent: le.color,
          });
        } else {
          const dest = surfacePool[Math.floor(Math.random() * surfacePool.length)] ?? LOC_MAP.sandopolis;
          le.holder = { type: 'hidden', locationId: dest.id };
          le.knownToEggman = false;
          le.suspectedLocationId = null;
        }
      }

      s.deathEgg.discoveredOverload = true;
      s.deathEgg.stability = 15;
      s.deathEgg.faultActive = true;
      s.blackout = {
        active: true,
        cause: {
          ru: 'НЕКОНТРОЛИРУЕМЫЙ РЕЗОНАНС! Два Изумруда вплотную взорвали незакалиброванный реактор Яйца Смерти!',
          en: 'RUNAWAY RESONANCE! Two Emeralds in close proximity ruptured the Death Egg’s uncalibrated reactor!',
        },
        nodesFixed: [false, false, false],
        lostEmeralds: lost,
      };
      s.pendingEmerald = null;
      s.firstEmeraldStored = true;
      s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 22);
      s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 22);

      triggerPillarOfLight(
        s,
        'death_egg',
        'overload_discovery',
        { ru: 'Ослепительный взрыв на орбите! Яйцо Смерти погрузилось в БЛЭКАУТ!', en: 'A blinding surge erupted in orbit! The Death Egg plunged into TOTAL BLACKOUT!' },
      );
      sfx.blackout();
      updateVisibility(s);
      return s;
    }

    em.holder = { type: 'deathegg' };
    em.suspectedLocationId = 'death_egg';
  } else if (target.type === 'eggmobile') {
    em.holder = { type: 'eggmobile' };
    const eggman = s.units.find((x) => x.kind === 'eggman');
    em.suspectedLocationId = eggman?.locationId ?? 'metropolis';
  } else if (target.type === 'location') {
    const ls = s.locations[target.locationId];
    if (!ls || ls.faction !== 'eggman' || !ls.buildings.includes('generator')) return s;
    const occupied = Object.values(s.emeralds).some((e) => e.id !== emeraldId && e.holder.type === 'location' && e.holder.locationId === target.locationId);
    if (occupied) return s;
    em.holder = { type: 'location', locationId: target.locationId };
    em.suspectedLocationId = target.locationId;
  }

  s.pendingEmerald = null;
  s.firstEmeraldStored = true;
  sfx.emerald();
  checkProgressionAndEndings(s);
  return s;
}

/** Cross-realm containment incident: Sol Emeralds, Chaos Emeralds & the Master Emerald do NOT like each other. */
function triggerGemInterference(s: GameState, cause: string) {
  s.chaosFlashKey += 1;
  sfx.pillarOfLight();
  const chaosVault = getDeathEggEmeralds(s);
  const solVault = getOwnedSolEmeralds(s);
  const masterHere = s.masterEmerald?.holder.type === 'deathegg';
  let effect: BiText;
  const roll = Math.random();

  if (roll < 0.42 && chaosVault.length > 0) {
    // One Chaos Emerald gets thrown into the Eggmobile while the reactor arcs!
    const victim = chaosVault[Math.floor(Math.random() * chaosVault.length)];
    victim.holder = { type: 'eggmobile' };
    s.deathEgg.stability = Math.max(6, s.deathEgg.stability - 32);
    s.deathEgg.discoveredOverload = true;
    s.deathEgg.faultActive = true;
    effect = {
      ru: `${victim.name.ru} выброшен из ячейки прямо в Эггмобиль! Стабильность -32, реактор повреждён!`,
      en: `The ${victim.name.en} was thrown clean out of its cradle straight into your Eggmobile! Stability -32, reactor damaged!`,
    };
  } else if (roll < 0.78) {
    //时空 (Chrono) shear: a Sol Emerald rips loose into a dimensional rift!
    const victim = solVault[0];
    if (victim) {
      const loc = LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)];
      victim.holder = { type: 'location', locationId: loc.id };
      s.mysteries.push({
        id: uid('rift'),
        eventKey: 'mys_rift',
        kind: 'sol_rift',
        title: { ru: 'КВАДРАТНЫЙ РАЗЛОМ!', en: 'SQUARE RIFT!' },
        clue: { ru: `Сол-Изумруд выброшен в ${loc.name.ru}!`, en: `A Sol Emerald was flung into ${loc.name.en}!` },
        locationId: loc.id,
        publicVisible: true,
        turnsLeft: 6,
        maxTurns: 6,
        solEmeraldId: victim.id,
        urgent: true,
        accent: '#fb923c',
      });
      effect = {
        ru: `Пространство над ${loc.name.ru} разорвалось! ${victim.name.ru} выпал в наш мир!`,
        en: `Space ripped open above ${loc.name.en}! The ${victim.name.en} fell into this world!`,
      };
    } else {
      s.rings = Math.max(0, s.rings - 340);
      effect = { ru: 'Вспышка выжгла 340 Колец из казны!', en: 'The flash vaporized 340 Rings from the treasury!' };
    }
  } else {
    // Master Emerald gravitational shockwave: all units damaged, science gained
    for (const u of s.units) u.hp = Math.max(25, u.hp - 22);
    s.science += 180;
    effect = masterHere
      ? { ru: 'Гравитация Мастер-Изумруда сжала мостик! Все отряды -22 HP, но мы получили +180 Науки!', en: 'The Master Emerald’s gravity crushed the bridge! All units -22 HP, but +180 Science!' }
      : { ru: 'Фантомный импульс сжал мостик! Все отряды -22 HP, +180 Науки.', en: 'A phantom shockwave compressed the bridge! All units -22 HP, +180 Science.' };
  }

  s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 14);
  s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 12);
  addLog(s, 'emerald', { ru: `МЕЖИЗМЕРНЫЙ РЕЗОНАНС: ${cause}. ${effect.ru}`, en: `CROSS-REALM RESONANCE: ${cause}. ${effect.en}` });
  pushEvent(
    s,
    {
      id: `gem_interference_${uid()}`,
      tag: { ru: 'ЧТО?!.. ЧТО ТОЛЬКО ЧТО ПРОИЗОШЛО?!', en: 'WHAT?!.. WHAT JUST HAPPENED?!' },
      tone: 'white',
      title: { ru: 'НЕВОЗМОЖНЫЙ РЕЗОНАНС!!', en: 'IMPOSSIBLE RESONANCE!!' },
      lines: [
        {
          speaker: 'cubot',
          speakerName: { ru: 'Кьюбот', en: 'Cubot' },
          expression: 'alert',
          text: { ru: 'БОСС!!! ПОЧЕМУ КВАДРАТНЫЙ КАМЕНЬ ГУДИТ КАК КРУГЛЫЙ?! И ПОЧЕМУ ПОЛ МОСТИКА СЕГОДНЯ СВЕРХУ?!', en: 'BOSS!!! WHY IS THE SQUARE GEM HUMMING LIKE THE ROUND ONES?! AND WHY IS THE FLOOR ABOVE US TODAY?!' },
        },
        {
          speaker: 'sage',
          speakerName: { ru: 'Сэйдж', en: 'Sage' },
          expression: 'alert',
          text: {
            ru: `${cause} — они NEVER должны были резонировать. ${effect.ru}`,
            en: `${cause} — they should NEVER have resonated. ${effect.en}`,
          },
        },
        {
          speaker: 'eggman',
          speakerName: { ru: 'Д-р Эггман', en: 'Dr. Eggman' },
          expression: 'angry',
          text: { ru: '...ХМ. Н-ну хорошо. Это не поломка. Это НОВАЯ ФИЗИКА, которую я контролирую! О-хо-хо...', en: '...Hm. W-well, fine. This is not a malfunction. This is NEW PHYSICS that I control! O-ho-ho...' },
        },
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: '«Я это задумал!»', en: '“I meant to do that!”' }, tone: 'emerald' }],
    },
    false,
    true, // Cross-realm shockwave interrupts EVERYTHING — it cannot wait in the queue!
  );
}

/** Move Sol Emeralds and the Master Emerald exactly like Chaos Emeralds — but cross-realm storage is DANGEROUS. */
export function assignSpecialGem(
  state: GameState,
  kind: 'sol' | 'master',
  solId: SolEmeraldId | null,
  target: { type: 'deathegg' } | { type: 'eggmobile' } | { type: 'location'; locationId: string },
): GameState {
  const s = clone(state);
  if (kind === 'master') {
    if (target.type === 'deathegg') s.masterEmerald.holder = { type: 'deathegg' };
    else if (target.type === 'eggmobile') s.masterEmerald.holder = { type: 'eggmobile' };
    else {
      if (!s.locations[target.locationId] || s.locations[target.locationId].faction !== 'eggman') return s;
      s.masterEmerald.holder = { type: 'location', locationId: target.locationId };
    }
    s.discoveredMasterEmerald = true;
  } else {
    if (!solId || !s.solEmeralds[solId]) return s;
    if (target.type === 'deathegg') s.solEmeralds[solId].holder = { type: 'deathegg' };
    else if (target.type === 'eggmobile') s.solEmeralds[solId].holder = { type: 'eggmobile' };
    else {
      if (!s.locations[target.locationId] || s.locations[target.locationId].faction !== 'eggman') return s;
      s.solEmeralds[solId].holder = { type: 'location', locationId: target.locationId };
    }
    s.discoveredSolEmeralds = true;
  }

  // Interference check: mixing realms in one vault/pocket triggers a wild dimensional incident!
  const otherCount = getDeathEggEmeralds(s).length + getOwnedSolEmeralds(s).length + (s.masterEmerald?.holder.type === 'deathegg' ? 2 : 0);
  const eggmobileMix =
    getEggmobileEmeralds(s).length > 0 &&
    ((kind === 'sol' && s.masterEmerald?.holder.type === 'eggmobile') || (kind === 'master' && Object.values(s.solEmeralds).some((x) => x.holder.type === 'eggmobile')));
  const risky = (target.type === 'deathegg' && otherCount >= 2) || (target.type === 'eggmobile' && eggmobileMix);
  if (risky && Math.random() < 0.82) {
    triggerGemInterference(
      s,
      kind === 'master'
        ? 'Мастер-Изумруд оказался рядом с Изумрудами Хаоса/Сол'
        : `${solId ? s.solEmeralds[solId].name.ru : 'Sol Emerald'} resonance cascade`,
    );
  }

  sfx.emerald();
  updateVisibility(s);
  return s;
}

export function repairBlackoutNode(state: GameState, nodeIndex: 0 | 1 | 2, freeViaMinigame = false): GameState {
  const s = clone(state);
  if (!s.blackout.active || s.blackout.nodesFixed[nodeIndex]) return s;
  if (!freeViaMinigame) {
    const eggmanAtDe = s.units.some((u) => u.kind === 'eggman' && u.locationId === 'death_egg' && !u.targetLocationId);
    const scrapCost = eggmanAtDe ? 60 : 120;
    const ringCost = eggmanAtDe ? 80 : 150;
    s.scrap = Math.max(0, s.scrap - scrapCost);
    s.rings = Math.max(0, s.rings - ringCost);
  }
  s.blackout.nodesFixed[nodeIndex] = true;
  sfx.powerRestore();

  if (s.blackout.nodesFixed.every(Boolean)) {
    s.blackout.active = false;
    s.blackout.lostEmeralds = [];
    s.deathEgg.stability = 55;
    s.deathEgg.faultActive = false;
    addToast(s, 'success', { ru: 'ПИТАНИЕ ВОССТАНОВЛЕНО!', en: 'POWER RESTORED!' }, { ru: 'Теперь в Лаборатории открылись Демпферы Хаоса!', en: 'Chaos Dampeners are now unlocked in the Lab!' }, 'death_egg');
    updateVisibility(s);
  }
  return s;
}

export function recallEggmanToDeathEgg(state: GameState): GameState {
  const s = clone(state);
  const eggman = s.units.find((u) => u.kind === 'eggman');
  if (!eggman) return s;
  eggman.locationId = 'death_egg';
  eggman.targetLocationId = null;
  eggman.fromLocationId = null;
  eggman.eta = 0;
  eggman.actedThisTurn = true;
  sfx.dispatch();
  return s;
}

// === ACTIVE GAMEPLAY GADGETS ===
export function craftFakeEmerald(state: GameState): GameState {
  const s = clone(state);
  if (!s.researchedTechs.includes('fake_emerald')) return s;
  if (s.rings < FAKE_EMERALD_COST.rings || s.scrap < FAKE_EMERALD_COST.scrap || s.science < FAKE_EMERALD_COST.science) return s;
  s.rings -= FAKE_EMERALD_COST.rings;
  s.scrap -= FAKE_EMERALD_COST.scrap;
  s.science -= FAKE_EMERALD_COST.science;
  s.fakeEmeraldsStock += 1;
  sfx.ring();
  return s;
}

export function plantFakeEmerald(state: GameState, locationId: string): GameState {
  const s = clone(state);
  if (s.fakeEmeraldsStock <= 0 || s.decoyLocations.includes(locationId)) return s;
  s.fakeEmeraldsStock -= 1;
  s.decoyLocations.push(locationId);
  sfx.click();
  addToast(s, 'emerald', { ru: 'Приманка заложена!', en: 'Fake Emerald Planted!' }, { ru: `Враги примут её за настоящий Изумруд в ${LOC_MAP[locationId].name.ru}!`, en: `Rivals will rush to steal it in ${LOC_MAP[locationId].name.en}!` }, locationId);
  return s;
}

export function deployCloak(state: GameState, locationId: string): GameState {
  const s = clone(state);
  if (!s.researchedTechs.includes('cloaking_field') || s.locations[locationId]?.faction !== 'eggman') return s;
  if (s.rings < 260 || s.intel < 15) return s;
  s.rings -= 260;
  s.intel -= 15;
  s.cloakedLocations[locationId] = 4;
  sfx.scan();
  addToast(s, 'info', { ru: 'Купол маскировки активен!', en: 'Sector Cloaked!' }, { ru: `${LOC_MAP[locationId].name.ru} скрыт от рейдов на 4 хода.`, en: `${LOC_MAP[locationId].name.en} hidden from raids for 4T.` }, locationId);
  return s;
}

export function fireCyberEmp(state: GameState, locationId: string): GameState {
  const s = clone(state);
  if (!s.researchedTechs.includes('cyber_emp') || s.locations[locationId]?.faction === 'eggman') return s;
  if (s.rings < 300 || s.intel < 20) return s;
  s.rings -= 300;
  s.intel -= 20;
  s.empLocations[locationId] = 3;
  if (s.locations[locationId].faction === 'gun') {
    s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 12);
    s.rivalProgress.gunFortressShip = Math.max(0, s.rivalProgress.gunFortressShip - 10);
  }
  sfx.battle(true);
  addToast(s, 'warn', { ru: 'КИБЕР-ЭМИ ПОПАДАНИЕ!', en: 'CYBER-EMP HIT!' }, { ru: `${LOC_MAP[locationId].name.ru}: -40% DEF, 0 регенерации (3 х.)`, en: `${LOC_MAP[locationId].name.en}: -40% DEF, 0 regen (3T)` }, locationId);
  return s;
}

export function warpEggman(state: GameState, destId: string): GameState {
  const s = clone(state);
  if (!s.researchedTechs.includes('warp_topaz') || s.warpCooldown > 0) return s;
  const eg = s.units.find((u) => u.kind === 'eggman');
  if (!eg || eg.disabledTurns > 0) return s;
  eg.locationId = destId;
  eg.fromLocationId = null;
  eg.targetLocationId = null;
  eg.eta = 0;
  s.warpCooldown = 4;
  for (const e of getEggmobileEmeralds(s)) e.suspectedLocationId = destId;
  sfx.emerald();
  addToast(s, 'emerald', { ru: 'ВАРП-ТОПАЗ: ТЕЛЕПОРТ!', en: 'WARP TOPAZ: TELEPORT!' }, LOC_MAP[destId].name, destId);
  updateVisibility(s);
  return s;
}

// === FACTORY & INFRASTRUCTURE ===
export function queueBadnik(state: GameState, badnikId: BadnikId, qty: number): GameState {
  const s = clone(state);
  const b = BADNIKS[badnikId];
  if (!b || qty <= 0) return s;
  if (b.reqTech && !s.researchedTechs.includes(b.reqTech)) return s;
  const actual = Math.min(
    qty,
    Math.floor(s.assemblyLeft / b.assembly),
    b.rings > 0 ? Math.floor(s.rings / b.rings) : 99999,
    b.scrap > 0 ? Math.floor(s.scrap / b.scrap) : 99999,
  );
  if (actual <= 0) return s;
  s.assemblyLeft -= actual * b.assembly;
  s.rings -= actual * b.rings;
  s.scrap -= actual * b.scrap;
  s.reserve[badnikId] = (s.reserve[badnikId] ?? 0) + actual;
  sfx.click();
  return s;
}

export function getMaxArmies(state: GameState): number {
  return state.researchedTechs.includes('egg_fleet_dock') ? 8 : 6;
}

export function createArmy(state: GameState, locationId: string, roster: BadnikRoster, autoAssault = true): GameState {
  const s = clone(state);
  const ls = s.locations[locationId];
  if (!ls || ls.faction !== 'eggman') return s;
  const armyCount = s.units.filter((u) => u.kind === 'army').length;
  if (armyCount >= getMaxArmies(s)) return s;
  const names = [
    { ru: 'Корпус «Бета»', en: 'Corps Beta' },
    { ru: 'Корпус «Гамма»', en: 'Corps Gamma' },
    { ru: 'Корпус «Дельта»', en: 'Corps Delta' },
    { ru: 'Корпус «Омега»', en: 'Corps Omega' },
    { ru: 'Корпус «Зета»', en: 'Corps Zeta' },
    { ru: 'Корпус «Сигма»', en: 'Corps Sigma' },
    { ru: 'Корпус «Титан»', en: 'Corps Titan' },
    { ru: 'Корпус «Нова»', en: 'Corps Nova' },
  ];
  const cleanRoster: BadnikRoster = {};
  let moved = 0;
  for (const [bid, cnt] of Object.entries(roster) as [BadnikId, number][]) {
    if (!cnt || cnt <= 0) continue;
    const take = Math.min(s.reserve[bid] ?? 0, cnt);
    if (take > 0) {
      s.reserve[bid] = (s.reserve[bid] ?? 0) - take;
      cleanRoster[bid] = take;
      moved += take;
    }
  }
  if (moved <= 0) return s;
  s.units.push({
    id: uid('army'),
    kind: 'army',
    name: names[armyCount % names.length],
    locationId,
    fromLocationId: null,
    targetLocationId: null,
    eta: 0,
    totalTravel: 0,
    actedThisTurn: false,
    hp: 100,
    xp: 0,
    roster: cleanRoster,
    commandActive: false,
    disabledTurns: 0,
    autoAssault,
    interceptRivalId: null,
  });
  sfx.dispatch();
  addToast(s, 'success', { ru: 'Корпус сформирован', en: 'Army Deployed' }, LOC_MAP[locationId].name, locationId);
  return s;
}

export function reinforceAllToUnit(state: GameState, unitId: string): GameState {
  const s = clone(state);
  const u = s.units.find((x) => x.id === unitId);
  if (!u) return s;
  let moved = 0;
  for (const [bid, cnt] of Object.entries(s.reserve) as [BadnikId, number][]) {
    if (!cnt) continue;
    u.roster[bid] = (u.roster[bid] ?? 0) + cnt;
    s.reserve[bid] = 0;
    moved += cnt;
  }
  if (moved > 0) sfx.dispatch();
  return s;
}

export function buildEggCarrier(state: GameState): GameState {
  const s = clone(state);
  if (s.eggCarrierBuilt || !s.researchedTechs.includes('egg_carrier_frame')) return s;
  if (s.rings < EGG_CARRIER_COST.rings || s.scrap < EGG_CARRIER_COST.scrap) return s;
  s.rings -= EGG_CARRIER_COST.rings;
  s.scrap -= EGG_CARRIER_COST.scrap;
  s.eggCarrierBuilt = true;
  const home = s.locations.metropolis.faction === 'eggman' ? 'metropolis' : 'death_egg';
  s.units.push({
    id: 'egg_carrier',
    kind: 'egg_carrier',
    name: { ru: 'Яйценосец', en: 'Egg Carrier' },
    locationId: home,
    fromLocationId: null,
    targetLocationId: null,
    eta: 0,
    totalTravel: 0,
    actedThisTurn: false,
    hp: 100,
    xp: 0,
    roster: { eggpawn: 20, buzzbomber: 15 },
    commandActive: false,
    disabledTurns: 0,
    autoAssault: true,
    interceptRivalId: null,
  });
  sfx.emerald();
  addToast(s, 'success', { ru: 'EGG CARRIER ПОСТРОЕН!', en: 'EGG CARRIER LAUNCHED!' }, LOC_MAP[home].name, home);
  return s;
}

export function reinforceGarrison(state: GameState, locationId: string): GameState {
  const s = clone(state);
  const ls = s.locations[locationId];
  if (!ls || ls.faction !== 'eggman' || s.rings < 200 || s.scrap < 180) return s;
  s.rings -= 200;
  s.scrap -= 180;
  ls.garrison += 170;
  sfx.click();
  return s;
}

export function constructBuilding(state: GameState, locationId: string, buildingId: BuildingId): GameState {
  const s = clone(state);
  const def = LOC_MAP[locationId];
  const ls = s.locations[locationId];
  const b = BUILDINGS[buildingId];
  if (!def || !ls || !b || ls.faction !== 'eggman') return s;
  if (ls.buildings.length >= def.maxBuildings) return s;
  if (ls.buildings.filter((x) => x === buildingId).length >= b.maxPerLoc) return s;
  if (s.rings < b.rings || s.scrap < b.scrap) return s;
  s.rings -= b.rings;
  s.scrap -= b.scrap;
  ls.buildings.push(buildingId);
  if (b.defenseBonus) ls.garrison += b.defenseBonus;
  if (b.assemblyBonus) s.assemblyLeft += Math.round(b.assemblyBonus * 0.5);
  sfx.ring();
  updateVisibility(s);
  return s;
}

export function researchTech(state: GameState, techId: TechId): GameState {
  const s = clone(state);
  const tech = TECHS[techId];
  if (!tech || s.researchedTechs.includes(techId)) return s;
  if (tech.hiddenUntilOverload && !s.deathEgg.discoveredOverload) return s;
  if (tech.reqTech && !s.researchedTechs.includes(tech.reqTech)) return s;
  if (tech.reqArtifact && !s.artifacts.includes(tech.reqArtifact)) return s;
  if (s.science < tech.science || s.rings < tech.rings) return s;
  s.science -= tech.science;
  s.rings -= tech.rings;
  s.researchedTechs.push(techId);

  if (techId === 'metal_sonic_project') {
    s.units.push({
      id: 'metal_sonic',
      kind: 'metal_sonic',
      name: { ru: 'Метал Соник', en: 'Metal Sonic' },
      locationId: 'death_egg',
      fromLocationId: null,
      targetLocationId: null,
      eta: 0,
      totalTravel: 0,
      actedThisTurn: false,
      hp: 100,
      xp: 0,
      roster: {},
      commandActive: false,
      disabledTurns: 0,
      autoAssault: true,
      interceptRivalId: null,
    });
    pushEvent(s, makeCoreEvent('metal_unlocked'), true);
  } else if (techId === 'sage_protocol') {
    s.sageDeployed = true;
    s.units.push({
      id: 'sage',
      kind: 'sage',
      name: { ru: 'Сэйдж', en: 'Sage' },
      locationId: 'death_egg',
      fromLocationId: null,
      targetLocationId: null,
      eta: 0,
      totalTravel: 0,
      actedThisTurn: false,
      hp: 100,
      xp: 0,
      roster: {},
      commandActive: false,
      disabledTurns: 0,
      autoAssault: false,
      interceptRivalId: null,
    });
    pushEvent(s, makeCoreEvent('sage_unlocked'), true);
  } else if (techId === 'fake_emerald') {
    s.fakeEmeraldsStock += 1;
  }
  sfx.emerald();
  addToast(s, 'success', { ru: `Изучено: ${tech.name.ru}`, en: `Researched: ${tech.name.en}` }, tech.effectShort);
  updateVisibility(s);
  return s;
}

export function upgradeDeathEgg(state: GameState): GameState {
  const s = clone(state);
  if (s.blackout.active || s.deathEgg.phase >= 5) return s;
  const next = DEATH_EGG_PHASES[s.deathEgg.phase];
  if (next.reqTech && !s.researchedTechs.includes(next.reqTech)) return s;
  if (s.rings < next.rings || s.scrap < next.scrap) return s;
  s.rings -= next.rings;
  s.scrap -= next.scrap;
  s.deathEgg.phase += 1;
  s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 20);
  sfx.emerald();
  addToast(s, 'success', next.name, next.unlockNote, 'death_egg');
  checkProgressionAndEndings(s);
  return s;
}

export function recalibrateDeathEgg(state: GameState): GameState {
  const s = clone(state);
  if (s.blackout.active || s.rings < 220 || s.scrap < 140) return s;
  s.rings -= 220;
  s.scrap -= 140;
  s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 28);
  s.deathEgg.faultActive = false;
  sfx.powerRestore();
  return s;
}

export function installDampener(state: GameState): GameState {
  const s = clone(state);
  if (s.blackout.active || s.deathEgg.dampeners >= 5) return s;
  const r = 450 + s.deathEgg.dampeners * 250;
  const sc = 350 + s.deathEgg.dampeners * 200;
  if (s.rings < r || s.scrap < sc) return s;
  s.rings -= r;
  s.scrap -= sc;
  s.deathEgg.dampeners += 1;
  s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 12);
  sfx.ring();
  return s;
}

export function fireOrbitalStrike(state: GameState, targetLocationId: string): GameState {
  const s = clone(state);
  if (s.blackout.active || s.deathEgg.phase < 3 || s.deathEgg.orbitalStrikeCooldown > 0) return s;
  const ls = s.locations[targetLocationId];
  const def = LOC_MAP[targetLocationId];
  if (!ls || !def || ls.faction === 'eggman') return s;
  const hasAmp = s.researchedTechs.includes('eclipse_amplifier');
  ls.garrison = Math.max(35, Math.round(ls.garrison * (hasAmp ? 0.25 : 0.42)));
  ls.sabotagedTurns = Math.max(ls.sabotagedTurns, 2);
  for (const r of Object.values(s.rivals)) {
    if (r.active && r.locationId === targetLocationId && !r.targetLocationId) {
      r.cooldown = Math.max(r.cooldown, hasAmp ? 5 : 4);
      r.spotted = true;
    }
  }
  s.deathEgg.orbitalStrikeCooldown = hasAmp ? 2 : 4;
  s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 15);
  s.pillars.push({ id: uid('strike'), u: def.u, v: def.v, altitude: def.altitude, label: def.name, createdAt: Date.now(), durationMs: 4200 });
  sfx.battle(true);
  const pctDrop = hasAmp ? 75 : 58;
  addToast(s, 'danger', { ru: 'ОРБИТАЛЬНЫЙ УДАР!', en: 'ORBITAL STRIKE!' }, { ru: `Оборона ${def.name.ru} снижена на ${pctDrop}%!`, en: `${def.name.en} defenses reduced by ${pctDrop}%!` }, targetLocationId);
  return s;
}

export function fireVictoryBeam(state: GameState): GameState {
  const s = clone(state);
  const chaosOk = getDeathEggEmeralds(s).length >= 5;
  const solOk = getOwnedSolEmeralds(s).length >= 5;
  if (s.blackout.active || s.deathEgg.phase < 5 || (!chaosOk && !solOk)) return s;
  s.chaosFlashKey += 1;
  sfx.pillarOfLight();
  s.ending = 'chaos_sovereignty';
  return s;
}

export function placateShadow(state: GameState): GameState {
  const s = clone(state);
  if (s.rings < 260 || s.intel < 20) return s;
  s.rings -= 260;
  s.intel -= 20;
  s.rivalProgress.shadowPlacation = Math.min(100, s.rivalProgress.shadowPlacation + 24);
  sfx.click();
  addToast(s, 'success', { ru: 'Шедоу умиротворён', en: 'Shadow Placated' }, { ru: '+24% лояльности Шедоу.', en: '+24% Shadow placation.' });
  return s;
}

export function bribeRouge(state: GameState): GameState {
  const s = clone(state);
  if (s.rings < 380 || s.intel < 20) return s;
  s.rings -= 380;
  s.intel -= 20;
  s.rivalProgress.rougeTrust = Math.min(100, s.rivalProgress.rougeTrust + 20);
  const unknown = Object.values(s.emeralds).find((e) => !e.knownToEggman && !isEmeraldOwnedByEggman(e));
  if (unknown) {
    unknown.knownToEggman = true;
    let locId = 'prison_island';
    if (unknown.holder.type === 'hidden' || unknown.holder.type === 'gun_vault' || unknown.holder.type === 'mystery') {
      locId = unknown.holder.locationId;
    } else if (unknown.holder.type === 'rival') {
      locId = s.rivals[unknown.holder.actorId].locationId;
      s.rivals[unknown.holder.actorId].spotted = true;
      s.rivals[unknown.holder.actorId].spottedTurns = 4;
    }
    unknown.suspectedLocationId = locId;
    sfx.emerald();
    addToast(
      s,
      'emerald',
      { ru: 'Шёпот Руж', en: 'Tip from Rouge' },
      { ru: `«Проверь район ${LOC_MAP[locId].name.ru}, дорогуша... там кое-что блестит.»`, en: `“Check around ${LOC_MAP[locId].name.en}, darling... something shiny awaits.”` },
      locId,
    );
  } else {
    s.intel += 45;
    sfx.ring();
    addToast(s, 'info', { ru: 'Досье Руж', en: 'Rouge Dossier' }, { ru: 'Все Изумруды уже отслежены (+45 Intel).', en: 'All Emeralds tracked (+45 Intel).' });
  }
  return s;
}

export function bribeChaotix(state: GameState): GameState {
  const s = clone(state);
  if (s.rings < 320) return s;
  s.rings -= 320;
  s.rivals.vector.bribedTurns = 5;
  s.rivals.espio.bribedTurns = 5;
  sfx.ring();
  addToast(s, 'success', { ru: 'Хаотикс оплатили аренду!', en: 'Chaotix Rent Paid!' }, { ru: 'Вектор и Эспио не трогают вас 5 ходов.', en: 'Vector & Espio stay off your back for 5T.' });
  return s;
}

function checkProgressionAndEndings(s: GameState) {
  const eco = computeEconomy(s);
  if (s.act === 1 && (s.turn >= 6 || eco.emeraldOwnedCount >= 1 || eco.ownedCount >= 6)) {
    s.act = 2;
    pushEvent(s, makeCoreEvent('act2_gun_shadow'), true);
  }
  if (s.act === 2 && (s.turn >= 16 || eco.emeraldOwnedCount >= 4 || s.deathEgg.phase >= 4 || eco.ownedCount >= 16)) {
    s.act = 3;
    pushEvent(s, makeCoreEvent('act3_ascendant'), true);
  }

  const pct = eco.ownedCount / Math.max(1, eco.surfaceTotal);
  if (pct >= 0.6 && s.locations.central_city.faction === 'eggman' && !s.rivals.gun_fortress_ship.active) {
    s.ending = 'iron_hegemony';
  }
  if (eco.ownedCount === 0 && s.turn > 2) {
    s.ending = 'defeat';
  }
}

function runALifeTurn(s: GameState) {
  const diff = s.difficulty === 'genius' ? 0.8 : s.difficulty === 'madman' ? 1.3 : 1.0;

  // 1. G.U.N. real garrison regeneration & pushback!
  let gunCityCount = 0;
  for (const def of LOCATIONS) {
    const ls = s.locations[def.id];
    if (ls.faction === 'gun') {
      gunCityCount++;
      if ((s.empLocations[def.id] ?? 0) === 0 && ls.garrison < def.baseDefense * 1.25) {
        ls.garrison = Math.min(Math.round(def.baseDefense * 1.45), ls.garrison + Math.round(26 * diff));
      }
    }
  }

  // Natural Shadow disposition drift
  s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - (s.turn % 2 === 0 ? 2 : 1));
  if (s.rivals.shadow.carryingEmeraldId) s.rivalProgress.shadowWarpLevel = Math.min(3, s.turn >= 12 ? 3 : 2);
  s.rivalProgress.gunVendetta = Math.max(0, s.rivalProgress.gunVendetta - 3);
  s.rivalProgress.heroesVendetta = Math.max(0, s.rivalProgress.heroesVendetta - 3);
  if (s.masterEmerald.holder.type !== 'deathegg') {
    s.rivalProgress.knucklesVendetta = Math.max(0, s.rivalProgress.knucklesVendetta - 5);
  }

  // NEW RIVAL UNITS: G.U.N. Hunter-Unit & the rogue Emerald bounty hunter enter the board!
  if (!s.rivals.gun_hunter.active && s.turn >= 5 && (s.rivalProgress.gunAlert > 25 || gunCityCount > 4)) {
    s.rivals.gun_hunter.active = true;
    s.rivals.gun_hunter.locationId = 'central_city';
    s.rivals.gun_hunter.spotted = true;
    s.rivals.gun_hunter.spottedTurns = 3;
    addToast(s, 'danger', { ru: 'НОВЫЙ ЮНИТ G.U.N.: «ОХОТНИК»!', en: 'NEW G.U.N. UNIT: HUNTER!' }, { ru: 'Орбитальный истребитель бадников вышел на поле.', en: 'An orbital Badnik-hunter took the field.' }, 'central_city');
  }
  if (!s.rivals.dark_rogue.active && s.turn >= 7 && (s.discoveredSolEmeralds || getOwnedEmeralds(s).length >= 2)) {
    s.rivals.dark_rogue.active = true;
    s.rivals.dark_rogue.locationId = 'casinopolis';
    s.rivals.dark_rogue.spotted = true;
    s.rivals.dark_rogue.spottedTurns = 3;
    addToast(s, 'warn', { ru: 'ТЁМНАЯ РЫСЬ ВЫШЛА НА ОХОТУ!', en: 'DARK ROGUE IS HUNTING!' }, { ru: 'Наёмница охотится за вашими Изумрудами.', en: 'A hired gun is after your Emeralds.' }, 'casinopolis');
  }

  // THE DEATH EGG ITSELF BECOMES A TARGET when it hoards too much cosmic power!
  const vaultChaos = getDeathEggEmeralds(s).length;
  const vaultSol = getOwnedSolEmeralds(s).length;
  const vaultMaster = s.masterEmerald?.holder.type === 'deathegg' ? 2 : 0;
  const attention = vaultChaos + vaultSol + vaultMaster;
  s.rivalProgress.deathEggRaid = Math.max(
    0,
    Math.min(100, s.rivalProgress.deathEggRaid + (attention >= 3 ? Math.round(11 * diff) : attention >= 1 ? Math.round(4 * diff) : -7)),
  );
  if (s.rivalProgress.deathEggRaid >= 100 && !s.blackout.active) {
    s.rivalProgress.deathEggRaid = 0;
    s.deathEgg.stability = Math.max(12, s.deathEgg.stability - 28);
    s.locations.death_egg.garrison = Math.max(180, Math.round(s.locations.death_egg.garrison * 0.62));
    s.deathEgg.faultActive = true;
    for (const r of Object.values(s.rivals)) {
      if (r.active && (r.faction === 'gun' || r.faction === 'heroes')) { r.spotted = true; r.spottedTurns = 5; }
    }
    pushEvent(s, makeCoreEvent('deathegg_raid'), true);
    sfx.alert();
    addToast(s, 'danger', { ru: 'ЯЙЦО СМЕРТИ ПОД АТАКОЙ!!', en: 'DEATH EGG UNDER ATTACK!!' }, { ru: 'G.U.N. и герои запустили штурм орбитальной цитадели!', en: 'G.U.N. & Heroes launched an orbital assault!' }, 'death_egg');
  }
  // If Blaze is active, off cooldown, and holds no Sol Emerald yet while player discovered them, she retrieves the next one from Sol Dimension!
  if (s.rivals.blaze.active && s.rivals.blaze.cooldown === 0 && !s.rivals.blaze.carryingSolEmeraldId && s.discoveredSolEmeralds) {
    const nextSol = pickAvailableSolEmerald(s);
    if (nextSol && Math.random() < 0.45) {
      s.rivals.blaze.carryingSolEmeraldId = nextSol;
      s.solEmeralds[nextSol].holder = { type: 'rival', actorId: 'blaze' };
      s.rivals.blaze.spotted = true;
      s.rivals.blaze.spottedTurns = 3;
      addToast(s, 'warn', { ru: 'Блейз принесла Сол-Изумруд!', en: 'Blaze carries a new Sol Emerald!' }, s.solEmeralds[nextSol].name, s.rivals.blaze.locationId);
    }
  }

  // Rival Emerald super-project progression
  const gunEmeralds = Object.values(s.emeralds).filter(
    (e) => e.holder.type === 'gun_vault' || (e.holder.type === 'rival' && s.rivals[e.holder.actorId].faction === 'gun'),
  );
  const heroEmeralds = Object.values(s.emeralds).filter(
    (e) => e.holder.type === 'rival' && s.rivals[e.holder.actorId].faction === 'heroes',
  );

  if (gunEmeralds.length > 0 && s.turn >= 4) {
    const rate = Math.max(4, Math.round(gunEmeralds.length * 5.5 * diff));
    if (s.rivalProgress.gunDiablon < 100) {
      s.rivalProgress.gunDiablon = Math.min(100, s.rivalProgress.gunDiablon + rate);
      if (s.rivalProgress.gunDiablon === 100) {
        addLog(s, 'alife', { ru: 'G.U.N. завершили прототип DIABLON (+25% ATK)!', en: 'G.U.N. completed DIABLON prototype (+25% ATK)!' });
        addToast(s, 'danger', { ru: 'G.U.N.: DIABLON В СТРОЮ!', en: 'G.U.N.: DIABLON ONLINE!' });
      }
    } else if (s.rivalProgress.gunAegis < 100) {
      s.rivalProgress.gunAegis = Math.min(100, s.rivalProgress.gunAegis + rate);
    } else if (s.rivalProgress.gunFortressShip < 100 && !s.rivals.gun_fortress_ship.active) {
      s.rivalProgress.gunFortressShip = Math.min(100, s.rivalProgress.gunFortressShip + rate);
      if (s.rivalProgress.gunFortressShip === 100) {
        s.rivals.gun_fortress_ship.active = true;
        s.rivals.gun_fortress_ship.locationId = s.locations.prison_island.faction === 'gun' ? 'prison_island' : 'central_city';
        s.rivals.gun_fortress_ship.spotted = true;
        addToast(s, 'danger', { ru: 'ЛЕТАЮЩАЯ КРЕПОСТЬ G.U.N.!', en: 'G.U.N. FLYING FORTRESS!' }, { ru: 'Вражеский супер-авианосец вышел в бой!', en: 'Enemy super-carrier launched!' }, s.rivals.gun_fortress_ship.locationId);
      }
    }
    if (gunEmeralds.length >= 2 && Math.random() < 0.28) {
      const host = gunEmeralds[0].holder.type === 'gun_vault' ? gunEmeralds[0].holder.locationId : 'prison_island';
      triggerPillarOfLight(
        s, host, 'pillar_gun_convoy',
        { ru: `G.U.N. не смогли удержать два Изумруда в ${LOC_MAP[host].name.ru}! Вспышка озарила полпланеты!`, en: `G.U.N. failed to contain two Emeralds at ${LOC_MAP[host].name.en}!` },
        gunEmeralds[1].id,
      );
    }
  }

  if (heroEmeralds.length > 0 && s.rivalProgress.tornadoX < 100) {
    s.rivalProgress.tornadoX = Math.min(100, s.rivalProgress.tornadoX + Math.max(5, Math.round(heroEmeralds.length * 7 * diff)));
  }

  // One-time dramatic Twin-Emerald Pillar of Light if rivals hold emeralds or around midgame
  if (s.turn >= 10 && !s.seenEvents.includes('pillar_sonic_shadow') && Math.random() < 0.22) {
    const em = pickHiddenEmerald(s);
    const spot = em && s.emeralds[em].holder.type === 'hidden' ? s.emeralds[em].holder.locationId : 'sandopolis';
    s.rivals.sonic.locationId = spot; s.rivals.sonic.spotted = true; s.rivals.sonic.spottedTurns = 3;
    s.rivals.shadow.locationId = spot; s.rivals.shadow.spotted = true; s.rivals.shadow.spottedTurns = 3;
    triggerPillarOfLight(
      s, spot, 'pillar_sonic_shadow',
      { ru: `Соник и Шедоу пересеклись в ${LOC_MAP[spot].name.ru}! Столп белого света взметнулся в космос!`, en: `Sonic & Shadow clashed at ${LOC_MAP[spot].name.en}! A pillar of white light pierced space!` },
      em ?? undefined,
    );
  } else if (s.turn >= 15 && s.rivals.blaze.active && !s.seenEvents.includes('pillar_blaze_knuckles') && Math.random() < 0.25) {
    const spot = 'frog_forest';
    const em = pickHiddenEmerald(s);
    s.rivals.blaze.locationId = spot; s.rivals.blaze.spotted = true; s.rivals.blaze.spottedTurns = 3;
    s.rivals.knuckles.locationId = spot; s.rivals.knuckles.spotted = true; s.rivals.knuckles.spottedTurns = 3;
    triggerPillarOfLight(
      s, spot, 'pillar_blaze_knuckles',
      { ru: `Блейз и Наклз столкнулись в ${LOC_MAP[spot].name.ru}! Ослепительная вспышка!`, en: `Blaze & Knuckles collided at ${LOC_MAP[spot].name.en}! Blinding flash!` },
      em ?? undefined,
    );
  }

  const publicTargets = s.mysteries.filter((m) => !m.resolved && m.publicVisible);
  const eggmanEmeraldBases = Object.values(s.emeralds)
    .filter((e) => e.holder.type === 'location' && (s.cloakedLocations[e.holder.locationId] ?? 0) === 0)
    .map((e) => (e.holder as { type: 'location'; locationId: string }).locationId);
  const eggmanSurfaceBases = LOCATIONS.filter(
    (l) => l.kind === 'land' && s.locations[l.id].faction === 'eggman' && (s.cloakedLocations[l.id] ?? 0) === 0,
  );
  // Weakest newly captured bases (prime counter-offensive targets!)
  const vulnerableBases = [...eggmanSurfaceBases].sort((a, b) => s.locations[a.id].garrison - s.locations[b.id].garrison);
  const eggmanUnit = s.units.find((u) => u.kind === 'eggman');
  const eggmanCarryingEmerald =
    !!eggmanUnit &&
    !eggmanUnit.targetLocationId &&
    eggmanUnit.disabledTurns === 0 &&
    eggmanUnit.locationId !== 'death_egg' &&
    getEggmobileEmeralds(s).length > 0;

  const resolvedRaidLocs = new Set<string>();
  for (const actor of Object.values(s.rivals)) {
    if (!actor.active) continue;
    if (actor.spottedTurns > 0) actor.spottedTurns -= 1;
    if ((actor.trickedTurns ?? 0) > 0) actor.trickedTurns = (actor.trickedTurns ?? 0) - 1;
    if ((actor.bribedTurns ?? 0) > 0) actor.bribedTurns = (actor.bribedTurns ?? 0) - 1;
    if (actor.cooldown > 0) {
      actor.cooldown -= 1;
      // Only G.U.N. corps stop respawning if G.U.N. is almost wiped out
      if (actor.faction === 'gun' && gunCityCount < 1) actor.active = false;
      continue;
    }

    if (actor.targetLocationId) {
      actor.eta -= 1;
      if (actor.eta <= 0) {
        actor.locationId = actor.targetLocationId;
        actor.targetLocationId = null;
        actor.fromLocationId = null;
        actor.eta = 0;

        // One coordinated squad resolution per sector this turn — rivals never trickle in separately!
        if (resolvedRaidLocs.has(actor.locationId)) continue;
        resolvedRaidLocs.add(actor.locationId);

        // 1. Check FAKE CHAOS EMERALD TRAP!!
        const decoyIdx = s.decoyLocations.indexOf(actor.locationId);
        if (decoyIdx !== -1 && isRivalHostile(s, actor)) {
          s.decoyLocations.splice(decoyIdx, 1);
          actor.cooldown = 6;
          actor.spotted = true;
          actor.spottedTurns = 6;
          sfx.battle(true);
          addToast(
            s,
            'emerald',
            { ru: `БУМ!! ${actor.name.ru} ПОПАЛСЯ НА ФАЛЬШИВКУ!`, en: `BOOM!! ${actor.name.en} HIT YOUR FAKE EMERALD!` },
            { ru: `Оглушён на 6 ходов в ${LOC_MAP[actor.locationId].name.ru}! О-хо-хо!`, en: `Stunned for 6 turns at ${LOC_MAP[actor.locationId].name.en}! O-ho-ho!` },
            actor.locationId,
          );
          addLog(s, 'combat', { ru: `${actor.name.ru} подорвался на Фальшивом Изумруде!`, en: `${actor.name.en} fell for the Fake Chaos Emerald!` });
          continue;
        }

        // 2b. Blaze grabs public Sol Rift mystery if she beats Eggman there!
        const pubSol = publicTargets.find((m) => !m.resolved && m.locationId === actor.locationId && m.solEmeraldId);
        if (pubSol && pubSol.solEmeraldId && actor.id === 'blaze' && !actor.carryingSolEmeraldId) {
          pubSol.resolved = true;
          actor.carryingSolEmeraldId = pubSol.solEmeraldId;
          s.solEmeralds[pubSol.solEmeraldId].holder = { type: 'rival', actorId: 'blaze' };
          actor.spotted = true;
          actor.spottedTurns = 4;
          addToast(s, 'warn', { ru: 'Блейз опередила вас!', en: 'Blaze beat you to the rift!' }, LOC_MAP[actor.locationId].name, actor.locationId);
        }
        // 2. Grab public mystery Emerald if still unclaimed
        const pubM = publicTargets.find((m) => !m.resolved && m.locationId === actor.locationId && m.emeraldId);
        if (pubM && pubM.emeraldId && !actor.carryingEmeraldId) {
          const em = s.emeralds[pubM.emeraldId];
          if (!isEmeraldOwnedByEggman(em)) {
            pubM.resolved = true;
            if (actor.faction === 'gun') {
              em.holder = { type: 'gun_vault', locationId: s.locations.prison_island.faction === 'gun' ? 'prison_island' : 'central_city' };
            } else {
              actor.carryingEmeraldId = em.id;
              em.holder = { type: 'rival', actorId: actor.id };
            }
            em.knownToEggman = true;
            em.suspectedLocationId = actor.locationId;
            actor.spotted = true;
            actor.spottedTurns = 4;
            addToast(s, 'danger', { ru: `${actor.name.ru} ЗАБРАЛ ИЗУМРУД!`, en: `${actor.name.en} SEIZED AN EMERALD!` }, { ru: 'Отправьте юнит на перехват!', en: 'Send a unit to intercept them!' }, actor.locationId);
          }
        }

        // 3. AMBUSH EGGMAN DIRECTLY FOR HIS EMERALD! (even on neutral/enemy land!)
        if (
          eggmanUnit &&
          eggmanCarryingEmerald &&
          actor.locationId === eggmanUnit.locationId &&
          isRivalHostile(s, actor)
        ) {
          actor.spotted = true;
          actor.spottedTurns = 4;
          resolveRivalDuelInPlace(s, 'eggman', actor.id, 'standard', true);
          continue;
        }

        // 4. Tricked Silver/Omega hitting G.U.N.!
        if ((actor.trickedTurns ?? 0) > 0 && s.locations[actor.locationId]?.faction === 'gun') {
          s.locations[actor.locationId].garrison = Math.max(80, s.locations[actor.locationId].garrison - 180);
          addToast(s, 'success', { ru: `${actor.name.ru} громит G.U.N.!`, en: `${actor.name.en} smashes G.U.N.!` }, LOC_MAP[actor.locationId].name, actor.locationId);
          continue;
        }

        // 5. Counter-offensive / Raid on Eggman base!
        const ls = s.locations[actor.locationId];
        if (ls && ls.faction === 'eggman' && actor.locationId !== 'death_egg' && (s.cloakedLocations[actor.locationId] ?? 0) === 0 && isRivalHostile(s, actor)) {
          const defendersHere = s.units.filter((u) => !u.targetLocationId && u.locationId === actor.locationId && u.disabledTurns === 0);
          const whiteDef = isEmeraldOwnedByEggman(s.emeralds.white) ? 1.08 : 1.0;
          const defPow = ls.garrison * whiteDef + defendersHere.reduce((acc, u) => acc + getUnitCombatPower(s, u, LOC_MAP[actor.locationId].terrain, true) * 0.7, 0);
          const squad = Object.values(s.rivals).filter(
            (r) => r.active && r.cooldown === 0 && r.locationId === actor.locationId && !r.targetLocationId && isRivalHostile(s, r),
          );
          const atkPow = squad.reduce((acc, r) => acc + getRivalCombatPower(s, r), 0) * (1 + Math.max(0, squad.length - 1) * 0.45);
          squad.forEach((r) => { r.spotted = true; r.spottedTurns = 4; });

          if (atkPow > defPow * (0.9 + Math.random() * 0.3)) {
            const sockEm = Object.values(s.emeralds).find((e) => e.holder.type === 'location' && e.holder.locationId === actor.locationId);
            if (sockEm && !actor.carryingEmeraldId) {
              if (actor.faction === 'gun') {
                sockEm.holder = { type: 'gun_vault', locationId: s.locations.prison_island.faction === 'gun' ? 'prison_island' : 'central_city' };
              } else {
                actor.carryingEmeraldId = sockEm.id;
                sockEm.holder = { type: 'rival', actorId: actor.id };
              }
              addToast(s, 'danger', { ru: 'УКРАДЕН ИЗУМРУД!', en: 'EMERALD STOLEN!' }, { ru: `${actor.name.ru} выкрал ${sockEm.name.ru} из ${LOC_MAP[actor.locationId].name.ru}!`, en: `${actor.name.en} stole ${sockEm.name.en} from ${LOC_MAP[actor.locationId].name.en}!` }, actor.locationId);
            }
            if (actor.faction === 'gun' && eggmanSurfaceBases.length > 1) {
              ls.faction = 'gun';
              ls.garrison = Math.max(220, Math.round(LOC_MAP[actor.locationId].baseDefense * 0.8));
              addToast(s, 'danger', { ru: 'G.U.N. ОТБИЛИ СЕКТОР!', en: 'G.U.N. RECAPTURED SECTOR!' }, { ru: `${actor.name.ru} захватил ${LOC_MAP[actor.locationId].name.ru}!`, en: `${actor.name.en} retook ${LOC_MAP[actor.locationId].name.en}!` }, actor.locationId);
            } else if (actor.faction === 'heroes' && !['metropolis', 'scrap_brain'].includes(actor.locationId) && eggmanSurfaceBases.length > 2 && ls.garrison < 220) {
              // Heroes LIBERATE undefended captured neutral towns!
              ls.faction = 'neutral';
              ls.garrison = Math.round(LOC_MAP[actor.locationId].baseDefense * 0.75);
              addToast(s, 'danger', { ru: 'СЕКТОР ОСВОБОЖДЁН ГЕРОЯМИ!', en: 'SECTOR LIBERATED BY HEROES!' }, { ru: `${actor.name.ru} выбил ваш слабый гарнизон из ${LOC_MAP[actor.locationId].name.ru}!`, en: `${actor.name.en} liberated ${LOC_MAP[actor.locationId].name.en}!` }, actor.locationId);
            } else {
              ls.damaged = true;
              ls.garrison = Math.max(60, Math.round(ls.garrison * 0.55));
              addToast(s, 'warn', { ru: `Рейд: ${LOC_MAP[actor.locationId].name.ru} (${squad.length} юнитов!)`, en: `Raid: ${LOC_MAP[actor.locationId].name.en} (${squad.length} units!)` }, { ru: 'Команда героев нанесла серьёзный урон!', en: 'The hero squad dealt heavy damage!' }, actor.locationId);
            }
            sfx.alert();
          } else {
            ls.garrison = Math.max(60, Math.round(ls.garrison * 0.78));
            squad.forEach((r) => { r.cooldown = 3; });
            addToast(s, 'success', { ru: 'Атака отбита!', en: 'Attack Repelled!' }, { ru: `Гарнизон ${LOC_MAP[actor.locationId].name.ru} остановил ${actor.name.ru}.`, en: `${LOC_MAP[actor.locationId].name.en} repelled ${actor.name.en}.` }, actor.locationId);
          }
        }

        // G.U.N. actively claims nearby neutral border towns!
        if (actor.faction === 'gun' && ls && ls.faction === 'neutral' && actor.locationId !== 'ark' && actor.locationId !== 'angel_island' && Math.random() < 0.5) {
          ls.faction = 'gun';
          ls.garrison = Math.round(LOC_MAP[actor.locationId].baseDefense * 0.95);
          addLog(s, 'alife', { ru: `G.U.N. заняли ${LOC_MAP[actor.locationId].name.ru}.`, en: `G.U.N. secured ${LOC_MAP[actor.locationId].name.en}.` });
        }
      }
      continue;
    }

    // Choose next destination when idle
    if (!isRivalHostile(s, actor) && (actor.trickedTurns ?? 0) === 0) continue;
    if (Math.random() > 0.72 * diff && publicTargets.length === 0 && !eggmanCarryingEmerald && s.decoyLocations.length === 0) continue;

    let destId: string | null = null;
    if ((actor.trickedTurns ?? 0) > 0) {
      const gunPool = LOCATIONS.filter((l) => s.locations[l.id].faction === 'gun');
      destId = gunPool[Math.floor(Math.random() * gunPool.length)]?.id ?? null;
    } else if (s.decoyLocations.length > 0 && Math.random() < 0.78) {
      // Bait irresistibly pulls heroes, Rouge, G.U.N.!
      destId = s.decoyLocations[Math.floor(Math.random() * s.decoyLocations.length)];
    } else if (publicTargets.length > 0 && Math.random() < 0.72) {
      destId = publicTargets[Math.floor(Math.random() * publicTargets.length)].locationId;
    } else if (eggmanCarryingEmerald && eggmanUnit && Math.random() < (actor.faction === 'heroes' || actor.faction === 'mercenary' ? 0.7 : 0.45)) {
      // HUNT EGGMAN DIRECTLY FOR HIS EMERALD!
      destId = eggmanUnit.locationId;
    } else if (s.rivalProgress.deathEggRaid > 62 && Math.random() < 0.35 && (actor.faction === 'gun' || actor.faction === 'heroes' || actor.id === 'shadow')) {
      destId = 'death_egg';
    } else if (actor.id === 'knuckles') {
      if (s.rivalProgress.knucklesVendetta > 30 && vulnerableBases.length > 0) {
        destId = vulnerableBases[0].id;
      } else {
        destId = Math.random() < 0.6 ? 'angel_island' : vulnerableBases[0]?.id ?? 'mystic_ruins';
      }
    } else if (actor.faction === 'gun') {
      // Aggressive real pushback against Eggman's closest / weakest base!
      if (s.turn >= 4 && vulnerableBases.length > 0 && Math.random() < (0.52 + s.rivalProgress.gunAlert * 0.004)) {
        const sorted = [...eggmanSurfaceBases].sort((a, b) => locDistance(actor.locationId, a.id) - locDistance(actor.locationId, b.id));
        destId = sorted[0]?.id ?? vulnerableBases[0].id;
      } else {
        const neutral = LOCATIONS.filter((l) => l.kind === 'land' && s.locations[l.id].faction === 'neutral');
        neutral.sort((a, b) => locDistance(actor.locationId, a.id) - locDistance(actor.locationId, b.id));
        destId = neutral[Math.floor(Math.random() * Math.min(3, neutral.length))]?.id ?? 'central_city';
      }
    } else if (actor.faction === 'heroes' || actor.faction === 'sol') {
      if (eggmanEmeraldBases.length > 0 && Math.random() < 0.7) {
        destId = eggmanEmeraldBases[0];
      } else if (s.turn >= 4 && vulnerableBases.length > 0 && Math.random() < (0.45 + s.rivalProgress.heroesVendetta * 0.004)) {
        destId = vulnerableBases[0].id;
      } else {
        const pool = LOCATIONS.filter((l) => l.kind === 'land');
        destId = pool[Math.floor(Math.random() * pool.length)]?.id ?? 'south_island';
      }
    } else if (actor.faction === 'shadow') {
      if (s.rivalProgress.shadowPlacation < 42 && eggmanSurfaceBases.length > 0 && s.turn >= 4) {
        destId = eggmanEmeraldBases[0] ?? eggmanSurfaceBases[Math.floor(Math.random() * eggmanSurfaceBases.length)].id;
      } else {
        const p = ['ark', 'radical_highway', 'westopolis', 'prison_island', 'shamar'];
        destId = p[Math.floor(Math.random() * p.length)];
      }
    } else if (actor.faction === 'mercenary' || actor.faction === 'chaotix') {
      if (eggmanEmeraldBases.length > 0 && Math.random() < 0.65) {
        destId = eggmanEmeraldBases[0];
      } else {
        const p = ['casinopolis', 'studiopolis', 'soleanna', 'sandopolis', 'pumpkin_hill', 'sunset_hill'];
        destId = p[Math.floor(Math.random() * p.length)];
      }
    }

    if (destId && destId !== actor.locationId) {
      actor.fromLocationId = actor.locationId;
      actor.targetLocationId = destId;
      const dist = locDistance(actor.locationId, destId);
      const speed = actor.id === 'sonic' ? 2.4 : actor.id === 'shadow' ? 1.9 + s.rivalProgress.shadowWarpLevel * 0.45 : actor.isFlyingFortress ? 1.2 : 1.45;
      const gravPenalty = s.researchedTechs.includes('gravity_well') && dist > 0.7 ? 1 : 0;
      const t = Math.max(1, Math.min(5, Math.ceil((dist * 1.2) / speed) + gravPenalty));
      actor.eta = t;
      actor.totalTravel = t;
    }
  }
}

export function endTurn(state: GameState): GameState {
  const s = clone(state);
  if (s.ending) return s;

  s.turn += 1;
  sfx.endTurn();

  const eco = computeEconomy(s);
  if (!s.blackout.active) {
    s.rings = Math.max(0, s.rings + eco.ringsIncome);
    s.scrap = Math.max(0, s.scrap + eco.scrapIncome);
    s.science = Math.max(0, s.science + eco.scienceIncome);
    s.intel = Math.max(0, s.intel + eco.intelIncome);
    s.assemblyLeft = eco.assemblyMax;

    s.deathEgg.stability = Math.max(0, Math.min(100, s.deathEgg.stability + eco.stabilityDelta));
    if (s.deathEgg.stability <= 0 && eco.deathEggEmeralds >= 2) {
      const stored = getDeathEggEmeralds(s);
      const ejected = stored[stored.length - 1];
      ejected.holder = { type: 'hidden', locationId: 'sandopolis' };
      ejected.knownToEggman = false;
      ejected.suspectedLocationId = null;
      s.deathEgg.stability = 18;
      s.deathEgg.discoveredOverload = true;
      s.blackout = {
        active: true,
        cause: {
          ru: 'Стабильность Яйца Смерти упала до нуля! Изумруды Хаоса разорвали магнитный купол!',
          en: 'Death Egg stability hit zero! The Chaos Emeralds ruptured the magnetic dome!',
        },
        nodesFixed: [false, false, false],
        lostEmeralds: [ejected.id],
      };
      triggerPillarOfLight(s, 'death_egg', 'overload_discovery', { ru: 'Сбой сдерживания! Яйцо Смерти в БЛЭКАУТЕ!', en: 'Containment failure! Death Egg BLACKOUT!' });
      sfx.blackout();
    }
  }

  if (s.deathEgg.orbitalStrikeCooldown > 0) s.deathEgg.orbitalStrikeCooldown -= 1;
  if (s.warpCooldown > 0) s.warpCooldown -= 1;
  if (s.coffeeOverclockTurns > 0) s.coffeeOverclockTurns -= 1;

  // Tick cloak & EMP timers
  for (const k of Object.keys(s.cloakedLocations)) {
    s.cloakedLocations[k] -= 1;
    if (s.cloakedLocations[k] <= 0) delete s.cloakedLocations[k];
  }
  for (const k of Object.keys(s.empLocations)) {
    s.empLocations[k] -= 1;
    if (s.empLocations[k] <= 0) delete s.empLocations[k];
  }

  for (const ls of Object.values(s.locations)) {
    if (ls.overclockTurns > 0) ls.overclockTurns -= 1;
    if (ls.sabotagedTurns > 0) ls.sabotagedTurns -= 1;
    if (ls.faction === 'eggman' && ls.garrison < LOC_MAP[ls.id].baseDefense) {
      ls.garrison = Math.min(LOC_MAP[ls.id].baseDefense, ls.garrison + 24);
    }
  }

  // Advance player units + AUTO-ATTACK / AUTO-INTERCEPT / AUTO-INVESTIGATE ON ARRIVAL!
  for (const u of s.units) {
    u.actedThisTurn = false;
    u.commandActive = false;
    if (u.disabledTurns > 0) u.disabledTurns -= 1;
    if (u.hp < 100 && (s.researchedTechs.includes('badnik_drop_pods') || (!u.targetLocationId && s.locations[u.locationId]?.faction === 'eggman'))) {
      u.hp = Math.min(100, u.hp + 15);
    }

    // Keep tracking if intercepting a moving rival
    if (u.interceptRivalId && u.targetLocationId) {
      const tr = s.rivals[u.interceptRivalId];
      if (!tr || !tr.active || tr.cooldown > 0) {
        u.interceptRivalId = null;
      } else {
        u.targetLocationId = tr.targetLocationId ?? tr.locationId;
      }
    }

    if (u.targetLocationId) {
      u.eta -= 1;
      if (u.eta <= 0) {
        u.locationId = u.targetLocationId;
        u.targetLocationId = null;
        u.fromLocationId = null;
        u.eta = 0;

        if (u.kind === 'eggman') {
          for (const e of getEggmobileEmeralds(s)) e.suspectedLocationId = u.locationId;
        }

        // 1. Direct Rival Intercept arrival -> auto-duel!
        if (u.interceptRivalId) {
          const tr = s.rivals[u.interceptRivalId];
          if (tr && tr.active && tr.cooldown === 0 && tr.locationId === u.locationId) {
            resolveRivalDuelInPlace(s, u.id, tr.id, 'standard', false);
            continue;
          } else {
            u.interceptRivalId = null;
          }
        }

        // 2. Auto-investigate mystery if Eggman arrives at one!
        const myst = s.mysteries.find((m) => !m.resolved && m.locationId === u.locationId);
        if (myst && (u.kind === 'eggman' || u.kind === 'metal_sonic')) {
          myst.resolved = true;
          s.mysteries = s.mysteries.filter((x) => !x.resolved);
          const hadPending = !!s.pendingEmerald;
          const hadSol = s.discoveredSolEmeralds;
          const hadME = s.discoveredMasterEmerald;
          pushEvent(s, buildMysteryResolution(s, myst, true), false);
          if (!hadPending && s.pendingEmerald && !s.seenEvents.includes('first_emerald')) {
            pushEvent(s, makeCoreEvent('first_emerald'), true);
          }
          if (!hadSol && s.discoveredSolEmeralds && !s.seenEvents.includes('sol_emerald_first')) {
            pushEvent(s, makeCoreEvent('sol_emerald_first'), true);
          }
          if (!hadME && s.discoveredMasterEmerald && !s.seenEvents.includes('master_emerald_stolen')) {
            pushEvent(s, makeCoreEvent('master_emerald_stolen'), true);
          }
          // Arrival consumed movement, NOT the attack action — you can assault this sector now!
          u.actedThisTurn = false;
          continue;
        }

        // 3. Auto-attack hostile sector if autoAssault is enabled! (NO EXTRA ATTACK CLICK!)
        const ls = s.locations[u.locationId];
        if (u.autoAssault && ls && ls.faction !== 'eggman' && !u.actedThisTurn) {
          resolveAssaultInPlace(s, u.id, u.locationId, 'standard');
          continue;
        }

        // 4. Auto-engage hostile rival standing inside an Eggman-owned sector!
        if (u.autoAssault && ls && ls.faction === 'eggman' && !u.actedThisTurn) {
          const rivalHere = Object.values(s.rivals).find(
            (r) => r.active && r.cooldown === 0 && !r.targetLocationId && r.locationId === u.locationId && isRivalHostile(s, r),
          );
          if (rivalHere) {
            resolveRivalDuelInPlace(s, u.id, rivalHere.id, 'standard', false);
            continue;
          }
        }

        // Arrival does not spend the attack action (you can hit the sector you just moved into)!
        u.actedThisTurn = false;
        addToast(s, 'info', { ru: `${u.name.ru} прибыл — атака доступна!`, en: `${u.name.en} Arrived — attack available!` }, LOC_MAP[u.locationId].name, u.locationId);
      }
    }
  }

  // Tick mystery timers
  for (const m of s.mysteries) {
    if (m.resolved) continue;
    if (m.turnsLeft !== null) {
      m.turnsLeft -= 1;
      if (m.turnsLeft <= 0) {
        m.resolved = true;
        if (m.emeraldId && s.emeralds[m.emeraldId].holder.type === 'mystery') {
          s.emeralds[m.emeraldId].holder = { type: 'hidden', locationId: m.locationId };
          s.emeralds[m.emeraldId].suspectedLocationId = null;
        }
        if (m.solEmeraldId && s.solEmeralds[m.solEmeraldId].holder.type === 'mystery') {
          s.solEmeralds[m.solEmeraldId].holder = { type: 'sol_dimension' };
        }
      }
    }
  }
  s.mysteries = s.mysteries.filter((m) => !m.resolved);

  // Run A-LIFE & Once-in-a-Lifetime Event Director
  if (!s.blackout.active) {
    runALifeTurn(s);
    const nextEv = pickNextWorldEvent(s);
    if (nextEv) {
      pushEvent(s, nextEv, false); // Already marked seen inside pickNextWorldEvent
      sfx.alert();
    }
  }

  const now = Date.now();
  s.pillars = s.pillars.filter((p) => now - p.createdAt < p.durationMs);

  updateVisibility(s);
  checkProgressionAndEndings(s);
  return s;
}

/** ===== DEBUG TOOLS (Settings → Debug Lab) — no balance guarantees ===== */
export function debugGrantResources(state: GameState): GameState {
  const s = clone(state);
  s.rings += 5000; s.scrap += 4000; s.science += 1200; s.intel += 300;
  s.assemblyLeft += 500;
  sfx.ring();
  return s;
}

export function debugGrantGem(state: GameState, kind: 'chaos' | 'sol' | 'master'): GameState {
  const s = clone(state);
  if (kind === 'chaos') {
    for (const em of Object.values(s.emeralds)) {
      if (!isEmeraldOwnedByEggman(em)) {
        em.holder = { type: 'eggmobile' };
        em.knownToEggman = true;
        break;
      }
    }
  } else if (kind === 'sol') {
    const next = pickAvailableSolEmerald(s);
    if (next) { s.solEmeralds[next].holder = { type: 'deathegg' }; s.discoveredSolEmeralds = true; }
  } else {
    grantMasterEmerald(s);
  }
  sfx.emerald();
  return s;
}

export function debugTriggerBlackout(state: GameState): GameState {
  const s = clone(state);
  if (s.blackout.active) return s;
  const all = Object.values(s.emeralds);
  const spare = all.find((e) => e.holder.type === 'eggmobile') ?? all[0];
  const first = all.find((e) => e.id !== spare.id) ?? all[1];
  s.deathEgg.phase = 1; // Guarantee a 1-slot vault so the 2nd Emerald triggers a REAL overload
  for (const em of all) em.holder = { type: 'eggmobile' };
  first.holder = { type: 'deathegg' };
  return assignEmerald(s, spare.id, { type: 'deathegg' }, true);
}

export function debugTriggerEvent(state: GameState, eventId: string): GameState {
  const s = clone(state);
  const ev = makeCoreEvent(eventId, s.units[0]?.locationId) ?? {
    id: `debug_${eventId}`,
    tag: { ru: 'ЛАБОРАТОРИЯ ДЕБАГА', en: 'DEBUG LAB' },
    tone: 'cyan' as const,
    title: { ru: 'ТЕСТОВОЕ СОБЫТИЕ', en: 'TEST EVENT' },
    lines: [
      {
        speaker: 'orbot' as const,
        speakerName: { ru: 'Орбот', en: 'Orbot' },
        expression: 'neutral' as const,
        text: { ru: `Событие «${eventId}» запущено вручную.`, en: `Event “${eventId}” fired manually.` },
      },
    ],
    lineIdx: 0,
    choices: [{ id: 'ok', label: { ru: 'Понятно', en: 'Got it' }, tone: 'neutral' as const }],
  };
  pushEvent(s, ev, false);
  sfx.alert();
  return s;
}

export function dismissToast(state: GameState, id: string): GameState {
  return { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
}
