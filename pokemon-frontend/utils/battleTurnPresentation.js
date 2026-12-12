export const FINAL_ATTACK_RESULT_DISPLAY_MS = 2500;

export function createBattleMessages(messages, damageResults = []) {
  return messages.map((text, index) => ({
    text,
    damageResult: damageResults[index] || null,
  }));
}

export function getVictoryOutcome(combatState, isBoss) {
  if (combatState.gameCompleted) return 'gameCompleted';
  if (combatState.estado === 'won') return isBoss ? 'levelWon' : 'wildWon';
  return null;
}

export function markTerminalBattleHandled(handledBattleIdRef, battleId) {
  if (handledBattleIdRef.current === battleId) return false;
  handledBattleIdRef.current = battleId;
  return true;
}

export function beginBattleAction({
  pendingVictory,
  isBattleEndingRef,
  battleActionInFlightRef,
}) {
  if (
    pendingVictory
    || isBattleEndingRef.current
    || battleActionInFlightRef.current
  ) {
    return false;
  }

  battleActionInFlightRef.current = true;
  return true;
}

export function scheduleVictoryTransition({
  battleId,
  getCurrentBattleId,
  isMounted,
  onTransition,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let active = true;
  const timer = setTimer(() => {
    if (
      !active
      || !isMounted()
      || getCurrentBattleId() !== battleId
    ) {
      return;
    }

    active = false;
    onTransition();
  }, FINAL_ATTACK_RESULT_DISPLAY_MS);

  return () => {
    active = false;
    clearTimer(timer);
  };
}
