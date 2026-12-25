// Everything the home screen needs to know about games that is not in the cartridge binary.
// HD games live in games/<id>/ as their own full-screen pages. `cover` means the folder has a wide cover.jpg. `added` drives "Newest" sorting and the NEW badge.
export const BIG_GAMES = [
  { id: 'galandria', cover: 1, added: '2026-12-25T14:00', genre: 'platformer', title: 'Gabe of Galandria', blurb: 'Leap, climb and duel through a torch-lit palace' },
  { id: 'vegaboy', cover: 1, added: '2026-12-25T13:30', genre: 'platformer', title: 'Vega Boy', blurb: 'A fallen star shoots its way back to the sky' },
  { id: 'golpemaestro', cover: 1, added: '2026-12-25T13:00', genre: 'fighting', title: 'Golpe Maestro', blurb: 'Eight Mexican fighters, one 2D arcade crown' },
  { id: 'swellworld', cover: 1, added: '2026-12-25T11:53', genre: 'racing', title: 'Swell World', blurb: 'Surf eight great waves around the world' },
  { id: 'sovamath', added: '2026-12-18T09:52', genre: 'learning', title: "Sova's Math School", blurb: 'Russian-method math lessons for ages 4-10' },
  { id: 'blockypark', added: '2026-11-14T18:19', genre: 'adventure', title: 'Blocky Park', blurb: 'Dress up your buddy and play mini-games' },
  { id: 'robotsmash', added: '2026-11-14T18:01', genre: 'toy box', title: 'Robot Smash Lab', blurb: 'Stretch, fling and boing silly toy robots' },
  { id: 'foxdash', added: '2026-11-14T17:31', genre: 'platformer', title: 'Fox Dash', blurb: 'Run, jump and spin-dash through wild worlds' },
  { id: 'skyslide', added: '2026-11-14T17:30', genre: 'racing', title: 'Sky Slide', blurb: 'Zoom down the slide, then fly!' },
  { id: 'tycoontown', added: '2026-11-14T17:29', genre: 'board game', title: 'Tycoon Town 3D', blurb: 'Roll, buy and build your own town' },
  { id: 'robotrampage', added: '2026-11-14T16:59', genre: 'shooter', title: 'Robot Rampage', blurb: 'Blast toy robots in a neon factory' },
  { id: 'buddyplayground', added: '2026-11-14T16:58', genre: 'toy box', title: 'Buddy Playground', blurb: 'Bounce a silly jelly buddy with funny toys' },
];
// Cartridges: the day each one joined the library. A new cartridge without an entry counts as newest until it gets one.
const D = { '2026-11-14T16:19': 'railrunner64', '2026-11-14T16:18': 'fluffwood64 tycoontown64', '2026-11-14T16:12': 'jetski64 turbofox64 turretzone64', '2026-11-14T16:06': 'robotraid64 skyslide64', '2026-11-03T17:00': 'skyglider64 snowslalom64', '2026-11-03T16:57': 'arena64 hover64', '2026-11-03T16:56': 'starwing64 tunnelrun64',
  '2026-10-31T21:56': 'tinyquest', '2026-10-31T21:50': 'dungeon64', '2026-10-31T21:49': 'caveflap cratepusher kart64 mazemuncher minesweeper roadhopper serpentine turbolane', '2026-10-31T21:47': 'blockdrop bricksmash cappy prince rockblaster starinvaders', '2026-10-31T21:33': 'pong' };
export const ADDED = {}; for (const when in D) for (const id of D[when].split(' ')) ADDED[id] = when;
export const NEW_DAYS = 21;
