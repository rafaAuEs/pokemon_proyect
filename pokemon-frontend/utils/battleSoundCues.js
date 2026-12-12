// Qué sonidos acompañan a cada evento de combate (lógica pura, sin expo-audio).
// Cada "cue" es { sound } (efecto local) o { cry } (grito del Pokémon), con un retraso opcional.

const CRY_BASE_URL = 'https://play.pokemonshowdown.com/audio/cries';

export function getPokemonCryUri(name) {
  const id = typeof name === 'string' ? name.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  return id ? `${CRY_BASE_URL}/${id}.mp3` : null;
}

function getMoveSound(category) {
  if (category === 'Physical') return 'attack-physical';
  if (category === 'Special') return 'attack-special';
  return 'status';
}

function getHitSound(event) {
  if (event.isImmune || event.effectiveness === 0 || !(event.amount > 0)) return null;
  if (event.isCritical) return 'critical';
  if (event.effectiveness > 1) return 'hit-super';
  if (event.effectiveness < 1) return 'hit-weak';
  return 'hit';
}

export function getSoundCuesForEvent(event) {
  switch (event?.type) {
    case 'switch':
      return [
        { sound: 'switch', delayMs: 0 },
        { cry: event.pokemon, delayMs: 300 },
      ];
    case 'move':
      return [{ sound: getMoveSound(event.category), delayMs: 0 }];
    case 'damage': {
      const sound = getHitSound(event);
      return sound ? [{ sound, delayMs: 0 }] : [];
    }
    case 'faint':
      return [
        { cry: event.pokemon, delayMs: 0 },
        { sound: 'faint', delayMs: 250 },
      ];
    case 'catch':
      return [
        { sound: 'throw', delayMs: 0 },
        { sound: event.caught ? 'catch-success' : 'catch-fail', delayMs: 550 },
      ];
    default:
      return [];
  }
}
