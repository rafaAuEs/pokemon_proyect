"use strict";

// Los 100 niveles se generan de forma determinista al arrancar (ver services/levelGenerator.js).
const { generateLevels } = require('../services/levelGenerator');

module.exports = generateLevels();
