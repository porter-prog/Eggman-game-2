export const factions = [
  "Империя",
  "Коалиция",
  "Нейтралы",
  "Войска",
  "События",
];
export const colors = ["#ff3947", "#349dff", "#24df9e", "#ffd45e", "#ff902d"];
export const tech = [
  "Штурмовые дроны",
  "Силовые щиты",
  "Фазовая камера",
  "Спектрометр",
];
export const descriptions = [
  "+2 к силе армии за уровень",
  "+2 к защите всех баз",
  "+1 ячейка на орбите",
  "Поиск без затрат действий",
];
export const stories = [
  [
    "Первый импульс",
    "Я — доктор Вектор. Совет изгнал меня за попытку подчинить энергию семи изумрудов. Сегодня мой сканер поймал первый сигнал. Начну с малого: отправлюсь к оранжевой метке, заберу камень и расширю Империю.",
  ],
  [
    "Железный пояс",
    "Коалиция поняла, что я строю. Мне нужен пояс баз, чтобы прикрыть орбитальный реактор. Их учёные тоже собирают камни. Тем лучше. Я знаю, где искать.",
  ],
  [
    "Последний довод",
    "Каждый новый импульс звучит как биение сердца. Машина хочет жить. Соберу пять камней, замкну кольцо баз и решу, кто будет править миром.",
  ],
];
function site(
  name: string,
  x: number,
  y: number,
  f: number,
  gem = false,
  unit = 0,
) {
  return {
    name,
    x,
    y,
    f,
    gem,
    unit,
    gen: false,
    weak: false,
    scan: false,
    boost: false,
  };
}
export function start() {
  return {
    choice: -1,
    turn: 1,
    ap: 3,
    c: 1250,
    e: 480,
    s: 120,
    hero: 0,
    army: 5,
    pocket: false,
    orbit: 0,
    black: false,
    level: [0, 0, 0, 0],
    chapter: 0,
    event: 5,
    until: 4,
    ended: "",
    log: [
      { t: 1, msg: "Обнаружен сигнал изумруда", type: 4, id: 3 },
      { t: 1, msg: "Коалиция усилила гарнизон", type: 1, id: 2 },
      { t: 1, msg: "Цитадель введена в строй", type: 0, id: 0 },
    ],
    sites: [
      site("Цитадель", 282, 316, 0, false, 2),
      site("Северный рубеж", 206, 181, 1, false, 2),
      site("Бастион", 367, 222, 1, false, 3),
      site("Мыс Эхо", 383, 306, 2, true),
      site("Титан", 197, 285, 2),
      site("Рифт", 325, 439, 2),
      site("Порт Дельта", 242, 486, 1, true, 1),
      site("Вулкан", 299, 541, 0),
      site("Край льда", 514, 182, 2, true),
      site("Атлас", 520, 389, 1, false, 2),
      site("Арка", 585, 490, 2, true),
      site("Верфь", 485, 490, 2),
      site("Нова", 686, 259, 1, true, 3),
      site("Пик", 783, 177, 2),
      site("Зенит", 852, 333, 1, false, 2),
      site("Оазис", 827, 416, 2, true),
      site("Полюс", 951, 99, 2),
      site("Тайфун", 54, 322, 1, true, 2),
      site("Мираж", 102, 176, 2),
      site("Каскад", 614, 214, 1),
    ],
  };
}
export type State = ReturnType<typeof start>;
export type Site = State["sites"][number];
export const own = (g: State) => g.sites.filter((a) => a.f === 0);
export const gems = (g: State) =>
  g.orbit + +g.pocket + own(g).filter((a) => a.gem).length;
export function income(g: State) {
  let n = own(g),
    b = n.filter((a) => a.gen).length;
  return [
    80 + 60 * n.length,
    35 + 20 * n.length + b * 40 + gems(g) * 25,
    15 + 5 * n.length,
  ];
}
export function defense(g: State, a: Site) {
  return (
    a.unit +
    (a.f === 0
      ? 4 + 2 * g.level[1] + +a.gen
      : a.f === 1
        ? 4 + 2 * +a.gem - 3 * +a.weak
        : 2)
  );
}
export const power = (g: State) => g.army + g.level[0] * 2 + 2 * +g.pocket;
export function goals(g: State): [string, number, number][] {
  let n = own(g).length,
    k = gems(g),
    l = g.level.reduce((a, b) => a + b);
  return g.chapter === 0
    ? [
        ["Найти первый изумруд", k, 1],
        ["Взять под контроль базы", n, 3],
        ["Изучить технологию", l, 1],
      ]
    : g.chapter === 1
      ? [
          ["Собрать изумруды", k, 3],
          ["Расширить Империю", n, 6],
          ["Построить реакторы", own(g).filter((a) => a.gen).length, 2],
        ]
      : [
          ["Запитать ядро", k, 5],
          ["Замкнуть кольцо баз", n, 9],
          ["Изучить технологии", l, 5],
        ];
}
export function record(g: State, msg: string, type = 0, id = -1) {
  g.log.unshift({ msg, type, id, t: g.turn });
  g.log.length = Math.min(80, g.log.length);
}
export function next(g: State) {
  g.turn++;
  g.ap = 3;
  const [c, e, s] = income(g);
  g.c += c;
  g.e += e;
  g.s += s;
  const t = g.turn;
  g.choice = episodes.findIndex((ep) => ep.turn === t);
  let sites = g.sites;
  sites.forEach((a) => (a.boost = false));
  if (t > g.until) {
    if (g.event >= 0) record(g, "Аномалия угасла", 4);
    g.event = (t * 7 + 3) % sites.length;
    g.until = t + 3;
    record(g, "Аномалия: " + sites[g.event].name, 4, g.event);
  }
  if (t % 3 === 0) {
    let a = sites.map((a) => a.f === 2 && a.gem).lastIndexOf(true);
    if (a < 0) a = sites.map((a) => a.f === 2).lastIndexOf(true);
    if (a >= 0) {
      sites[a].f = 1;
      sites[a].unit = 2;
      record(g, "Коалиция заняла: " + sites[a].name, 1, a);
    } else {
      const b = sites.find((a) => a.f === 1 && a.unit < 6);
      if (b) b.unit++;
    }
  }
  if (t % 4 === 0 && sites.some((a) => a.f === 1)) {
    let bases = own(g).sort(
      (a, b) => Number(b.gem) - Number(a.gem) || defense(g, a) - defense(g, b),
    );
    let a = bases[0],
      i = sites.indexOf(a),
      attack =
        5 + Math.floor(t / 6) + sites.filter((a) => a.f === 1 && a.gem).length;
    if (a && attack > defense(g, a) + (i === g.hero ? power(g) : 0)) {
      a.f = 1;
      a.unit = 2;
      record(g, "Потеряна база: " + a.name, 1, i);
      if (i === g.hero && g.pocket && !a.gem) {
        a.gem = true;
        g.pocket = false;
      }
    } else if (a) record(g, "Рейд отражён: " + a.name, 0, i);
  }
  if (!own(g).length)
    g.ended =
      "Совет захватил последнюю базу. У меня остались лишь чертежи и жажда реванша.";
  if (t > 40)
    g.ended =
      "Флот Совета заблокировал орбиту. Время вышло. В следующий раз я буду быстрее.";
}
export const episodes: {
  turn: number;
  title: string;
  body: string;
  options: [string, (g: State) => void][];
}[] = [
  {
    turn: 3,
    title: "Голос в эфире",
    body: "На частоте старой лаборатории — Лира, мой бывший инженер. «Совет идёт за вами. У меня только один ключ. Могу открыть арсенал или передать чертежи». Уже завтра первый рейд. Я должен решить сейчас.",
    options: [
      ["Вскрыть арсенал · +3 армии", (g) => (g.army += 3)],
      ["Скачать чертежи · +160 науки", (g) => (g.s += 160)],
    ],
  },
  {
    turn: 6,
    title: "Проект «Хищник»",
    body: "Коалиция загрузила мой старый код в беспилотные крепости. Я могу активировать в нём закладку. Но тогда мне придётся выдать координаты своего передатчика.",
    options: [
      [
        "Взломать · −1 защиты врага, −2 армии",
        (g) => {
          g.sites.forEach((a) => {
            if (a.f === 1) a.unit = Math.max(0, a.unit - 1);
          });
          g.army = Math.max(1, g.army - 2);
        },
      ],
      [
        "Затаиться · +300 кредитов, врагу +1 защиты",
        (g) => {
          g.c += 300;
          g.sites.forEach((a) => {
            if (a.f === 1) a.unit++;
          });
        },
      ],
    ],
  },
  {
    turn: 10,
    title: "Белый столб",
    body: "На орбите вспыхнул белый столб. Полярные станции замолчали. Я могу перенаправить импульс в батареи или позволить ему сжечь защиту противника.",
    options: [
      ["Зарядить батареи · +450 энергии", (g) => (g.e += 450)],
      [
        "Пробить все действующие щиты Коалиции",
        (g) =>
          g.sites.forEach((a) => {
            if (a.f === 1) a.weak = true;
          }),
      ],
    ],
  },
  {
    turn: 14,
    title: "Цена верности",
    body: "Старшие офицеры требуют автономии. Лира уверена, что люди будут сражаться за свои города лучше моих автоматов. Но кому они будут верны, когда война закончится?",
    options: [
      [
        "Раздать оружие · +2 всем гарнизонам",
        (g) => own(g).forEach((a) => (a.unit += 2)),
      ],
      ["Оставить контроль · +4 армии", (g) => (g.army += 4)],
    ],
  },
  {
    turn: 18,
    title: "Тень станции",
    body: "Полуразрушенная станция Совета вошла в атмосферу. Спасательные капсулы и научный отсек падают в разные океаны. Мой крейсер успеет только в одно место.",
    options: [
      ["Спасти пилотов · +5 армии", (g) => (g.army += 5)],
      ["Поднять архив · +350 науки", (g) => (g.s += 350)],
    ],
  },
  {
    turn: 24,
    title: "Последний канал",
    body: "Лира передаёт приказ об окружении. Совет требует моей капитуляции. Я сохранил на этот случай резервную сеть. Запустить синтез энергии или запитать фабрику?",
    options: [
      ["Включить синтез · +600 энергии", (g) => (g.e += 600)],
      ["Запустить конвейер · +6 армии", (g) => (g.army += 6)],
    ],
  },
];
