// Bannerfall — static data: terrain, unit classes and the three missions.
// Everything here is original: names, maps and numbers were written for this game.

export const COLS = 12;
export const ROWS = 9;

// Terrain keyed by the map glyph. `cost` is movement points to enter;
// Infinity means impassable. `def` subtracts from incoming damage and
// `avoid` subtracts from the attacker's hit chance.
export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, def: 0, avoid: 0, glyph: '' },
  'F': { name: 'Thornwood', cost: 2, def: 2, avoid: 15, glyph: '♣' },
  'H': { name: 'Ashen Hill', cost: 2, def: 1, avoid: 10, glyph: '▲', high: true },
  '~': { name: 'River Silt', cost: Infinity, def: 0, avoid: 0, glyph: '≈' },
  '=': { name: 'Stone Bridge', cost: 1, def: 0, avoid: 0, glyph: '═' },
  '#': { name: 'Keep Wall', cost: Infinity, def: 0, avoid: 0, glyph: '▦' },
  'K': { name: 'Banner Fort', cost: 1, def: 3, avoid: 20, glyph: '⚑', fort: true },
  'R': { name: 'Old Ruins', cost: 1, def: 1, avoid: 10, glyph: '⌂' },
  'S': { name: 'Shallows', cost: 2, def: 0, avoid: -10, glyph: '≋' },
};

// Unit classes. range is [min, max] in Manhattan tiles. `splash` hurts
// neighbours of the target; `heal` replaces the attack with mending.
export const CLASSES = {
  knight:   { title: 'Knight',   icon: '♞', hp: 34, atk: 11, def: 5, spd: 5, mov: 4, range: [1, 1], hit: 90, crit: 5,  weapon: 'Oathblade' },
  archer:   { title: 'Archer',   icon: '➶', hp: 24, atk: 10, def: 2, spd: 8, mov: 4, range: [2, 3], hit: 85, crit: 15, weapon: 'Yew Longbow' },
  mage:     { title: 'Embermage',icon: '✦', hp: 22, atk: 13, def: 1, spd: 6, mov: 3, range: [1, 2], hit: 80, crit: 10, weapon: 'Cinder Sigil', splash: 4 },
  cleric:   { title: 'Cleric',   icon: '✚', hp: 26, atk: 6,  def: 3, spd: 7, mov: 4, range: [1, 2], hit: 85, crit: 0,  weapon: 'Dawn Mace', heal: 12 },
  rogue:    { title: 'Rogue',    icon: '†', hp: 26, atk: 9,  def: 3, spd: 10, mov: 5, range: [1, 1], hit: 95, crit: 30, weapon: 'Twin Fangs', swift: true },
  brute:    { title: 'Brute',    icon: '♜', hp: 38, atk: 12, def: 4, spd: 4, mov: 3, range: [1, 1], hit: 80, crit: 5,  weapon: 'Iron Maul' },
  skirmisher:{ title: 'Skirmisher',icon: '♟', hp: 26, atk: 9, def: 3, spd: 9, mov: 5, range: [1, 1], hit: 90, crit: 15, weapon: 'Hooked Spear' },
  hexer:    { title: 'Hexer',    icon: '☾', hp: 23, atk: 12, def: 1, spd: 6, mov: 3, range: [1, 2], hit: 82, crit: 10, weapon: 'Grave Hex', splash: 3 },
  warlord:  { title: 'Warlord',  icon: '♛', hp: 52, atk: 14, def: 6, spd: 7, mov: 4, range: [1, 1], hit: 88, crit: 15, weapon: 'Bannerbreaker' },
};

const P = (cls, name, x, y) => ({ side: 'player', cls, name, x, y });
const E = (cls, name, x, y) => ({ side: 'enemy', cls, name, x, y });

export const MISSIONS = [
  {
    id: 'ford',
    title: 'I · The Ember Ford',
    brief: 'Raiders hold the far bank of the Silt. Cross the bridge, break their line, and keep the banner standing.',
    objective: 'Rout every raider',
    map: [
      '..F....~...F',
      '....H..~....',
      '.F.....~.F..',
      '....R..~....',
      '.......=....',
      '..H....~..F.',
      '....F..~....',
      '.F.....~.H..',
      '....K..~....',
    ],
    units: [
      P('knight', 'Ser Branna', 1, 4), P('archer', 'Tilo', 0, 2), P('mage', 'Sef', 0, 6),
      P('cleric', 'Mother Ila', 1, 6), P('rogue', 'Wren', 2, 3),
      E('brute', 'Ghor', 9, 4), E('skirmisher', 'Vess', 8, 2), E('skirmisher', 'Marn', 8, 6),
      E('hexer', 'Old Pell', 10, 4), E('brute', 'Durg', 10, 1), E('skirmisher', 'Ska', 9, 7),
    ],
  },
  {
    id: 'thornwood',
    title: 'II · Thornwood Ambush',
    brief: 'The road home runs through the thornwood, and something has been watching from the trees. Hold the ruins.',
    objective: 'Rout the ambush',
    map: [
      'F..F....F..F',
      '.FF..HH..FF.',
      '..F..RR...F.',
      'F....KK....F',
      '...F....F...',
      '.H..F..F..H.',
      '..F......F..',
      'F...F..F...F',
      '.F...HH...F.',
    ],
    units: [
      P('knight', 'Ser Branna', 5, 4), P('archer', 'Tilo', 4, 3), P('mage', 'Sef', 7, 4),
      P('cleric', 'Mother Ila', 6, 3), P('rogue', 'Wren', 5, 5),
      E('skirmisher', 'Vess', 1, 1), E('skirmisher', 'Marn', 10, 1), E('hexer', 'Old Pell', 10, 7),
      E('brute', 'Ghor', 1, 7), E('skirmisher', 'Ska', 6, 0), E('brute', 'Durg', 5, 8),
    ],
  },
  {
    id: 'keep',
    title: 'III · The Ashen Keep',
    brief: 'Warlord Karsk raised his banner over your keep. Take the courtyard, storm the fort, and bring him down.',
    objective: 'Defeat Warlord Karsk',
    boss: 'Karsk',
    map: [
      '....####....',
      '.F..#KK#..F.',
      '....#..#....',
      '..H.#==#.H..',
      '....R..R....',
      '.F........F.',
      '...SS~~SS...',
      '..H......H..',
      '....K..K....',
    ],
    units: [
      P('knight', 'Ser Branna', 5, 7), P('archer', 'Tilo', 3, 8), P('mage', 'Sef', 8, 8),
      P('cleric', 'Mother Ila', 6, 8), P('rogue', 'Wren', 4, 6),
      E('warlord', 'Karsk', 5, 1), E('hexer', 'Old Pell', 6, 1), E('brute', 'Ghor', 4, 4),
      E('brute', 'Durg', 7, 4), E('skirmisher', 'Vess', 2, 5), E('skirmisher', 'Marn', 9, 5),
    ],
  },
];

export const TIPS = [
  'Forests and forts blunt blades: +DEF and +Avoid for whoever stands in them.',
  'Hills grant +1 range to bows and sigils. Archers on high ground rule a crossing.',
  'A rogue who strikes from beside an ally finds the soft places: +25 crit.',
  'Embermages splash cinders onto every foe beside their target.',
  'Forts mend their holder for 4 HP at the start of each round.',
  'Turn order runs by Speed. Fast units strike first — plan around the queue.',
  'Clerics mend 12 HP at range 1–2. A living cleric is a second health bar.',
  'Check the forecast: it shows damage, hit, crit and the counter before you commit.',
];
