/// <reference types="vite/client" />
import { useEffect, useRef, useState } from "react";
import {
  Castle,
  Factory,
  Landmark,
  RadioTower,
  Shield,
  TriangleAlert,
  ChevronsUp,
  Diamond,
  MapPin,
} from "lucide-react";
import src from "./surface.jpg";
import { colors, type State } from "./game";
const tau = Math.PI * 2,
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
let image = new Image();
image.src = src;
let pixels: Uint8ClampedArray;
function render(
  canvas: HTMLCanvasElement,
  X: number,
  Y: number,
  flat: boolean,
  fast: boolean,
) {
  let ctx = canvas.getContext("2d")!;
  let n = fast ? 440 : 1080;
  if (flat) {
    canvas.width = image.width;
    canvas.height = image.height;
    ctx.drawImage(image, 0, 0);
    return;
  }
  if (!pixels) {
    let temp = document.createElement("canvas");
    temp.width = image.width;
    temp.height = image.height;
    let c = temp.getContext("2d")!;
    c.drawImage(image, 0, 0);
    pixels = c.getImageData(0, 0, temp.width, temp.height).data;
  }
  canvas.width = n;
  canvas.height = n;
  let pic = ctx.createImageData(n, n),
    d = pic.data,
    w = image.width,
    h = image.height,
    tilt = ((306 - Y) * Math.PI) / 612,
    cs = Math.cos(tilt),
    sn = Math.sin(tilt);
  for (let j = 0; j < n; j++) {
    let y = 1 - ((j + 0.5) * 2) / n;
    for (let i = 0; i < n; i++) {
      let x = ((i + 0.5) * 2) / n,
        k = 4 * (j * n + i);
      x -= 1;
      let zz = 1 - x * x - y * y;
      if (zz < 0) continue;
      let z = Math.sqrt(zz),
        a =
          (((1 + X / 1000 + Math.atan2(x, z * cs - y * sn) / tau) % 1) * w) | 0,
        b = clamp(
          ((0.5 - Math.asin(y * cs + z * sn) / Math.PI) * h) | 0,
          0,
          h - 1,
        ),
        p = 4 * (b * w + a);
      let sun = -x * 0.48 + y * 0.56 + z * 0.7,
        l = 0.12 + 1.04 * clamp((sun + 0.22) * 1.16, 0, 1),
        rim = (1 - z) ** 4,
        f = (1 - z) ** 15,
        blue = 0.22 * (1 - z);
      d[k] = pixels[p] * l + rim * 30 + f * 165;
      d[k + 1] = pixels[p + 1] * l + rim * 142 + f * 93 + blue * 35;
      d[k + 2] = pixels[p + 2] * (l + 0.1) + rim * 280 + blue * 155 + 8;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(pic, 0, 0);
}
export function Sky() {
  let ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let c = ref.current!,
      ctx = c.getContext("2d")!;
    c.width = 2000;
    c.height = 1200;
    let seed = 14;
    function r() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < 3800; i++) {
      let x = r() * 2000,
        y = r() * 1200,
        b = r() ** 6;
      ctx.fillStyle = `rgba(195,222,255,${r() * 0.75 + 0.12})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.33 + b * 1.1, 0, tau);
      ctx.fill();
      if (b > 0.95) {
        let g = ctx.createRadialGradient(x, y, 0, x, y, 8);
        g.addColorStop(0, "#80beffaa");
        g.addColorStop(1, "#478bff00");
        ctx.fillStyle = g;
        ctx.fillRect(x - 8, y - 8, 16, 16);
      }
    }
  }, []);
  return <canvas className="sky" ref={ref} />;
}
export const initial = { x: 332, y: 306, z: 1 };
export default function World({
  g,
  flat,
  view,
  setView,
  filter,
  layers,
  select,
  selected,
}: {
  g: State;
  flat: boolean;
  view: typeof initial;
  setView: (v: typeof initial) => void;
  filter: number;
  layers: boolean[];
  select: (i: number) => void;
  selected: number;
}) {
  let canvas = useRef<HTMLCanvasElement>(null),
    drag = useRef<number[] | null>(null),
    [moving, setMoving] = useState(false);
  let { x, y, z } = view;
  useEffect(() => {
    let active = true;
    let frame = requestAnimationFrame(() => {
      image.decode().then(() => {
        if (active && canvas.current)
          render(canvas.current, x, y, flat, moving);
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [x, y, flat, moving]);
  return (
    <div
      className={"viewport " + (flat ? "flat" : "")}
      onWheel={(e) =>
        setView({ ...view, z: clamp(z - e.deltaY * 0.001, 0.72, 3) })
      }
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = [e.clientX, e.clientY, x, y];
        setMoving(true);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
        setMoving(false);
      }}
      onPointerMove={(e) => {
        let a = drag.current;
        if (!a) return;
        let w = canvas.current!.offsetWidth * z;
        let nx = a[2] - ((e.clientX - a[0]) * (flat ? 1000 : 350)) / w;
        setView({
          x: flat ? clamp(nx, 0, 1000) : (nx + 1000) % 1000,
          y: clamp(
            a[3] - ((e.clientY - a[1]) * (flat ? 1000 : 390)) / w,
            flat ? 0 : 5,
            flat ? 612 : 607,
          ),
          z,
        });
      }}
    >
      <div
        className="planet"
        style={{
          transform: `scale(${z}) translate(${flat ? (500 - x) / 10 : 0}%,${flat ? (306 - y) / 6.12 : 0}%)`,
        }}
      >
        {!flat && (
          <>
            <div className="orbit one" />
            <div className="orbit two" />
            <div className="atmos" />
          </>
        )}
        <canvas ref={canvas} className={"surface f" + filter} />
        {g.sites.map((a, i) => {
          let lon = ((a.x - x) * tau) / 1000,
            lat = ((306 - a.y) * Math.PI) / 612,
            t = ((306 - y) * Math.PI) / 612;
          let u = Math.sin(lon) * Math.cos(lat),
            v =
              Math.sin(lat) * Math.cos(t) -
              Math.cos(lat) * Math.cos(lon) * Math.sin(t),
            depth =
              Math.sin(lat) * Math.sin(t) +
              Math.cos(lat) * Math.cos(lon) * Math.cos(t);
          if (!flat && depth < 0.19) return null;
          let Icon =
            i === g.hero
              ? MapPin
              : a.f === 0
                ? Factory
                : a.f === 1
                  ? i % 2
                    ? Shield
                    : Castle
                  : i % 2
                    ? RadioTower
                    : Landmark;
          let event = g.event === i || (a.gem && a.f !== 0);
          let color = colors[a.f];
          let heat =
            filter === 1
              ? a.f === 1
              : filter === 2
                ? a.f === 0
                : filter === 3
                  ? a.gem
                  : false;
          return (
            <div
              key={i}
              className={
                "point " +
                (heat ? "heat " : "") +
                (i === selected ? "chosen" : "")
              }
              style={{
                left: (flat ? a.x / 10 : 50 + 50 * u) + "%",
                top: (flat ? a.y / 6.12 : 50 - 50 * v) + "%",
                color,
                transform: `scale(${1 / z})`,
                zIndex: i === selected ? 8 : Math.round(depth * 5),
              }}
            >
              {layers[a.f] && (
                <button
                  aria-label={a.name}
                  title={a.name}
                  className={"marker " + (i === g.hero ? "hero" : "")}
                  onClick={() => select(i)}
                >
                  <span>
                    <Icon size={i === g.hero ? 22 : 16} strokeWidth={2.5} />
                  </span>
                  {(i === g.hero || selected === i) && <b>{a.name}</b>}
                </button>
              )}
              {layers[3] && a.unit > 0 && (
                <button
                  title={"Гарнизон: " + a.unit}
                  onClick={() => select(i)}
                  className="unit"
                >
                  <ChevronsUp size={15} strokeWidth={3} />
                </button>
              )}
              {layers[4] && event && (
                <button
                  title={g.event === i ? "Аномалия" : "Сигнал изумруда"}
                  className="alert"
                  onClick={() => select(i)}
                >
                  {g.event === i ? (
                    <TriangleAlert size={15} />
                  ) : (
                    <Diamond size={14} fill="#ffac33" />
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
