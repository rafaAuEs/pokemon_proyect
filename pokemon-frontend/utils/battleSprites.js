const SHOWDOWN_SPRITE_BASE = 'https://play.pokemonshowdown.com/sprites';
const POKEMON_DB_SPRITE_BASE = 'https://img.pokemondb.net/sprites/home/normal';

function normalizePokemonName(name) {
  return typeof name === 'string'
    ? name.trim().toLowerCase().replace(/\s+/g, '-')
    : '';
}

export function getStaticPokemonSpriteUri(name) {
  const spriteId = normalizePokemonName(name);
  return spriteId ? `${POKEMON_DB_SPRITE_BASE}/${spriteId}.png` : null;
}

export function getBattlePokemonSpriteSources(name, side) {
  const spriteId = normalizePokemonName(name);
  if (!spriteId) return [];

  const directory = side === 'player' ? 'ani-back' : 'ani';
  return [
    `${SHOWDOWN_SPRITE_BASE}/${directory}/${spriteId}.gif`,
    `${POKEMON_DB_SPRITE_BASE}/${spriteId}.png`,
  ];
}
