import { ARTIFACTS, LOC_MAP, SOL_EMERALD_DEFS } from './data';
import type {
  ActiveNarrativeEvent,
  ArtifactId,
  BiText,
  DialogueLine,
  EmeraldId,
  GameState,
  MapMystery,
  NarrativeChoice,
  PortraitId,
  RivalActorId,
  SolEmeraldId,
} from './types';

/** Computes actual success % (clamped 15..90) shown on bluff/persuasion choices & rolled on click */
export function computeChoiceChance(s: GameState, choice: NarrativeChoice): number | null {
  if (choice.chance === undefined) return null;
  let pct = choice.chance;
  const eggman = s.units.find((u) => u.kind === 'eggman');
  if (eggman) pct += Math.min(10, Math.floor(eggman.xp * 1.2));
  if (s.intel >= 120) pct += 6;
  else if (s.intel >= 70) pct += 3;
  if (s.researchedTechs.includes('sage_protocol')) pct += 8;
  return Math.max(15, Math.min(90, Math.round(pct)));
}

const line = (
  speaker: PortraitId,
  ruName: string,
  enName: string,
  expression: DialogueLine['expression'],
  ru: string,
  en: string,
): DialogueLine => ({
  speaker,
  speakerName: { ru: ruName, en: enName },
  expression,
  text: { ru, en },
});

const NAMES: Record<PortraitId, [string, string]> = {
  eggman: ['Д-р Эггман', 'Dr. Eggman'],
  orbot: ['Орбот', 'Orbot'],
  cubot: ['Кьюбот', 'Cubot'],
  metal_sonic: ['Метал Соник', 'Metal Sonic'],
  sage: ['Сэйдж', 'Sage'],
  sonic: ['Соник', 'Sonic'],
  tails: ['Тейлз', 'Tails'],
  knuckles: ['Наклз', 'Knuckles'],
  amy: ['Эми Роуз', 'Amy Rose'],
  shadow: ['Шедоу', 'Shadow'],
  rouge: ['Руж', 'Rouge'],
  omega: ['E-123 Омега', 'E-123 Omega'],
  vector: ['Вектор', 'Vector'],
  espio: ['Эспио', 'Espio'],
  charmy: ['Чарми', 'Charmy'],
  blaze: ['Блейз', 'Blaze'],
  silver: ['Сильвер', 'Silver'],
  tower: ['Ком. Тауэр', 'Cmdr. Tower'],
};

const L = (speaker: PortraitId, expression: DialogueLine['expression'], ru: string, en: string): DialogueLine => {
  const [rn, enN] = NAMES[speaker];
  return line(speaker, rn, enN, expression, ru, en);
};

let mSeq = 1;
const mid = (p = 'mys') => `${p}_${Date.now().toString(36)}_${mSeq++}`;

export function pickHiddenEmerald(s: GameState, preferId?: EmeraldId): EmeraldId | null {
  if (preferId && s.emeralds[preferId].holder.type === 'hidden') return preferId;
  const hidden = Object.values(s.emeralds).filter((e) => e.holder.type === 'hidden');
  if (hidden.length === 0) return null;
  return hidden[Math.floor(Math.random() * hidden.length)].id;
}

export function pickAvailableSolEmerald(s: GameState, preferId?: SolEmeraldId): SolEmeraldId | null {
  if (preferId && s.solEmeralds[preferId]?.holder.type === 'sol_dimension') return preferId;
  const pool = Object.values(s.solEmeralds).filter((e) => e.holder.type === 'sol_dimension');
  if (pool.length === 0) return null;
  return pool[0].id;
}

function attachMystery(
  s: GameState,
  eventKey: string,
  locationId: string,
  kind: MapMystery['kind'],
  title: BiText,
  clue: BiText,
  publicVisible: boolean,
  turnsLeft: number | null,
  emeraldId?: EmeraldId | null,
  accent?: string,
  solEmeraldId?: SolEmeraldId | null,
) {
  const id = mid('m');
  const emId = emeraldId ?? undefined;
  const solId = solEmeraldId ?? undefined;
  if (emId) {
    s.emeralds[emId].holder = { type: 'mystery', mysteryId: id, locationId };
    s.emeralds[emId].suspectedLocationId = locationId;
  }
  if (solId) {
    s.solEmeralds[solId].holder = { type: 'mystery', mysteryId: id, locationId };
  }
  const urgentClock = turnsLeft === null ? null : Math.max(3, Math.round(turnsLeft * 0.68));
  s.mysteries.push({
    id,
    eventKey,
    kind,
    title,
    clue,
    locationId,
    publicVisible,
    turnsLeft: urgentClock,
    maxTurns: urgentClock,
    emeraldId: emId,
    solEmeraldId: solId,
    urgent: turnsLeft !== null && turnsLeft <= 5,
    accent,
  });
}

function grantArtifact(s: GameState, prefer?: ArtifactId): ArtifactId | null {
  const pool = (Object.keys(ARTIFACTS) as ArtifactId[]).filter((a) => !s.artifacts.includes(a));
  if (pool.length === 0) return null;
  const pick = prefer && pool.includes(prefer) ? prefer : pool[0];
  s.artifacts.push(pick);
  if (pick === 'ark_biosample') {
    s.rivalProgress.shadowPlacation = Math.min(100, s.rivalProgress.shadowPlacation + 22);
  }
  return pick;
}

function grantEmerald(s: GameState, emId: EmeraldId, sourceLocationId: string) {
  const em = s.emeralds[emId];
  em.knownToEggman = true;
  em.suspectedLocationId = sourceLocationId;
  em.holder = { type: 'eggmobile' };
  s.totalEmeraldsCaptured += 1;
  s.pendingEmerald = {
    emeraldId: emId,
    sourceLocationId,
    isFirstTime: !s.firstEmeraldStored,
  };
}

export function grantSolEmerald(s: GameState, solId: SolEmeraldId) {
  s.solEmeralds[solId].holder = { type: 'deathegg' };
  s.discoveredSolEmeralds = true;
  s.totalEmeraldsCaptured += 1;
}

export function grantMasterEmerald(s: GameState) {
  s.masterEmerald.holder = { type: 'deathegg' };
  s.masterEmerald.stolenEver = true;
  s.discoveredMasterEmerald = true;
  s.rivalProgress.knucklesVendetta = 100;
  s.rivalProgress.heroesVendetta = Math.min(100, s.rivalProgress.heroesVendetta + 45);
  s.rivals.knuckles.spotted = true;
  s.rivals.knuckles.spottedTurns = 6;
}

export function makeCoreEvent(id: string, ctxLocId?: string): ActiveNarrativeEvent | null {
  const locName = ctxLocId && LOC_MAP[ctxLocId] ? LOC_MAP[ctxLocId].name : { ru: 'секторе', en: 'sector' };

  switch (id) {
    case 'intro':
      return {
        id: 'intro',
        tag: { ru: 'АКТ I // МОСТИК ЯЙЦА СМЕРТИ', en: 'ACT I // DEATH EGG BRIDGE' },
        tone: 'crimson',
        title: { ru: 'ВОЗВРАЩЕНИЕ НА ОРБИТУ', en: 'BACK IN ORBIT' },
        lines: [
          L('orbot', 'alert',
            'С пробуждением, босс! Яйцо Смерти снова держит орбиту, а центральное хранилище на семь Изумрудов Хаоса полностью готово к приёму. Правда, у меня папка плохих новостей: G.U.N. стянули войска на западном материке, а Соник снова на свободе.',
            'Welcome back, boss! The Death Egg is holding orbit, and the 7-slot Chaos Emerald vault is online and ready. Though I do have bad news: G.U.N. fortified the western continent, and Sonic is still on the loose.'),
          L('cubot', 'smug',
            'Зато я так надраил стёкла хранилища, что аж усы отражаются! Осталось только набить все семь ячеек!',
            'Hey, I polished the vault glass so bright you can see your mustache in it! Now we just gotta fill all seven slots!'),
          L('eggman', 'smug',
            'Превосходно! У нас есть заводы в Метрополисе и Скрэп Брейне, а скоро вся планета преклонится перед Эггманлендом. О-хо-хо-хо!',
            'Splendid! We have our foundries in Metropolis and Scrap Brain, and soon the entire globe will kneel before Eggmanland. O-ho-ho-ho!'),
          L('orbot', 'neutral',
            'Только один нюанс: ни один из семи Изумрудов Хаоса сейчас не светится на радарах. Придётся отслеживать слухи, странные помехи и аномалии по всему миру. С чего начнём, доктор?',
            'One catch: none of the seven Chaos Emeralds are currently showing on radar. We’ll have to chase rumors, weird anomalies, and leads across the globe. How shall we open, doctor?'),
        ],
        lineIdx: 0,
        choices: [
          {
            id: 'intro_aggro',
            label: { ru: '«Сначала сталь! Штампуйте бадников на максимум!»', en: '“Steel first! Crank the foundries to maximum!”' },
            sub: { ru: '+220 Лома, +12 Эгг-Пешек/Крабмитов в резерв', en: '+220 Scrap, +12 Crabmeats in reserve' },
            tone: 'crimson',
          },
          {
            id: 'intro_sci',
            label: { ru: '«Мозги побеждают мускулы. Запустите все лаборатории!»', en: '“Brains beat brawn. Overclock every lab!”' },
            sub: { ru: '+90 Науки, +25 Разведки', en: '+90 Science, +25 Intel' },
            tone: 'cyan',
          },
          {
            id: 'intro_hunt',
            label: { ru: '«Заправь Эггмобиль. Подкупи пару информаторов — ищем странности!»', en: '“Fuel the Eggmobile. Slip Rings to informants — find me weird leads!”' },
            sub: { ru: '-150 Колец, раньше появится первая загадка', en: '-150 Rings, triggers an early mystery lead' },
            tone: 'emerald',
            costRings: 150,
          },
        ],
      };

    case 'first_emerald':
      return {
        id: 'first_emerald',
        tag: { ru: 'ПРОРЫВ // АРТЕФАКТ ХАОСА', en: 'BREAKTHROUGH // CHAOS RELIC' },
        tone: 'emerald',
        title: { ru: 'ПЕРВЫЙ ИЗ СЕМИ!', en: 'FIRST OF SEVEN!' },
        lines: [
          L('eggman', 'smug',
            'ХА! Посмотрите на это сияние! Первый Изумруд Хаоса наконец-то в моих перчатках! О-хо-хо-хо-хо!',
            'HA! Gaze upon that brilliance! The first Chaos Emerald is finally resting in my gloves! O-ho-ho-ho-ho!'),
          L('orbot', 'neutral',
            'Поздравляю, доктор! Выберите, куда его поместить: в центральное хранилище Яйца Смерти, в Генератор любой вашей базы ради мощного буста... или оставьте прямо в Эггмобиле.',
            'Congratulations, doctor! Choose where to house it: the Death Egg’s central vault, a surface base Generator for a huge output boost... or right inside your Eggmobile.'),
          L('orbot', 'alert',
            'Только помните: в Эггмобиле и на наземных базах за ним обязательно начнут охотиться Соник, Руж, Шедоу и агенты G.U.N.!',
            'Just remember: carry it in your Eggmobile or leave it on a surface base, and Sonic, Rouge, Shadow, and G.U.N. will absolutely come hunting for it!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: 'Выбрать место хранения', en: 'Choose storage vault' }, tone: 'emerald' }],
      };

    case 'overload_discovery':
      return {
        id: 'overload_discovery',
        tag: { ru: 'ВСЕ ПО МЕСТАМ!! // КАТАСТРОФА', en: 'ALL HANDS ON DECK!! // CATASTROPHE' },
        tone: 'white',
        title: { ru: 'ЧТО ТОЛЬКО ЧТО ПРОИЗОШЛО?!', en: 'WHAT JUST HAPPENED?!' },
        lines: [
          L('cubot', 'alert',
            'ОЙ-ОЙ-ОЙ!! ПОЧЕМУ ОНИ ТАК ГУДЯТ?! ПОЧЕМУ ВСЁ БЕЛОЕ?! ААААААА!! МОИ СЕНСОРЫ!!',
            'UH-OH!! WHY ARE THEY HUMMING LIKE THAT?! WHY IS EVERYTHING WHITE?! AAAAAAAH!! MY OPTICS!!'),
          L('orbot', 'alert',
            'БОЖЕ МОЙ, ДОКТОР!! Два Изумруда в одном хранилище вступили в чудовищный резонанс! Столп белого света прошил обшивку прямо в космос — его увидела ВСЯ ПЛАНЕТА!!',
            'OH MY GOD, DOCTOR!! Two Emeralds inside the same vault just collided in a violent resonance cascade! A white pillar of light blew straight into space — the ENTIRE PLANET saw it!!'),
          L('eggman', 'angry',
            'ЧЁРТ ВОЗЬМИ!! Все радары погасли, станция мертва! Оказывается, голые Изумруды ОТТАЛКИВАЮТ друг друга, если корпус не оснащён фазовой изоляцией! Как только вернём питание — я срочно спроектирую Демпферы Хаоса в Лаборатории!',
            'CONFOUND IT!! Every radar is dead, the entire station is dark! Raw Emeralds violently REPEL each other unless the vault has phase isolation! The second we reboot power, I’m inventing Chaos Dampeners in the Lab!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: 'СРОЧНО ЧИНИТЬ ЯЙЦО СМЕРТИ!', en: 'EMERGENCY REBOOT DEATH EGG!' }, tone: 'crimson' }],
      };

    case 'deathegg_raid':
      return {
        id: 'deathegg_raid',
        tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ШТУРМ ЯЙЦА СМЕРТИ', en: 'ALL HANDS ON DECK!! // DEATH EGG ASSAULT' },
        tone: 'crimson',
        title: { ru: 'ЦИТАДЕЛЬ В ОГНЕ!', en: 'CITADEL UNDER SIEGE!' },
        lines: [
          L('tower', 'angry',
            'Эггман! Мы засекли избыточную орбитальную сигнатуру! Военно-космический десант уже на подходе — отдай Изумруды или мы выжжем твою станцию!',
            'Eggman! We detected runaway orbital energy signatures! Our strike shuttles are already inbound — surrender the Emeralds or we burn your station!'),
          L('orbot', 'alert',
            'БОСС!! Бронировка пробита в двух местах, стабильность падает, а крейсеры G.U.N. берут нас в кольцо!!',
            'BOSS!! Hull breached in two sections, containment stability is dropping, and G.U.N. cruisers are boxing us in!!'),
          L('sonic', 'smug',
            'Эй, жирный шар! Может, хватит прятать камни? Мы с Наклзом уже в доке!',
            'Hey, big metal meatball! Maybe stop hoarding gems? Knuckles and I are already in the docking bay!'),
        ],
        lineIdx: 0,
        choices: [
          { id: 'overclock', label: { ru: 'Включить все реакторы и протаранить крейсеры!', en: 'Redline every engine and ram their cruisers!' }, sub: { ru: '-350 Лома — сбиваем осаду, Restore стабильность +30', en: '-350 Scrap — breaks siege, +30 stability' }, tone: 'crimson', costScrap: 350, chance: 62 },
          { id: 'jettison', label: { ru: 'Выбросить 1 Изумруд в космос как отвлекающий маятник', en: 'Jettison 1 Emerald as a decoy flare' }, sub: { ru: 'Теряем Изумруд, но снимаем осаду полностью', en: 'Lose 1 Emerald, siege fully lifted' }, tone: 'amber' },
          { id: 'sage', label: { ru: '[СЭЙДЖ] Взломать навигацию флота G.U.N.', en: '[SAGE] Spoof the G.U.N. fleet navigation' }, sub: { ru: 'Осада полностью снята без потерь (+30 Def)', en: 'Siege lifted with zero losses (+30 Def)' }, tone: 'purple', reqTech: 'sage_protocol' },
          { id: 'brace', label: { ru: 'Закрыть люки и пережить обстрел', en: 'Seal the bulkheads and tank it' }, sub: { ru: 'Безопасно, но -25 стабильности и -240 Колец', en: 'Safe, but -25 stability & -240 Rings' }, tone: 'neutral' },
        ],
      };

    case 'master_disappearance':
      return {
        id: 'master_disappearance',
        tag: { ru: 'НОВОСТИ // ОСТРОВ АНГЕЛА', en: 'BREAKING NEWS // ANGEL ISLAND' },
        tone: 'purple',
        title: { ru: 'МАСТЕР-ИЗУМРУД ИСЧЕЗ!', en: 'THE MASTER EMERALD VANISHED!' },
        lines: [
          L('orbot', 'alert',
            'Доктор, только что Наклз поднял тревогу на весь мир: Мастер-Изумруд исчез с алтаря Острова Ангела! Он клянётся, что это ваша работа!',
            'Doctor, Knuckles just raised a global alarm: the Master Emerald vanished from the Angel Island altar! He swears it’s your doing!'),
          L('rouge', 'smug',
            'Ой... а я как раз видела, как над островом мелькнула фиолетовая молния. Блейз тут ни при чём, честно-честно~',
            'Ooh... I just happened to see a violet flash above the island. Blaze wasn’t involved, promise~'),
          L('knuckles', 'angry',
            'ЭГГМАН!! Я ЗНАЮ, ЧТО ЭТО ТЫ! ЕСЛИ НАЙДЁШЬ КАМЕНЬ РАНЬШЕ МЕНЯ — Я РАЗНЕСУ ТЕБЯ НА ЧАСТИ!',
            'EGGMAN!! I KNOW IT WAS YOU! IF YOU FIND THAT GEM BEFORE I DO — I’LL TEAR YOU APART!'),
        ],
        lineIdx: 0,
        choices: [
          { id: 'trail', label: { ru: 'Перехватить фиолетовый след Блейз!', en: 'Track the violet Blaze signature!' }, sub: { ru: 'Открывает загадку Мастер-Изумруда (5 х.) + Блейз враждебна', en: 'Spawns Master Emerald mystery (5T) + Blaze hostile' }, tone: 'purple' },
          { id: 'frame', label: { ru: '[ФАЛЬШИВКА] Подбросить поддельный след на базу G.U.N.', en: '[DECOY] Plant a fake trail on a G.U.N. base' }, sub: { ru: 'Успех: Наклз и G.U.N. ссорятся. Провал: Наклз идёт на вас!', en: 'Success: Knuckles & G.U.N. clash. Fail: Knuckles charges you!' }, tone: 'amber', chance: 44 },
          { id: 'ignore', label: { ru: '«Мне некогда охотиться за камнями смотрителя»', en: '“I have no time for a guardian’s rock”' }, sub: { ru: 'Камень остаётся спрятанным (можно найти позже)', en: 'Gem stays hidden (can be found later)' }, tone: 'neutral' },
        ],
      };

    case 'sol_emerald_first':
      return {
        id: 'sol_emerald_first',
        tag: { ru: 'НЕВЕРОЯТНОЕ ОТКРЫТИЕ!! // СОЛ', en: 'STUNNING DISCOVERY!! // SOL' },
        tone: 'amber',
        title: { ru: 'СОЛ-ИЗУМРУДЫ?! ИХ ЕЩЁ СЕМЬ!!', en: 'SOL EMERALDS?! THERE ARE SEVEN MORE!!' },
        lines: [
          L('eggman', 'smug',
            'СТОП... ЭТО НЕ ИЗУМРУД ХАОСА! Прямоугольная огранка, пылающая солнечная энергия... ЭТО СОЛ-ИЗУМРУД ИЗ ИЗМЕРЕНИЯ БЛЕЙЗ!!',
            'WAIT... THIS ISN’T A CHAOS EMERALD! Rectangular cut, blazing solar fire... IT’S A SOL EMERALD FROM BLAZE’S DIMENSION!!'),
          L('orbot', 'alert',
            'Сканер сошёл с ума, босс! Его сигнатура резонирует с ещё ШЕСТЬЮ такими же камнями! Я добавил отдельную панель Сол-Изумрудов прямо под вашими Изумрудами Хаоса!',
            'The scanner is going haywire, boss! Its signature resonates with SIX more just like it! I added a dedicated Sol Emerald row right underneath your Chaos Emeralds HUD!'),
          L('blaze', 'angry',
            'НЕ СМЕЙ ПРИКАСАТЬСЯ К СОЛ-ИЗУМРУДУ, ЭГГМАН! Я верну его — даже если мне придётся сжечь твою станцию дотла!',
            'DO NOT DARE TOUCH A SOL EMERALD, EGGMAN! I will take it back — even if I must reduce your citadel to cinders!'),
          L('eggman', 'smug',
            'О-ХО-ХО-ХО!! Семь Изумрудов Хаоса были лишь разминкой! Охота за Сол-Изумрудами началась!',
            'O-HO-HO-HO!! Seven Chaos Emeralds were just the warm-up! The hunt for the Sol Emeralds has begun!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«ЗАБЕРУ ИХ ВСЕ!!»', en: '“I’LL CLAIM THEM ALL!!”' }, tone: 'amber' }],
      };

    case 'master_emerald_stolen':
      return {
        id: 'master_emerald_stolen',
        tag: { ru: 'ВЕЛИЧАЙШЕЕ ОГРАБЛЕНИЕ!!', en: 'THE ULTIMATE HEIST!!' },
        tone: 'emerald',
        title: { ru: 'МАСТЕР-ИЗУМРУД НАШ!!', en: 'THE MASTER EMERALD IS OURS!!' },
        lines: [
          L('cubot', 'alert',
            'ОГО-ГО!! БОСС, КАКОЙ ОН ОГРОМНЫЙ!! Еле пролез в грузовой шлюз Яйца Смерти!!',
            'WHOA!! BOSS, IT’S HUGE!! It barely fit through the Death Egg cargo bay!!'),
          L('eggman', 'smug',
            'МАСТЕР-ИЗУМРУД!! НАКОНЕЦ-ТО!! (+60 Энергии, +20% ATK всех бадников!) Остров Ангела падает в океан, а вся мощь древних ехидн теперь в моих руках! О-ХО-ХО-ХО-ХО!!',
            'THE MASTER EMERALD!! AT LAST!! (+60 Power, +20% all Badnik ATK!) Angel Island drops to the sea, and the ancient power of the echidnas is MINE! O-HO-HO-HO-HO!!'),
          L('knuckles', 'angry',
            'ЭЭЭЭГГМАААААН!! *удар в камеру, треск стекла* ВЕРНИ МАСТЕР-ИЗУМРУД!! Я РАЗНЕСУ КАЖДЫЙ ТВОЙ ЗАВОД, ПОКА НЕ ВЫРВУ ЕГО ОБРАТНО!!',
            'EEEEGGMAAAAN!! *punches the comms camera* GIVE BACK THE MASTER EMERALD!! I WILL SMASH EVERY SINGLE FACTORY YOU OWN UNTIL I RIP IT BACK!!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«Попробуй дотянуться, ехидна!»', en: '“Try and reach orbit, echidna!”' }, tone: 'emerald' }],
      };

    case 'metal_unlocked':
      return {
        id: 'metal_unlocked',
        tag: { ru: 'ПРОЕКТ ЗАВЕРШЁН', en: 'PROJECT COMPLETE' },
        tone: 'cyan',
        title: { ru: 'ПРОБУЖДЕНИЕ МЕТАЛ СОНИКА', en: 'METAL SONIC AWAKENS' },
        lines: [
          L('metal_sonic', 'angry',
            '[КАЛИБРОВКА ЗАВЕРШЕНА. ЦЕЛЬ: СОНИК И ЛЮБОЙ НОСИТЕЛЬ ИЗУМРУДА. СКОРОСТЬ: МАХ 4.]',
            '[CALIBRATION COMPLETE. TARGET: SONIC & ALL EMERALD CARRIERS. VELOCITY: MACH 4.]'),
          L('eggman', 'smug',
            'Моё величайшее творение! Можешь отправлять его на прямой перехват героев прямо по карте — он вступит в бой сразу по прибытии!',
            'My finest creation! Send him straight onto any rival hero on the map — he will engage automatically on arrival!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«Вперёд, Метал!»', en: '“Fly, Metal!”' }, tone: 'cyan' }],
      };

    case 'sage_unlocked':
      return {
        id: 'sage_unlocked',
        tag: { ru: 'КИБЕР-ИИ В СЕТИ', en: 'CYBER-AI ONLINE' },
        tone: 'crimson',
        title: { ru: 'ПРОТОКОЛ «СЭЙДЖ»', en: 'PROTOCOL SAGE' },
        lines: [
          L('sage', 'neutral',
            'Здравствуй, отец. Все контуры Яйца Смерти синхронизированы. Я готова развернуться на карте: отправь меня на любой вражеский сектор, и я взломаю их оборону и проекты G.U.N. — а ещё мои модели помогут тебе перехитрить героев в переговорах.',
            'Hello, Father. All Death Egg conduits are synchronized. I am ready to deploy on the map: send me to any hostile sector to hack their defenses and G.U.N. projects — plus my predictive models boost your persuasion odds in every confrontation.'),
          L('eggman', 'smug',
            'Ах, Сэйдж... Наконец-то достойный собеседник на этом мостике! (Орбот, Кьюбот — не мешайтесь под ногами.)',
            'Ah, Sage... Finally an intellect worthy of this bridge! (Orbot, Cubot — stand in the corner.)'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«Добро пожаловать в Империю.»', en: '“Welcome to the Empire.”' }, tone: 'crimson' }],
      };

    case 'pillar_sonic_shadow':
      return {
        id: 'pillar_sonic_shadow',
        tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ВСПЫШКА', en: 'ALL HANDS ON DECK!! // FLASH' },
        tone: 'white',
        title: { ru: `СТОЛП СВЕТА: ${locName.ru.toUpperCase()}!`, en: `PILLAR OF LIGHT: ${locName.en.toUpperCase()}!` },
        focusLocationId: ctxLocId,
        lines: [
          L('orbot', 'alert',
            `ДОКТОР! Датчики зашкалили! Над ${locName.ru} только что ударил гигантский столб чистого белого света — его видно с орбиты!!`,
            `DOCTOR! Sensors just blew past redline! A colossal pillar of pure white light just erupted above ${locName.en} — visible from orbit!!`),
          L('sonic', 'alert',
            'Эй, Шедоу! Отойди от моего камня — стоп, ТЫ ТОЖЕ ЧТО-ТО НЁС?! Чёрт, нас сейчас весь мир засечёт!!',
            'Hey Shadow! Back off — wait, YOU were carrying one too?! Aw man, the whole planet just saw that!!'),
          L('shadow', 'angry',
            'Исчезни, синий. Или я заберу оба.',
            'Step aside, blue. Or I take both.'),
          L('eggman', 'smug',
            'О-ХО-ХО-ХО!! Там минимум ДВА Изумруда в одной точке!! Все фракции уже мчатся туда — бросайте всё и летите!!',
            'O-HO-HO-HO!! There are at least TWO Emeralds right there!! Every faction on Earth is racing for it — scramble EVERYTHING!!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«ВСЕ СИЛЫ В ТОЧКУ ВСПЫШКИ!»', en: '“ALL UNITS TO THE BEAM!”' }, tone: 'amber' }],
      };

    case 'pillar_gun_convoy':
      return {
        id: 'pillar_gun_convoy',
        tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ВСПЫШКА', en: 'ALL HANDS ON DECK!! // FLASH' },
        tone: 'white',
        title: { ru: `АВАРИЯ G.U.N. В ${locName.ru.toUpperCase()}!`, en: `G.U.N. ACCIDENT AT ${locName.en.toUpperCase()}!` },
        focusLocationId: ctxLocId,
        lines: [
          L('tower', 'angry',
            `[ПЕРЕХВАТ G.U.N.] ...Кто-нибудь слышит?! Конвой в ${locName.ru} свёз два контейнера «Класс-Омега» в один ангар! Сдерживание лопнуло — оцепляйте периметр, пока Эггман и герои не прилетели!!`,
            `[G.U.N. INTERCEPT] ...Does anyone copy?! The convoy at ${locName.en} put two Class-Omega crates in the same hangar! Containment snapped — lock down the perimeter before Eggman or the heroes show up!!`),
          L('eggman', 'smug',
            'Некомпетентные солдафоны! Броневик разнесло на куски — там точно валяется Изумруд Хаоса! ВПЕРЁД!',
            'Incompetent bureaucrats! They blew their own vault apart — there is a Chaos Emerald lying right in the rubble! MOVE!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«УСПЕТЬ ПЕРВЫМ!»', en: '“GET THERE FIRST!”' }, tone: 'amber' }],
      };

    case 'pillar_blaze_knuckles':
      return {
        id: 'pillar_blaze_knuckles',
        tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ВСПЫШКА', en: 'ALL HANDS ON DECK!! // FLASH' },
        tone: 'white',
        title: { ru: `РЕЗОНАНС В ${locName.ru.toUpperCase()}!`, en: `RESONANCE AT ${locName.en.toUpperCase()}!` },
        focusLocationId: ctxLocId,
        lines: [
          L('knuckles', 'angry',
            'Кто ты такая и почему твой камень чуть не поджарил мне перчатки?!',
            'Who are you and why did your gem nearly blow the roof off my gloves?!'),
          L('blaze', 'alert',
            'Я Блейз. Твоя реликвия вступила в реакцию с моим камнем... Сейчас сюда сбегутся все охотники планеты.',
            'I am Blaze. Your relic resonated violently with mine... Every hunter on this world is about to descend on us.'),
          L('eggman', 'smug',
            'Два горячих упрямца посреди гигантского маяка света! Это просто подарок судьбы!',
            'Two hot-headed guardians standing inside a giant beacon of light! What a gift!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«Выдвигаемся!»', en: '“Roll out!”' }, tone: 'amber' }],
      };

    case 'act2_gun_shadow':
      return {
        id: 'act2_gun_shadow',
        tag: { ru: 'АКТ II // ЭСКАЛАЦИЯ', en: 'ACT II // ESCALATION' },
        tone: 'crimson',
        title: { ru: 'МИР ПРОСЫПАЕТСЯ', en: 'THE WORLD STRIKES BACK' },
        lines: [
          L('tower', 'angry',
            'Эггман! Хватит игр! Объединённая Федерация объявила военное положение. Все три корпуса G.U.N. переходят в контрнаступление, а гарнизоны приведены в полную готовность!',
            'Eggman! Time is up! The United Federation has declared martial law. All three G.U.N. corps are launching counter-offensives, and every garrison is locking down!'),
          L('shadow', 'neutral',
            'Не втягивай меня в эту войну, Доктор. Держись подальше от ARK — и мои клинки останутся в ножнах. Выведешь из себя — я буду бить прямо в твой тыл.',
            'Leave me out of your war, Doctor. Stay off the ARK and keep my respect — or I will teleport straight into your rear factories.'),
          L('eggman', 'smug',
            'Прекрасно! Наконец-то достойное сопротивление! Стройте бастионы, копите бадников — начинается настоящая война!',
            'Splendid! Finally some worthy resistance! Fortify your bastions, raise your legions — the real war begins!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«Пусть попробуют!»', en: '“Let them try!”' }, tone: 'crimson' }],
      };

    case 'act3_ascendant':
      return {
        id: 'act3_ascendant',
        tag: { ru: 'АКТ III // ФИНАЛЬНЫЙ РУБЕЖ', en: 'ACT III // ENDGAME' },
        tone: 'amber',
        title: { ru: 'СУВЕРЕНИТЕТ ЭГГМАНА', en: 'EGGMAN ASCENDANT' },
        lines: [
          L('eggman', 'smug',
            'Взгляните на карту! Мы в шаге от бессмертной славы! Завершите Фазу V Яйца Смерти с 5 Изумрудами внутри — или захватите 60% планеты вместе с Централ-Сити!',
            'Look upon the map! We stand inches from immortal glory! Complete Death Egg Phase V with 5 Emeralds inside — or conquer 60% of the globe including Central City!'),
          L('amy', 'angry',
            'Ребята, Эггман зашёл слишком далеко! Соник, Тейлз, Наклз, Хаотикс — ВСЕ НА ЗАЩИТУ ПЛАНЕТЫ!',
            'Everyone, Eggman has gone way too far! Sonic, Tails, Knuckles, Chaotix — ALL HANDS TO SAVE THE PLANET!'),
        ],
        lineIdx: 0,
        choices: [{ id: 'ok', label: { ru: '«К ПОБЕДЕ!»', en: '“TO VICTORY!”' }, tone: 'amber' }],
      };

    default:
      return null;
  }
}

export interface WorldEventDef {
  id: string;
  weight: number;
  minTurn: number;
  maxTurn?: number;
  condition?: (s: GameState) => boolean;
  build: (s: GameState) => ActiveNarrativeEvent;
}

/** 26 UNIQUE, ONCE-IN-A-LIFETIME INTERACTIVE EVENTS — never repeated in the same campaign! */
export const EVENT_DECK: WorldEventDef[] = [
  // 1. Cryptic Vanished Express (Rail Canyon)
  {
    id: 'ev_vanished_express',
    weight: 4,
    minTurn: 2,
    build: () => ({
      id: 'ev_vanished_express',
      tag: { ru: 'СТРАННАЯ ЗАЦЕПКА // EGG-NET', en: 'STRANGE LEAD // EGG-NET' },
      tone: 'cyan',
      title: { ru: 'ИСЧЕЗНУВШИЙ БРОНЕПОЕЗД', en: 'THE VANISHED EXPRESS' },
      focusLocationId: 'rail_canyon',
      lines: [
        L('orbot', 'neutral',
          'Доктор Эггман, мы перехватили оборванный радиосигнал из Рельсового Каньона. Сверхсекретный бронепоезд G.U.N. без номера заехал в туннель 14... и не выехал с другой стороны.',
          'Dr. Eggman, we intercepted a cut-off distress ping from Rail Canyon. An unmarked G.U.N. armored mag-train entered Tunnel 14... and never came out the other side.'),
        L('cubot', 'alert',
          'Ой, призраки?! Я слышал, там водится призрак сбитого Мотобага!',
          'Ooh, ghosts?! I heard that tunnel is haunted by a flat Motobug!'),
        L('orbot', 'alert',
          'Официально поезд вёз «офисную бумагу». Но датчики поймали странный магнитный скачок за секунду до тишины. Что прикажете?',
          'Officially the train carried “office stationery.” Yet sensors spiked magnetically one second before silence. Your orders?'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Отметить туннель — проверю лично!', en: 'Mark the tunnel — I’ll inspect it myself!' }, sub: { ru: 'Создаёт загадку в Рельсовом Каньоне (7 х.)', en: 'Spawns mystery in Rail Canyon (7T)' }, tone: 'emerald' },
        { id: 'probe', label: { ru: 'Запустить скрытый дрон-разведчик', en: 'Send a covert recon probe' }, sub: { ru: '-150 Колец — узнаем правду сразу', en: '-150 Rings — peek right now' }, tone: 'cyan', costRings: 150 },
        { id: 'ignore', label: { ru: 'Ерунда, очередная авария G.U.N.', en: 'Nonsense, just another G.U.N. wreck.' }, sub: { ru: 'Пропустить (+15 Разведки)', en: 'Skip (+15 Intel)' }, tone: 'neutral' },
      ],
    }),
  },

  // 2. Ghost Broadcast of Studiopolis
  {
    id: 'ev_ghost_broadcast',
    weight: 4,
    minTurn: 2,
    build: () => ({
      id: 'ev_ghost_broadcast',
      tag: { ru: 'СТРАННЫЙ СИГНАЛ // ЭФИР', en: 'STRANGE SIGNAL // BROADCAST' },
      tone: 'purple',
      title: { ru: 'ПИРАТСКИЙ ЭФИР СТУДИОПОЛИСА', en: 'THE GHOST BROADCAST' },
      focusLocationId: 'studiopolis',
      lines: [
        L('cubot', 'alert',
          'Босс! Я смотрел свой любимый сериал, а тут в Студиополисе все телебашни начали крутить наш вчерашний ужин... задом наперёд!!',
          'Boss! I was watching my favorite soap opera when every tower in Studiopolis started broadcasting last night’s dinner... BACKWARDS!!'),
        L('orbot', 'alert',
          'Это не шутка, доктор. Главный передатчик искажает время на четыре секунды вокруг студии. Местные думают, что это реклама нового фильма. А я сомневаюсь...',
          'He’s not joking, doctor. The main transmitter is warping local time by four seconds. Civilians think it’s a movie stunt. I have doubts...'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'investigate', label: { ru: 'Пометить башню — разберусь лично!', en: 'Flag the tower — I’ll inspect it myself!' }, sub: { ru: 'Загадка в Студиополисе (7 х.)', en: 'Mystery in Studiopolis (7T)' }, tone: 'emerald' },
        { id: 'hijack', label: { ru: 'Перехватить волну — крутить «Eggman TV»!', en: 'Hijack the wave — blast Eggman TV!' }, sub: { ru: '+280 Колец, +10 тревоги G.U.N.', en: '+280 Rings, +10 G.U.N. alert' }, tone: 'amber' },
        { id: 'record', label: { ru: 'Записать искажение для лаборатории', en: 'Record the temporal distortion for the lab' }, sub: { ru: '+95 Науки, +15 Разведки', en: '+95 Science, +15 Intel' }, tone: 'cyan' },
      ],
    }),
  },

  // 3. Sonic Crashes the Frequency!
  {
    id: 'ev_sonic_call',
    weight: 4,
    minTurn: 3,
    build: () => ({
      id: 'ev_sonic_call',
      tag: { ru: 'ВХОДЯЩИЙ ВЗЛОМ!!', en: 'INCOMING HIJACK!!' },
      tone: 'cyan',
      title: { ru: 'НЕЗВАНЫЙ ГОСТЬ В ЭФИРЕ', en: 'UNINVITED CALLER' },
      lines: [
        L('sonic', 'smug',
          'Йоу, Яйцеголовый! *хруст чили-дога* Крутой ремонт на орбите! Только ты опять забыл поменять пароль от видеосвязи — «Eggman123», серьёзно?!',
          'Yo, Egghead! *chomp* Nice orbital paint job! Still forgot to change the video-link password — “Eggman123”, seriously?!'),
        L('eggman', 'angry',
            'КЬЮБОТ!! КТО ТЕБЕ РАЗРЕШИЛ СТАВИТЬ ТАКОЙ ПАРОЛЬ?!',
            'CUBOT!! WHO TOLD YOU TO PICK THAT PASSWORD?!'),
        L('cubot', 'neutral',
          'Ну... там было ещё «!» в конце, для надёжности!',
          'Hey... there was an exclamation mark at the end for extra security!'),
        L('sonic', 'smug',
          'Ладно, без обид, док! Заглядывай на огонёк — если, конечно, успеешь за мной. Покеда!',
          'Anyway, no hard feelings, doc! Drop by sometime — if your bucket of bolts can keep up! Catch ya!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'trace', label: { ru: '«Тяни время, Орбот — ТРАССИРУЙ ЕГО СИГНАЛ!»', en: '“Stall him, Orbot — TRACE HIS SIGNAL!”' }, sub: { ru: '-20 Разведки — раскроет Соника и Тейлза на 5 ходов', en: '-20 Intel — exposes Sonic & Tails for 5 turns' }, tone: 'cyan', costIntel: 20, chance: 72 },
        { id: 'taunt', label: { ru: '«Блефуй! Скажи, что нашёл Изумруд в пустыне!»', en: '“Bluff! Claim we found an Emerald in the desert!”' }, sub: { ru: 'Успех: уводит Соника. Провал: он смеётся и бьёт по вам!', en: 'Success: baits Sonic away. Fail: he laughs & hunts you!' }, tone: 'amber', chance: 48 },
        { id: 'scream', label: { ru: 'Включить в микрофон 190-децибельную сирену', en: 'Blast a 190-decibel feedback screech down the line' }, sub: { ru: 'Соник оглушён (2 х.), но тревога героев +12', en: 'Stuns Sonic (2T), +12 Hero alert' }, tone: 'crimson' },
        { id: 'hangup', label: { ru: 'Стиснуть зубы и сменить пароль на 64 символа', en: 'Grind teeth and rotate to a 64-char password' }, sub: { ru: '+65 Науки, безопасно', en: '+65 Science, safe' }, tone: 'neutral' },
      ],
    }),
  },

  // 4. Singing Ice of Holoska (Big Island!)
  {
    id: 'ev_singing_ice',
    weight: 4,
    minTurn: 4,
    build: () => ({
      id: 'ev_singing_ice',
      tag: { ru: 'СЕЙСМО-АНОМАЛИЯ // СЕВЕР', en: 'SEISMIC ANOMALY // NORTH' },
      tone: 'cyan',
      title: { ru: 'ПОЮЩИЙ ЛЁД ХОЛОСКИ', en: 'THE SINGING ICE' },
      focusLocationId: 'holoska',
      lines: [
        L('orbot', 'neutral',
          'Доктор Эггман... под ледником Большого Острова (Холоска) проснулся странный ритмичный гул. Он звучит точь-в-точь как гигантское сердце — удар каждые три секунды.',
          'Dr. Eggman... something rhythmic just woke up beneath the Great Glacial Island (Holoska). It sounds precisely like a colossal heartbeat — once every three seconds.'),
        L('eggman', 'smug',
          'На Большом Острове всегда зарыты самые интересные игрушки! Неужели древний робот... или кое-что ещё более ценное?',
          'The Great Island always buries the finest toys! An ancient war-machine... or something far more precious?'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Выслать координаты на карту — я раскопаю его!', en: 'Pin the glacier — I’ll dig it up myself!' }, sub: { ru: 'Загадка в Холоске (9 х.)', en: 'Mystery in Holoska (9T)' }, tone: 'emerald' },
        { id: 'blast', label: { ru: 'Растопить лёд орбитальным лазером издалека', en: 'Melt the ice from orbit right now' }, sub: { ru: 'Успех: быстрый артефакт/лут. Провал: тревожит героев!', en: 'Success: instant relic/loot. Fail: alerts Heroes!' }, tone: 'amber', chance: 55 },
        { id: 'listen', label: { ru: 'Отправить сейсмо-дрон слушать из-под воды', en: 'Drop an acoustic buoy beneath the shelf' }, sub: { ru: '+80 Науки, +20 Разведки', en: '+80 Science, +20 Intel' }, tone: 'cyan' },
      ],
    }),
  },

  // 5. Shadow Teleports Onto the Bridge!
  {
    id: 'ev_shadow_bridge',
    weight: 3,
    minTurn: 6,
    build: () => ({
      id: 'ev_shadow_bridge',
      tag: { ru: 'ТРЕВОГА // НЕЗВАНЫЙ ТЕЛЕПОРТ!!', en: 'BREACH ALERT // TELEPORT!!' },
      tone: 'crimson',
      title: { ru: 'ХАОС-КОНТРОЛЬ НА МОСТИКЕ', en: 'CHAOS CONTROL ON THE BRIDGE' },
      lines: [
        L('orbot', 'alert',
          'ААА! СИСТЕМЫ ЗАЩИТЫ ДАЖЕ НЕ ПИКНУЛИ!!',
          'AAAH! THE SECURITY GRID DIDN’T EVEN BLINK!!'),
        L('shadow', 'neutral',
          'Спокойно, Доктор. Если бы я пришёл за твоей головой, разговор бы уже закончился. У меня один вопрос: что ты собираешься делать с Колонией ARK?',
          'Relax, Doctor. If I had come for your head, this conversation would already be over. One question: what are your plans for Space Colony ARK?'),
        L('eggman', 'alert',
          'Кхм! *поправляет очки* Шедоу! В следующий раз хотя бы постучи в шлюз!',
          'Ahem! *adjusts glasses* Shadow! Next time at least knock on the airlock!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'files', label: { ru: 'Передать копию личных дневников Джеральда', en: 'Hand over a copy of Gerald’s private journals' }, sub: { ru: '-30 Разведки, +34 симпатии Шедоу (гарантия)', en: '-30 Intel, +34 Shadow placation (guaranteed)' }, tone: 'emerald', costIntel: 30 },
        { id: 'deal', label: { ru: '«G.U.N. снова вскрывают твоё дело на Острове-Тюрьме...»', en: '“G.U.N. is digging into your old files on Prison Island...”' }, sub: { ru: 'Успех: Шедоу бьёт G.U.N. Провал: он раскусит ложь (-28)!', en: 'Success: sends Shadow at G.U.N. Fail: sees right through it (-28)!' }, tone: 'amber', chance: 50 },
        { id: 'truth', label: { ru: '«Я не трону ARK, если ты не тронешь мои заводы. Сделка?»', en: '“I’ll stay off the ARK if you leave my factories alone. Deal?”' }, sub: { ru: 'Успех: +18 симпатии и мир 4 х. Бесплатно.', en: 'Success: +18 placation & calm 4T. Free.' }, tone: 'cyan', chance: 62 },
        { id: 'boast', label: { ru: '«ARK принадлежит Роботникам! Вон с моего корабля!»', en: '“The ARK belongs to Robotnik! Get off my ship!”' }, sub: { ru: '-25 симпатии Шедоу, +110 Науки от скана его ауры', en: '-25 Shadow placation, +110 Science from aura scan' }, tone: 'crimson' },
      ],
    }),
  },

  // 6. Cubot's Pirate Voice Chip + Espresso Cannons
  {
    id: 'ev_cubot_espresso',
    weight: 3,
    minTurn: 5,
    build: () => ({
      id: 'ev_cubot_espresso',
      tag: { ru: 'ИНЦИДЕНТ НА МОСТИКЕ', en: 'BRIDGE INCIDENT' },
      tone: 'amber',
      title: { ru: 'ПИРАТ КЬЮБОТ И КОФЕМАШИНА', en: 'PIRATE CUBOT & THE ESPRESSO BUS' },
      lines: [
        L('cubot', 'smug',
          'ЙО-ХО-ХО, КАПИТАН ЭГГМАН! Я тут починил свой голосовой чип, а заодно подключил вашу турбо-кофемашину к главному сборочному конвейеру!',
          'YARRR, CAP’N EGGMAN! Fixed me voice chip AND wired yer turbo espresso machine straight into the main Badnik assembly bus!'),
        L('orbot', 'alert',
          'Босс, половина Мотобагов теперь трясутся от кофеина и пахнут латте! Зато скорость сборки выросла вдвое... пока не рванул предохранитель.',
          'Boss, half our Motobugs are vibrating on pure caffeine and smell like French roast! Though assembly speed doubled... until a fuse blows.'),
        L('eggman', 'angry',
          'МОЙ ЛЮБИМЫЙ ЭСПРЕССО?!',
          'MY FAVORITE ESPRESSO MACHINE?!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'keep', label: { ru: '«Гениально! Оставить на 4 хода — пусть пашут!»', en: '“Wait — genius! Keep it running for 4 turns!”' }, sub: { ru: '+75 сборки сейчас и +15% ATK бадников (4 х.)', en: '+75 Assembly now & +15% Badnik ATK (4T)' }, tone: 'amber' },
        { id: 'sell', label: { ru: 'Продать «Эггман Эспрессо» в Казинополис!', en: 'Sell “Eggman Dark Roast” in Casinopolis!' }, sub: { ru: '+340 Колец, -0 потерь', en: '+340 Rings, zero risk' }, tone: 'emerald' },
        { id: 'fix', label: { ru: 'Переподключить по-человечески (-100 Лома)', en: 'Rewire it properly (-100 Scrap)' }, sub: { ru: '+80 Науки, бадники не перегреются', en: '+80 Science, clean schematics' }, tone: 'cyan', costScrap: 100 },
      ],
    }),
  },

  // 7. Team Chaotix Takes a Case!
  {
    id: 'ev_chaotix_case',
    weight: 3,
    minTurn: 5,
    build: () => ({
      id: 'ev_chaotix_case',
      tag: { ru: 'ВХОДЯЩИЙ ВЫЗОВ // ДЕТЕКТИВЫ', en: 'INCOMING HAIL // DETECTIVES' },
      tone: 'emerald',
      title: { ru: 'АГЕНТСТВО «ХАОТИКС» В ДЕЛЕ', en: 'TEAM CHAOTIX ON THE CASE' },
      lines: [
        L('vector', 'smug',
          'Алло, это Детективное Агентство Хаотикс! Кто-то анонимно нанял нас разыскать редчайший «драгоценный камень» — и все улики ведут через твои сектора, Эггман!',
          'Yo, Chaotix Detective Agency! Some anonymous client hired us to track down a priceless “sparkly gem” — and all clues run right through your turf, Eggman!'),
        L('espio', 'neutral',
          'Вектор... ты только что выдал злодею, что мы вышли на след.',
          'Vector... you just told our prime suspect we have a lead.'),
        L('charmy', 'smug',
          'Ага! И нам нужно оплатить аренду до пятницы!!',
          'Yeah! And rent is due on FRIDAY!!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'bribe', label: { ru: '«Аренда? Вот 450 Колец — продайте мне дело!»', en: '“Rent? Here’s 450 Rings — sell ME the client’s file!”' }, sub: { ru: '-450 Колец — реальная зацепка + мир на 6 х.', en: '-450 Rings — spawns real mystery lead & truce 6T' }, tone: 'emerald', costRings: 450 },
        { id: 'fake', label: { ru: 'Скормить им липовый адрес на Южном полюсе', en: 'Feed them a bogus address at the South Pole' }, sub: { ru: 'Успех: отвлечены на 5 х. Провал: Эспио чует подвох!', en: 'Success: distracted 5T. Fail: Espio smells the lie!' }, tone: 'cyan', chance: 46 },
        { id: 'threat', label: { ru: '«Сначала поймайте моих бадников, ящерица!»', en: '“Catch my Badniks first, lizard!”' }, sub: { ru: 'Раскрывает Вектора на карте (4 х.), злит Хаотикс', en: 'Exposes Vector (4T), angers Chaotix' }, tone: 'crimson' },
      ],
    }),
  },

  // 8. Casinopolis Triple-Seven Anomaly
  {
    id: 'ev_casinopolis_777',
    weight: 4,
    minTurn: 4,
    build: () => ({
      id: 'ev_casinopolis_777',
      tag: { ru: 'СВОДКА НОВОСТЕЙ // АНОМАЛИЯ', en: 'NEWS WIRE // ANOMALY' },
      tone: 'amber',
      title: { ru: 'БЕЗУМИЕ В КАЗИНОПОЛИСЕ', en: 'CASINOPOLIS TRIPLE-SEVEN' },
      focusLocationId: 'casinopolis',
      lines: [
        L('orbot', 'alert',
          'Доктор! В Казинополисе прямо сейчас все 14 000 игровых автоматов одновременно выдали 777! А все металлические монеты в городе притянуло к стене VIP-хранилища!',
          'Doctor! Every single one of the 14,000 slot machines in Casinopolis just hit 777 simultaneously! And every coin in the city is pulling toward the VIP vault wall!'),
        L('cubot', 'smug',
          'А может туда просто зашла Руж? Или это Изумруд?!',
          'Maybe Rouge just walked past? Or is it an Emerald?!'),
        L('eggman', 'smug',
          'Надо проверить — и заодно конфисковать весь джекпот!',
          'We must check immediately — and confiscate that jackpot while we’re at it!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Отметить VIP-хранилище — вылетаю!', en: 'Mark the VIP vault — heading there!' }, sub: { ru: 'Загадка в Казинополисе (6 х.) — ПУБЛИЧНАЯ', en: 'Mystery in Casinopolis (6T) — PUBLIC' }, tone: 'emerald' },
        { id: 'rob', label: { ru: 'Взломать кассу удалённо (+380 Колец)', en: 'Skim the casino bank remotely (+380 Rings)' }, sub: { ru: '+380 Колец без риска', en: '+380 Rings, safe payout' }, tone: 'amber' },
        { id: 'bet', label: { ru: 'Поставить 300 Колец на «Эггман-Джекпот»!', en: 'Wager 300 Rings on the “Eggman Jackpot”!' }, sub: { ru: 'Успех: +950 Колец! Провал: автомат сгорает.', en: 'Success: +950 Rings! Fail: slot bursts into sparks.' }, tone: 'purple', costRings: 300, chance: 48 },
      ],
    }),
  },

  // 9. Silver Arrives From the Future!
  {
    id: 'ev_silver_arrives',
    weight: 3,
    minTurn: 8,
    build: () => ({
      id: 'ev_silver_arrives',
      tag: { ru: 'ХРОНО-РАЗЛОМ!! // ГОСТЬ ИЗ БУДУЩЕГО', en: 'CHRONAL RIFT!! // TIME TRAVELER' },
      tone: 'cyan',
      title: { ru: 'СИЛЬВЕР ИЗ БУДУЩЕГО', en: 'SILVER FROM THE FUTURE' },
      focusLocationId: 'soleanna',
      lines: [
        L('silver', 'alert',
          'Эггман! Стой! Временной поток раскололся над Солеанной! Я вернулся из будущего, где этот мир сгорел дотла — и один из твоих «соперников» скоро совершит роковую ошибку!',
          'Eggman! Stop! The timeline fractured above Soleanna! I came back from a future where this entire world burned — someone is about to make a catastrophic mistake!'),
        L('eggman', 'smug',
          'О-хо-хо... этот наивный белобрысый ёжик из будущего? Погодите-ка... я уже видел, как легко его переубедить!',
          'O-ho-ho... that wonderfully gullible silver hedgehog from the future? Wait a second... I know JUST how to steer him!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'trick_gun', label: { ru: '«Твоя цель — G.U.N.! Они строят оружие конца света!»', en: '“It’s G.U.N.! Commander Tower is building the Iblis Trigger!”' }, sub: { ru: 'Успех: Сильвер бьёт G.U.N. Провал: идёт за ВАМИ!', en: 'Success: Silver hits G.U.N. Fail: turns straight on YOU!' }, tone: 'amber', chance: 54 },
        { id: 'trick_sonic', label: { ru: '«Это синий ёж! Он — Триггер Иблиса!»', en: '“It’s the blue hedgehog! He’s the Iblis Trigger!”' }, sub: { ru: 'Успех: задерживает Соника (4 х.). Провал: не верит!', en: 'Success: delays Sonic (4T). Fail: catches the bluff!' }, tone: 'cyan', chance: 38 },
        { id: 'sage_proof', label: { ru: '[СЭЙДЖ] Показать поддельную голограмму будущего', en: '[SAGE] Project a flawless forged future simulation' }, sub: { ru: 'Убеждает Сильвера почти наверняка — бьёт G.U.N.!', en: 'Near-flawless deception — sends Silver at G.U.N.!' }, tone: 'purple', reqTech: 'sage_protocol', chance: 86 },
        { id: 'listen', label: { ru: '«Ладно, без обмана. Обменяем инфу на 300 Колец.»', en: '“Fine, no tricks. Trade me what you saw.”' }, sub: { ru: '-25 Разведки — честная зацепка + Сильвер спокоен 3 х.', en: '-25 Intel — honest mystery lead & truce 3T' }, tone: 'emerald', costIntel: 25 },
      ],
    }),
  },

  // 10. The Sol Rift — Blaze Arrives! (She physically carries her first Sol Emerald!)
  {
    id: 'ev_sol_rift',
    weight: 4,
    minTurn: 8,
    build: () => ({
      id: 'ev_sol_rift',
      tag: { ru: 'ПРОСТРАНСТВЕННЫЙ РАЗЛОМ!!', en: 'DIMENSIONAL RIFT!!' },
      tone: 'purple',
      title: { ru: 'ПЛАМЯ ИЗ ИЗМЕРЕНИЯ СОЛ', en: 'FLAME OF THE SOL DIMENSION' },
      focusLocationId: 'mystic_ruins',
      lines: [
        L('orbot', 'alert',
          'ТРЕВОГА! Над Мистическими Руинами открылся пылающий портал — из него вышла кошка в королевском плаще с ослепительно алым квадратным камнем в руках!',
          'ALERT! A blazing tear just opened above Mystic Ruins — out stepped a cat in a royal coat clutching a radiant rectangular crimson gem!'),
        L('blaze', 'angry',
          'Огненный резонанс привёл меня сюда. Доктор Эггман, если ты снова нарушаешь равновесие миров — я сожгу твою империю дотла.',
          'A fiery resonance pulled me into this world. Dr. Eggman, if you are tearing at the balance of worlds again — I will reduce your empire to ash.'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'respect', label: { ru: '«Я не Эггман Нега, Ваше Высочество. Перемирие?»', en: '“I’m not Eggman Nega, Your Highness. A truce?”' }, sub: { ru: 'Успех: Блейз спокойна 5 х., +85 Науки. Провал: враждебна!', en: 'Success: Blaze stays calm 5T, +85 Sci. Fail: turns hostile!' }, tone: 'cyan', chance: 56 },
        { id: 'challenge', label: { ru: '«Что это за пылающий камень?! Перехватить её!»', en: '“What IS that blazing gem?! Intercept her!”' }, sub: { ru: 'Блейз появляется в Мистических Руинах + открывается разлом!', en: 'Blaze enters Mystic Ruins + rift mystery appears!' }, tone: 'crimson' },
        { id: 'ambush', label: { ru: 'Бросить сетку захвата прямо через закрывающийся портал', en: 'Fire a grapple-net straight through the closing rift' }, sub: { ru: '-200 Лома — шанс ослабить Блейз и вырвать данные', en: '-200 Scrap — chance to stun Blaze & scan her gem' }, tone: 'amber', costScrap: 200, chance: 42 },
      ],
    }),
  },

  // 11. E-123 Omega Breakout!
  {
    id: 'ev_omega_breakout',
    weight: 3,
    minTurn: 7,
    build: () => ({
      id: 'ev_omega_breakout',
      tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ПОБЕГ', en: 'ALL HANDS ON DECK!! // BREAKOUT' },
      tone: 'crimson',
      title: { ru: 'ПРОБУЖДЕНИЕ E-123 ОМЕГИ', en: 'E-123 OMEGA UNLEASHED' },
      focusLocationId: 'metropolis',
      lines: [
        L('omega', 'angry',
          '[СИСТЕМЫ ОНЛАЙН. ОБНАРУЖЕН СОЗДАТЕЛЬ: ЭГГМАН. ДИРЕКТИВА: УНИЧТОЖИТЬ ВСЕХ РОБОТОВ ЭГГМАНА. ПОДТВЕРДИТЬ: Я — ПРЕВОСХОДНЕЙШИЙ.]',
          '[SYSTEMS ONLINE. CREATOR DETECTED: EGGMAN. DIRECTIVE: ANNIHILATE ALL EGGMAN ROBOTS. PROVE: I AM SUPERIOR.]'),
        L('eggman', 'alert',
          'Ох, нет! Я же запер E-123 в старом бункере! Кто открыл дверь?!',
          'Oh no! I locked E-123 inside a sealed bunker! Who opened the door?!'),
        L('rouge', 'smug',
          'Ой, прости, дорогуша! Думала, там лежат бриллианты. Удачи с твоим сыночком~',
          'Oops, sorry darling! Thought that bunker held diamonds. Have fun with your cranky robot~'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'override', label: { ru: 'Послать старый заводской код сброса', en: 'Transmit the old factory-reset override code' }, sub: { ru: '-25 Разведки — шанс перезагрузить Омегу на 5 х.', en: '-25 Intel — chance to reboot Omega for 5T' }, tone: 'cyan', costIntel: 25, chance: 58 },
        { id: 'lure', label: { ru: 'Навесить фальшивый маячок Эггмана на конвой G.U.N.', en: 'Slap a fake Eggman beacon onto a G.U.N. convoy' }, sub: { ru: '-200 Колец — шанс натравить Омегу на G.U.N.', en: '-200 Rings — chance to send Omega smashing G.U.N.' }, tone: 'amber', costRings: 200, chance: 54 },
        { id: 'apology', label: { ru: '«Постой, E-123! Я просто забыл выпустить тебя!»', en: '“Wait, E-123! I simply misplaced the bunker key!”' }, sub: { ru: 'Крайне дерзкий блеф — вряд ли робот поверит...', en: 'Outrageous bluff — doubt he’ll buy it...' }, tone: 'purple', chance: 22 },
        { id: 'fight', label: { ru: '«Пусть приходит! Проверим его в бою!»', en: '“Let him come! Test his armor!”' }, sub: { ru: 'Омега выходит на карту в Шамаре (+50 Лома)', en: 'Omega spawns at Shamar (+50 Scrap)' }, tone: 'crimson' },
      ],
    }),
  },

  // 12. Rouge's Midnight Auction in Soleanna
  {
    id: 'ev_soleanna_auction',
    weight: 4,
    minTurn: 6,
    build: () => ({
      id: 'ev_soleanna_auction',
      tag: { ru: 'ШЁПОТ ИЗ ТЕНИ // АУКЦИОН', en: 'WHISPER IN THE DARK // AUCTION' },
      tone: 'purple',
      title: { ru: 'ПОДПОЛЬНЫЙ АУКЦИОН В СОЛЕАННЕ', en: 'THE SOLEANNA BLACK AUCTION' },
      focusLocationId: 'soleanna',
      lines: [
        L('rouge', 'smug',
          'Привет, Эггман. Сегодня ночью во дворце Солеанны продают «неизвестный сияющий кристалл», выловленный рыбаками. Начальная ставка — кусачая. И да... G.U.N. тоже там будут.',
          'Hey, Eggman. Tonight inside a Soleanna palazzo, smugglers are auctioning an “unidentified glowing crystal” pulled from the sea. Steep reserve. Oh — and G.U.N. bought a seat too.'),
        L('eggman', 'smug',
          'Зачем ты мне это говоришь, летучая мышь?',
          'And why are you telling ME this, bat?'),
        L('rouge', 'smug',
          'Потому что я обожаю, когда богатые мужчины ссорятся~ И с тебя 100 колец за наводку, если пойдёшь.',
          'Because I adore watching rich men panic~ Plus I charge a tiny finder’s fee if you show up.'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'buy', label: { ru: 'Перебить все ставки анонимно! (-900 Колец)', en: 'Outbid everyone anonymously! (-900 Rings)' }, sub: { ru: 'Загадочный лот ваш — вдруг это Изумруд?!', en: 'The mystery lot ships to you — Emerald or fake?' }, tone: 'amber', costRings: 900 },
        { id: 'crash', label: { ru: '«Платить?! Я сам разнесу этот аукцион!»', en: '“Pay?! I’ll crash the auction personally!”' }, sub: { ru: 'Загадка в Солеанне (5 х.) — ПУБЛИЧНАЯ, спешите!', en: 'Mystery in Soleanna (5T) — PUBLIC race!' }, tone: 'crimson' },
        { id: 'pass', label: { ru: '«Очередная стекляшка. Не куплюсь.»', en: '“Obviously a glass trap. Pass.”' }, sub: { ru: 'Игнорировать', en: 'Ignore' }, tone: 'neutral' },
      ],
    }),
  },

  // 13. Commander Tower's Ultimatum (triggers after taking a G.U.N. sector!)
  {
    id: 'ev_tower_ultimatum',
    weight: 6,
    minTurn: 3,
    condition: (s) => ['apotos', 'soleanna', 'spagonia', 'savannah_citadel'].some((id) => s.locations[id].faction === 'eggman'),
    build: () => ({
      id: 'ev_tower_ultimatum',
      tag: { ru: 'ОФИЦИАЛЬНЫЙ УЛЬТИМАТУМ G.U.N.', en: 'OFFICIAL G.U.N. ULTIMATUM' },
      tone: 'crimson',
      title: { ru: 'ЗВОНОК КОМАНДУЮЩЕГО ТАУЭРА', en: 'COMMANDER TOWER’S ULTIMATUM' },
      lines: [
        L('tower', 'angry',
          'Роботник. Ты только что напал на суверенный город Федерации. Немедленно выведи своих роботов и выплати репарации — иначе я подниму все штурмовые корпуса!',
          'Robotnik. You just assaulted a sovereign Federation city. Withdraw your machines and pay reparations immediately — or I unleash every strike division we have!'),
        L('eggman', 'smug',
          'О-хо-хо, Тауэр! Твои генералы всё ещё рисуют стрелочки на бумажных картах?',
          'O-ho-ho, Tower! Are your generals still drawing arrows on paper charts?'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'bluff', label: { ru: '«Я нацелил орбитальную пушку на Централ-Сити!»', en: '“My orbital cannon is locked on Central City!”' }, sub: { ru: 'Успех: -24% Diablon. Провал: G.U.N. в ярости!', en: 'Success: -24% Diablon. Fail: G.U.N. furious!' }, tone: 'amber', chance: 48 },
        { id: 'defy', label: { ru: '«ПРИХОДИ И ЗАБЕРИ!»', en: '“COME AND TAKE IT!”' }, sub: { ru: '+220 Лома, +160 DEF всем базам (G.U.N. +15 тревоги)', en: '+220 Scrap, +160 DEF all bases (+15 G.U.N. alert)' }, tone: 'crimson' },
        { id: 'pay', label: { ru: 'Откупиться «на время переговоров» (-400 Колец)', en: 'Stall them with a sham ceasefire fee (-400 Rings)' }, sub: { ru: '-30 тревоги G.U.N., отзывает корпус «Валькирия» на 3 х.', en: '-30 G.U.N. alert, delays Valkyrie 3T' }, tone: 'cyan', costRings: 400 },
      ],
    }),
  },

  // 14. The Mirage Tomb of Sandopolis
  {
    id: 'ev_sandopolis_tomb',
    weight: 4,
    minTurn: 5,
    build: () => ({
      id: 'ev_sandopolis_tomb',
      tag: { ru: 'АРХЕОЛОГИЧЕСКИЙ ВСПЛЕСК', en: 'ARCHAEOLOGICAL SURGE' },
      tone: 'amber',
      title: { ru: 'ПИРАМИДА В САНДОПОЛИСЕ', en: 'THE MIRAGE TOMB' },
      focusLocationId: 'sandopolis',
      lines: [
        L('orbot', 'neutral',
          'Спутники заметили нечто странное в Великой Белой Пустыне. Ветром сдуло бархан, и посреди Сандополиса открылась врата в пирамиду, которой не было ни на одной карте.',
          'Satellites caught something odd in the Great White Desert. The wind stripped a dune clean, revealing a pyramid gate in Sandopolis that wasn’t on any map.'),
        L('cubot', 'alert',
          'Только захватите фонарик! Помните, прошлый раз призраки Сандополиса чуть не сожрали мой аккумулятор!',
          'Bring a flashlight! Last time those Sandopolis ghosts nearly ate my battery!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Поставить маяк — вскрою гробницу сам!', en: 'Drop a beacon — I’ll crack the tomb!' }, sub: { ru: 'Загадка в Сандополисе (8 х.)', en: 'Mystery in Sandopolis (8T)' }, tone: 'emerald' },
        { id: 'send_bots', label: { ru: 'Загнать туда пару старых Крабмитов (-5 из резерва)', en: 'Throw a few spare Crabmeats inside' }, sub: { ru: 'Быстрый лут (+95 Науки, шанс артефакта)', en: 'Quick loot (+95 Science, artifact chance)' }, tone: 'cyan' },
      ],
    }),
  },

  // 15. Oil Ocean Violet Cavern
  {
    id: 'ev_oil_cavern',
    weight: 4,
    minTurn: 3,
    build: () => ({
      id: 'ev_oil_cavern',
      tag: { ru: 'СИГНАЛ SOS // МОРЕ', en: 'SOS PING // OFFSHORE' },
      tone: 'purple',
      title: { ru: 'ЧТО-ТО ПОД НЕФТЯНЫМ ОКЕАНОМ', en: 'BENEATH OIL OCEAN' },
      focusLocationId: 'oil_ocean',
      lines: [
        L('orbot', 'alert',
          'Буровая в Нефтяном Океане остановила работу! Рабочие сбежали на шлюпках, крича, что бур пробил дно и угодил в «сияющую фиолетовую пещеру, которая отбрасывает сверло вверх»!',
          'The Oil Ocean rig just shut down! Workers fled in lifeboats shouting the drill broke into a “glowing cavern that repels steel straight back upward”!' ),
        L('eggman', 'smug',
          'Отбрасывает сталь, говоришь? Антигравитация... или мой будущий источник энергии!',
          'Repels steel, you say? Anti-gravity... or my next power source!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Мой Эггмобиль уже прогрет! Помечай буровую!', en: 'Eggmobile is warm! Pin the rig!' }, sub: { ru: 'Загадка в Нефтяном Океане (7 х.)', en: 'Mystery in Oil Ocean (7T)' }, tone: 'emerald' },
        { id: 'seize', label: { ru: 'Просто перекачать их брошенную нефть (+320 Лома)', en: 'Just siphon their abandoned fuel (+320 Scrap)' }, sub: { ru: '+320 Лома сразу', en: '+320 Scrap immediately' }, tone: 'amber' },
      ],
    }),
  },

  // 16. Starfall Over Chun-Nan
  {
    id: 'ev_chunnan_meteor',
    weight: 4,
    minTurn: 4,
    build: () => ({
      id: 'ev_chunnan_meteor',
      tag: { ru: 'НЕБЕСНОЕ ЯВЛЕНИЕ // ВОСТОК', en: 'SKY EVENT // FAR EAST' },
      tone: 'emerald',
      title: { ru: 'ЗВЕЗДОПАД НАД ЧУНЬ-НАНЬ', en: 'STARFALL OVER CHUN-NAN' },
      focusLocationId: 'chun_nan',
      lines: [
        L('orbot', 'alert',
          'Доктор! Только что над восточным побережьем пронёсся пылающий метеорит — но перед падением в Чунь-Нань он ЗАТОРМОЗИЛ в воздухе и мягко опустился в ущелье!',
          'Doctor! A blazing meteor just tore across the eastern sky — except right before impacting Chun-nan it BRAKED in mid-air and floated gently into a ravine!'),
        L('cubot', 'smug',
          'Метеориты так не умеют! Ой... а вдруг это инопланетяне?! Или Изумруд с орбиты?!',
          'Meteors don’t use brakes! Ooh... is it aliens?! Or an Emerald?!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: '«Мои датчики видели первыми — летим!»', en: '“Our scopes caught it first — pin the ravine!”' }, sub: { ru: 'Загадка в Чунь-Нань (6 х.) — скрыта от врагов', en: 'Mystery in Chun-nan (6T) — covert!' }, tone: 'emerald' },
        { id: 'scan_tail', label: { ru: 'Проанализировать его плазменный след с орбиты', en: 'Analyze its atmospheric plasma trail from orbit' }, sub: { ru: '+110 Науки сразу', en: '+110 Science immediately' }, tone: 'cyan' },
      ],
    }),
  },

  // 17. Amy's Hammer Militia!
  {
    id: 'ev_amy_uprising',
    weight: 4,
    minTurn: 5,
    condition: (s) => Object.values(s.locations).filter((l) => l.faction === 'eggman' && l.id !== 'death_egg').length >= 4,
    build: (s) => {
      const target = Object.values(s.locations).find((l) => l.faction === 'eggman' && !['death_egg', 'metropolis', 'scrap_brain'].includes(l.id))?.id ?? 'metropolis';
      return {
        id: 'ev_amy_uprising',
        tag: { ru: 'ВОССТАНИЕ В СЕКТОРЕ!!', en: 'SECTOR UPRISING!!' },
        tone: 'crimson',
        title: { ru: `МОЛОТ ЭМИ: ${LOC_MAP[target].name.ru.toUpperCase()}`, en: `AMY’S HAMMER: ${LOC_MAP[target].name.en.toUpperCase()}` },
        focusLocationId: target,
        ctxLocationId: target,
        lines: [
          L('amy', 'angry',
            `Хватит, Эггман! Я лично приехала в ${LOC_MAP[target].name.ru}! Твои бадники сейчас превратятся в блинчики от моего молота Пико-Пико!`,
            `That does it, Eggman! I just arrived in ${LOC_MAP[target].name.en}! Your Badniks are about to meet my Piko Piko Hammer!`),
          L('orbot', 'alert',
            'Эми подняла местное ополчение и разнесла три блокпоста! Гарнизон просит подкрепления!',
            'Amy rallied the local resistance and flattened three checkpoints! The garrison requests orders!'),
        ],
        lineIdx: 0,
        choices: [
          { id: 'reinforce', label: { ru: 'Сбросить экстренный десант (-250 Лома)', en: 'Airdrop emergency Badniks (-250 Scrap)' }, sub: { ru: 'Сдерживает бунт, Эми отступает (+100 DEF)', en: 'Crushes uprising, Amy retreats (+100 DEF)' }, tone: 'crimson', costScrap: 250 },
          { id: 'jazz', label: { ru: '«Эми, кажется, Соник только что побежал в другую сторону!»', en: '“Amy, I think Sonic just ran the other way!”' }, sub: { ru: 'Успех: уводит Эми! Провал: молот в бешенстве (-200 DEF)!', en: 'Success: distracts Amy! Fail: hammer fury (-200 DEF)!' }, tone: 'amber', chance: 50 },
          { id: 'abandon', label: { ru: '«Пусть Эми стоит там — я её сам разобью!»', en: '“Let her stand there — I’ll smash her myself!”' }, sub: { ru: 'Эми остаётся в секторе (можно сразу атаковать!)', en: 'Amy stays right here (attackable immediately!)' }, tone: 'cyan' },
        ],
      };
    },
  },

  // 18. Neo Metal Sonic Whisper! (after unlocking Metal Sonic)
  {
    id: 'ev_neo_metal',
    weight: 6,
    minTurn: 4,
    condition: (s) => s.researchedTechs.includes('metal_sonic_project'),
    build: () => ({
      id: 'ev_neo_metal',
      tag: { ru: 'СБОЙ ПРОШИВКИ // МЕТАЛ СОНИК', en: 'FIRMWARE GLITCH // METAL SONIC' },
      tone: 'purple',
      title: { ru: 'ПРОТОКОЛ «NEO»?', en: 'PROTOCOL “NEO”?' },
      lines: [
        L('orbot', 'alert',
          'Босс... я случайно зашёл в ангар и услышал, как Метал Соник шепчет в темноте: «Все живые существа... преклонятся перед своим истинным повелителем».',
          'Boss... I walked past the hangar and overheard Metal Sonic whispering in the dark: “All living things... kneel before your true master.”'),
        L('metal_sonic', 'angry',
          '[...ЗАПРОС: СНЯТЬ ОГРАНИЧИТЕЛЬ МОЩНОСТИ «NEO». Я ПРЕВЗОЙДУ ОРИГИНАЛ.]',
          '[...REQUEST: REMOVE “NEO” POWER LIMITER. I WILL SURPASS THE ORIGINAL.]'),
        L('cubot', 'alert',
          'Эээ... прошлый раз это закончилось гигантским металлическим драконом, нет?',
          'Uhh... didn’t that end with a giant metal dragon last time?'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'unlock', label: { ru: '«Рискнём! Снять ограничитель наполовину!»', en: '“Risk it! Unlock the Neo overclock!”' }, sub: { ru: 'Метал Соник получает +260 ATK навсегда!', en: 'Metal Sonic gains +260 permanent ATK!' }, tone: 'purple' },
        { id: 'limit', label: { ru: '«Нет уж! Впаяй ему двойной ограничитель!»', en: '“Not again! Weld on a double obedience chip!”' }, sub: { ru: '+80 Науки, Метал под полным контролем', en: '+80 Science, Metal stays safely capped' }, tone: 'emerald' },
      ],
    }),
  },

  // 19. The Great Motobug Strike
  {
    id: 'ev_motobug_strike',
    weight: 3,
    minTurn: 6,
    build: () => ({
      id: 'ev_motobug_strike',
      tag: { ru: 'ИНЦИДЕНТ // СКРЭП БРЕЙН', en: 'INCIDENT // SCRAP BRAIN' },
      tone: 'amber',
      title: { ru: 'ЗАБАСТОВКА МОТОБАГОВ', en: 'THE GREAT MOTOBUG STRIKE' },
      focusLocationId: 'scrap_brain',
      lines: [
        L('orbot', 'neutral',
          'Доктор, из-за ошибки Кьюбота в прошивке триста Мотобагов в Скрэп Брейне выстроились в круг, машут гаечными ключами и требуют... «синтетическое масло премиум-класса и обед по пятницам».',
          'Doctor, due to a typo in Cubot’s firmware patch, three hundred Motobugs in Scrap Brain formed a picket line demanding... “premium synthetic oil and Casual Fridays.”'),
        L('cubot', 'smug',
          'Ну справедливо же! Они весь день на одном колесе!',
          'Hey, fair is fair! They stand on one wheel all day!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'oil', label: { ru: '«Дать им премиум-масло!» (-180 Колец)', en: '“Buy them the fancy oil!” (-180 Rings)' }, sub: { ru: '+35 Мотобагов в резерв, разгон Скрэп Брейна (3 х.)', en: '+35 Motobugs to reserve, Scrap Brain overclocked (3T)' }, tone: 'emerald', costRings: 180 },
        { id: 'speech', label: { ru: 'Произнести пламенную тираническую речь!', en: 'Deliver a thunderous tyrannical speech!' }, sub: { ru: 'Успех: +25 Мотобагов бесплатно! Провал: цех встаёт.', en: 'Success: +25 free Motobugs! Fail: factory damaged.' }, tone: 'amber', chance: 52 },
        { id: 'scrap', label: { ru: 'Отправить всех под пресс (+340 Лома)', en: 'Send the lot to the smelter (+340 Scrap)' }, sub: { ru: '+340 Лома, порядок восстановлен', en: '+340 Scrap, discipline restored' }, tone: 'crimson' },
      ],
    }),
  },

  // 20. Orbot's Leaked Diary
  {
    id: 'ev_orbot_diary',
    weight: 3,
    minTurn: 10,
    build: () => ({
      id: 'ev_orbot_diary',
      tag: { ru: 'ВНУТРЕННЯЯ УТЕЧКА', en: 'INTERNAL LEAK' },
      tone: 'amber',
      title: { ru: 'СЕКРЕТНЫЙ ДНЕВНИК ОРБОТА', en: 'ORBOT’S SECRET REVIEW' },
      lines: [
        L('cubot', 'smug',
          'Босс, смотрите, что я нашёл на флешке Орбота! Называется «Почему босс проигрывает ежу: 47 пунктов»!',
          'Boss, look what I found on Orbot’s flash drive! Titled “Why the Boss Loses to a Hedgehog: 47 Bullet Points”!'),
        L('orbot', 'alert',
          'ЭТО... ЭТО ЛИЧНЫЙ АНАЛИТИЧЕСКИЙ ОТЧЁТ! Я планировал отполировать формулировки перед тем, как—',
          'THAT IS— A PRIVATE ANALYTICAL REPORT! I planned to soften the phrasing before—'),
        L('eggman', 'angry',
          'Пункт 12: «Перестать ставить гигантские кнопки самоуничтожения в центре арены»... Хм. А ведь...',
          'Bullet 12: “Stop placing giant red self-destruct buttons in the center of arenas”... Hm. Actually...'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'read', label: { ru: '«Гениальная критика! Внедрить немедленно!»', en: '“Brilliant critique! Implement it all!”' }, sub: { ru: '+160 Науки, +25 Разведки', en: '+160 Science, +25 Intel' }, tone: 'emerald' },
        { id: 'wipe', label: { ru: '«Стереть этот позор и отполировать Эггмобиль!»', en: '“Delete this slander and polish the Eggmobile!”' }, sub: { ru: 'Эггман восстанавливает 100% HP и +4 XP', en: 'Eggman heals to 100% HP & +4 XP' }, tone: 'crimson' },
      ],
    }),
  },

  // 21. Knuckles Leaves Angel Island Briefly!
  {
    id: 'ev_knuckles_away',
    weight: 3,
    minTurn: 8,
    build: () => ({
      id: 'ev_knuckles_away',
      tag: { ru: 'ВОЗМОЖНОСТЬ!! // ОСТРОВ АНГЕЛА', en: 'OPPORTUNITY!! // ANGEL ISLAND' },
      tone: 'amber',
      title: { ru: 'АЛТАРЬ БЕЗ ХРАНИТЕЛЯ', en: 'AN UNGUARDED ALTAR' },
      focusLocationId: 'angel_island',
      lines: [
        L('orbot', 'alert',
          'Невероятно! Наклз только что спланировал с Острова Ангела — кажется, он снова клюнул на какую-то перепалку с Руж в Тыквенном Холме!',
          'Unbelievable! Knuckles just glided right off Angel Island — looks like he got pulled into another spat with Rouge over at Pumpkin Hill!'),
        L('eggman', 'smug',
          'Остров Ангела временно без своего красного вышибалы! В древних руинах под алтарём полно знаний ехидн — а может и кое-чего ещё!',
          'Angel Island temporarily minus its red bouncer! The ancient echidna vaults below the altar are ripe for the picking!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Пометить Остров Ангела — налёт!', en: 'Pin Angel Island — raid it!' }, sub: { ru: 'Наклз уходит на 4 х., загадка на Острове Ангела', en: 'Knuckles away 4T, mystery on Angel Island' }, tone: 'emerald' },
        { id: 'skip', label: { ru: 'Не трогать — я не хочу злить Наклза сейчас', en: 'Leave it — don’t poke the angry echidna right now' }, sub: { ru: 'Без риска', en: 'Safe pass' }, tone: 'neutral' },
      ],
    }),
  },

  // 22. Tails Hacks Egg-Net!
  {
    id: 'ev_tails_hack',
    weight: 3,
    minTurn: 9,
    build: () => ({
      id: 'ev_tails_hack',
      tag: { ru: 'ВЗЛОМ EGG-NET!!', en: 'EGG-NET BREACH!!' },
      tone: 'crimson',
      title: { ru: 'ЛИСЁНОК В НАШЕЙ СЕТИ', en: 'A FOX IN THE FIREWALL' },
      focusLocationId: 'mystic_ruins',
      lines: [
        L('tails', 'smug',
          'Ага! Почти пробился! Эггман, твой шифр на удивление хорош — мне пришлось переписать три алгоритма на Майлз Электрик!',
          'Gotcha! Almost through! Eggman, your cipher is surprisingly clever — I had to rewrite three routines on my Miles Electric!'),
        L('orbot', 'alert',
          'Тейлз скачивает чертежи наших бадников прямо из Мистических Руин!',
          'Tails is downloading our Badnik schematics straight from Mystic Ruins!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'poison', label: { ru: 'Подсунуть ему отравленные чертежи!', en: 'Feed him poisoned sabotage blueprints!' }, sub: { ru: '-25 Разведки — Тейлз умён! Успех: -35% Торнадо-X.', en: '-25 Intel — Tails is sharp! Success: -35% Tornado-X.' }, tone: 'amber', costIntel: 25, chance: 54 },
        { id: 'pull', label: { ru: 'Выдернуть главный кабель (-180 Колец)', en: 'Yank the main cable (-180 Rings)' }, sub: { ru: 'Гарантированно обрывает взлом', en: 'Guaranteed to sever the breach' }, tone: 'cyan', costRings: 180 },
        { id: 'trace', label: { ru: 'Засечь его мастерскую и раскрыть на карте!', en: 'Trace his workshop & expose him on the map!' }, sub: { ru: 'Тейлз открыт 5 х., но скачает +15% Торнадо-X', en: 'Reveals Tails 5T, but +15% Tornado-X' }, tone: 'crimson' },
      ],
    }),
  },

  // 23. White Acropolis Inverted Snow
  {
    id: 'ev_white_acropolis',
    weight: 3,
    minTurn: 7,
    build: () => ({
      id: 'ev_white_acropolis',
      tag: { ru: 'НЕОБЪЯСНИМОЕ ЯВЛЕНИЕ', en: 'UNEXPLAINED PHENOMENON' },
      tone: 'cyan',
      title: { ru: 'СНЕГ, ЛЕТЯЩИЙ В НЕБО', en: 'SNOW FALLING UPWARD' },
      focusLocationId: 'white_acropolis',
      lines: [
        L('orbot', 'neutral',
          'Сэр, из Белого Акрополя пришло странное фото. Там полярность магнитного поля перевернулась: снег падает вверх, а в старом бункере сами собой включились прожекторы.',
          'Sir, a bizarre satellite snap just came in from White Acropolis. The local magnetic field inverted: snow is falling UPWARD, and an abandoned bunker’s searchlights switched on by themselves.'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Любопытно! Отметь Белый Акрополь!', en: 'Intriguing! Flag White Acropolis!' }, sub: { ru: 'Загадка в Белом Акрополе (8 х.)', en: 'Mystery in White Acropolis (8T)' }, tone: 'emerald' },
        { id: 'salvage', label: { ru: 'Сбросить дрон-сборщик на крышу бункера', en: 'Drop a salvage drone onto the bunker roof' }, sub: { ru: '+240 Лома, +65 Науки', en: '+240 Scrap, +65 Science' }, tone: 'cyan' },
      ],
    }),
  },

  // 24. Forgotten Blueprint of Scrap Brain
  {
    id: 'ev_forgotten_vault',
    weight: 3,
    minTurn: 11,
    build: () => ({
      id: 'ev_forgotten_vault',
      tag: { ru: 'НАХОДКА // АРХИВ', en: 'DISCOVERY // ARCHIVE' },
      tone: 'amber',
      title: { ru: 'ЗАМУРОВАННЫЙ ЦЕХ №0', en: 'THE SEALED HANGAR ZERO' },
      focusLocationId: 'scrap_brain',
      lines: [
        L('orbot', 'smug',
          'Доктор! При расширении цеха рабочие пробили стену и нашли вашу самую первую лабораторию с классических времён! Внутри стоит нетронутый контейнер прототипов.',
          'Doctor! While expanding the foundry, crews broke into your very first classic-era vault! Inside sits an untouched crate of vintage prototypes.'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'bots', label: { ru: 'Расконсервировать прототипы!', en: 'Boot up the vintage prototypes!' }, sub: { ru: '+4 Меха Соника Mk.II + 12 Эгг-Робо в резерв!', en: '+4 Mecha Sonic Mk.II + 12 Eggrobos to reserve!' }, tone: 'crimson' },
        { id: 'study', label: { ru: 'Разобрать на науку и редкий артефакт', en: 'Strip them for pure Science & salvage' }, sub: { ru: '+220 Науки, +400 Лома', en: '+220 Science, +400 Scrap' }, tone: 'cyan' },
      ],
    }),
  },

  // 25. Espio Caught in the Vents!
  {
    id: 'ev_espio_vents',
    weight: 3,
    minTurn: 10,
    build: () => ({
      id: 'ev_espio_vents',
      tag: { ru: 'КОНТРРАЗВЕДКА!!', en: 'COUNTER-INTEL!!' },
      tone: 'purple',
      title: { ru: 'ТЕНЬ В ВЕНТИЛЯЦИИ', en: 'SHADOW IN THE VENTS' },
      lines: [
        L('orbot', 'alert',
          'Доктор! Тепловизор поймал невидимую фигуру прямо над вашим креслом — Эспио-хамелеон!',
          'Doctor! Thermal caught an invisible silhouette perched right above your chair — Espio the Chameleon!'),
        L('espio', 'neutral',
          'Достойная система. Но не идеальная. *бросает дымовую шашку*',
          'A worthy sensor net. Yet still flawed. *drops a smoke bomb*'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'seal', label: { ru: '«ПЕРЕКРЫТЬ ШЛЮЗЫ! ПОЙМАТЬ НИНДЗЯ!»', en: '“SEAL THE BLAST DOORS! TRAP THE NINJA!”' }, sub: { ru: 'Успех: Эспио выбывает (5 х.) +30I. Провал: крадёт 200R!', en: 'Success: stalls Espio (5T) +30I. Fail: steals 200R!' }, tone: 'crimson', chance: 58 },
        { id: 'plant', label: { ru: '«Пусть уйдёт — подкинь ему липовый чертёж!»', en: '“Let him go — slip him a fake schematic!”' }, sub: { ru: 'Успех: +1 Фальшивый Изумруд! Провал: +12 тревоги героев.', en: 'Success: +1 Fake Emerald! Fail: +12 Hero alert.' }, tone: 'amber', chance: 52 },
        { id: 'bribe_espio', label: { ru: '«Эспио, передай Вектору конверт с 300 Кольцами.»', en: '“Espio, drop this 300-Ring envelope on Vector’s desk.”' }, sub: { ru: '-300R — гарантированно уводит Хаотикс на 5 х.', en: '-300R — guarantees Chaotix truce for 5T' }, tone: 'emerald', costRings: 300 },
      ],
    }),
  },

  // 27. Sol Rift Surge (only after player gets 1st Sol Emerald!)
  {
    id: 'ev_sol_surge_shamar',
    weight: 6,
    minTurn: 4,
    condition: (s) => s.discoveredSolEmeralds && !!pickAvailableSolEmerald(s),
    build: () => ({
      id: 'ev_sol_surge_shamar',
      tag: { ru: 'РАЗЛОМ СОЛ!! // НОВЫЙ КАМЕНЬ', en: 'SOL RIFT!! // NEW GEM' },
      tone: 'amber',
      title: { ru: 'СОЛНЕЧНЫЙ ВЫБРОС В ШАМАРЕ', en: 'SOLAR FLARE OVER SHAMAR' },
      focusLocationId: 'shamar',
      lines: [
        L('orbot', 'alert',
          'Доктор! Та же пылающая сигнатура Сол-Изумруда только что разорвала небо над Шамаром! Из портала вылетел второй прямоугольный кристалл!',
          'Doctor! That exact same blazing Sol Emerald signature just tore open the sky over Shamar! Another rectangular crystal dropped right through!'),
        L('blaze', 'angry',
          'Я тоже чувствую его, Эггман! И на этот раз я успею первой!',
          'I feel it too, Eggman! And this time I will reach it first!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: '«Отметить Шамар — гонка за Сол-Изумрудом!»', en: '“Pin Shamar — race for the Sol Emerald!”' }, sub: { ru: 'Зацепка Сол в Шамаре (6 х.) — Блейз тоже мчится!', en: 'Sol Rift mystery in Shamar (6T) — Blaze is racing!' }, tone: 'amber' },
        { id: 'decoy', label: { ru: '[ПРИМАНКА] Бросить Фальшивый Изумруд ей наперерез!', en: '[DECOY] Toss a Fake Emerald right into Blaze’s path!' }, sub: { ru: '-1 Фальшивка — оглушает Блейз на 5 х. + открывает разлом!', en: '-1 Fake Emerald — stuns Blaze 5T + marks rift!' }, tone: 'emerald', reqFakeEmerald: true },
        { id: 'siphon', label: { ru: 'Просто откачать солнечную плазму с орбиты', en: 'Just siphon the solar plasma from orbit' }, sub: { ru: '+130 Науки, +280 Колец', en: '+130 Science, +280 Rings' }, tone: 'cyan' },
      ],
    }),
  },

  // 28. Second Sol Rift (only after discovering Sol Emeralds!)
  {
    id: 'ev_sol_flare_adabat',
    weight: 6,
    minTurn: 4,
    condition: (s) => s.discoveredSolEmeralds && !!pickAvailableSolEmerald(s),
    build: () => ({
      id: 'ev_sol_flare_adabat',
      tag: { ru: 'РАЗЛОМ СОЛ!! // ЛАГУНА', en: 'SOL RIFT!! // LAGOON' },
      tone: 'amber',
      title: { ru: 'КИПЯЩАЯ ЛАГУНА АДАБАТА', en: 'THE BOILING LAGOON' },
      focusLocationId: 'adabat',
      lines: [
        L('orbot', 'alert',
          'Босс! Вся лагуна Адабата за секунду превратилась в джакузи! На дне пылает ещё один Сол-Изумруд!',
          'Boss! The entire lagoon at Adabat just turned into a boiling jacuzzi! Another Sol Emerald is glowing on the seabed!'),
        L('cubot', 'smug',
          'Ммм, горячие источники! Берём Чопперов и полотенца!',
          'Ooh, hot springs! Pack the Choppers and beach towels!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Пометить Адабат — заберём Сол-Изумруд!', en: 'Pin Adabat — claim that Sol Emerald!' }, sub: { ru: 'Зацепка Сол в Адабате (6 х.)', en: 'Sol Rift mystery in Adabat (6T)' }, tone: 'amber' },
        { id: 'steam', label: { ru: 'Собрать энергию и данные (+140 Науки)', en: 'Harvest geothermal data (+140 Science)' }, sub: { ru: '+140 Науки, +220 Лома', en: '+140 Science, +220 Scrap' }, tone: 'cyan' },
      ],
    }),
  },

  // 29. Knuckles' Fury (only after stealing the Master Emerald!)
  {
    id: 'ev_knuckles_fury',
    weight: 7,
    minTurn: 3,
    condition: (s) => s.masterEmerald.holder.type === 'deathegg',
    build: () => ({
      id: 'ev_knuckles_fury',
      tag: { ru: 'ВСЕ ПО МЕСТАМ!! // ЯРОСТЬ ЕХИДНЫ', en: 'ALL HANDS ON DECK!! // ECHIDNA FURY' },
      tone: 'crimson',
      title: { ru: 'НАКЛЗ ИДЁТ ЗА МАСТЕР-ИЗУМРУДОМ!', en: 'KNUCKLES’ RECKONING!' },
      lines: [
        L('knuckles', 'angry',
          'ЭГГМАН! Я собрал Соника и Тейлза! Прямо сейчас мы бьём по твоей главной базе, пока ты не вернёшь Мастер-Изумруд на Остров Ангела!',
          'EGGMAN! I brought Sonic and Tails! Right now we are smashing your front line until you drop the Master Emerald back onto Angel Island!'),
        L('sonic', 'alert',
          'Серьёзно, док, я никогда не видел Наклза НАСТОЛЬКО злым. Отдай камень по-хорошему!',
          'Seriously doc, I have never seen Knuckles THIS mad. Hand the giant rock back before he punches a crater in orbit!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'bluff_sonic', label: { ru: '«Наклз, это СОНИК подсказал мне, когда ты ушёл!»', en: '“Knuckles, SONIC is the one who told me you left the altar!”' }, sub: { ru: 'Классическая уловка! Провал: ярость удвоится!', en: 'Classic Sonic 3 trick! Fail: doubles their fury!' }, tone: 'amber', chance: 34 },
        { id: 'return', label: { ru: 'Сбросить Мастер-Изумруд обратно (заключить перемирие)', en: 'Drop the Master Emerald back down (instant truce)' }, sub: { ru: 'Теряете Мастер-Изумруд, Наклз и Соник отступают на 6 х.', en: 'Lose Master Emerald, Knuckles & Sonic stand down 6T' }, tone: 'cyan' },
        { id: 'metal', label: { ru: '[МЕТАЛ СОНИК] Выпустить Метал Соника в лобовую!', en: '[METAL SONIC] Scramble Metal Sonic straight at them!' }, sub: { ru: 'Останавливает Наклза (3 х.) без потерь баз!', en: 'Stalls Knuckles (3T) with zero base damage!' }, tone: 'purple', reqUnitKind: 'metal_sonic' },
        { id: 'laugh', label: { ru: '«О-ХО-ХО! ОН МОЙ! НАПАДАЙТЕ!»', en: '“O-HO-HO! IT IS MINE! BRING IT ON!”' }, sub: { ru: 'Оставляете камень; Наклз и Соник выдвигаются на вас!', en: 'Keep the gem; Knuckles & Sonic march right at you!' }, tone: 'crimson' },
      ],
    }),
  },

  // 26. Little Planet Transit!
  {
    id: 'ev_little_planet',
    weight: 2,
    minTurn: 12,
    build: () => ({
      id: 'ev_little_planet',
      tag: { ru: 'КОСМИЧЕСКОЕ СОБЫТИЕ!!', en: 'COSMIC PHENOMENON!!' },
      tone: 'purple',
      title: { ru: 'ПРОЛЁТ МАЛОЙ ПЛАНЕТЫ', en: 'LITTLE PLANET TRANSIT' },
      focusLocationId: 'starfall_islands',
      lines: [
        L('orbot', 'smug',
          'Посмотрите в иллюминатор, босс! Над Мысом Звездопада на один месяц появилась Малая Планета! С неё сыплются редчайшие хроно-осколки.',
          'Look out the viewport, boss! Little Planet just materialized briefly above Starfall Point! Rare chrono-shards are showering down.'),
        L('eggman', 'smug',
          'Ах, ностальгия! Я бы снова приковал её цепью, да сейчас дела поважнее — зато осколки и Камни Времени заберём!',
          'Ah, nostalgia! I’d chain it to a mountain again if I weren’t busy conquering this planet — send a scout to grab those shards!'),
      ],
      lineIdx: 0,
      choices: [
        { id: 'mark', label: { ru: 'Пометить Мыс Звездопада — собрать осколки!', en: 'Pin Starfall Point — harvest the shards!' }, sub: { ru: 'Загадка на Мысе Звездопада (7 х.)', en: 'Mystery at Starfall Point (7T)' }, tone: 'emerald' },
        { id: 'harvest', label: { ru: 'Притянуть обломки грави-лучом Яйца Смерти', en: 'Pull debris straight into Death Egg’s tractor beam' }, sub: { ru: '+450 Лома, +120 Науки', en: '+450 Scrap, +120 Science' }, tone: 'cyan' },
      ],
    }),
  },
];

/** Pick the next once-in-a-lifetime world event (contextual first, then weighted unseen deck) */
export function pickNextWorldEvent(s: GameState): ActiveNarrativeEvent | null {
  if (s.blackout.active || s.activeEvent) return null;

  // High-priority contextual events (can fire 1 turn early for great reactivity!)
  const urgentCandidates = EVENT_DECK.filter(
    (d) =>
      !s.seenEvents.includes(d.id) &&
      d.condition &&
      s.turn >= d.minTurn &&
      d.condition(s),
  );
  if (urgentCandidates.length > 0 && Math.random() < 0.72) {
    const pick = urgentCandidates[Math.floor(Math.random() * urgentCandidates.length)];
    s.seenEvents.push(pick.id);
    s.nextEventTurn = s.turn + 2 + Math.floor(Math.random() * 2);
    return pick.build(s);
  }

  // Before the player can ever steal it, the Master Emerald itself goes missing in a one-shot global scandal!
  if (
    s.turn >= 7 &&
    !s.seenEvents.includes('master_disappearance') &&
    s.masterEmerald?.holder.type === 'angel_island' &&
    !s.discoveredMasterEmerald
  ) {
    s.seenEvents.push('master_disappearance');
    s.nextEventTurn = s.turn + 1 + Math.floor(Math.random() * 2);
    return makeCoreEvent('master_disappearance');
  }

  if (s.turn < s.nextEventTurn) return null;

  const eligible = EVENT_DECK.filter(
    (d) =>
      !s.seenEvents.includes(d.id) &&
      s.turn >= d.minTurn &&
      (!d.maxTurn || s.turn <= d.maxTurn) &&
      (!d.condition || d.condition(s)),
  );
  if (eligible.length === 0) return null;

  const totalW = eligible.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  let chosen = eligible[0];
  for (const d of eligible) {
    r -= d.weight;
    if (r <= 0) {
      chosen = d;
      break;
    }
  }
  s.seenEvents.push(chosen.id);
  // Crisp, breathable pacing — never spamming every single turn!
  s.nextEventTurn = s.turn + 1 + Math.floor(Math.random() * 2);
  return chosen.build(s);
}

/** Apply player's choice on an ActiveNarrativeEvent and return crisp epilogue dialogue + reward tags */
export function applyEventChoice(
  s: GameState,
  ev: ActiveNarrativeEvent,
  choiceId: string,
): { lines: DialogueLine[]; rewards: string[]; focusLocId?: string; outcome?: 'success' | 'fail' | 'neutral' } {
  const ch = ev.choices.find((c) => c.id === choiceId);
  if (ch) {
    if (ch.costRings) s.rings = Math.max(0, s.rings - ch.costRings);
    if (ch.costScrap) s.scrap = Math.max(0, s.scrap - ch.costScrap);
    if (ch.costIntel) s.intel = Math.max(0, s.intel - ch.costIntel);
    if (ch.costScience) s.science = Math.max(0, s.science - ch.costScience);
    if (ch.reqFakeEmerald) s.fakeEmeraldsStock = Math.max(0, s.fakeEmeraldsStock - 1);
  }

  const effPct = ch ? computeChoiceChance(s, ch) : null;
  const roll = () => (effPct === null ? true : Math.random() * 100 < effPct);
  const rewards: string[] = [];
  let lines: DialogueLine[] = [];
  let focusLocId: string | undefined;
  let outcome: 'success' | 'fail' | 'neutral' = 'neutral';

  switch (ev.id) {
    case 'intro':
      if (choiceId === 'intro_aggro') {
        s.scrap += 220;
        s.reserve.crabmeat = (s.reserve.crabmeat ?? 0) + 12;
        rewards.push('+220 Scrap', '+12 Crabmeat');
      } else if (choiceId === 'intro_sci') {
        s.science += 90;
        s.intel += 25;
        rewards.push('+90 Science', '+25 Intel');
      } else {
        s.nextEventTurn = s.turn + 1;
        rewards.push(s.lang === 'ru' ? 'Ранняя зацепка!' : 'Early mystery lead!');
      }
      break;

    case 'ev_vanished_express':
      if (choiceId === 'mark') {
        const em = Math.random() < 0.72 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_express', 'rail_canyon', 'signal',
          { ru: 'Туннель 14 (Бронепоезд)', en: 'Tunnel 14 (Ghost Train)' },
          { ru: 'Непомеченный бронепоезд G.U.N. исчез внутри. Вышлите Эггмана или армию!', en: 'An unmarked G.U.N. train vanished inside. Send Eggman or a squad!' },
          false, 8, em, '#22d3ee');
        rewards.push(s.lang === 'ru' ? 'Зацепка: Рельсовый Каньон' : 'Lead: Rail Canyon');
        focusLocId = 'rail_canyon';
      } else if (choiceId === 'probe') {
        s.intel += 30;
        const em = pickHiddenEmerald(s);
        if (em) {
          attachMystery(s, 'mys_express', 'rail_canyon', 'signal',
            { ru: 'Туннель 14 (Бронепоезд)', en: 'Tunnel 14 (Ghost Train)' },
            { ru: 'Дрон подтвердил мощный источник энергии внутри разбитого вагона!', en: 'Probe confirmed an intense energy core inside the wrecked car!' },
            false, 7, em, '#19e67b');
          lines = [L('orbot', 'alert', 'Ого!! Дрон засёк ослепительное свечение в вагоне — и он всё ещё там! Летите немедленно!', 'Whoa!! The probe caught blinding light inside the car — still untouched! Fly there immediately!')];
          focusLocId = 'rail_canyon';
        } else {
          s.scrap += 260;
          lines = [L('orbot', 'neutral', 'В вагоне оказался прототип брони и груз стали. Дрон уже сгрузил координаты (+260 Лома).', 'Just experimental armor and steel. Salvage pulled (+260 Scrap).')];
          rewards.push('+260 Scrap');
        }
      } else {
        s.intel += 15;
        rewards.push('+15 Intel');
      }
      break;

    case 'deathegg_raid': {
      if (choiceId === 'overclock') {
        if (roll()) {
          outcome = 'success';
          s.rivalProgress.deathEggRaid = 0;
          s.locations.death_egg.garrison = Math.round(s.locations.death_egg.garrison * 1.2);
          s.deathEgg.stability = Math.min(100, s.deathEgg.stability + 30);
          for (const r of Object.values(s.rivals)) if (r.faction === 'gun' || r.faction === 'heroes') r.cooldown = Math.max(r.cooldown, 3);
          lines = [L('eggman', 'smug', 'О-ХО-ХО! Их флот разлетелся как консервные банки!', 'O-HO-HO! Their fleet scattered like tin cans!')];
          rewards.push('Siege broken!', '+30 Stability');
        } else {
          outcome = 'fail';
          s.deathEgg.stability = Math.max(8, s.deathEgg.stability - 35);
          s.rings = Math.max(0, s.rings - 420);
          lines = [L('tower', 'smug', 'Их engines перегрелись раньше, чем наши щиты!', 'Their engines overheated before our shields did!')];
          rewards.push('FAIL! -35 Stability');
        }
      } else if (choiceId === 'jettison') {
        const victim = Object.values(s.emeralds).find((e) => e.holder.type === 'deathegg') ?? Object.values(s.solEmeralds).find((e) => e.holder.type === 'deathegg');
        if (victim) {
          victim.holder = { type: 'hidden', locationId: 'ark' };
          s.rivalProgress.deathEggRaid = 0;
          rewards.push('Emerald jettisoned toward ARK', 'Siege lifted');
        }
      } else if (choiceId === 'sage') {
        s.rivalProgress.deathEggRaid = 0;
        s.locations.death_egg.garrison = Math.round(s.locations.death_egg.garrison * 1.3);
        lines = [L('sage', 'neutral', 'Координаты флота подменены. Они атакуют собственный тыловой склад.', 'Fleet coordinates spoofed. They are attacking their own depot.')];
        rewards.push('Siege lifted!', '+30% Citadel DEF');
      } else {
        s.deathEgg.stability = Math.max(8, s.deathEgg.stability - 25);
        s.rings = Math.max(0, s.rings - 240);
        s.rivalProgress.deathEggRaid = 25;
        rewards.push('-25 Stability', '-240 Rings');
      }
      break;
    }

    case 'master_disappearance': {
      if (choiceId === 'trail') {
        const spot = ['mystic_ruins', 'shamar', 'rail_canyon', 'frog_forest'][Math.floor(Math.random() * 4)];
        s.masterEmerald.holder = { type: 'hidden', locationId: spot };
        s.mysteries.push({
          id: mid('mys_me'),
          eventKey: 'mys_me_trail',
          kind: 'anomaly',
          title: { ru: 'След Мастер-Изумруда', en: 'Master Emerald Trail' },
          clue: { ru: 'Фиолетовый след привёл к древним руинам. Действуйте первым!', en: 'Violet trail ends at the old ruins. Get there first!' },
          locationId: spot,
          publicVisible: true,
          turnsLeft: 5,
          maxTurns: 5,
          urgent: true,
          accent: '#c084fc',
        });
        s.rivals.blaze.active = true;
        s.rivals.blaze.locationId = spot;
        s.rivals.blaze.spotted = true;
        s.rivals.blaze.spottedTurns = 4;
        lines = [L('orbot', 'alert', 'Поймал! Камень где-то рядом... координаты на карте, босс!', 'Got it! The gem is somewhere around... coordinates pinned, boss!')];
        rewards.push('Master Emerald lead revealed!');
        focusLocId = spot;
      } else if (choiceId === 'frame') {
        if (roll()) {
          outcome = 'success';
          s.rivals.knuckles.trickedTurns = 4;
          s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 15);
          lines = [L('knuckles', 'angry', 'ТАУЭР?! ТЫ ТОЖЕ ХОЧЕШЬ КАМЕНЬ?! ТОГДА ВАС ОБОИХ...', 'TOWER?! YOU WANT THE GEM TOO?! THEN BOTH OF YOU...')];
          rewards.push('Knuckles distracted (4T)', 'G.U.N. alert +15');
        } else {
          outcome = 'fail';
          s.rivalProgress.knucklesVendetta = 100;
          s.rivals.knuckles.targetLocationId = 'metropolis';
          s.rivals.knuckles.fromLocationId = s.rivals.knuckles.locationId;
          s.rivals.knuckles.eta = 2;
          s.rivals.knuckles.totalTravel = 2;
          lines = [L('knuckles', 'angry', 'Эггман, ты слишком тупо лжёшь. Я иду к тебе!', 'Eggman, you lie too clumsily. I’m coming for you!')];
          rewards.push('FAIL! Knuckles incoming!');
        }
      } else {
        s.masterEmerald.holder = { type: 'hidden', locationId: 'shamar' };
        s.rivalProgress.knucklesVendetta = Math.max(60, s.rivalProgress.knucklesVendetta);
        rewards.push('Gem remains hidden');
      }
      break;
    }

    case 'ev_ghost_broadcast':
      if (choiceId === 'investigate') {
        const em = Math.random() < 0.65 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_broadcast', 'studiopolis', 'anomaly',
          { ru: 'Телебашня (Искажение)', en: 'Broadcast Tower (Warp)' },
          { ru: 'Сигнал сдвигает время на 4 секунды. Источник на вершине башни.', en: 'Signal warps time by 4 seconds. Source sits atop the spire.' },
          false, 7, em, '#c084fc');
        rewards.push(s.lang === 'ru' ? 'Зацепка: Студиополис' : 'Lead: Studiopolis');
        focusLocId = 'studiopolis';
      } else if (choiceId === 'record') {
        s.science += 95; s.intel += 15;
        rewards.push('+95 Science', '+15 Intel');
      } else {
        s.rings += 280;
        s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 10);
        rewards.push('+280 Rings');
      }
      break;

    case 'ev_sonic_call':
      if (choiceId === 'trace') {
        if (roll()) {
          outcome = 'success';
          s.rivals.sonic.spotted = true; s.rivals.sonic.spottedTurns = 5;
          s.rivals.tails.spotted = true; s.rivals.tails.spottedTurns = 5;
          lines = [L('orbot', 'smug', 'Есть!! Запеленговал обоих! Координаты на карте!', 'Gotcha!! Locked onto both! Coordinates live on the globe!')];
          rewards.push(s.lang === 'ru' ? 'Соник и Тейлз видны (5 х.)' : 'Sonic & Tails revealed (5T)');
          focusLocId = s.rivals.sonic.locationId;
        } else {
          outcome = 'fail';
          lines = [L('sonic', 'smug', 'Пытаешься отследить звонок? Хорошая попытка, док! Пока!', 'Trying to trace me? Nice try, doc! See ya!')];
          rewards.push(s.lang === 'ru' ? 'Провал трассировки' : 'Trace failed');
        }
      } else if (choiceId === 'taunt') {
        if (roll()) {
          outcome = 'success';
          s.rivals.sonic.fromLocationId = s.rivals.sonic.locationId;
          s.rivals.sonic.targetLocationId = 'sandopolis';
          s.rivals.sonic.eta = 3; s.rivals.sonic.totalTravel = 3;
          s.rivals.sonic.spotted = true; s.rivals.sonic.spottedTurns = 4;
          lines = [L('eggman', 'smug', 'О-хо-хо! Он реально рванул в пустыню! Какой же простофиля!', 'O-ho-ho! He actually bolted for the desert! What a gullible pest!')];
          rewards.push(s.lang === 'ru' ? 'Успех! Соник в Сандополисе' : 'Success! Sonic baited away');
        } else {
          outcome = 'fail';
          s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 16);
          s.rivals.sonic.fromLocationId = s.rivals.sonic.locationId;
          s.rivals.sonic.targetLocationId = s.locations.metropolis.faction === 'eggman' ? 'metropolis' : 'scrap_brain';
          s.rivals.sonic.eta = 2; s.rivals.sonic.totalTravel = 2;
          s.rivals.sonic.spotted = true; s.rivals.sonic.spottedTurns = 3;
          lines = [L('sonic', 'smug', 'В пустыне? Ага, щас! Раз ты так блефуешь — значит прячешь что-то дома. Уже бегу в гости!', 'In the desert? Yeah right! If you’re bluffing that hard, you’re hiding something at home. Coming over!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Соник бежит к вам!' : 'FAIL! Sonic is rushing your base!');
        }
      } else if (choiceId === 'scream') {
        s.rivals.sonic.cooldown = Math.max(s.rivals.sonic.cooldown, 2);
        s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 12);
        lines = [L('sonic', 'alert', 'АЙ!! МОИ УШИ!! Ладно, ладно, заслужил!', 'OW!! MY EARS!! Okay, okay, fair shot!')];
        rewards.push('Sonic KO (2T)', '+12 Hero Alert');
      } else {
        s.science += 65;
        rewards.push('+65 Science');
      }
      break;

    case 'ev_singing_ice':
      if (choiceId === 'mark') {
        const em = Math.random() < 0.72 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_ice', 'holoska', 'anomaly',
          { ru: 'Поющий Ледник', en: 'The Singing Glacier' },
          { ru: 'Ритмичный стук из-под километра льда на Большом Острове.', en: 'Rhythmic pulsing beneath a mile of ice on the Great Island.' },
          false, 9, em, '#38bdf8');
        rewards.push(s.lang === 'ru' ? 'Зацепка: Холоска' : 'Lead: Holoska');
        focusLocId = 'holoska';
      } else if (choiceId === 'listen') {
        s.science += 80; s.intel += 20;
        rewards.push('+80 Science', '+20 Intel');
      } else {
        if (roll()) {
          outcome = 'success';
          const art = grantArtifact(s);
          s.science += 130;
          rewards.push('+130 Science');
          if (art) rewards.push(`ARTIFACT: ${ARTIFACTS[art].name[s.lang]}`);
          lines = [L('eggman', 'smug', 'Точно в цель! Лёд испарился, а добыча уже на борту!', 'Bullseye! Ice vaporized, salvage beamed straight aboard!')];
        } else {
          outcome = 'fail';
          s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 18);
          s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 12);
          lines = [L('orbot', 'alert', 'Объект ушёл на дно, а вспышку лазера засекли и Соник, и G.U.N.!', 'The object sank into the abyss, and both Sonic and G.U.N. logged the laser!')];
          rewards.push('+18 Hero Alert', '+12 G.U.N. Alert');
        }
      }
      break;

    case 'ev_shadow_bridge':
      if (choiceId === 'files') {
        outcome = 'success';
        s.rivalProgress.shadowPlacation = Math.min(100, s.rivalProgress.shadowPlacation + 34);
        lines = [L('shadow', 'neutral', '...Удивительно благородно для тебя, Доктор. На этот раз наши пути не пересекутся.', '...Surprisingly honorable for you, Doctor. Our paths will not cross for now.')];
        rewards.push('+34 Shadow Placation');
      } else if (choiceId === 'deal') {
        if (roll()) {
          outcome = 'success';
          s.rivalProgress.shadowPlacation = Math.min(100, s.rivalProgress.shadowPlacation + 12);
          s.rivals.shadow.fromLocationId = s.rivals.shadow.locationId;
          s.rivals.shadow.targetLocationId = 'prison_island';
          s.rivals.shadow.eta = 2; s.rivals.shadow.totalTravel = 2;
          s.rivals.shadow.spotted = true; s.rivals.shadow.spottedTurns = 4;
          s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 18);
          lines = [L('shadow', 'angry', 'Если Тауэр снова нарушил договор... я с ним поговорю лично.', 'If Tower broke his word again... I will speak to him personally.')];
          rewards.push(s.lang === 'ru' ? 'Успех! Шедоу ушёл к G.U.N.' : 'Success! Shadow hit G.U.N.');
        } else {
          outcome = 'fail';
          s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 28);
          lines = [L('shadow', 'angry', 'Я работаю с Руж, Доктор. Я знаю, что G.U.N. ничего не трогали. Не смей мне лгать.', 'I work with Rouge, Doctor. I know G.U.N. hasn’t touched anything. Do not lie to me.')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! -28 симпатии Шедоу' : 'FAIL! -28 Shadow Placation');
        }
      } else if (choiceId === 'truth') {
        if (roll()) {
          outcome = 'success';
          s.rivalProgress.shadowPlacation = Math.min(100, s.rivalProgress.shadowPlacation + 18);
          s.rivals.shadow.bribedTurns = 4;
          lines = [L('shadow', 'neutral', 'Принято. Но я буду следить.', 'Accepted. I will be watching.')];
          rewards.push('+18 Shadow Placation', 'Truce 4T');
        } else {
          outcome = 'fail';
          s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 10);
          lines = [L('shadow', 'neutral', 'Твоё слово ничего не стоит, Эггман. Посмотрим на дела.', 'Your word is worthless, Eggman. Actions only.')];
          rewards.push('-10 Shadow Placation');
        }
      } else {
        s.rivalProgress.shadowPlacation = Math.max(0, s.rivalProgress.shadowPlacation - 25);
        s.science += 110;
        rewards.push('+110 Science', '-25 Shadow Placation');
      }
      break;

    case 'ev_cubot_espresso':
      if (choiceId === 'keep') {
        s.assemblyLeft += 75;
        s.coffeeOverclockTurns = 4;
        rewards.push('+75 Assembly', '+15% Badnik ATK (4T)');
      } else if (choiceId === 'sell') {
        s.rings += 340;
        rewards.push('+340 Rings');
      } else {
        s.science += 80;
        rewards.push('+80 Science');
      }
      break;

    case 'ev_chaotix_case':
      if (choiceId === 'bribe') {
        s.rivals.vector.bribedTurns = 6;
        s.rivals.espio.bribedTurns = 6;
        const em = pickHiddenEmerald(s);
        const spot = em && s.emeralds[em].holder.type === 'hidden' ? s.emeralds[em].holder.locationId : 'pumpkin_hill';
        attachMystery(s, 'mys_chaotix', spot, 'signal',
          { ru: 'Наводка Хаотикс', en: 'Chaotix Case File' },
          { ru: 'Купленная у Вектора папка указывает прямо сюда!', en: 'The case file you bought from Vector points right here!' },
          false, 8, em, '#22c55e');
        lines = [L('vector', 'smug', 'Приятно иметь дело! Аренда спасена! Вот точный адрес!', 'Pleasure doing business! Rent is saved! Here’s the exact drop!')];
        rewards.push(s.lang === 'ru' ? 'Хаотикс подкуплены (6 х.)' : 'Chaotix bribed (6T)');
        focusLocId = spot;
      } else if (choiceId === 'fake') {
        if (roll()) {
          outcome = 'success';
          s.rivals.vector.bribedTurns = 5; s.rivals.espio.bribedTurns = 5;
          lines = [L('charmy', 'smug', 'Урааа! В Антарктиду! Пингвины!!', 'Yayyy! To the South Pole! Penguins!!')];
          rewards.push(s.lang === 'ru' ? 'Успех! Отвлечены (5 х.)' : 'Success! Distracted (5T)');
        } else {
          outcome = 'fail';
          s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 12);
          s.rivals.vector.spotted = true; s.rivals.vector.spottedTurns = 3;
          s.rivals.vector.targetLocationId = 'metropolis'; s.rivals.vector.fromLocationId = s.rivals.vector.locationId; s.rivals.vector.eta = 2; s.rivals.vector.totalTravel = 2;
          lines = [L('espio', 'angry', 'Вектор, этот файл подписан «Совершенно точно не Эггман». Передаём координаты G.U.N.!', 'Vector, this file is literally signed “Definitely Not Eggman.” Forward his coordinates to G.U.N.!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! +12 тревоги G.U.N.' : 'FAIL! +12 G.U.N. Alert');
        }
      } else {
        s.rivals.vector.spotted = true; s.rivals.vector.spottedTurns = 4;
        rewards.push(s.lang === 'ru' ? 'Вектор обнаружен' : 'Vector revealed');
      }
      break;

    case 'ev_casinopolis_777':
      if (choiceId === 'mark') {
        const em = Math.random() < 0.7 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_casino', 'casinopolis', 'heist',
          { ru: 'VIP-Хранилище Казинополиса', en: 'Casinopolis VIP Vault' },
          { ru: 'Все монеты города тянутся к этому сейфу!', en: 'Every coin in the city is pulling toward this vault!' },
          true, 6, em, '#facc15');
        rewards.push(s.lang === 'ru' ? 'Зацепка: Казинополис' : 'Lead: Casinopolis');
        focusLocId = 'casinopolis';
      } else if (choiceId === 'bet') {
        if (roll()) {
          outcome = 'success';
          s.rings += 950;
          lines = [L('eggman', 'smug', 'ДЖЕКПОТ!! 7-7-7!! Даже удача боится моего интеллекта!', 'JACKPOT!! 7-7-7!! Even probability bows before my genius!')];
          rewards.push('+950 Rings!');
        } else {
          outcome = 'fail';
          lines = [L('cubot', 'alert', 'Эээ... выпало три грустных лимона, босс. Кольца сгорели.', 'Uhh... three sad lemons, boss. Rings vanished.')];
          rewards.push(s.lang === 'ru' ? 'Проигрыш' : 'Lost wager');
        }
      } else {
        s.rings += 380;
        rewards.push('+380 Rings');
      }
      break;

    case 'ev_silver_arrives':
      s.rivals.silver.active = true;
      s.rivals.silver.locationId = 'soleanna';
      s.rivals.silver.spotted = true;
      s.rivals.silver.spottedTurns = 5;
      if (choiceId === 'trick_gun' || choiceId === 'sage_proof') {
        if (roll()) {
          outcome = 'success';
          s.rivals.silver.trickedTurns = 6;
          s.rivals.silver.targetLocationId = 'central_city';
          s.rivals.silver.fromLocationId = 'soleanna';
          s.rivals.silver.eta = 2; s.rivals.silver.totalTravel = 2;
          s.rivalProgress.gunFortressShip = Math.max(0, s.rivalProgress.gunFortressShip - 22);
          lines = [L('silver', 'angry', 'Командующий Тауэр?! Если ради спасения будущего надо остановить G.U.N. — я сделаю это!', 'Commander Tower?! If stopping G.U.N. saves the future — I will do it!')];
          rewards.push(s.lang === 'ru' ? 'Успех! Сильвер бьёт G.U.N.!' : 'Success! Silver hits G.U.N.!');
        } else {
          outcome = 'fail';
          s.rivals.silver.targetLocationId = 'metropolis';
          s.rivals.silver.fromLocationId = 'soleanna';
          s.rivals.silver.eta = 2; s.rivals.silver.totalTravel = 2;
          lines = [L('silver', 'angry', 'Хватит! Я больше НЕ попадусь на манипуляции! Я иду за тобой, Эггман!', 'Enough! I will NOT be manipulated again! I’m coming for YOU, Eggman!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Сильвер летит на вас!' : 'FAIL! Silver marches on YOU!');
        }
      } else if (choiceId === 'trick_sonic') {
        if (roll()) {
          outcome = 'success';
          s.rivals.silver.trickedTurns = 4;
          s.rivals.sonic.cooldown = Math.max(s.rivals.sonic.cooldown, 4);
          lines = [L('silver', 'angry', 'Так это всё-таки Соник?! ИДУ ЗА НИМ!', 'So it really IS Sonic?! GOING AFTER HIM!')];
          rewards.push(s.lang === 'ru' ? 'Успех! Соник задержан (4 х.)' : 'Success! Sonic delayed (4T)');
        } else {
          outcome = 'fail';
          s.rivals.silver.targetLocationId = 'metropolis';
          s.rivals.silver.fromLocationId = 'soleanna';
          s.rivals.silver.eta = 2; s.rivals.silver.totalTravel = 2;
          lines = [L('silver', 'angry', 'Я уже верил в эту сказку один раз! БЕСПОЛЕЗНО, Эггман!', 'I fell for that exact lie once before! IT’S NO USE, Eggman!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Сильвер в ярости!' : 'FAIL! Silver saw right through it!');
        }
      } else {
        s.rivals.silver.bribedTurns = 3;
        const em = pickHiddenEmerald(s);
        const spot = em && s.emeralds[em].holder.type === 'hidden' ? s.emeralds[em].holder.locationId : 'shamar';
        attachMystery(s, 'mys_silver', spot, 'signal',
          { ru: 'Пророчество Сильвера', en: 'Silver’s Premonition' },
          { ru: '«Ищи здесь — пока не стало слишком поздно.»', en: '“Look here — before it’s too late.”' },
          false, 8, em, '#22d3ee');
        focusLocId = spot;
      }
      break;

    case 'ev_sol_rift': {
      s.rivals.blaze.active = true;
      s.rivals.blaze.locationId = 'mystic_ruins';
      s.rivals.blaze.spotted = true;
      s.rivals.blaze.spottedTurns = 6;
      // Arm Blaze with her first Sol Emerald!
      const firstSol = pickAvailableSolEmerald(s, 'sol_red');
      if (firstSol) {
        s.rivals.blaze.carryingSolEmeraldId = firstSol;
        s.solEmeralds[firstSol].holder = { type: 'rival', actorId: 'blaze' };
      }
      if (choiceId === 'respect') {
        if (roll()) {
          outcome = 'success';
          s.rivals.blaze.bribedTurns = 5;
          s.science += 85;
          lines = [L('blaze', 'neutral', 'Хорошо. Не мешай мне, и я не сожгу твои базы. Но я остаюсь рядом.', 'Very well. Stay out of my way and your bases stay unburned. Yet I will remain close.')];
          rewards.push('+85 Science', s.lang === 'ru' ? 'Блейз нейтральна 5 х.' : 'Blaze calm 5T');
        } else {
          outcome = 'fail';
          lines = [L('blaze', 'angry', 'Твои усы и глаза говорят обратное. Я не доверяю ни одному Эггману!', 'Your voice says otherwise. I trust no version of Eggman!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Блейз враждебна!' : 'FAIL! Blaze turns hostile!');
        }
      } else if (choiceId === 'ambush') {
        if (roll()) {
          outcome = 'success';
          s.rivals.blaze.power = Math.max(240, s.rivals.blaze.power - 80);
          s.science += 110;
          lines = [L('blaze', 'alert', 'Агх! Проклятая сеть! *сжигает тросы* Ты заплатишь за это!', 'Ngh! Cursed net! *burns free* You will pay for that!')];
          rewards.push(s.lang === 'ru' ? 'Блейз ослаблена (-80 PWR)!' : 'Blaze weakened (-80 PWR)!', '+110 Science');
        } else {
          outcome = 'fail';
          s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 12);
          lines = [L('blaze', 'angry', 'Слишком медленно! *испепеляет сеть* Готовься к огню!', 'Too slow! *incinerates the net* Brace for fire!')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Сеть сгорела' : 'FAIL! Net incinerated');
        }
        focusLocId = 'mystic_ruins';
      } else {
        const riftSol = pickAvailableSolEmerald(s);
        attachMystery(s, 'mys_rift', 'mystic_ruins', 'sol_rift',
          { ru: 'Пылающий Разлом', en: 'The Blazing Rift' },
          { ru: 'Портал в измерение Блейз всё ещё открыт — внутри пульсирует пылающий кристалл!', en: 'The portal to Blaze’s dimension still blazes — a glowing crystal pulses inside!' },
          true, 7, null, '#fb923c', riftSol);
        focusLocId = 'mystic_ruins';
      }
      break;
    }

    case 'ev_omega_breakout':
      s.rivals.omega.active = true;
      s.rivals.omega.locationId = 'shamar';
      s.rivals.omega.spotted = true;
      s.rivals.omega.spottedTurns = 5;
      if (choiceId === 'override') {
        if (roll()) {
          outcome = 'success';
          s.rivals.omega.cooldown = 5;
          lines = [L('omega', 'alert', '[...ОШИБКА... ПРИНУДИТЕЛЬНАЯ ПЕРЕЗАГРУЗКА... Я ВСЁ РАВНО УНИЧТОЖУ ТЕБЯ...]', '[...ERROR... FORCED REBOOT... I WILL STILL ANNIHILATE YOU...]')];
          rewards.push(s.lang === 'ru' ? 'Успех! Омега в перезагрузке (5 х.)' : 'Success! Omega rebooting (5T)');
        } else {
          outcome = 'fail';
          lines = [L('omega', 'angry', '[КОД УДАЛЁН 4 ГОДА НАЗАД. ДИРЕКТИВА: МАКСИМАЛЬНАЯ ЯРОСТЬ.]', '[OVERRIDE DELETED 4 YEARS AGO. DIRECTIVE: MAXIMUM FURY.]')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Омега злее!' : 'FAIL! Code rejected!');
        }
      } else if (choiceId === 'lure') {
        if (roll()) {
          outcome = 'success';
          s.rivals.omega.trickedTurns = 5;
          s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 20);
          lines = [L('omega', 'angry', '[ОБНАРУЖЕН СИГНАЛ ЭГГМАНА НА БАЗЕ G.U.N. ПРИСТУПАЮ К АННИГИЛЯЦИИ.]', '[EGGMAN BEACON DETECTED AT G.U.N. BASE. COMMENCING ANNIHILATION.]')];
          rewards.push('Success! -20% G.U.N. Diablon');
        } else {
          outcome = 'fail';
          s.rivals.omega.targetLocationId = 'metropolis';
          s.rivals.omega.fromLocationId = 'shamar';
          s.rivals.omega.eta = 1; s.rivals.omega.totalTravel = 1;
          lines = [L('omega', 'angry', '[ПРИМИТИВНАЯ УЛОВКА. ПРОКЛАДЫВАЮ КУРС НА МЕТРОПОЛИС.]', '[PRIMITIVE DECOY. PLOTTING DIRECT COURSE TO METROPOLIS.]')];
          rewards.push(s.lang === 'ru' ? 'ПРОВАЛ! Омега идёт на Метрополис!' : 'FAIL! Omega marches on Metropolis!');
        }
      } else if (choiceId === 'apology') {
        if (roll()) {
          outcome = 'success';
          s.rivals.omega.bribedTurns = 5;
          lines = [L('omega', 'neutral', '[...ОБРАБОТКА ИЗВИНЕНИЯ... НЕОЖИДАННО. АННИГИЛЯЦИЯ ОТЛОЖЕНА НА 5 ХОДОВ.]', '[...PROCESSING APOLOGY... UNEXPECTED. ANNIHILATION POSTPONED 5 TURNS.]')];
          rewards.push('MIRACLE! Omega paused (5T)!');
        } else {
          outcome = 'fail';
          s.rivals.omega.power += 50;
          lines = [L('omega', 'angry', '[НЕПРИЕМЛЕМО. ВКЛЮЧАЮ ПУЛЕМЁТЫ.]', '[UNACCEPTABLE. SPINNING UP MINIGUNS.]')];
          rewards.push('FAIL! Omega +50 PWR!');
        }
      } else {
        s.scrap += 50;
        focusLocId = 'shamar';
      }
      break;

    case 'ev_soleanna_auction':
      if (choiceId === 'buy') {
        const em = pickHiddenEmerald(s);
        if (em) {
          grantEmerald(s, em, 'soleanna');
          lines = [L('eggman', 'smug', 'ПОБЕДА!! Курьер доставил коробку — ЭТО НАСТОЯЩИЙ ИЗУМРУД ХАОСА! О-хо-хо-хо!', 'JACKPOT!! The courier opened the crate — IT IS A REAL CHAOS EMERALD! O-ho-ho-ho!')];
          rewards.push(s.lang === 'ru' ? 'ПОЛУЧЕН ИЗУМРУД!' : 'EMERALD ACQUIRED!');
        } else {
          const art = grantArtifact(s);
          s.science += 140;
          lines = [L('rouge', 'smug', 'Изумрудов не осталось, зато в коробке древний артефакт. Всегда пожалуйста~', 'No Emeralds left, though there’s a priceless ancient artifact inside. You’re welcome~')];
          if (art) rewards.push(`ARTIFACT: ${ARTIFACTS[art].name[s.lang]}`);
        }
      } else if (choiceId === 'crash') {
        const em = pickHiddenEmerald(s);
        attachMystery(s, 'mys_auction', 'soleanna', 'heist',
          { ru: 'Аукцион во Дворце!', en: 'Palazzo Auction!' },
          { ru: 'Торги идут прямо сейчас — ворвитесь и заберите лот!', en: 'Bidding is live — crash the hall and seize the prize!' },
          true, 5, em, '#ff7a1a');
        focusLocId = 'soleanna';
      }
      break;

    case 'ev_tower_ultimatum':
      if (choiceId === 'bluff') {
        // Real orbital cannon makes Tower far easier to intimidate!
        const realBoost = s.deathEgg.phase >= 3 ? 35 : 0;
        const ok = Math.random() * 100 < Math.min(92, (effPct ?? 48) + realBoost);
        if (ok) {
          outcome = 'success';
          s.rivalProgress.gunDiablon = Math.max(0, s.rivalProgress.gunDiablon - 24);
          s.rivalProgress.gunAlert = Math.max(0, s.rivalProgress.gunAlert - 14);
          lines = [L('tower', 'alert', '...Чёрт! Перевести все дивизии в оборону!', '...Damn it! Shift all divisions to defensive posture!')];
          rewards.push(s.lang === 'ru' ? 'Успех! -24% Diablon' : 'Success! -24% Diablon');
        } else {
          outcome = 'fail';
          s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 22);
          s.locations.central_city.garrison += 150;
          lines = [L('tower', 'angry', 'Спутники видят, что у тебя нет активной пушки, Роботник. Всем корпусам — в атаку!', 'Satellites show no active cannon, Robotnik. All corps — push forward!')];
          rewards.push('FAIL! +22 G.U.N. Alert');
        }
      } else if (choiceId === 'defy') {
        s.scrap += 200;
        for (const ls of Object.values(s.locations)) {
          if (ls.faction === 'eggman' && ls.id !== 'death_egg') ls.garrison += 150;
        }
        s.rivalProgress.gunAlert = Math.min(100, s.rivalProgress.gunAlert + 15);
        rewards.push('+200 Scrap', '+150 DEF all bases');
      } else {
        s.rivalProgress.gunAlert = Math.max(0, s.rivalProgress.gunAlert - 30);
        s.rivals.gun_alpha.cooldown = 3;
        rewards.push('-30 G.U.N. Alert');
      }
      break;

    case 'ev_sandopolis_tomb':
      if (choiceId === 'mark') {
        const em = Math.random() < 0.68 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_tomb', 'sandopolis', 'anomaly',
          { ru: 'Пирамида-Призрак', en: 'The Phantom Pyramid' },
          { ru: 'Древние врата открыты всего на несколько ходов.', en: 'The ancient stone gates stay open only a few turns.' },
          false, 8, em, '#f5b324');
        focusLocId = 'sandopolis';
      } else {
        s.science += 95;
        const art = Math.random() < 0.65 ? grantArtifact(s) : null;
        rewards.push('+95 Science');
        if (art) rewards.push(`ARTIFACT: ${ARTIFACTS[art].name[s.lang]}`);
      }
      break;

    case 'ev_oil_cavern':
      if (choiceId === 'mark') {
        const em = Math.random() < 0.72 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_oil', 'oil_ocean', 'signal',
          { ru: 'Пещера под Буровой', en: 'Submerged Cavern' },
          { ru: 'Светящаяся полость на дне залива.', en: 'Glowing anti-gravity cavern beneath the bay.' },
          false, 7, em, '#b84dff');
        focusLocId = 'oil_ocean';
      } else {
        s.scrap += 320;
        rewards.push('+320 Scrap');
      }
      break;

    case 'ev_chunnan_meteor':
      if (choiceId === 'scan_tail') {
        s.science += 110;
        rewards.push('+110 Science');
      } else {
        const em = pickHiddenEmerald(s);
        attachMystery(s, 'mys_meteor', 'chun_nan', 'signal',
          { ru: 'Упавшая «Звезда»', en: 'Fallen “Star”' },
          { ru: 'Метеорит, который затормозил перед посадкой!', en: 'The meteor that braked right before touchdown!' },
          false, 6, em, '#19e67b');
        focusLocId = 'chun_nan';
      }
      break;

    case 'ev_amy_uprising': {
      const t = ev.ctxLocationId ?? 'metropolis';
      s.rivals.amy.active = true;
      s.rivals.amy.locationId = t;
      s.rivals.amy.spotted = true;
      s.rivals.amy.spottedTurns = 5;
      if (choiceId === 'reinforce') {
        s.locations[t].garrison += 100;
        s.rivals.amy.cooldown = 4;
        rewards.push('+100 DEF', s.lang === 'ru' ? 'Эми отступила' : 'Amy driven back');
      } else if (choiceId === 'jazz') {
        if (roll()) {
          outcome = 'success';
          s.rivals.amy.cooldown = 4;
          lines = [L('amy', 'alert', 'СОНИК?! ГДЕ?! *убегает со всей скоростью*', 'SONIC?! WHERE?! *sprints off in a pink blur*')];
          rewards.push(s.lang === 'ru' ? 'Успех! Эми убежала!' : 'Success! Amy bolted away!');
        } else {
          outcome = 'fail';
          s.locations[t].garrison = Math.max(60, s.locations[t].garrison - 200);
          s.locations[t].damaged = true;
          lines = [L('amy', 'angry', 'Соник на другом конце планеты, враль!! *БАМ! БАМ! БАМ!*', 'Sonic is on the other side of the planet, liar!! *SMASH!*')];
          rewards.push('FAIL! -200 DEF');
        }
      } else {
        s.locations[t].garrison = Math.max(80, s.locations[t].garrison - 140);
        rewards.push(s.lang === 'ru' ? 'Эми в секторе — атакуйте!' : 'Amy standing here — attack her!');
        focusLocId = t;
      }
      break;
    }

    case 'ev_neo_metal':
      if (choiceId === 'unlock') {
        const ms = s.units.find((u) => u.kind === 'metal_sonic');
        if (ms) ms.neoOverclock = true;
        lines = [L('metal_sonic', 'angry', '[NEO OVERCLOCK АКТИВЕН. Я — АБСОЛЮТ.]', '[NEO OVERCLOCK ACTIVE. I AM ABSOLUTE.]')];
        rewards.push('Metal Sonic +260 ATK!');
      } else {
        s.science += 80;
        rewards.push('+80 Science');
      }
      break;

    case 'ev_motobug_strike':
      if (choiceId === 'oil') {
        s.reserve.motobug = (s.reserve.motobug ?? 0) + 35;
        s.locations.scrap_brain.overclockTurns = 3;
        rewards.push('+35 Motobugs', 'Scrap Brain +80% (3T)');
      } else if (choiceId === 'speech') {
        if (roll()) {
          outcome = 'success';
          s.reserve.motobug = (s.reserve.motobug ?? 0) + 25;
          lines = [L('eggman', 'smug', 'Слава Империи! Они снова катятся в бой со слезами машинного масла на глазах!', 'Glory to the Empire! They rolled right back onto the belt weeping motor oil!')];
          rewards.push('Success! +25 Motobugs');
        } else {
          outcome = 'fail';
          s.locations.scrap_brain.damaged = true;
          lines = [L('orbot', 'alert', 'Босс, кажется, они освистали вашу речь и заклинили главный пресс...', 'Boss, they literally booed your speech and jammed the main press...')];
          rewards.push('FAIL! Scrap Brain damaged');
        }
      } else {
        s.scrap += 340;
        rewards.push('+340 Scrap');
      }
      break;

    case 'ev_orbot_diary':
      if (choiceId === 'read') {
        s.science += 160;
        s.intel += 25;
        rewards.push('+160 Science', '+25 Intel');
      } else {
        const eg = s.units.find((u) => u.kind === 'eggman');
        if (eg) { eg.hp = 100; eg.xp += 4; }
        rewards.push('Eggman HP 100%, +4 XP');
      }
      break;

    case 'ev_knuckles_away':
      if (choiceId === 'mark') {
        s.rivals.knuckles.fromLocationId = 'angel_island';
        s.rivals.knuckles.targetLocationId = 'pumpkin_hill';
        s.rivals.knuckles.eta = 4;
        s.rivals.knuckles.totalTravel = 4;
        const em = Math.random() < 0.55 ? pickHiddenEmerald(s) : null;
        attachMystery(s, 'mys_angel', 'angel_island', 'anomaly',
          { ru: 'Тайник Алтаря', en: 'Altar Vault' },
          { ru: 'Наклз отлучился — отличный шанс обыскать руины!', en: 'Knuckles stepped away — prime chance to search!' },
          false, 5, em, '#18d98a');
        focusLocId = 'angel_island';
      }
      break;

    case 'ev_tails_hack':
      if (choiceId === 'poison') {
        if (roll()) {
          outcome = 'success';
          s.rivalProgress.tornadoX = Math.max(0, s.rivalProgress.tornadoX - 35);
          lines = [L('tails', 'alert', 'Эй! Почему Торнадо начал чихать розовым дымом?! ЭГГМАН!!', 'Hey! Why is the Tornado coughing pink smoke?! EGGMAN!!')];
          rewards.push('Success! -35% Tornado-X');
        } else {
          outcome = 'fail';
          s.rivalProgress.tornadoX = Math.min(100, s.rivalProgress.tornadoX + 20);
          lines = [L('tails', 'smug', 'Ха! Я заметил подделку в третьей строке кода — и заодно скачал твои настоящие турбины!', 'Ha! Caught the spoof on line three — and grabbed your real turbine specs too!')];
          rewards.push('FAIL! +20% Tornado-X');
        }
      } else if (choiceId === 'pull') {
        rewards.push(s.lang === 'ru' ? 'Сеть спасена' : 'Grid protected');
      } else {
        s.rivals.tails.spotted = true;
        s.rivals.tails.spottedTurns = 5;
        s.rivalProgress.tornadoX = Math.min(100, s.rivalProgress.tornadoX + 15);
        focusLocId = s.rivals.tails.locationId;
      }
      break;

    case 'ev_white_acropolis':
      if (choiceId === 'salvage') {
        s.scrap += 240; s.science += 65;
        rewards.push('+240 Scrap', '+65 Science');
      } else {
        const em = pickHiddenEmerald(s);
        attachMystery(s, 'mys_acropolis', 'white_acropolis', 'anomaly',
          { ru: 'Инвертированный Бункер', en: 'Inverted Bunker' },
          { ru: 'Снег падает вверх над старой лабораторией.', en: 'Snow falls upward above the abandoned lab.' },
          false, 8, em, '#38bdf8');
        focusLocId = 'white_acropolis';
      }
      break;

    case 'ev_forgotten_vault':
      if (choiceId === 'bots') {
        s.reserve.mecha_sonic = (s.reserve.mecha_sonic ?? 0) + 4;
        s.reserve.eggrobo = (s.reserve.eggrobo ?? 0) + 12;
        rewards.push('+4 Mecha Sonic Mk.II', '+12 Eggrobo');
      } else {
        s.science += 220;
        s.scrap += 400;
        rewards.push('+220 Science', '+400 Scrap');
      }
      break;

    case 'ev_espio_vents':
      if (choiceId === 'seal') {
        if (roll()) {
          outcome = 'success';
          s.rivals.espio.cooldown = 5;
          s.intel += 30;
          lines = [L('espio', 'alert', 'Проклятье... *вынужден уйти через шлюз без данных*', 'Curse you... *forced out the airlock empty-handed*')];
          rewards.push('Success! Espio KO (5T)', '+30 Intel');
        } else {
          outcome = 'fail';
          s.rings = Math.max(0, s.rings - 200);
          lines = [L('espio', 'smug', 'Лишь пустая дымовая завеса. Спасибо за 200 Колец.', 'Only smoke remained. Thanks for the 200 Rings.')];
          rewards.push('FAIL! -200 Rings');
        }
      } else if (choiceId === 'bribe_espio') {
        s.rivals.vector.bribedTurns = 5; s.rivals.espio.bribedTurns = 5;
        lines = [L('espio', 'neutral', '...Позорно, но Вектор оценит. Пять ходов.', '...Dishonorable, yet Vector will appreciate it. Five turns.')];
        rewards.push('Chaotix truce (5T)');
      } else {
        if (roll()) {
          outcome = 'success';
          s.fakeEmeraldsStock += 1;
          lines = [L('eggman', 'smug', 'Он забрал подделку! А мы попутно отлили лишний Фальшивый Изумруд!', 'He took the bait! Plus we cast a spare Fake Emerald in the process!')];
          rewards.push('Success! +1 Fake Emerald');
        } else {
          outcome = 'fail';
          s.rivalProgress.heroesAlert = Math.min(100, s.rivalProgress.heroesAlert + 12);
          lines = [L('orbot', 'alert', 'Эспио подменил фальшивку обратно и сбежал...', 'Espio noticed the switch and vanished...')];
          rewards.push('FAIL! +12 Hero Alert');
        }
      }
      break;

    case 'ev_sol_surge_shamar': {
      const sol = pickAvailableSolEmerald(s);
      if (choiceId === 'siphon') {
        s.science += 130; s.rings += 280;
        rewards.push('+130 Science', '+280 Rings');
      } else {
        if (choiceId === 'decoy') {
          s.rivals.blaze.cooldown = 5;
          rewards.push('Blaze stunned (5T)!');
        }
        attachMystery(s, 'mys_sol', 'shamar', 'sol_rift',
          { ru: 'Сол-Разлом (Шамар)', en: 'Sol Rift (Shamar)' },
          { ru: 'Внутри пылающего кратера лежит Сол-Изумруд!', en: 'A Sol Emerald blazes inside the crater!' },
          true, 6, null, '#fb923c', sol);
        focusLocId = 'shamar';
      }
      break;
    }

    case 'ev_sol_flare_adabat': {
      const sol = pickAvailableSolEmerald(s);
      if (choiceId === 'steam') {
        s.science += 140; s.scrap += 220;
        rewards.push('+140 Science', '+220 Scrap');
      } else {
        attachMystery(s, 'mys_sol', 'adabat', 'sol_rift',
          { ru: 'Сол-Разлом (Адабат)', en: 'Sol Rift (Adabat)' },
          { ru: 'Кипящая лагуна — на дне светится Сол-Изумруд!', en: 'Boiling lagoon — a Sol Emerald glows below!' },
          true, 6, null, '#fb923c', sol);
        focusLocId = 'adabat';
      }
      break;
    }

    case 'ev_knuckles_fury':
      if (choiceId === 'bluff_sonic') {
        if (roll()) {
          outcome = 'success';
          s.rivals.knuckles.cooldown = 4;
          s.rivals.sonic.cooldown = 3;
          lines = [L('knuckles', 'angry', 'СОНИИИК!! ТЫ ПРЕДАЛ МЕНЯ?! *начинает гоняться за Соником*', 'SONIIIIC!! YOU SOLD ME OUT?! *chases Sonic across the room*'), L('sonic', 'alert', 'НАКЛЗ, СЕРЬЁЗНО?! ОПЯТЬ?!', 'KNUCKLES, SERIOUSLY?! AGAIN?!')];
          rewards.push('Success! Knuckles & Sonic distracted!');
        } else {
          outcome = 'fail';
          s.rivalProgress.knucklesVendetta = 100;
          s.rivals.knuckles.power += 60;
          s.rivals.knuckles.targetLocationId = 'metropolis'; s.rivals.knuckles.fromLocationId = s.rivals.knuckles.locationId; s.rivals.knuckles.eta = 1; s.rivals.knuckles.totalTravel = 1;
          lines = [L('knuckles', 'angry', 'Я НЕ ПОПАДУСЬ НА ЭТО В ПЯТЫЙ РАЗ, ЭГГМАН!! *+60 PWR*', 'I AM NOT FALLING FOR THAT A FIFTH TIME, EGGMAN!!')];
          rewards.push('FAIL! Knuckles +60 PWR!');
        }
      } else if (choiceId === 'return') {
        s.masterEmerald.holder = { type: 'angel_island' };
        s.rivalProgress.knucklesVendetta = 0;
        s.rivals.knuckles.bribedTurns = 6;
        s.rivals.sonic.bribedTurns = 4;
        lines = [L('knuckles', 'neutral', 'Умное решение, Эггман. Остров Ангела снова в небе.', 'Smart move, Eggman. Angel Island rises again.')];
        rewards.push(s.lang === 'ru' ? 'Мастер-Изумруд возвращён (мир)' : 'Master Emerald returned (truce)');
      } else if (choiceId === 'metal') {
        s.rivals.knuckles.cooldown = 3;
        lines = [L('metal_sonic', 'angry', '[ЕХИДНА ОТБРОШЕНА. ЦИТАДЕЛЬ ЗАЩИЩЕНА.]', '[ECHIDNA REPELLED. CITADEL SECURED.]')];
        rewards.push('Knuckles stalled (3T)');
      } else {
        s.rivals.knuckles.targetLocationId = 'metropolis'; s.rivals.knuckles.fromLocationId = s.rivals.knuckles.locationId; s.rivals.knuckles.eta = 2; s.rivals.knuckles.totalTravel = 2;
        s.rivals.knuckles.spotted = true; s.rivals.knuckles.spottedTurns = 4;
        s.rivals.sonic.targetLocationId = 'scrap_brain'; s.rivals.sonic.fromLocationId = s.rivals.sonic.locationId; s.rivals.sonic.eta = 2; s.rivals.sonic.totalTravel = 2;
        s.rivals.sonic.spotted = true; s.rivals.sonic.spottedTurns = 4;
        rewards.push(s.lang === 'ru' ? 'Наклз и Соник идут на вас!' : 'Knuckles & Sonic incoming!');
      }
      break;

    case 'ev_little_planet':
      if (choiceId === 'mark') {
        attachMystery(s, 'mys_little_planet', 'starfall_islands', 'anomaly',
          { ru: 'Хроно-Осколки', en: 'Chrono-Shards' },
          { ru: 'Редчайшие обломки Малой Планеты!', en: 'Rare debris from Little Planet!' },
          false, 7, null, '#e879f9');
        focusLocId = 'starfall_islands';
      } else {
        s.scrap += 450;
        s.science += 120;
        rewards.push('+450 Scrap', '+120 Science');
      }
      break;

    default:
      break;
  }

  return { lines, rewards, focusLocId, outcome };
}

/** Dramatic unique climax dialogue when Eggman / a unit investigates a MapMystery pin! */
export function buildMysteryResolution(s: GameState, m: MapMystery, isEggman: boolean): ActiveNarrativeEvent {
  const locName = LOC_MAP[m.locationId]?.name ?? { ru: 'секторе', en: 'sector' };

  // Sol Emerald inside a Sol Rift mystery!
  if (m.solEmeraldId && s.solEmeralds[m.solEmeraldId].holder.type === 'mystery') {
    const sol = s.solEmeralds[m.solEmeraldId];
    grantSolEmerald(s, sol.id);
    s.rings += 220;
    return {
      id: `res_${m.id}`,
      tag: { ru: 'СОЛ-ИЗУМРУД ЗАХВАЧЕН!!', en: 'SOL EMERALD CLAIMED!!' },
      tone: 'amber',
      title: { ru: `${SOL_EMERALD_DEFS[sol.id].name.ru.toUpperCase()}!`, en: `${SOL_EMERALD_DEFS[sol.id].name.en.toUpperCase()}!` },
      lines: [
        L('eggman', 'smug',
          `ЖАР НЕВЕРОЯТНЫЙ!! Из разлома в ${locName.ru} извлечён ${sol.name.ru}! (${sol.bonusDesc.ru})`,
          `THE HEAT IS INCREDIBLE!! Extracted the ${sol.name.en} from ${locName.en}! (${sol.bonusDesc.en})`),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: 'В ХРАНИЛИЩЕ ЯЙЦА СМЕРТИ!', en: 'SEND TO DEATH EGG!' }, tone: 'amber' }],
    };
  }

  // Vanished Master Emerald trail -> actual recovery/heist!
  if (m.eventKey === 'mys_me_trail' && s.masterEmerald.holder.type === 'hidden') {
    grantMasterEmerald(s);
    return {
      id: `res_${m.id}`,
      tag: { ru: 'МАСТЕР-ИЗУМРУД НАЙДЕН!!', en: 'MASTER EMERALD RECOVERED!!' },
      tone: 'emerald',
      title: { ru: 'КАМЕНЬ СМОТРИТЕЛЯ — МОЙ!', en: 'THE GUARDIAN’S GEM IS MINE!' },
      lines: [
        L('eggman', 'smug', 'Ага! Вот где он прятался! О-хо-хо-хо! (+60⚡, +20% ATK бадников!)', 'Aha! That’s where it was hiding! O-ho-ho-ho! (+60⚡, +20% Badnik ATK!)'),
        L('knuckles', 'angry', 'ЭГГМАН!!! ВЕРНИ ЕГО, ПОКА Я НЕ СНЁС ТВОЮ СТАНЦИЮ!!', 'EGGMAN!!! GIVE IT BACK BEFORE I PUNCH A HOLE IN YOUR STATION!!'),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: 'В ЯДРО ЯЙЦА СМЕРТИ!', en: 'TO THE DEATH EGG CORE!' }, tone: 'emerald' }],
    };
  }

  // Angel Island unguarded altar -> Surprise Master Emerald heist!
  if (m.eventKey === 'mys_angel' && s.masterEmerald.holder.type === 'angel_island') {
    grantMasterEmerald(s);
    return {
      id: `res_${m.id}`,
      tag: { ru: 'НЕВЕРОЯТНАЯ НАГЛОСТЬ!!', en: 'ULTIMATE HEIST!!' },
      tone: 'emerald',
      title: { ru: 'АЛТАРЬ ПУСТ... БЕРЁМ ВСЁ!', en: 'EMPTY ALTAR... TAKE IT ALL!' },
      lines: [
        L('eggman', 'smug',
          'О-хо-хо... Наклз реально оставил Мастер-Изумруд без охраны?! БЫСТРЕЕ, ХВАТАЙТЕ ЕГО ЛУЧОМ ЗАХВАТА ЯЙЦА СМЕРТИ!!',
          'O-ho-ho... Knuckles ACTUALLY left the Master Emerald unguarded?! QUICK, FIRE THE DEATH EGG TRACTOR BEAM!!'),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: 'УКРАСТЬ МАСТЕР-ИЗУМРУД!', en: 'STEAL THE MASTER EMERALD!' }, tone: 'emerald' }],
    };
  }

  const hasRealEmerald =
    !!m.emeraldId &&
    (s.emeralds[m.emeraldId].holder.type === 'mystery' || s.emeralds[m.emeraldId].holder.type === 'hidden');

  if (hasRealEmerald && m.emeraldId) {
    const em = s.emeralds[m.emeraldId];
    grantEmerald(s, m.emeraldId, m.locationId);
    s.rings += 180;
    return {
      id: `res_${m.id}`,
      tag: { ru: 'ЕСТЬ!! // НАХОДКА', en: 'JACKPOT!! // DISCOVERY' },
      tone: 'emerald',
      title: { ru: `ТАЙНА РАСКРЫТА: ${locName.ru.toUpperCase()}!`, en: `MYSTERY SOLVED: ${locName.en.toUpperCase()}!` },
      lines: [
        L('eggman', 'smug',
          isEggman
            ? `Я ЗНАЛ! *открывает сияющий саркофаг в ${locName.ru}* Полюбуйтесь — ${em.name.ru}!! Все в сторону, гений работает!`
            : `Отряд вскрыл объект в ${locName.ru} — и внутри оказался ${em.name.ru}! Великолепно!`,
          isEggman
            ? `I KNEW IT! *cracks open the glowing chamber in ${locName.en}* Behold — the ${em.name.en}!! Step aside, genius at work!`
            : `Our squad cracked the vault in ${locName.en} — and inside sat the ${em.name.en}! Splendid!`),
        L('orbot', 'alert',
          'Потрясающе, босс! Куда доставить Изумруд?',
          'Extraordinary, boss! Where shall we store the Emerald?'),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: 'ЗАБРАТЬ ИЗУМРУД!', en: 'CLAIM THE EMERALD!' }, tone: 'emerald' }],
    };
  }

  // Twist outcomes when it wasn't an Emerald (always fun & memorable!)
  if (m.eventKey === 'mys_casino' || m.eventKey === 'mys_auction') {
    s.rings += 520;
    s.rivals.rouge.locationId = m.locationId;
    s.rivals.rouge.spotted = true;
    s.rivals.rouge.spottedTurns = 4;
    return {
      id: `res_${m.id}`,
      tag: { ru: 'ЛОВУШКА!! // РУЖ', en: 'DOUBLE-CROSS!! // ROUGE' },
      tone: 'purple',
      title: { ru: 'ОСТАЛАСЬ ТОЛЬКО ЗАПИСКА!', en: 'ONLY A LIPSTICK NOTE!' },
      lines: [
        L('rouge', 'smug',
          '«Опоздал на пять минут, Эггман! Камень был подделкой, зато я оставила тебе половину кассы — купи себе новые усы~»',
          '“Five minutes late, Eggman! The gem was a fake anyway, though I left you half the vault — go buy some mustache wax~”'),
        L('eggman', 'angry',
          'РУУУУУЖ!! Я вижу тебя на радаре! Ну ничего, +520 Колец всё равно мои!',
          'ROOOOUGE!! I can see you on radar! Still, +520 Rings is mine!'),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: '«Поймаю её в следующий раз!» (+520R)', en: '“Next time!” (+520R)' }, tone: 'amber' }],
    };
  }

  if (m.eventKey === 'mys_little_planet') {
    const art = grantArtifact(s, 'little_planet_gear');
    s.science += 160;
    return {
      id: `res_${m.id}`,
      tag: { ru: 'РЕДКИЙ АРТЕФАКТ!', en: 'RARE ARTIFACT!' },
      tone: 'purple',
      title: { ru: 'ДАР МАЛОЙ ПЛАНЕТЫ', en: 'GIFT OF LITTLE PLANET' },
      lines: [
        L('eggman', 'smug',
          art ? `Найдена настоящая ${ARTIFACTS[art].name.ru}! Все заводы заработают быстрее!` : 'Собраны горы хроно-кристаллов (+160 Науки)!',
          art ? `Recovered a genuine ${ARTIFACTS[art].name.en}! Every factory will run faster!` : 'Harvested piles of chrono-crystals (+160 Science)!'),
      ],
      lineIdx: 0,
      choices: [{ id: 'ok', label: { ru: 'Отлично!', en: 'Splendid!' }, tone: 'purple' }],
    };
  }

  // Otherwise grant a rare artifact or huge science/scrap cache with fun Orbot banter!
  const art = Math.random() < (isEggman ? 0.8 : 0.45) ? grantArtifact(s) : null;
  s.science += isEggman ? 145 : 85;
  s.scrap += 260;
  s.rings += 190;
  return {
    id: `res_${m.id}`,
    tag: { ru: 'НАХОДКА!', en: 'DISCOVERY!' },
    tone: art ? 'purple' : 'cyan',
    title: { ru: art ? `АРТЕФАКТ: ${ARTIFACTS[art].name.ru.toUpperCase()}` : `СЕКРЕТ ${locName.ru.toUpperCase()}`, en: art ? `ARTIFACT: ${ARTIFACTS[art].name.en.toUpperCase()}` : `SECRET OF ${locName.en.toUpperCase()}` },
    lines: [
      L('eggman', 'smug',
        art
          ? `Изумруда здесь нет, но ЭТО даже лучше — древний артефакт «${ARTIFACTS[art].name.ru}»! (${ARTIFACTS[art].bonus.ru})`
          : `Изумруд уже унесли или это был древний резонатор... Зато я выгреб +${isEggman ? 145 : 85} Науки, +260 Лома и +190 Колец!`,
        art
          ? `No Emerald here, yet THIS is extraordinary — the ancient ${ARTIFACTS[art].name.en}! (${ARTIFACTS[art].bonus.en})`
          : `No Emerald — just a dormant ancient resonator... Still, I walked off with +${isEggman ? 145 : 85} Science, +260 Scrap, and +190 Rings!`),
    ],
    lineIdx: 0,
    choices: [{ id: 'ok', label: { ru: 'Забрать добычу', en: 'Claim salvage' }, tone: 'cyan' }],
  };
}

export function getDuelBanter(rivalId: RivalActorId, eggmanWon: boolean): DialogueLine {
  const map: Record<RivalActorId, [DialogueLine, DialogueLine]> = {
    sonic: [
      L('sonic', 'alert', 'Ой-ой... неплохо, док! Но я ещё вернусь за реваншем!', 'Whoa... lucky shot, doc! I’ll be back for a rematch!'),
      L('sonic', 'smug', 'Слишком медленно, Эггман! Покеда!', 'Way too slow, Eggman! Catch ya later!'),
    ],
    tails: [
      L('tails', 'alert', 'Торнадо повреждён! Ухожу на ремонт!', 'Tornado took a hit! Falling back for repairs!'),
      L('tails', 'smug', 'Никогда не недооценивай инженера, Эггман!', 'Never underestimate a fellow engineer, Eggman!'),
    ],
    knuckles: [
      L('knuckles', 'angry', 'Арргх! Слишком много железа... я вернусь!', 'Arrgh! Too much scrap metal... I’ll be back!'),
      L('knuckles', 'smug', 'Вот что бывает, когда лезешь к ехидне!', 'That’s what happens when you mess with an echidna!'),
    ],
    amy: [
      L('amy', 'angry', 'Ой, ты ещё ответишь за это, Эггман!', 'Ugh, you’ll pay for that, Eggman!'),
      L('amy', 'smug', 'Пико-Пико побеждает снова!', 'Piko Piko Hammer wins again!'),
    ],
    shadow: [
      L('shadow', 'angry', 'Хмф... ты стал сильнее, Доктор. *Хаос-Контроль!*', 'Hmph... you grew stronger, Doctor. *Chaos Control!*'),
      L('shadow', 'neutral', 'Жалкая попытка. Не вставай у меня на пути.', 'Pathetic. Stay out of my way.'),
    ],
    rouge: [
      L('rouge', 'alert', 'Ладно-ладно, ты выиграл этот раунд, дорогуша!', 'Alright, alright, you win this round, darling!'),
      L('rouge', 'smug', 'Спасибо за блестяшку, Эггман~', 'Thanks for the shiny souvenir, Eggman~'),
    ],
    omega: [
      L('omega', 'angry', '[ПОВРЕЖДЕНИЕ 68%. ВРЕМЕННОЕ ОТСТУПЛЕНИЕ. ОБЕЩАНИЕ: МЩЕНИЕ.]', '[DAMAGE 68%. TACTICAL RETREAT. PROMISE: ANNIHILATION.]'),
      L('omega', 'smug', '[РОБОТЫ ЭГГМАНА: УНИЧТОЖЕНЫ. ПРЕВОСХОДСТВО ДОКАЗАНО.]', '[EGGMAN ROBOTS: DESTROYED. SUPERIORITY PROVEN.]'),
    ],
    vector: [
      L('vector', 'alert', 'Эй, это не входит в наш тариф! Ребята, отступаем!', 'Whoa, that’s above our pay grade! Fall back!'),
      L('vector', 'smug', 'Хаотикс дело закрыли! Где наша премия?!', 'Case closed by Team Chaotix!'),
    ],
    espio: [
      L('espio', 'neutral', 'Отступаю в тень...', 'Vanishing into the shadow...'),
      L('espio', 'smug', 'Ты даже не увидел мой клинок.', 'You never saw my strike coming.'),
    ],
    blaze: [
      L('blaze', 'alert', 'Моё пламя ещё разгорится. Ухожу!', 'My flames will rise again. Withdrawing!'),
      L('blaze', 'angry', 'Твои машины превратились в пепел, Эггман.', 'Your machines are nothing but ash, Eggman.'),
    ],
    silver: [
      L('silver', 'alert', 'Нет... это не должно было так кончиться!', 'No... this isn’t how it was supposed to go!'),
      L('silver', 'neutral', 'БЕСПОЛЕЗНО! Будущее спасено!', 'IT’S NO USE! The future is safe!'),
    ],
    gun_alpha: [
      L('tower', 'angry', 'Корпус «Валькирия» отступает! Выслать подкрепления!', 'Valkyrie Corps falling back! Scramble reserves!'),
      L('tower', 'neutral', 'Цель нейтрализована. Сектор за G.U.N.', 'Hostile neutralized. Sector belongs to G.U.N.'),
    ],
    gun_beta: [
      L('tower', 'angry', '«Эгида» пробита! Закрыть периметр!', 'Aegis breached! Seal the perimeter!'),
      L('tower', 'neutral', 'Линия обороны удержана.', 'Defensive line held.'),
    ],
    gun_gamma: [
      L('tower', 'angry', '«Авангард» понёс потери. Мы ещё вернёмся!', 'Vanguard sustained heavy losses. We’ll be back!'),
      L('tower', 'neutral', 'Контрнаступление G.U.N. прошло успешно!', 'G.U.N. counter-offensive succeeded!'),
    ],
    gun_hunter: [
      L('tower', 'alert', 'Юнит «Охотник» повреждён! Эвакуация экипажа!', 'Hunter-Unit damaged! Ejecting crew!'),
      L('tower', 'smug', '«Охотник» зачистил сектор. Бадники Эггмана — хлам.', 'Hunter cleared the sector. Eggman’s Badniks are scrap.'),
    ],
    dark_rogue: [
      L('rouge', 'alert', 'Ой. Похоже, конкуренция нашлась... я пас, дорoguша.', 'Ooh. Looks like I have competition... I’m out, darling.'),
      L('rouge', 'smug', 'Забираю твой камень, Эггман. Ничего личного — просто гонорар.', 'Taking your gem, Eggman. Nothing personal — just a paycheck.'),
    ],
    gun_fortress_ship: [
      L('tower', 'alert', 'НЕВОЗМОЖНО!! ЛЕТАЮЩАЯ КРЕПОСТЬ ПАДАЕТ!!', 'IMPOSSIBLE!! THE FLYING FORTRESS IS GOING DOWN!!'),
      L('tower', 'smug', 'Небо принадлежит Федерации, Роботник!', 'The skies belong to the Federation, Robotnik!'),
    ],
  };
  return eggmanWon ? map[rivalId][0] : map[rivalId][1];
}
