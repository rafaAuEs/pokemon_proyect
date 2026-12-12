// Reproductor de eventos de combate (spec RF6.5). Lógica pura, sin React Native,
// para poder probarla con node:test. La UI recibe un "paso" por evento.

export const EVENT_DURATIONS_MS = Object.freeze({
  switch: 700,
  move: 800,
  damage: 800,
  faint: 900,
  catch: 1200,
});

const DEFAULT_EVENT_DURATION_MS = 600;

export function getEventDuration(event) {
  return EVENT_DURATIONS_MS[event?.type] ?? DEFAULT_EVENT_DURATION_MS;
}

export function getPlaybackDuration(events = []) {
  return events.reduce((total, event) => total + getEventDuration(event), 0);
}

function formatName(name) {
  return (name || 'Pokémon').replace(/-/g, ' ').toUpperCase();
}

function sideState(name, hp, maxHp) {
  if (!name) return null;
  return {
    name,
    hp,
    maxHp,
    fainted: Number.isFinite(hp) && hp <= 0,
  };
}

export function createDisplayFromBattle(battle) {
  return {
    player: sideState(battle?.currentPokemonName, battle?.playerHp, battle?.playerMaxHp),
    enemy: sideState(battle?.enemyPokemonName, battle?.enemyHp, battle?.enemyMaxHp),
  };
}

export function applyBattleEvent(display, event) {
  const next = { player: display?.player ?? null, enemy: display?.enemy ?? null };

  switch (event?.type) {
    case 'switch':
      next[event.side] = {
        name: event.pokemon,
        hp: event.hp,
        maxHp: event.maxHp,
        fainted: event.hp <= 0,
      };
      return next;
    case 'damage': {
      const current = next[event.target] ?? { name: event.pokemon, fainted: false };
      next[event.target] = { ...current, hp: event.hpAfter, maxHp: event.maxHp };
      return next;
    }
    case 'faint': {
      const current = next[event.side] ?? { name: event.pokemon, maxHp: 0 };
      next[event.side] = { ...current, hp: 0, fainted: true };
      return next;
    }
    default:
      return next;
  }
}

export function getEventCaption(event) {
  const name = formatName(event?.pokemon);

  switch (event?.type) {
    case 'switch':
      return event.side === 'player'
        ? `¡Adelante, ${name}!`
        : `¡${name} entra en combate!`;
    case 'move': {
      const moveName = (event.moveName || event.move || '').toUpperCase();
      return event.side === 'player'
        ? `¡${name} usa ${moveName}!`
        : `¡El ${name} enemigo usa ${moveName}!`;
    }
    case 'damage':
      if (event.isImmune || event.effectiveness === 0) return `No afecta a ${name}...`;
      if (event.isCritical) return `¡Golpe crítico! ${name} pierde ${event.amount} PS.`;
      if (event.effectiveness > 1) return `¡Es muy eficaz! ${name} pierde ${event.amount} PS.`;
      if (event.effectiveness < 1) return `No es muy eficaz... ${name} pierde ${event.amount} PS.`;
      return `${name} pierde ${event.amount} PS.`;
    case 'faint':
      return `¡${name} se ha debilitado!`;
    case 'catch':
      return event.caught
        ? `¡Ya está! ¡${name} ha sido atrapado!`
        : `¡Oh, no! ${name} se ha escapado de la Pokéball.`;
    default:
      return '';
  }
}

/**
 * Reproduce `events` en orden: llama a `onStep` al empezar cada evento y a
 * `onComplete` cuando termina el último. Devuelve una función que cancela la reproducción.
 */
export function playBattleEvents({
  events = [],
  initialDisplay,
  playId = 0,
  onStep,
  onComplete,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let display = initialDisplay;
  let index = 0;
  let timer = null;
  let active = true;

  const next = () => {
    timer = null;
    if (!active) return;
    if (index >= events.length) {
      active = false;
      onComplete?.();
      return;
    }

    const event = events[index];
    const duration = getEventDuration(event);
    display = applyBattleEvent(display, event);
    onStep?.({
      event,
      index,
      stepKey: `${playId}:${index}`,
      display,
      caption: getEventCaption(event),
      duration,
    });
    index += 1;
    timer = setTimer(next, duration);
  };

  next();

  return () => {
    active = false;
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
}
