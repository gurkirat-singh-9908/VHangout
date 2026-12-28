export const ROOM = {
  width: 32,
  depth: 32,
  height: 9.2,
  mezzanineY: 4.3,
  mezzanineXMin: -16,
  mezzanineXMax: -3.2,
  mezzanineZMin: -16,
  mezzanineZMax: 7.4,
};

export const COAT_COLORS = [
  '#2f6f52', // Starbucks-ish dark green
  '#8c4a2f', // warm cognac
  '#5d3a58', // plum
  '#3e546d', // slate navy
  '#b37d3b', // mustard brass
  '#6e2f2b', // burgundy
];

export const BODY_TYPES = [
  { id: 'classic', label: 'Classic', torsoTop: 0.11, torsoBot: 0.13, torsoH: 0.72, shoulderW: 0.15, legH: 0.72, scale: 1.0 },
  { id: 'broad', label: 'Broad', torsoTop: 0.17, torsoBot: 0.14, torsoH: 0.76, shoulderW: 0.21, legH: 0.74, scale: 1.04 },
  { id: 'curvy', label: 'Curvy', torsoTop: 0.10, torsoBot: 0.17, torsoH: 0.70, shoulderW: 0.14, legH: 0.70, scale: 0.98 },
  { id: 'tall', label: 'Tall & Slim', torsoTop: 0.095, torsoBot: 0.105, torsoH: 0.84, shoulderW: 0.14, legH: 0.86, scale: 1.08 },
  { id: 'compact', label: 'Compact', torsoTop: 0.13, torsoBot: 0.15, torsoH: 0.60, shoulderW: 0.16, legH: 0.58, scale: 0.88 },
];

export const EMOTES = [
  { id: 'kiss', label: 'Kiss', emoji: '💋' },
  { id: 'lapdance', label: 'Lap Dance', emoji: '💃' },
  { id: 'slap', label: 'Slap', emoji: '👋' },
  { id: 'splash', label: 'Throw Drink', emoji: '💦' },
  { id: 'cheers', label: 'Cheers', emoji: '🥂' },
  { id: 'wave', label: 'Wave', emoji: '✋' },
];

export const WAITER_ROUTES = [
  {
    name: 'Sam (Waiter)',
    color: '#1e4d3b',
    waypoints: [
      { x: 7.5, z: 3.5 },
      { x: 1.8, z: 6.5 },
      { x: -1.8, z: 5.5 },
      { x: -6.5, z: 3.5 },
      { x: -6.5, z: -5.5 },
      { x: -1.6, z: -8.5 },
      { x: 7.5, z: -5.5 },
    ],
  },
  {
    name: 'Ivy (Waitress)',
    color: '#5d3a58',
    waypoints: [
      { x: 7.2, z: -3.2 },
      { x: 0.6, z: 9.2 },
      { x: -6.2, z: 8.6 },
      { x: -1.6, z: 1.2 },
      { x: 1.6, z: -5.8 },
      { x: 7.2, z: 1.2 },
    ],
  },
];

export const DRINK_MENU = {
  coffee: [
    {
      id: 'espresso',
      name: 'Double Espresso',
      price: '$4.00',
      desc: 'Velvety dark crema in a porcelain demitasse.',
      type: 'coffee',
      color: '#2d160c',
      cupColor: '#efe6d8',
    },
    {
      id: 'caramel_latte',
      name: 'Caramel Latte',
      price: '$5.50',
      desc: 'Steamed milk, roasted espresso & warm caramel swirl.',
      type: 'coffee',
      color: '#b87d4b',
      cupColor: '#1e4d3b',
    },
    {
      id: 'iced_mocha',
      name: 'Midnight Mocha',
      price: '$5.75',
      desc: 'Dark cocoa, espresso & chilled cream.',
      type: 'coffee',
      color: '#4a2c1c',
      cupColor: '#d9ccb8',
    },
    {
      id: 'matcha',
      name: 'Emerald Matcha',
      price: '$5.25',
      desc: 'Smooth ceremonial green tea latte.',
      type: 'coffee',
      color: '#4f7c46',
      cupColor: '#f3ece0',
    },
  ],
  beer: [
    {
      id: 'amber_lager',
      name: 'Velvet Amber Lager',
      price: '$7.00',
      desc: 'Crisp malted amber with a creamy foam head.',
      type: 'beer',
      color: '#c97b24',
      cupColor: '#f5dca8',
    },
    {
      id: 'dark_stout',
      name: 'Midnight Roast Stout',
      price: '$7.50',
      desc: 'Notes of espresso, dark chocolate & slow jazz.',
      type: 'beer',
      color: '#1e110a',
      cupColor: '#e8d7bc',
    },
    {
      id: 'craft_ipa',
      name: 'Golden Haze IPA',
      price: '$7.25',
      desc: 'Bright citrus hops poured cold from the tap.',
      type: 'beer',
      color: '#d99e32',
      cupColor: '#fff1cc',
    },
  ],
  classics: [
    {
      id: 'old_fashioned',
      name: 'Smoked Old Fashioned',
      price: '$11.00',
      desc: 'Bourbon, bitters, orange peel & one giant cube.',
      type: 'whiskey',
      color: '#a84f18',
      cupColor: '#f0cfa0',
    },
    {
      id: 'hot_toddy',
      name: 'Jazz Night Toddy',
      price: '$9.50',
      desc: 'Warm honey, lemon, cinnamon & rye.',
      type: 'whiskey',
      color: '#c2842a',
      cupColor: '#f2e4c9',
    },
  ],
};

export const BARTENDER_LINES = [
  'Coming right up, friend. Take it slow tonight.',
  'Freshly poured. Pick a shady booth and unwind.',
  'Good choice. Goes great with the jazz.',
  'On the house? Haha, almost. Enjoy every sip.',
  'Slide into a booth by the movie screen if you like.',
  'Warm cup, cool record. That is the Velvet Roast way.',
];

// Ground floor 8 shady booths + 1 massive entrance booth (10 seats)
// Plus 4 upper floor mezzanine booths
export const BOOTHS = [
  // 4 ground floor left-wall shady booths (under mezzanine)
  { id: 'g1', floor: 0, x: -11.8, z: 3.6, rotY: Math.PI / 2, label: 'Booth 1', seats: 4, artSeed: 1 },
  { id: 'g2', floor: 0, x: -11.8, z: -1.2, rotY: Math.PI / 2, label: 'Booth 2', seats: 4, artSeed: 2 },
  { id: 'g3', floor: 0, x: -11.8, z: -6.0, rotY: Math.PI / 2, label: 'Booth 3', seats: 4, artSeed: 3 },
  { id: 'g4', floor: 0, x: -11.8, z: -10.8, rotY: Math.PI / 2, label: 'Booth 4', seats: 4, artSeed: 4 },

  // 4 ground floor inner/hallway booths
  { id: 'g5', floor: 0, x: 4.5, z: 5.0, rotY: -Math.PI / 2, label: 'Booth 5', seats: 4, artSeed: 5 },
  { id: 'g6', floor: 0, x: 4.5, z: 0.2, rotY: -Math.PI / 2, label: 'Booth 6', seats: 4, artSeed: 6 },
  { id: 'g7', floor: 0, x: 4.5, z: -4.6, rotY: -Math.PI / 2, label: 'Booth 7', seats: 4, artSeed: 7 },
  { id: 'g8', floor: 0, x: -5.4, z: -12.6, rotY: 0, label: 'Booth 8', seats: 4, artSeed: 8 },

  // 4 upper floor (first floor) mezzanine booths
  { id: 'u1', floor: 1, x: -11.8, z: 4.4, rotY: Math.PI / 2, label: 'Loft Booth 1', seats: 4, artSeed: 9 },
  { id: 'u2', floor: 1, x: -11.8, z: -0.4, rotY: Math.PI / 2, label: 'Loft Booth 2', seats: 4, artSeed: 10 },
  { id: 'u3', floor: 1, x: -11.8, z: -5.2, rotY: Math.PI / 2, label: 'Loft Booth 3', seats: 4, artSeed: 11 },
  { id: 'u4', floor: 1, x: -11.8, z: -10.0, rotY: Math.PI / 2, label: 'Loft Booth 4', seats: 4, artSeed: 12 },
];

export const TELEPORT_SPOTS = {
  entrance: { x: 0.6, y: 0, z: 8.6, lookAt: { x: 0.6, y: 1.2, z: 12.2 } },
  hallway: { x: -1.6, y: 0, z: 1.8, lookAt: { x: 4.0, y: 1.5, z: -6.0 } },
  bar: { x: 7.9, y: 0, z: 0.2, lookAt: { x: 12.8, y: 1.6, z: 0.2 } },
  screen: { x: 6.2, y: 0, z: -6.8, lookAt: { x: 11.4, y: 3.8, z: -12.0 } },
  upper: { x: -6.6, y: ROOM.mezzanineY, z: 2.0, lookAt: { x: -11.5, y: ROOM.mezzanineY + 1.2, z: -2.0 } },
  washroom: { x: 0.6, y: 0, z: -12.8, lookAt: { x: 0.6, y: 1.4, z: -19.5 } },
};
