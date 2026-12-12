"use strict";

const { Generations, toID } = require('@smogon/calc');

const TOTAL_LEVELS = 100;
const LEVELS_PER_ZONE = 10;
const MAX_STAT_TOTAL = 600;

// Objetivo de suma de estadísticas base: sube de forma lineal del nivel 1 al 100.
const TARGET_START = 255;
const TARGET_END = 580;

// Valores ajustados con un simulador de combates (motor de daño real, orden por Velocidad,
// jugador típico que captura en la hierba): ~96 % de victorias contra entrenadores, ~74 %
// contra líderes, y el equipo base solo no gana a ningún líder desde la zona 2.
//
// Ajustes respecto al objetivo de cada nivel. La hierba tiene 3 especies comunes, 1 poco
// común y 1 rara; sus probabilidades de aparición van en WILD_WEIGHTS (mismo orden).
const WILD_OFFSETS = [-15, -15, -15, 5, 30];
const WILD_WEIGHTS = [25, 25, 25, 15, 10];
const WINDOW = 35;

// Ventaja del jefe sobre el objetivo: va del valor inicial (nivel 1) al final (nivel 100).
const TRAINER_OFFSET_START = 40;
const TRAINER_OFFSET_END = 35;
const LEADER_OFFSET_START = -14;
const LEADER_OFFSET_END = 34;

// Tamaño del equipo del jefe: empieza en *_TEAM_START y suma uno cada *_TEAM_EVERY niveles.
const TRAINER_TEAM_START = 2;
const TRAINER_TEAM_EVERY = 20;
const TRAINER_TEAM_MAX = 5;
const LEADER_TEAM_SIZE = 6; // los líderes siempre llevan el equipo completo

// Arco legendario: el jefe del nivel 50 es un equipo fijo y la hierba de los niveles 40-50
// sube de fuerza para que el jugador pueda hacerle frente.
const LEGEND_LEVEL = 50;
const LEGEND_TEAM = ['mewtwo', 'lugia', 'rayquaza', 'giratina-altered', 'zekrom', 'groudon'];
const LEGEND_BOSS_NAME = 'Maestro Legendario';
const LEGEND_BOSS_SMART_CHANCE = 0.6;
// Sus ataques están limitados para que el combate sea ganable con un equipo bien capturado.
const LEGEND_BOSS_MOVE_CAP = 75;
// Hierba de toda la zona del nivel 50 (41-50): Pokémon capaces de competir con ese equipo.
// Objetivo de suma de estadísticas de comunes y poco común (la rara es un legendario menor).
const LEGEND_WILD_FROM = 41;
const LEGEND_WILD_TARGETS = [560, 560, 560, 600];
// Legendarios menores que pueden aparecer como especie rara de la hierba (nivel 41-50).
const WILD_LEGENDARIES = [
    'articuno', 'zapdos', 'moltres', 'raikou', 'entei', 'suicune', 'regirock', 'regice',
    'registeel', 'latias', 'latios', 'uxie', 'mesprit', 'azelf', 'heatran', 'cresselia'
];

// Probabilidad de que el rival elija su mejor ataque (si no, uno al azar).
const TRAINER_SMART_CHANCE = 0.7;
const LEADER_SMART_CHANCE = 0.75;

// Tope de potencia de los movimientos: sube con el nivel y desaparece en el nivel 80.
const MOVE_CAP_BASE = 50;
const UNCAPPED_MOVES_LEVEL = 80;

const ZONES = [
    { name: 'Bosque Verde', types: ['Grass', 'Bug', 'Normal'], leader: 'Silvano' },
    { name: 'Cueva Roca', types: ['Rock', 'Ground'], leader: 'Petra' },
    { name: 'Costa Azul', types: ['Water', 'Flying'], leader: 'Marina' },
    { name: 'Central Eléctrica', types: ['Electric', 'Steel'], leader: 'Voltio' },
    { name: 'Volcán Ígneo', types: ['Fire', 'Rock'], leader: 'Brasa' },
    { name: 'Pantano Tóxico', types: ['Poison', 'Dark'], leader: 'Ciénaga' },
    { name: 'Dojo de la Montaña', types: ['Fighting', 'Normal'], leader: 'Kenzo' },
    { name: 'Torre Espectral', types: ['Ghost', 'Psychic', 'Fairy'], leader: 'Umbra' },
    { name: 'Cumbre Helada', types: ['Ice', 'Water'], leader: 'Escarcha' },
    { name: 'Santuario Dragón', types: ['Dragon', 'Steel', 'Dark'], leader: 'Draco' }
];

const TRAINER_CLASSES = ['Joven', 'Excursionista', 'Pescador', 'Cazabichos', 'Montañero', 'Dominguera', 'Karateka', 'Médium', 'Esquiadora', 'Domadragón'];
const TRAINER_NAMES = ['Hugo', 'Lía', 'Bruno', 'Nora', 'Iker', 'Vera', 'Marco', 'Alba', 'Teo', 'Sara', 'Leo', 'Inés', 'Dani', 'Olga', 'Pau', 'Rita'];

// Generaciones 1-4 sin legendarios, singulares ni especies que no pueden combatir bien con
// movimientos aleatorios (sus movimientos son de estado o dependen de copiar al rival).
const EXCLUDED = new Set([
    'articuno', 'zapdos', 'moltres', 'mewtwo', 'mew', 'raikou', 'entei', 'suicune', 'lugia',
    'celebi', 'regirock', 'regice', 'registeel', 'latias', 'latios', 'kyogre', 'groudon',
    'rayquaza', 'jirachi', 'deoxys', 'uxie', 'mesprit', 'azelf', 'dialga', 'palkia', 'heatran',
    'regigigas', 'giratina', 'cresselia', 'phione', 'manaphy', 'darkrai', 'shaymin', 'arceus',
    'wormadam', 'shedinja', 'ditto', 'unown', 'wobbuffet', 'wynaut', 'smeargle',
    // Especies inventadas por la comunidad Smogon (CAP) que el Dex de @smogon/calc mezcla
    // con las oficiales; no existen en PokéAPI.
    'arghonaut', 'breezi', 'colossoil', 'cyclohm', 'dorsoil', 'duohm', 'embirch', 'fidgit',
    'flarelm', 'kitsunoh', 'krilowatt', 'monohm', 'nohface', 'privatyke', 'protowatt', 'pyroak',
    'rebble', 'revenankh', 'stratagem', 'syclant', 'syclar', 'tactite', 'voodoll', 'voodoom'
]);

function statTotal(baseStats) {
    return Object.values(baseStats).reduce((sum, value) => sum + value, 0);
}

let cachedSpecies = null;

// Especies candidatas: nombres simples (coinciden con el slug de PokéAPI), datos de gen 9.
function getCandidateSpecies() {
    if (cachedSpecies) return cachedSpecies;
    const gen4 = Generations.get(4);
    const gen9 = Generations.get(9);
    const list = [];
    for (const species of gen4.species) {
        if (!/^[A-Za-z0-9]+$/.test(species.name)) continue;
        const slug = species.name.toLowerCase();
        if (EXCLUDED.has(slug)) continue;
        const current = gen9.species.get(species.id) || species;
        const total = statTotal(current.baseStats);
        if (total > MAX_STAT_TOTAL) continue;
        list.push({ slug, total, types: current.types });
    }
    list.sort((a, b) => a.total - b.total || a.slug.localeCompare(b.slug));
    cachedSpecies = list;
    return list;
}

// Generador pseudoaleatorio con semilla (mulberry32): mismo nivel, mismo contenido.
function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffle(items, random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function getTargetStatTotal(level) {
    const progress = (level - 1) / (TOTAL_LEVELS - 1);
    return Math.round(TARGET_START + (TARGET_END - TARGET_START) * progress);
}

function getZoneIndex(level) {
    return Math.floor((level - 1) / LEVELS_PER_ZONE);
}

function getCheckpointLevel(level) {
    const safeLevel = Math.min(TOTAL_LEVELS, Math.max(1, Math.floor(Number(level) || 1)));
    return getZoneIndex(safeLevel) * LEVELS_PER_ZONE + 1;
}

// Potencia máxima de los movimientos en un nivel (null = sin tope, set competitivo completo).
function getMovePowerCap(level) {
    const safeLevel = Math.min(TOTAL_LEVELS, Math.max(1, Math.floor(Number(level) || 1)));
    if (safeLevel >= UNCAPPED_MOVES_LEVEL) return null;
    return MOVE_CAP_BASE + safeLevel;
}

function getBossOffset(level, leader) {
    const progress = (level - 1) / (TOTAL_LEVELS - 1);
    const [start, end] = leader
        ? [LEADER_OFFSET_START, LEADER_OFFSET_END]
        : [TRAINER_OFFSET_START, TRAINER_OFFSET_END];
    return Math.round(start + (end - start) * progress);
}

function isLegendWildLevel(level) {
    return level >= LEGEND_WILD_FROM && level <= LEGEND_LEVEL;
}

function isLeaderLevel(level) {
    return level % LEVELS_PER_ZONE === 0;
}

function getBossTeamSize(level) {
    const steps = (every) => Math.floor((level - 1) / every);
    return isLeaderLevel(level)
        ? LEADER_TEAM_SIZE
        : Math.min(TRAINER_TEAM_MAX, TRAINER_TEAM_START + steps(TRAINER_TEAM_EVERY));
}

// Elige `count` especies distintas cerca de `target`; primero de los tipos de la zona y, si
// no hay suficientes, amplía la ventana y después admite cualquier tipo.
function pickSpecies({ target, count, types, random, exclude = new Set() }) {
    const species = getCandidateSpecies();
    const chosen = [];
    const take = (candidates) => {
        for (const candidate of shuffle(candidates, random)) {
            if (chosen.length >= count) return;
            if (exclude.has(candidate.slug) || chosen.includes(candidate.slug)) continue;
            chosen.push(candidate.slug);
        }
    };
    // Sin `types` vale cualquier tipo (hierba del tramo legendario).
    const matchesType = (candidate) => !types || candidate.types.some((type) => types.includes(type));

    for (let widen = 0; widen <= 4 && chosen.length < count; widen += 1) {
        const low = target - WINDOW - widen * 25;
        const high = Math.min(MAX_STAT_TOTAL, target + WINDOW + widen * 25);
        take(species.filter((candidate) => candidate.total >= low && candidate.total <= high && matchesType(candidate)));
    }
    if (chosen.length < count) {
        const byDistance = [...species].sort((a, b) => Math.abs(a.total - target) - Math.abs(b.total - target));
        take(byDistance.slice(0, count * 4));
    }
    return chosen;
}

function generateLevel(level) {
    const random = createRandom(level * 7919);
    const zoneIndex = getZoneIndex(level);
    const zone = ZONES[zoneIndex];
    const target = getTargetStatTotal(level);
    const leader = isLeaderLevel(level);
    const stepInZone = level - zoneIndex * LEVELS_PER_ZONE;

    // Hierba: comunes, poco común y rara (ordenadas así, cada una distinta).
    const legendWild = isLegendWildLevel(level);
    const wildPokemon = [];
    WILD_OFFSETS.forEach((offset, index) => {
        if (legendWild && index === WILD_OFFSETS.length - 1) {
            wildPokemon.push(WILD_LEGENDARIES[Math.floor(random() * WILD_LEGENDARIES.length)]);
            return;
        }
        const [slug] = pickSpecies({
            target: legendWild ? LEGEND_WILD_TARGETS[index] : Math.min(MAX_STAT_TOTAL, target + offset),
            count: 1,
            types: legendWild ? null : zone.types,
            random,
            exclude: new Set(wildPokemon)
        });
        wildPokemon.push(slug);
    });
    const rarities = ['común', 'común', 'común', 'poco común', legendWild ? 'legendario' : 'rara'];

    // El jefe lleva primero sus Pokémon más débiles y termina con el más fuerte.
    const bossTarget = Math.min(MAX_STAT_TOTAL, target + getBossOffset(level, leader));
    const legendBoss = level === LEGEND_LEVEL;
    const bossTeam = legendBoss ? [...LEGEND_TEAM] : pickSpecies({
        target: bossTarget,
        count: getBossTeamSize(level),
        types: zone.types,
        random
    }).sort((a, b) => totalOf(a) - totalOf(b));

    const bossName = legendBoss ? LEGEND_BOSS_NAME : leader
        ? `Líder ${zone.leader}`
        : `${TRAINER_CLASSES[zoneIndex]} ${TRAINER_NAMES[Math.floor(random() * TRAINER_NAMES.length)]}`;

    return {
        level,
        name: `${zone.name} ${stepInZone}`,
        zone: zone.name,
        zoneIndex,
        bossName,
        isLeader: leader,
        checkpointLevel: getCheckpointLevel(level),
        targetStatTotal: target,
        wildPokemon,
        wildWeights: WILD_WEIGHTS,
        wildRarities: rarities,
        movePowerCap: getMovePowerCap(level),
        bossSmartChance: legendBoss ? LEGEND_BOSS_SMART_CHANCE : (leader ? LEADER_SMART_CHANCE : TRAINER_SMART_CHANCE),
        bossMovePowerCap: legendBoss ? LEGEND_BOSS_MOVE_CAP : getMovePowerCap(level),
        boss: bossTeam[0],
        bossTeam
    };
}

// Suma de estadísticas base de una especie (también legendarios fuera del pool de candidatas).
function totalOf(slug) {
    const candidate = getCandidateSpecies().find((species) => species.slug === slug);
    if (candidate) return candidate.total;
    const species = Generations.get(9).species.get(toID(slug.replace(/-altered$/, '')));
    return species ? statTotal(species.baseStats) : 0;
}

// Índice elegido según pesos (random devuelve [0, 1)).
function pickWeightedIndex(weights, random = Math.random) {
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = random() * total;
    for (let index = 0; index < weights.length; index += 1) {
        roll -= weights[index];
        if (roll < 0) return index;
    }
    return weights.length - 1;
}

function generateLevels(total = TOTAL_LEVELS) {
    const levels = {};
    for (let level = 1; level <= total; level += 1) {
        levels[level] = generateLevel(level);
    }
    return levels;
}

module.exports = {
    TOTAL_LEVELS,
    LEVELS_PER_ZONE,
    ZONES,
    generateLevel,
    generateLevels,
    getCandidateSpecies,
    getCheckpointLevel,
    getTargetStatTotal,
    getBossTeamSize,
    getMovePowerCap,
    pickWeightedIndex,
    LEGEND_LEVEL,
    LEGEND_TEAM,
    WILD_LEGENDARIES,
    isLeaderLevel,
    statTotalOf: totalOf
};
