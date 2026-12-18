import type { BiText, Lang } from './types';

export function loc(lang: Lang, text: BiText | string): string {
  if (typeof text === 'string') return text;
  return text[lang];
}

export const UI = {
  titleMain: { ru: 'ИМПЕРИЯ ЭГГМАНА', en: 'EGGMAN EMPIRE' },
  titleSub: { ru: 'ВЛАСТЬ ХАОСА', en: 'CHAOS SOVEREIGN' },
  newCampaign: { ru: 'НОВАЯ КАМПАНИЯ', en: 'NEW CAMPAIGN' },
  continueCampaign: { ru: 'ПРОДОЛЖИТЬ', en: 'CONTINUE' },
  turn: { ru: 'ХОД', en: 'TURN' },
  act: { ru: 'АКТ', en: 'ACT' },
  endTurn: { ru: 'ЗАВЕРШИТЬ ХОД', en: 'END TURN' },
  rings: { ru: 'Кольца', en: 'Rings' },
  scrap: { ru: 'Лом', en: 'Scrap' },
  science: { ru: 'Наука', en: 'Science' },
  intel: { ru: 'Разведка', en: 'Intel' },
  power: { ru: 'Энергия', en: 'Power' },
  emeralds: { ru: 'Изумруды', en: 'Emeralds' },
  assembly: { ru: 'Сборка', en: 'Assembly' },

  // Tabs
  tabMap: { ru: 'КАРТА', en: 'MAP' },
  tabFactory: { ru: 'ЗАВОД', en: 'FACTORY' },
  tabLab: { ru: 'ЛАБА', en: 'LAB' },
  tabDeathEgg: { ru: 'DEATH EGG', en: 'DEATH EGG' },
  tabIntel: { ru: 'ДОСЬЕ', en: 'INTEL' },

  // Map modes & 4 filters (thermal removed!)
  modeGlobe: { ru: 'ГЛОБУС 3D', en: '3D GLOBE' },
  modeFlat: { ru: 'КАРТА 2D', en: '2D MAP' },
  filterOrbital: { ru: 'ОБЗОР', en: 'ORBITAL' },
  filterTactical: { ru: 'ТАКТИКА', en: 'TACTICAL' },
  filterEmerald: { ru: 'СКАНЕР', en: 'SCANNER' },
  filterPolitical: { ru: 'КОНТРОЛЬ', en: 'CONTROL' },

  // Layers
  layerGun: { ru: 'G.U.N.', en: 'G.U.N.' },
  layerEggman: { ru: 'ЭГГМАН', en: 'EGGMAN' },
  layerNeutral: { ru: 'НЕЙТРАЛ', en: 'NEUTRAL' },
  layerForces: { ru: 'ВОЙСКА', en: 'FORCES' },
  layerCrises: { ru: 'СОБЫТИЯ', en: 'EVENTS' },
  layerOrbit: { ru: 'ОРБИТА', en: 'ORBIT' },
  layerArcs: { ru: 'МАРШРУТЫ', en: 'ROUTES' },

  // Difficulties
  diffGenius: { ru: 'ГЕНИЙ', en: 'GENIUS' },
  diffTyrant: { ru: 'ТИРАН', en: 'TYRANT' },
  diffMadman: { ru: 'БЕЗУМЕЦ', en: 'MADMAN' },

  // Actions
  dispatch: { ru: 'ОТПРАВИТЬ', en: 'MOVE' },
  selectDest: { ru: 'КЛИКНИТЕ ЦЕЛЬ НА КАРТЕ (ПКМ — БЫСТРЫЙ ПРИКАЗ)', en: 'CLICK TARGET ON MAP (RIGHT-CLICK TO ORDER)' },
  cancel: { ru: 'ОТМЕНА', en: 'CANCEL' },
  close: { ru: 'ЗАКРЫТЬ', en: 'CLOSE' },
  confirm: { ru: 'ПРИНЯТО', en: 'CONFIRM' },
  assault: { ru: 'ШТУРМ СЕКТОРА', en: 'ASSAULT SECTOR' },
  attackHero: { ru: 'АТАКОВАТЬ', en: 'ATTACK' },
  interceptHero: { ru: 'ПЕРЕХВАТИТЬ', en: 'INTERCEPT' },
  explore: { ru: 'ОСМОТРЕТЬ', en: 'EXPLORE' },
  investigate: { ru: 'ПРОВЕРИТЬ ЗАЦЕПКУ', en: 'INVESTIGATE' },
  sabotage: { ru: 'ДИВЕРСИЯ', en: 'SABOTAGE' },
  overclock: { ru: 'РАЗОГНАТЬ БАЗУ', en: 'OVERCLOCK' },
  repair: { ru: 'РЕМОНТ', en: 'REPAIR' },
  command: { ru: 'ВОЗГЛАВИТЬ', en: 'COMMAND' },
  build: { ru: 'ПОСТРОИТЬ', en: 'BUILD' },
  research: { ru: 'ИЗУЧИТЬ', en: 'RESEARCH' },
  orbitalStrike: { ru: 'ОРБИТАЛЬНЫЙ УДАР', en: 'ORBITAL STRIKE' },
  next: { ru: 'ДАЛЕЕ', en: 'NEXT' },
  skip: { ru: 'ПРОПУСТИТЬ', en: 'SKIP' },
  inTransit: { ru: 'В ПУТИ', en: 'EN ROUTE' },
  ready: { ru: 'ГОТОВ', en: 'READY' },
  acted: { ru: 'ХОД ИСП.', en: 'ACTED' },
  turnsShort: { ru: 'Х.', en: 'T' },
  saveReset: { ru: 'МЕНЮ', en: 'MENU' },
  eggmanBtn: { ru: 'ЭГГМАН', en: 'EGGMAN' },

  // Factions
  facEggman: { ru: 'ИМПЕРИЯ ЭГГМАНА', en: 'EGGMAN EMPIRE' },
  facGun: { ru: 'G.U.N.', en: 'G.U.N.' },
  facNeutral: { ru: 'НЕЙТРАЛЬНЫЙ', en: 'NEUTRAL' },
} as const;
