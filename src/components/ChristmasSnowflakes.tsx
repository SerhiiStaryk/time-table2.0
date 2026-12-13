import Snowflakes from 'magic-snowflakes';
import { useEffect, useRef } from 'react';

type LightItem = {
  x: number;
  n: number;
  wi: number;
  i: number;
  c: number;
  xr: number;
  on: number;
  g: number;
  v: number;
  hot: boolean;
  big: number;
  tp: number;
  tp2: number;
  tq: number;
  sp: number;
  ph: number;
  fp: number;
  fa: number;
  rays: number;
  rot: number;
  ba: number;
  bp: number;
  star: number;
  sw: number;
  sq: number;
  vert?: boolean;
  p?: number;
};

type SplineData = {
  K: number[];
  x0: number;
  dx: number;
};

type WireItem = {
  k: number;
  sp: SplineData;
  a2: number;
  f2: number;
  p2: number;
  step: number;
  r: number;
  leds: LightItem[];
};

type LightOptions = {
  style: 'fairy';
  palette: number;
  color: string;
  density: number;
  size: number;
  mode: number;
  glitch: number;
  pause: number;
  seed: number;
  intro: boolean;
};

type GlitchInfo = {
  blink: number;
  off: number;
};

type LedVariant = {
  c: string;
  core: HTMLCanvasElement;
  glow: HTMLCanvasElement;
};

type LedSet = {
  var: LedVariant[][];
  core: HTMLCanvasElement[];
  bead: HTMLCanvasElement;
  rayK: number;
  tall: number;
};

type WireLayers = {
  dark: HTMLCanvasElement;
  lite: HTMLCanvasElement;
  tmp: HTMLCanvasElement;
};

const LOOP = 12;
const TAU = Math.PI * 2;
const FLASH = 0.8;
const FAR = 4;
const WARM = '#ff4900';
const MULTI = [
  '#ff2a1a',
  '#ffb040',
  '#3ce03a',
  '#18d8ff',
  '#2a66ff',
  '#8a4dff',
  '#e040c8',
  '#ff6a2a',
];
const RGB = ['#ff0000', '#00ff00', '#0000ff'];

const PALETTES: Record<number, string[]> = {
  2: MULTI,
  3: ['#ff2a1a', '#2ce040', '#ffb848'],
  4: ['#ff2424', '#fff0dc'],
  5: ['#eef6ff', '#5ce6ff', '#2a7cff'],
  6: ['#ff9c30', '#ffd488', '#fff1d4'],
  7: ['#ff88c8', '#6ef0c8', '#7cc8ff', '#ffe8b8'],
};

const LEVELS = [
  null,
  { n: 1, shift: 0.6, len: 0.45, groups: 1 },
  { n: 2, shift: 1, len: 0.6, groups: 1 },
  { n: 4, shift: 1.7, len: 0.7, groups: 2 },
  { n: 7, shift: 2.6, len: 0.8, groups: 3 },
];

const TENT = [
  [0, 0, 4],
  [1, 0, 2],
  [-1, 0, 2],
  [0, 1, 2],
  [0, -1, 2],
  [1, 1, 1],
  [1, -1, 1],
  [-1, 1, 1],
  [-1, -1, 1],
];

const FLARES: Record<string, Record<number, HTMLCanvasElement>> = {};
let CH: { core: HTMLCanvasElement[]; glow: HTMLCanvasElement[] } | null = null;

const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5;
  return s - Math.floor(s);
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fit = (p: number) => LOOP / Math.max(1, Math.round(LOOP / p));
const turns = (w: number) =>
  (TAU * Math.max(1, Math.round((w * LOOP) / TAU))) / LOOP;

const hex = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const css = (c: string, a = 1) => `rgba(${hex(c).join(',')},${a})`;

const mix = (a: string, b: string, q: number) =>
  '#' +
  hex(a)
    .map((v, i) =>
      Math.round(v * (1 - q) + hex(b)[i] * q)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

function saturate(c: string) {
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

const halo = (c: string, e: string, q: number) =>
  q < 0.22
    ? mix(mix(c, '#ffffff', 0.6), c, q / 0.22)
    : mix(c, e, Math.min(1, (q - 0.22) / 0.45));

const sprite = (w: number, h = w) =>
  Object.assign(document.createElement('canvas'), {
    width: Math.max(1, Math.ceil(w)),
    height: Math.max(1, Math.ceil(h)),
  });

function radial(size: number, stops: [number, string][]) {
  const s = sprite(size);
  const g = s.getContext('2d')!;
  const m = size / 2;
  const gr = g.createRadialGradient(m, m, 0, m, m, m);
  stops.forEach(([u, c]) => gr.addColorStop(u, c));
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return s;
}

function coreOf(c: string, e = saturate(c)) {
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

const chGlow = (c: string) =>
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

const flares = (c: string) =>
  FLARES[c] ||
  (FLARES[c] = { 4: flareOf(c, 4), 6: flareOf(c, 6), 8: flareOf(c, 8) });

function beadOf(c: string) {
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

function ledSet(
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

function wireLayers(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, lite: boolean) => void,
): WireLayers {
  const L = { dark: sprite(w, h), lite: sprite(w, h), tmp: sprite(w, h) };
  draw(L.dark.getContext('2d')!, false);
  draw(L.lite.getContext('2d')!, true);
  return L;
}

function litWire(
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

function hair(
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

function braid(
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

function spline(S: SplineData, x: number) {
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

function soft(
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

export const ChristmasSnowflakes = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const snowflakes = new Snowflakes({
      count: 40,
      color: 'var(--template-palette-text-primary, #5ECDEF)',
      minOpacity: 0.3,
      maxOpacity: 0.7,
      speed: 1.2,
      wind: false,
      zIndex: 1199,
    });

    const el = containerRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) {
      return () => snowflakes.destroy();
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => snowflakes.destroy();
    }

    let MODE = 1;
    let SIZE = 1;
    let INTRO = false;
    const PROG = { v: 1, acc: 0 };

    const gate = (u: number, a: number, b: number, e: number) =>
      smooth(a - e, a + e, u) * (1 - smooth(b - e, b + e, u));
    const cyc = (t: number, per: number, off = 0) =>
      ((((t + off) % per) + per) % per) / per;
    const wave = (x: number) => 0.5 + 0.5 * Math.sin(TAU * x);

    function mode(L: LightItem, t: number, m: number) {
      let v = 1;
      if (m === 2) {
        const x = t / 4 - L.xr * 1.5;
        v =
          wave(L.vert ? x - (L.p || 0) * 1.2 : L.wi >= 0 ? x + L.wi / 4 : x) **
          0.6;
      } else if (m === 3) {
        v = gate(cyc(t - (L.n % 3) * 0.25 + 0.11, 0.75), 0.11, 0.443, 0.1);
      } else if (m === 4) {
        const e = 0.1 / L.bp;
        v = gate(cyc(t, L.bp, L.ba), e + 0.01, 0.75, e);
      } else if (m === 5) {
        v = 0.5 - 0.5 * Math.cos((TAU * t) / 4);
      } else if (m === 6) {
        v = smooth(0.05, 0.6, wave(t / 4 - (L.n % 4) / 4 + 0.25));
      } else if (m === 7) {
        const u = cyc(t, 2.4) * 2.4;
        const a = 0.06 + (L.n % 4) * 0.4;
        v = smooth(a - 0.05, a + 0.05, u) * (1 - smooth(1.94, 2.14, u));
      } else if (m === 8) {
        const u = cyc(t - ((L.vert ? L.n + L.wi : L.n) % 2) * 0.5, 1);
        const on =
          u < 0.5
            ? smooth(0, 0.07, u)
            : Math.exp(-(u - 0.5) / 0.07) * (1 - smooth(0.9, 1, u));
        v = Math.max(on, gate(cyc(t, 4) * 4, 3.55, 3.75, 0.04));
      }
      PROG.v = v;
      PROG.acc = smooth(0.68, 0.98, v);
      return v;
    }

    function bright(L: LightItem, t: number, intro: boolean) {
      const run = Math.sin(TAU * (t / 3 - L.xr * 1.1));
      const own = Math.sin(t * L.sp + L.ph);
      const k = MODE > 1 ? L.g * 0.92 : L.g * (0.86 + 0.1 * run + 0.04 * own);
      if (!intro) return k;
      const u = t - L.on;
      if (u < 0) return 0;
      if (u < 0.3) return hash(L.i * 13 + Math.floor(u * 26)) < 0.45 ? 0.12 : 1;
      return L.g * 0.86 + (k - L.g * 0.86) * smooth(0.3, 1.5, u);
    }

    function twinkle(L: LightItem, t: number) {
      if (MODE > 1) return 1;
      return (
        0.84 +
        0.1 * Math.sin(t * L.tp + L.tq) +
        0.06 * Math.sin(t * L.tp2 + 2.1 + L.tq)
      );
    }

    function flash(L: LightItem, t: number) {
      if (MODE > 1) mode(L, t, MODE);
      if (INTRO && t < L.on + 0.8) return 0;
      let f = 0;
      if (L.fp) {
        const u = (((t + L.fa) % L.fp) + L.fp) % L.fp;
        f = u < FLASH ? Math.sin((Math.PI * u) / FLASH) ** 2 : 0;
      }
      if (MODE === 1) return f;
      return PROG.acc * L.star * (0.75 + 0.25 * Math.sin(t * L.sw + L.sq));
    }

    const lit = (L: LightItem, t: number, o: LightOptions) =>
      bright(L, t, o.intro) * mode(L, t, o.mode);

    function setup(
      base: Partial<LightItem> & { i: number },
      r: () => number,
    ): LightItem {
      const L = base as LightItem;
      L.g = 0.8 + 0.3 * r();
      L.v = (r() * 3) | 0;
      L.hot = r() < 0.28;
      if (L.hot) L.g = 1.12 + 0.18 * r();
      L.big = L.hot ? 1.35 + 0.2 * r() : 0.85 + 0.2 * r();
      L.tp = turns(0.6 + 0.9 * r());
      L.tp2 = turns(1.73 * L.tp);
      L.tq = r() * TAU;
      L.sp = turns(L.sp || 2 + 4 * r());
      L.ph = r() * TAU;
      const h = hash(L.i * 9.13 + 4.1);
      const q = hash(L.i * 3.7 + 1.9);
      L.fp = fit(2 + 3.5 * h);
      L.fa = hash(L.i * 1.31) * 8;
      L.rays = q < 0.7 ? 4 : q < 0.85 ? 6 : 8;
      L.rot = (hash(L.i * 5.9) - 0.5) * 0.5;
      L.ba = hash(L.i * 6.1) * 3;
      L.bp = fit(0.7 + 1.7 * hash(L.i * 2.71 + 0.3));
      const z = hash(L.i * 11.3 + 0.4);
      const zz = hash(L.i * 2.3 + 5.1);
      L.star =
        z < 0.3 ? 0.15 * zz : z < 0.75 ? 0.25 + 0.35 * zz : 0.7 + 0.3 * zz;
      if (L.hot) L.star = Math.max(L.star, 0.7 + 0.3 * zz);
      L.sw = turns(0.5 + 1.2 * hash(L.i * 8.9));
      L.sq = hash(L.i * 1.7 + 3.3) * TAU;
      return L;
    }

    function glitch(list: LightItem[], t: number, o: LightOptions) {
      const lv = LEVELS[o.glitch];
      if (!lv || !list.length) return null;
      const slots = Math.max(1, Math.round(LOOP / (o.pause + lv.len)));
      const every = LOOP / slots;
      const n = Math.floor(t / every);
      const k = ((n % slots) + slots) % slots;
      let hit: Map<LightItem, GlitchInfo> | null = null;
      for (let g = 0; g < lv.groups; g++) {
        const q = k + g * 17.3;
        const at =
          n * every + 0.15 + hash(q * 3.1) * Math.max(0, every - lv.len - 0.3);
        const u = t - at;
        if (u < 0 || u > lv.len) continue;
        const j = Math.floor(hash(q * 7.7) * list.length);
        const it: GlitchInfo = {
          blink: u < 0.3 && hash(q * 5 + Math.floor(u * 36)) < 0.5 ? 0.05 : 1,
          off: Math.exp(-7 * u) * Math.cos(u * 38) * lv.shift,
        };
        hit = hit || new Map();
        for (const L of list.slice(
          j,
          j + 1 + Math.floor(hash(q * 2.3) * lv.n),
        )) {
          hit.set(L, it);
        }
      }
      return hit;
    }

    function rays(
      targetCtx: CanvasRenderingContext2D,
      c: string,
      n: number,
      rot: number,
      x: number,
      y: number,
      R: number,
      f: number,
    ) {
      const co = Math.cos(rot);
      const si = Math.sin(rot);
      targetCtx.setTransform(co, si, -si, co, x, y);
      targetCtx.globalCompositeOperation = 'lighter';
      targetCtx.globalAlpha = Math.min(1, f);
      targetCtx.drawImage(flares(c)[n], -R, -R, 2 * R, 2 * R);
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.globalAlpha = 1;
    }

    function led(
      targetCtx: CanvasRenderingContext2D,
      fb: CanvasRenderingContext2D,
      P: LedSet,
      x: number,
      y: number,
      r: number,
      L: LightItem,
      k: number,
      gl: GlitchInfo | null,
      t: number,
    ) {
      const scaledR = r * SIZE;
      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.globalAlpha = 1;
      targetCtx.drawImage(
        P.bead,
        x - 1.1 * scaledR,
        y - 1.4 * scaledR,
        2.2 * scaledR,
        2.8 * scaledR,
      );
      if (k < 0.01) return;

      targetCtx.globalCompositeOperation = 'lighter';
      fb.globalCompositeOperation = 'lighter';
      const cw = 3.6 * scaledR;
      const ch = cw * P.tall;

      if (gl && CH) {
        const d = gl.off * Math.max(scaledR * 2.6, scaledR + 8);
        for (let c = 0; c < 3; c++) {
          targetCtx.globalAlpha = Math.min(1, k);
          targetCtx.drawImage(
            CH.core[c],
            x - cw + (1 - c) * d,
            y - ch,
            2 * cw,
            2 * ch,
          );
          fb.globalAlpha = 0.6 * k;
          fb.drawImage(
            CH.glow[c],
            x - 7 * scaledR + (1 - c) * d * 2,
            y - 7 * scaledR,
            14 * scaledR,
            14 * scaledR,
          );
        }
        return;
      }

      const v = P.var[L.c][L.v];
      const f = flash(L, t);
      targetCtx.globalAlpha = Math.min(1, k * (0.85 + 0.3 * f));
      targetCtx.drawImage(v.core, x - cw, y - ch, 2 * cw, 2 * ch);

      const G = 5.75 * scaledR;
      fb.globalAlpha = Math.min(1, 0.8 * Math.min(1.2, k) * (1 + 0.5 * f));
      fb.drawImage(v.glow, x - G, y - G, 2 * G, 2 * G);

      const fr = Math.max(
        f,
        L.hot ? 0.32 * (MODE > 1 ? smooth(0.68, 0.98, PROG.v) : 1) : 0,
      );
      if (f > 0.02) {
        targetCtx.globalAlpha = f * 0.7;
        targetCtx.drawImage(
          v.core,
          x - 4 * scaledR,
          y - 4 * scaledR,
          8 * scaledR,
          8 * scaledR,
        );
      }
      if (fr > 0.02) {
        rays(
          targetCtx,
          v.c,
          L.rays,
          L.rot + f * 0.12,
          x,
          y,
          scaledR * (P.rayK || 11) * (0.42 + 0.78 * f),
          fr * Math.min(1, k),
        );
      }
    }

    const warmEdge = (own: boolean) => (c: string) =>
      own ? saturate(c) : WARM;
    const ledsOf = (o: LightOptions, def: string[]) =>
      o.palette === 1 ? [o.color] : PALETTES[o.palette] || def;

    const createFairyStyle = () => ({
      P: null as unknown as LedSet,
      wires: [] as WireItem[],
      lights: [] as LightItem[],
      wl: null as unknown as WireLayers,
      gain: 4.5,
      build(w: number, h: number, o: LightOptions) {
        const r = random(o.seed ^ 0xfa1);
        const s = h / 700;
        this.P = ledSet(
          ledsOf(o, ['#ffb040']),
          12,
          1.18,
          warmEdge(o.palette > 0),
        );
        const nw = 4;
        const z0 = h * 0.06;
        const z1 = h * 0.62;
        this.wires = [];
        this.lights = [];
        let id = 0;

        for (let i = 0; i < nw; i++) {
          const k = 0.8 + 0.4 * r();
          this.wires.push({
            k,
            sp: braid(i, nw, z0, z1, w, r),
            a2: h * 0.005 * r(),
            f2: TAU / (h * (1.5 + 0.8 * r())),
            p2: r() * TAU,
            step: (92 * s * k) / o.density,
            r: 11.6 * s * k,
            leds: [],
          });
        }

        this.wl = wireLayers(w, h, (c, lite) => {
          for (const W of this.wires) {
            const pts: [number, number][] = [];
            for (let x = -20; x <= w + 20; x += 12) {
              pts.push([x, this.y(W, x)]);
            }
            hair(
              c,
              pts,
              1.3 * W.k * Math.max(1, s * 2),
              'rgba(96,78,56,.72)',
              'rgba(130,104,70,.4)',
              lite,
            );
          }
        });

        for (const W of this.wires) {
          W.leds = [];
          for (
            let x = -20 + r() * W.step;
            x < w + 20;
            x += W.step * (0.85 + 0.3 * r())
          ) {
            const L = setup(
              {
                x,
                n: W.leds.length,
                wi: this.wires.indexOf(W),
                i: id++,
                c: id % this.P.var.length,
                xr: x / w,
                on: 0.25 + 1.5 * (x / w) + r() * 0.2,
              },
              r,
            );
            W.leds.push(L);
            this.lights.push(L);
          }
        }
      },
      y(W: WireItem, x: number) {
        return spline(W.sp, x) + W.a2 * Math.sin(x * W.f2 + W.p2);
      },
      draw(
        targetCtx: CanvasRenderingContext2D,
        fb: CanvasRenderingContext2D,
        t: number,
        o: LightOptions,
      ) {
        const g = glitch(this.lights, t, o);
        for (const W of this.wires) {
          for (const L of W.leds) {
            const gl = g ? g.get(L) || null : null;
            const k = lit(L, t, o) * twinkle(L, t) * (gl ? gl.blink : 1);
            led(
              targetCtx,
              fb,
              this.P,
              L.x,
              this.y(W, L.x),
              W.r * L.big,
              L,
              k,
              gl,
              t,
            );
          }
        }
      },
    });

    const canBlur =
      typeof CanvasRenderingContext2D !== 'undefined' &&
      'filter' in CanvasRenderingContext2D.prototype;

    function createScene(w: number, h: number, o: LightOptions) {
      const style = createFairyStyle();
      if (!CH) CH = { core: RGB.map((c) => coreOf(c)), glow: RGB.map(chGlow) };
      style.build(w, h, o);
      return {
        w,
        h,
        style,
        light: sprite(w / FAR, h / FAR),
        glint: sprite(w / FAR, h / FAR),
        b1: sprite(w / 8, h / 8),
        b2: sprite(w / 16, h / 16),
      };
    }

    type SceneData = ReturnType<typeof createScene>;

    function drawFrame(
      targetCtx: CanvasRenderingContext2D,
      S: SceneData,
      t: number,
      o: LightOptions,
    ) {
      const { w, h, style } = S;
      INTRO = o.intro;
      MODE = o.mode;
      SIZE = o.size;

      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.globalAlpha = 1;
      targetCtx.clearRect(0, 0, w, h);
      targetCtx.drawImage(style.wl.dark, 0, 0);

      const fb = S.light.getContext('2d')!;
      fb.setTransform(1, 0, 0, 1, 0, 0);
      fb.globalCompositeOperation = 'source-over';
      fb.globalAlpha = 1;
      fb.clearRect(0, 0, S.light.width, S.light.height);
      fb.setTransform(1 / FAR, 0, 0, 1 / FAR, 0, 0);

      style.draw(targetCtx, fb, t, o);

      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.globalAlpha = 1;

      const q = S.glint.getContext('2d')!;
      q.globalCompositeOperation = 'copy';
      q.globalAlpha = 1;
      q.drawImage(S.light, 0, 0);
      q.globalCompositeOperation = 'lighter';
      for (let k = style.gain - 1; k > 0; k--) {
        q.globalAlpha = Math.min(1, k);
        q.drawImage(S.light, 0, 0);
      }
      q.globalAlpha = 1;
      q.globalCompositeOperation = 'source-over';
      litWire(targetCtx, style.wl, S.glint, w, h);

      fb.setTransform(1, 0, 0, 1, 0, 0);
      fb.globalCompositeOperation = 'lighter';
      let src = S.light;
      for (const [b, a] of [
        [S.b1, 0.5],
        [S.b2, 0.08],
      ] as [HTMLCanvasElement, number][]) {
        const g = b.getContext('2d')!;
        g.clearRect(0, 0, b.width, b.height);
        if (canBlur) {
          g.filter = 'blur(1.5px)';
          g.drawImage(src, 0, 0, b.width, b.height);
          g.filter = 'none';
        } else {
          soft(g, src, b.width, b.height);
        }
        fb.globalAlpha = a;
        fb.drawImage(b, 0, 0, S.light.width, S.light.height);
        src = b;
      }
      fb.globalAlpha = 1;
      fb.globalCompositeOperation = 'source-over';
      targetCtx.globalCompositeOperation = 'lighter';
      targetCtx.drawImage(S.light, 0, 0, w, h);
      targetCtx.globalCompositeOperation = 'source-over';
    }

    function parseOptions(): LightOptions {
      const cs = getComputedStyle(el);
      const v = (name: string) => cs.getPropertyValue(name).trim();
      const rawPalette = parseFloat(v('--sl-palette'));
      const palette = Number.isFinite(rawPalette) ? Math.round(rawPalette) : 2;
      const color = v('--sl-color');
      const density = parseFloat(v('--sl-density'));
      const sizeVal = parseFloat(v('--sl-size'));
      const modeVal = parseFloat(v('--sl-mode'));
      const glitchVal = parseFloat(v('--sl-glitch'));
      const pauseVal = parseFloat(v('--sl-pause'));
      const seedVal = parseFloat(v('--sl-seed'));

      return {
        style: 'fairy',
        palette: Math.min(7, Math.max(0, palette | 0)),
        color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffb040',
        density: Math.min(
          3,
          Math.max(0.3, Number.isFinite(density) ? density : 1),
        ),
        size: Math.min(
          1.6,
          Math.max(0.5, Number.isFinite(sizeVal) ? sizeVal : 1.5),
        ),
        mode: Math.min(
          8,
          Math.max(1, Math.round(Number.isFinite(modeVal) ? modeVal : 1)),
        ),
        glitch: Math.min(
          4,
          Math.max(0, Math.round(Number.isFinite(glitchVal) ? glitchVal : 2)),
        ),
        pause: Math.max(0, Number.isFinite(pauseVal) ? pauseVal : 0.6),
        seed: (Number.isFinite(seedVal) ? seedVal | 0 : 1) || 7,
        intro: false,
      };
    }

    const readNumber = (name: string, fallback: number) => {
      const n = parseFloat(getComputedStyle(el).getPropertyValue(name));
      return Number.isFinite(n) ? n : fallback;
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let S: SceneData | null = null;
    let key = '';
    let still = '';
    let size: [number, number] = [0, 0];
    let seen = true;
    let last = 0;
    let t = 0;
    let started = 0;
    let animationFrameId = 0;

    const positionBehindHeader = () => {
      const header = document.querySelector('header');
      el.style.top = header
        ? `${header.getBoundingClientRect().top - 28}px`
        : 'var(--sl-offset)';
    };

    const measure = () => {
      const q = Math.min(1.5, window.devicePixelRatio || 1);
      size = [
        Math.max(1, Math.round(el.clientWidth * q)),
        Math.max(1, Math.round(el.clientHeight * q)),
      ];
      positionBehindHeader();
    };

    const frame = (now: number) => {
      animationFrameId = window.requestAnimationFrame(frame);
      if (!seen) {
        last = 0;
        return;
      }
      const fps = readNumber('--sl-fps', 30);
      if (last && now - last < 1000 / fps - 2) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;

      const o = parseOptions();
      const k = [
        o.style,
        o.palette,
        o.color,
        o.density,
        o.seed,
        size[0],
        size[1],
      ].join();
      if (k !== key || !S) {
        key = k;
        canvas.width = size[0];
        canvas.height = size[1];
        S = createScene(size[0], size[1], o);
      }

      if (reduced.matches) {
        if (still !== key) {
          drawFrame(ctx, S, 2.2, { ...o, mode: 1, glitch: 0 });
          still = key;
        }
        return;
      }

      still = '';
      t += dt * Math.max(0, readNumber('--sl-speed', 1.4));
      if (!started) started = now;
      o.intro = now - started < 3000 && t < 3;
      drawFrame(ctx, S, t, o);
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(el);
    window.addEventListener('resize', positionBehindHeader);
    positionBehindHeader();

    const intersectionObserver = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
    });
    intersectionObserver.observe(el);

    animationFrameId = window.requestAnimationFrame(frame);

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('resize', positionBehindHeader);
      window.cancelAnimationFrame(animationFrameId);
      snowflakes.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="sl-lights"
      aria-hidden="true"
      style={
        {
          '--sl-palette': 2,
          '--sl-color': '#ffb040',
          '--sl-height': '13.5em',
          '--sl-density': 1,
          '--sl-size': 1.5,
          '--sl-speed': 1.4,
          '--sl-mode': 1,
          '--sl-glitch': 2,
          '--sl-pause': 0.6,
          '--sl-fps': 30,
          '--sl-seed': 1,
          '--sl-offset': '0px',
          position: 'fixed',
          top: 'var(--sl-offset)',
          left: 0,
          right: 0,
          height: 'var(--sl-height)',
          zIndex: 1099,
          pointerEvents: 'none',
        } as React.CSSProperties
      }
    >
      <canvas
        ref={canvasRef}
        className="sl-canvas"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
};
