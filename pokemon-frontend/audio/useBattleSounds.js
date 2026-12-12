import { useEffect, useRef } from 'react';
import { createAudioPlayer } from 'expo-audio';
import { useMusic } from './MusicProvider';
import { SOUND_EFFECTS } from './soundEffects';
import { getPokemonCryUri, getSoundCuesForEvent } from '../utils/battleSoundCues';

const CRY_RELEASE_MS = 4000;
const CRY_VOLUME_FACTOR = 0.7;

// Los efectos suenan algo más fuertes que la música, pero respetan su volumen y el silencio.
function getEffectsVolume(volume, muted) {
  if (muted) return 0;
  return Math.min(1, volume * 1.6);
}

/**
 * Reproduce los sonidos de cada paso de la reproducción de eventos del combate.
 * Usa el mismo volumen y silencio que la música (MusicProvider).
 */
export default function useBattleSounds(playback) {
  const { muted, volume } = useMusic();
  const playersRef = useRef(null);
  const volumeRef = useRef(getEffectsVolume(volume, muted));
  volumeRef.current = getEffectsVolume(volume, muted);

  useEffect(() => {
    const players = {};
    for (const [name, source] of Object.entries(SOUND_EFFECTS)) {
      try {
        players[name] = createAudioPlayer(source);
      } catch (error) {
        console.error(`No se pudo cargar el efecto de sonido "${name}".`, error);
      }
    }
    playersRef.current = players;

    return () => {
      playersRef.current = null;
      Object.values(players).forEach((player) => {
        try {
          player.remove();
        } catch (_) {
          // El reproductor ya estaba liberado.
        }
      });
    };
  }, []);

  const stepKey = playback?.stepKey ?? null;

  useEffect(() => {
    const event = playback?.event;
    if (!event || volumeRef.current <= 0) return undefined;

    const playEffect = async (name) => {
      const player = playersRef.current?.[name];
      if (!player) return;
      try {
        player.volume = volumeRef.current;
        await player.seekTo(0);
        player.play();
      } catch (error) {
        console.error(`No se pudo reproducir el efecto "${name}".`, error);
      }
    };

    const playCry = (pokemonName) => {
      const uri = getPokemonCryUri(pokemonName);
      if (!uri) return;
      try {
        const cryPlayer = createAudioPlayer({ uri });
        cryPlayer.volume = volumeRef.current * CRY_VOLUME_FACTOR;
        cryPlayer.play();
        setTimeout(() => {
          try {
            cryPlayer.remove();
          } catch (_) {
            // Ya liberado.
          }
        }, CRY_RELEASE_MS);
      } catch (_) {
        // Sin conexión o sin grito para esa forma: el combate sigue sin sonido.
      }
    };

    const timers = getSoundCuesForEvent(event).map((cue) => setTimeout(() => {
      if (cue.sound) playEffect(cue.sound);
      if (cue.cry) playCry(cue.cry);
    }, cue.delayMs || 0));

    return () => timers.forEach(clearTimeout);
    // Cada paso tiene un stepKey único; event cambia a la vez que él.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);
}
