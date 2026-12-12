"use strict";

const { Generations, Pokemon, toID } = require('@smogon/calc');

const GENERATION = Generations.get(9);
const LEVEL = 50;
const IVS = Object.freeze({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });
const EVS = Object.freeze({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
const API_STAT_IDS = {
    hp: 'hp',
    attack: 'atk',
    defense: 'def',
    'special-attack': 'spa',
    'special-defense': 'spd',
    speed: 'spe'
};
const DEFAULT_FORM_ALIASES = {
    deoxysnormal: 'deoxys',
    wormadamplant: 'wormadam',
    giratinaaltered: 'giratina',
    shayminland: 'shaymin',
    basculinredstriped: 'basculin',
    darmanitanstandard: 'darmanitan',
    tornadusincarnate: 'tornadus',
    thundurusincarnate: 'thundurus',
    landorusincarnate: 'landorus',
    keldeoordinary: 'keldeo',
    meloettaaria: 'meloetta',
    meowsticmale: 'meowstic',
    aegislashshield: 'aegislash',
    pumpkabooaverage: 'pumpkaboo',
    gourgeistaverage: 'gourgeist',
    zygarde50: 'zygarde',
    oricoriobaile: 'oricorio',
    lycanrocmidday: 'lycanroc',
    wishiwashisolo: 'wishiwashi',
    toxtricityamped: 'toxtricity',
    eiscueice: 'eiscue',
    indeedeemale: 'indeedee',
    morpekofullbelly: 'morpeko',
    urshifusinglestrike: 'urshifu',
    basculegionmale: 'basculegion',
    enamorusincarnate: 'enamorus'
};

class CombatStatsError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'CombatStatsError';
        this.code = code;
    }
}

function resolveSpeciesName(species) {
    const speciesName = typeof species === 'string' ? species : species?.name;
    const speciesId = toID(speciesName || '');
    const resolvedId = DEFAULT_FORM_ALIASES[speciesId] || speciesId;
    const speciesData = GENERATION.species.get(resolvedId);

    if (!speciesData) {
        throw new CombatStatsError(
            'unknown_species',
            `La especie Pokémon "${speciesName}" no está disponible en @smogon/calc.`
        );
    }

    return speciesData.name;
}

function normalizeBaseStats(baseStats) {
    if (!baseStats) return undefined;

    const values = {};
    if (Array.isArray(baseStats)) {
        for (const entry of baseStats) {
            const statId = API_STAT_IDS[entry.stat?.name];
            if (statId) values[statId] = entry.base_stat;
        }
    } else {
        const keys = {
            hp: ['hp'],
            atk: ['atk', 'attack'],
            def: ['def', 'defense'],
            spa: ['spa', 'spAttack', 'specialAttack'],
            spd: ['spd', 'spDefense', 'specialDefense'],
            spe: ['spe', 'speed']
        };
        for (const [statId, aliases] of Object.entries(keys)) {
            const key = aliases.find(alias => baseStats[alias] !== undefined);
            if (key) values[statId] = baseStats[key];
        }
    }

    const statIds = Object.keys(IVS);
    if (statIds.some(statId => !Number.isFinite(values[statId]) || values[statId] <= 0)) {
        throw new CombatStatsError('invalid_base_stats', 'Las estadísticas base del Pokémon están incompletas o no son válidas.');
    }
    return values;
}

function getCombatPokemon(species, baseStats) {
    const normalizedBaseStats = normalizeBaseStats(baseStats);
    const options = {
        level: LEVEL,
        item: '',
        ivs: { ...IVS },
        evs: { ...EVS },
        nature: 'Serious'
    };
    if (normalizedBaseStats) options.overrides = { baseStats: normalizedBaseStats };

    const pokemon = new Pokemon(GENERATION, resolveSpeciesName(species), options);
    pokemon.ability = '';
    return pokemon;
}

function calculateCombatStats(species, baseStats) {
    const pokemon = getCombatPokemon(species, baseStats);
    const stats = pokemon.stats;
    const normalizedBaseStats = normalizeBaseStats(baseStats) || pokemon.species.baseStats;

    return {
        level: LEVEL,
        baseStats: {
            hp: normalizedBaseStats.hp,
            attack: normalizedBaseStats.atk,
            defense: normalizedBaseStats.def,
            spAttack: normalizedBaseStats.spa,
            spDefense: normalizedBaseStats.spd,
            speed: normalizedBaseStats.spe
        },
        maxHp: stats.hp,
        stats: {
            hp: stats.hp,
            attack: stats.atk,
            defense: stats.def,
            spAttack: stats.spa,
            spDefense: stats.spd,
            speed: stats.spe
        }
    };
}

module.exports = {
    CombatStatsError,
    calculateCombatStats,
    getCombatPokemon
};
