import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { MUSIC_TRACKS } from './musicTracks';

const STORAGE_KEY = 'musicPreferences';
const DEFAULT_VOLUME = 0.4;
const FADE_STEPS = 10;
const FADE_STEP_MS = 35;
const MusicContext = createContext(null);

function isValidPreferences(value) {
  return value
    && typeof value.volume === 'number'
    && Number.isFinite(value.volume)
    && value.volume >= 0
    && value.volume <= 1
    && typeof value.muted === 'boolean';
}

export function MusicProvider({ children }) {
  const player = useAudioPlayer(null);
  const [scene, setScene] = useState('loading');
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [muted, setMuted] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const currentTrack = useRef(null);
  const currentScene = useRef(null);
  const transitionId = useRef(0);
  const fadeFactor = useRef(0);
  const targetVolume = useRef(DEFAULT_VOLUME);

  useEffect(() => {
    let active = true;

    const loadPreferences = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const preferences = JSON.parse(stored);
          if (isValidPreferences(preferences) && active) {
            setVolume(preferences.volume);
            setMuted(preferences.muted);
          }
        }
      } catch (error) {
        console.error('No se pudieron cargar las preferencias de música.', error);
      } finally {
        if (active) setPreferencesReady(true);
      }
    };

    loadPreferences();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!preferencesReady) return undefined;

    const timeout = setTimeout(async () => {
      try {
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ volume, muted }),
        );
      } catch (error) {
        console.error('No se pudieron guardar las preferencias de música.', error);
      }
    }, 250);

    return () => clearTimeout(timeout);
  }, [muted, preferencesReady, volume]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    }).catch((error) => {
      console.error('No se pudo configurar la reproducción de audio.', error);
    });

    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.error) {
        console.error('Error al reproducir la música.', status.error);
      }
    });

    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    targetVolume.current = muted ? 0 : volume;
    player.volume = targetVolume.current * fadeFactor.current;
  }, [muted, player, volume]);

  useEffect(() => {
    if (!preferencesReady) return undefined;

    const source = MUSIC_TRACKS[scene] || null;
    if (scene === currentScene.current) return undefined;
    if (source === currentTrack.current) {
      currentScene.current = scene;
      return undefined;
    }

    const id = ++transitionId.current;
    const fadeTo = async (target) => {
      const start = fadeFactor.current;
      for (let step = 1; step <= FADE_STEPS; step += 1) {
        await new Promise((resolve) => setTimeout(resolve, FADE_STEP_MS));
        if (id !== transitionId.current) return false;
        fadeFactor.current = start + ((target - start) * step) / FADE_STEPS;
        player.volume = targetVolume.current * fadeFactor.current;
      }
      return true;
    };

    const changeTrack = async () => {
      try {
        if (currentTrack.current && !(await fadeTo(0))) return;
        if (id !== transitionId.current) return;

        player.pause();
        player.replace(source);
        currentTrack.current = source;
        currentScene.current = scene;
        fadeFactor.current = 0;

        if (!source) return;

        player.loop = true;
        player.play();
        await fadeTo(1);
      } catch (error) {
        console.error(`No se pudo cambiar la música a la escena "${scene}".`, error);
      }
    };

    changeTrack();
    return () => {
      transitionId.current += 1;
    };
  }, [player, preferencesReady, scene]);

  const toggleMuted = useCallback(() => {
    setMuted((previous) => !previous);
  }, []);

  const activateAudio = useCallback(() => {
    if (currentTrack.current) player.play();
  }, [player]);

  const updateVolume = useCallback((nextVolume) => {
    setVolume(Math.max(0, Math.min(1, nextVolume)));
  }, []);

  return (
    <MusicContext.Provider
      value={{ activateAudio, muted, setScene, toggleMuted, updateVolume, volume }}
    >
      {children}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const context = useContext(MusicContext);
  if (!context) {
    throw new Error('useMusic debe utilizarse dentro de MusicProvider.');
  }
  return context;
}
