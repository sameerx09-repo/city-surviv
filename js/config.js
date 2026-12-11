// Greater Hyderabad Battle Royale — Authentic Surviv.io-Style Configuration

export const WORLD_SIZE = 7680;
export const CHUNK_SIZE = 512;
export const GRID_CELL = 256;
export const TOTAL_COMBATANTS = 48; // Player + 47 AI bots (all start with Fists!)

export const IS_TOUCH_DEVICE =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

// 18 Iconic Greater Hyderabad Landmarks in true relative compass coordinates (0..7680)
export const POIS = [
  { id: 'hussainsagar', name: 'Hussain Sagar', sub: 'Buddha Island · Tank Bund', x: 3920, y: 3420, radius: 560, landmark: 'buddha', tier: 'gold', biome: 'lake' },
  { id: 'charminar', name: 'Charminar', sub: 'Laad Bazaar · Nimrah Café', x: 4160, y: 5560, radius: 540, landmark: 'charminar', tier: 'gold', biome: 'oldcity' },
  { id: 'hitec', name: 'HITEC City', sub: 'Cyber Towers · IKEA', x: 1920, y: 2740, radius: 520, landmark: 'cybertowers', tier: 'gold', biome: 'tech' },
  { id: 'durgam', name: 'Durgam Cheruvu', sub: 'Cable-Stayed Bridge', x: 2380, y: 3320, radius: 420, landmark: 'durgambridge', tier: 'high', biome: 'tech' },
  { id: 'golconda', name: 'Golconda Fort', sub: 'Bala Hissar Citadel', x: 2480, y: 4920, radius: 540, landmark: 'golconda', tier: 'gold', biome: 'hills' },
  { id: 'jubilee', name: 'Jubilee Hills', sub: 'Deccan Boulders · Villas', x: 2740, y: 3820, radius: 460, landmark: 'villa', tier: 'mid', biome: 'hills' },
  { id: 'banjara', name: 'Banjara Hills', sub: 'Road No. 12 · KBR Edge', x: 3340, y: 4040, radius: 450, landmark: 'villa', tier: 'mid', biome: 'hills' },
  { id: 'ameerpet', name: 'Ameerpet', sub: 'Metro Interchange Hub', x: 3260, y: 3060, radius: 420, landmark: 'metrostation', tier: 'mid', biome: 'urban' },
  { id: 'secunderabad', name: 'Secunderabad', sub: 'Clock Tower · Rail Yard · Paradise', x: 4960, y: 2380, radius: 540, landmark: 'clocktower', tier: 'high', biome: 'urban' },
  { id: 'begumpet', name: 'Begumpet Airport', sub: 'Old Runway & Hangars', x: 3780, y: 2340, radius: 520, landmark: 'airport', tier: 'high', biome: 'airport' },
  { id: 'kphb', name: 'Kukatpally (KPHB)', sub: 'North Metro Corridor', x: 2180, y: 1620, radius: 460, landmark: 'kphb', tier: 'mid', biome: 'urban' },
  { id: 'gachibowli', name: 'Gachibowli', sub: 'Stadium & ORR West', x: 1180, y: 3480, radius: 480, landmark: 'gachibowli', tier: 'high', biome: 'tech' },
  { id: 'findist', name: 'Financial District', sub: 'T-Hub · Nanakramguda', x: 1120, y: 4460, radius: 460, landmark: 'thub', tier: 'high', biome: 'tech' },
  { id: 'salarjung', name: 'Salar Jung Museum', sub: 'Musi Riverfront · Nayapul', x: 4280, y: 4960, radius: 400, landmark: 'salarjung', tier: 'mid', biome: 'oldcity' },
  { id: 'falaknuma', name: 'Falaknuma Palace', sub: 'South Hilltop Palace', x: 3920, y: 6360, radius: 460, landmark: 'falaknuma', tier: 'gold', biome: 'oldcity' },
  { id: 'rgia', name: 'Shamshabad (RGIA)', sub: 'South Airport Runway', x: 2740, y: 6820, radius: 520, landmark: 'rgia', tier: 'high', biome: 'airport' },
  { id: 'uppal', name: 'Uppal Stadium', sub: 'Rajiv Gandhi Cricket Arena', x: 6180, y: 3860, radius: 520, landmark: 'uppal', tier: 'gold', biome: 'urban' },
  { id: 'ramoji', name: 'Ramoji Film City', sub: 'Grand Studio Gate · SE ORR', x: 6420, y: 5860, radius: 500, landmark: 'ramoji', tier: 'high', biome: 'hills' }
];

// Equipment Tiers (Surviv.io style!)
export const VEST_TIERS = [
  { level: 0, dr: 0, color: null, label: '-' },
  { level: 1, dr: 0.22, color: '#94a3b8', label: 'L1' },
  { level: 2, dr: 0.36, color: '#475569', label: 'L2' },
  { level: 3, dr: 0.50, color: '#1e293b', label: 'L3' }
];

export const HELMET_TIERS = [
  { level: 0, dr: 0, color: null, label: '-' },
  { level: 1, dr: 0.10, color: '#38bdf8', label: 'L1' },
  { level: 2, dr: 0.18, color: '#ef4444', label: 'L2' },
  { level: 3, dr: 0.26, color: '#eab308', label: 'L3' }
];

export const BACKPACK_TIERS = [
  { level: 0, label: 'L0', color: null, ammoMul: 1.0, biscuit: 5, chai: 2, biryani: 1, frag: 3 },
  { level: 1, label: 'L1', color: '#854d0e', ammoMul: 1.5, biscuit: 10, chai: 4, biryani: 2, frag: 6 },
  { level: 2, label: 'L2', color: '#4d7c0f', ammoMul: 2.2, biscuit: 15, chai: 6, biryani: 3, frag: 9 },
  { level: 3, label: 'L3', color: '#334155', ammoMul: 3.0, biscuit: 25, chai: 10, biryani: 4, frag: 12 }
];

export const BASE_AMMO_CAP = {
  '9mm': 120,
  '12g': 24,
  '556': 90,
  '762': 90
};

export const AMMO_COLORS = {
  '9mm': '#facc15',
  '12g': '#ef4444',
  '556': '#22c55e',
  '762': '#3b82f6'
};

// Weapons (symmetric lethal Surviv.io TTK + movement slowdown when holding heavy guns!)
export const WEAPONS = {
  fists: {
    id: 'fists', name: 'Fists', short: 'FISTS',
    damage: 22, fireRate: 0.25, range: 48, melee: true,
    moveMul: 1.06, color: '#d4a373', barrelLen: 0, tier: 0
  },
  pistol: {
    id: 'pistol', name: 'M9 Deccan', short: 'M9', ammoType: '9mm',
    damage: 14, fireRate: 0.18, magSize: 15, reloadTime: 1.4,
    bulletSpeed: 1080, range: 540, spread: 0.06, pellets: 1, auto: false,
    moveMul: 1.0, color: '#facc15', barrelLen: 17, barrelW: 5, tier: 1
  },
  smg: {
    id: 'smg', name: 'MP5 Charminar', short: 'MP5', ammoType: '9mm',
    damage: 12, fireRate: 0.088, magSize: 30, reloadTime: 1.8,
    bulletSpeed: 1120, range: 520, spread: 0.09, pellets: 1, auto: true,
    moveMul: 0.98, color: '#eab308', barrelLen: 22, barrelW: 6, tier: 2
  },
  shotgun: {
    id: 'shotgun', name: 'M870 Bazaar', short: 'M870', ammoType: '12g',
    damage: 13.5, fireRate: 0.82, magSize: 5, reloadTime: 2.2,
    bulletSpeed: 980, range: 330, spread: 0.21, pellets: 8, auto: false,
    moveMul: 0.95, color: '#ef4444', barrelLen: 27, barrelW: 6.5, tier: 3
  },
  ak47: {
    id: 'ak47', name: 'AK-47 Nizam', short: 'AK47', ammoType: '762',
    damage: 18, fireRate: 0.115, magSize: 30, reloadTime: 2.2,
    bulletSpeed: 1260, range: 740, spread: 0.065, pellets: 1, auto: true,
    moveMul: 0.94, color: '#3b82f6', barrelLen: 28, barrelW: 6, tier: 3
  },
  m416: {
    id: 'm416', name: 'M416 Cyber', short: 'M416', ammoType: '556',
    damage: 15.5, fireRate: 0.09, magSize: 30, reloadTime: 2.0,
    bulletSpeed: 1320, range: 780, spread: 0.048, pellets: 1, auto: true,
    moveMul: 0.95, color: '#22c55e', barrelLen: 27, barrelW: 6, tier: 3
  },
  lmg: {
    id: 'lmg', name: 'PKM Golconda', short: 'PKM', ammoType: '762',
    damage: 17, fireRate: 0.102, magSize: 60, reloadTime: 3.2,
    bulletSpeed: 1220, range: 720, spread: 0.095, pellets: 1, auto: true,
    moveMul: 0.88, color: '#a855f7', barrelLen: 32, barrelW: 7.5, tier: 4
  },
  sniper: {
    id: 'sniper', name: 'Mosin Tank Bund', short: 'MOSIN', ammoType: '762',
    damage: 68, fireRate: 1.15, magSize: 5, reloadTime: 2.5,
    bulletSpeed: 1880, range: 1280, spread: 0.012, pellets: 1, auto: false,
    moveMul: 0.92, color: '#06b6d4', barrelLen: 36, barrelW: 5.5, tier: 4
  },
  frag: {
    id: 'frag', name: 'Mirchi Frag', short: 'FRAG',
    damage: 95, radius: 175, fuse: 2.0, fireRate: 0.65,
    moveMul: 1.04, throwable: true, color: '#ef4444', barrelLen: 0, tier: 2
  }
};

// Consumables (Scarce, high-commitment Surviv.io healing!)
export const CONSUMABLES = {
  biscuit: { id: 'biscuit', name: 'Osmania Biscuit', heal: 15, boost: 0, time: 2.6, moveMul: 0.38 },
  chai: { id: 'chai', name: 'Irani Chai', heal: 0, boost: 25, time: 2.8, moveMul: 0.40 },
  biryani: { id: 'biryani', name: 'Dum Biryani', heal: 100, boost: 25, time: 5.2, moveMul: 0.30 }
};

export const SCOPES = {
  1: 1.0,
  2: 0.78,
  4: 0.60,
  8: 0.45
};

// Brisk Surviv.io-inspired Deccan Heatwave Zone Cadence
export const ZONE_PHASES = [
  { wait: 48, shrink: 30, targetRadius: 2750, dps: 2.5 },
  { wait: 42, shrink: 28, targetRadius: 1750, dps: 4.5 },
  { wait: 34, shrink: 24, targetRadius: 1020, dps: 8.0 },
  { wait: 26, shrink: 22, targetRadius: 460, dps: 13.0 },
  { wait: 20, shrink: 20, targetRadius: 140, dps: 20.0 },
  { wait: 12, shrink: 18, targetRadius: 0, dps: 30.0 }
];

export const BOT_NAMES = [
  'NizamSniper', 'BiryaniBoss', 'ChaiLover99', 'TankBundKing', 'AutoAnna',
  'CyberTechie', 'LaadBazaarOG', 'GolcondaGuard', 'HauMiya', 'SecbadExpress',
  'JubileeAce', 'BanjaraWolf', 'MusiRaider', 'UppalSixer', 'IraniCup',
  'OsmaniaPro', 'DurgamDrift', 'AmeerpetDev', 'KPHBRush', 'ORR_Racer',
  'DeccanHawk', 'FalaknumaX', 'ParadiseChef', 'CharminarKid', 'MetroGlider',
  'BawarchiOp', 'NimrahSip', 'PistaHouse', 'HaleemHero', 'GachibowliGG',
  'T_HubCoder', 'SalarGuard', 'BegumpetAce', 'RamojiStunt', 'PearlHunter',
  'MirchiShot', 'HyderBeast', 'QutbShadow', 'NecklaceRun', 'DeccanRock',
  'NampallyFox', 'KotiClutch', 'MadhapurGG', 'ShamshabadX', 'AbidsScout',
  'BanjaraSniper', 'OldCityFury'
];
