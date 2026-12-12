// Tabla de tipos (generación 6 en adelante) para avisar en el menú de ataques de lo eficaz
// que es cada movimiento contra el rival (spec RF6.11). Solo informa: el daño real lo
// calcula el backend con @smogon/calc, que también aplica excepciones de movimientos concretos.
const CHART = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

const normalize = (type) => (typeof type === 'string' ? type.toLowerCase() : '');

// Multiplicador de un tipo de ataque contra los tipos del defensor (null si no se sabe).
export function getTypeMultiplier(moveType, defenderTypes) {
  const attack = CHART[normalize(moveType)];
  const defenders = (defenderTypes || []).map(normalize).filter(Boolean);
  if (!attack || defenders.length === 0) return null;
  return defenders.reduce((total, type) => total * (attack[type] ?? 1), 1);
}

const MULTIPLIER_TEXT = { 4: '×4', 2: '×2', 0.5: '×½', 0.25: '×¼', 0: '×0' };

// Etiqueta del botón de ataque: eficacia contra el rival y, si no la hay, su prioridad.
// Devuelve { text, tone } con tone 'strong' | 'weak' | 'none' | 'priority', o null.
export function getMoveHint(details, defenderTypes) {
  const category = normalize(details?.category);
  const isStatus = category === 'status' || !(Number(details?.power) > 0);
  if (!isStatus) {
    const multiplier = getTypeMultiplier(details?.type, defenderTypes);
    if (multiplier !== null && multiplier !== 1) {
      const symbol = MULTIPLIER_TEXT[multiplier] || `×${multiplier}`;
      if (multiplier === 0) return { text: `${symbol} No afecta`, tone: 'none' };
      if (multiplier > 1) return { text: `${symbol} Muy eficaz`, tone: 'strong' };
      return { text: `${symbol} Poco eficaz`, tone: 'weak' };
    }
  }
  const priority = Number(details?.priority) || 0;
  if (priority > 0) return { text: `Prioridad +${priority}`, tone: 'priority' };
  return null;
}
