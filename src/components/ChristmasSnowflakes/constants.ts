export const LOOP = 12;
export const TAU = Math.PI * 2;
export const FLASH = 0.8;
export const FAR = 4;
export const WARM = '#ff4900';
export const MULTI = [
  '#ff2a1a',
  '#ffb040',
  '#3ce03a',
  '#18d8ff',
  '#2a66ff',
  '#8a4dff',
  '#e040c8',
  '#ff6a2a',
];
export const RGB = ['#ff0000', '#00ff00', '#0000ff'];

export const PALETTES: Record<number, string[]> = {
  2: MULTI,
  3: ['#ff2a1a', '#2ce040', '#ffb848'],
  4: ['#ff2424', '#fff0dc'],
  5: ['#eef6ff', '#5ce6ff', '#2a7cff'],
  6: ['#ff9c30', '#ffd488', '#fff1d4'],
  7: ['#ff88c8', '#6ef0c8', '#7cc8ff', '#ffe8b8'],
};

export const LEVELS = [
  null,
  { n: 1, shift: 0.6, len: 0.45, groups: 1 },
  { n: 2, shift: 1, len: 0.6, groups: 1 },
  { n: 4, shift: 1.7, len: 0.7, groups: 2 },
  { n: 7, shift: 2.6, len: 0.8, groups: 3 },
];

export const TENT = [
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

export const FLARES: Record<string, Record<number, HTMLCanvasElement>> = {};
