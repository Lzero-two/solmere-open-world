// Core world configuration, biome definitions, landmarks, quests, and lighting palettes
// for Solmere: Horizon of Five Realms.

export const WORLD_SIZE = 680;
export const WORLD_HALF = WORLD_SIZE * 0.5;
export const WATER_LEVEL = 0.0;
export const TERRAIN_SEGMENTS = 220;

export const BIOMES = [
  {
    id: 'village',
    name: 'Hearthwind Coast',
    subtitle: 'Sunlit Terraces & Windmill Harbor',
    center: { x: -135, z: 118 },
    radius: 115,
    colorHex: '#63a64f',
    accentHex: '#e8b057',
  },
  {
    id: 'forest',
    name: 'Verdant Weald',
    subtitle: 'Ancient Canopy & Mossy Hollows',
    center: { x: -148, z: -102 },
    radius: 125,
    colorHex: '#2f7a44',
    accentHex: '#7ef2a6',
  },
  {
    id: 'lake',
    name: 'Mirrormere Basin',
    subtitle: 'Azure Inland Sea & Lumen Isle',
    center: { x: 4, z: 18 },
    radius: 108,
    colorHex: '#2187b8',
    accentHex: '#7ee6ff',
  },
  {
    id: 'canyon',
    name: 'Cindersteppe Ruins',
    subtitle: 'Ochre Mesas & Solar Obelisk',
    center: { x: 148, z: 86 },
    radius: 125,
    colorHex: '#cc6e3e',
    accentHex: '#ffbe55',
  },
  {
    id: 'peaks',
    name: 'Frostcrown Peaks',
    subtitle: 'Alpine Ridge & Astrolabe Citadel',
    center: { x: 18, z: -172 },
    radius: 130,
    colorHex: '#d5e5f2',
    accentHex: '#ffd86b',
  },
];

// Named elevation pads flattened cleanly during terrain generation so buildings and shrines sit flush.
export const FLAT_PADS = [
  { id: 'hearthwind_square', x: -136, z: 118, radius: 34, blend: 24, targetY: 8.5 },
  { id: 'hearthwind_dock', x: -84, z: 96, radius: 14, blend: 16, targetY: 1.8 },
  { id: 'overlook_ridge', x: -158, z: 182, radius: 18, blend: 22, targetY: 24.5 },
  { id: 'lumen_isle', x: 8, z: 14, radius: 22, blend: 18, targetY: 5.5 },
  { id: 'elder_canopy', x: -152, z: -108, radius: 26, blend: 24, targetY: 15.0 },
  { id: 'cinder_plaza', x: 154, z: 82, radius: 28, blend: 24, targetY: 14.5 },
  { id: 'cinder_arch_pad', x: 112, z: 128, radius: 16, blend: 18, targetY: 10.5 },
  { id: 'frost_citadel', x: 18, z: -178, radius: 28, blend: 26, targetY: 58.0 },
  { id: 'frost_camp', x: -32, z: -118, radius: 16, blend: 18, targetY: 26.0 },
  { id: 'north_causeway', x: 14, z: -88, radius: 16, blend: 16, targetY: 9.0 },
  { id: 'east_landing', x: 96, z: 42, radius: 15, blend: 15, targetY: 6.5 },
];

// Connected Sunroad network spanning all five realms and crossing Mirrormere via arched stone viaducts.
export const ROAD_NETWORK = [
  // Overlook ridge down into Hearthwind Village square
  [
    [-158, 182],
    [-152, 160],
    [-144, 139],
    [-136, 118],
  ],
  // Hearthwind Village northeast to Harbor & Southwest Viaduct into Lumen Isle
  [
    [-136, 118],
    [-108, 102],
    [-82, 82],
    [-54, 58],
    [-24, 34],
    [8, 14],
  ],
  // Lumen Isle east across Eastern Viaduct to Cindersteppe Ruins
  [
    [8, 14],
    [42, 24],
    [74, 34],
    [98, 44],
    [124, 62],
    [154, 82],
  ],
  // Cindersteppe spur south to Archway Oasis
  [
    [154, 82],
    [138, 108],
    [112, 128],
  ],
  // Hearthwind Village north along West Timber Road into Verdant Weald
  [
    [-136, 118],
    [-154, 68],
    [-162, 12],
    [-160, -48],
    [-152, -108],
  ],
  // Verdant Weald east to Frostcrown Base & Winding Alpine Switchback to Citadel
  [
    [-152, -108],
    [-102, -112],
    [-56, -116],
    [-32, -118],
    [14, -88],
    [54, -114],
    [66, -148],
    [46, -168],
    [18, -178],
  ],
  // Lumen Isle north across Northern Bridge to Frostcrown Foothills
  [
    [8, 14],
    [10, -24],
    [12, -58],
    [14, -88],
  ],
];

// Bridge spans over Mirrormere Basin for viaduct construction and seamless physics.
export const BRIDGES = [
  {
    id: 'west_viaduct',
    name: 'Hearthwind Viaduct',
    start: { x: -78, z: 79 },
    end: { x: -10, z: 26 },
    deckY: 6.8,
    width: 6.4,
    arches: 5,
  },
  {
    id: 'east_viaduct',
    name: 'Sunarch Viaduct',
    start: { x: 24, z: 19 },
    end: { x: 89, z: 40 },
    deckY: 6.6,
    width: 6.2,
    arches: 4,
  },
  {
    id: 'north_viaduct',
    name: 'Starbridge Causeway',
    start: { x: 9, z: -6 },
    end: { x: 13, z: -76 },
    deckY: 7.4,
    width: 6.2,
    arches: 5,
  },
];

// Five Waystone Shrines (also major fast-travel points and main quest targets).
export const WAYSTONES = [
  {
    id: 'shrine_hearthwind',
    name: 'Hearthwind Waystone',
    biome: 'village',
    x: -120,
    z: 109,
    color: 0xffc857,
    discovered: true,
    activated: true,
  },
  {
    id: 'shrine_lumen',
    name: 'Lumen Spire Waystone',
    biome: 'lake',
    x: -4,
    z: 20,
    color: 0x4de6ff,
    discovered: true,
    activated: false,
  },
  {
    id: 'shrine_verdant',
    name: 'Elder Canopy Waystone',
    biome: 'forest',
    x: -140,
    z: -98,
    color: 0x6dff96,
    discovered: false,
    activated: false,
  },
  {
    id: 'shrine_cinder',
    name: 'Solar Obelisk Waystone',
    biome: 'canyon',
    x: 141,
    z: 78,
    color: 0xff7b3b,
    discovered: false,
    activated: false,
  },
  {
    id: 'shrine_frost',
    name: 'Astrolabe Summit Waystone',
    biome: 'peaks',
    x: 18,
    z: -162,
    color: 0xffe27a,
    discovered: false,
    activated: false,
  },
];

export const LANDMARKS = [
  { id: 'windmill', name: 'Hearthwind Mill', icon: 'mill', x: -151, z: 104, biome: 'village' },
  { id: 'lighthouse', name: 'Lumen Spire', icon: 'tower', x: 10, z: 10, biome: 'lake' },
  { id: 'canopy', name: 'Elder Canopy', icon: 'tree', x: -156, z: -114, biome: 'forest' },
  { id: 'obelisk', name: 'Solar Obelisk', icon: 'obelisk', x: 162, z: 80, biome: 'canyon' },
  { id: 'citadel', name: 'Astrolabe Citadel', icon: 'citadel', x: 18, z: -182, biome: 'peaks' },
];

export const NPC_DEFS = [
  {
    id: 'elder_alwin',
    name: 'Elder Alwin',
    role: 'Village Chronicler',
    x: -133,
    z: 117,
    facing: 0.4,
    cloakColor: 0x2c5c8f,
    tunicColor: 0xe6d8b5,
    greeting:
      'Welcome, Wayfarer! Four ancient Sundial Shrines have dimmed across Solmere. Take your Zephyr Skiff across Mirrormere and rekindle the Astrolabe on Frostcrown Peaks.',
    questId: 'main_shrines',
  },
  {
    id: 'herbalist_linna',
    name: 'Linna',
    role: 'Weald Herbalist',
    x: -143,
    z: 123,
    facing: -0.7,
    cloakColor: 0x2f7d4c,
    tunicColor: 0xf0e4c8,
    greeting:
      'Moondew Blooms glow beneath the Elder Canopy to the north. Bring me 4 blooms and I will brew Sunleaf Elixirs for the snow peaks!',
    questId: 'side_herbs',
  },
  {
    id: 'smith_torin',
    name: 'Torin',
    role: 'Skiff Artificer',
    x: -125,
    z: 125,
    facing: -2.2,
    cloakColor: 0x9c422c,
    tunicColor: 0x454952,
    greeting:
      'Press [V] anywhere to summon your Zephyr Skiff—it glides right over Mirrormere water! Bring 3 Cinder Shards from the eastern mesas to supercharge its turbines.',
    questId: 'side_shards',
  },
  {
    id: 'mariner_mara',
    name: 'Mara',
    role: 'Harbor Navigator',
    x: -86,
    z: 96,
    facing: 1.1,
    cloakColor: 0x1e748c,
    tunicColor: 0xded4bf,
    greeting:
      'Lumen Spire stands straight across the western viaduct. Spot the golden chests tucked beneath cliffs and arches—every route rewards keen eyes!',
    questId: 'side_chests',
  },
];

export const TIME_PRESETS = [
  {
    id: 'morning',
    label: 'Golden Morning',
    hour: 9.2,
    sunAzimuth: 0.65,
    sunElevation: 0.56,
    skyTop: 0x2b74c9,
    skyHorizon: 0xbfe4f7,
    sunColor: 0xfff1cc,
    sunIntensity: 2.35,
    hemiSky: 0x99d0ff,
    hemiGround: 0x5c6e46,
    hemiIntensity: 0.95,
    fogColor: 0xaad4eb,
    fogDensity: 0.00175,
    waterShallow: 0x25a8a3,
    waterDeep: 0x104c80,
    starAlpha: 0.0,
    lampGlow: 0.25,
  },
  {
    id: 'afternoon',
    label: 'Crisp Afternoon',
    hour: 15.4,
    sunAzimuth: -0.78,
    sunElevation: 0.46,
    skyTop: 0x2068c4,
    skyHorizon: 0xdbe9f2,
    sunColor: 0xffe4b3,
    sunIntensity: 2.5,
    hemiSky: 0x8cc7ff,
    hemiGround: 0x615943,
    hemiIntensity: 0.92,
    fogColor: 0xbcd8e6,
    fogDensity: 0.00165,
    waterShallow: 0x1da8a8,
    waterDeep: 0x0d497d,
    starAlpha: 0.0,
    lampGlow: 0.35,
  },
  {
    id: 'sunset',
    label: 'Amber Twilight',
    hour: 18.6,
    sunAzimuth: -1.12,
    sunElevation: 0.17,
    skyTop: 0x26346e,
    skyHorizon: 0xf7995e,
    sunColor: 0xffa057,
    sunIntensity: 2.35,
    hemiSky: 0xd98777,
    hemiGround: 0x3b2c3d,
    hemiIntensity: 0.78,
    fogColor: 0xd98968,
    fogDensity: 0.0019,
    waterShallow: 0x2c7d94,
    waterDeep: 0x162f5c,
    starAlpha: 0.42,
    lampGlow: 1.45,
  },
  {
    id: 'starlight',
    label: 'Aurora Night',
    hour: 22.8,
    sunAzimuth: 1.35,
    sunElevation: 0.38,
    skyTop: 0x09122b,
    skyHorizon: 0x1d3f6b,
    sunColor: 0x9ec8ff,
    sunIntensity: 1.05,
    hemiSky: 0x3a64a3,
    hemiGround: 0x182130,
    hemiIntensity: 0.65,
    fogColor: 0x172f52,
    fogDensity: 0.0021,
    waterShallow: 0x124c6b,
    waterDeep: 0x071a38,
    starAlpha: 1.0,
    lampGlow: 2.2,
  },
];

export const WEATHER_MODES = [
  { id: 'clear', label: 'Clear Skies', fogBoost: 1.0, windScale: 1.0, rainCount: 0 },
  { id: 'breeze', label: 'Zephyr Breeze', fogBoost: 1.05, windScale: 1.85, rainCount: 0 },
  { id: 'mist', label: 'Misty Drizzle', fogBoost: 1.45, windScale: 1.3, rainCount: 1 },
];

export const ITEM_CATALOG = {
  moondew: { name: 'Moondew Bloom', icon: '✿', color: '#74f5a8', desc: 'Luminous blossom from Verdant Weald.' },
  cinder_shard: { name: 'Cinder Shard', icon: '◆', color: '#ff8a47', desc: 'Sun-charged crystal from Cindersteppe.' },
  frost_quartz: { name: 'Frost Quartz', icon: '✦', color: '#8ce3ff', desc: 'Resonant alpine prism from Frostcrown.' },
  sunleaf_elixir: { name: 'Sunleaf Elixir', icon: '⚗', color: '#ffd95e', desc: 'Restores 45 HP and refills Stamina.' },
  ancient_relic: { name: 'Sundial Relic', icon: '☼', color: '#ffcb47', desc: 'Recovered from a hidden treasure chest.' },
};
