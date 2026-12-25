// Stage layouts. A stage is a row of rooms; each room is a list of [tile, x, y from the floor up, width, height].
// # solid  = one-way ledge  ^ spikes  ~ hazard pool  F crumbling block  M / V moving ledge (sideways / up-down)
// d drifter  h hopper  t floor turret  T ceiling turret  c shield crawler  b diver  m bomber   o energy  H health  C checkpoint
export const TS = 64, ROWS = 17;
const G = (h = 3, x = 0, w = 24) => ['#', x, 0, w, h];
export const ROOMS = {
  start: [G(), ['#', 0, 3, 1, 14], ['#', 15, 3, 3, 1], ['o', 16, 5, 1, 1], ['h', 20, 3, 1, 1]],
  steps: [G(3, 0, 8), G(5, 8, 5), G(7, 13, 5), G(3, 18, 6), ['h', 10, 5, 1, 1], ['t', 15, 7, 1, 1], ['o', 20, 5, 2, 1], ['d', 20, 9, 1, 1]],
  gaps: [G(3, 0, 6), G(3, 10, 4), G(4, 18, 6), ['~', 6, 0, 4, 1], ['~', 14, 0, 4, 1], ['=', 7, 6, 2, 1], ['o', 7, 7, 2, 1], ['d', 8, 9, 1, 1], ['b', 15, 11, 1, 1], ['c', 20, 4, 1, 1]],
  tower: [G(), ['#', 9, 3, 2, 6], ['#', 14, 6, 2, 11], ['=', 6, 6, 3, 1], ['=', 11, 6, 1, 1], ['#', 18, 3, 2, 2], ['T', 12, 16, 1, 1], ['h', 5, 3, 1, 1], ['H', 12, 3, 1, 1], ['c', 20, 3, 1, 1], ['#', 11, 16, 5, 1]],
  spikes: [G(), ['^', 6, 3, 3, 1], ['^', 13, 3, 5, 1], ['=', 14, 6, 3, 1], ['o', 15, 7, 1, 1], ['h', 10, 3, 1, 1], ['b', 15, 12, 1, 1], ['t', 21, 3, 1, 1]],
  movers: [G(3, 0, 5), G(3, 19, 5), ['~', 5, 0, 14, 1], ['M', 7, 4, 3, 1], ['M', 14, 6, 3, 1], ['d', 11, 8, 1, 1], ['d', 17, 10, 1, 1], ['o', 12, 8, 1, 1]],
  chimney: [G(), ['#', 7, 3, 3, 3], ['#', 10, 3, 2, 7], ['#', 5, 9, 2, 8], ['#', 12, 3, 2, 4], ['o', 8, 10, 1, 1], ['m', 16, 9, 1, 1], ['h', 18, 3, 1, 1], ['C', 21, 3, 1, 1]],
  crumble: [G(3, 0, 4), G(4, 19, 5), ['~', 4, 0, 15, 1], ['F', 5, 4, 2, 1], ['F', 8, 5, 2, 1], ['F', 11, 6, 2, 1], ['F', 14, 5, 2, 1], ['F', 17, 4, 1, 1], ['b', 10, 12, 1, 1], ['d', 15, 9, 1, 1], ['o', 11, 8, 2, 1]],
  halls: [G(), ['#', 0, 11, 24, 6], ['#', 6, 3, 2, 2], ['#', 15, 3, 2, 3], ['T', 10, 10, 1, 1], ['T', 19, 10, 1, 1], ['c', 11, 3, 1, 1], ['c', 20, 3, 1, 1], ['=', 10, 7, 3, 1], ['H', 11, 8, 1, 1]],
  lift: [G(3, 0, 6), G(9, 12, 6), G(3, 18, 6), ['~', 6, 0, 6, 1], ['V', 7, 3, 3, 1], ['t', 15, 9, 1, 1], ['d', 9, 12, 1, 1], ['o', 14, 11, 2, 1], ['h', 21, 3, 1, 1]],
  gauntlet: [G(), ['h', 5, 3, 1, 1], ['c', 9, 3, 1, 1], ['=', 11, 6, 4, 1], ['t', 13, 7, 1, 1], ['m', 16, 11, 1, 1], ['b', 20, 12, 1, 1], ['h', 18, 3, 1, 1], ['o', 12, 7, 1, 1]],
  dash: [G(3, 0, 6), G(3, 13, 3), G(3, 21, 3), ['^', 6, 0, 7, 1], ['^', 16, 0, 5, 1], ['=', 8, 5, 2, 1], ['o', 9, 6, 1, 1], ['F', 18, 4, 1, 1], ['d', 18, 8, 1, 1], ['C', 14, 3, 1, 1]],
  rest: [G(), ['H', 12, 6, 1, 1], ['=', 11, 5, 3, 1], ['C', 6, 3, 1, 1], ['o', 17, 3, 3, 1]],
  boss: [G(3, 0, 30), ['#', 0, 6, 1, 11], ['#', 29, 3, 1, 14], ['=', 5, 6, 3, 1], ['=', 22, 6, 3, 1]]
};
export const STAGES = [
  { id: 'coral', name: 'Coral Engine', boss: 'Marea', power: 'tide', rooms: ['start', 'gaps', 'steps', 'movers', 'chimney', 'spikes', 'crumble', 'rest', 'halls', 'boss'], pal: { sky: ['#03121f', '#0b3a52', '#1f8f94'], far: '#0f4a5e', mid: '#0a3446', near: '#062331', fog: '#2fb8b0', tile: ['#0c2c3a', '#16505c', '#3fd0c0'], deco: '#ff7fa0', amb: [.50, .72, .80], glow: '#54ffe6', liquid: '#19e0d0' }, music: { root: 'D', bpm: 128, scale: 'dorian', seed: 12 } },
  { id: 'forge', name: 'Glass Foundry', boss: 'Cinder Rook', power: 'ember', rooms: ['start', 'steps', 'crumble', 'halls', 'dash', 'lift', 'gauntlet', 'rest', 'spikes', 'boss'], pal: { sky: ['#14060c', '#4a1420', '#e0602a'], far: '#5c1f22', mid: '#3a1318', near: '#200a10', fog: '#ff8a3a', tile: ['#2a1218', '#5a2622', '#ffae4a'], deco: '#ffd27a', amb: [.80, .56, .50], glow: '#ff8a2a', liquid: '#ff6a10' }, music: { root: 'E', bpm: 142, scale: 'minor', seed: 31 } },
  { id: 'moss', name: 'Moss Cathedral', boss: 'Thornmother', power: 'briar', rooms: ['start', 'tower', 'gaps', 'gauntlet', 'chimney', 'movers', 'steps', 'rest', 'dash', 'boss'], pal: { sky: ['#07140e', '#1c4a34', '#b8d880'], far: '#2f6a4a', mid: '#1a4632', near: '#0c261c', fog: '#c8f0a0', tile: ['#1a2a1e', '#3a5a34', '#b0e060'], deco: '#ffe08a', amb: [.70, .82, .60], glow: '#d8ff7a', liquid: '#8a3ad8' }, music: { root: 'G', bpm: 118, scale: 'mixolydian', seed: 52 } },
  { id: 'storm', name: 'Storm Observatory', boss: 'Volt Heron', power: 'arc', rooms: ['start', 'spikes', 'lift', 'tower', 'dash', 'crumble', 'halls', 'rest', 'movers', 'boss'], pal: { sky: ['#080a1e', '#2a2a6a', '#8a7ad8'], far: '#38388a', mid: '#22225a', near: '#121230', fog: '#a89aff', tile: ['#1a1a38', '#3a3a70', '#a0b0ff'], deco: '#ffe45a', amb: [.62, .64, .92], glow: '#a8c0ff', liquid: '#5a7aff' }, music: { root: 'A', bpm: 136, scale: 'minor', seed: 73 } },
  { id: 'star', name: 'The Black Star', boss: 'Nadir', power: null, locked: 1, rooms: ['start', 'dash', 'tower', 'crumble', 'rest', 'lift', 'halls', 'movers', 'rest', 'boss'], pal: { sky: ['#050208', '#2a0a3a', '#d83a8a'], far: '#4a1a5a', mid: '#2a0e3a', near: '#14061e', fog: '#ff5ab0', tile: ['#180a22', '#40204e', '#ff8ad0'], deco: '#ffffff', amb: [.72, .56, .78], glow: '#ff6ac0', liquid: '#ff2a7a' }, music: { root: 'C#', bpm: 148, scale: 'minor', seed: 99 } }
];
export function buildLevel(st) {
  const W = st.rooms.reduce((a, r) => a + (r === 'boss' ? 30 : 24), 0), t = new Uint8Array(W * ROWS), ents = [], movers = []; let ox = 0, bossX = 0; const code = { '#': 1, '=': 2, '^': 3, '~': 4, F: 5 };
  st.rooms.forEach((name, ri) => { if (name === 'boss') bossX = ox; const dens = st.id === 'star' ? 1.0 : 1; for (const [ch, x, y, w, h] of ROOMS[name]) { if (code[ch]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const r = ROWS - 1 - y - j; if (r >= 0) t[r * W + ox + x + i] = code[ch]; } } else if (ch === 'M' || ch === 'V') movers.push({ x: (ox + x) * TS, y: (ROWS - 1 - y) * TS, w: w * TS, h: 22, k: ch, a: ch === 'M' ? 2.2 * TS : 3.1 * TS, x0: (ox + x) * TS, y0: (ROWS - 1 - y) * TS, ph: ri + x }); else for (let i = 0; i < w; i++) ents.push({ k: ch, x: (ox + x + i + .5) * TS, y: (ROWS - y) * TS }); } ox += name === 'boss' ? 30 : 24; });
  return { W, H: ROWS, t, ents, movers, bossX: bossX * TS, w: W * TS, h: ROWS * TS, crumble: new Map() };
}
