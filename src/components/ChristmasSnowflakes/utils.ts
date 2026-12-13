import { FLARES, LOOP, TAU, TENT } from './constants';
import { LedSet, SplineData, WireLayers } from './types';

export const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5;
  return s - Math.floor(s);
};

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fit = (p: number) => LOOP / Math.max(1, Math.round(LOOP / p));
export const turns = (w: number) =>
  (TAU * Math.max(1, Math.round((w * LOOP) / TAU))) / LOOP;

export const hex = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const css = (c: string, a = 1) => `rgba(${hex(c).join(',')},${a})`;

export const mix = (a: string, b: string, q: number) =>
  '#' +
  hex(a)
    .map((v, i) =>
      Math.round(v * (1 - q) + hex(b)[i] * q)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

export function saturate(c: string) {
  const ch = hex(c);
  const lo = Math.min(...ch) * 0.85;
  const hi = Math.max(...ch);
  const d = ch.map((v) => v - lo);
  const m = Math.max(...d) || 1;
  return (
    '#' +
    d
      .map((v) =>
        Math.round((v / m) * hi)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

export const halo = (c: string, e: string, q: number) =>
  q < 0.22
    ? mix(mix(c, '#ffffff', 0.6), c, q / 0.22)
    : mix(c, e, Math.min(1, (q - 0.22) / 0.45));

export const sprite = (w: number, h = w) =>
  Object.assign(document.createElement('canvas'), {
    width: Math.max(1, Math.ceil(w)),
    height: Math.max(1, Math.ceil(h)),
  });

export function radial(size: number, stops: [number, string][]) {
  const s = sprite(size);
  const g = s.getContext('2d')!;
  const m = size / 2;
  const gr = g.createRadialGradient(m, m, 0, m, m, m);
  stops.forEach(([u, c]) => gr.addColorStop(u, c));
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return s;
}

export function coreOf(c: string, e = saturate(c)) {
  const stops: [number, string][] = [
    [0, '#fff'],
    [0.06, '#fff'],
  ];
  for (let i = 1; i <= 16; i++) {
    const u = 0.06 + (0.94 * i) / 16;
    const a = Math.exp(-4.6 * (u - 0.06)) * (1 - u ** 6);
    stops.push([u, css(halo(c, e, (u - 0.06) / 0.94), a)]);
  }
  return radial(64, stops);
}

function glowOf(c: string, e = saturate(c)) {
  const stops: [number, string][] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    stops.push([
      u,
      css(halo(c, e, 0.2 + 0.8 * u), 0.75 * Math.exp(-4 * u) * (1 - u ** 4)),
    ]);
  }
  return radial(128, stops);
}

export const chGlow = (c: string) =>
  radial(128, [
    [0, css(mix(c, '#ffffff', 0.5))],
    [0.2, css(c, 0.55)],
    [0.5, css(c, 0.12)],
    [1, css(c, 0)],
  ]);

function flareOf(c: string, n: number) {
  const s = sprite(160);
  const g = s.getContext('2d')!;
  g.globalCompositeOperation = 'lighter';
  g.translate(80, 80);
  for (let i = 0; i < n; i++) {
    const len = i % 2 && n > 4 ? 46 : 78;
    g.save();
    g.rotate((i * TAU) / n);
    for (const [w, a] of [
      [2.4, 0.16],
      [1.1, 0.95],
    ]) {
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, css(mix(c, '#ffffff', 0.7), a));
      gr.addColorStop(1, css(mix(c, '#ffffff', 0.3), 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, -w / 2);
      g.lineTo(len, 0);
      g.lineTo(0, w / 2);
      g.fill();
    }
    g.restore();
  }
  return s;
}

export const flares = (c: string) =>
  FLARES[c] ||
  (FLARES[c] = { 4: flareOf(c, 4), 6: flareOf(c, 6), 8: flareOf(c, 8) });

export function beadOf(c: string) {
  const s = sprite(32);
  const g = s.getContext('2d')!;
  let gr = g.createRadialGradient(16, 18, 1, 16, 16, 12);
  gr.addColorStop(0, css(mix(c, '#000000', 0.55), 0.9));
  gr.addColorStop(0.6, 'rgba(40,34,30,.75)');
  gr.addColorStop(1, 'rgba(20,18,16,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(16, 16, 9, 12, 0, 0, TAU);
  g.fill();

  gr = g.createRadialGradient(13, 11, 0, 13, 11, 4);
  gr.addColorStop(0, 'rgba(255,250,240,.7)');
  gr.addColorStop(1, 'rgba(255,250,240,0)');
  g.fillStyle = gr;
  g.fillRect(8, 6, 10, 10);
  return s;
}

export function ledSet(
  cols: string[],
  rayK: number,
  tall = 1,
  edge = saturate,
): LedSet {
  return {
    var: cols.map((c) =>
      [mix(c, '#ffc070', 0.16), c, mix(c, '#90b0ff', 0.14)].map((v) => ({
        c: v,
        core: coreOf(v, edge(v)),
        glow: glowOf(v, edge(v)),
      })),
    ),
    core: cols.map((c) => coreOf(c, edge(c))),
    bead: beadOf(mix(cols[0], '#000000', 0.2)),
    rayK,
    tall,
  };
}

export function wireLayers(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, lite: boolean) => void,
): WireLayers {
  const L = { dark: sprite(w, h), lite: sprite(w, h), tmp: sprite(w, h) };
  draw(L.dark.getContext('2d')!, false);
  draw(L.lite.getContext('2d')!, true);
  return L;
}

export function litWire(
  ctx: CanvasRenderingContext2D,
  L: WireLayers,
  light: HTMLCanvasElement,
  w: number,
  h: number,
) {
  const q = L.tmp.getContext('2d')!;
  q.globalCompositeOperation = 'copy';
  q.globalAlpha = 1;
  q.drawImage(L.lite, 0, 0);
  q.globalCompositeOperation = 'source-in';
  q.drawImage(light, 0, 0, w, h);
  q.globalCompositeOperation = 'source-over';
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(L.tmp, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

export function hair(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  lw: number,
  col: string,
  col2: string,
  lite: boolean,
) {
  let c1 = col;
  let c2 = col2;
  if (lite) {
    c1 = 'rgba(255,255,255,.95)';
    c2 = 'rgba(255,255,255,.6)';
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [c, o, wid] of [
    [c1, 0, lw],
    [c2, lw * 0.9, lw * 0.6],
  ] as [string, number, number][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = wid;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const tw = o * 0.6 * Math.sin(i * 0.45);
      if (i) ctx.lineTo(x, y + tw);
      else ctx.moveTo(x, y + tw);
    });
    ctx.stroke();
  }
}

export function braid(
  i: number,
  nw: number,
  z0: number,
  z1: number,
  w: number,
  r: () => number,
): SplineData {
  const H = z1 - z0;
  const m = 0.06 * H;
  const zc = (z0 + z1) / 2;
  const A = 0.32 * H;
  const slope = (i % 2 ? 1 : -1) * H * (0.1 + 0.1 * r());
  const ph = (i * TAU) / nw + 0.5 * r();
  const wave = H * (2.6 + 0.8 * r());
  const tilt = H * (5 + 3 * r());
  const dx = wave / 4;
  const n = Math.ceil((w + 2 * dx) / dx) + 1;
  const K: number[] = [];
  for (let j = 0; j < n; j++) {
    const x = -dx + j * dx;
    const y =
      zc +
      slope * Math.sin((TAU * x) / tilt) +
      A * Math.sin((TAU * x) / wave + ph) +
      0.12 * H * (r() - 0.5);
    K.push(Math.min(z1 - m, Math.max(z0 + m, y)));
  }
  return { K, x0: -dx, dx };
}

export function spline(S: SplineData, x: number) {
  const { K } = S;
  const n = K.length;
  let u = (x - S.x0) / S.dx;
  let i = Math.floor(u);
  i = Math.max(0, Math.min(n - 2, i));
  u -= i;
  const p0 = K[Math.max(0, i - 1)];
  const p1 = K[i];
  const p2 = K[i + 1];
  const p3 = K[Math.min(n - 1, i + 2)];
  return (
    0.5 *
    (2 * p1 +
      (p2 - p0) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
      (3 * p1 - p0 - 3 * p2 + p3) * u * u * u)
  );
}

export function soft(
  g: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  w: number,
  h: number,
) {
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, a] of TENT) {
    g.globalAlpha = a / 16;
    g.drawImage(src, x * 1.5, y * 1.5, w, h);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
