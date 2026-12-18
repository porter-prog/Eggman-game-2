export type Lang = 'ru' | 'en';
export type BiText = { ru: string; en: string };

export type Difficulty = 'genius' | 'tyrant' | 'madman';

export type MapMode = 'globe' | 'flat';
/** 4 genuinely useful filters (thermal removed) */
export type MapFilter = 'orbital' | 'tactical' | 'emerald' | 'political';

export interface GameSettings {
  blackoutMinigames: boolean; // ON = 3 interactive repair minigames, OFF = classic buy-to-fix
  defaultAutoAssault: boolean;
}

export interface LayerToggles {
  gun: boolean;
  eggman: boolean;
  neutral: boolean;
  forces: boolean;
  crises: boolean;
  orbit: boolean;
  arcs: boolean;
}

export type ActiveTab = 'map' | 'factory' | 'lab' | 'deathegg' | 'intel';

export type Faction = 'eggman' | 'gun' | 'neutral';

export type TerrainType =
  | 'urban'
  | 'forest'
  | 'desert'
  | 'ice'
  | 'industrial'
  | 'canyon'
  | 'ocean'
  | 'volcanic'
  | 'orbit'
  | 'sky';

export type BuildingId = 'factory' | 'generator' | 'radar' | 'fortress' | 'lab';

export interface BuildingDef {
  id: BuildingId;
  name: BiText;
  short: BiText;
  desc: BiText;
  rings: number;
  scrap: number;
  powerDelta: number;
  assemblyBonus?: number;
  scrapBonus?: number;
  ringsBonus?: number;
  scienceBonus?: number;
  intelBonus?: number;
  defenseBonus?: number;
  radarRadius?: number;
  emeraldSocket?: boolean;
  maxPerLoc: number;
}

export interface LocationDef {
  id: string;
  name: BiText;
  region: BiText;
  terrain: TerrainType;
  u: number;
  v: number;
  altitude: number;
  kind: 'land' | 'ocean' | 'sky' | 'orbit';
  lore: BiText;
  initialFaction: Faction;
  baseRings: number;
  baseScrap: number;
  baseScience: number;
  baseDefense: number;
  maxBuildings: number;
  initialBuildings?: BuildingId[];
  isCapital?: boolean;
}

export interface LocationState {
  id: string;
  faction: Faction;
  buildings: BuildingId[];
  garrison: number;
  explored: boolean;
  overclockTurns: number;
  sabotagedTurns: number;
  damaged: boolean;
  revealed: boolean;
  capturedTurn?: number;
}

export type BadnikId =
  | 'motobug'
  | 'chopper'
  | 'crabmeat'
  | 'caterkiller'
  | 'buzzbomber'
  | 'newtron'
  | 'eggpawn'
  | 'orbinaut'
  | 'e100_beta'
  | 'egggunner'
  | 'eggwalker'
  | 'mecha_sonic'
  | 'eggrobo'
  | 'heavy_king'
  | 'shadowandroid'
  | 'death_egg_robot';

export type BadnikCategory = 'scout' | 'infantry' | 'aerial' | 'amphibious' | 'heavy' | 'elite';

export interface BadnikDef {
  id: BadnikId;
  name: BiText;
  category: BadnikCategory;
  desc: BiText;
  rings: number;
  scrap: number;
  assembly: number;
  power: number;
  attack: number;
  defense: number;
  antiHero: number;
  speed: number;
  favoredTerrain?: TerrainType[];
  reqTech?: TechId;
}

export type BadnikRoster = Partial<Record<BadnikId, number>>;

export type PlayerUnitKind = 'eggman' | 'metal_sonic' | 'sage' | 'egg_carrier' | 'army';

export interface PlayerUnit {
  id: string;
  kind: PlayerUnitKind;
  name: BiText;
  locationId: string;
  targetLocationId: string | null;
  fromLocationId: string | null;
  eta: number;
  totalTravel: number;
  actedThisTurn: boolean;
  hp: number;
  xp: number;
  roster: BadnikRoster;
  commandActive: boolean;
  disabledTurns: number;
  autoAssault: boolean;
  interceptRivalId: RivalActorId | null;
  neoOverclock?: boolean;
}

export type RivalActorId =
  | 'sonic'
  | 'tails'
  | 'knuckles'
  | 'amy'
  | 'shadow'
  | 'rouge'
  | 'omega'
  | 'vector'
  | 'espio'
  | 'blaze'
  | 'silver'
  | 'gun_alpha'
  | 'gun_beta'
  | 'gun_gamma'
  | 'gun_hunter'
  | 'gun_fortress_ship'
  | 'dark_rogue';

export type RivalFaction = 'heroes' | 'gun' | 'shadow' | 'mercenary' | 'chaotix' | 'sol';

export interface RivalActor {
  id: RivalActorId;
  name: BiText;
  faction: RivalFaction;
  role: BiText;
  locationId: string;
  fromLocationId: string | null;
  targetLocationId: string | null;
  eta: number;
  totalTravel: number;
  power: number;
  active: boolean;
  spotted: boolean;
  spottedTurns: number;
  cooldown: number;
  carryingEmeraldId: EmeraldId | null;
  carryingSolEmeraldId?: SolEmeraldId | null;
  isFlyingFortress?: boolean;
  stealth?: boolean;
  trickedTurns?: number;
  bribedTurns?: number;
}

export type EmeraldId = 'green' | 'blue' | 'red' | 'yellow' | 'cyan' | 'purple' | 'white';

export type EmeraldHolder =
  | { type: 'hidden'; locationId: string }
  | { type: 'mystery'; mysteryId: string; locationId: string }
  | { type: 'deathegg' }
  | { type: 'location'; locationId: string }
  | { type: 'eggmobile' }
  | { type: 'rival'; actorId: RivalActorId }
  | { type: 'gun_vault'; locationId: string };

export interface EmeraldState {
  id: EmeraldId;
  name: BiText;
  color: string;
  glow: string;
  holder: EmeraldHolder;
  knownToEggman: boolean;
  suspectedLocationId: string | null;
  bonusDesc: BiText;
  stolenFrom?: RivalFaction | null;
  contactedIds: EmeraldId[];
}

export type SolEmeraldId = 'sol_red' | 'sol_blue' | 'sol_yellow' | 'sol_green' | 'sol_cyan' | 'sol_purple' | 'sol_white';

export type SolEmeraldHolder =
  | { type: 'sol_dimension' }
  | { type: 'rival'; actorId: RivalActorId }
  | { type: 'mystery'; mysteryId: string; locationId: string }
  | { type: 'deathegg' }
  | { type: 'eggmobile' }
  | { type: 'location'; locationId: string };

export interface SolEmeraldState {
  id: SolEmeraldId;
  name: BiText;
  color: string;
  holder: SolEmeraldHolder;
  bonusDesc: BiText;
}

export type MasterEmeraldHolder =
  | { type: 'angel_island' }
  | { type: 'deathegg' }
  | { type: 'hidden'; locationId: string }
  | { type: 'rival'; actorId: RivalActorId }
  | { type: 'eggmobile' }
  | { type: 'location'; locationId: string };

export interface MasterEmeraldState {
  holder: MasterEmeraldHolder;
  stolenEver: boolean;
}

export type MysteryKind = 'signal' | 'pillar' | 'crisis' | 'anomaly' | 'space_drift' | 'fault' | 'heist' | 'sol_rift';

export interface MapMystery {
  id: string;
  eventKey: string;
  kind: MysteryKind;
  title: BiText;
  clue: BiText;
  locationId: string;
  publicVisible: boolean;
  turnsLeft: number | null;
  maxTurns: number | null;
  emeraldId?: EmeraldId;
  solEmeraldId?: SolEmeraldId;
  urgent?: boolean;
  resolved?: boolean;
  accent?: string;
}

export type TechId =
  | 'armored_chassis'
  | 'aerial_swarm'
  | 'egg_pawn_doctrine'
  | 'e100_series'
  | 'mecha_sonic_mk2'
  | 'metal_sonic_project'
  | 'heavy_walkers'
  | 'hard_boiled_heavies'
  | 'egg_dragoon'
  | 'egg_carrier_frame'
  | 'shadow_androids'
  | 'death_egg_titan'
  | 'fake_emerald'
  | 'cloaking_field'
  | 'warp_topaz'
  | 'cyber_emp'
  | 'eggmobile_pod'
  | 'tractor_beam'
  | 'badnik_drop_pods'
  | 'egg_fleet_dock'
  | 'gravity_well'
  | 'orbital_beam'
  | 'eclipse_amplifier'
  | 'chaos_dampeners_1'
  | 'chaos_dampeners_2'
  | 'sage_protocol'
  | 'ancient_singularity';

export type TechBranch = 'robotics' | 'elites' | 'gadgets' | 'orbital';

export interface TechDef {
  id: TechId;
  branch: TechBranch;
  name: BiText;
  desc: BiText;
  effectShort: BiText;
  science: number;
  rings: number;
  reqTech?: TechId;
  reqArtifact?: ArtifactId;
  /** Completely hidden in Lab until player experiences/discovers Emerald overload! */
  hiddenUntilOverload?: boolean;
}

export type ArtifactId = 'echidna_tablet' | 'ark_biosample' | 'koco_cipher' | 'black_arms_core' | 'little_planet_gear';

export interface ArtifactDef {
  id: ArtifactId;
  name: BiText;
  desc: BiText;
  bonus: BiText;
}

export interface DeathEggPhaseDef {
  phase: number;
  name: BiText;
  /** Spoiler-free description shown before overload is ever discovered */
  preDesc: BiText;
  /** Full description shown once player discovers Emerald containment */
  desc: BiText;
  rings: number;
  scrap: number;
  emeraldCapacity: number;
  powerOutput: number;
  reqTech?: TechId;
  /** Spoiler-free unlock badge shown before overload */
  preUnlockNote: BiText;
  /** Full unlock badge shown after overload discovery */
  unlockNote: BiText;
}

export interface DeathEggState {
  phase: number;
  stability: number;
  dampeners: number;
  orbitalStrikeCooldown: number;
  faultActive: boolean;
  /** Completely hidden until player actually triggers or witnesses Emerald overload! */
  discoveredOverload: boolean;
}

export interface BlackoutState {
  active: boolean;
  cause: BiText;
  nodesFixed: [boolean, boolean, boolean];
  lostEmeralds: EmeraldId[];
  lostMasterEmerald?: boolean;
}

export interface RivalProgress {
  gunAlert: number;
  gunVendetta: number;
  gunDiablon: number;
  gunAegis: number;
  gunFortressShip: number;
  heroesAlert: number;
  heroesVendetta: number;
  tornadoX: number;
  shadowPlacation: number;
  shadowWarpLevel: number;
  rougeTrust: number;
  chaotixBribed: number;
  knucklesVendetta: number;
  gunRespawnTimer: number;
  deathEggRaid: number;
}

export type PortraitId =
  | 'eggman'
  | 'orbot'
  | 'cubot'
  | 'metal_sonic'
  | 'sage'
  | 'sonic'
  | 'tails'
  | 'knuckles'
  | 'amy'
  | 'shadow'
  | 'rouge'
  | 'omega'
  | 'vector'
  | 'espio'
  | 'charmy'
  | 'blaze'
  | 'silver'
  | 'tower';

export type Expression = 'neutral' | 'smug' | 'angry' | 'alert';

export interface DialogueLine {
  speaker: PortraitId;
  speakerName: BiText;
  expression: Expression;
  text: BiText;
}

export interface NarrativeChoice {
  id: string;
  label: BiText;
  sub?: BiText;
  tone?: 'crimson' | 'amber' | 'emerald' | 'cyan' | 'purple' | 'neutral';
  costRings?: number;
  costScrap?: number;
  costIntel?: number;
  costScience?: number;
  /** Base % chance to succeed (persuasion/bluff/risky gamble). Adjusted dynamically in UI & engine. */
  chance?: number;
  /** Optional unit or tech prerequisite for special bonus dialogue options */
  reqTech?: TechId;
  reqUnitKind?: PlayerUnitKind;
  reqFakeEmerald?: boolean;
}

export interface ActiveNarrativeEvent {
  id: string;
  tag: BiText;
  tone: 'crimson' | 'amber' | 'emerald' | 'cyan' | 'purple' | 'white';
  title: BiText;
  lines: DialogueLine[];
  lineIdx: number;
  choices: NarrativeChoice[];
  focusLocationId?: string;
  epilogueLines?: DialogueLine[];
  epilogueRewards?: string[];
  epilogueOutcome?: 'success' | 'fail' | 'neutral';
  resolved?: boolean;
  ctxLocationId?: string;
  ctxRivalId?: RivalActorId;
  ctxMysteryId?: string;
}

export type BattleStance = 'overdrive' | 'standard' | 'feint';

export interface BattlePreview {
  locationId: string;
  attackerUnitId: string;
  targetRivalId?: RivalActorId;
  stance: BattleStance;
  eggmanCommandBonus: boolean;
  attackPower: number;
  defensePower: number;
  winChance: number;
  terrainBonusPct: number;
  rivalsPresent: RivalActorId[];
  estCasualtiesPct: number;
  carryingEmeraldId?: EmeraldId | null;
  carryingSolEmeraldId?: SolEmeraldId | null;
}

export interface BattleReport {
  locationId: string;
  isHeroDuel?: boolean;
  isAmbush?: boolean;
  rivalId?: RivalActorId;
  rivalName?: BiText;
  attackerName?: BiText;
  victory: boolean;
  stance: BattleStance;
  attackPower: number;
  defensePower: number;
  lostUnitsCount: number;
  ringsLoot: number;
  scrapLoot: number;
  scienceLoot: number;
  capturedEmeraldId: EmeraldId | null;
  capturedSolEmeraldId?: SolEmeraldId | null;
  capturedMasterEmerald?: boolean;
  droppedEmeraldId: EmeraldId | null;
  defeatedRivals: RivalActorId[];
  pillarTriggered: boolean;
  note: BiText;
  banter?: DialogueLine;
}

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warn' | 'danger' | 'emerald';
  title: BiText;
  body?: BiText;
  focusLocationId?: string;
  createdAt: number;
}

export interface PillarFx {
  id: string;
  u: number;
  v: number;
  altitude: number;
  label: BiText;
  createdAt: number;
  durationMs: number;
}

export interface LogEntry {
  turn: number;
  tone: 'story' | 'emerald' | 'combat' | 'alife' | 'system';
  text: BiText;
}

export interface PendingEmeraldPrompt {
  emeraldId: EmeraldId;
  sourceLocationId: string;
  isFirstTime: boolean;
}

export interface EconomySummary {
  ringsIncome: number;
  scrapIncome: number;
  scienceIncome: number;
  intelIncome: number;
  powerProduced: number;
  powerConsumed: number;
  powerNet: number;
  assemblyMax: number;
  ownedCount: number;
  surfaceTotal: number;
  emeraldOwnedCount: number;
  solEmeraldOwnedCount: number;
  deathEggEmeralds: number;
  deathEggCapacity: number;
  stabilityDelta: number;
  upkeepRings: number;
}

export interface GameState {
  started: boolean;
  lang: Lang;
  difficulty: Difficulty;
  turn: number;
  act: 1 | 2 | 3;

  rings: number;
  scrap: number;
  science: number;
  intel: number;
  assemblyLeft: number;

  reserve: BadnikRoster;
  eggCarrierBuilt: boolean;

  fakeEmeraldsStock: number;
  decoyLocations: string[];
  cloakedLocations: Record<string, number>;
  empLocations: Record<string, number>;
  warpCooldown: number;
  coffeeOverclockTurns: number;
  sageDeployed: boolean;

  locations: Record<string, LocationState>;
  units: PlayerUnit[];
  rivals: Record<RivalActorId, RivalActor>;
  emeralds: Record<EmeraldId, EmeraldState>;
  solEmeralds: Record<SolEmeraldId, SolEmeraldState>;
  masterEmerald: MasterEmeraldState;
  discoveredSolEmeralds: boolean;
  discoveredMasterEmerald: boolean;
  mysteries: MapMystery[];

  researchedTechs: TechId[];
  artifacts: ArtifactId[];

  deathEgg: DeathEggState;
  blackout: BlackoutState;
  chaosFlashKey: number;

  rivalProgress: RivalProgress;

  seenEvents: string[];
  nextEventTurn: number;
  eventQueue: ActiveNarrativeEvent[];
  activeEvent: ActiveNarrativeEvent | null;

  firstEmeraldStored: boolean;
  pendingEmerald: PendingEmeraldPrompt | null;
  battleReport: BattleReport | null;
  battleQueue: BattleReport[];
  ending: null | 'chaos_sovereignty' | 'iron_hegemony' | 'defeat';

  pillars: PillarFx[];
  toasts: ToastItem[];
  log: LogEntry[];
  totalBattlesWon: number;
  totalEmeraldsCaptured: number;
  rumorFlags: string[];
}
