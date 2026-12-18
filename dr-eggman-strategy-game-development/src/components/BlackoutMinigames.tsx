import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, RotateCcw, Zap } from 'lucide-react';
import { sfx } from '../game/audio';
import type { Lang } from '../game/types';

interface MinigameProps {
  nodeIndex: 0 | 1 | 2;
  lang: Lang;
  eggmanBonus: boolean;
  onComplete: () => void;
  onBack: () => void;
}

/* ============================================================
 * NODE 01 — AUXILIARY POWER BUS (Wire Patch Matrix)
 * Connect 4 scrambled voltage ports on left to matching terminals on right.
 * ============================================================ */
const PORTS = [
  { id: 'v12', label: '+12V', color: '#ff2b55' },
  { id: 'hv2', label: 'HV-2', color: '#facc15' },
  { id: 'aux', label: 'AUX', color: '#22d3ee' },
  { id: 'gnd', label: 'GND', color: '#22c55e' },
] as const;

function shuffle<T>(arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const PowerBusMinigame: React.FC<{ lang: Lang; eggmanBonus: boolean; onComplete: () => void }> = ({
  lang,
  eggmanBonus,
  onComplete,
}) => {
  const rightOrder = useMemo(() => {
    let sh = shuffle(PORTS);
    if (sh.every((p, i) => p.id === PORTS[i].id)) sh = [...PORTS.slice(1), PORTS[0]];
    return sh;
  }, []);

  // Eggman bonus pre-wires 1 conduit automatically!
  const [matched, setMatched] = useState<string[]>(() => (eggmanBonus ? [PORTS[3].id] : []));
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [sparkError, setSparkError] = useState<string | null>(null);
  const doneRef = useRef(false);

  const handleRightClick = (id: string) => {
    if (!selectedLeft || matched.includes(id)) return;
    if (selectedLeft === id) {
      sfx.ring();
      const next = [...matched, id];
      setMatched(next);
      setSelectedLeft(null);
      if (next.length === PORTS.length && !doneRef.current) {
        doneRef.current = true;
        window.setTimeout(onComplete, 420);
      }
    } else {
      sfx.alert();
      setSparkError(id);
      window.setTimeout(() => setSparkError(null), 360);
      setSelectedLeft(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-mono-num text-rose-200 leading-snug">
        {lang === 'ru'
          ? 'Соедините все 4 силовых кабеля слева с совпадающими клеммами справа.'
          : 'Patch all 4 power buses on the left to their matching terminals on the right.'}
        {eggmanBonus && (
          <span className="block text-emerald-300 text-[10px] mt-0.5">
            {lang === 'ru' ? '★ Бонус Эггмана: 1 линия уже подключена!' : '★ Eggman bonus: 1 conduit pre-wired!'}
          </span>
        )}
      </div>

      <div className="relative bg-[#090306] border border-rose-700/70 rounded p-3 h-[212px] flex items-center justify-between">
        {/* Live SVG wires */}
        <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox="0 0 300 200" preserveAspectRatio="none">
          {matched.map((id) => {
            const li = PORTS.findIndex((p) => p.id === id);
            const ri = rightOrder.findIndex((p) => p.id === id);
            const y1 = 26 + li * 49;
            const y2 = 26 + ri * 49;
            const col = PORTS[li].color;
            return (
              <g key={id}>
                <path
                  d={`M 68 ${y1} C 135 ${y1}, 165 ${y2}, 232 ${y2}`}
                  stroke={col}
                  strokeWidth="8"
                  strokeOpacity="0.22"
                  fill="none"
                />
                <path
                  d={`M 68 ${y1} C 135 ${y1}, 165 ${y2}, 232 ${y2}`}
                  stroke={col}
                  strokeWidth="3.5"
                  fill="none"
                />
              </g>
            );
          })}
        </svg>

        {/* Left column */}
        <div className="relative z-10 flex flex-col justify-between h-full py-1 gap-2">
          {PORTS.map((p) => {
            const isDone = matched.includes(p.id);
            const isSel = selectedLeft === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isDone}
                onClick={() => {
                  sfx.click();
                  setSelectedLeft(p.id);
                }}
                className={`w-[68px] h-[36px] rounded border-2 font-mono-num text-[11px] font-black flex items-center justify-center transition-transform cursor-pointer ${
                  isDone ? 'opacity-90' : isSel ? 'scale-108 shadow-[0_0_16px_rgba(255,255,255,0.6)]' : 'hover:scale-105'
                }`}
                style={{
                  borderColor: p.color,
                  color: isSel ? '#05070c' : p.color,
                  backgroundColor: isSel ? p.color : isDone ? '#0f172a' : '#12060a',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Center hint */}
        <div className="relative z-10 text-[9px] font-mono-num text-rose-400/70 uppercase tracking-widest text-center px-2">
          {matched.length}/{PORTS.length}
        </div>

        {/* Right column */}
        <div className="relative z-10 flex flex-col justify-between h-full py-1 gap-2">
          {rightOrder.map((p) => {
            const isDone = matched.includes(p.id);
            const isErr = sparkError === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isDone || !selectedLeft}
                onClick={() => handleRightClick(p.id)}
                className={`w-[68px] h-[36px] rounded border-2 font-mono-num text-[11px] font-black flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                  isErr ? 'bg-rose-600 text-white scale-95' : selectedLeft && !isDone ? 'hover:scale-105' : ''
                }`}
                style={{
                  borderColor: isErr ? '#ffffff' : p.color,
                  color: isDone ? '#05070c' : p.color,
                  backgroundColor: isDone ? p.color : '#12060a',
                }}
              >
                {isDone ? <Check className="w-4 h-4" /> : p.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
 * NODE 02 — CHAOS RESONANCE PURGE (3-Bar Frequency Phase Lock)
 * Hit LOCK (or Space) when the moving needle passes inside the green band.
 * ============================================================ */
const ResonancePurgeMinigame: React.FC<{ lang: Lang; eggmanBonus: boolean; onComplete: () => void }> = ({
  lang,
  eggmanBonus,
  onComplete,
}) => {
  const zones = useMemo(
    () => [
      { start: 34 + Math.random() * 22, width: eggmanBonus ? 30 : 22, speed: eggmanBonus ? 1.5 : 2.1 },
      { start: 22 + Math.random() * 44, width: eggmanBonus ? 28 : 19, speed: eggmanBonus ? 2.0 : 2.8 },
      { start: 28 + Math.random() * 38, width: eggmanBonus ? 26 : 17, speed: eggmanBonus ? 2.4 : 3.4 },
    ],
    [eggmanBonus],
  );

  const [lockedIdx, setLockedIdx] = useState(0); // 0..3
  const [lockedPos, setLockedPos] = useState<(number | null)[]>([null, null, null]);
  const [pos, setPos] = useState(50);
  const [missFlash, setMissFlash] = useState(false);
  const posRef = useRef(50);
  const doneRef = useRef(false);

  useEffect(() => {
    if (lockedIdx >= 3) return;
    let raf = 0;
    const t0 = performance.now();
    const spd = zones[lockedIdx].speed;
    const phase = Math.random() * Math.PI * 2;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const p = 50 + Math.sin(t * spd + phase) * 46;
      posRef.current = p;
      setPos(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lockedIdx, zones]);

  const attemptLock = useCallback(() => {
    if (lockedIdx >= 3 || doneRef.current) return;
    const z = zones[lockedIdx];
    const p = posRef.current;
    if (p >= z.start && p <= z.start + z.width) {
      sfx.ring();
      setLockedPos((prev) => prev.map((v, i) => (i === lockedIdx ? p : v)));
      const next = lockedIdx + 1;
      setLockedIdx(next);
      if (next >= 3) {
        doneRef.current = true;
        window.setTimeout(onComplete, 420);
      }
    } else {
      sfx.alert();
      setMissFlash(true);
      window.setTimeout(() => setMissFlash(false), 320);
    }
  }, [lockedIdx, zones, onComplete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        attemptLock();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [attemptLock]);

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-mono-num text-rose-200 leading-snug">
        {lang === 'ru'
          ? 'Нажимайте «ФИКСИРОВАТЬ» (или Пробел), когда индикатор внутри зелёной зоны.'
          : 'Press LOCK PHASE (or Space) when the needle sweeps inside the green band.'}
        {eggmanBonus && (
          <span className="block text-emerald-300 text-[10px] mt-0.5">
            {lang === 'ru' ? '★ Бонус Эггмана: широкие зоны и медленнее ход!' : '★ Eggman bonus: wider bands & slower sweep!'}
          </span>
        )}
      </div>

      <div className={`bg-[#090306] border rounded p-3 space-y-3 transition-colors ${missFlash ? 'border-white bg-rose-950' : 'border-rose-700/70'}`}>
        {zones.map((z, i) => {
          const isLocked = i < lockedIdx;
          const isActive = i === lockedIdx;
          const needle = isLocked ? lockedPos[i] ?? 50 : isActive ? pos : 50;
          return (
            <div key={i} className="space-y-1">
              <div className="flex items-center justify-between text-[9px] font-mono-num">
                <span className={isLocked ? 'text-emerald-300 font-bold' : isActive ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                  PHASE 0{i + 1}
                </span>
                <span className={isLocked ? 'text-emerald-300' : 'text-rose-400'}>
                  {isLocked ? 'LOCKED' : isActive ? 'ACTIVE' : 'WAIT'}
                </span>
              </div>
              <div className="relative h-7 rounded bg-[#050204] border border-rose-900 overflow-hidden">
                {/* Target green harmonic zone */}
                <div
                  className={`absolute top-0 bottom-0 border-x-2 ${isLocked ? 'bg-emerald-500/45 border-emerald-300' : isActive ? 'bg-emerald-500/35 border-emerald-400' : 'bg-slate-800/30 border-slate-700'}`}
                  style={{ left: `${z.start}%`, width: `${z.width}%` }}
                />
                {/* Moving needle */}
                {(isActive || isLocked) && (
                  <div
                    className={`absolute top-0 bottom-0 w-1.5 -translate-x-1/2 ${isLocked ? 'bg-emerald-200' : 'bg-amber-300 shadow-[0_0_12px_#facc15]'}`}
                    style={{ left: `${needle}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={lockedIdx >= 3}
        onClick={attemptLock}
        className="w-full py-2.5 rounded bg-amber-400 hover:bg-amber-300 active:scale-[0.98] disabled:opacity-40 text-slate-950 font-display text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Zap className="w-4 h-4" />
        {lang === 'ru' ? `ФИКСИРОВАТЬ ФАЗУ (${lockedIdx}/3)` : `LOCK PHASE (${lockedIdx}/3)`}
      </button>
    </div>
  );
};

/* ============================================================
 * NODE 03 — ORBITAL CORE IGNITION (3×3 Reactor Sequence Keypad)
 * Watch the brief ignition pulse sequence, then tap tiles in order.
 * ============================================================ */
const CoreIgnitionMinigame: React.FC<{ lang: Lang; eggmanBonus: boolean; onComplete: () => void }> = ({
  lang,
  eggmanBonus,
  onComplete,
}) => {
  const seqLen = eggmanBonus ? 3 : 4;
  const sequence = useMemo(() => {
    const picked: number[] = [];
    while (picked.length < seqLen) {
      const n = Math.floor(Math.random() * 9);
      if (!picked.includes(n)) picked.push(n);
    }
    return picked;
  }, [seqLen]);

  const [showing, setShowing] = useState(true);
  const [litIdx, setLitIdx] = useState<number | null>(null);
  const [entered, setEntered] = useState<number[]>([]);
  const [errIdx, setErrIdx] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const doneRef = useRef(false);

  const playSequence = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setShowing(true);
    setEntered([]);
    setLitIdx(null);
    sequence.forEach((cell, step) => {
      const t1 = window.setTimeout(() => {
        setLitIdx(cell);
        sfx.click();
      }, 360 + step * 520);
      const t2 = window.setTimeout(() => {
        setLitIdx(null);
      }, 360 + step * 520 + 340);
      timersRef.current.push(t1, t2);
    });
    const tEnd = window.setTimeout(() => setShowing(false), 360 + sequence.length * 520 + 140);
    timersRef.current.push(tEnd);
  }, [sequence]);

  useEffect(() => {
    playSequence();
    return () => timersRef.current.forEach((t) => window.clearTimeout(t));
  }, [playSequence]);

  const handleTile = (idx: number) => {
    if (showing || doneRef.current) return;
    const expected = sequence[entered.length];
    if (idx === expected) {
      sfx.ring();
      const next = [...entered, idx];
      setEntered(next);
      if (next.length === sequence.length) {
        doneRef.current = true;
        window.setTimeout(onComplete, 420);
      }
    } else {
      sfx.alert();
      setErrIdx(idx);
      setEntered([]);
      window.setTimeout(() => {
        setErrIdx(null);
        playSequence();
      }, 480);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-rose-200">
        <span>
          {showing
            ? lang === 'ru' ? 'Запоминайте порядок зажигания...' : 'Watch ignition sequence...'
            : lang === 'ru' ? `Повторите код (${entered.length}/${seqLen})!` : `Repeat sequence (${entered.length}/${seqLen})!`}
        </span>
        <button
          type="button"
          disabled={showing}
          onClick={playSequence}
          className="px-2 py-0.5 rounded border border-rose-600 bg-rose-950 hover:bg-rose-900 disabled:opacity-40 text-[9px] text-rose-200 flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" /> {lang === 'ru' ? 'ПОВТОР' : 'REPLAY'}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 bg-[#090306] border border-rose-700/70 rounded p-3">
        {Array.from({ length: 9 }).map((_, i) => {
          const isLit = litIdx === i;
          const stepPos = entered.indexOf(i);
          const isOk = stepPos !== -1;
          const isErr = errIdx === i;
          return (
            <button
              key={i}
              type="button"
              disabled={showing || isOk}
              onClick={() => handleTile(i)}
              className={`h-14 rounded border-2 font-mono-num text-sm font-black transition-all cursor-pointer ${
                isErr
                  ? 'bg-rose-600 border-white text-white scale-95'
                  : isOk
                  ? 'bg-emerald-500 border-emerald-200 text-slate-950 shadow-[0_0_14px_#22c55e]'
                  : isLit
                  ? 'bg-amber-300 border-white text-slate-950 scale-104 shadow-[0_0_18px_#facc15]'
                  : 'bg-[#13060a] border-rose-800 hover:border-amber-400 text-rose-400'
              }`}
            >
              {isOk ? stepPos + 1 : isLit ? '⚡' : `0${i + 1}`}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const BlackoutMinigameHost: React.FC<MinigameProps> = ({
  nodeIndex,
  lang,
  eggmanBonus,
  onComplete,
  onBack,
}) => {
  const titles = [
    { ru: '01 // РЕЗЕРВНАЯ ШИНА', en: '01 // AUX POWER BUS' },
    { ru: '02 // СБРОС РЕЗОНАНСА', en: '02 // RESONANCE PURGE' },
    { ru: '03 // ЗАЖИГАНИЕ ЯДРА', en: '03 // CORE IGNITION' },
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b border-rose-800 pb-2">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onBack();
          }}
          className="text-[10px] font-mono-num text-rose-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {lang === 'ru' ? 'НАЗАД' : 'BACK'}
        </button>
        <span className="font-mono-num text-[10px] font-bold text-amber-300 uppercase">
          {titles[nodeIndex][lang]}
        </span>
      </div>

      {nodeIndex === 0 && <PowerBusMinigame lang={lang} eggmanBonus={eggmanBonus} onComplete={onComplete} />}
      {nodeIndex === 1 && <ResonancePurgeMinigame lang={lang} eggmanBonus={eggmanBonus} onComplete={onComplete} />}
      {nodeIndex === 2 && <CoreIgnitionMinigame lang={lang} eggmanBonus={eggmanBonus} onComplete={onComplete} />}
    </div>
  );
};
