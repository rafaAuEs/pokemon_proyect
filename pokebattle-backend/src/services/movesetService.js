"use strict";

const { Generations, toID } = require("@smogon/calc");

const MOVE_DEX = Generations.get(9);

// Smogon Gen 9 OU move usage snapshot: 2025-09, all rating levels.
const competitiveMoveRankings = {
    pikachu: ["thunderbolt", "surf", "quick-attack", "volt-tackle", "volt-switch"],
    mew: ["psychic", "ice-beam", "draining-kiss", "psychic-fangs", "drain-punch", "knock-off", "earth-power", "aura-sphere"],
    venusaur: ["giga-drain", "weather-ball", "sludge-bomb", "earth-power", "earthquake", "solar-beam", "energy-ball"],
    snorlax: ["body-slam", "earthquake", "crunch", "heat-crash", "ice-punch", "heavy-slam", "facade"],
    blastoise: ["ice-beam", "surf", "rapid-spin", "tera-blast", "hydro-pump", "aura-sphere", "flip-turn"],
    charizard: ["flamethrower", "solar-beam", "scorching-sands", "overheat", "air-slash", "focus-blast", "weather-ball"],
    golem: ["explosion", "earthquake", "stone-edge", "thunder-punch", "rock-blast", "rock-slide"],
    ninetales: ["weather-ball", "solar-beam", "flamethrower", "overheat", "scorching-sands", "fire-blast", "psyshock"]
};

const fallbackMoveRankings = {
    rattata: ["hyper-fang", "crunch", "quick-attack", "u-turn"],
    pidgey: ["brave-bird", "u-turn", "quick-attack", "heat-wave"],
    caterpie: ["bug-bite", "tackle", "electroweb", "string-shot"],
    weedle: ["poison-sting", "bug-bite", "electroweb", "string-shot"],
    onix: ["earthquake", "stone-edge", "rock-blast", "body-press"],
    marowak: ["earthquake", "bonemerang", "stone-edge", "fire-punch"],
    omastar: ["hydro-pump", "surf", "ice-beam", "earth-power"],
    kabutops: ["stone-edge", "liquidation", "aqua-jet", "knock-off"],
    zubat: ["brave-bird", "u-turn", "leech-life", "cross-poison"],
    machop: ["close-combat", "knock-off", "bullet-punch", "rock-slide"],
    geodude: ["earthquake", "rock-blast", "stone-edge", "fire-punch"],
    mankey: ["close-combat", "u-turn", "ice-punch", "earthquake"],
    starmie: ["surf", "ice-beam", "thunderbolt", "psychic"]
};

const typeMoveRankings = {
    normal: ["body-slam", "double-edge", "facade", "quick-attack", "hyper-voice"],
    fire: ["flamethrower", "fire-blast", "flare-blitz", "overheat", "heat-wave"],
    water: ["surf", "hydro-pump", "liquidation", "aqua-jet", "ice-beam"],
    electric: ["thunderbolt", "volt-switch", "thunder", "wild-charge", "discharge"],
    grass: ["giga-drain", "energy-ball", "leaf-storm", "leaf-blade", "seed-bomb"],
    ice: ["ice-beam", "ice-spinner", "ice-punch", "blizzard", "ice-shard"],
    fighting: ["close-combat", "drain-punch", "brick-break", "aura-sphere", "focus-blast"],
    poison: ["sludge-bomb", "poison-jab", "cross-poison", "poison-fang", "sludge-wave"],
    ground: ["earthquake", "earth-power", "high-horsepower", "stomping-tantrum"],
    flying: ["brave-bird", "air-slash", "hurricane", "acrobatics", "wing-attack"],
    psychic: ["psychic", "psyshock", "psychic-fangs", "zen-headbutt", "expanding-force"],
    bug: ["u-turn", "bug-buzz", "leech-life", "first-impression", "bug-bite"],
    rock: ["stone-edge", "rock-slide", "rock-blast", "power-gem", "ancient-power"],
    ghost: ["shadow-ball", "shadow-claw", "poltergeist", "shadow-sneak"],
    dragon: ["draco-meteor", "dragon-claw", "dragon-pulse", "outrage"],
    dark: ["knock-off", "crunch", "sucker-punch", "dark-pulse"],
    steel: ["iron-head", "flash-cannon", "heavy-slam", "bullet-punch"],
    fairy: ["moonblast", "dazzling-gleam", "play-rough", "draining-kiss"]
};

const generalMoveRankings = [
    "earthquake", "u-turn", "knock-off", "ice-beam", "rock-slide",
    "shadow-ball", "body-slam", "facade", "quick-attack", "brick-break"
];

// Movimientos cuyo efecto el combate aún no simula (recarga, carga en dos turnos,
// autodestrucción, KO directo, daño fijo o diferido…): con solo su potencia serían injustos.
const UNSUPPORTED_MOVES = new Set([
    "hyper-beam", "giga-impact", "blast-burn", "hydro-cannon", "frenzy-plant", "rock-wrecker",
    "roar-of-time", "prismatic-laser", "eternabeam", "meteor-assault",
    "explosion", "self-destruct", "misty-explosion", "final-gambit", "memento",
    "solar-beam", "solar-blade", "sky-attack", "skull-bash", "razor-wind", "freeze-shock",
    "ice-burn", "meteor-beam", "electro-shot", "dig", "fly", "dive", "bounce", "phantom-force",
    "shadow-force", "sky-drop", "focus-punch", "dream-eater", "last-resort", "fake-out",
    "first-impression", "belch", "synchronoise", "steel-beam", "mind-blown", "burn-up",
    "future-sight", "doom-desire", "bide", "counter", "mirror-coat", "metal-burst",
    "endeavor", "super-fang", "seismic-toss", "night-shade", "dragon-rage", "sonic-boom",
    "psywave", "fissure", "guillotine", "horn-drill", "sheer-cold", "struggle", "snore",
    "sleep-talk", "spit-up", "natural-gift", "fling", "uproar", "rollout", "ice-ball",
    "outrage", "thrash", "petal-dance", "raging-fury"
]);

const STAB_MULTIPLIER = 1.5;
const COMPETITIVE_BONUS = 60;
const REPEATED_TYPE_PENALTY = 0.7;

function getLegalMoves(pokemon) {
    const hasScarletVioletLearnset = pokemon.moves.some(({ version_group_details = [] }) =>
        version_group_details.some(({ version_group }) => version_group?.name === "scarlet-violet")
    );
    return pokemon.moves
        .filter(({ version_group_details = [] }) =>
            !hasScarletVioletLearnset || version_group_details.some(({ version_group }) => version_group?.name === "scarlet-violet")
        )
        .map(({ move }) => move.name);
}

// Movimiento ofensivo conocido por @smogon/calc: tipo y potencia (o null si no sirve).
function getAttackData(moveSlug) {
    if (UNSUPPORTED_MOVES.has(moveSlug)) return null;
    const data = MOVE_DEX.moves.get(toID(moveSlug));
    if (!data || data.category === "Status" || !(data.basePower > 0)) return null;
    return { slug: moveSlug, type: data.type.toLowerCase(), power: data.basePower };
}

/**
 * Elige hasta 4 movimientos ofensivos con potencia <= maxPower: los habituales en competitivo
 * de la especie primero, después STAB y potencia, buscando variedad de tipos.
 * Si no hay bastantes bajo el tope, completa con los más flojos por encima de él.
 */
function selectCappedMoveset(pokemon, maxPower) {
    const legalMoves = [...new Set(getLegalMoves(pokemon))];
    const ownTypes = (pokemon.types || []).map(({ type }) => type.name);
    const curated = competitiveMoveRankings[pokemon.name] || fallbackMoveRankings[pokemon.name] || [];
    const attacks = legalMoves.map(getAttackData).filter(Boolean);

    const scoreOf = (attack) => {
        const stab = ownTypes.includes(attack.type) ? STAB_MULTIPLIER : 1;
        const curatedIndex = curated.indexOf(attack.slug);
        const bonus = curatedIndex >= 0 ? COMPETITIVE_BONUS - curatedIndex * 5 : 0;
        return attack.power * stab + bonus;
    };

    const pickGreedy = (candidates, moveset) => {
        const pool = [...candidates];
        while (moveset.length < 4 && pool.length > 0) {
            const usedTypes = moveset.map((slug) => getAttackData(slug)?.type);
            let bestIndex = 0;
            let bestScore = -Infinity;
            pool.forEach((attack, index) => {
                const penalty = usedTypes.includes(attack.type) ? REPEATED_TYPE_PENALTY : 1;
                const score = scoreOf(attack) * penalty;
                if (score > bestScore || (score === bestScore && attack.slug < pool[bestIndex].slug)) {
                    bestScore = score;
                    bestIndex = index;
                }
            });
            moveset.push(pool[bestIndex].slug);
            pool.splice(bestIndex, 1);
        }
    };

    const moveset = [];
    pickGreedy(attacks.filter((attack) => attack.power <= maxPower), moveset);
    if (moveset.length < 4) {
        const aboveCap = attacks
            .filter((attack) => attack.power > maxPower)
            .sort((a, b) => a.power - b.power || a.slug.localeCompare(b.slug));
        for (const attack of aboveCap) {
            if (moveset.length >= 4) break;
            moveset.push(attack.slug);
        }
    }
    // Último recurso: cualquier movimiento legal (puede ser de estado).
    for (const slug of legalMoves) {
        if (moveset.length >= 4) break;
        if (!moveset.includes(slug)) moveset.push(slug);
    }
    if (moveset.length === 0) {
        throw new Error(`No se encontraron movimientos legales para ${pokemon.name}.`);
    }
    return moveset;
}

function selectMoveset(pokemon, { maxPower } = {}) {
    if (!pokemon || !pokemon.name || !Array.isArray(pokemon.moves)) {
        throw new Error("Los datos del Pokémon no incluyen su learnset.");
    }
    if (maxPower !== undefined) {
        return selectCappedMoveset(pokemon, maxPower === null ? Infinity : maxPower);
    }

    const hasScarletVioletLearnset = pokemon.moves.some(({ version_group_details = [] }) =>
        version_group_details.some(({ version_group }) => version_group?.name === "scarlet-violet")
    );
    const legalMoves = pokemon.moves
        .filter(({ version_group_details = [] }) =>
            !hasScarletVioletLearnset || version_group_details.some(({ version_group }) => version_group?.name === "scarlet-violet")
        )
        .map(({ move }) => move.name);

    const legalMoveSet = new Set(legalMoves);
    const typeRankings = (pokemon.types || []).flatMap(({ type }) => typeMoveRankings[type.name] || []);
    const preferredMoves = [
        ...(competitiveMoveRankings[pokemon.name] || fallbackMoveRankings[pokemon.name] || []),
        ...typeRankings,
        ...generalMoveRankings,
        ...legalMoves
    ];
    const moveset = [];

    for (const moveName of preferredMoves) {
        if (legalMoveSet.has(moveName) && !UNSUPPORTED_MOVES.has(moveName) && !moveset.includes(moveName)) {
            moveset.push(moveName);
            if (moveset.length === 4) break;
        }
    }

    if (moveset.length !== 4) {
        throw new Error(`No se encontraron cuatro movimientos legales para ${pokemon.name}.`);
    }

    return moveset;
}

module.exports = { selectMoveset, UNSUPPORTED_MOVES };
