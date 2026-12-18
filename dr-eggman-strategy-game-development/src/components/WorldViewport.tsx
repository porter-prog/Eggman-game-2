import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import worldAlbedoUrl from '../assets/world_albedo.jpg';
import worldDataUrl from '../assets/world_data.png';
import { BADNIKS, LOCATIONS, LOC_MAP, RIVAL_PORTRAIT } from '../game/data';
import { getDeathEggEmeralds, getEggmobileEmeralds, getEmeraldAtLocation, getRosterPower, getTravelTurns } from '../game/engine';
import { loc } from '../game/i18n';
import type { BadnikId, GameState, LayerToggles, MapFilter, MapMode, MapMystery, PlayerUnit, RivalActor, RivalActorId } from '../game/types';
import { BadnikIcon, FlyingFortressIcon, GunCorpsBadge, PortraitSvg } from './Art';

export interface WorldViewportHandle {
  focusOn: (u: number, v: number, zoom?: number) => void;
}

interface WorldViewportProps {
  state: GameState;
  mode: MapMode;
  filter: MapFilter;
  layers: LayerToggles;
  selectedLocationId: string | null;
  dispatchUnitId: string | null;
  orbitalStrikeMode: boolean;
  warpMode: boolean;
  isTitleScreen: boolean;
  onSelectLocation: (locId: string) => void;
  onRightClickLocation: (locId: string) => void;
  onSelectUnit: (unitId: string) => void;
  onSelectRival: (rivalId: RivalActorId) => void;
}

const GLOBE_RADIUS = 1.65;
const FLAT_ASPECT = 1.635;
const FLAT_H = 3.1;
const FLAT_W = FLAT_H * FLAT_ASPECT;

const FILTER_INDEX: Record<MapFilter, number> = {
  orbital: 0,
  tactical: 1,
  emerald: 2,
  political: 3,
};

const MAX_SITES = 44;
const MAX_EMERALDS = 18;

export function uvToSphere(u: number, v: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI;
  const sinT = Math.sin(theta);
  out.set(-radius * Math.cos(phi) * sinT, radius * Math.cos(theta), radius * Math.sin(phi) * sinT);
  return out;
}

export function uvToFlat(u: number, v: number, z = 0, out = new THREE.Vector3()): THREE.Vector3 {
  out.set((u - 0.5) * FLAT_W, (0.5 - v) * FLAT_H, z);
  return out;
}

const PLANET_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  uniform sampler2D uAlbedo;
  uniform sampler2D uData;
  uniform float uTime;
  uniform float uIsFlat;
  uniform int uFilter;
  uniform int uFilterPrev;
  uniform float uFilterBlend;
  uniform float uBlackout;
  uniform vec3 uSunDir;

  // x=u, y=v (top-down), z: 0=neutral, 1=eggman, 2=gun, 3=eggman+radar
  uniform vec3 uSites[${MAX_SITES}];
  uniform vec3 uEmeraldPts[${MAX_EMERALDS}];
  uniform vec3 uEmeraldCols[${MAX_EMERALDS}];

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float wrapDist(vec2 a, vec2 b) {
    float dx = abs(a.x - b.x);
    dx = min(dx, 1.0 - dx);
    float dy = (a.y - b.y) * 0.68;
    return sqrt(dx * dx + dy * dy);
  }

  vec3 computeMode(
    int mode, vec2 uv, vec2 imgUv, vec3 rawCol,
    float sdfBroad, float land, float coastLine, float elev, float hillShade,
    float dayMask, float twilight, float spec, float clouds, float cloudShadow, float fresnel
  ) {
    float shelf = smoothstep(-0.32, 0.0, sdfBroad);
    float shallow = smoothstep(-0.08, 0.0, sdfBroad);
    float bathyRing = smoothstep(0.92, 0.99, sin(sdfBroad * 42.0 - uTime * 0.45) * 0.5 + 0.5) * (1.0 - land) * shelf;

    if (mode == 0) {
      // === ORBITAL ===
      vec3 deepSea = vec3(0.015, 0.065, 0.148);
      vec3 midSea = vec3(0.032, 0.148, 0.29);
      vec3 nearSea = vec3(0.065, 0.34, 0.465);
      vec3 sea = mix(deepSea, midSea, shelf);
      sea = mix(sea, nearSea, shallow * 0.82);
      float wave = fbm(vec2(uv.x * 38.0 + uTime * 0.06, uv.y * 22.0 - uTime * 0.04));
      sea += vec3(0.012, 0.035, 0.055) * (wave - 0.5);
      sea += vec3(0.08, 0.32, 0.42) * bathyRing * 0.18;

      float lum = dot(rawCol, vec3(0.299, 0.587, 0.114));
      vec3 satLand = mix(vec3(lum), rawCol, 1.28);
      float micro = fbm(uv * vec2(85.0, 48.0));
      satLand *= 0.88 + micro * 0.26;
      float isIce = smoothstep(0.62, 0.84, rawCol.b) * smoothstep(0.55, 0.8, lum);
      satLand = mix(satLand, vec3(0.84, 0.93, 1.0), isIce * 0.45);
      satLand *= mix(0.66, 1.24, hillShade);
      vec3 surface = mix(sea, satLand, land);
      surface = mix(surface, vec3(0.62, 0.88, 0.94), coastLine * 0.42);
      surface *= 1.0 - cloudShadow * 0.24 * dayMask;
      surface = mix(surface, vec3(0.95, 0.97, 1.0), clouds * 0.30 * (0.28 + 0.72 * dayMask));

      vec3 nightTint = mix(vec3(0.11, 0.17, 0.29), vec3(0.18, 0.24, 0.36), land);
      vec3 lit = surface * mix(nightTint, vec3(1.12, 1.08, 1.02), dayMask);
      lit += vec3(0.85, 0.36, 0.14) * twilight * 0.18;
      lit += vec3(0.85, 0.94, 1.0) * spec * (1.0 - land) * dayMask * (1.0 - clouds) * 0.42;

      float nightWeight = 1.0 - smoothstep(0.05, 0.55, dayMask);
      for (int i = 0; i < ${MAX_SITES}; i++) {
        vec3 st = uSites[i];
        if (st.z < -0.5) continue;
        float d = wrapDist(imgUv, st.xy);
        float glow = exp(-d * d * 2600.0);
        vec3 lc = (st.z > 1.5 && st.z < 2.5) ? vec3(0.32, 0.78, 1.0) : (st.z > 0.5 ? vec3(1.0, 0.28, 0.36) : vec3(1.0, 0.84, 0.44));
        lit += lc * glow * (0.32 + 1.05 * nightWeight);
      }
      lit += vec3(0.18, 0.55, 0.98) * fresnel * (1.0 - uIsFlat) * 0.46;
      return lit;
    }

    if (mode == 1) {
      // === TACTICAL / BLUE (Egg-Net Cobalt Radar + live radar coverage rings!) ===
      vec3 sea = mix(vec3(0.01, 0.035, 0.105), vec3(0.025, 0.11, 0.26), shelf);
      sea += vec3(0.06, 0.38, 0.72) * bathyRing * 0.34;
      vec3 landCol = mix(vec3(0.04, 0.18, 0.42), vec3(0.12, 0.48, 0.86), elev * 0.7 + hillShade * 0.45);
      float latLine = smoothstep(0.986, 0.998, cos(uv.y * 3.14159 * 12.0));
      float lonLine = smoothstep(0.989, 0.998, cos(uv.x * 3.14159 * 24.0));
      vec3 col = mix(sea, landCol, land) + vec3(0.15, 0.65, 1.0) * max(latLine, lonLine) * 0.14;
      col = mix(col, vec3(0.38, 0.92, 1.0), coastLine * 0.92);

      // Show actual Eggman radar coverage rings!
      float radarFill = 0.0;
      float radarEdge = 0.0;
      for (int i = 0; i < ${MAX_SITES}; i++) {
        vec3 st = uSites[i];
        if (st.z < 0.5 || (st.z > 1.5 && st.z < 2.5)) continue;
        float rad = st.z > 2.5 ? 0.12 : 0.06;
        float d = wrapDist(imgUv, st.xy);
        radarFill = max(radarFill, smoothstep(rad, rad - 0.006, d));
        radarEdge = max(radarEdge, smoothstep(0.004, 0.0, abs(d - rad)));
      }
      col = mix(col, col + vec3(0.04, 0.22, 0.18), radarFill * 0.55);
      col += vec3(0.28, 0.96, 0.82) * radarEdge * 0.75;

      float sweep = smoothstep(0.86, 1.0, fract(uv.x - uTime * 0.085)) * 0.22;
      col += vec3(0.18, 0.78, 1.0) * sweep;
      col += vec3(0.16, 0.65, 1.0) * fresnel * (1.0 - uIsFlat) * 0.58;
      return col * (0.86 + 0.18 * dayMask);
    }

    if (mode == 2) {
      // === EMERALD / MYSTERY SPECTRAL SCANNER ===
      vec3 sea = mix(vec3(0.022, 0.015, 0.06), vec3(0.05, 0.032, 0.13), shelf);
      vec3 landCol = mix(vec3(0.06, 0.055, 0.14), vec3(0.11, 0.17, 0.28), elev * 0.6 + hillShade * 0.35);
      vec3 col = mix(sea, landCol, land);
      col = mix(col, vec3(0.22, 0.82, 0.68), coastLine * 0.55);

      float flux = fbm(vec2(uv.x * 16.0 + uTime * 0.12, uv.y * 12.0 - uTime * 0.09));
      float fluxWave = smoothstep(0.93, 0.995, sin(flux * 28.0 - uTime * 1.4) * 0.5 + 0.5);
      col += vec3(0.14, 0.85, 0.68) * fluxWave * 0.22;

      for (int i = 0; i < ${MAX_EMERALDS}; i++) {
        vec3 ep = uEmeraldPts[i];
        if (ep.z < 0.5) continue;
        float d = wrapDist(imgUv, ep.xy);
        float core = exp(-d * d * 1200.0);
        float ring = smoothstep(0.012, 0.0, abs(fract(d * 9.0 - uTime * 0.55) - 0.5)) * exp(-d * 6.5);
        col += uEmeraldCols[i] * (core * 1.35 + ring * 0.95);
      }
      col += vec3(0.18, 0.95, 0.68) * fresnel * (1.0 - uIsFlat) * 0.55;
      return col;
    }

    // === POLITICAL / CONTROL (mode == 3) ===
    vec3 sea = mix(vec3(0.022, 0.042, 0.075), vec3(0.04, 0.088, 0.145), shelf);
    sea += vec3(0.15, 0.32, 0.48) * bathyRing * 0.22;

    float minD = 9.0; float secD = 9.0;
    float bestFac = 0.0; float secFac = 0.0;
    for (int i = 0; i < ${MAX_SITES}; i++) {
      vec3 st = uSites[i];
      if (st.z < -0.5) continue;
      float d = wrapDist(imgUv, st.xy);
      float f = (st.z > 2.5) ? 1.0 : st.z;
      if (d < minD) { secD = minD; secFac = bestFac; minD = d; bestFac = f; }
      else if (d < secD) { secD = d; secFac = f; }
    }
    vec3 facCol = vec3(0.10, 0.40, 0.32);
    vec3 borderCol = vec3(0.28, 0.85, 0.66);
    if (bestFac > 0.5 && bestFac < 1.5) {
      facCol = vec3(0.70, 0.09, 0.20);
      borderCol = vec3(1.0, 0.36, 0.48);
    } else if (bestFac > 1.5) {
      facCol = vec3(0.10, 0.38, 0.74);
      borderCol = vec3(0.38, 0.78, 1.0);
    }
    float diffFac = abs(bestFac - secFac) > 0.25 ? 1.0 : 0.0;
    float border = smoothstep(0.008, 0.001, secD - minD) * land;
    float hatch = step(0.55, fract((uv.x * 180.0 + uv.y * 100.0))) * (bestFac > 0.5 && bestFac < 1.5 ? 0.14 : 0.0);
    vec3 landPol = facCol * (0.72 + hillShade * 0.46) + hatch * vec3(1.0, 0.25, 0.38);
    landPol = mix(landPol, mix(vec3(0.85), borderCol, diffFac), border * (diffFac > 0.5 ? 0.95 : 0.25));
    vec3 col = mix(sea, landPol, land);
    col = mix(col, borderCol, coastLine * 0.78);
    col += vec3(0.38, 0.55, 0.78) * fresnel * (1.0 - uIsFlat) * 0.35;
    return col;
  }

  void main() {
    vec2 imgUv = vec2(vUv.x, 1.0 - vUv.y);
    vec3 rawCol = texture2D(uAlbedo, vUv).rgb;
    vec3 d = texture2D(uData, vUv).rgb;

    float sdfCoast = d.r - 0.502;
    float sdfBroad = d.g - 0.5;
    float elev = d.b;

    float fw = max(fwidth(sdfCoast) * 1.15, 0.012);
    float land = smoothstep(-fw, fw, sdfCoast);
    float coastLine = smoothstep(fw * 2.8 + 0.014, 0.0, abs(sdfCoast));

    vec2 texel = vec2(1.0 / 1024.0, 1.0 / 512.0) * 1.5;
    float hL = texture2D(uData, vUv - vec2(texel.x, 0.0)).b;
    float hR = texture2D(uData, vUv + vec2(texel.x, 0.0)).b;
    float hD = texture2D(uData, vUv - vec2(0.0, texel.y)).b;
    float hU = texture2D(uData, vUv + vec2(0.0, texel.y)).b;
    float nX = fbm(vUv * vec2(110.0, 58.0)) - fbm((vUv + vec2(0.004, 0.0)) * vec2(110.0, 58.0));
    float nY = fbm(vUv * vec2(110.0, 58.0)) - fbm((vUv + vec2(0.0, 0.006)) * vec2(110.0, 58.0));
    vec3 slopeN = normalize(vec3((hL - hR) * 4.5 + nX * 1.4, (hD - hU) * 4.5 + nY * 1.4, 0.45));
    float hillShade = clamp(dot(slopeN, normalize(vec3(0.65, 0.55, 0.72))) * 0.75 + 0.25, 0.0, 1.0);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndl = uIsFlat > 0.5
      ? (0.72 + 0.28 * sin((imgUv.x - 0.18 - uTime * 0.008) * 6.28318))
      : dot(N, uSunDir);
    float dayMask = smoothstep(-0.22, 0.38, ndl);
    float twilight = smoothstep(-0.26, 0.04, ndl) * (1.0 - smoothstep(0.04, 0.30, ndl));
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 38.0) * (1.0 - uIsFlat * 0.85);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.1);

    float c1 = fbm(vec2(vUv.x * 11.0 + uTime * 0.008, vUv.y * 6.0));
    float c2 = fbm(vec2(vUv.x * 23.0 - uTime * 0.005, vUv.y * 13.0 + c1 * 0.8));
    float clouds = smoothstep(0.58, 0.82, c1 * 0.65 + c2 * 0.45);
    float cs1 = fbm(vec2((vUv.x - 0.006) * 11.0 + uTime * 0.008, (vUv.y + 0.006) * 6.0));
    float cloudShadow = smoothstep(0.58, 0.82, cs1 * 0.65 + c2 * 0.45);

    vec3 colCur = computeMode(uFilter, vUv, imgUv, rawCol, sdfBroad, land, coastLine, elev, hillShade, dayMask, twilight, spec, clouds, cloudShadow, fresnel);
    vec3 col = colCur;
    if (uFilterBlend < 0.999) {
      vec3 colPrev = computeMode(uFilterPrev, vUv, imgUv, rawCol, sdfBroad, land, coastLine, elev, hillShade, dayMask, twilight, spec, clouds, cloudShadow, fresnel);
      col = mix(colPrev, colCur, smoothstep(0.0, 1.0, uFilterBlend));
    }

    if (uBlackout > 0.01) {
      float flick = 0.65 + 0.35 * sin(uTime * 19.0) * cos(uTime * 7.3);
      vec3 deadCol = vec3(0.012, 0.016, 0.028) + vec3(0.03, 0.015, 0.02) * land + vec3(0.48, 0.04, 0.1) * coastLine * flick;
      col = mix(col, deadCol, uBlackout * 0.92);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ATMOS_VERT = /* glsl */ `
  varying vec3 vNormal; varying vec3 vViewPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const ATMOS_FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vNormal; varying vec3 vViewPos;
  uniform vec3 uColor; uniform float uIntensity;
  void main() {
    float viewDot = dot(normalize(vNormal), normalize(vViewPos));
    float rim = pow(clamp(0.68 - viewDot, 0.0, 1.0), 3.0);
    gl_FragColor = vec4(uColor, rim * uIntensity);
  }
`;

const CLOUD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const CLOUD_FRAG = /* glsl */ `
  precision mediump float;
  varying vec2 vUv; uniform float uTime; uniform float uOpacity;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.08; a *= 0.5; } return v; }
  void main() {
    if (uOpacity < 0.01) discard;
    float n1 = fbm(vec2(vUv.x * 10.0 + uTime * 0.012, vUv.y * 5.5));
    float n2 = fbm(vec2(vUv.x * 22.0 - uTime * 0.008, vUv.y * 12.0 + n1));
    float c = smoothstep(0.62, 0.86, n1 * 0.6 + n2 * 0.48);
    float poleFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    gl_FragColor = vec4(0.95, 0.98, 1.0, c * poleFade * uOpacity);
  }
`;

export const WorldViewport = React.forwardRef<WorldViewportHandle, WorldViewportProps>(
  (
    {
      state,
      mode,
      filter,
      layers,
      selectedLocationId,
      dispatchUnitId,
      orbitalStrikeMode,
      warpMode,
      isTitleScreen,
      onSelectLocation,
      onRightClickLocation,
      onSelectUnit,
      onSelectRival,
    },
    ref,
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const unitPinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const rivalPinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const mysteryPinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const flatSvgRef = useRef<SVGSVGElement | null>(null);
    /** Stores latest projected screen positions of visible locations for generous nearest-pin click fallback */
    const visibleScreenPts = useRef<{ id: string; x: number; y: number }[]>([]);

    const [hoveredLocId, setHoveredLocId] = useState<string | null>(null);
    const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const [texturesReady, setTexturesReady] = useState(false);

    const stateRef = useRef(state); stateRef.current = state;
    const modeRef = useRef(mode); modeRef.current = mode;
    const layersRef = useRef(layers); layersRef.current = layers;
    const isTitleRef = useRef(isTitleScreen); isTitleRef.current = isTitleScreen;
    const hoveredRef = useRef<string | null>(null); hoveredRef.current = hoveredLocId;
    const dispatchRef = useRef<string | null>(null); dispatchRef.current = dispatchUnitId;
    const selectLocRef = useRef(onSelectLocation); selectLocRef.current = onSelectLocation;

    const camCtrl = useRef({
      yaw: 0.74 * Math.PI * 2,
      pitch: (0.5 - 0.42) * Math.PI,
      dist: 4.05,
      targetYaw: 0.74 * Math.PI * 2,
      targetPitch: (0.5 - 0.42) * Math.PI,
      targetDist: 4.05,
      velYaw: 0,
      velPitch: 0,
      panX: 0.9,
      panY: 0.2,
      zoom2D: 1.25,
      targetPanX: 0.9,
      targetPanY: 0.2,
      targetZoom2D: 1.25,
      dragging: false,
      dragDist: 0,
      lastX: 0,
      lastY: 0,
    });

    const filterRef = useRef<{ cur: number; prev: number; blend: number }>({
      cur: FILTER_INDEX[filter],
      prev: FILTER_INDEX[filter],
      blend: 1,
    });
    useEffect(() => {
      const nextIdx = FILTER_INDEX[filter];
      if (nextIdx !== filterRef.current.cur) {
        filterRef.current = { cur: nextIdx, prev: filterRef.current.cur, blend: 0 };
      }
    }, [filter]);

    useImperativeHandle(ref, () => ({
      focusOn(u: number, v: number, zoom?: number) {
        const c = camCtrl.current;
        const desiredYaw = u * Math.PI * 2;
        let diff = ((desiredYaw - c.targetYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        c.targetYaw += diff;
        c.targetPitch = Math.max(-1.28, Math.min(1.28, (0.5 - v) * Math.PI));
        if (zoom !== undefined) c.targetDist = zoom;
        else c.targetDist = Math.min(c.targetDist, 3.6);
        c.velYaw = 0; c.velPitch = 0;
        c.targetPanX = (u - 0.5) * FLAT_W;
        c.targetPanY = (0.5 - v) * FLAT_H;
        c.targetZoom2D = Math.max(c.targetZoom2D, 1.55);
      },
    }));

    useEffect(() => {
      if (state.blackout.active) {
        const de = LOC_MAP.death_egg;
        const c = camCtrl.current;
        const desiredYaw = de.u * Math.PI * 2 + 0.18;
        let diff = ((desiredYaw - c.targetYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        c.targetYaw += diff;
        c.targetPitch = (0.5 - de.v) * Math.PI - 0.04;
        c.targetDist = 3.15;
      }
    }, [state.blackout.active]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x04070e, 1);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);

      // Starfield
      const starCount = 2400;
      const starPos = new Float32Array(starCount * 3);
      const starCol = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const r = 18 + Math.random() * 28;
        const th = Math.acos(2 * Math.random() - 1);
        const ph = Math.random() * Math.PI * 2;
        starPos[i * 3] = r * Math.sin(th) * Math.cos(ph);
        starPos[i * 3 + 1] = r * Math.cos(th);
        starPos[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
        const tint = Math.random();
        const b = 0.55 + Math.random() * 0.45;
        starCol[i * 3] = (tint > 0.85 ? 1.0 : tint < 0.25 ? 0.72 : 0.92) * b;
        starCol[i * 3 + 1] = (tint > 0.85 ? 0.84 : tint < 0.25 ? 0.86 : 0.95) * b;
        starCol[i * 3 + 2] = (tint > 0.85 ? 0.72 : 1.0) * b;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.095, vertexColors: true, transparent: true, opacity: 0.9 }));
      scene.add(stars);

      const loader = new THREE.TextureLoader();
      let loaded = 0;
      const onTexLoad = () => { if (++loaded >= 2) setTexturesReady(true); };
      const albedoTex = loader.load(worldAlbedoUrl, onTexLoad);
      albedoTex.colorSpace = THREE.NoColorSpace;
      albedoTex.wrapS = THREE.RepeatWrapping; albedoTex.wrapT = THREE.ClampToEdgeWrapping;
      albedoTex.minFilter = THREE.LinearMipmapLinearFilter; albedoTex.magFilter = THREE.LinearFilter;
      albedoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const dataTex = loader.load(worldDataUrl, onTexLoad);
      dataTex.colorSpace = THREE.NoColorSpace;
      dataTex.wrapS = THREE.RepeatWrapping; dataTex.wrapT = THREE.ClampToEdgeWrapping;
      dataTex.minFilter = THREE.LinearMipmapLinearFilter; dataTex.magFilter = THREE.LinearFilter;
      dataTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const sitesArr = Array.from({ length: MAX_SITES }, () => new THREE.Vector3(0, 0, -1));
      const emPtsArr = Array.from({ length: MAX_EMERALDS }, () => new THREE.Vector3(0, 0, 0));
      const emColsArr = Array.from({ length: MAX_EMERALDS }, () => new THREE.Vector3(0.1, 0.9, 0.5));

      const uniforms = {
        uAlbedo: { value: albedoTex },
        uData: { value: dataTex },
        uTime: { value: 0 },
        uIsFlat: { value: 0 },
        uFilter: { value: 0 },
        uFilterPrev: { value: 0 },
        uFilterBlend: { value: 1 },
        uBlackout: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() },
        uSites: { value: sitesArr },
        uEmeraldPts: { value: emPtsArr },
        uEmeraldCols: { value: emColsArr },
      };

      const planetMat = new THREE.ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, uniforms });

      const globeGroup = new THREE.Group();
      scene.add(globeGroup);
      globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 96, 64), planetMat));

      const cloudMat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.22 } },
        transparent: true, depthWrite: false,
      });
      globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.016, 64, 48), cloudMat));

      const atmosMat = new THREE.ShaderMaterial({
        vertexShader: ATMOS_VERT, fragmentShader: ATMOS_FRAG,
        uniforms: { uColor: { value: new THREE.Vector3(0.22, 0.68, 1.0) }, uIntensity: { value: 1.05 } },
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      });
      globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.135, 64, 48), atmosMat));

      const eqRing = new THREE.Mesh(
        new THREE.RingGeometry(GLOBE_RADIUS * 1.24, GLOBE_RADIUS * 1.246, 128),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
      );
      eqRing.rotation.x = Math.PI / 2;
      globeGroup.add(eqRing);

      const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
      dirLight.position.set(5, 4, -5);
      scene.add(dirLight, new THREE.AmbientLight(0x5577aa, 0.85));

      const makeTether = (u: number, v: number, alt: number, color: number) => {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([uvToSphere(u, v, GLOBE_RADIUS * 1.002), uvToSphere(u, v, GLOBE_RADIUS * (1 + alt))]),
          new THREE.LineDashedMaterial({ color, dashSize: 0.035, gapSize: 0.025, transparent: true, opacity: 0.55 }),
        );
        line.computeLineDistances();
        return line;
      };

      // 3D Death Egg
      const deGroup = new THREE.Group();
      const deCoreMat = new THREE.MeshStandardMaterial({ color: 0x5d6b80, metalness: 0.72, roughness: 0.34 });
      deGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 28, 22), deCoreMat));
      const deTrench = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.009, 10, 32), new THREE.MeshBasicMaterial({ color: 0x0b0f17 }));
      deTrench.rotation.x = Math.PI / 2; deGroup.add(deTrench);
      const deEyeMat = new THREE.MeshBasicMaterial({ color: 0xff2447 });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), deEyeMat); eyeL.position.set(-0.032, 0.025, 0.075);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.032; deGroup.add(eyeL, eyeR);
      const deHalo1 = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.004, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff2447, transparent: true, opacity: 0.72 }));
      deHalo1.rotation.x = 0.55;
      const deHalo2 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.0035, 8, 40), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 }));
      deHalo2.rotation.y = 0.9; deGroup.add(deHalo1, deHalo2);
      const deGemMeshes: THREE.Mesh[] = Array.from({ length: 7 }, () => {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), new THREE.MeshBasicMaterial({ color: 0x19e67b }));
        m.visible = false; deGroup.add(m); return m;
      });
      const deSpark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.128, 0), new THREE.MeshBasicMaterial({ color: 0xff6a00, wireframe: true, transparent: true, opacity: 0 }));
      deGroup.add(deSpark);
      deGroup.position.copy(uvToSphere(LOC_MAP.death_egg.u, LOC_MAP.death_egg.v, GLOBE_RADIUS * (1 + LOC_MAP.death_egg.altitude)));
      deGroup.lookAt(0, 0, 0); deGroup.rotateY(Math.PI);
      globeGroup.add(deGroup);
      const deTether = makeTether(LOC_MAP.death_egg.u, LOC_MAP.death_egg.v, LOC_MAP.death_egg.altitude, 0xff2447);
      globeGroup.add(deTether);

      // 3D ARK
      const arkGroup = new THREE.Group();
      arkGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 20, 16, 0, Math.PI * 1.45), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 })));
      const arkCore = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      arkCore.rotation.z = Math.PI / 2; arkGroup.add(arkCore);
      arkGroup.position.copy(uvToSphere(LOC_MAP.ark.u, LOC_MAP.ark.v, GLOBE_RADIUS * (1 + LOC_MAP.ark.altitude)));
      globeGroup.add(arkGroup, makeTether(LOC_MAP.ark.u, LOC_MAP.ark.v, LOC_MAP.ark.altitude, 0x38bdf8));

      // 3D Angel Island
      const aiGroup = new THREE.Group();
      const aiRock = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.085, 7), new THREE.MeshStandardMaterial({ color: 0x6b5b4e, roughness: 0.85 }));
      aiRock.rotation.x = Math.PI;
      const aiTop = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.02, 7), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
      aiTop.position.y = 0.045;
      const aiGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: 0x22ff99 }));
      aiGem.position.y = 0.078; aiGroup.add(aiRock, aiTop, aiGem);
      const aiPos = uvToSphere(LOC_MAP.angel_island.u, LOC_MAP.angel_island.v, GLOBE_RADIUS * (1 + LOC_MAP.angel_island.altitude));
      aiGroup.position.copy(aiPos);
      aiGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aiPos.clone().normalize());
      globeGroup.add(aiGroup, makeTether(LOC_MAP.angel_island.u, LOC_MAP.angel_island.v, LOC_MAP.angel_island.altitude, 0x22ff99));

      const arcsGroup = new THREE.Group(); globeGroup.add(arcsGroup);
      const previewArcGeo = new THREE.BufferGeometry();
      const previewArcLine = new THREE.Line(previewArcGeo, new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 }));
      previewArcLine.visible = false; globeGroup.add(previewArcLine);
      const pillarsGroup = new THREE.Group(); globeGroup.add(pillarsGroup);

      // 2D Flat Map
      const flatGroup = new THREE.Group(); scene.add(flatGroup);
      flatGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(FLAT_W, FLAT_H, 1, 1), planetMat));
      flatGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-FLAT_W / 2, -FLAT_H / 2, 0.005),
          new THREE.Vector3(FLAT_W / 2, -FLAT_H / 2, 0.005),
          new THREE.Vector3(FLAT_W / 2, FLAT_H / 2, 0.005),
          new THREE.Vector3(-FLAT_W / 2, FLAT_H / 2, 0.005),
          new THREE.Vector3(-FLAT_W / 2, -FLAT_H / 2, 0.005),
        ]),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3 }),
      ));

      const handleResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      const dom = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        const c = camCtrl.current;
        c.dragging = true;
        c.dragDist = 0;
        c.lastX = e.clientX;
        c.lastY = e.clientY;
        dom.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        const c = camCtrl.current;
        if (!c.dragging) return;
        const dx = e.clientX - c.lastX;
        const dy = e.clientY - c.lastY;
        c.dragDist += Math.hypot(dx, dy);
        c.lastX = e.clientX;
        c.lastY = e.clientY;
        if (modeRef.current === 'globe') {
          const sens = 0.0052 * (c.dist / 4.2);
          c.targetYaw -= dx * sens;
          c.targetPitch = Math.max(-1.32, Math.min(1.32, c.targetPitch + dy * sens));
          c.velYaw = -dx * sens * 0.24;
          c.velPitch = dy * sens * 0.24;
        } else {
          const sens = 0.0056 / c.zoom2D;
          c.targetPanX -= dx * sens;
          c.targetPanY += dy * sens;
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        const c = camCtrl.current;
        const wasClick = c.dragging && c.dragDist < 10;
        c.dragging = false;
        try { dom.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
        // Generous nearest-pin click fallback if user clicked near a marker on canvas!
        if (wasClick && !isTitleRef.current && !stateRef.current.blackout.active) {
          const rect = dom.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          let bestId: string | null = null;
          let bestD = 30;
          for (const pt of visibleScreenPts.current) {
            const d = Math.hypot(pt.x - cx, pt.y - cy);
            if (d < bestD) { bestD = d; bestId = pt.id; }
          }
          if (bestId) selectLocRef.current(bestId);
        }
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const c = camCtrl.current;
        if (modeRef.current === 'globe') c.targetDist = Math.max(2.3, Math.min(6.4, c.targetDist + e.deltaY * 0.0028));
        else c.targetZoom2D = Math.max(0.88, Math.min(3.6, c.targetZoom2D * (1 - e.deltaY * 0.0011)));
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });

      const tmpV = new THREE.Vector3();
      const tmpV2 = new THREE.Vector3();
      const tmpCamDir = new THREE.Vector3();
      const clock = new THREE.Clock();
      let lastArcSig = '';
      let lastPillarSig = '';
      let rafId = 0;

      const rebuild3DArcs = (gs: GameState, showArcs: boolean) => {
        while (arcsGroup.children.length > 0) {
          const ch = arcsGroup.children.pop()!;
          if ((ch as THREE.Line).geometry) (ch as THREE.Line).geometry.dispose();
        }
        if (!showArcs) return;
        const addArc = (fromId: string, toId: string, color: number, progress: number) => {
          const a = LOC_MAP[fromId]; const b = LOC_MAP[toId];
          if (!a || !b) return;
          const p0 = uvToSphere(a.u, a.v, GLOBE_RADIUS * (1 + a.altitude));
          const p1 = uvToSphere(b.u, b.v, GLOBE_RADIUS * (1 + b.altitude));
          const mid = p0.clone().add(p1).normalize().multiplyScalar(Math.max(p0.length(), p1.length()) + 0.16 + p0.distanceTo(p1) * 0.18);
          const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
          arcsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(36)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 })));
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), new THREE.MeshBasicMaterial({ color }));
          dot.position.copy(curve.getPoint(Math.max(0.08, Math.min(0.92, progress))));
          arcsGroup.add(dot);
        };
        for (const u of gs.units) {
          if (u.targetLocationId && u.fromLocationId) {
            const prog = u.totalTravel > 0 ? (u.totalTravel - u.eta + 0.35) / u.totalTravel : 0.5;
            addArc(u.fromLocationId, u.targetLocationId, u.kind === 'eggman' ? 0xfacc15 : u.kind === 'metal_sonic' ? 0x38bdf8 : u.kind === 'sage' ? 0xe879f9 : 0xff2447, prog);
          }
        }
        for (const r of Object.values(gs.rivals)) {
          if (r.active && r.spotted && r.targetLocationId && r.fromLocationId) {
            const prog = r.totalTravel > 0 ? (r.totalTravel - r.eta + 0.35) / r.totalTravel : 0.5;
            const col = r.faction === 'gun' ? 0x2b9cff : r.faction === 'shadow' ? 0xe11d48 : r.faction === 'mercenary' ? 0xe879f9 : r.faction === 'chaotix' ? 0x22c55e : 0x22d3ee;
            addArc(r.fromLocationId, r.targetLocationId, col, prog);
          }
        }
      };

      const rebuild3DPillars = (gs: GameState) => {
        while (pillarsGroup.children.length > 0) {
          const ch = pillarsGroup.children.pop()!;
          ch.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
        }
        const now = Date.now();
        for (const p of gs.pillars) {
          if (now - p.createdAt > p.durationMs) continue;
          const g = new THREE.Group();
          const origin = uvToSphere(p.u, p.v, GLOBE_RADIUS * (1 + p.altitude));
          const beamH = 1.95;
          const core = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.052, beamH, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
          );
          core.position.y = beamH / 2;
          const outer = new THREE.Mesh(
            new THREE.CylinderGeometry(0.072, 0.14, beamH, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
          );
          outer.position.y = beamH / 2;
          g.add(core, outer);
          g.position.copy(origin);
          g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), origin.clone().normalize());
          g.userData = { createdAt: p.createdAt, durationMs: p.durationMs };
          pillarsGroup.add(g);
        }
      };

      const project = (pt: THREE.Vector3, w: number, h: number) => {
        tmpV2.copy(pt).project(camera);
        return { x: (tmpV2.x * 0.5 + 0.5) * w, y: (-tmpV2.y * 0.5 + 0.5) * h };
      };

      const atmosColors = [
        new THREE.Vector3(0.22, 0.68, 1.0),
        new THREE.Vector3(0.14, 0.62, 1.0),
        new THREE.Vector3(0.12, 0.94, 0.62),
        new THREE.Vector3(0.45, 0.58, 0.72),
      ];
      const blackoutAtmos = new THREE.Vector3(0.65, 0.06, 0.14);
      const tmpRgb = { r: 0, g: 0, b: 0 };
      const tmpCol = new THREE.Color();

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();
        const gs = stateRef.current;
        const isFlat = modeRef.current === 'flat';
        const c = camCtrl.current;

        uniforms.uTime.value = elapsed;
        uniforms.uIsFlat.value = isFlat ? 1.0 : 0.0;
        uniforms.uBlackout.value += ((gs.blackout.active ? 1.0 : 0.0) - uniforms.uBlackout.value) * Math.min(1, dt * 4.5);

        if (filterRef.current.blend < 1) filterRef.current.blend = Math.min(1, filterRef.current.blend + dt * 3.8);
        uniforms.uFilter.value = filterRef.current.cur;
        uniforms.uFilterPrev.value = filterRef.current.prev;
        uniforms.uFilterBlend.value = filterRef.current.blend;

        atmosMat.uniforms.uColor.value.lerp(gs.blackout.active ? blackoutAtmos : atmosColors[filterRef.current.cur], Math.min(1, dt * 4));
        atmosMat.uniforms.uIntensity.value = gs.blackout.active ? 0.5 : isFlat ? 0 : 1.1;
        cloudMat.uniforms.uTime.value = elapsed;
        cloudMat.uniforms.uOpacity.value += ((!gs.blackout.active && !isFlat && filterRef.current.cur === 0 ? 0.22 : 0) - cloudMat.uniforms.uOpacity.value) * Math.min(1, dt * 4);

        for (let i = 0; i < MAX_SITES; i++) {
          const def = LOCATIONS[i];
          if (!def || def.kind === 'orbit') { sitesArr[i].set(0, 0, -1); continue; }
          const ls = gs.locations[def.id];
          const code = ls.faction === 'eggman' ? (ls.buildings.includes('radar') ? 3.0 : 1.0) : ls.faction === 'gun' ? 2.0 : 0.0;
          sitesArr[i].set(def.u, def.v, code);
        }

        // Scanner filter shows known Emeralds + active Mystery leads (in glowing emerald/cyan!)
        let emSlot = 0;
        for (const em of Object.values(gs.emeralds)) {
          if (emSlot >= MAX_EMERALDS) break;
          if (!em.knownToEggman) continue;
          let locId = em.suspectedLocationId;
          if (em.holder.type === 'deathegg') locId = 'death_egg';
          else if (em.holder.type === 'location' || em.holder.type === 'gun_vault' || em.holder.type === 'mystery') locId = em.holder.locationId;
          else if (em.holder.type === 'eggmobile') locId = gs.units.find((u) => u.kind === 'eggman')?.locationId ?? 'metropolis';
          else if (em.holder.type === 'rival') locId = gs.rivals[em.holder.actorId]?.spotted ? gs.rivals[em.holder.actorId].locationId : locId;
          const ld = locId ? LOC_MAP[locId] : null;
          if (!ld) continue;
          emPtsArr[emSlot].set(ld.u, ld.v, 1.0);
          tmpCol.set(em.color).getRGB(tmpRgb, THREE.SRGBColorSpace);
          emColsArr[emSlot].set(tmpRgb.r, tmpRgb.g, tmpRgb.b);
          emSlot++;
        }
        if (gs.discoveredSolEmeralds) {
          for (const se of Object.values(gs.solEmeralds ?? {})) {
            if (emSlot >= MAX_EMERALDS) break;
            if (se.holder.type === 'sol_dimension') continue;
            let locId: string | null = null;
            if (se.holder.type === 'deathegg') locId = 'death_egg';
            else if (se.holder.type === 'eggmobile') locId = gs.units.find((u) => u.kind === 'eggman')?.locationId ?? 'metropolis';
            else if (se.holder.type === 'location' || se.holder.type === 'mystery') locId = se.holder.locationId;
            else if (se.holder.type === 'rival') locId = gs.rivals[se.holder.actorId]?.spotted ? gs.rivals[se.holder.actorId].locationId : null;
            const ld = locId ? LOC_MAP[locId] : null;
            if (!ld) continue;
            emPtsArr[emSlot].set(ld.u, ld.v, 1.0);
            tmpCol.set(se.color).getRGB(tmpRgb, THREE.SRGBColorSpace);
            emColsArr[emSlot].set(tmpRgb.r, tmpRgb.g, tmpRgb.b);
            emSlot++;
          }
        }
        for (const m of gs.mysteries) {
          if (emSlot >= MAX_EMERALDS || m.resolved) break;
          const ld = LOC_MAP[m.locationId];
          if (!ld) continue;
          emPtsArr[emSlot].set(ld.u, ld.v, 1.0);
          tmpCol.set(m.accent ?? '#22d3ee').getRGB(tmpRgb, THREE.SRGBColorSpace);
          emColsArr[emSlot].set(tmpRgb.r, tmpRgb.g, tmpRgb.b);
          emSlot++;
        }
        for (let i = emSlot; i < MAX_EMERALDS; i++) emPtsArr[i].set(0, 0, 0);

        globeGroup.visible = !isFlat;
        flatGroup.visible = isFlat;
        stars.rotation.y = elapsed * 0.008;

        const phase = gs.deathEgg.phase;
        deGroup.scale.setScalar(0.85 + phase * 0.12);
        deHalo1.rotation.z = elapsed * (0.6 + phase * 0.15);
        deHalo2.rotation.x = -elapsed * (0.45 + phase * 0.1);
        deHalo2.visible = phase >= 2 && !gs.blackout.active;
        deHalo1.visible = !gs.blackout.active;
        deTether.visible = layersRef.current.orbit;
        deCoreMat.color.setHex(gs.blackout.active ? 0x161922 : phase >= 5 ? 0x8b9ab0 : 0x5d6b80);
        deEyeMat.color.setHex(gs.blackout.active ? 0x26060b : 0xff2447);
        (deSpark.material as THREE.MeshBasicMaterial).opacity = gs.blackout.active ? (Math.sin(elapsed * 28) > 0.35 ? 0.85 : 0.1) : 0;
        deSpark.rotation.y = elapsed * 4;

        const vaulted = getDeathEggEmeralds(gs);
        for (let i = 0; i < 7; i++) {
          const gm = deGemMeshes[i]; const em = vaulted[i];
          if (!em || gs.blackout.active) { gm.visible = false; continue; }
          gm.visible = true;
          (gm.material as THREE.MeshBasicMaterial).color.set(em.color);
          const ang = elapsed * 1.15 + (i / vaulted.length) * Math.PI * 2;
          gm.position.set(Math.cos(ang) * 0.19, Math.sin(ang * 1.7) * 0.045, Math.sin(ang) * 0.19);
          gm.rotation.y = elapsed * 2.4;
        }
        arkGroup.rotation.y = elapsed * 0.25;
        aiGem.visible = gs.masterEmerald?.holder.type === 'angel_island';
        aiGem.rotation.y = elapsed * 1.4;

        // Live golden hover preview arc
        const dUid = dispatchRef.current; const hLid = hoveredRef.current;
        if (!isFlat && dUid && hLid && !gs.blackout.active) {
          const du = gs.units.find((u) => u.id === dUid);
          const fd = du ? LOC_MAP[du.locationId] : null;
          const td = LOC_MAP[hLid];
          if (fd && td && fd.id !== td.id) {
            const p0 = uvToSphere(fd.u, fd.v, GLOBE_RADIUS * (1 + fd.altitude));
            const p1 = uvToSphere(td.u, td.v, GLOBE_RADIUS * (1 + td.altitude));
            const mid = p0.clone().add(p1).normalize().multiplyScalar(Math.max(p0.length(), p1.length()) + 0.18 + p0.distanceTo(p1) * 0.2);
            previewArcGeo.setFromPoints(new THREE.QuadraticBezierCurve3(p0, mid, p1).getPoints(32));
            previewArcLine.visible = true;
          } else previewArcLine.visible = false;
        } else previewArcLine.visible = false;

        const arcSig =
          `${layersRef.current.arcs}|` +
          gs.units.map((u) => `${u.id}:${u.fromLocationId}->${u.targetLocationId}:${u.eta}`).join(',') + '|' +
          Object.values(gs.rivals).filter((r) => r.active && r.spotted && r.targetLocationId).map((r) => `${r.id}:${r.fromLocationId}->${r.targetLocationId}:${r.eta}`).join(',');
        if (arcSig !== lastArcSig) { lastArcSig = arcSig; rebuild3DArcs(gs, layersRef.current.arcs && !gs.blackout.active); }

        const now = Date.now();
        const pSig = gs.pillars.filter((p) => now - p.createdAt < p.durationMs).map((p) => p.id).join(',');
        if (pSig !== lastPillarSig) { lastPillarSig = pSig; rebuild3DPillars(gs); }
        for (const ch of pillarsGroup.children) {
          const age = (now - ch.userData.createdAt) / ch.userData.durationMs;
          const fade = age < 0.08 ? age / 0.08 : age > 0.7 ? (1 - age) / 0.3 : 1;
          const pulse = 1 + Math.sin(elapsed * 10) * 0.12;
          ch.scale.set(pulse * fade, 1, pulse * fade);
        }

        if (!isFlat) {
          if (isTitleRef.current) {
            c.targetYaw += dt * 0.11; c.targetPitch = 0.22 + Math.sin(elapsed * 0.22) * 0.1; c.targetDist = 3.9;
          } else if (!c.dragging) {
            c.targetYaw += c.velYaw; c.targetPitch = Math.max(-1.32, Math.min(1.32, c.targetPitch + c.velPitch));
            c.velYaw *= 0.88; c.velPitch *= 0.88;
          }
          const k = Math.min(1, dt * 8.5);
          c.yaw += (c.targetYaw - c.yaw) * k; c.pitch += (c.targetPitch - c.pitch) * k; c.dist += (c.targetDist - c.dist) * k;
          const cosP = Math.cos(c.pitch);
          camera.position.set(-c.dist * Math.cos(c.yaw) * cosP, c.dist * Math.sin(c.pitch), c.dist * Math.sin(c.yaw) * cosP);
          camera.lookAt(0, 0, 0);
          tmpCamDir.copy(camera.position).normalize();
          const side = new THREE.Vector3(-tmpCamDir.z, 0.35, tmpCamDir.x).normalize();
          uniforms.uSunDir.value.copy(tmpCamDir).multiplyScalar(0.72).addScaledVector(side, 0.55).normalize();
          dirLight.position.copy(uniforms.uSunDir.value).multiplyScalar(8);
        } else {
          const maxPanX = FLAT_W * 0.46 * (1 - 0.5 / c.targetZoom2D);
          const maxPanY = FLAT_H * 0.46 * (1 - 0.5 / c.targetZoom2D);
          c.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, c.targetPanX));
          c.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, c.targetPanY));
          const k = Math.min(1, dt * 10);
          c.panX += (c.targetPanX - c.panX) * k; c.panY += (c.targetPanY - c.panY) * k; c.zoom2D += (c.targetZoom2D - c.zoom2D) * k;
          camera.position.set(c.panX, c.panY, 4.65 / c.zoom2D);
          camera.lookAt(c.panX, c.panY, 0);
        }

        renderer.render(scene, camera);

        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const camNorm = tmpCamDir.copy(camera.position).normalize();
        const hideAll = isTitleRef.current;
        const pts: { id: string; x: number; y: number }[] = [];

        const placeEl = (el: HTMLElement | null | undefined, u: number, v: number, alt: number, ox = 0, oy = 0, vis = true, trackLocId?: string) => {
          if (!el) return;
          if (!vis || hideAll) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; return; }
          if (!isFlat) {
            uvToSphere(u, v, GLOBE_RADIUS * (1 + alt), tmpV);
            const dot = tmpV.clone().normalize().dot(camNorm);
            const minDot = alt > 0.05 ? -0.18 : 0.05;
            if (dot < minDot) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; return; }
            const fade = Math.min(1, (dot - minDot) / 0.22);
            const sc = project(tmpV, w, h);
            el.style.transform = `translate3d(${sc.x + ox}px, ${sc.y + oy}px, 0) translate(-50%, -50%)`;
            el.style.opacity = fade.toFixed(3);
            el.style.pointerEvents = fade > 0.25 ? 'auto' : 'none';
            if (trackLocId && fade > 0.3) pts.push({ id: trackLocId, x: sc.x, y: sc.y });
          } else {
            uvToFlat(u, v, 0.02 + alt * 0.25, tmpV);
            const sc = project(tmpV, w, h);
            el.style.transform = `translate3d(${sc.x + ox}px, ${sc.y + oy}px, 0) translate(-50%, -50%)`;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            if (trackLocId) pts.push({ id: trackLocId, x: sc.x, y: sc.y });
          }
        };

        const lt = layersRef.current;
        for (const def of LOCATIONS) {
          const el = pinRefs.current[def.id];
          if (gs.blackout.active) { placeEl(el, def.u, def.v, def.altitude, 0, 0, def.id === 'death_egg'); continue; }
          const fac = gs.locations[def.id]?.faction;
          const isOrb = def.kind === 'orbit' || def.kind === 'sky';
          const vis = isOrb ? lt.orbit : (fac === 'eggman' && lt.eggman) || (fac === 'gun' && lt.gun) || (fac === 'neutral' && lt.neutral);
          placeEl(el, def.u, def.v, def.altitude, 0, 0, vis, vis ? def.id : undefined);
        }
        visibleScreenPts.current = pts;

        const unitBuckets: Record<string, PlayerUnit[]> = {};
        for (const u of gs.units) { if (u.disabledTurns === 0 && !u.targetLocationId) (unitBuckets[u.locationId] ??= []).push(u); }
        for (const u of gs.units) {
          const el = unitPinRefs.current[u.id];
          if (u.disabledTurns > 0 || !lt.forces || (gs.blackout.active && u.kind !== 'eggman')) {
            if (el) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } continue;
          }
          if (u.targetLocationId && u.fromLocationId) {
            const a = LOC_MAP[u.fromLocationId]; const b = LOC_MAP[u.targetLocationId];
            const t = u.totalTravel > 0 ? Math.max(0.15, Math.min(0.85, (u.totalTravel - u.eta + 0.35) / u.totalTravel)) : 0.5;
            if (!isFlat) {
              const p0 = uvToSphere(a.u, a.v, GLOBE_RADIUS * (1 + a.altitude));
              const p1 = uvToSphere(b.u, b.v, GLOBE_RADIUS * (1 + b.altitude));
              const mid = p0.clone().add(p1).normalize().multiplyScalar(Math.max(p0.length(), p1.length()) + 0.16 + p0.distanceTo(p1) * 0.18);
              const pos = new THREE.QuadraticBezierCurve3(p0, mid, p1).getPoint(t);
              if (el) {
                if (pos.clone().normalize().dot(camNorm) < -0.1) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }
                else { const sc = project(pos, w, h); el.style.transform = `translate3d(${sc.x}px, ${sc.y}px, 0) translate(-50%, -50%)`; el.style.opacity = '1'; el.style.pointerEvents = 'auto'; }
              }
            } else {
              placeEl(el, a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t - Math.sin(t * Math.PI) * 0.04, 0.04, 0, 0, true);
            }
          } else {
            const ld = LOC_MAP[u.locationId];
            const bucket = unitBuckets[u.locationId] ?? [u];
            const ang = -Math.PI * 0.74 + bucket.indexOf(u) * 0.85;
            placeEl(el, ld.u, ld.v, ld.altitude, Math.cos(ang) * 38, Math.sin(ang) * 30 - 6, true);
          }
        }

        const rivalBuckets: Record<string, RivalActor[]> = {};
        for (const r of Object.values(gs.rivals)) { if (r.active && r.spotted && r.cooldown === 0 && !r.targetLocationId) (rivalBuckets[r.locationId] ??= []).push(r); }
        for (const r of Object.values(gs.rivals)) {
          const el = rivalPinRefs.current[r.id];
          if (!r.active || !r.spotted || r.cooldown > 0 || !lt.forces || gs.blackout.active) {
            if (el) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } continue;
          }
          if (r.targetLocationId && r.fromLocationId) {
            const a = LOC_MAP[r.fromLocationId]; const b = LOC_MAP[r.targetLocationId];
            const t = r.totalTravel > 0 ? Math.max(0.15, Math.min(0.85, (r.totalTravel - r.eta + 0.35) / r.totalTravel)) : 0.5;
            if (!isFlat) {
              const p0 = uvToSphere(a.u, a.v, GLOBE_RADIUS * (1 + a.altitude));
              const p1 = uvToSphere(b.u, b.v, GLOBE_RADIUS * (1 + b.altitude));
              const mid = p0.clone().add(p1).normalize().multiplyScalar(Math.max(p0.length(), p1.length()) + 0.16 + p0.distanceTo(p1) * 0.18);
              const pos = new THREE.QuadraticBezierCurve3(p0, mid, p1).getPoint(t);
              if (el) {
                if (pos.clone().normalize().dot(camNorm) < -0.1) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }
                else { const sc = project(pos, w, h); el.style.transform = `translate3d(${sc.x}px, ${sc.y}px, 0) translate(-50%, -50%)`; el.style.opacity = '1'; el.style.pointerEvents = 'auto'; }
              }
            } else {
              placeEl(el, a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t - Math.sin(t * Math.PI) * 0.04, 0.04, 0, 0, true);
            }
          } else {
            const ld = LOC_MAP[r.locationId];
            const bucket = rivalBuckets[r.locationId] ?? [r];
            const ang = Math.PI * 0.24 + bucket.indexOf(r) * 0.82;
            placeEl(el, ld.u, ld.v, ld.altitude, Math.cos(ang) * 38, Math.sin(ang) * 30 + 6, true);
          }
        }

        for (const m of gs.mysteries) {
          const el = mysteryPinRefs.current[m.id];
          const ld = LOC_MAP[m.locationId];
          if (!ld || m.resolved || !lt.crises || gs.blackout.active) {
            if (el) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } continue;
          }
          placeEl(el, ld.u, ld.v, ld.altitude, 0, -28, true);
        }

        const svg = flatSvgRef.current;
        if (svg) {
          if (!isFlat || !lt.arcs || gs.blackout.active || hideAll) {
            if (svg.childElementCount > 0) svg.innerHTML = '';
          } else {
            let markup = '';
            const draw2DArc = (fromId: string, toId: string, color: string) => {
              const a = LOC_MAP[fromId]; const b = LOC_MAP[toId];
              if (!a || !b) return;
              const p0 = project(uvToFlat(a.u, a.v, 0.02, tmpV), w, h);
              const p1 = project(uvToFlat(b.u, b.v, 0.02, tmpV), w, h);
              const mx = (p0.x + p1.x) / 2;
              const my = (p0.y + p1.y) / 2 - Math.min(90, Math.hypot(p1.x - p0.x, p1.y - p0.y) * 0.22);
              markup += `<path d="M${p0.x.toFixed(1)},${p0.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.2" stroke-dasharray="6 4" stroke-opacity="0.9"/>`;
            };
            for (const u of gs.units) { if (u.targetLocationId && u.fromLocationId) draw2DArc(u.fromLocationId, u.targetLocationId, u.kind === 'eggman' ? '#facc15' : '#ff2447'); }
            for (const r of Object.values(gs.rivals)) { if (r.active && r.spotted && r.targetLocationId && r.fromLocationId) draw2DArc(r.fromLocationId, r.targetLocationId, r.faction === 'gun' ? '#2b9cff' : '#22d3ee'); }
            if (dUid && hLid) { const du = gs.units.find((u) => u.id === dUid); if (du && du.locationId !== hLid) draw2DArc(du.locationId, hLid, '#facc15'); }
            for (const p of gs.pillars) {
              if (now - p.createdAt > p.durationMs) continue;
              const sc = project(uvToFlat(p.u, p.v, 0.02, tmpV), w, h);
              markup += `<line x1="${sc.x.toFixed(1)}" y1="${sc.y.toFixed(1)}" x2="${sc.x.toFixed(1)}" y2="0" stroke="#ffffff" stroke-width="10" stroke-opacity="0.78" />`;
            }
            svg.innerHTML = markup;
          }
        }
      };

      animate();
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('wheel', onWheel);
        renderer.dispose();
      };
    }, []);

    const dispatchUnit = useMemo(() => (dispatchUnitId ? state.units.find((u) => u.id === dispatchUnitId) ?? null : null), [state.units, dispatchUnitId]);
    const hoveredLoc = hoveredLocId ? LOC_MAP[hoveredLocId] : null;
    const hoveredState = hoveredLocId ? state.locations[hoveredLocId] : null;
    const eggmobileHasEmerald = getEggmobileEmeralds(state).length > 0;

    return (
      <div
        className={`relative w-full h-full overflow-hidden ${dispatchUnitId || orbitalStrikeMode || warpMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 58%, rgba(3,5,10,0.72) 100%)' }} />

        {!texturesReady && (
          <div className="pointer-events-none absolute inset-0 bg-[#05070c] flex items-center justify-center z-10">
            <div className="font-display text-xs tracking-[0.35em] text-rose-400 animate-pulse">INITIALIZING EGG-NET...</div>
          </div>
        )}

        <svg ref={flatSvgRef} className="pointer-events-none absolute inset-0 w-full h-full overflow-visible" />

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* 1. 44 Locations with generous 40x40px clickable hit areas! */}
          {LOCATIONS.map((def) => {
            const ls = state.locations[def.id];
            const isSelected = selectedLocationId === def.id;
            const isOrbital = def.kind === 'orbit' || def.kind === 'sky';
            const em = getEmeraldAtLocation(state, def.id);
            const hasDecoy = state.decoyLocations.includes(def.id);
            const isCloaked = (state.cloakedLocations[def.id] ?? 0) > 0;
            const isEmp = (state.empLocations[def.id] ?? 0) > 0;
            const showLabel = isSelected || def.isCapital || isOrbital || ls.faction === 'eggman' || hoveredLocId === def.id || mode === 'flat' && def.baseDefense >= 460;
            const eta = dispatchUnit && dispatchUnit.locationId !== def.id ? getTravelTurns(state, dispatchUnit, def.id) : null;
            const strikeTarget = orbitalStrikeMode && ls.faction !== 'eggman';

            const color =
              def.id === 'death_egg' && state.blackout.active ? '#ff3b30'
                : ls.faction === 'eggman' ? '#ff2447'
                : ls.faction === 'gun' ? '#2b9cff'
                : '#18d98a';

            return (
              <button
                key={def.id}
                ref={(el) => { pinRefs.current[def.id] = el; }}
                type="button"
                className="map-pin group w-10 h-10 flex items-center justify-center focus:outline-none"
                style={{ opacity: 0, zIndex: isSelected ? 26 : hoveredLocId === def.id ? 25 : isOrbital ? 16 : 12 }}
                onMouseEnter={() => setHoveredLocId(def.id)}
                onMouseLeave={() => setHoveredLocId((cur) => (cur === def.id ? null : cur))}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onSelectLocation(def.id); }}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onRightClickLocation(def.id); }}
              >
                <div className="relative flex items-center justify-center">
                  {(isSelected || strikeTarget || warpMode || (def.id === 'death_egg' && state.blackout.active)) && (
                    <span className={`absolute left-1/2 top-1/2 w-9 h-9 rounded-full border-2 ${strikeTarget || state.blackout.active ? 'border-rose-400 animate-pulse-ring-fast' : warpMode ? 'border-cyan-300 animate-pulse-ring-fast' : 'border-amber-300 animate-pulse-ring'}`} />
                  )}
                  {isCloaked && <span className="absolute w-7 h-7 rounded-full border-2 border-dashed border-cyan-300/80" />}
                  {isEmp && <span className="absolute w-7 h-7 rounded-full border-2 border-dotted border-purple-400 animate-ping" />}

                  <span className="absolute w-7 h-7 rounded-full opacity-35 group-hover:opacity-80 transition-opacity" style={{ background: `radial-gradient(circle, ${color} 0%, transparent 70%)` }} />

                  {isOrbital ? (
                    <span
                      className={`relative flex items-center justify-center w-5.5 h-5.5 border-2 bg-[#070b14] transition-transform group-hover:scale-125 ${isSelected ? 'scale-125' : ''}`}
                      style={{ borderColor: color, clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)', boxShadow: `0 0 12px ${color}` }}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                    </span>
                  ) : ls.faction === 'eggman' ? (
                    <span
                      className={`relative w-4 h-4 rotate-45 border-2 bg-[#1b070e] transition-transform group-hover:scale-125 ${isSelected ? 'scale-130' : ''}`}
                      style={{ borderColor: color, boxShadow: `0 0 10px ${color}` }}
                    >
                      <span className="absolute inset-0.5 bg-rose-500" />
                    </span>
                  ) : ls.faction === 'gun' ? (
                    <span
                      className={`relative w-4 h-4.5 border-2 bg-[#07182d] transition-transform group-hover:scale-125 ${isSelected ? 'scale-130' : ''}`}
                      style={{ borderColor: color, clipPath: 'polygon(50% 0%, 100% 25%, 85% 100%, 15% 100%, 0% 25%)', boxShadow: `0 0 9px ${color}` }}
                    />
                  ) : (
                    <span
                      className={`relative w-3.5 h-3.5 rounded-full border-2 bg-[#061c14] transition-transform group-hover:scale-135 ${isSelected ? 'scale-140' : ''}`}
                      style={{ borderColor: color, boxShadow: `0 0 8px ${color}` }}
                    />
                  )}

                  {em && (em.knownToEggman || ls.faction === 'eggman') && (
                    <span className="absolute -right-2.5 -top-2.5 w-3 h-3 rotate-45 border border-white" style={{ backgroundColor: em.color, boxShadow: `0 0 8px ${em.color}` }} />
                  )}
                  {hasDecoy && (
                    <span className="absolute -left-2.5 -top-2.5 px-1 rounded bg-amber-400 text-slate-950 font-mono-num text-[7px] font-black">TRAP</span>
                  )}

                  {(eta !== null || warpMode) && (
                    <span className={`absolute -top-6 px-1.5 py-0.5 rounded font-mono-num text-[9px] font-black shadow-lg whitespace-nowrap ${warpMode ? 'bg-cyan-400 text-slate-950' : ls.faction !== 'eggman' && dispatchUnit?.autoAssault ? 'bg-rose-600 text-white' : 'bg-amber-400 text-slate-950'}`}>
                      {warpMode ? 'WARP 0T' : `${ls.faction !== 'eggman' && dispatchUnit?.autoAssault ? '⚔ ' : ''}${eta}${state.lang === 'ru' ? 'х' : 'T'}`}
                    </span>
                  )}

                  {showLabel && (
                    <span
                      className={`absolute top-4.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded text-[9px] font-display tracking-wider uppercase whitespace-nowrap border shadow-md ${
                        isSelected
                          ? 'bg-[#090d16] text-amber-200 border-amber-400'
                          : 'bg-[#070b14] text-slate-100 border-[#2b3852]'
                      }`}
                    >
                      {loc(state.lang, def.name)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {/* 2. Cryptic Mystery / Pillar Pins */}
          {state.mysteries.map((m: MapMystery) => {
            const col = m.kind === 'pillar' ? '#ffffff' : m.accent ?? '#ff7a1a';
            return (
              <button
                key={m.id}
                ref={(el) => { mysteryPinRefs.current[m.id] = el; }}
                type="button"
                className="map-pin w-9 h-9 flex items-center justify-center focus:outline-none group"
                style={{ opacity: 0, zIndex: 29 }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onSelectLocation(m.locationId); }}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onRightClickLocation(m.locationId); }}
              >
                <div className="relative flex items-center justify-center">
                  <span className={`absolute left-1/2 top-1/2 rounded-full border-2 ${m.kind === 'pillar' || m.urgent ? 'w-8 h-8 animate-pulse-ring-fast' : 'w-6 h-6 animate-pulse-ring'}`} style={{ borderColor: col }} />
                  <span
                    className="relative flex items-center justify-center w-5.5 h-5.5 rounded-full bg-[#070b14] border-2 text-[10px] font-mono-num font-black shadow-lg group-hover:scale-120 transition-transform"
                    style={{ borderColor: col, color: col, boxShadow: `0 0 14px ${col}` }}
                  >
                    {m.kind === 'pillar' ? '◆' : m.kind === 'space_drift' ? '◆' : m.kind === 'anomaly' ? '✦' : '?'}
                  </span>
                  {m.turnsLeft !== null && (
                    <span className="absolute -right-3 -top-2 px-1 rounded bg-[#070b14] font-mono-num text-[8px] font-bold border" style={{ color: col, borderColor: col }}>
                      {m.turnsLeft}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {/* 3. Player Units — Crisp actual character portraits & Badnik/Egg Carrier icons! */}
          {state.units.map((u) => {
            const isEggman = u.kind === 'eggman';
            const isMetal = u.kind === 'metal_sonic';
            const isSage = u.kind === 'sage';
            const isCarrier = u.kind === 'egg_carrier';
            const isArmed = dispatchUnitId === u.id;
            const cnt = getRosterPower(state, u.roster).count;
            let leadBadnik: BadnikId = 'eggpawn';
            let bestAtk = -1;
            for (const [bid, c] of Object.entries(u.roster) as [BadnikId, number][]) {
              if (c > 0 && BADNIKS[bid].attack > bestAtk) {
                bestAtk = BADNIKS[bid].attack;
                leadBadnik = bid;
              }
            }
            const canAct = !u.targetLocationId && !u.actedThisTurn && u.disabledTurns === 0;
            return (
              <button
                key={u.id}
                ref={(el) => { unitPinRefs.current[u.id] = el; }}
                type="button"
                className="map-pin w-11 h-11 flex items-center justify-center focus:outline-none group"
                style={{ opacity: 0, zIndex: isEggman ? 36 : isArmed ? 35 : 24 }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onSelectUnit(u.id); }}
              >
                <div className="relative flex items-center justify-center">
                  {(isArmed || (isEggman && canAct)) && (
                    <span className={`absolute left-1/2 top-1/2 w-10 h-10 rounded-full border-2 border-amber-300 ${isArmed ? 'animate-pulse-ring-fast' : 'animate-pulse-ring'}`} />
                  )}
                  <span
                    className={`relative flex items-center justify-center rounded-full border-2 overflow-hidden bg-[#080c15] shadow-xl transition-transform group-hover:scale-120 ${
                      isEggman ? 'w-9 h-9 border-amber-300'
                        : isMetal ? 'w-8.5 h-8.5 border-rose-400'
                        : isSage ? 'w-8.5 h-8.5 border-rose-500'
                        : isCarrier ? 'w-9 h-9 border-amber-400 p-0.5 bg-[#1b0810]'
                        : 'w-7.5 h-7.5 border-rose-500 p-0.5 bg-[#19070e]'
                    }`}
                    style={{ boxShadow: isArmed ? '0 0 18px #facc15' : isEggman ? '0 0 16px rgba(251,191,36,0.85)' : '0 0 10px rgba(255,36,71,0.75)' }}
                  >
                    {isEggman ? (
                      <PortraitSvg id="eggman" expression="smug" className="w-full h-full" />
                    ) : isMetal ? (
                      <PortraitSvg id="metal_sonic" expression="angry" className="w-full h-full" />
                    ) : isSage ? (
                      <PortraitSvg id="sage" expression="neutral" className="w-full h-full" />
                    ) : isCarrier ? (
                      <BadnikIcon id="egg_carrier" className="w-full h-full" />
                    ) : (
                      <BadnikIcon id={leadBadnik} className="w-full h-full" />
                    )}
                  </span>
                  {cnt > 0 && (u.kind === 'army' || isCarrier) && (
                    <span className="absolute -right-1.5 -bottom-1 px-1 rounded bg-[#070b14] border border-rose-400 font-mono-num text-[8px] font-black text-white leading-tight">
                      {cnt}
                    </span>
                  )}
                  {isEggman && eggmobileHasEmerald && (
                    <span className="absolute -right-1.5 -top-1 w-3 h-3 rotate-45 bg-emerald-400 border border-white shadow-[0_0_8px_#34d399]" />
                  )}
                  {u.targetLocationId && (
                    <span className="absolute -bottom-4 px-1 rounded bg-[#070b14] text-[7px] font-mono-num text-amber-300 border border-amber-400/70 whitespace-nowrap">
                      {u.interceptRivalId ? '⚔' : ''}{u.eta}{state.lang === 'ru' ? 'х' : 'T'}
                    </span>
                  )}
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#070b14] border border-amber-400 text-[9px] font-display text-amber-200 whitespace-nowrap shadow-xl">
                    {loc(state.lang, u.name)}
                  </span>
                </div>
              </button>
            );
          })}

          {/* 4. Spotted Rival Actors — Actual character portraits & G.U.N. crests (NO letter initials!) */}
          {Object.values(state.rivals).map((r) => {
            const col =
              r.faction === 'gun' ? '#2b9cff'
                : r.faction === 'shadow' ? '#e11d48'
                : r.faction === 'mercenary' ? '#e879f9'
                : r.faction === 'chaotix' ? '#22c55e'
                : r.faction === 'sol' ? '#fb923c'
                : r.id === 'tails' ? '#f59e0b'
                : r.id === 'knuckles' ? '#ef4444'
                : r.id === 'amy' ? '#f472b6'
                : r.id === 'omega' ? '#fb923c'
                : r.id === 'silver' ? '#22d3ee'
                : '#1fa2ff';
            const isGunCorps = r.id === 'gun_alpha' || r.id === 'gun_beta' || r.id === 'gun_gamma';
            const gunNum = r.id === 'gun_alpha' ? 'I' : r.id === 'gun_beta' ? 'II' : 'III';
            const hasGem = !!(r.carryingEmeraldId || r.carryingSolEmeraldId);
            return (
              <button
                key={r.id}
                ref={(el) => { rivalPinRefs.current[r.id] = el; }}
                type="button"
                className="map-pin w-11 h-11 flex items-center justify-center focus:outline-none group"
                style={{ opacity: 0, zIndex: hasGem ? 34 : r.isFlyingFortress ? 32 : 22 }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onSelectRival(r.id); }}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onSelectRival(r.id); }}
              >
                <div className="relative flex items-center justify-center">
                  {hasGem && (
                    <span
                      className="absolute left-1/2 top-1/2 w-10 h-10 rounded-full border-2 animate-pulse-ring-fast"
                      style={{ borderColor: r.carryingSolEmeraldId && state.discoveredSolEmeralds ? '#fb923c' : '#34d399' }}
                    />
                  )}
                  <span
                    className={`flex items-center justify-center border-2 overflow-hidden bg-[#070b14] shadow-xl group-hover:scale-120 transition-transform ${
                      r.isFlyingFortress ? 'w-9.5 h-9.5 rounded-lg p-0.5' : isGunCorps ? 'w-8 h-8 rounded-full p-0.5' : 'w-8.5 h-8.5 rounded-full'
                    }`}
                    style={{ borderColor: col, boxShadow: `0 0 11px ${col}` }}
                  >
                    {r.isFlyingFortress ? (
                      <FlyingFortressIcon className="w-full h-full" />
                    ) : isGunCorps ? (
                      <GunCorpsBadge numeral={gunNum} className="w-full h-full" />
                    ) : (
                      <PortraitSvg id={RIVAL_PORTRAIT[r.id]} className="w-full h-full" />
                    )}
                  </span>
                  {r.carryingEmeraldId && (
                    <span className="absolute -right-1.5 -top-1.5 w-3 h-3 rotate-45 border border-white" style={{ backgroundColor: state.emeralds[r.carryingEmeraldId].color, boxShadow: `0 0 8px ${state.emeralds[r.carryingEmeraldId].color}` }} />
                  )}
                  {r.carryingSolEmeraldId && (
                    state.discoveredSolEmeralds ? (
                      <span className="absolute -right-1.5 -bottom-1 w-2.5 h-3 border border-amber-200" style={{ backgroundColor: state.solEmeralds[r.carryingSolEmeraldId].color, boxShadow: '0 0 8px #fb923c' }} />
                    ) : (
                      <span className="absolute -right-1.5 -bottom-1 w-3 h-3 rotate-45 border border-white" style={{ backgroundColor: '#ff7a1a', boxShadow: '0 0 8px #19e67b' }} />
                    )
                  )}
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#070b14] border border-rose-400 text-[9px] font-display text-white whitespace-nowrap shadow-xl">
                    ⚔ {loc(state.lang, r.name)} ({r.power})
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Zoom Controls */}
        {!isTitleScreen && !state.blackout.active && !selectedLocationId && (
          <div className="fixed right-3 bottom-3 z-20 flex flex-col gap-1">
            {[
              { label: '+', fn: () => { const c = camCtrl.current; if (mode === 'globe') c.targetDist = Math.max(2.3, c.targetDist - 0.55); else c.targetZoom2D = Math.min(3.6, c.targetZoom2D * 1.28); } },
              { label: '−', fn: () => { const c = camCtrl.current; if (mode === 'globe') c.targetDist = Math.min(6.4, c.targetDist + 0.55); else c.targetZoom2D = Math.max(0.88, c.targetZoom2D / 1.28); } },
            ].map((b) => (
              <button key={b.label} type="button" onClick={b.fn} className="w-8 h-8 egg-panel rounded flex items-center justify-center font-mono-num text-sm font-bold text-slate-100 hover:text-amber-300 cursor-pointer">
                {b.label}
              </button>
            ))}
          </div>
        )}

        {/* Solid Hover Tooltip */}
        {!isTitleScreen && hoveredLoc && hoveredState && !state.blackout.active && (
          <div
            className="pointer-events-none fixed z-40 egg-panel egg-cut-sm px-3 py-2 min-w-[185px]"
            style={{ left: Math.min(window.innerWidth - 220, mousePos.x + 18), top: Math.min(window.innerHeight - 115, mousePos.y + 14) }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold tracking-wide text-white uppercase">{loc(state.lang, hoveredLoc.name)}</span>
              <span className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded font-bold ${hoveredState.faction === 'eggman' ? 'bg-rose-900 text-rose-200' : hoveredState.faction === 'gun' ? 'bg-sky-900 text-sky-200' : 'bg-emerald-900 text-emerald-200'}`}>
                {hoveredState.faction === 'eggman' ? 'EGG' : hoveredState.faction === 'gun' ? 'G.U.N.' : 'NEUT'}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">{loc(state.lang, hoveredLoc.region)}</div>
            <div className="flex items-center gap-3 mt-1.5 text-[10px] font-mono-num text-slate-200">
              <span className="text-amber-300">+{hoveredLoc.baseRings}</span>
              <span className="text-slate-200">+{hoveredLoc.baseScrap}</span>
              <span className="text-cyan-300">+{hoveredLoc.baseScience}</span>
              <span className="ml-auto text-rose-300 font-bold">DEF {hoveredState.garrison}</span>
            </div>
          </div>
        )}
      </div>
    );
  },
);
WorldViewport.displayName = 'WorldViewport';
