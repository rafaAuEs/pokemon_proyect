import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Alert, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from './apiConfig';
import HomeScreen from './screens/HomeScreen';
import BattleScreen from './screens/BattleScreen';
import VictoryScreen from './screens/VictoryScreen';
import LoginScreen from './screens/LoginScreen';
import AudioControls from './components/AudioControls';
import { MusicProvider, useMusic } from './audio/MusicProvider';
import {
  beginBattleAction,
  createBattleMessages,
  getVictoryOutcome,
  markTerminalBattleHandled,
  scheduleVictoryTransition,
} from './utils/battleTurnPresentation';
import { createDisplayFromBattle } from './utils/battleEventPlayer';
import useBattlePlayback from './hooks/useBattlePlayback';
import { getDefeatMessage } from './utils/levelProgress';
import { THEME } from './theme/modern';

function AppContent() {
  const { setScene } = useMusic();
  // Todos los hooks al inicio, sin condiciones intermedias
  const [restoringSession, setRestoringSession] = useState(true);
  const [user, setUser] = useState(null);
  const [currentBattle, setCurrentBattle] = useState(null);
  const [showSwitchPanel, setShowSwitchPanel] = useState(false);
  const [gameCompleted, setGameCompleted] = useState(false);
  const [levelWon, setLevelWon] = useState(false);
  const [pendingVictory, setPendingVictory] = useState(null);
  const isMountedRef = useRef(false);
  const isBattleEndingRef = useRef(false);
  const battleActionInFlightRef = useRef(false);
  const handledTerminalBattleIdRef = useRef(null);
  const { playback, playEvents, stopPlayback } = useBattlePlayback();
  const activeBattleId = currentBattle?.battleId;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      !pendingVictory
      || activeBattleId !== pendingVictory.battleId
    ) {
      return undefined;
    }

    return scheduleVictoryTransition({
      battleId: pendingVictory.battleId,
      getCurrentBattleId: () => activeBattleId,
      isMounted: () => isMountedRef.current,
      onTransition: () => {
        isBattleEndingRef.current = false;
        setPendingVictory(null);
        setCurrentBattle(null);

        if (pendingVictory.outcome === 'gameCompleted') {
          setGameCompleted(true);
        } else if (pendingVictory.outcome === 'levelWon') {
          setUser(prev => ({ ...prev, levelProgress: (prev.levelProgress || 1) + 1 }));
          setLevelWon(true);
        }
      },
    });
  }, [pendingVictory, activeBattleId]);

  const musicScene = restoringSession
    ? 'loading'
    : levelWon || gameCompleted
      ? 'victory'
      : currentBattle
        ? 'battle'
        : user
          ? 'menu'
          : 'login';

  useEffect(() => {
    setScene(musicScene);
  }, [musicScene, setScene]);

  // Al arrancar la app, intentamos restaurar la sesión con el token guardado
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        if (!token) { setRestoringSession(false); return; }
        const response = await fetch(`${API_URL}/users/me`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        } else {
          // Token expirado o inválido: limpiamos el almacenamiento
          await AsyncStorage.removeItem('userToken');
          await AsyncStorage.removeItem('userId');
        }
      } catch (e) {
        // Sin conexión al arrancar: no hacemos nada, se muestra el login
      } finally {
        setRestoringSession(false);
      }
    };
    restoreSession();
  }, []);

  if (restoringSession) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={THEME.yellow} />
        <Text style={{ marginTop: 12, color: '#555' }}>Cargando sesión...</Text>
      </View>
    );
  }

  // Login y registro devuelven { error } para que LoginScreen lo muestre junto al formulario.
  const handleLogin = async ({ email, password }) => {
    try {
      const response = await fetch(`${API_URL}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) return { error: data.message || 'Email o contraseña incorrectos.' };
      await AsyncStorage.setItem('userToken', data.token);
      await AsyncStorage.setItem('userId', data.user.id);
      setUser(data.user);
      return {};
    } catch (error) {
      return { error: 'No se pudo conectar con el servidor.' };
    }
  };

  const handleRegister = async ({ username, email, password }) => {
    try {
      const response = await fetch(`${API_URL}/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await response.json();
      if (!response.ok) return { error: data.message || 'No se pudo crear la cuenta. Inténtalo de nuevo.' };
      return {};
    } catch (error) {
      return { error: 'No se pudo conectar con el servidor.' };
    }
  };

  // Derrota: el backend ya ha devuelto el progreso al punto de control de la zona.
  const applyDefeat = (checkpoint) => {
    if (checkpoint && Number.isFinite(checkpoint.to)) {
      setUser(prev => (prev ? { ...prev, levelProgress: checkpoint.to } : prev));
    }
    return getDefeatMessage(checkpoint);
  };

  const handleEncounter = async (wantBoss = false) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');

      const response = await fetch(`${API_URL}/battle/encounter`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ userId, wantBoss }),
      });

      const data = await response.json();

      if (response.ok) {
        // Creamos el combate en la BD para obtener battleId y HP reales
        const startResponse = await fetch(`${API_URL}/battle/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            userId,
            playerName: user.pokemonTeam?.[0] || 'bulbasaur',
            enemyName: data.enemyName,
            isBossBattle: data.isBossBattle
          }),
        });
        const startData = await startResponse.json();
        if (!startResponse.ok) {
          Alert.alert("Error", startData.message || "No se pudo iniciar el combate");
          return;
        }
        isBattleEndingRef.current = false;
        battleActionInFlightRef.current = false;
        handledTerminalBattleIdRef.current = null;
        setPendingVictory(null);
        setCurrentBattle({
          battleId: startData.battleId,
          enemyName: data.enemyName.toUpperCase(),
          enemyPokemonName: data.enemyName.toLowerCase(),
          bossName: data.bossName || data.enemyName.toUpperCase(),
          level: data.level,
          levelName: data.levelName,
          isLeader: data.isLeader === true,
          wildRarity: data.wildRarity || null,
          enemyTypes: startData.estado.enemyPokemon.types || [],
          battleMessages: data.message ? [{ text: data.message }] : [],
          isBoss: data.isBossBattle,
          enemyHp: startData.estado.enemyPokemon.currentHp,
          enemyMaxHp: startData.estado.enemyPokemon.maxHp,
          enemyLevel: startData.estado.enemyPokemon.level,
          playerHp: startData.estado.playerPokemon.currentHp,
          playerMaxHp: startData.estado.playerPokemon.maxHp,
          playerLevel: startData.estado.playerPokemon.level,
          currentPokemonName: startData.estado.playerPokemon.name,
          moves: startData.estado.playerPokemon.moves,
          moveDetails: startData.moveDetails,
          teamState: startData.estado.teamState,
          enemyTeamState: startData.estado.enemyTeamState || [],
        });
        playEvents(startData.events, { player: null, enemy: null });
        // Si el backend dio el equipo base (equipo vacío), actualizamos el estado local
        if (!user.pokemonTeam || user.pokemonTeam.length === 0) {
          setUser(prev => ({
            ...prev,
            pokemonTeam: startData.estado.teamState.map(p => p.name)
          }));
        }
      }
    } catch (error) {
      Alert.alert("Error", "Error al buscar oponente");
    }
  };

  // --- LÓGICA DE TURNO DE ATAQUE ---
  const handleAttack = async (moveName) => {
    if (!beginBattleAction({
      pendingVictory,
      isBattleEndingRef,
      battleActionInFlightRef,
    })) return;

    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');
      if (isBattleEndingRef.current) return;

      const response = await fetch(`${API_URL}/battle/attack`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          battleId: currentBattle.battleId,
          moveName
        }),
      });

      const data = await response.json();

      if (response.ok) {
        const [enemyHp, enemyMaxHp] = data.estadoCombate.vidaEnemigo.split(' / ').map(Number);
        const [playerHp] = data.estadoCombate.vidaJugador.split(' / ').map(Number);
        const activePlayerName = data.estadoCombate.pokemonActual;
        const activeEnemyName = data.estadoCombate.enemyPokemonActual || currentBattle.enemyPokemonName;
        const isTerminal = data.estadoCombate.gameCompleted
          || data.estadoCombate.estado === 'won'
          || data.estadoCombate.estado === 'lost';
        const victoryOutcome = getVictoryOutcome(data.estadoCombate, currentBattle?.isBoss);
        const battleId = currentBattle?.battleId;
        if (isTerminal && battleId != null) {
          if (!markTerminalBattleHandled(handledTerminalBattleIdRef, battleId)) return;
        }
        const battleMessages = createBattleMessages(data.log, data.damageResults);
        const displayBeforeTurn = createDisplayFromBattle(currentBattle);

        setCurrentBattle(prev => ({
          ...prev,
          enemyHp,
          enemyMaxHp,
          playerHp,
          currentPokemonName: activePlayerName,
          playerLevel: data.estadoCombate.teamState?.find(pokemon => pokemon.name === activePlayerName)?.level
            ?? (activePlayerName === prev.currentPokemonName ? prev.playerLevel : undefined),
          moves: data.estadoCombate.moves,
          moveDetails: data.estadoCombate.moveDetails,
          enemyPokemonName: activeEnemyName,
          enemyLevel: data.estadoCombate.enemyTeamState?.find(pokemon => pokemon.name === activeEnemyName)?.level
            ?? prev.enemyTeamState?.find(pokemon => pokemon.name === activeEnemyName)?.level
            ?? (activeEnemyName === prev.enemyPokemonName ? prev.enemyLevel : undefined),
          teamState: data.estadoCombate.teamState,
          enemyTeamState: data.estadoCombate.enemyTeamState || prev.enemyTeamState,
          battleMessages,
          needsSwitch: data.estadoCombate.needsSwitch || false,
        }));

        // Las alertas, el panel de cambio y la victoria esperan a que termine la animación.
        await playEvents(data.events, displayBeforeTurn);
        if (!isMountedRef.current) return;

        if (data.estadoCombate.needsSwitch) {
          setShowSwitchPanel(true);
          Alert.alert('¡Tu Pokémon se ha debilitado!', 'Elige un Pokémon para continuar.');
          return;
        }

        if (isTerminal && !victoryOutcome) {
          Alert.alert('Resultado del turno', data.log.join('\n'));
        }

        if (victoryOutcome) {
          isBattleEndingRef.current = true;
          setPendingVictory({ battleId, outcome: victoryOutcome });
          return;
        }

        if (data.estadoCombate.estado === 'lost') {
          // Derrota → volver al menú automáticamente
          Alert.alert('¡DERROTA!', applyDefeat(data.estadoCombate.checkpoint));
          setCurrentBattle(null);
        }

      } else {
        Alert.alert("Error", data.message || "No se pudo realizar el ataque");
      }
    } catch (error) {
      Alert.alert("Error de conexión", "Hubo un problema al procesar el ataque");
    } finally {
      battleActionInFlightRef.current = false;
    }
  };

  // --- LÓGICA DE CAMBIO DE POKÉMON ---
  const handleSwitch = async (newPokemonName) => {
    if (!beginBattleAction({
      pendingVictory,
      isBattleEndingRef,
      battleActionInFlightRef,
    })) return;

    try {
      const token = await AsyncStorage.getItem('userToken');
      if (isBattleEndingRef.current) return;
      const forced = currentBattle.needsSwitch === true;
      const response = await fetch(`${API_URL}/battle/switch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ battleId: currentBattle.battleId, newPokemonName, forced }),
      });
      const data = await response.json();
      if (response.ok) {
        const [playerHp, playerMaxHp] = data.estadoCombate.vidaJugador.split(' / ').map(Number);
        const [enemyHp, enemyMaxHp] = data.estadoCombate.vidaEnemigo.split(' / ').map(Number);
        const activePlayerName = data.estadoCombate.pokemonActual;
        const activeEnemyName = data.estadoCombate.enemyPokemonActual || currentBattle.enemyPokemonName;
        const isTerminal = data.estadoCombate.estado === 'won'
          || data.estadoCombate.estado === 'lost';
        const battleMessages = createBattleMessages(data.log, data.damageResults);
        const displayBeforeSwitch = createDisplayFromBattle(currentBattle);
        setCurrentBattle(prev => ({
          ...prev,
          playerHp,
          playerMaxHp,
          enemyHp,
          enemyMaxHp,
          currentPokemonName: activePlayerName,
          playerLevel: data.estadoCombate.teamState?.find(pokemon => pokemon.name === activePlayerName)?.level
            ?? (activePlayerName === prev.currentPokemonName ? prev.playerLevel : undefined),
          moves: data.estadoCombate.moves,
          moveDetails: data.estadoCombate.moveDetails,
          enemyPokemonName: activeEnemyName,
          enemyLevel: data.estadoCombate.enemyTeamState?.find(pokemon => pokemon.name === activeEnemyName)?.level
            ?? prev.enemyTeamState?.find(pokemon => pokemon.name === activeEnemyName)?.level
            ?? (activeEnemyName === prev.enemyPokemonName ? prev.enemyLevel : undefined),
          teamState: data.estadoCombate.teamState,
          enemyTeamState: data.estadoCombate.enemyTeamState || prev.enemyTeamState,
          battleMessages: isTerminal ? prev.battleMessages : battleMessages,
          needsSwitch: data.estadoCombate.needsSwitch || false,
        }));

        // Se cierra el panel para ver la animación del cambio en la arena.
        setShowSwitchPanel(false);
        await playEvents(data.events, displayBeforeSwitch);
        if (!isMountedRef.current) return;
        if (data.estadoCombate.needsSwitch) setShowSwitchPanel(true);

        if (isTerminal) {
          Alert.alert('Cambio de Pokémon', data.log.join('\n'));
        }

        if (data.estadoCombate.estado === 'won') {
          Alert.alert('🏆 ¡VICTORIA!', '¡Has derrotado al oponente!', [
            { text: 'Recoger recompensa', onPress: () => setCurrentBattle(null) }
          ]);
        } else if (data.estadoCombate.estado === 'lost') {
          Alert.alert('¡DERROTA!', applyDefeat(data.estadoCombate.checkpoint), [
            { text: 'Volver al menú', onPress: () => setCurrentBattle(null) }
          ]);
        }
      } else {
        Alert.alert('Error', data.message);
      }
    } catch (error) {
      Alert.alert('Error de conexión', 'No se pudo cambiar de Pokémon');
    } finally {
      battleActionInFlightRef.current = false;
    }
  };

  // --- PC DE BILL: MOVER POKÉMON ENTRE EQUIPO Y CAJA ---
  const handleMoveToBox = async (pokemonName) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');
      const res = await fetch(`${API_URL}/users/team/move-to-box`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ userId, pokemonName }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(prev => ({ ...prev, pokemonTeam: data.pokemonTeam, pokemonBox: data.pokemonBox }));
      } else {
        Alert.alert('Error', data.message);
      }
    } catch (e) {
      Alert.alert('Error de conexión', 'No se pudo mover el Pokémon.');
    }
  };

  const handleConfirmRelease = async (pokemonName) => {
    if (!pokemonName) return;
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');
      const res = await fetch(`${API_URL}/users/box/release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ userId, pokemonName }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(prev => ({ ...prev, pokemonBox: data.pokemonBox }));
      } else {
        Alert.alert('Error', data.message);
      }
    } catch (e) {
      Alert.alert('Error de conexión', 'No se pudo soltar el Pokémon.');
    }
  };

  const handleMoveToTeam = async (pokemonName) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');
      const res = await fetch(`${API_URL}/users/team/move-to-team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ userId, pokemonName }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(prev => ({ ...prev, pokemonTeam: data.pokemonTeam, pokemonBox: data.pokemonBox }));
      } else {
        Alert.alert('Error', data.message);
      }
    } catch (e) {
      Alert.alert('Error de conexión', 'No se pudo mover el Pokémon.');
    }
  };

  // --- LÓGICA DE REORDENACIÓN DEL EQUIPO ---
  const handleReorder = async (index, direction) => {
    const team = [...(user.pokemonTeam || [])];
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= team.length) return;

    // Intercambiar posiciones
    [team[index], team[newIndex]] = [team[newIndex], team[index]];

    // Actualizar estado local de inmediato para respuesta visual rápida
    setUser(prev => ({ ...prev, pokemonTeam: team }));

    try {
      const token = await AsyncStorage.getItem('userToken');
      const userId = await AsyncStorage.getItem('userId');
      const response = await fetch(`${API_URL}/users/team/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ userId, newOrder: team }),
      });
      if (!response.ok) {
        // Revertir si falla
        const original = [...(user.pokemonTeam || [])];
        setUser(prev => ({ ...prev, pokemonTeam: original }));
        Alert.alert('Error', 'No se pudo guardar el nuevo orden.');
      }
    } catch (e) {
      Alert.alert('Error de conexión', 'No se pudo guardar el orden del equipo.');
    }
  };

  // --- LÓGICA DE CAPTURA ---
  const handleCatch = async () => {
    if (!beginBattleAction({
      pendingVictory,
      isBattleEndingRef,
      battleActionInFlightRef,
    })) return;

    try {
      const token = await AsyncStorage.getItem('userToken');
      if (isBattleEndingRef.current) return;
      const response = await fetch(`${API_URL}/battle/catch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ battleId: currentBattle.battleId }),
      });
      const data = await response.json();
      const displayBeforeCatch = createDisplayFromBattle(currentBattle);

      if (data.caught) {
        await playEvents(data.events, displayBeforeCatch);
        if (!isMountedRef.current) return;
        // Re-fetch del usuario para garantizar que el menú refleja el estado real de la BD
        try {
          const meRes = await fetch(`${API_URL}/users/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (meRes.ok) {
            const updatedUser = await meRes.json();
            setUser(updatedUser);
          } else {
            // Fallback: actualizar solo el campo que cambió
            if (data.sentToBox) {
              setUser(prev => ({ ...prev, pokemonBox: data.pokemonBox }));
            } else {
              setUser(prev => ({ ...prev, pokemonTeam: data.pokemonTeam }));
            }
          }
        } catch (_) {
          if (data.sentToBox) {
            setUser(prev => ({ ...prev, pokemonBox: data.pokemonBox }));
          } else {
            setUser(prev => ({ ...prev, pokemonTeam: data.pokemonTeam }));
          }
        }
        Alert.alert('¡Capturado! ⚾', data.message);
        setCurrentBattle(null);
      } else {
        // Fallo: actualizar HP tras contraataque del enemigo
        if (data.estadoCombate) {
          const [playerHp] = data.estadoCombate.vidaJugador.split(' / ').map(Number);
          const battleMessages = createBattleMessages([data.message], data.damageResults);
          setCurrentBattle(prev => ({
            ...prev,
            playerHp,
            battleMessages,
            teamState: data.estadoCombate.teamState,
            needsSwitch: data.estadoCombate.needsSwitch || false,
          }));
          await playEvents(data.events, displayBeforeCatch);
          if (!isMountedRef.current) return;
          if (data.estadoCombate.needsSwitch) {
            setShowSwitchPanel(true);
          }
          if (data.estadoCombate.estado === 'lost') {
            Alert.alert('¡DERROTA!', applyDefeat(data.estadoCombate.checkpoint));
            setCurrentBattle(null);
            return;
          }
        } else {
          Alert.alert('¡Escapó! 💨', data.message);
        }
      }
    } catch (error) {
      Alert.alert('Error de conexión', 'No se pudo lanzar la Pokéball');
    } finally {
      battleActionInFlightRef.current = false;
    }
  };

  const handleFlee = async () => {
    if (!beginBattleAction({
      pendingVictory,
      isBattleEndingRef,
      battleActionInFlightRef,
    })) return;

    let canFinishFlee = false;
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (isBattleEndingRef.current) {
        return;
      }
      const response = await fetch(`${API_URL}/battle/flee`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ battleId: currentBattle.battleId }),
      });
      const data = await response.json();
      if (!response.ok) {
        Alert.alert('No se pudo huir', data.message || 'No se pudo abandonar el combate.');
        return;
      }
      canFinishFlee = true;
    } catch (error) {
      Alert.alert('Error de conexión', 'No se pudo abandonar el combate.');
    } finally {
      if (canFinishFlee) {
        stopPlayback();
        setCurrentBattle(null);
      }
      battleActionInFlightRef.current = false;
    }
  };

  const handleVictoryContinue = async () => {
    if (levelWon) {
      setLevelWon(false);
      return;
    }

    try {
      const storedId = await AsyncStorage.getItem('userId');
      if (storedId) {
        await fetch(`${API_URL}/users/reset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: storedId }),
        });
      }
    } catch (e) { /* ignorar errores de red */ }
    setGameCompleted(false);
    setUser(prev => ({ ...prev, levelProgress: 1 }));
  };

  // --- RENDERS CONDICIONALES ---

  // PANTALLA 4: NIVEL SUPERADO (jefe intermedio derrotado)
  if (levelWon) {
    const beatenLevel = (user?.levelProgress || 2) - 1;
    return (
      <VictoryScreen
        username={user?.username}
        beatenLevel={beatenLevel}
        gameCompleted={false}
        onContinue={handleVictoryContinue}
      />
    );
  }

  // PANTALLA 5: FIN DEL JUEGO (último jefe derrotado)
  if (gameCompleted) {
    return (
      <VictoryScreen
        username={user?.username}
        gameCompleted
        onContinue={handleVictoryContinue}
      />
    );
  }

  // PANTALLA 3: ARENA DE COMBATE
  if (currentBattle) {
    return (
      <BattleScreen
        currentBattle={currentBattle}
        isBattleEnding={Boolean(pendingVictory)}
        playback={playback}
        showSwitchPanel={showSwitchPanel}
        setShowSwitchPanel={setShowSwitchPanel}
        onAttack={handleAttack}
        onCatch={handleCatch}
        onSwitch={handleSwitch}
        onFlee={handleFlee}
      />
    );
  }

  // PANTALLA 2: MENÚ PRINCIPAL
  if (user) {
    return (
      <HomeScreen
        user={user}
        onExplore={() => handleEncounter(false)}
        onGym={() => handleEncounter(true)}
        onReorder={handleReorder}
        onMoveToBox={handleMoveToBox}
        onMoveToTeam={handleMoveToTeam}
        onConfirmRelease={handleConfirmRelease}
        onLogout={async () => {
          await AsyncStorage.removeItem('userToken');
          await AsyncStorage.removeItem('userId');
          setUser(null);
        }}
      />
    );
  }

  // PANTALLA 1: LOGIN / REGISTRO
  return <LoginScreen onLogin={handleLogin} onRegister={handleRegister} />;
}

function AppShell() {
  const { activateAudio } = useMusic();

  return (
    <View
      style={styles.appRoot}
      onStartShouldSetResponderCapture={() => {
        activateAudio();
        return false;
      }}
    >
      <View style={styles.audioBar}>
        <AudioControls />
      </View>
      <AppContent />
    </View>
  );
}

export default function App() {
  return (
    <MusicProvider>
      <AppShell />
    </MusicProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: { flex: 1, backgroundColor: THEME.appBg },
  audioBar: {
    alignItems: 'flex-end',
    height: 54,
    justifyContent: 'center',
    paddingHorizontal: 12,
    zIndex: 1,
  },
});