"use strict";

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true, // No puede haber dos entrenadores con el mismo nombre
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },
    password: {
        type: String,
        required: true
    },
    pokemonTeam: {
        type: Array,
        default: []
    },
    pokemonBox: {
        type: Array,
        default: []
    },
    // Movimientos con los que se capturó cada especie: { [nombre]: { moves: [slug], level } }.
    pokemonMovesets: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    levelProgress: {
        type: Number,
        default: 1
    },
    inventory: [{
        itemId: String,
        quantity: Number
    }],
    activeBattle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Battle'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Este código se ejecuta JUSTO ANTES de guardar el usuario en la base de datos
UserSchema.pre('save', async function() {
    // Si la contraseña no ha sido cambiada, saltamos este paso
    if (!this.isModified('password')) return;
    
    // Generamos una "salt" (un código aleatorio para complicar el hackeo)
    const salt = await bcrypt.genSalt(10);
    // Encriptamos la contraseña
    this.password = await bcrypt.hash(this.password, salt);

});

// Método para comparar contraseñas
UserSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);