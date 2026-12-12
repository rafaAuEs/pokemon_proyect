// Qué efecto visual lleva cada movimiento (spec RF6.6). Lógica pura.
// Cualquier movimiento tiene efecto: si no está en la tabla, se elige por categoría
// y se colorea según su tipo.

export const TYPE_EFFECT_COLORS = Object.freeze({
  normal: '#F2EEDC',
  fire: '#FF7A1A',
  water: '#3FA9F5',
  electric: '#FFD21F',
  grass: '#5BCB4C',
  ice: '#A8EEF5',
  fighting: '#E0533A',
  poison: '#B45BD0',
  ground: '#D9A84E',
  flying: '#A9C3FF',
  psychic: '#FF5C9A',
  bug: '#A6C21E',
  rock: '#C2A25A',
  ghost: '#8A6CC0',
  dragon: '#7A5CFF',
  dark: '#6B5646',
  steel: '#C4CFDA',
  fairy: '#FF9BD2',
});

const DEFAULT_COLOR = '#FFFFFF';

export const EFFECT_KINDS = Object.freeze([
  'projectile', 'beam', 'impact', 'slash', 'rain', 'quake', 'drain', 'status',
]);

const BEAM = { kind: 'beam' };
const STREAM = { kind: 'projectile', count: 6, size: 18, stagger: 55 };
const WAVE = { kind: 'projectile', count: 4, size: 84, stagger: 90, opacity: 0.55 };
const SLASH = { kind: 'slash' };
const RAIN = { kind: 'rain' };
const QUAKE = { kind: 'quake' };
const DRAIN = { kind: 'drain' };

const MOVE_OVERRIDES = Object.freeze({
  // Rayos
  'ice-beam': BEAM,
  'hyper-beam': BEAM,
  'solar-beam': BEAM,
  'flash-cannon': BEAM,
  'aurora-beam': BEAM,
  psybeam: BEAM,
  'charge-beam': BEAM,
  'dragon-pulse': BEAM,
  'dark-pulse': BEAM,
  thunderbolt: BEAM,
  'tera-blast': BEAM,
  // Chorros de partículas
  flamethrower: STREAM,
  'fire-blast': STREAM,
  overheat: STREAM,
  ember: STREAM,
  'hydro-pump': STREAM,
  'water-gun': STREAM,
  scald: STREAM,
  'bubble-beam': STREAM,
  'sludge-bomb': STREAM,
  'poison-sting': STREAM,
  // Oleadas que cruzan el campo
  surf: WAVE,
  'muddy-water': WAVE,
  'heat-wave': WAVE,
  'sludge-wave': WAVE,
  'hyper-voice': WAVE,
  'bug-buzz': WAVE,
  boomburst: WAVE,
  hurricane: WAVE,
  'weather-ball': WAVE,
  discharge: WAVE,
  // Cortes
  slash: SLASH,
  'night-slash': SLASH,
  'shadow-claw': SLASH,
  'dragon-claw': SLASH,
  'leaf-blade': SLASH,
  'x-scissor': SLASH,
  'cross-poison': SLASH,
  'psycho-cut': SLASH,
  'aqua-cutter': SLASH,
  'air-slash': SLASH,
  'fury-cutter': SLASH,
  'metal-claw': SLASH,
  'crush-claw': SLASH,
  cut: SLASH,
  'knock-off': SLASH,
  // Caen desde arriba
  thunder: RAIN,
  blizzard: RAIN,
  'rock-slide': RAIN,
  'draco-meteor': RAIN,
  'brave-bird': RAIN,
  // Desde el suelo, con temblor
  earthquake: QUAKE,
  bulldoze: QUAKE,
  magnitude: QUAKE,
  'stomping-tantrum': QUAKE,
  'high-horsepower': QUAKE,
  'earth-power': QUAKE,
  'stone-edge': QUAKE,
  'scorching-sands': QUAKE,
  explosion: QUAKE,
  // Absorben vida
  'giga-drain': DRAIN,
  'mega-drain': DRAIN,
  absorb: DRAIN,
  'leech-life': DRAIN,
  'drain-punch': DRAIN,
  'draining-kiss': DRAIN,
  'horn-leech': DRAIN,
  // Varios proyectiles seguidos
  'rock-blast': { kind: 'projectile', count: 3, size: 24, stagger: 120 },
  'bullet-seed': { kind: 'projectile', count: 5, size: 14, stagger: 80 },
  'icicle-spear': { kind: 'projectile', count: 4, size: 16, stagger: 90 },
  'pin-missile': { kind: 'projectile', count: 4, size: 14, stagger: 90 },
  'razor-leaf': { kind: 'projectile', count: 4, size: 16, stagger: 70 },
  bonemerang: { kind: 'projectile', count: 2, size: 26, stagger: 160 },
  'shadow-ball': { kind: 'projectile', count: 1, size: 40 },
  'aura-sphere': { kind: 'projectile', count: 1, size: 40 },
  'focus-blast': { kind: 'projectile', count: 1, size: 44 },
  'energy-ball': { kind: 'projectile', count: 1, size: 40 },
});

function getDefaultForCategory(category) {
  if (category === 'Special') return { kind: 'projectile', count: 1, size: 30 };
  if (category === 'Status') return { kind: 'status' };
  return { kind: 'impact' };
}

/**
 * @param {{ move?: string, moveType?: string|null, category?: string|null }} moveEvent
 * @returns {{ kind: string, color: string, count?: number, size?: number, stagger?: number, opacity?: number }}
 */
export function getMoveAnimation(moveEvent) {
  const override = MOVE_OVERRIDES[moveEvent?.move];
  const base = override || getDefaultForCategory(moveEvent?.category);
  const color = TYPE_EFFECT_COLORS[moveEvent?.moveType] || DEFAULT_COLOR;
  return { ...base, color };
}
