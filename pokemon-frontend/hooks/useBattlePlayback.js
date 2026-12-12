import { useCallback, useEffect, useRef, useState } from 'react';
import { playBattleEvents } from '../utils/battleEventPlayer';

// Expone el paso actual de la reproducción (o null si no se está reproduciendo nada)
// y `playEvents`, que devuelve una promesa que se resuelve al terminar o cancelar.
export default function useBattlePlayback() {
  const [playback, setPlayback] = useState(null);
  const cancelRef = useRef(null);
  const playIdRef = useRef(0);

  const stopPlayback = useCallback(() => {
    const cancel = cancelRef.current;
    cancelRef.current = null;
    cancel?.();
    setPlayback(null);
  }, []);

  useEffect(() => () => {
    const cancel = cancelRef.current;
    cancelRef.current = null;
    cancel?.();
  }, []);

  const playEvents = useCallback((events, initialDisplay) => {
    const previousCancel = cancelRef.current;
    cancelRef.current = null;
    previousCancel?.();

    if (!Array.isArray(events) || events.length === 0) {
      setPlayback(null);
      return Promise.resolve();
    }

    playIdRef.current += 1;
    return new Promise((resolve) => {
      const cancelTimers = playBattleEvents({
        events,
        initialDisplay,
        playId: playIdRef.current,
        onStep: setPlayback,
        onComplete: () => {
          cancelRef.current = null;
          setPlayback(null);
          resolve();
        },
      });
      cancelRef.current = () => {
        cancelTimers();
        resolve();
      };
    });
  }, []);

  return { playback, playEvents, stopPlayback };
}
