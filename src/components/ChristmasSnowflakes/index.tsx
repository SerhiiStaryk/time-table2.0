import Snowflakes from 'magic-snowflakes';
import { useEffect, useRef } from 'react';
import {
  FAR,
  FLASH,
  LEVELS,
  LOOP,
  PALETTES,
  RGB,
  TAU,
  WARM,
} from './constants';
import {
  GlitchInfo,
  LedSet,
  LightItem,
  LightOptions,
  WireItem,
  WireLayers,
} from './types';
import {
  braid,
  chGlow,
  coreOf,
  fit,
  flares,
  hair,
  hash,
  ledSet,
  litWire,
  random,
  saturate,
  smooth,
  soft,
  sprite,
  spline,
  turns,
  wireLayers,
} from './utils';

let CH: { core: HTMLCanvasElement[]; glow: HTMLCanvasElement[] } | null = null;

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
      if (!CH)
        CH = {
          core: RGB.map((c) => coreOf(c)),
          glow: RGB.map((c) => chGlow(c)),
        };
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

    const parseOptions = (): LightOptions => {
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
    };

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
