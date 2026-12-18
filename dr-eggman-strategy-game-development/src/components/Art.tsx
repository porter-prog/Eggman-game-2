import React from 'react';
import type { BadnikId, Expression, PortraitId } from '../game/types';

export const EggmanCrest: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none">
    <defs>
      <linearGradient id="ec-red" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ff335c" />
        <stop offset="100%" stopColor="#a30b29" />
      </linearGradient>
    </defs>
    <polygon points="50,4 89,26 89,74 50,96 11,74 11,26" fill="rgba(16,8,14,0.9)" stroke="url(#ec-red)" strokeWidth="4" />
    {/* Iconic Eggman dome & visor */}
    <ellipse cx="50" cy="40" rx="22" ry="18" fill="url(#ec-red)" />
    <ellipse cx="42" cy="36" rx="7" ry="4.5" fill="#0b101d" stroke="#ffd24c" strokeWidth="1.8" transform="rotate(-12 42 36)" />
    <ellipse cx="58" cy="36" rx="7" ry="4.5" fill="#0b101d" stroke="#ffd24c" strokeWidth="1.8" transform="rotate(12 58 36)" />
    <ellipse cx="41" cy="35" rx="2.5" ry="1.4" fill="#38f3ff" transform="rotate(-12 41 35)" />
    <ellipse cx="57" cy="35" rx="2.5" ry="1.4" fill="#38f3ff" transform="rotate(12 57 35)" />
    {/* Sweeping jagged mustache silhouette */}
    <path
      d="M50 47 L38 43 L28 49 L14 43 L24 54 L12 59 L27 61 L19 69 L37 64 L46 57 L50 54 L54 57 L63 64 L81 69 L73 61 L88 59 L76 54 L86 43 L72 49 L62 43 Z"
      fill="#ffd24c"
    />
    {/* Sinister grin */}
    <path d="M36 69 Q50 84 64 69 Q50 74 36 69 Z" fill="#ffffff" />
    <line x1="43" y1="71" x2="43" y2="76" stroke="#180a10" strokeWidth="1.6" />
    <line x1="50" y1="72" x2="50" y2="78" stroke="#180a10" strokeWidth="1.6" />
    <line x1="57" y1="71" x2="57" y2="76" stroke="#180a10" strokeWidth="1.6" />
  </svg>
);

export const ChaosEmeraldSvg: React.FC<{
  color: string;
  size?: number;
  className?: string;
  empty?: boolean;
}> = ({ color, size = 36, className = '', empty = false }) => {
  const uid = React.useId().replace(/:/g, '');
  if (empty) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} fill="none">
        <polygon points="18,12 46,12 58,26 32,56 6,26" fill="rgba(15,23,42,0.55)" stroke="rgba(148,163,184,0.28)" strokeWidth="2" strokeDasharray="4 3" />
        <polygon points="22,17 42,17 49,26 32,46 15,26" stroke="rgba(148,163,184,0.16)" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      style={{ filter: `drop-shadow(0 0 8px ${color})` }}
    >
      <defs>
        <linearGradient id={`em-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={`em-left-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.95" />
          <stop offset="100%" stopColor="#050811" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={`em-mid-${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="35%" stopColor={color} />
          <stop offset="100%" stopColor="#050811" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={`em-right-${uid}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.6" />
          <stop offset="100%" stopColor="#02040a" stopOpacity="0.82" />
        </linearGradient>
      </defs>
      {/* Outer crown & pavilion */}
      <polygon points="18,10 46,10 59,25 32,57 5,25" fill={color} />
      {/* Crown facets */}
      <polygon points="18,10 25,18 16,25 5,25" fill="#ffffff" fillOpacity="0.48" />
      <polygon points="18,10 46,10 39,18 25,18" fill={`url(#em-top-${uid})`} />
      <polygon points="46,10 59,25 48,25 39,18" fill="#000000" fillOpacity="0.22" />
      {/* Center table */}
      <polygon points="25,18 39,18 48,25 16,25" fill="#ffffff" fillOpacity="0.65" />
      {/* Lower pavilion facets */}
      <polygon points="5,25 16,25 32,57" fill={`url(#em-left-${uid})`} />
      <polygon points="16,25 48,25 32,57" fill={`url(#em-mid-${uid})`} />
      <polygon points="48,25 59,25 32,57" fill={`url(#em-right-${uid})`} />
      {/* Crisp bevel outlines */}
      <polygon points="18,10 46,10 59,25 32,57 5,25" stroke="#ffffff" strokeOpacity="0.82" strokeWidth="1.6" />
      <polyline points="5,25 59,25" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.1" />
      <polyline points="25,18 16,25 32,57 48,25 39,18" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
      {/* Star glint */}
      <path d="M20 13 L21.4 16.6 L25 18 L21.4 19.4 L20 23 L18.6 19.4 L15 18 L18.6 16.6 Z" fill="#ffffff" />
    </svg>
  );
};

/** Canon Sonic Rush rectangular emerald-cut Sol Emerald with warm golden bevel */
export const SolEmeraldSvg: React.FC<{
  color: string;
  size?: number;
  className?: string;
  empty?: boolean;
}> = ({ color, size = 28, className = '', empty = false }) => {
  const uid = React.useId().replace(/:/g, '');
  if (empty) {
    return (
      <svg width={size} height={size * 1.18} viewBox="0 0 48 56" className={className} fill="none">
        <polygon points="10,4 38,4 44,10 44,46 38,52 10,52 4,46 4,10" fill="rgba(20,12,8,0.65)" stroke="rgba(251,146,60,0.34)" strokeWidth="2" strokeDasharray="3 2.5" />
        <rect x="13" y="13" width="22" height="30" rx="1" stroke="rgba(251,146,60,0.18)" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size * 1.18}
      viewBox="0 0 48 56"
      className={className}
      fill="none"
      style={{ filter: `drop-shadow(0 0 6px ${color})` }}
    >
      <defs>
        <linearGradient id={`sol-main-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="32%" stopColor={color} />
          <stop offset="100%" stopColor="#2c0b05" />
        </linearGradient>
      </defs>
      <polygon points="10,3 38,3 45,10 45,46 38,53 10,53 3,46 3,10" fill={color} />
      <polygon points="10,3 38,3 34,13 14,13" fill="#ffffff" fillOpacity="0.68" />
      <polygon points="3,10 10,3 14,13 12,43 3,46" fill="#fef08a" fillOpacity="0.32" />
      <polygon points="45,10 38,3 34,13 36,43 45,46" fill="#000000" fillOpacity="0.34" />
      <polygon points="3,46 12,43 36,43 45,46 38,53 10,53" fill="#000000" fillOpacity="0.48" />
      <rect x="13" y="13" width="22" height="30" fill={`url(#sol-main-${uid})`} stroke="#fde68a" strokeOpacity="0.85" strokeWidth="1.2" />
      <polygon points="10,3 38,3 45,10 45,46 38,53 10,53 3,46 3,10" stroke="#fde68a" strokeOpacity="0.92" strokeWidth="1.8" />
      <path d="M16 10 L17.3 13 L20.2 14.2 L17.3 15.4 L16 18.4 L14.7 15.4 L11.8 14.2 L14.7 13 Z" fill="#ffffff" />
    </svg>
  );
};

/** Iconic huge Master Emerald centerpiece gem */
export const MasterEmeraldSvg: React.FC<{
  size?: number;
  className?: string;
  empty?: boolean;
}> = ({ size = 38, className = '', empty = false }) => {
  const uid = React.useId().replace(/:/g, '');
  if (empty) {
    return (
      <svg width={size} height={size * 0.92} viewBox="0 0 80 72" className={className} fill="none">
        <polygon points="22,8 58,8 75,28 40,66 5,28" fill="rgba(5,20,14,0.7)" stroke="rgba(52,211,153,0.42)" strokeWidth="2.4" strokeDasharray="4 3" />
        <polygon points="28,16 52,16 62,28 40,54 18,28" stroke="rgba(52,211,153,0.22)" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size * 0.92}
      viewBox="0 0 80 72"
      className={className}
      fill="none"
      style={{ filter: 'drop-shadow(0 0 11px rgba(16, 255, 136, 0.92))' }}
    >
      <defs>
        <linearGradient id={`me-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="40%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`me-mid-${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="38%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
      </defs>
      <polygon points="21,6 59,6 76,27 40,68 4,27" fill="#10b981" />
      <polygon points="21,6 30,17 18,27 4,27" fill="#d1fae5" fillOpacity="0.72" />
      <polygon points="21,6 59,6 50,17 30,17" fill={`url(#me-top-${uid})`} />
      <polygon points="59,6 76,27 62,27 50,17" fill="#064e3b" fillOpacity="0.45" />
      <polygon points="30,17 50,17 62,27 18,27" fill="#a7f3d0" fillOpacity="0.82" />
      <polygon points="4,27 18,27 40,68" fill="#059669" />
      <polygon points="18,27 62,27 40,68" fill={`url(#me-mid-${uid})`} />
      <polygon points="62,27 76,27 40,68" fill="#022c22" fillOpacity="0.85" />
      {/* Inner altar core beam */}
      <polygon points="32,27 48,27 40,60" fill="#6ee7b7" fillOpacity="0.42" />
      <polygon points="21,6 59,6 76,27 40,68 4,27" stroke="#d1fae5" strokeWidth="2.2" />
      <polyline points="4,27 76,27" stroke="#ecfdf5" strokeOpacity="0.8" strokeWidth="1.2" />
      <polyline points="30,17 18,27 40,68 62,27 50,17" stroke="#ecfdf5" strokeOpacity="0.6" strokeWidth="1.1" />
      <path d="M25 11 L27 16 L32 18 L27 20 L25 25 L23 20 L18 18 L23 16 Z" fill="#ffffff" />
      <path d="M56 22 L57.2 25 L60 26.2 L57.2 27.4 L56 30.2 L54.8 27.4 L52 26.2 L54.8 25 Z" fill="#ffffff" fillOpacity="0.9" />
    </svg>
  );
};

export const GunCorpsBadge: React.FC<{ numeral: string; className?: string }> = ({ numeral, className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none">
    <polygon points="32,3 58,15 52,48 32,61 12,48 6,15" fill="#081c36" stroke="#38bdf8" strokeWidth="3.2" />
    <polygon points="32,9 51,18 46,44 32,54 18,44 13,18" fill="#0f3260" stroke="#7dd3fc" strokeOpacity="0.5" strokeWidth="1.2" />
    <polygon points="10,22 24,20 20,29 12,28" fill="#fbbf24" />
    <polygon points="54,22 40,20 44,29 52,28" fill="#fbbf24" />
    <polygon points="32,14 35,21 42,21 36,26 38,33 32,29 26,33 28,26 22,21 29,21" fill="#facc15" />
    <text x="32" y="48" textAnchor="middle" fill="#e0f2fe" fontSize="14" fontWeight="900" fontFamily="monospace">{numeral}</text>
  </svg>
);

export const FlyingFortressIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none">
    <polygon points="32,6 60,30 50,48 14,48 4,30" fill="#0f294a" stroke="#38bdf8" strokeWidth="2.8" />
    <polygon points="32,12 44,34 20,34" fill="#38bdf8" />
    <rect x="24" y="20" width="16" height="6" rx="2" fill="#081220" stroke="#facc15" strokeWidth="1.4" />
    <circle cx="14" cy="36" r="5" fill="#38bdf8" fillOpacity="0.8" />
    <circle cx="50" cy="36" r="5" fill="#38bdf8" fillOpacity="0.8" />
    <rect x="18" y="48" width="8" height="8" rx="2" fill="#22d3ee" />
    <rect x="38" y="48" width="8" height="8" rx="2" fill="#22d3ee" />
  </svg>
);

export const PortraitSvg: React.FC<{
  id: PortraitId;
  expression?: Expression;
  className?: string;
}> = ({ id, expression = 'neutral', className = 'w-20 h-20' }) => {
  const uid = React.useId().replace(/:/g, '');
  const bgMap: Record<PortraitId, [string, string, string]> = {
    eggman: ['#470a18', '#15070e', '#ff2447'],
    orbot: ['#3b0d17', '#0e0b14', '#ff4769'],
    cubot: ['#3d2b07', '#0f0e13', '#f5b324'],
    metal_sonic: ['#091e42', '#060a14', '#2b9cff'],
    sage: ['#2e0814', '#08080d', '#ff1f4b'],
    sonic: ['#082c61', '#070f20', '#1fa2ff'],
    tails: ['#4a2705', '#130c06', '#ff9f1c'],
    knuckles: ['#4c0b15', '#13070a', '#ff2e4c'],
    amy: ['#4d0f32', '#140812', '#f472b6'],
    shadow: ['#2b070e', '#07070b', '#e11d48'],
    rouge: ['#381038', '#0d0914', '#e879f9'],
    omega: ['#421308', '#0c090a', '#fb923c'],
    vector: ['#0c3b1c', '#07110a', '#22c55e'],
    espio: ['#3b0d42', '#0d0712', '#c084fc'],
    charmy: ['#453105', '#120e05', '#facc15'],
    blaze: ['#351752', '#0c0814', '#c084fc'],
    silver: ['#0f3842', '#070f14', '#22d3ee'],
    tower: ['#0b2540', '#060b14', '#38bdf8'],
  };
  const [c1, c2, accent] = bgMap[id];

  return (
    <svg viewBox="0 0 120 120" className={className} fill="none">
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <rect width="120" height="120" rx="6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        <rect width="120" height="120" fill={`url(#bg-${uid})`} />
        {/* Graphic diagonal speed bands */}
        <polygon points="-10,95 130,35 130,52 -10,112" fill={accent} fillOpacity="0.16" />
        <polygon points="-10,114 130,54 130,62 -10,122" fill={accent} fillOpacity="0.1" />
        <circle cx="96" cy="24" r="34" fill={accent} fillOpacity="0.14" />

        {id === 'eggman' && (
          <g>
            {/* Red imperial high-collar coat */}
            <path d="M12 124 C16 86 38 78 60 78 C82 78 104 86 108 124 Z" fill="#c8102e" stroke="#22050b" strokeWidth="2.5" />
            <path d="M36 82 L60 124 L84 82" fill="#171923" />
            {/* Gold clasps & twin yellow buttons */}
            <polygon points="34,92 48,96 46,105 32,101" fill="#fbbf24" stroke="#451a03" strokeWidth="1.5" />
            <polygon points="86,92 72,96 74,105 88,101" fill="#fbbf24" stroke="#451a03" strokeWidth="1.5" />
            <circle cx="48" cy="112" r="4" fill="#fde047" />
            <circle cx="72" cy="112" r="4" fill="#fde047" />
            {/* High black/red collar */}
            <polygon points="28,84 40,66 60,79 80,66 92,84 60,92" fill="#990d24" stroke="#1c050a" strokeWidth="2" />
            {/* Bald dome head */}
            <ellipse cx="60" cy="51" rx="28" ry="30" fill="#f7c59f" stroke="#3b1d12" strokeWidth="2.5" />
            {/* Dome shading & specular */}
            <path d="M35 55 C35 32 52 22 65 22 C49 26 42 40 43 58 Z" fill="#fde2cc" />
            <ellipse cx="48" cy="31" rx="7" ry="3.5" fill="#ffffff" fillOpacity="0.7" transform="rotate(-24 48 31)" />
            {/* Forehead goggles strap & mini green lenses */}
            <path d="M34 40 Q60 32 86 40" stroke="#1e293b" strokeWidth="3.5" />
            <ellipse cx="47" cy="36" rx="7.5" ry="4" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.5" />
            <ellipse cx="73" cy="36" rx="7.5" ry="4" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.5" />
            <ellipse cx="47" cy="36" rx="4.5" ry="2.2" fill="#22d3ee" fillOpacity="0.6" />
            <ellipse cx="73" cy="36" rx="4.5" ry="2.2" fill="#22d3ee" fillOpacity="0.6" />
            {/* Signature blue pince-nez glasses */}
            <ellipse cx="46" cy="52" rx="11" ry="8.5" fill="#0f2942" stroke="#94a3b8" strokeWidth="2" />
            <ellipse cx="74" cy="52" rx="11" ry="8.5" fill="#0f2942" stroke="#94a3b8" strokeWidth="2" />
            <line x1="56" y1="52" x2="64" y2="52" stroke="#94a3b8" strokeWidth="2" />
            {/* Glowing visor reflections */}
            <polygon points="39,47 48,45 43,56 37,54" fill={expression === 'angry' ? '#ff3b5c' : '#38bdf8'} fillOpacity="0.85" />
            <polygon points="67,47 76,45 71,56 65,54" fill={expression === 'angry' ? '#ff3b5c' : '#38bdf8'} fillOpacity="0.85" />
            {/* Angry furrowed brow */}
            {expression === 'angry' && (
              <>
                <line x1="35" y1="42" x2="55" y2="48" stroke="#3b1d12" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="85" y1="42" x2="65" y2="48" stroke="#3b1d12" strokeWidth="3.5" strokeLinecap="round" />
              </>
            )}
            {/* Huge sweeping jagged chestnut mustache */}
            <path
              d="M60 59 L46 54 L33 61 L10 53 L23 67 L7 74 L26 77 L14 87 L40 81 L54 71 L60 67 L66 71 L80 81 L106 87 L94 77 L113 74 L97 67 L110 53 L87 61 L74 54 Z"
              fill="#7c3416"
              stroke="#2a0f04"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M54 62 L24 62 L44 69 Z" fill="#a84b22" />
            <path d="M66 62 L96 62 L76 69 Z" fill="#a84b22" />
            {/* Iconic shiny pink nose */}
            <ellipse cx="60" cy="59" rx="6.5" ry="5.5" fill="#f47292" stroke="#6b1d34" strokeWidth="1.5" />
            <circle cx="58" cy="57" r="2" fill="#fbcfe8" />
            {/* Big theatrical grin */}
            <path
              d={expression === 'alert' ? 'M47 76 Q60 88 73 76 Q60 72 47 76 Z' : 'M42 74 Q60 95 78 74 Q60 80 42 74 Z'}
              fill="#ffffff"
              stroke="#1e0c0a"
              strokeWidth="2"
            />
            <line x1="51" y1="76" x2="51" y2="83" stroke="#334155" strokeWidth="1.4" />
            <line x1="60" y1="77" x2="60" y2="85" stroke="#334155" strokeWidth="1.4" />
            <line x1="69" y1="76" x2="69" y2="83" stroke="#334155" strokeWidth="1.4" />
          </g>
        )}

        {id === 'orbot' && (
          <g>
            {/* Floating collar base */}
            <ellipse cx="60" cy="108" rx="22" ry="9" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
            <rect x="52" y="96" width="16" height="10" rx="4" fill="#334155" />
            {/* Main glossy crimson sphere */}
            <circle cx="60" cy="60" r="36" fill="#dc2626" stroke="#22070c" strokeWidth="2.5" />
            <path d="M30 42 A34 34 0 0 1 90 42 L80 48 L40 48 Z" fill="#111827" />
            <ellipse cx="45" cy="38" rx="8" ry="4" fill="#ffffff" fillOpacity="0.35" transform="rotate(-28 45 38)" />
            {/* Ear discs */}
            <rect x="19" y="50" width="9" height="22" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="92" y="50" width="9" height="22" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            {/* Black face plate */}
            <ellipse cx="60" cy="64" rx="26" ry="20" fill="#0b1120" stroke="#475569" strokeWidth="1.8" />
            {/* Expressive cyan eyes */}
            <path d={expression === 'alert' ? 'M39 58 L54 62 L41 69 Z' : 'M38 61 Q47 52 55 62 Q47 68 38 61 Z'} fill="#22d3ee" />
            <path d={expression === 'alert' ? 'M81 58 L66 62 L79 69 Z' : 'M82 61 Q73 52 65 62 Q73 68 82 61 Z'} fill="#22d3ee" />
            {/* Subtle mouth grille */}
            <rect x="49" y="74" width="22" height="4" rx="2" fill="#38bdf8" fillOpacity="0.65" />
          </g>
        )}

        {id === 'cubot' && (
          <g>
            {/* Yellow rounded cube */}
            <rect x="24" y="26" width="72" height="68" rx="14" fill="#eab308" stroke="#2e1f03" strokeWidth="2.5" />
            <rect x="30" y="32" width="60" height="16" rx="6" fill="#fde047" fillOpacity="0.5" />
            {/* Silver jaw hinge */}
            <rect x="28" y="82" width="64" height="16" rx="6" fill="#64748b" stroke="#1e293b" strokeWidth="2" />
            {/* Dark visor */}
            <rect x="32" y="46" width="56" height="28" rx="7" fill="#0f172a" stroke="#334155" strokeWidth="2" />
            {/* Bright blue pixel eyes */}
            <rect x="40" y="53" width="14" height="14" rx="3" fill="#38bdf8" />
            <rect x="66" y="53" width="14" height="14" rx="3" fill="#38bdf8" />
            <rect x="44" y="56" width="4" height="4" fill="#ffffff" />
            <rect x="70" y="56" width="4" height="4" fill="#ffffff" />
            {/* Antenna */}
            <line x1="60" y1="26" x2="60" y2="14" stroke="#94a3b8" strokeWidth="3" />
            <circle cx="60" cy="12" r="4" fill="#38bdf8" />
            {/* Side bolts */}
            <circle cx="20" cy="60" r="6" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="100" cy="60" r="6" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
          </g>
        )}

        {id === 'metal_sonic' && (
          <g>
            {/* Torso with yellow turbine */}
            <path d="M30 124 L42 86 L78 86 L90 124 Z" fill="#1d4ed8" stroke="#09132c" strokeWidth="2.5" />
            <circle cx="60" cy="107" r="13" fill="#0f172a" stroke="#facc15" strokeWidth="4" />
            <circle cx="60" cy="107" r="5" fill="#ff2447" />
            {/* Sharp metallic swept quills */}
            <polygon points="10,48 44,30 34,64" fill="#1e40af" stroke="#09132c" strokeWidth="2" />
            <polygon points="110,48 76,30 86,64" fill="#1e40af" stroke="#09132c" strokeWidth="2" />
            <polygon points="14,76 42,60 40,86" fill="#1e3a8a" stroke="#09132c" strokeWidth="2" />
            <polygon points="106,76 78,60 80,86" fill="#1e3a8a" stroke="#09132c" strokeWidth="2" />
            {/* Main metallic head */}
            <ellipse cx="60" cy="54" rx="29" ry="28" fill="#2563eb" stroke="#09132c" strokeWidth="2.5" />
            {/* Center crest fin */}
            <polygon points="60,12 52,38 68,38" fill="#60a5fa" stroke="#09132c" strokeWidth="2" />
            {/* Pointed ears */}
            <polygon points="34,38 22,14 48,28" fill="#2563eb" stroke="#09132c" strokeWidth="2" />
            <polygon points="86,38 98,14 72,28" fill="#2563eb" stroke="#09132c" strokeWidth="2" />
            <polygon points="34,34 27,20 43,29" fill="#facc15" />
            <polygon points="86,34 93,20 77,29" fill="#facc15" />
            {/* Dark faceplate */}
            <path d="M35 50 Q60 40 85 50 L82 68 Q60 76 38 68 Z" fill="#070b14" stroke="#60a5fa" strokeWidth="1.5" />
            {/* Menacing glowing crimson eyes */}
            <polygon points="40,54 56,59 42,64" fill="#ff1f4b" />
            <polygon points="80,54 64,59 78,64" fill="#ff1f4b" />
            <polygon points="43,56 52,59 44,61" fill="#ffffff" />
            <polygon points="77,56 68,59 76,61" fill="#ffffff" />
            {/* Silver muzzle & needle nose */}
            <path d="M40 68 Q60 60 80 68 L74 82 Q60 88 46 82 Z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />
            <polygon points="60,64 56,74 64,74" fill="#0f172a" />
          </g>
        )}

        {id === 'sage' && (
          <g>
            {/* Cyber-glitch floating aura */}
            <rect x="14" y="28" width="12" height="5" fill="#ff1f4b" fillOpacity="0.7" />
            <rect x="94" y="56" width="14" height="4" fill="#ff1f4b" fillOpacity="0.65" />
            <rect x="20" y="88" width="8" height="8" fill="#ff1f4b" fillOpacity="0.55" />
            {/* Black cyber dress */}
            <path d="M30 124 L46 84 L74 84 L90 124 Z" fill="#09090d" stroke="#ff1f4b" strokeWidth="1.6" />
            {/* Flowing porcelain-white bob hair */}
            <path d="M24 90 C22 40 36 16 60 16 C84 16 98 40 96 90 L82 84 L80 42 L40 42 L38 84 Z" fill="#f1f5f9" stroke="#18181b" strokeWidth="2" />
            {/* Red glitch streaks in hair */}
            <polygon points="28,60 36,56 34,78 26,80" fill="#ff1f4b" fillOpacity="0.82" />
            <polygon points="86,48 94,52 92,72 84,68" fill="#18181b" fillOpacity="0.85" />
            <polygon points="88,70 96,74 94,88 86,84" fill="#ff1f4b" fillOpacity="0.85" />
            {/* Pale face */}
            <ellipse cx="60" cy="58" rx="22" ry="24" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
            {/* Swept bangs covering left eye */}
            <path d="M36 42 C48 24 80 28 84 48 L72 68 L62 48 L48 56 Z" fill="#e2e8f0" stroke="#18181b" strokeWidth="1.5" />
            {/* Intense glowing ruby right eye */}
            <ellipse cx="50" cy="60" rx="5.5" ry="6.5" fill="#dc2626" />
            <circle cx="50" cy="60" r="2.8" fill="#450a0a" />
            <circle cx="48.5" cy="58" r="1.5" fill="#ffffff" />
            {/* Calm red cyber-line accent */}
            <path d="M55 72 Q60 75 65 72" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}

        {id === 'sonic' && (
          <g>
            {/* Torso */}
            <path d="M36 124 L46 90 L74 90 L84 124 Z" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            <ellipse cx="60" cy="112" rx="11" ry="13" fill="#f6c79c" />
            {/* Swept electric-blue quills */}
            <path d="M84 36 C112 36 116 58 88 60 Z" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            <path d="M84 56 C116 62 110 86 78 78 Z" fill="#154fd6" stroke="#081840" strokeWidth="2.5" />
            <path d="M36 42 C10 42 10 66 36 66 Z" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            {/* Head */}
            <circle cx="58" cy="54" r="30" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            {/* Ears */}
            <polygon points="34,36 28,14 50,28" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            <polygon points="74,30 88,12 86,38" fill="#1d63ff" stroke="#081840" strokeWidth="2.5" />
            <polygon points="35,33 32,20 45,29" fill="#f6c79c" />
            <polygon points="76,30 84,18 83,34" fill="#f6c79c" />
            {/* Iconic joined white eyes */}
            <path d="M36 46 Q48 34 59 48 Q70 34 80 46 L78 66 Q58 72 38 66 Z" fill="#ffffff" stroke="#081840" strokeWidth="2" />
            {/* Emerald irises */}
            <ellipse cx="49" cy="54" rx="4.5" ry="7.5" fill="#10b981" />
            <ellipse cx="67" cy="54" rx="4.5" ry="7.5" fill="#10b981" />
            <ellipse cx="49" cy="55" rx="2.3" ry="4.5" fill="#050811" />
            <ellipse cx="67" cy="55" rx="2.3" ry="4.5" fill="#050811" />
            <circle cx="47.5" cy="51.5" r="1.5" fill="#ffffff" />
            <circle cx="65.5" cy="51.5" r="1.5" fill="#ffffff" />
            {/* Peach muzzle & smirk */}
            <ellipse cx="58" cy="72" rx="24" ry="12" fill="#f6c79c" stroke="#081840" strokeWidth="2" />
            <ellipse cx="58" cy="64" rx="4.5" ry="3" fill="#0b1020" />
            <path d="M52 75 Q66 77 73 70" stroke="#0b1020" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
        )}

        {id === 'tails' && (
          <g>
            <path d="M38 124 L48 92 L72 92 L82 124 Z" fill="#f59e0b" stroke="#451a03" strokeWidth="2.5" />
            <path d="M48 94 L60 116 L72 94 Z" fill="#ffffff" />
            {/* Big fox ears */}
            <polygon points="28,46 18,12 50,30" fill="#f59e0b" stroke="#451a03" strokeWidth="2.5" />
            <polygon points="92,46 102,12 70,30" fill="#f59e0b" stroke="#451a03" strokeWidth="2.5" />
            <polygon points="30,42 23,20 44,32" fill="#ffffff" />
            <polygon points="90,42 97,20 76,32" fill="#ffffff" />
            {/* Head */}
            <ellipse cx="60" cy="58" rx="30" ry="27" fill="#f59e0b" stroke="#451a03" strokeWidth="2.5" />
            {/* Signature forehead bangs */}
            <polygon points="60,26 52,44 60,40 68,44" fill="#fbbf24" stroke="#451a03" strokeWidth="1.6" />
            {/* Fluffy white cheeks */}
            <path d="M26 68 L36 62 Q60 66 84 62 L94 68 L84 78 Q60 90 36 78 Z" fill="#ffffff" stroke="#451a03" strokeWidth="2" />
            {/* Sky-blue eyes */}
            <ellipse cx="47" cy="56" rx="7" ry="10" fill="#ffffff" stroke="#451a03" strokeWidth="2" />
            <ellipse cx="73" cy="56" rx="7" ry="10" fill="#ffffff" stroke="#451a03" strokeWidth="2" />
            <ellipse cx="48" cy="57" rx="3.8" ry="6" fill="#0ea5e9" />
            <ellipse cx="72" cy="57" rx="3.8" ry="6" fill="#0ea5e9" />
            <circle cx="48" cy="57" r="2" fill="#082f49" />
            <circle cx="72" cy="57" r="2" fill="#082f49" />
            <circle cx="46.5" cy="54" r="1.4" fill="#ffffff" />
            <circle cx="70.5" cy="54" r="1.4" fill="#ffffff" />
            <polygon points="60,65 56,70 64,70" fill="#0f172a" />
            <path d="M53 76 Q60 80 67 76" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" fill="none" />
          </g>
        )}

        {id === 'knuckles' && (
          <g>
            <path d="M30 124 L42 86 L78 86 L90 124 Z" fill="#dc2626" stroke="#31060b" strokeWidth="2.5" />
            {/* White crescent chest mark */}
            <path d="M46 98 Q60 112 74 98 Q60 104 46 98 Z" fill="#ffffff" />
            {/* Dreadlocks */}
            <path d="M28 50 C14 68 16 96 30 96 C38 96 38 72 38 56 Z" fill="#b91c1c" stroke="#31060b" strokeWidth="2.5" />
            <path d="M92 50 C106 68 104 96 90 96 C82 96 82 72 82 56 Z" fill="#b91c1c" stroke="#31060b" strokeWidth="2.5" />
            {/* Head */}
            <ellipse cx="60" cy="52" rx="28" ry="27" fill="#dc2626" stroke="#31060b" strokeWidth="2.5" />
            {/* Fierce eyes */}
            <path d="M38 48 L56 54 L56 64 L38 62 Z" fill="#ffffff" stroke="#31060b" strokeWidth="2" />
            <path d="M82 48 L64 54 L64 64 L82 62 Z" fill="#ffffff" stroke="#31060b" strokeWidth="2" />
            <ellipse cx="48" cy="56" rx="3.8" ry="5" fill="#9333ea" />
            <ellipse cx="72" cy="56" rx="3.8" ry="5" fill="#9333ea" />
            <circle cx="48" cy="56" r="2" fill="#0f172a" />
            <circle cx="72" cy="56" r="2" fill="#0f172a" />
            {/* Muzzle */}
            <path d="M38 68 Q60 60 82 68 L76 84 Q60 90 44 84 Z" fill="#f4be95" stroke="#31060b" strokeWidth="2" />
            <polygon points="60,64 55,70 65,70" fill="#0f172a" />
            <line x1="50" y1="77" x2="70" y2="75" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {id === 'shadow' && (
          <g>
            {/* Torso with white chest fur */}
            <path d="M34 124 L46 88 L74 88 L86 124 Z" fill="#11131a" stroke="#000000" strokeWidth="2.5" />
            <polygon points="48,92 60,114 72,92 60,96" fill="#f8fafc" />
            {/* Upturned jet-black quills with crimson racer stripes */}
            <path d="M34 48 C6 34 8 18 32 28 Z" fill="#11131a" stroke="#000" strokeWidth="2.5" />
            <path d="M28 40 L12 28 L30 33 Z" fill="#e11d48" />
            <path d="M86 48 C114 34 112 18 88 28 Z" fill="#11131a" stroke="#000" strokeWidth="2.5" />
            <path d="M92 40 L108 28 L90 33 Z" fill="#e11d48" />
            <path d="M32 64 C6 68 8 86 38 78 Z" fill="#11131a" stroke="#000" strokeWidth="2.5" />
            <path d="M28 71 L14 76 L32 75 Z" fill="#e11d48" />
            <path d="M88 64 C114 68 112 86 82 78 Z" fill="#11131a" stroke="#000" strokeWidth="2.5" />
            <path d="M92 71 L106 76 L88 75 Z" fill="#e11d48" />
            {/* Head */}
            <circle cx="60" cy="54" r="29" fill="#11131a" stroke="#000" strokeWidth="2.5" />
            {/* Center crimson forehead stripe */}
            <polygon points="56,26 64,26 62,48 58,48" fill="#e11d48" />
            {/* Ears */}
            <polygon points="36,36 28,16 50,28" fill="#11131a" stroke="#000" strokeWidth="2" />
            <polygon points="84,36 92,16 70,28" fill="#11131a" stroke="#000" strokeWidth="2" />
            <polygon points="37,33 33,22 45,29" fill="#e11d48" />
            <polygon points="83,33 87,22 75,29" fill="#e11d48" />
            {/* Sharp furrowed ruby eyes */}
            <path d="M36 47 Q50 41 60 52 Q70 41 84 47 L80 64 Q60 68 40 64 Z" fill="#ffffff" stroke="#e11d48" strokeWidth="2" />
            <ellipse cx="49" cy="55" rx="4.2" ry="6.5" fill="#dc2626" />
            <ellipse cx="71" cy="55" rx="4.2" ry="6.5" fill="#dc2626" />
            <ellipse cx="49" cy="55" rx="2" ry="3.8" fill="#05070c" />
            <ellipse cx="71" cy="55" rx="2" ry="3.8" fill="#05070c" />
            <circle cx="48" cy="52" r="1.4" fill="#ffffff" />
            <circle cx="70" cy="52" r="1.4" fill="#ffffff" />
            {/* Muzzle */}
            <ellipse cx="60" cy="72" rx="22" ry="11" fill="#e5b18a" stroke="#000" strokeWidth="2" />
            <ellipse cx="60" cy="64" rx="4.2" ry="2.8" fill="#05070c" />
            <line x1="51" y1="75" x2="69" y2="73" stroke="#05070c" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {id === 'rouge' && (
          <g>
            <path d="M34 124 L46 88 L74 88 L86 124 Z" fill="#18181b" stroke="#000" strokeWidth="2" />
            <path d="M48 92 L60 112 L72 92 Q66 86 60 94 Q54 86 48 92 Z" fill="#ec4899" />
            {/* Tall bat ears */}
            <polygon points="34,46 18,8 52,32" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
            <polygon points="86,46 102,8 68,32" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
            <polygon points="34,42 25,18 46,33" fill="#4c1d95" />
            <polygon points="86,42 95,18 74,33" fill="#4c1d95" />
            <ellipse cx="60" cy="58" rx="26" ry="26" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
            {/* Teal eyeshadow & teal eyes */}
            <path d="M39 50 Q48 42 56 54 L41 56 Z" fill="#06b6d4" />
            <path d="M81 50 Q72 42 64 54 L79 56 Z" fill="#06b6d4" />
            <ellipse cx="48" cy="56" rx="5.5" ry="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />
            <ellipse cx="72" cy="56" rx="5.5" ry="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />
            <circle cx="48" cy="56" r="3" fill="#14b8a6" />
            <circle cx="72" cy="56" r="3" fill="#14b8a6" />
            <ellipse cx="60" cy="73" rx="18" ry="10" fill="#f3c6a5" stroke="#1e293b" strokeWidth="1.6" />
            <path d="M52 75 Q60 80 68 74" stroke="#be185d" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
        )}

        {id === 'amy' && (
          <g>
            {/* Red dress */}
            <path d="M36 124 L46 88 L74 88 L84 124 Z" fill="#dc2626" stroke="#31060b" strokeWidth="2.5" />
            <rect x="44" y="88" width="32" height="6" fill="#ffffff" />
            {/* Pink bob quills */}
            <path d="M24 52 C14 70 20 92 34 88 C38 82 38 66 38 52 Z" fill="#f472b6" stroke="#3f0b29" strokeWidth="2.4" />
            <path d="M96 52 C106 70 100 92 86 88 C82 82 82 66 82 52 Z" fill="#f472b6" stroke="#3f0b29" strokeWidth="2.4" />
            <circle cx="60" cy="54" r="29" fill="#f472b6" stroke="#3f0b29" strokeWidth="2.4" />
            {/* Iconic red headband */}
            <path d="M32 45 Q60 28 88 45 L84 51 Q60 36 36 51 Z" fill="#dc2626" stroke="#31060b" strokeWidth="1.8" />
            {/* Pink ears */}
            <polygon points="35,36 28,15 49,28" fill="#f472b6" stroke="#3f0b29" strokeWidth="2.2" />
            <polygon points="85,36 92,15 71,28" fill="#f472b6" stroke="#3f0b29" strokeWidth="2.2" />
            <polygon points="36,33 32,20 44,29" fill="#f6c79c" />
            <polygon points="84,33 88,20 76,29" fill="#f6c79c" />
            {/* Forehead bangs */}
            <polygon points="60,34 52,50 60,46 68,50" fill="#f9a8d4" stroke="#3f0b29" strokeWidth="1.5" />
            {/* Eyes */}
            <path d="M36 49 Q48 39 60 51 Q72 39 84 49 L80 67 Q60 72 40 67 Z" fill="#ffffff" stroke="#3f0b29" strokeWidth="2" />
            <ellipse cx="49" cy="56" rx="4.5" ry="7" fill="#10b981" />
            <ellipse cx="71" cy="56" rx="4.5" ry="7" fill="#10b981" />
            <ellipse cx="49" cy="56" rx="2.2" ry="4" fill="#050811" />
            <ellipse cx="71" cy="56" rx="2.2" ry="4" fill="#050811" />
            <circle cx="47.5" cy="53" r="1.5" fill="#fff" />
            <circle cx="69.5" cy="53" r="1.5" fill="#fff" />
            <ellipse cx="60" cy="73" rx="22" ry="11" fill="#f6c79c" stroke="#3f0b29" strokeWidth="2" />
            <ellipse cx="60" cy="66" rx="4" ry="2.6" fill="#0f172a" />
            <path d={expression === 'angry' ? 'M51 77 Q60 72 69 77' : 'M51 75 Q60 82 69 75'} stroke="#0f172a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {id === 'omega' && (
          <g>
            {/* Massive armored shoulders */}
            <rect x="6" y="70" width="34" height="54" rx="6" fill="#dc2626" stroke="#0f172a" strokeWidth="2.5" />
            <rect x="80" y="70" width="34" height="54" rx="6" fill="#dc2626" stroke="#0f172a" strokeWidth="2.5" />
            <rect x="12" y="78" width="22" height="8" fill="#facc15" />
            <rect x="86" y="78" width="22" height="8" fill="#facc15" />
            {/* Heavy dark steel torso */}
            <polygon points="28,74 92,74 84,124 36,124" fill="#1e293b" stroke="#020617" strokeWidth="2.5" />
            <text x="60" y="108" textAnchor="middle" fill="#facc15" fontSize="22" fontWeight="900">Ω</text>
            {/* Helmeted cannon head */}
            <polygon points="34,34 86,34 94,70 60,82 26,70" fill="#dc2626" stroke="#020617" strokeWidth="2.5" />
            <polygon points="48,20 72,20 76,36 44,36" fill="#facc15" stroke="#020617" strokeWidth="2" />
            {/* Black battle visor with glowing crimson optic */}
            <polygon points="34,48 86,48 80,68 40,68" fill="#05070c" stroke="#64748b" strokeWidth="2" />
            <polygon points="40,54 58,58 42,63" fill="#ff1f4b" />
            <polygon points="80,54 62,58 78,63" fill="#ff1f4b" />
            <circle cx="48" cy="58" r="2.2" fill="#fff" />
            <circle cx="72" cy="58" r="2.2" fill="#fff" />
          </g>
        )}

        {id === 'vector' && (
          <g>
            {/* Gold chain & neck */}
            <path d="M28 124 L40 82 L80 82 L92 124 Z" fill="#16a34a" stroke="#052e16" strokeWidth="2.5" />
            <path d="M40 90 Q60 112 80 90" stroke="#facc15" strokeWidth="7" strokeDasharray="6 3" fill="none" />
            {/* Giant orange/black headphones */}
            <path d="M22 60 C22 14 98 14 98 60" stroke="#1e293b" strokeWidth="9" fill="none" />
            <rect x="12" y="42" width="18" height="32" rx="6" fill="#f97316" stroke="#0f172a" strokeWidth="2.4" />
            <rect x="90" y="42" width="18" height="32" rx="6" fill="#f97316" stroke="#0f172a" strokeWidth="2.4" />
            {/* Red croc ridge */}
            <polygon points="60,16 52,32 68,32" fill="#dc2626" />
            {/* Broad crocodile snout */}
            <ellipse cx="60" cy="64" rx="34" ry="26" fill="#22c55e" stroke="#052e16" strokeWidth="2.5" />
            {/* Big expressive eyes */}
            <circle cx="46" cy="48" r="10" fill="#ffffff" stroke="#052e16" strokeWidth="2" />
            <circle cx="74" cy="48" r="10" fill="#ffffff" stroke="#052e16" strokeWidth="2" />
            <circle cx="47" cy="49" r="5" fill="#d97706" />
            <circle cx="73" cy="49" r="5" fill="#d97706" />
            <circle cx="47" cy="49" r="2.5" fill="#05070c" />
            <circle cx="73" cy="49" r="2.5" fill="#05070c" />
            {/* Toothy grin */}
            <path d="M32 68 Q60 88 88 68 Q60 76 32 68 Z" fill="#7f1d1d" stroke="#052e16" strokeWidth="2" />
            <polygon points="40,70 46,79 52,72" fill="#ffffff" />
            <polygon points="68,72 74,79 80,70" fill="#ffffff" />
            <polygon points="56,73 60,80 64,73" fill="#ffffff" />
          </g>
        )}

        {id === 'espio' && (
          <g>
            <path d="M36 124 L46 88 L74 88 L84 124 Z" fill="#a21caf" stroke="#2e0738" strokeWidth="2.5" />
            {/* Signature dark magenta ninja scales/crest */}
            <polygon points="20,46 60,20 100,46 88,72 32,72" fill="#9333ea" stroke="#2e0738" strokeWidth="2.4" />
            <ellipse cx="60" cy="56" rx="28" ry="26" fill="#c026d3" stroke="#2e0738" strokeWidth="2.4" />
            {/* Sharp golden-rimmed stealth eyes */}
            <polygon points="36,48 56,54 54,64 36,60" fill="#ffffff" stroke="#2e0738" strokeWidth="2" />
            <polygon points="84,48 64,54 66,64 84,60" fill="#ffffff" stroke="#2e0738" strokeWidth="2" />
            <circle cx="48" cy="56" r="4" fill="#eab308" />
            <circle cx="72" cy="56" r="4" fill="#eab308" />
            <circle cx="48" cy="56" r="1.8" fill="#05070c" />
            <circle cx="72" cy="56" r="1.8" fill="#05070c" />
            {/* Iconic yellow nose horn */}
            <ellipse cx="60" cy="72" rx="20" ry="10" fill="#f3c6a5" stroke="#2e0738" strokeWidth="2" />
            <polygon points="60,52 54,70 66,70" fill="#facc15" stroke="#2e0738" strokeWidth="2" />
          </g>
        )}

        {id === 'charmy' && (
          <g>
            <path d="M38 124 L48 90 L72 90 L82 124 Z" fill="#f97316" stroke="#2e1303" strokeWidth="2" />
            <circle cx="60" cy="58" r="28" fill="#18181b" stroke="#000" strokeWidth="2.5" />
            {/* Yellow bee stripes & aviator goggles */}
            <path d="M36 46 Q60 32 84 46" stroke="#eab308" strokeWidth="6" fill="none" />
            <circle cx="46" cy="40" r="10" fill="#38bdf8" stroke="#cbd5e1" strokeWidth="3" />
            <circle cx="74" cy="40" r="10" fill="#38bdf8" stroke="#cbd5e1" strokeWidth="3" />
            <line x1="50" y1="28" x2="42" y2="12" stroke="#18181b" strokeWidth="3" />
            <line x1="70" y1="28" x2="78" y2="12" stroke="#18181b" strokeWidth="3" />
            <circle cx="42" cy="12" r="4" fill="#facc15" />
            <circle cx="78" cy="12" r="4" fill="#facc15" />
            <ellipse cx="60" cy="68" rx="22" ry="15" fill="#f6c79c" stroke="#000" strokeWidth="2" />
            <circle cx="50" cy="60" r="5" fill="#f59e0b" />
            <circle cx="70" cy="60" r="5" fill="#f59e0b" />
            <circle cx="50" cy="60" r="2.2" fill="#000" />
            <circle cx="70" cy="60" r="2.2" fill="#000" />
            <path d="M50 74 Q60 82 70 74" stroke="#000" strokeWidth="2" fill="none" />
          </g>
        )}

        {id === 'blaze' && (
          <g>
            {/* Royal purple/white coat */}
            <path d="M34 124 L46 86 L74 86 L86 124 Z" fill="#7e22ce" stroke="#1f0836" strokeWidth="2.5" />
            <path d="M44 86 Q60 98 76 86 L72 96 Q60 106 48 96 Z" fill="#f8fafc" />
            {/* High ponytail with red hairband */}
            <path d="M60 10 C82 4 98 22 86 38 L52 30 Z" fill="#a855f7" stroke="#1f0836" strokeWidth="2.2" />
            <rect x="52" y="20" width="16" height="7" rx="3" fill="#dc2626" />
            {/* Lavender cat head */}
            <polygon points="30,44 20,14 50,30" fill="#c4b5fd" stroke="#1f0836" strokeWidth="2.4" />
            <polygon points="90,44 100,14 70,30" fill="#c4b5fd" stroke="#1f0836" strokeWidth="2.4" />
            <polygon points="31,40 24,20 44,32" fill="#581c87" />
            <polygon points="89,40 96,20 76,32" fill="#581c87" />
            <ellipse cx="60" cy="58" rx="30" ry="26" fill="#c4b5fd" stroke="#1f0836" strokeWidth="2.4" />
            {/* White cheek tufts */}
            <polygon points="26,64 40,60 38,76" fill="#f8fafc" />
            <polygon points="94,64 80,60 82,76" fill="#f8fafc" />
            {/* Crimson forehead jewel */}
            <polygon points="60,36 55,44 60,52 65,44" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
            {/* Fierce golden eyes */}
            <polygon points="36,52 54,56 52,65 38,63" fill="#ffffff" stroke="#1f0836" strokeWidth="1.8" />
            <polygon points="84,52 66,56 68,65 82,63" fill="#ffffff" stroke="#1f0836" strokeWidth="1.8" />
            <circle cx="46" cy="58" r="4" fill="#f59e0b" />
            <circle cx="74" cy="58" r="4" fill="#f59e0b" />
            <circle cx="46" cy="58" r="1.8" fill="#0f172a" />
            <circle cx="74" cy="58" r="1.8" fill="#0f172a" />
            <ellipse cx="60" cy="73" rx="16" ry="8" fill="#f8fafc" />
            <polygon points="60,68 57,72 63,72" fill="#0f172a" />
          </g>
        )}

        {id === 'silver' && (
          <g>
            {/* Fluffy white chest fur */}
            <path d="M34 124 L46 88 L74 88 L86 124 Z" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.4" />
            <polygon points="44,88 60,118 76,88 68,94 60,88 52,94" fill="#f8fafc" />
            {/* Iconic dramatic maple-leaf forehead quills */}
            <polygon points="60,6 48,38 72,38" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.4" />
            <polygon points="22,18 42,46 56,34" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.4" />
            <polygon points="98,18 78,46 64,34" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.4" />
            <polygon points="8,46 36,56 38,40" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.2" />
            <polygon points="112,46 84,56 82,40" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.2" />
            {/* Head */}
            <circle cx="60" cy="58" r="28" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.4" />
            {/* Cyan psychokinesis rim */}
            <circle cx="60" cy="58" r="32" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="2" />
            {/* Amber eyes */}
            <path d="M36 52 Q48 44 60 54 Q72 44 84 52 L80 68 Q60 72 40 68 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
            <ellipse cx="49" cy="58" rx="4.2" ry="6.2" fill="#eab308" />
            <ellipse cx="71" cy="58" rx="4.2" ry="6.2" fill="#eab308" />
            <circle cx="49" cy="58" r="2" fill="#0f172a" />
            <circle cx="71" cy="58" r="2" fill="#0f172a" />
            <ellipse cx="60" cy="74" rx="20" ry="10" fill="#f3c6a5" stroke="#1e293b" strokeWidth="2" />
            <ellipse cx="60" cy="67" rx="4" ry="2.6" fill="#0f172a" />
            <line x1="52" y1="77" x2="68" y2="75" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {id === 'tower' && (
          <g>
            {/* G.U.N. Cobalt Commander uniform */}
            <path d="M16 124 L32 82 L88 82 L104 124 Z" fill="#1e3a5f" stroke="#0a1628" strokeWidth="2.5" />
            <polygon points="48,84 60,118 72,84" fill="#f8fafc" />
            <polygon points="57,88 63,88 62,114 58,114" fill="#dc2626" />
            <rect x="26" y="84" width="16" height="6" rx="2" fill="#fbbf24" />
            <rect x="78" y="84" width="16" height="6" rx="2" fill="#fbbf24" />
            {/* Angular head */}
            <path d="M36 42 L84 42 L80 78 L60 88 L40 78 Z" fill="#e2b493" stroke="#1e293b" strokeWidth="2" />
            {/* Swept silver hair */}
            <path d="M30 48 C30 22 48 16 62 16 C82 16 92 28 90 48 L80 38 L40 38 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
            {/* Stern brows & heterochromatic eyes */}
            <line x1="41" y1="50" x2="55" y2="52" stroke="#64748b" strokeWidth="3.5" />
            <line x1="79" y1="50" x2="65" y2="52" stroke="#64748b" strokeWidth="3.5" />
            <rect x="44" y="54" width="8" height="4.5" rx="1.5" fill="#16a34a" />
            <rect x="68" y="54" width="8" height="4.5" rx="1.5" fill="#854d0e" />
            {/* Facial scar & stern mouth */}
            <line x1="70" y1="45" x2="75" y2="62" stroke="#b91c1c" strokeWidth="1.4" strokeOpacity="0.6" />
            <line x1="50" y1="74" x2="70" y2="74" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
      </g>
      {/* Clean outer frame stroke */}
      <rect x="1" y="1" width="118" height="118" rx="6" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
    </svg>
  );
};

export const BadnikIcon: React.FC<{ id: BadnikId | 'eggmobile' | 'egg_carrier' | 'death_egg'; className?: string }> = ({
  id,
  className = 'w-11 h-11',
}) => {
  switch (id) {
    case 'motobug':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="46" r="11" fill="#1e293b" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="32" cy="46" r="4" fill="#ef4444" />
          <path d="M12 40 C12 20 52 20 52 40 Z" fill="#dc2626" stroke="#18070c" strokeWidth="2" />
          <circle cx="24" cy="30" r="3" fill="#0f172a" />
          <circle cx="36" cy="28" r="3.5" fill="#0f172a" />
          <path d="M44 26 L56 20" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="56" cy="20" r="2.5" fill="#38bdf8" />
          <rect x="40" y="34" width="10" height="5" rx="2" fill="#facc15" />
          <rect x="6" y="36" width="8" height="4" rx="1" fill="#94a3b8" />
        </svg>
      );
    case 'chopper':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <polygon points="8,32 22,18 22,46" fill="#0ea5e9" stroke="#082f49" strokeWidth="2" />
          <ellipse cx="38" cy="32" rx="18" ry="14" fill="#ef4444" stroke="#22070c" strokeWidth="2" />
          <polygon points="48,24 58,30 48,36" fill="#ffffff" />
          <circle cx="42" cy="27" r="3.5" fill="#0f172a" />
          <circle cx="43" cy="26" r="1.4" fill="#facc15" />
          <polygon points="34,12 42,19 30,20" fill="#facc15" />
        </svg>
      );
    case 'crabmeat':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="36" rx="17" ry="12" fill="#e11d48" stroke="#18070c" strokeWidth="2" />
          <circle cx="12" cy="24" r="7" fill="#fbbf24" stroke="#1e293b" strokeWidth="2" />
          <circle cx="52" cy="24" r="7" fill="#fbbf24" stroke="#1e293b" strokeWidth="2" />
          <line x1="18" y1="30" x2="14" y2="27" stroke="#94a3b8" strokeWidth="3" />
          <line x1="46" y1="30" x2="50" y2="27" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="26" cy="28" r="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="38" cy="28" r="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
          <line x1="20" y1="45" x2="14" y2="54" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          <line x1="44" y1="45" x2="50" y2="54" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'caterkiller':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="16" cy="40" r="8" fill="#16a34a" stroke="#facc15" strokeWidth="2" />
          <circle cx="29" cy="36" r="9" fill="#16a34a" stroke="#facc15" strokeWidth="2" />
          <circle cx="44" cy="34" r="11" fill="#e11d48" stroke="#18070c" strokeWidth="2" />
          <circle cx="47" cy="31" r="3" fill="#ffffff" />
          <circle cx="48" cy="31" r="1.4" fill="#0f172a" />
          <polygon points="16,28 19,33 13,33" fill="#e2e8f0" />
          <polygon points="29,23 32,28 26,28" fill="#e2e8f0" />
        </svg>
      );
    case 'buzzbomber':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="18" rx="14" ry="6" fill="#bae6fd" fillOpacity="0.8" />
          <ellipse cx="22" cy="36" rx="11" ry="8" fill="#facc15" stroke="#0f172a" strokeWidth="2" />
          <rect x="19" y="28" width="4" height="16" fill="#0f172a" />
          <circle cx="42" cy="32" r="10" fill="#2563eb" stroke="#0f172a" strokeWidth="2" />
          <polygon points="12,42 6,50 18,44" fill="#ef4444" />
          <rect x="42" y="28" width="8" height="5" rx="2" fill="#facc15" />
        </svg>
      );
    case 'newtron':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <path d="M12 38 C16 20 42 18 54 30 L48 44 L16 44 Z" fill="#10b981" fillOpacity="0.85" stroke="#6ee7b7" strokeWidth="2" />
          <circle cx="42" cy="30" r="5" fill="#0f172a" stroke="#facc15" strokeWidth="1.8" />
          <circle cx="43" cy="30" r="2" fill="#ff2447" />
          <path d="M12 38 C6 36 8 28 14 30" stroke="#6ee7b7" strokeWidth="2.5" />
        </svg>
      );
    case 'eggpawn':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="30" rx="14" ry="17" fill="#ea580c" stroke="#180904" strokeWidth="2" />
          <rect x="20" y="20" width="24" height="10" rx="5" fill="#0f172a" />
          <circle cx="26" cy="25" r="3" fill="#38bdf8" />
          <circle cx="38" cy="25" r="3" fill="#38bdf8" />
          <circle cx="32" cy="34" r="3.5" fill="#facc15" />
          <rect x="22" y="46" width="6" height="12" rx="2" fill="#475569" />
          <rect x="36" y="46" width="6" height="12" rx="2" fill="#475569" />
        </svg>
      );
    case 'orbinaut':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="24" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx="32" cy="32" r="12" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="24" y="28" width="16" height="6" rx="2" fill="#0f172a" />
          <circle cx="28" cy="31" r="2" fill="#ff2447" />
          <circle cx="36" cy="31" r="2" fill="#ff2447" />
          <circle cx="32" cy="8" r="5" fill="#e11d48" />
          <circle cx="32" cy="56" r="5" fill="#e11d48" />
          <circle cx="8" cy="32" r="5" fill="#e11d48" />
          <circle cx="56" cy="32" r="5" fill="#e11d48" />
        </svg>
      );
    case 'egggunner':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="18" y="16" width="24" height="28" rx="10" fill="#dc2626" stroke="#18070c" strokeWidth="2" />
          <rect x="21" y="23" width="18" height="7" rx="3" fill="#0f172a" />
          <rect x="24" y="25" width="12" height="3" fill="#38bdf8" />
          <rect x="40" y="28" width="18" height="8" rx="2" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="21" y="44" width="7" height="14" rx="2" fill="#334155" />
          <rect x="33" y="44" width="7" height="14" rx="2" fill="#334155" />
        </svg>
      );
    case 'eggwalker':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="14" y="12" width="36" height="24" rx="6" fill="#b91c1c" stroke="#facc15" strokeWidth="2" />
          <rect x="22" y="18" width="20" height="8" rx="2" fill="#38bdf8" />
          <path d="M22 36 L14 54 L24 54" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M42 36 L50 54 L40 54" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'eggrobo':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="32" rx="15" ry="18" fill="#64748b" stroke="#0f172a" strokeWidth="2" />
          <path d="M18 32 Q32 42 46 32" fill="#dc2626" />
          <circle cx="26" cy="24" r="5" fill="#0f172a" stroke="#facc15" strokeWidth="1.5" />
          <circle cx="38" cy="24" r="5" fill="#0f172a" stroke="#facc15" strokeWidth="1.5" />
          <circle cx="26" cy="24" r="2" fill="#ff2447" />
          <circle cx="38" cy="24" r="2" fill="#ff2447" />
          <rect x="44" y="34" width="14" height="5" rx="1.5" fill="#22d3ee" />
        </svg>
      );
    case 'e100_beta':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="18" y="14" width="28" height="32" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <polygon points="10,20 18,16 18,34 10,30" fill="#334155" stroke="#facc15" strokeWidth="1.5" />
          <polygon points="54,20 46,16 46,34 54,30" fill="#334155" stroke="#facc15" strokeWidth="1.5" />
          <circle cx="32" cy="24" r="6" fill="#22d3ee" />
          <circle cx="32" cy="24" r="2.5" fill="#ffffff" />
          <rect x="22" y="46" width="6" height="12" fill="#475569" />
          <rect x="36" y="46" width="6" height="12" fill="#475569" />
        </svg>
      );
    case 'mecha_sonic':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <polygon points="12,18 32,12 24,34" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="2" />
          <polygon points="52,18 32,12 40,34" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="2" />
          <polygon points="18,30 32,16 46,30 40,52 24,52" fill="#2563eb" stroke="#0f172a" strokeWidth="2" />
          <rect x="22" y="28" width="20" height="7" rx="2" fill="#05070c" />
          <circle cx="32" cy="31.5" r="3" fill="#ff1f4b" />
          <rect x="24" y="40" width="16" height="5" fill="#facc15" />
        </svg>
      );
    case 'heavy_king':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <polygon points="18,18 24,6 32,14 40,6 46,18" fill="#facc15" stroke="#451a03" strokeWidth="1.8" />
          <ellipse cx="32" cy="34" rx="16" ry="18" fill="#7c3aed" stroke="#facc15" strokeWidth="2" />
          <rect x="20" y="26" width="24" height="8" rx="3" fill="#09090b" />
          <circle cx="26" cy="30" r="2.5" fill="#e879f9" />
          <circle cx="38" cy="30" r="2.5" fill="#e879f9" />
          <path d="M16 44 Q32 58 48 44" stroke="#dc2626" strokeWidth="5" fill="none" />
        </svg>
      );
    case 'death_egg_robot':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="30" rx="18" ry="20" fill="#dc2626" stroke="#facc15" strokeWidth="2.5" />
          <rect x="18" y="18" width="28" height="9" rx="3" fill="#0f172a" />
          <circle cx="25" cy="22.5" r="2.5" fill="#22d3ee" />
          <circle cx="39" cy="22.5" r="2.5" fill="#22d3ee" />
          <polygon points="14,32 32,27 50,32 32,37" fill="#facc15" />
          <circle cx="10" cy="34" r="7" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
          <circle cx="54" cy="34" r="7" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="20" y="48" width="9" height="12" rx="2" fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="35" y="48" width="9" height="12" rx="2" fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      );
    case 'shadowandroid':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <polygon points="10,22 28,18 22,34" fill="#18181b" stroke="#e11d48" strokeWidth="2" />
          <polygon points="54,22 36,18 42,34" fill="#18181b" stroke="#e11d48" strokeWidth="2" />
          <circle cx="32" cy="32" r="16" fill="#27272a" stroke="#94a3b8" strokeWidth="2" />
          <rect x="20" y="26" width="24" height="8" rx="2" fill="#09090b" />
          <polygon points="22,28 30,30 22,32" fill="#ff1f4b" />
          <polygon points="42,28 34,30 42,32" fill="#ff1f4b" />
          <rect x="29" y="16" width="6" height="10" fill="#e11d48" />
        </svg>
      );
    case 'eggmobile':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <path d="M10 34 C10 52 54 52 54 34 Z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M10 34 L54 34 L50 40 L14 40 Z" fill="#facc15" />
          <ellipse cx="32" cy="26" rx="13" ry="10" fill="#dc2626" />
          <path d="M18 30 L46 30" stroke="#7c3416" strokeWidth="4" strokeLinecap="round" />
          <circle cx="28" cy="25" r="2.5" fill="#38bdf8" />
          <circle cx="36" cy="25" r="2.5" fill="#38bdf8" />
          <circle cx="32" cy="49" r="3" fill="#ff2447" />
        </svg>
      );
    case 'egg_carrier':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <polygon points="32,8 56,36 44,50 20,50 8,36" fill="#dc2626" stroke="#facc15" strokeWidth="2" />
          <polygon points="32,14 42,36 22,36" fill="#e2e8f0" />
          <circle cx="32" cy="40" r="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <rect x="14" y="44" width="6" height="10" rx="2" fill="#38bdf8" />
          <rect x="44" y="44" width="6" height="10" rx="2" fill="#38bdf8" />
        </svg>
      );
    case 'death_egg':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="26" fill="#334155" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="6" y="30" width="52" height="5" fill="#0f172a" />
          <circle cx="22" cy="23" r="6" fill="#0f172a" stroke="#ff2447" strokeWidth="1.5" />
          <circle cx="42" cy="23" r="6" fill="#0f172a" stroke="#ff2447" strokeWidth="1.5" />
          <circle cx="22" cy="23" r="2.5" fill="#ff2447" />
          <circle cx="42" cy="23" r="2.5" fill="#ff2447" />
          <polygon points="10,36 24,33 32,37 40,33 54,36 42,42 32,39 22,42" fill="#94a3b8" />
          <path d="M22 46 Q32 54 42 46 Z" fill="#facc15" />
        </svg>
      );
  }
};
