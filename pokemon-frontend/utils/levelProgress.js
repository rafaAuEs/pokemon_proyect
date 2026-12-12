// Información de progreso por nivel. Los nombres de zona y líder deben coincidir con
// ZONES en pokebattle-backend/src/services/levelGenerator.js.
export const TOTAL_LEVELS = 100;
export const LEVELS_PER_ZONE = 10;

export const ZONES = [
  { name: 'Bosque Verde', leader: 'Silvano' },
  { name: 'Cueva Roca', leader: 'Petra' },
  { name: 'Costa Azul', leader: 'Marina' },
  { name: 'Central Eléctrica', leader: 'Voltio' },
  { name: 'Volcán Ígneo', leader: 'Brasa' },
  { name: 'Pantano Tóxico', leader: 'Ciénaga' },
  { name: 'Dojo de la Montaña', leader: 'Kenzo' },
  { name: 'Torre Espectral', leader: 'Umbra' },
  { name: 'Cumbre Helada', leader: 'Escarcha' },
  { name: 'Santuario Dragón', leader: 'Draco' },
];

function clampLevel(level) {
  const value = Math.floor(Number(level) || 1);
  return Math.min(TOTAL_LEVELS, Math.max(1, value));
}

export function getCheckpointLevel(level) {
  const safeLevel = clampLevel(level);
  return Math.floor((safeLevel - 1) / LEVELS_PER_ZONE) * LEVELS_PER_ZONE + 1;
}

export function getLevelInfo(level) {
  const safeLevel = clampLevel(level);
  const zoneIndex = Math.floor((safeLevel - 1) / LEVELS_PER_ZONE);
  const zone = ZONES[zoneIndex];
  const checkpointLevel = getCheckpointLevel(safeLevel);
  const leaderLevel = checkpointLevel + LEVELS_PER_ZONE - 1;
  return {
    level: safeLevel,
    zoneIndex,
    zoneName: zone.name,
    leaderName: `Líder ${zone.leader}`,
    stepInZone: safeLevel - checkpointLevel + 1,
    checkpointLevel,
    leaderLevel,
    isLeaderLevel: safeLevel === leaderLevel,
    levelsToLeader: leaderLevel - safeLevel,
  };
}

// Texto de la alerta de derrota según el `checkpoint` ({ from, to }) que devuelve el backend.
export function getDefeatMessage(checkpoint) {
  const base = 'Todos tus Pokémon se han debilitado.';
  if (!checkpoint || !Number.isFinite(checkpoint.to)) return base;
  if (checkpoint.to === checkpoint.from) {
    return `${base} Sigues en el punto de control: nivel ${checkpoint.to}.`;
  }
  return `${base} Vuelves al punto de control: nivel ${checkpoint.to}.`;
}
