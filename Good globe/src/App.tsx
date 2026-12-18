import { useState, useEffect, type ReactNode } from "react";
import {
  Globe2,
  Map,
  Coins,
  Zap,
  FlaskConical,
  Gem,
  Settings,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  LocateFixed,
  Layers,
  Castle,
  Bot,
  ChevronRight,
  ChevronsRight,
  X,
  ScrollText,
  Radio,
  Target,
  Check,
  TriangleAlert,
  Shield,
  Factory,
  BookOpen,
  Orbit,
  Flag,
  ChevronDown,
  HelpCircle,
} from "lucide-react";
import World, { initial, Sky } from "./World";
import {
  episodes,
  start,
  goals,
  stories,
  factions,
  colors,
  gems,
  income,
  record,
  descriptions,
  tech,
  defense,
  power,
  next,
  type State,
} from "./game";
const key = "vector-save-1",
  nav = ["Карта мира", "Базы", "Армия", "Исследования", "Изумруды"],
  icons = [Globe2, Castle, Bot, FlaskConical, Gem],
  filters = ["Спутник", "Коалиция", "Империя", "Изумруды"];
let audio: AudioContext | undefined;
function sound(freq: number) {
  try {
    audio ??= new AudioContext();
    let o = audio.createOscillator(),
      a = audio.createGain();
    o.connect(a);
    a.connect(audio.destination);
    o.frequency.value = freq;
    a.gain.setValueAtTime(0.045, audio.currentTime);
    a.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
    o.start();
    o.stop(audio.currentTime + 0.19);
  } catch {}
}
function Logo() {
  return (
    <svg viewBox="0 0 64 56" width="55" fill="currentColor">
      <path d="M1 4l19 8 12 19 12-19L63 4 48 33 32 52 16 33z" />
      <path fill="#090f19" d="M9 13l17 10 3 8-12-6zm46 0L38 23l-3 8 12-6z" />
      <path d="M23 8l9-6 9 6-9 15zM2 20l11 8 8 14-13-8zm60 0l-11 8-8 14 13-8z" />
    </svg>
  );
}
function Fortress() {
  return (
    <svg
      className="art"
      viewBox="0 0 300 120"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#240e1c" />
          <stop offset=".65" stopColor="#e73731" />
          <stop offset="1" stopColor="#160e18" />
        </linearGradient>
      </defs>
      <path fill="url(#sun)" d="M0 0h300v120H0z" />
      <circle cx="210" cy="62" r="46" fill="#fa5643" />
      {Array.from({ length: 35 }, (_, i) => (
        <path
          key={i}
          fill="#ff9980"
          opacity=".22"
          d={`M${(i * 71) % 300} ${(i * 23) % 80}l${(i * 13) % 80} -2 -10 2z`}
        />
      ))}
      <path
        fill="#681a23"
        d="M0 39l24 17 25-8 46 27 24-27 23 16 39-29 19 27 45 2 40-35 15 9v82H0"
      />
      {Array.from({ length: 48 }, (_, i) => (
        <rect
          key={i}
          x={i * 7}
          y={59 + ((i * 37) % 32)}
          width="6"
          height="55"
          fill="#351121"
        />
      ))}
      <path
        fill="#100f19"
        d="M0 85l147-6 13-9 5-28 7 10 3 20 10-6 4-36 7 8 6-30 3 17 6-5 7 38 5-8 2-18 5 9 3 24 8 4 4-23 6 22 49 25v27H0z"
      />
      <path
        fill="#f54235"
        d="M202 22l3 32-3 5-2-8zm-10 22 3 7-4 14zm34 2l2 17-4-7zm-41 24 15-6 18 3-16 1z"
      />
    </svg>
  );
}
function load(): State {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || start();
  } catch {
    return start();
  }
}
export default function App() {
  const [g, set] = useState(load),
    [page, open] = useState(""),
    [selected, pick] = useState(-1),
    [flat, mode] = useState(false),
    [view, setView] = useState(initial),
    [filter, change] = useState(0),
    [layers, toggle] = useState([true, true, true, true, true]),
    [mute, silence] = useState(false),
    [notice, say] = useState(""),
    [expanded, expand] = useState(true);
  const a = g.sites[selected],
    here = selected === g.hero,
    inc = income(g),
    tasks = goals(g),
    done = tasks.every(([, x, n]) => x >= n),
    story = stories[g.chapter];
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(g));
    } catch {}
  }, [g]);
  useEffect(() => {
    if (!notice) return;
    let t = setTimeout(() => say(""), 2800);
    return () => clearTimeout(t);
  }, [notice]);
  function close() {
    open("");
    pick(-1);
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  function reset(f = flat) {
    setView(f ? { x: 500, y: 306, z: 1 } : initial);
  }
  function select(i: number, focus = false) {
    if (i < 0) return;
    pick(i);
    open("location");
    if (focus) {
      let p = g.sites[i];
      setView({ x: p.x, y: p.y, z: 1.25 });
    }
  }
  function update(fn: (s: State) => void, msg = "", id = -1) {
    let s = structuredClone(g);
    fn(s);
    if (msg) {
      record(s, msg, 0, id);
      say(msg);
    }
    set(s);
  }
  function action(
    label: string,
    fn: (s: State) => void,
    c = 0,
    e = 0,
    science = 0,
    ap = 1,
    msg = label,
    disabled = false,
  ) {
    let lack = disabled
      ? "Недоступно"
      : g.ap < ap
        ? "Нет действий"
        : g.c < c
          ? "Мало кредитов"
          : g.e < e
            ? "Мало энергии"
            : g.s < science
              ? "Мало науки"
              : "";
    return (
      <button
        className="order"
        disabled={!!lack}
        onClick={() =>
          update(
            (s) => {
              s.ap -= ap;
              s.c -= c;
              s.e -= e;
              s.s -= science;
              fn(s);
            },
            msg,
            selected,
          )
        }
      >
        <span>{label}</span>
        <small>
          {lack || (
            <>
              {c > 0 && <em>◉ {c}</em>}
              {e > 0 && <em>ϟ {e}</em>}
              {science > 0 && <em>⚗ {science}</em>}
              {ap > 0 && <em>{ap} ОД</em>}
              {!c && !e && !science && !ap && "→"}
            </>
          )}
        </small>
      </button>
    );
  }
  function finish() {
    close();
    update(next);
    if (!mute) sound(220);
  }
  function eventList(n: number) {
    return g.log.slice(0, n).map((l, i) => {
      let I = [Factory, Shield, Radio, Flag, TriangleAlert][l.type];
      return (
        <button
          className="entry"
          key={i}
          disabled={l.id < 0}
          onClick={() => select(l.id, true)}
        >
          <I size={16} color={colors[l.type]} />
          <span>{l.msg}</span>
          <small>Х{l.t}</small>
        </button>
      );
    });
  }
  function mission() {
    return (
      <>
        {tasks.map(([text, x, n]) => (
          <div className={"task " + (x >= n ? "complete" : "")} key={text}>
            <i>{x >= n && <Check size={11} />}</i>
            {text}
            <span>
              {Math.min(x, n)} / {n}
            </span>
          </div>
        ))}
      </>
    );
  }
  const active = g.black
    ? "Авария"
    : g.ended
      ? "Финал"
      : episodes[g.choice]
        ? "Сигнал"
        : page;
  let content: ReactNode = null,
    title = active;
  if (active === "Сигнал") {
    const ep = episodes[g.choice];
    title = ep.title;
    content = (
      <>
        <h4 className="orange">Срочная передача · Ход {g.turn}</h4>
        <p>{ep.body}</p>
        {ep.options.map(([l, fn]) => (
          <button
            key={l}
            className="order"
            onClick={() => {
              update((s) => {
                fn(s);
                s.choice = -1;
              }, l);
              close();
            }}
          >
            {l}
          </button>
        ))}
      </>
    );
  }
  if (active === "location" && a) {
    title = a.name;
    let d = defense(g, a);
    content = (
      <>
        <h4 style={{ color: colors[a.f] }}>
          {factions[a.f]} · Защита {d}
        </h4>
        <p>
          {here
            ? "Доктор Вектор на месте"
            : `Командир: ${g.sites[g.hero].name}`}{" "}
          · Сила армии {power(g)}
          {a.gen ? " · Реактор" : ""}
        </p>
        {a.gem && (
          <p className="green">
            {a.f === 0 ? "Изумруд питает энергосеть" : "Обнаружен изумруд"}
          </p>
        )}
        {g.event === selected && (
          <p className="orange">Аномалия до хода {g.until} · +90 науки</p>
        )}
        {!here ? (
          action(
            "Перебросить командира",
            (s) => (s.hero = selected),
            0,
            30,
            0,
            1,
            "Прибытие: " + a.name,
          )
        ) : (
          <>
            {g.event === selected &&
              action(
                "Изучить аномалию",
                (s) => {
                  s.event = -1;
                  s.s += 90;
                },
                0,
                0,
                0,
                1,
                "Получено 90 науки",
              )}
            {a.f !== 0 ? (
              <>
                {a.gem &&
                  !g.pocket &&
                  action(
                    "Похитить изумруд",
                    (s) => {
                      s.pocket = true;
                      s.sites[selected].gem = false;
                      open(nav[4]);
                    },
                    0,
                    45,
                    0,
                    g.level[3] ? 0 : 1,
                    "Камень у командира",
                  )}
                {a.f === 1 &&
                  !a.weak &&
                  action(
                    "Саботаж · −3 защиты",
                    (s) => (s.sites[selected].weak = true),
                    0,
                    40,
                    0,
                    1,
                    "Щиты отключены",
                  )}
                {action(
                  power(g) < d ? "Недостаточно сил" : "Захватить базу",
                  (s) => {
                    let b = s.sites[selected];
                    b.f = 0;
                    b.weak = false;
                    b.unit = 1;
                    s.army = Math.max(2, s.army - 1);
                    if (b.gem) open(nav[4]);
                  },
                  100,
                  60,
                  0,
                  1,
                  "База захвачена: " + a.name,
                  power(g) < d,
                )}
                <p>При захвате один отряд останется на базе.</p>
              </>
            ) : (
              <>
                {!a.gen &&
                  action(
                    "Построить реактор",
                    (s) => (s.sites[selected].gen = true),
                    350,
                    0,
                    0,
                    1,
                    "Реактор: +40 энергии за ход",
                  )}
                {!a.boost &&
                  action(
                    "Ускорить производство",
                    (s) => {
                      s.e += 100;
                      s.c += 150;
                      s.sites[selected].boost = true;
                    },
                    0,
                    0,
                    0,
                    1,
                    "+150 кредитов, +100 энергии",
                  )}
                {a.gem &&
                  !g.pocket &&
                  action(
                    "Забрать изумруд",
                    (s) => {
                      s.sites[selected].gem = false;
                      s.pocket = true;
                      open(nav[4]);
                    },
                    0,
                    0,
                    0,
                    0,
                    "Изумруд у командира",
                  )}
                {!a.gem &&
                  g.pocket &&
                  action(
                    "Оставить изумруд",
                    (s) => {
                      s.sites[selected].gem = true;
                      s.pocket = false;
                    },
                    0,
                    0,
                    0,
                    0,
                    "Изумруд на базе",
                  )}
              </>
            )}
            {!a.scan &&
              action(
                "Разведка · +40 науки",
                (s) => {
                  s.s += 40;
                  s.sites[selected].scan = true;
                },
                0,
                0,
                0,
                g.level[3] ? 0 : 1,
                "Данные получены",
              )}
          </>
        )}
        {a.f === 0 &&
          action(
            "Усилить гарнизон · +2",
            (s) => (s.sites[selected].unit += 2),
            180,
            0,
            0,
            1,
            "Гарнизон усилен",
          )}
        <button className="link" onClick={() => open(nav[2])}>
          Управление армией <ChevronRight size={16} />
        </button>
      </>
    );
  }
  if (active === nav[1])
    content = (
      <>
        <p>Выберите объект, чтобы перейти к нему на карте.</p>
        {factions.slice(0, 3).map((f, i) => (
          <div key={f}>
            <h4 style={{ color: colors[i] }}>{f}</h4>
            {g.sites.map(
              (b, j) =>
                b.f === i && (
                  <button
                    key={j}
                    className="order"
                    onClick={() => select(j, true)}
                  >
                    {b.name} {b.gem ? "◆" : ""}
                    <small>Защита {defense(g, b)}</small>
                  </button>
                ),
            )}
          </div>
        ))}
      </>
    );
  if (active === nav[2])
    content = (
      <>
        <h4>Ударная группа · {power(g)} силы</h4>
        <p>
          Отряды: {g.army} · Дроны: +{2 * g.level[0]} · Изумруд: +
          {g.pocket ? 2 : 0}. Армия следует за мной. Если её сила не ниже защиты
          цели, база будет захвачена.
        </p>
        {action(
          "Собрать отряд · +2",
          (s) => (s.army += 2),
          240,
          50,
          0,
          1,
          "Армия усилена",
        )}
        <h4>Рейд Коалиции · ход {g.turn + 4 - (g.turn % 4)}</h4>
        <p>
          Враг атакует самую слабую базу с изумрудом, затем — любую с наименьшей
          защитой. В моём присутствии армия помогает гарнизону. Ожидаемая сила:{" "}
          {5 +
            Math.floor((g.turn + 4 - (g.turn % 4)) / 6) +
            g.sites.filter((b) => b.f === 1 && b.gem).length}
          .
        </p>
        {g.sites.map(
          (b, i) =>
            !b.f && (
              <button key={i} className="order" onClick={() => select(i, true)}>
                {b.name}
                <small>
                  Защита {defense(g, b) + (g.hero === i ? power(g) : 0)}
                </small>
              </button>
            ),
        )}
      </>
    );
  if (active === nav[3])
    content = tech.map((name, i) => (
      <div className="research" key={name}>
        <h4>
          {name} · {g.level[i]}/{i === 3 ? 1 : 3}
        </h4>
        <p>{descriptions[i]}</p>
        {g.level[i] < (i === 3 ? 1 : 3) &&
          action(
            "Изучить",
            (s) => s.level[i]++,
            i === 2 ? 600 : 0,
            0,
            100 + 80 * g.level[i],
            1,
            "Изучено: " + name,
          )}
      </div>
    ));
  if (active === nav[4])
    content = (
      <>
        <h4>
          Собрано {gems(g)} / 7 · +{gems(g) * 25} энергии
        </h4>
        <p>
          У командира: {+g.pocket} / 1 · +2 силы. На базе камень уязвим при
          рейде. На орбите безопасен, но превышение лимита вызовет аварию и
          потерю камня.
        </p>
        <h4>
          Орбита · {g.orbit} / {1 + g.level[2]}
        </h4>
        {g.pocket
          ? action(
              g.orbit > g.level[2]
                ? "Перегрузить камеру!"
                : "Отправить на орбиту",
              (s) => {
                s.pocket = false;
                if (s.orbit > s.level[2]) s.black = true;
                else s.orbit++;
              },
              0,
              30,
              0,
              0,
              "Запуск капсулы",
            )
          : g.orbit > 0 &&
            action(
              "Вернуть командиру",
              (s) => {
                s.pocket = true;
                s.orbit--;
              },
              0,
              0,
              0,
              0,
              "Камень возвращён",
            )}
        <h4>Сигналы</h4>
        {g.sites.map(
          (b, i) =>
            b.gem && (
              <button key={i} className="order" onClick={() => select(i, true)}>
                {b.name}
                <small style={{ color: colors[b.f] }}>{factions[b.f]}</small>
              </button>
            ),
        )}
      </>
    );
  if (active === "Журнал") content = eventList(80);
  if (active === "Глава") {
    title = story[0];
    content = (
      <>
        <p>{story[1]}</p>
        {mission()}
        {!done ? (
          <button className="primary" onClick={close}>
            К операции
          </button>
        ) : g.chapter < 2 ? (
          <button
            className="primary"
            onClick={() =>
              update((s) => {
                s.chapter++;
                s.s += 100;
                s.c += 500;
              }, "Новая глава · +500 кредитов, +100 науки")
            }
          >
            Следующая глава
          </button>
        ) : (
          ["Подчинить мир", "Освободить энергию"].map((v, i) => (
            <button
              key={v}
              className="primary"
              onClick={() =>
                update(
                  (s) =>
                    (s.ended = i
                      ? "Я отключил контур подчинения. Энергия потекла в каждый дом. Совет больше не нужен. Впервые за годы я просто инженер."
                      : "Я нажал кнопку. Оружие Совета замолчало. Над каждой столицей зажглась моя эмблема. Империя Вектора началась с одного импульса."),
                )
              }
            >
              {v}
            </button>
          ))
        )}
      </>
    );
  }
  if (active === "Настройки")
    content = (
      <>
        <button className="order" onClick={() => open("Инструктаж")}>
          Как играть <HelpCircle size={18} />
        </button>
        <button className="order" onClick={() => silence(!mute)}>
          Звук · {mute ? "Выкл" : "Вкл"}
        </button>
        <button
          className="order"
          onClick={() => {
            reset();
            change(0);
            toggle(layers.map(() => true));
            close();
          }}
        >
          Сбросить вид карты
        </button>
        <button className="order" onClick={() => open("Новая кампания")}>
          Начать заново
        </button>
        <p>Прогресс автоматически сохраняется в этом браузере.</p>
      </>
    );
  if (active === "Инструктаж")
    content = (
      <>
        <p>
          Выполните цели трёх глав до конца 40-го хода. Открывайте карточку
          главы, чтобы читать историю и получать награду. Потеря всех баз
          означает поражение.
        </p>
        <p>
          Каждый ход даёт 3 очка действий (ОД). Перетащите карту для вращения.
          Нажмите на базу, отправьте командира, затем отдайте приказ. Оранжевые
          ромбы — изумруды, треугольники — временные аномалии.
        </p>
        <p>
          Каждая база приносит 60 кредитов, 20 энергии и 5 науки за ход.
          Усиливайте армию и изучайте технологии. Каждые 3 хода Коалиция
          расширяется, каждые 4 — атакует. Подробности в разделе «Армия».
        </p>
        <button className="primary" onClick={() => open("Глава")}>
          Читать главу
        </button>
      </>
    );
  if (active === "Финал" || active === "Новая кампания")
    content = (
      <>
        <p>
          {g.ended ||
            "Текущее сохранение будет заменено. Начать с первого хода?"}
        </p>
        <button
          className="primary"
          onClick={() => {
            set(start());
            mode(false);
            reset(false);
            toggle(layers.map(() => true));
            change(0);
            close();
          }}
        >
          Начать новую кампанию
        </button>
      </>
    );
  if (active === "Авария")
    content = (
      <>
        <Orbit size={64} />
        <p>
          Вспышка вывела орбитальную станцию из строя. Капсула упала на
          поверхность планеты. На ремонт уйдёт вся оставшаяся смена.
        </p>
        <button
          className="primary"
          onClick={() => {
            update((s) => {
              s.black = false;
              s.ap = 0;
              let drop =
                s.sites.find((b) => !b.gem && b.f === 2) ??
                s.sites.find((b) => !b.gem && b.f === 1) ??
                s.sites.find((b) => !b.gem)!;
              drop.gem = true;
              record(s, "Сигнал: " + drop.name, 4, s.sites.indexOf(drop));
            }, "Связь восстановлена");
            close();
          }}
        >
          Восстановить станцию
        </button>
      </>
    );
  const modal = !!active && active !== "Слои";
  return (
    <main
      onClickCapture={(e) => {
        if (!mute && (e.target as HTMLElement).closest("button")) sound(510);
      }}
    >
      <Sky />
      <header>
        <div className="brand">
          <Logo />
          <div>
            VECTOR<small>EMPIRE</small>
          </div>
        </div>
        <div className="resources">
          {[Coins, Zap, FlaskConical, Gem].map((I, i) => (
            <button
              key={i}
              title={["Кредиты", "Энергия", "Наука", "Изумруды"][i]}
              onClick={() => open(nav[[1, 1, 3, 4][i]])}
            >
              <I />
              <strong>
                {[g.c, g.e, g.s, gems(g)][i].toLocaleString("ru")}
              </strong>
              <small>{i === 3 ? "/ 7" : "+" + inc[i]}</small>
            </button>
          ))}
        </div>
        <div className="options">
          <button title="Как играть" onClick={() => open("Инструктаж")}>
            <HelpCircle />
          </button>
          <button title="Звук" onClick={() => silence(!mute)}>
            {mute ? <VolumeX /> : <Volume2 />}
          </button>
          <button title="Настройки" onClick={() => open("Настройки")}>
            <Settings />
          </button>
        </div>
      </header>
      <section>
        <World
          {...{ g, flat, view, setView, filter, layers, selected }}
          select={(i) => select(i)}
        />
        <div className="switch">
          {["Глобус", "Карта"].map((l, i) => (
            <button
              key={l}
              className={flat === !!i ? "on" : ""}
              onClick={() => {
                mode(!!i);
                reset(!!i);
              }}
            >
              {i ? <Map /> : <Globe2 />}
              {l}
            </button>
          ))}
        </div>
        <aside>
          <button className="panel chapter" onClick={() => open("Глава")}>
            <div className="banner">
              <Fortress />
              <h5>Глава 0{g.chapter + 1}</h5>
              <h2>{story[0]}</h2>
            </div>
            <div className="goals">
              <h3>
                <Target />
                Цели операции
                <ChevronRight />
              </h3>
              {mission()}
              {done && <strong>Завершить главу →</strong>}
            </div>
          </button>
          <div className="panel feed">
            <h3>
              <Radio />
              Сводка
              <button onClick={() => expand(!expanded)} title="Свернуть">
                <ChevronDown
                  style={{ transform: expanded ? "" : "rotate(180deg)" }}
                />
              </button>
            </h3>
            {expanded && (
              <>
                {eventList(3)}
                <button className="link" onClick={() => open("Журнал")}>
                  Весь журнал <ChevronRight />
                </button>
              </>
            )}
          </div>
        </aside>
        <button className="mobileMission" onClick={() => open("Глава")}>
          <BookOpen size={18} /> {story[0]}
        </button>
        <div className="tools">
          <div>
            {[Plus, Minus, LocateFixed].map((I, i) => (
              <button
                key={i}
                title={["Приблизить", "Отдалить", "Центрировать"][i]}
                onClick={() =>
                  i === 2
                    ? reset()
                    : setView({
                        ...view,
                        z: Math.min(
                          3,
                          Math.max(0.72, view.z + (i ? -0.25 : 0.25)),
                        ),
                      })
                }
              >
                <I />
              </button>
            ))}
          </div>
          <div>
            <button title="Слои карты" onClick={() => open(page ? "" : "Слои")}>
              <Layers />
            </button>
            {filters.map((f, i) => (
              <button
                key={f}
                className={filter === i ? "active" : ""}
                title={f}
                onClick={() => {
                  change(i);
                  open("");
                }}
              >
                <i className={"sample f" + i} />
              </button>
            ))}
          </div>
          {page === "Слои" && (
            <div className="layerMenu">
              <h3>Режим обзора</h3>
              {filters.map((f, i) => (
                <button key={i} onClick={() => change(i)}>
                  {f}
                  {i === filter && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="legend">
          {factions.map((name, i) => (
            <button
              key={i}
              className={layers[i] ? "" : "off"}
              onClick={() => toggle(layers.map((x, j) => (i === j ? !x : x)))}
            >
              <i style={{ color: colors[i] }} />
              {name}
            </button>
          ))}
        </div>
      </section>
      <footer>
        <nav>
          {nav.map((l, i) => {
            const I = icons[i];
            return (
              <button
                key={i}
                className={
                  page === l || (!nav.includes(page) && !i) ? "active" : ""
                }
                onClick={() => {
                  close();
                  if (i) open(l);
                }}
              >
                <I />
                {l}
              </button>
            );
          })}
          <button className="mobileLog" onClick={() => open("Журнал")}>
            <ScrollText />
            Журнал
          </button>
        </nav>
        <div className="turn">
          <strong>Ход {String(g.turn).padStart(2, "0")}</strong>
          <div>
            {[1, 2, 3].map((n) => (
              <i key={n} className={n <= g.ap ? "filled" : ""} />
            ))}{" "}
            {g.ap}/3 ОД
          </div>
        </div>
        <button
          className="end"
          disabled={!!episodes[g.choice] || !!g.ended || g.black}
          onClick={finish}
        >
          Завершить ход <ChevronsRight />
        </button>
      </footer>
      {modal && (
        <div className={"shade " + (g.black ? "black" : "")} onClick={close}>
          <article className="panel" onClick={(e) => e.stopPropagation()}>
            <h2>
              {title}
              {!g.black && !g.ended && !episodes[g.choice] && (
                <button onClick={close}>
                  <X />
                </button>
              )}
            </h2>
            {content}
          </article>
        </div>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </main>
  );
}
