// Genera los efectos de sonido del combate como WAV de 8 bits sintetizados (sonidos propios).
// Uso: node scripts/generateSoundEffects.js  →  escribe en assets/sfx/
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SAMPLE_RATE = 22050;
const OUTPUT_DIR = path.join(__dirname, '..', 'assets', 'sfx');

// Generador pseudoaleatorio con semilla para que los archivos salgan siempre iguales.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const square = (phase) => (phase % 1 < 0.5 ? 1 : -1);
const triangle = (phase) => 1 - 4 * Math.abs((phase % 1) - 0.5);

function render(durationSec, voices) {
  const length = Math.floor(durationSec * SAMPLE_RATE);
  const samples = new Float32Array(length);
  for (const voice of voices) voice(samples);
  return samples;
}

// Tono con barrido de frecuencia y envolvente de ataque/caída.
function tone({ start = 0, duration, from, to = from, wave = square, volume = 0.3, attack = 0.005, vibrato = 0 }) {
  return (samples) => {
    const first = Math.floor(start * SAMPLE_RATE);
    const count = Math.floor(duration * SAMPLE_RATE);
    let phase = 0;
    for (let i = 0; i < count && first + i < samples.length; i += 1) {
      const t = i / count;
      const freq = from + (to - from) * t + vibrato * Math.sin(i / SAMPLE_RATE * 2 * Math.PI * 12);
      phase += freq / SAMPLE_RATE;
      const envelope = Math.min(1, i / (attack * SAMPLE_RATE)) * (1 - t) ** 1.5;
      samples[first + i] += wave(phase) * volume * envelope;
    }
  };
}

// Ruido filtrado (golpes, soplidos). `cutoff` de 0 a 1 controla lo grave/agudo.
function noise({ start = 0, duration, volume = 0.4, cutoffFrom = 0.5, cutoffTo = cutoffFrom, attack = 0.002, seed = 1 }) {
  return (samples) => {
    const random = createRandom(seed);
    const first = Math.floor(start * SAMPLE_RATE);
    const count = Math.floor(duration * SAMPLE_RATE);
    let filtered = 0;
    for (let i = 0; i < count && first + i < samples.length; i += 1) {
      const t = i / count;
      const cutoff = cutoffFrom + (cutoffTo - cutoffFrom) * t;
      filtered += cutoff * ((random() * 2 - 1) - filtered);
      const envelope = Math.min(1, i / (attack * SAMPLE_RATE)) * (1 - t) ** 2;
      samples[first + i] += filtered * volume * envelope;
    }
  };
}

const NOTES = { C4: 261.63, E4: 329.63, G4: 392.0, C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5 };

const SOUNDS = {
  'attack-physical': render(0.22, [
    noise({ duration: 0.22, volume: 0.55, cutoffFrom: 0.08, cutoffTo: 0.45, attack: 0.06, seed: 3 }),
  ]),
  'attack-special': render(0.34, [
    tone({ duration: 0.34, from: 260, to: 1100, volume: 0.22, vibrato: 25 }),
    tone({ duration: 0.34, from: 520, to: 2200, wave: triangle, volume: 0.12 }),
  ]),
  status: render(0.4, [
    tone({ duration: 0.12, from: NOTES.C5, volume: 0.18, wave: triangle }),
    tone({ start: 0.1, duration: 0.12, from: NOTES.E5, volume: 0.18, wave: triangle }),
    tone({ start: 0.2, duration: 0.2, from: NOTES.G5, volume: 0.18, wave: triangle }),
  ]),
  hit: render(0.18, [
    noise({ duration: 0.16, volume: 0.7, cutoffFrom: 0.6, cutoffTo: 0.1, seed: 5 }),
    tone({ duration: 0.18, from: 140, to: 60, volume: 0.35 }),
  ]),
  'hit-super': render(0.3, [
    noise({ duration: 0.22, volume: 0.85, cutoffFrom: 0.8, cutoffTo: 0.15, seed: 7 }),
    tone({ duration: 0.3, from: 180, to: 50, volume: 0.4 }),
    noise({ start: 0.07, duration: 0.18, volume: 0.6, cutoffFrom: 0.5, cutoffTo: 0.1, seed: 8 }),
  ]),
  'hit-weak': render(0.12, [
    noise({ duration: 0.12, volume: 0.35, cutoffFrom: 0.25, cutoffTo: 0.05, seed: 9 }),
  ]),
  critical: render(0.36, [
    noise({ duration: 0.22, volume: 0.85, cutoffFrom: 0.85, cutoffTo: 0.15, seed: 11 }),
    tone({ duration: 0.25, from: 200, to: 55, volume: 0.4 }),
    tone({ start: 0.05, duration: 0.3, from: 1760, to: 1760, wave: triangle, volume: 0.2 }),
  ]),
  faint: render(0.7, [
    tone({ duration: 0.7, from: 880, to: 90, volume: 0.28, vibrato: 18 }),
  ]),
  switch: render(0.24, [
    noise({ duration: 0.05, volume: 0.6, cutoffFrom: 0.9, cutoffTo: 0.4, seed: 13 }),
    tone({ start: 0.04, duration: 0.2, from: 420, to: 1600, volume: 0.22 }),
  ]),
  throw: render(0.3, [
    noise({ duration: 0.3, volume: 0.45, cutoffFrom: 0.1, cutoffTo: 0.5, attack: 0.08, seed: 17 }),
    tone({ start: 0.24, duration: 0.06, from: 1200, volume: 0.2 }),
  ]),
  'catch-success': render(0.65, [
    tone({ duration: 0.1, from: NOTES.C5, volume: 0.22 }),
    tone({ start: 0.1, duration: 0.1, from: NOTES.E5, volume: 0.22 }),
    tone({ start: 0.2, duration: 0.1, from: NOTES.G5, volume: 0.22 }),
    tone({ start: 0.3, duration: 0.35, from: NOTES.C6, volume: 0.24 }),
  ]),
  'catch-fail': render(0.45, [
    noise({ duration: 0.06, volume: 0.6, cutoffFrom: 0.9, cutoffTo: 0.4, seed: 19 }),
    tone({ start: 0.06, duration: 0.16, from: NOTES.G4, volume: 0.22 }),
    tone({ start: 0.22, duration: 0.22, from: NOTES.C4, volume: 0.22 }),
  ]),
};

function toWav(samples) {
  const data = Buffer.alloc(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    data[i] = Math.round((clamped + 1) * 127.5);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE, 28); // bytes por segundo (8 bits, mono)
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  fs.writeFileSync(path.join(OUTPUT_DIR, `${name}.wav`), toWav(samples));
}
console.log(`Generados ${Object.keys(SOUNDS).length} efectos en ${OUTPUT_DIR}`);
