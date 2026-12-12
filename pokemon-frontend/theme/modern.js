// Estética de Pokémon moderno: fondo azul marino, paneles redondeados y acentos de colores,
// a juego con los sprites animados de Showdown.
export const THEME = {
  // Azul de la marca Pokémon de fondo, con el rojo de la Pokéball y el amarillo del logo.
  appBg: '#152457',
  appBgDeep: '#0C1638',
  card: '#1E3170',
  cardRaised: '#2A3F86',
  cardBorder: 'rgba(255, 255, 255, 0.12)',
  panel: 'rgba(12, 22, 56, 0.86)',
  text: '#FFFFFF',
  textSoft: '#CBD5F0',
  textMuted: '#8C9BC9',
  red: '#E3350D',
  redDark: '#B0280A',
  // Rojo de los botones, algo más oscuro para que el texto blanco pase el contraste AA.
  actionRed: '#D12E0B',
  green: '#1B7F45',
  blue: '#3566CF',
  errorBorder: '#FF8A75',
  errorText: '#FFB4A6',
  // Foco visible al navegar con teclado en la web (spec RF6.11).
  focusRing: { outlineStyle: 'solid', outlineWidth: 3, outlineColor: '#FFCB05', outlineOffset: 2 },
  logoBlue: '#2A5BB8',
  logoBlueDark: '#1B3A7A',
  yellow: '#FFCB05',
  yellowDark: '#C79A00',
  gold: '#F5C542',
  hpGreen: '#3DDC6B',
  hpYellow: '#F7C531',
  hpRed: '#F2453D',
  hpTrack: 'rgba(255, 255, 255, 0.16)',
};

export const TYPE_COLORS = {
  normal: '#9FA19F',
  fire: '#E62829',
  water: '#2980EF',
  electric: '#FAC000',
  grass: '#3FA129',
  ice: '#3DCEF3',
  fighting: '#FF8000',
  poison: '#9141CB',
  ground: '#915121',
  flying: '#81B9EF',
  psychic: '#EF4179',
  bug: '#91A119',
  rock: '#AFA981',
  ghost: '#704170',
  dragon: '#5060E1',
  dark: '#624D4E',
  steel: '#60A1B8',
  fairy: '#EF70EF',
};

export const TYPE_LABELS = {
  normal: 'Normal',
  fire: 'Fuego',
  water: 'Agua',
  electric: 'Eléctrico',
  grass: 'Planta',
  ice: 'Hielo',
  fighting: 'Lucha',
  poison: 'Veneno',
  ground: 'Tierra',
  flying: 'Volador',
  psychic: 'Psíquico',
  bug: 'Bicho',
  rock: 'Roca',
  ghost: 'Fantasma',
  dragon: 'Dragón',
  dark: 'Siniestro',
  steel: 'Acero',
  fairy: 'Hada',
};

// Tipos de color claro sobre los que el texto blanco se lee mal.
const LIGHT_TYPES = new Set(['electric', 'ice', 'rock', 'normal', 'flying']);

export function typeColor(type) {
  return TYPE_COLORS[(type || '').toLowerCase()] || THEME.cardRaised;
}

export function typeTextColor(type) {
  return LIGHT_TYPES.has((type || '').toLowerCase()) ? '#14181F' : '#FFFFFF';
}

export function hpColor(currentHp, maxHp) {
  if (!maxHp || maxHp <= 0) return THEME.textMuted;
  const ratio = currentHp / maxHp;
  if (ratio <= 0.2) return THEME.hpRed;
  if (ratio <= 0.5) return THEME.hpYellow;
  return THEME.hpGreen;
}

// Fondo de la arena por zona: cielo (arriba → horizonte), suelo y plataformas.
const ARENA_SCENES = [
  { sky: ['#8FD3FF', '#D8F1FF'], ground: ['#8BD46A', '#4E9F3D'], platform: '#B6E58C', rim: '#5A9E44' }, // Bosque Verde
  { sky: ['#6B5A4E', '#A88E78'], ground: ['#B99A72', '#7C6247'], platform: '#D4B98F', rim: '#8A6D4D' }, // Cueva Roca
  { sky: ['#5FC4FF', '#D6F4FF'], ground: ['#F2DFA4', '#D9BE77'], platform: '#FFF1C4', rim: '#C9AA5E' }, // Costa Azul
  { sky: ['#2E3550', '#5B6788'], ground: ['#8A93A8', '#5E6679'], platform: '#B9C1D3', rim: '#6C7488' }, // Central Eléctrica
  { sky: ['#B0392B', '#F29A5B'], ground: ['#5B3A33', '#3A2420'], platform: '#8C5A4A', rim: '#4A2C26' }, // Volcán Ígneo
  { sky: ['#4C3D6B', '#8E7BAE'], ground: ['#6E7F4E', '#46552F'], platform: '#94A86B', rim: '#4E5E33' }, // Pantano Tóxico
  { sky: ['#F0A868', '#FFE1B8'], ground: ['#C9A27A', '#9A7652'], platform: '#E8C9A2', rim: '#9C7A55' }, // Dojo de la Montaña
  { sky: ['#1E1838', '#4E3E7A'], ground: ['#3E3558', '#272140'], platform: '#655985', rim: '#2F2850' }, // Torre Espectral
  { sky: ['#A7C8E8', '#EEF7FF'], ground: ['#E4F1FB', '#B8D2E8'], platform: '#FFFFFF', rim: '#9DBAD3' }, // Cumbre Helada
  { sky: ['#2A1B4E', '#7A4FB0'], ground: ['#5A4A6E', '#352A47'], platform: '#8B78A8', rim: '#43365A' }, // Santuario Dragón
];

export function getArenaScene(zoneIndex) {
  const index = Number.isFinite(zoneIndex) ? zoneIndex : 0;
  return ARENA_SCENES[Math.max(0, Math.min(ARENA_SCENES.length - 1, index))];
}

export const cardShadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.28,
  shadowRadius: 14,
  elevation: 6,
};
