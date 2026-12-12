"use strict";

const mongoose = require('mongoose');

const PokemonBattleStateSchema = new mongoose.Schema({
    name: { type: String, required: true },
    maxHp: { type: Number, required: true },
    currentHp: { type: Number, required: true },
    level: Number,
    pokemonId: Number,
    baseStats: {
        hp: Number,
        attack: Number,
        defense: Number,
        spAttack: Number,
        spDefense: Number,
        speed: Number
    },
    stats: {
        hp: Number,
        attack: Number,
        defense: Number,
        spAttack: Number,
        spDefense: Number,
        speed: Number
    },
    moves: {
        type: [String],
        default: []
    },
    // Tipos del Pokémon (slugs de PokéAPI), para mostrarlos en combate.
    types: {
        type: [String],
        default: []
    },
    isBoss: Boolean
});

const BattleSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    playerPokemon: { type: PokemonBattleStateSchema, required: true },
    enemyPokemon: { type: PokemonBattleStateSchema, required: true },
    teamState: { type: [PokemonBattleStateSchema], default: [] },
    enemyTeamState: { type: [PokemonBattleStateSchema], default: [] },
    status: {
        type: String,
        enum: ['ongoing', 'won', 'lost', 'fled'],
        default: 'ongoing'
    },
    turn: {
        type: Number,
        default: 1
    },
    isBossBattle: {
        type: Boolean,
        default: false
    },
    // Nivel de la partida en el que se juega el combate (para los movimientos capturados).
    level: {
        type: Number,
        default: 1
    },
    // Probabilidad de que el rival elija su mejor ataque (0 = siempre al azar).
    enemySmartChance: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Battle', BattleSchema);
