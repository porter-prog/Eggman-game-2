const { PNG } = require("pngjs"),
  fs = require("fs");
let p = PNG.sync.read(fs.readFileSync("src/world.png")),
  { width: w, height: h, data: d } = p,
  n = w * h;
let seed = 3451;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
let grid = Float32Array.from({ length: 1048576 }, rand);
function noise(x, y) {
  let a = Math.floor(x),
    b = Math.floor(y);
  x -= a;
  y -= b;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  let i = (a + b * 1024) & 1048575;
  return (
    (grid[i] * (1 - x) + grid[(i + 1) & 1048575] * x) * (1 - y) +
    (grid[(i + 1024) & 1048575] * (1 - x) + grid[(i + 1025) & 1048575] * x) * y
  );
}
function f(x, y) {
  let s = 0,
    m = 0.44;
  for (let j = 0; j < 7; j++) {
    s += m * noise(x, y);
    let t = x * 1.66 + y * 1.24;
    y = y * 1.66 - x * 1.24;
    x = t;
    m *= 0.57;
  }
  return s;
}
let alt = new Float32Array(n),
  dist = new Float32Array(n);
for (let i = 0; i < n; i++) {
  let j = i * 4;
  dist[i] = d[j + 3] > 165 && !(d[j] < 55 && d[j + 2] > 155) ? 0 : 999;
  alt[i] = f((i % w) / 60, i / w / 60);
}
for (let i = w; i < n; i++)
  dist[i] = Math.min(
    dist[i],
    dist[i - 1] + 1,
    dist[i - w] + 1,
    dist[i - w + 1] + 1.41,
  );
for (let i = n - w - 1; i >= 0; i--)
  dist[i] = Math.min(
    dist[i],
    dist[i + 1] + 1,
    dist[i + w] + 1,
    dist[i + w - 1] + 1.41,
  );
let sat = (x) => Math.min(1, Math.max(0, x));
for (let i = 0; i < n; i++) {
  let x = i % w,
    y = i / w,
    j = i * 4,
    a = alt[i],
    q = (a - 0.5) * 95,
    grain = (rand() - 0.5) * 20,
    slope = (a - (alt[i - w - 1] || a)) * 430 + grain,
    r,
    g,
    b;
  if (!dist[i]) {
    r = d[j];
    g = d[j + 1];
    b = d[j + 2];
    let snow = sat((b - 94) / 65) * sat((b - r + 9) / 26);
    let dry = sat((r - g + 24 + q) / 55);
    let l = slope + q;
    r = 37 + r * 0.36 + dry * 86 + l + snow * 110;
    g = 66 + g * 0.43 + dry * 21 + l + snow * 81;
    b = 45 + b * 0.27 + dry * 14 + l + snow * 152;
    if (dist[i - 2] || dist[i + 2] || dist[i - w * 2] || dist[i + w * 2]) {
      r += 69;
      g += 64;
      b += 45;
    }
  } else {
    let t = Math.exp(-dist[i] / (10 + a * 22)),
      v = q * 0.38 + grain * 0.26 + slope * 0.1;
    r = 6 + v * 0.45 + t * 9;
    g = 54 + v + t * 128;
    b = 125 + v * 1.7 + t * 74;
  }
  let u = x / 170,
    v = y / 114,
    z = f(u, v),
    cloud =
      sat((f(u + z * 2.7, v + 2 * f(v, u)) + 0.17 * (z - 0.5) - 0.548) * 4.1) **
        1.6 *
      0.9;
  [r, g, b].forEach(
    (c, k) => (d[j + k] = 255 * sat((c * (1 - cloud) + cloud * 248) / 255)),
  );
  d[j + 3] = 255;
}
fs.writeFileSync("surface.png", PNG.sync.write(p));
