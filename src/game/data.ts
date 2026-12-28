export interface GeneratorDef {
  id: string;
  name: string;
  cost: number;
  prod: number;
  blurb: string;
  hue: string;
}

export interface EraDef {
  name: string;
  from: number;
  to: number;
  tag: string;
}

export interface MilestoneDef {
  pct: number;
  name: string;
}

export interface EraPoint {
  pct: number;
  total: number;
}

export const GENERATORS: readonly GeneratorDef[] = [
  {
    id: 'regolith-heater',
    name: 'Calentador de regolito',
    cost: 10,
    prod: 0.5,
    blurb: 'Calienta el suelo rojo.',
    hue: '#ff7b4a',
  },
  {
    id: 'orbital-mirror',
    name: 'Espejo orbital',
    cost: 60,
    prod: 3,
    blurb: 'Enfoca el sol sobre los polos.',
    hue: '#f5c542',
  },
  {
    id: 'co2-factory',
    name: 'Fábrica de CO₂',
    cost: 350,
    prod: 15,
    blurb: 'Espesa la atmósfera.',
    hue: '#94a3b8',
  },
  {
    id: 'polar-melter',
    name: 'Derretidor polar',
    cost: 2000,
    prod: 80,
    blurb: 'Libera el agua dormida.',
    hue: '#38bdf8',
  },
  {
    id: 'cloud-generator',
    name: 'Generador de nubes',
    cost: 12000,
    prod: 450,
    blurb: 'La primera lluvia se acerca.',
    hue: '#7dd3fc',
  },
  {
    id: 'cyanobacteria',
    name: 'Colonia de cianobacterias',
    cost: 75000,
    prod: 2600,
    blurb: 'Oxígeno, célula a célula.',
    hue: '#34d399',
  },
  {
    id: 'greenhouse-dome',
    name: 'Invernadero cúpula',
    cost: 450000,
    prod: 15000,
    blurb: 'Verde bajo cristal.',
    hue: '#10b981',
  },
  {
    id: 'martian-forest',
    name: 'Bosque marciano',
    cost: 3000000,
    prod: 90000,
    blurb: 'Raíces en otro mundo.',
    hue: '#4ade80',
  },
  {
    id: 'comet-catcher',
    name: 'Capturador de cometas',
    cost: 20000000,
    prod: 550000,
    blurb: 'Trae océanos del cielo.',
    hue: '#fbbf24',
  },
  {
    id: 'artificial-ocean',
    name: 'Océano artificial',
    cost: 150000000,
    prod: 3500000,
    blurb: 'Marte aprende a llover.',
    hue: '#0ea5e9',
  },
  {
    id: 'magnetosphere',
    name: 'Magnetosfera artificial',
    cost: 1200000000,
    prod: 22000000,
    blurb: 'Un escudo para el aire nuevo.',
    hue: '#818cf8',
  },
  {
    id: 'open-city',
    name: 'Ciudad a cielo abierto',
    cost: 10000000000,
    prod: 150000000,
    blurb: 'Respirar sin traje.',
    hue: '#fb923c',
  },
];

export const COST_GROWTH = 1.15;
export const MILESTONE_COUNTS: readonly number[] = [10, 25, 50, 100];
export const GOAL_TOTAL = 4.5e14;

export const ERA_POINTS: readonly EraPoint[] = [
  { pct: 0, total: 0 },
  { pct: 10, total: 2.7e10 },
  { pct: 30, total: 1.9e13 },
  { pct: 55, total: 1.4e14 },
  { pct: 80, total: 3.1e14 },
  { pct: 100, total: GOAL_TOTAL },
];

export const ERAS: readonly EraDef[] = [
  {
    name: 'Era del Calor',
    from: 0,
    to: 10,
    tag: 'Despertar el planeta frío',
  },
  {
    name: 'Era del Agua',
    from: 10,
    to: 30,
    tag: 'El hielo vuelve a fluir',
  },
  {
    name: 'Era del Oxígeno',
    from: 30,
    to: 55,
    tag: 'El suelo se tiñe de verde',
  },
  {
    name: 'Era de la Vida',
    from: 55,
    to: 80,
    tag: 'Bosques y cúpulas habitadas',
  },
  {
    name: 'Era del Nuevo Mundo',
    from: 80,
    to: 100,
    tag: 'Océanos y cielo azul',
  },
];

export const MILESTONES: readonly MilestoneDef[] = [
  { pct: 2, name: 'El hielo empieza a brillar' },
  { pct: 3, name: 'Escarcha en las cumbres' },
  { pct: 4, name: 'Vapor en el ecuador' },
  { pct: 5, name: 'Deshielo de los polos' },
  { pct: 6, name: 'Niebla sobre los valles' },
  { pct: 7, name: 'Nubes en el monte Olimpo' },
  { pct: 8, name: 'Primeras tormentas' },
  { pct: 9, name: 'Cielo cubierto' },
  { pct: 9.5, name: 'Gotas en suspensión' },
  { pct: 10, name: 'La primera lluvia' },
  { pct: 16, name: 'Ríos en el valle Marineris' },
  { pct: 23, name: 'Lagos en el cráter Gale' },
  { pct: 27, name: 'Humedales en Jezero' },
  { pct: 30, name: 'Musgo sobre el regolito' },
  { pct: 38, name: 'Aire que ya huele a tierra' },
  { pct: 46, name: 'Praderas de altura' },
  { pct: 50, name: 'Árboles en los cañones' },
  { pct: 55, name: 'El primer bosque' },
  { pct: 63, name: 'Cúpulas habitadas' },
  { pct: 71, name: 'Nubes permanentes' },
  { pct: 80, name: 'El primer océano' },
  { pct: 87, name: 'Cielo azul al mediodía' },
  { pct: 93, name: 'Magnetosfera estable' },
  { pct: 97, name: 'Ciudad a cielo abierto' },
  { pct: 100, name: 'Marte, un nuevo mundo' },
];

export const PRESTIGE_LADDER: readonly number[] = [1, 2, 3, 5, 8, 12];
export const TAP_BASE_BY_ERA: readonly number[] = [1, 5, 25, 120, 600];

export const SAVE_KEY = 'genesis-terraformar-marte-v1';
export const OFFLINE_RATE = 0.5;
export const OFFLINE_CAP_SEC = 2 * 3600;
export const OFFLINE_MIN_SEC = 90;
export const COMBO_WINDOW_MS = 1400;
export const COMBO_MAX_MULT = 5;
export const BOOST_MULTIPLIER = 7;
export const BOOST_DURATION_MS = 15000;

export const CHARGE_TAPS = 25;
export const TARGET_DURATION_MS = 4000;
export const TARGET_BONUSES = [10, 15, 20] as const;
export const CRIT_BASE_CHANCE = 0.08;
export const CRIT_MULTIPLIER = 5;
export const STORM_DEBUFF_MULT = 0.5;
export const STORM_DURATION_MS = 6000;
export const PG_PER_PRESTIGE = 2;

export interface SynergyDef {
  targetIdx: number; // generator that gets boosted
  sourceIdx: number; // generator providing the boost
  perUnit: number; // e.g. 0.12 = +12% per source unit
  maxBonus: number; // cap on bonus (e.g. 2.0 => up to x3 total)
  label: string;
}

export const SYNERGIES: readonly SynergyDef[] = [
  {
    targetIdx: 0,
    sourceIdx: 1,
    perUnit: 0.15,
    maxBonus: 2.0,
    label: 'Espejos',
  },
  {
    targetIdx: 4,
    sourceIdx: 2,
    perUnit: 0.1,
    maxBonus: 1.5,
    label: 'Fábricas',
  },
  {
    targetIdx: 7,
    sourceIdx: 6,
    perUnit: 0.12,
    maxBonus: 1.8,
    label: 'Invernaderos',
  },
  {
    targetIdx: 11,
    sourceIdx: 10,
    perUnit: 0.15,
    maxBonus: 2.0,
    label: 'Magnetosfera',
  },
];

export type PrestigePerkId =
  'crit_boost' | 'auto_drone' | 'meteor_magnet' | 'synergy_amp' | 'combo_hold' | 'headstart';

export interface PrestigePerkDef {
  id: PrestigePerkId;
  name: string;
  desc: string;
  cost: number; // PG per level
  maxLevel: number;
}

export const PRESTIGE_PERKS: readonly PrestigePerkDef[] = [
  {
    id: 'crit_boost',
    name: 'Núcleo de sobrecarga',
    desc: '+6 % prob. de disparo crítico ×5 por nivel.',
    cost: 1,
    maxLevel: 3,
  },
  {
    id: 'auto_drone',
    name: 'Dron láser automático',
    desc: 'Dispara +2 láseres automáticos por segundo.',
    cost: 1,
    maxLevel: 3,
  },
  {
    id: 'meteor_magnet',
    name: 'Radar orbital',
    desc: '+50 % recompensa en meteoritos, cápsulas y reparaciones.',
    cost: 1,
    maxLevel: 2,
  },
  {
    id: 'synergy_amp',
    name: 'Red de sinergias',
    desc: '+50 % a todos los bonos entre generadores.',
    cost: 2,
    maxLevel: 2,
  },
  {
    id: 'combo_hold',
    name: 'Condensador de combo',
    desc: '+1,2 s de ventana de combo y +1,5 al multiplicador máx.',
    cost: 1,
    maxLevel: 2,
  },
  {
    id: 'headstart',
    name: 'Sonda pionera',
    desc: 'Inicia cada Génesis con 3 Calentadores y 1 Espejo.',
    cost: 2,
    maxLevel: 1,
  },
];
// Bubble tips in priority order, then the notes shown inside dialogs.
export const BUBBLE_TIPS = [
  'target',
  'comet',
  'meteor',
  'bonus',
  'tap',
  'buy',
  'rate',
  'combo',
  'base',
  'progress',
] as const;
export const TIP_IDS = [...BUBBLE_TIPS, 'offline', 'prestige'] as const;
export type BubbleTipId = (typeof BUBBLE_TIPS)[number];
export type TipId = (typeof TIP_IDS)[number];
