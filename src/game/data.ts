import { tr } from '../i18n';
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
    name: tr('Calentador de regolito', 'Regolith heater'),
    cost: 10,
    prod: 0.5,
    blurb: tr('Calienta el suelo rojo.', 'Warms the red soil.'),
    hue: '#ff7b4a',
  },
  {
    id: 'orbital-mirror',
    name: tr('Espejo orbital', 'Orbital mirror'),
    cost: 60,
    prod: 3,
    blurb: tr('Enfoca el sol sobre los polos.', 'Focuses sunlight on the poles.'),
    hue: '#f5c542',
  },
  {
    id: 'co2-factory',
    name: tr('Fábrica de CO₂', 'CO₂ factory'),
    cost: 350,
    prod: 15,
    blurb: tr('Espesa la atmósfera.', 'Thickens the atmosphere.'),
    hue: '#94a3b8',
  },
  {
    id: 'polar-melter',
    name: tr('Derretidor polar', 'Polar melter'),
    cost: 2000,
    prod: 80,
    blurb: tr('Libera el agua dormida.', 'Frees the sleeping water.'),
    hue: '#38bdf8',
  },
  {
    id: 'cloud-generator',
    name: tr('Generador de nubes', 'Cloud generator'),
    cost: 12000,
    prod: 450,
    blurb: tr('La primera lluvia se acerca.', 'The first rain is coming.'),
    hue: '#7dd3fc',
  },
  {
    id: 'cyanobacteria',
    name: tr('Colonia de cianobacterias', 'Cyanobacteria colony'),
    cost: 75000,
    prod: 2600,
    blurb: tr('Oxígeno, célula a célula.', 'Oxygen, cell by cell.'),
    hue: '#34d399',
  },
  {
    id: 'greenhouse-dome',
    name: tr('Invernadero cúpula', 'Greenhouse dome'),
    cost: 450000,
    prod: 15000,
    blurb: tr('Verde bajo cristal.', 'Green under glass.'),
    hue: '#10b981',
  },
  {
    id: 'martian-forest',
    name: tr('Bosque marciano', 'Martian forest'),
    cost: 3000000,
    prod: 90000,
    blurb: tr('Raíces en otro mundo.', 'Roots on another world.'),
    hue: '#4ade80',
  },
  {
    id: 'comet-catcher',
    name: tr('Capturador de cometas', 'Comet catcher'),
    cost: 20000000,
    prod: 550000,
    blurb: tr('Trae océanos del cielo.', 'Brings oceans from the sky.'),
    hue: '#fbbf24',
  },
  {
    id: 'artificial-ocean',
    name: tr('Océano artificial', 'Artificial ocean'),
    cost: 150000000,
    prod: 3500000,
    blurb: tr('Marte aprende a llover.', 'Mars learns to rain.'),
    hue: '#0ea5e9',
  },
  {
    id: 'magnetosphere',
    name: tr('Magnetosfera artificial', 'Artificial magnetosphere'),
    cost: 1200000000,
    prod: 22000000,
    blurb: tr('Un escudo para el aire nuevo.', 'A shield for the new air.'),
    hue: '#818cf8',
  },
  {
    id: 'open-city',
    name: tr('Ciudad a cielo abierto', 'Open-air city'),
    cost: 10000000000,
    prod: 150000000,
    blurb: tr('Respirar sin traje.', 'Breathing without a suit.'),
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
    name: tr('Era del Calor', 'Heat Era'),
    from: 0,
    to: 10,
    tag: tr('Despertar el planeta frío', 'Waking the cold planet'),
  },
  {
    name: tr('Era del Agua', 'Water Era'),
    from: 10,
    to: 30,
    tag: tr('El hielo vuelve a fluir', 'Ice flows again'),
  },
  {
    name: tr('Era del Oxígeno', 'Oxygen Era'),
    from: 30,
    to: 55,
    tag: tr('El suelo se tiñe de verde', 'The soil turns green'),
  },
  {
    name: tr('Era de la Vida', 'Life Era'),
    from: 55,
    to: 80,
    tag: tr('Bosques y cúpulas habitadas', 'Forests and inhabited domes'),
  },
  {
    name: tr('Era del Nuevo Mundo', 'New World Era'),
    from: 80,
    to: 100,
    tag: tr('Océanos y cielo azul', 'Oceans and blue sky'),
  },
];

export const MILESTONES: readonly MilestoneDef[] = [
  { pct: 2, name: tr('El hielo empieza a brillar', 'The ice starts to shine') },
  { pct: 3, name: tr('Escarcha en las cumbres', 'Frost on the peaks') },
  { pct: 4, name: tr('Vapor en el ecuador', 'Steam at the equator') },
  { pct: 5, name: tr('Deshielo de los polos', 'The poles thaw') },
  { pct: 6, name: tr('Niebla sobre los valles', 'Fog over the valleys') },
  { pct: 7, name: tr('Nubes en el monte Olimpo', 'Clouds on Olympus Mons') },
  { pct: 8, name: tr('Primeras tormentas', 'First storms') },
  { pct: 9, name: tr('Cielo cubierto', 'Overcast sky') },
  { pct: 9.5, name: tr('Gotas en suspensión', 'Droplets in the air') },
  { pct: 10, name: tr('La primera lluvia', 'The first rain') },
  { pct: 16, name: tr('Ríos en el valle Marineris', 'Rivers in Valles Marineris') },
  { pct: 23, name: tr('Lagos en el cráter Gale', 'Lakes in Gale crater') },
  { pct: 27, name: tr('Humedales en Jezero', 'Wetlands in Jezero') },
  { pct: 30, name: tr('Musgo sobre el regolito', 'Moss on the regolith') },
  { pct: 38, name: tr('Aire que ya huele a tierra', 'Air that smells of earth') },
  { pct: 46, name: tr('Praderas de altura', 'Highland meadows') },
  { pct: 50, name: tr('Árboles en los cañones', 'Trees in the canyons') },
  { pct: 55, name: tr('El primer bosque', 'The first forest') },
  { pct: 63, name: tr('Cúpulas habitadas', 'Inhabited domes') },
  { pct: 71, name: tr('Nubes permanentes', 'Permanent clouds') },
  { pct: 80, name: tr('El primer océano', 'The first ocean') },
  { pct: 87, name: tr('Cielo azul al mediodía', 'Blue sky at noon') },
  { pct: 93, name: tr('Magnetosfera estable', 'Stable magnetosphere') },
  { pct: 97, name: tr('Ciudad a cielo abierto', 'Open-air city') },
  { pct: 100, name: tr('Marte, un nuevo mundo', 'Mars, a new world') },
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
    label: tr('Espejos', 'Mirrors'),
  },
  {
    targetIdx: 4,
    sourceIdx: 2,
    perUnit: 0.1,
    maxBonus: 1.5,
    label: tr('Fábricas', 'Factories'),
  },
  {
    targetIdx: 7,
    sourceIdx: 6,
    perUnit: 0.12,
    maxBonus: 1.8,
    label: tr('Invernaderos', 'Greenhouses'),
  },
  {
    targetIdx: 11,
    sourceIdx: 10,
    perUnit: 0.15,
    maxBonus: 2.0,
    label: tr('Magnetosfera', 'Magnetosphere'),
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
    name: tr('Núcleo de sobrecarga', 'Overload core'),
    desc: tr('+6 % prob. de disparo crítico ×5 por nivel.', '+6% chance of a ×5 critical shot per level.'),
    cost: 1,
    maxLevel: 3,
  },
  {
    id: 'auto_drone',
    name: tr('Dron láser automático', 'Automatic laser drone'),
    desc: tr('Dispara +2 láseres automáticos por segundo.', 'Fires +2 automatic lasers per second.'),
    cost: 1,
    maxLevel: 3,
  },
  {
    id: 'meteor_magnet',
    name: tr('Radar orbital', 'Orbital radar'),
    desc: tr('+50 % recompensa en meteoritos, cápsulas y reparaciones.', '+50% reward from meteors, pods and repairs.'),
    cost: 1,
    maxLevel: 2,
  },
  {
    id: 'synergy_amp',
    name: tr('Red de sinergias', 'Synergy network'),
    desc: tr('+50 % a todos los bonos entre generadores.', '+50% to every bonus between generators.'),
    cost: 2,
    maxLevel: 2,
  },
  {
    id: 'combo_hold',
    name: tr('Condensador de combo', 'Combo capacitor'),
    desc: tr('+1,2 s de ventana de combo y +1,5 al multiplicador máx.', '+1.2 s combo window and +1.5 to the max multiplier.'),
    cost: 1,
    maxLevel: 2,
  },
  {
    id: 'headstart',
    name: tr('Sonda pionera', 'Pioneer probe'),
    desc: tr('Inicia cada Génesis con 3 Calentadores y 1 Espejo.', 'Start every Genesis with 3 Heaters and 1 Mirror.'),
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
