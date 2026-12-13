export type LightItem = {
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

export type SplineData = {
  K: number[];
  x0: number;
  dx: number;
};

export type WireItem = {
  k: number;
  sp: SplineData;
  a2: number;
  f2: number;
  p2: number;
  step: number;
  r: number;
  leds: LightItem[];
};

export type LightOptions = {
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

export type GlitchInfo = {
  blink: number;
  off: number;
};

type LedVariant = {
  c: string;
  core: HTMLCanvasElement;
  glow: HTMLCanvasElement;
};

export type LedSet = {
  var: LedVariant[][];
  core: HTMLCanvasElement[];
  bead: HTMLCanvasElement;
  rayK: number;
  tall: number;
};

export type WireLayers = {
  dark: HTMLCanvasElement;
  lite: HTMLCanvasElement;
  tmp: HTMLCanvasElement;
};
