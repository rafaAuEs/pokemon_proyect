import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getBattlePokemonSpriteSources,
  getStaticPokemonSpriteUri,
} from '../utils/battleSprites';
import { getMoveAnimation } from '../utils/moveAnimations';
import { getLevelInfo } from '../utils/levelProgress';
import { getMoveHint } from '../utils/typeEffectiveness';
import AnimatedPokemon from '../components/battle/AnimatedPokemon';
import AnimatedHpBar from '../components/battle/AnimatedHpBar';
import MoveEffect from '../components/battle/MoveEffect';
import BattleIntro from '../components/battle/BattleIntro';
import Pokeball from '../components/Pokeball';
import useBattleSounds from '../audio/useBattleSounds';
import {
  THEME,
  TYPE_LABELS,
  cardShadow,
  getArenaScene,
  hpColor,
  typeColor,
  typeTextColor,
} from '../theme/modern';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const QUAKE_SHAKE_OFFSETS = [12, -12, 10, -10, 7, -7, 4, -4, 0];

const hpPercentage = (currentHp, maxHp) => {
  if (!maxHp || maxHp <= 0) return '0%';
  return `${Math.max(0, Math.min(100, (currentHp / maxHp) * 100))}%`;
};

function samePositions(previous, next) {
  if (!previous) return false;
  return ['player', 'enemy'].every((side) => (
    Math.round(previous[side].x) === Math.round(next[side].x)
    && Math.round(previous[side].y) === Math.round(next[side].y)
  ));
}

function formatPokemonName(name) {
  const clean = (name || 'Pokémon').replace(/-/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function getMoveDetails(move) {
  if (typeof move === 'string') {
    return { id: move, name: move };
  }
  if (!move || typeof move !== 'object') {
    return { id: '', name: '' };
  }

  const type = typeof move.type === 'string' ? move.type : move.type?.name;
  return {
    id: move.id || move.name,
    name: move.name,
    type,
    power: move.power,
    accuracy: move.accuracy,
    category: move.category,
    priority: move.priority,
  };
}

const HINT_COLORS = {
  strong: THEME.green,
  weak: '#45507A',
  none: THEME.redDark,
  priority: THEME.blue,
};

function getEffectivenessLabel(damageResult) {
  const messageLabels = {
    immune: 'No afecta',
    superEffective: 'Muy eficaz',
    notVeryEffective: 'Poco eficaz',
    normal: null,
  };
  const messageLabel = messageLabels[damageResult?.effectivenessMessage];
  if (messageLabel !== undefined) return messageLabel;

  const effectiveness = damageResult?.effectiveness;
  if (!Number.isFinite(effectiveness)) return null;
  if (effectiveness === 0) return 'No afecta';
  if (effectiveness > 1) return 'Muy eficaz';
  if (effectiveness < 1) return 'Poco eficaz';
  return null;
}

function PokemonSprite({ name, side, style }) {
  const sources = getBattlePokemonSpriteSources(name, side);
  const [sourceIndex, setSourceIndex] = useState(0);
  const source = sources[sourceIndex];

  if (!source) {
    return (
      <View style={[styles.spritePlaceholder, style]} accessibilityLabel="Sprite no disponible">
        <Text style={styles.placeholderGlyph}>?</Text>
      </View>
    );
  }

  return (
    <Image
      key={source}
      source={{ uri: source }}
      style={[styles.pokemonSprite, style]}
      resizeMode="contain"
      accessibilityLabel={`Sprite de ${formatPokemonName(name)}`}
      onError={() => setSourceIndex((previousIndex) => Math.min(previousIndex + 1, sources.length))}
    />
  );
}

// Cuadro de mensajes; debajo del texto va la pregunta del turno y, en el menú de ataques,
// el botón «Volver» (spec RF6.11).
function BattleMessagePanel({ messages, compact = false, fill = false, prompt = null, action = null }) {
  if (!messages?.length && !prompt) return null;

  return (
    <View
      accessibilityRole="summary"
      style={[styles.messageBox, fill && styles.messageBoxFill, compact && styles.messageBoxCompact]}
    >
      {(messages || []).map((entry, index) => {
        const text = typeof entry === 'string' ? entry : entry.text;
        const damageResult = typeof entry === 'string' ? null : entry.damageResult;
        const effectivenessMessage = getEffectivenessLabel(damageResult);
        const showEffectiveness = effectivenessMessage
          && !text.toLowerCase().includes(effectivenessMessage.toLowerCase());
        const showCritical = damageResult?.isCritical
          && !/golpe crítico/i.test(text);

        return (
          <View key={`${index}-${text}`} style={styles.messageLine}>
            <Text style={[styles.messageText, compact && styles.messageTextCompact]}>{text}</Text>
            {showEffectiveness && (
              <View style={[styles.messageTag, effectivenessMessage === 'Muy eficaz' && styles.messageTagStrong]}>
                <Text style={styles.messageTagText}>¡{effectivenessMessage}!</Text>
              </View>
            )}
            {showCritical && (
              <View style={[styles.messageTag, styles.messageTagCritical]}>
                <Text style={styles.messageTagText}>¡Golpe crítico!</Text>
              </View>
            )}
          </View>
        );
      })}
      {(prompt || action) && (
        <View style={styles.promptRow}>
          {prompt ? <Text style={styles.prompt}>{prompt}</Text> : <View />}
          {action}
        </View>
      )}
    </View>
  );
}

// Barra con los PS de todo el equipo bajo los controles (spec RF6.11).
function TeamHpStrip({ team }) {
  if (!team?.length) return null;
  const alive = team.filter((pokemon) => pokemon.currentHp > 0).length;
  const slots = [...team.slice(0, 6), ...Array.from({ length: Math.max(0, 6 - team.length) }, () => null)];
  return (
    <View style={styles.teamStrip} accessibilityLabel={`Tu equipo: ${alive} de ${team.length} en pie`}>
      <Text style={styles.teamStripTitle}>TU EQUIPO · {alive} DE {team.length} EN PIE</Text>
      <View style={styles.teamStripRow}>
        {slots.map((pokemon, index) => (
          <View
            key={pokemon ? pokemon.name : `empty-${index}`}
            style={[styles.teamStripItem, (!pokemon || pokemon.currentHp <= 0) && styles.teamStripItemOff]}
          >
            <Text style={styles.teamStripName} numberOfLines={1}>
              {pokemon ? formatPokemonName(pokemon.name) : 'Libre'}
            </Text>
            <View style={styles.teamStripTrack}>
              {pokemon && (
                <View
                  style={[
                    styles.hpFill,
                    {
                      width: hpPercentage(pokemon.currentHp, pokemon.maxHp),
                      backgroundColor: hpColor(pokemon.currentHp, pokemon.maxHp),
                    },
                  ]}
                />
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// Fila de Pokéballs con el equipo: las de Pokémon debilitados se ven apagadas.
function TeamBalls({ team }) {
  if (!team?.length) return null;
  return (
    <View style={styles.teamBalls}>
      {team.slice(0, 6).map((pokemon, index) => (
        <Pokeball
          key={`${pokemon.name}-${index}`}
          size={12}
          style={pokemon.currentHp <= 0 ? styles.teamBallFainted : null}
        />
      ))}
    </View>
  );
}

function TypeChips({ types, compact }) {
  if (!types?.length) return null;
  return (
    <View style={styles.typeChips}>
      {types.map((type) => (
        <View key={type} style={[styles.typeChip, compact && styles.typeChipCompact, { backgroundColor: typeColor(type) }]}>
          <Text style={[styles.typeChipText, compact && styles.typeChipTextCompact, { color: typeTextColor(type) }]}>
            {(TYPE_LABELS[type] || type).toUpperCase()}
          </Text>
        </View>
      ))}
    </View>
  );
}

// Recuadro de estado: nombre, nivel, tipos, barra de PS y Pokéballs del equipo.
function PokemonStatusPanel({ name, hp, maxHp, level, enemy, compact, team, types }) {
  return (
    <View
      style={[
        styles.status,
        enemy ? styles.statusEnemy : styles.statusPlayer,
        compact && styles.statusCompact,
      ]}
    >
      <View style={styles.statusHeader}>
        <Text style={[styles.statusName, compact && styles.statusNameCompact]} numberOfLines={1}>
          {formatPokemonName(name)}
        </Text>
        <Text style={[styles.statusLevel, compact && styles.statusLevelCompact]}>
          {Number.isFinite(level) ? `Nv. ${level}` : ''}
        </Text>
      </View>
      <TypeChips types={types} compact={compact} />
      <View style={styles.hpLine}>
        <View style={styles.hpLabelPill}>
          <Text style={styles.hpLabel}>PS</Text>
        </View>
        <AnimatedHpBar
          key={name}
          hp={hp}
          maxHp={maxHp}
          color={hpColor(hp, maxHp)}
          trackStyle={styles.hpTrack}
          fillStyle={styles.hpFill}
        />
        {enemy && (
          <Text style={[styles.hpPercent, compact && styles.hpNumbersCompact]}>
            {Math.round(parseFloat(hpPercentage(hp, maxHp)))}%
          </Text>
        )}
      </View>
      <View style={styles.statusFooter}>
        <TeamBalls team={team} />
        {!enemy && (
          <Text style={[styles.hpNumbers, compact && styles.hpNumbersCompact]}>
            {hp} / {maxHp}
          </Text>
        )}
      </View>
    </View>
  );
}

// Botón de acción grande de color (LUCHAR, POKÉMON, POKÉ BALL, HUIR).
// Con `hint`: línea de ayuda bajo la etiqueta (spec RF6.11).
function ActionButton({ label, icon, hint, color, textColor = '#FFFFFF', disabled, onPress, accessibilityLabel, compact }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel || label}${hint ? `. ${hint}` : ''}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, pressed, focused }) => [
        styles.actionButton,
        compact && styles.actionButtonCompact,
        { backgroundColor: color },
        hovered && !disabled && styles.buttonHover,
        focused && styles.focusRing,
        pressed && !disabled && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
    >
      <View style={styles.actionShine} />
      {icon ? <Text style={[styles.actionIcon, { color: textColor }]}>{icon}</Text> : null}
      <View style={styles.actionTextWrap}>
        <Text style={[styles.actionLabel, compact && styles.actionLabelCompact, { color: textColor }]} numberOfLines={1}>
          {label}
        </Text>
        {hint ? (
          <Text style={[styles.actionHint, { color: textColor }]} numberOfLines={1}>{hint}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// Botón de movimiento del color de su tipo, con el tipo y la potencia.
// Con `hint`: eficacia contra el rival o prioridad (spec RF6.11).
function MoveButton({ details, hint, disabled, onPress, compact }) {
  const moveType = typeof details.type === 'string' ? details.type.toLowerCase() : null;
  const background = typeColor(moveType);
  const textColor = typeTextColor(moveType);
  const hasPower = Number.isFinite(details.power) && details.power > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatPokemonName(details.name)}${moveType ? `, tipo ${TYPE_LABELS[moveType] || moveType}` : ''}${hint ? `, ${hint.text}` : ''}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, pressed, focused }) => [
        styles.moveButton,
        compact && styles.moveButtonCompact,
        { backgroundColor: background },
        hovered && !disabled && styles.buttonHover,
        focused && styles.focusRing,
        pressed && !disabled && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
    >
      <View style={styles.actionShine} />
      <Text style={[styles.moveName, compact && styles.moveNameCompact, { color: textColor }]} numberOfLines={1}>
        {formatPokemonName(details.name)}
      </Text>
      <View style={styles.moveMeta}>
        {moveType ? (
          <View style={styles.moveTypeChip}>
            <Text style={styles.moveTypeText}>{(TYPE_LABELS[moveType] || moveType).toUpperCase()}</Text>
          </View>
        ) : null}
        <Text style={[styles.movePower, { color: textColor }]}>
          {hasPower ? `POT ${details.power}` : 'ESTADO'}
        </Text>
      </View>
      {hint ? (
        <View style={[styles.moveHint, { backgroundColor: HINT_COLORS[hint.tone] }]}>
          <Text style={styles.moveHintText}>{hint.text}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function getShownPokemon(playback, side, fallback) {
  if (!playback) return { ...fallback, hidden: false };
  const shown = playback.display?.[side];
  if (!shown) return { ...fallback, hidden: true };
  return {
    name: shown.name,
    hp: shown.hp,
    maxHp: shown.maxHp,
    fainted: shown.fainted,
    hidden: false,
  };
}

// Tipos del Pokémon que se ve en pantalla (salen de teamState / enemyTeamState del backend).
function getShownTypes(currentBattle, side, name) {
  if (side === 'player') {
    return (currentBattle.teamState || []).find((pokemon) => pokemon.name === name)?.types || [];
  }
  const fromTeam = (currentBattle.enemyTeamState || []).find((pokemon) => pokemon.name === name)?.types;
  if (fromTeam?.length) return fromTeam;
  return name === currentBattle.enemyPokemonName ? currentBattle.enemyTypes || [] : [];
}

function getBattleBadge(currentBattle) {
  if (!currentBattle.isBoss) {
    if (currentBattle.wildRarity === 'legendario') return { label: '👑 LEGENDARIO', color: '#7B2FF7' };
    if (currentBattle.wildRarity === 'rara') return { label: '✨ SALVAJE RARO', color: THEME.gold, dark: true };
    if (currentBattle.wildRarity === 'poco común') return { label: 'POCO COMÚN', color: '#2BB3A3' };
    return { label: 'SALVAJE', color: THEME.green };
  }
  return currentBattle.isLeader
    ? { label: 'LÍDER', color: THEME.gold, dark: true }
    : { label: 'ENTRENADOR', color: THEME.blue };
}

export default function BattleScreen({
  currentBattle,
  isBattleEnding: battleEndingProp = false,
  playback = null,
  showSwitchPanel,
  setShowSwitchPanel,
  onAttack,
  onCatch,
  onSwitch,
  onFlee,
}) {
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const { width, height } = useWindowDimensions();
  // Mientras se reproducen los eventos del turno, todos los controles quedan bloqueados.
  const isBattleEnding = battleEndingProp || Boolean(playback);
  const playbackEvent = playback?.event ?? null;
  const playbackStepKey = playback?.stepKey ?? null;
  const shownEnemy = getShownPokemon(playback, 'enemy', {
    name: currentBattle.enemyPokemonName || currentBattle.enemyName || '',
    hp: currentBattle.enemyHp,
    maxHp: currentBattle.enemyMaxHp,
    fainted: currentBattle.enemyHp <= 0,
  });
  const shownPlayer = getShownPokemon(playback, 'player', {
    name: currentBattle.currentPokemonName,
    hp: currentBattle.playerHp,
    maxHp: currentBattle.playerMaxHp,
    fainted: currentBattle.playerHp <= 0,
  });
  const shownMessages = playback
    ? [{ text: playback.caption }]
    : currentBattle.battleMessages;
  const enemySpriteName = shownEnemy.name;
  const compact = width < 480;
  const sideBySideControls = width >= 640;
  const shortViewport = height < 760;
  const actionDisabled = isBattleEnding || currentBattle.needsSwitch;
  const spriteSizeStyle = compact
    ? styles.pokemonSpriteCompact
    : shortViewport
      ? styles.pokemonSpriteMedium
      : styles.pokemonSpriteLarge;
  const moveOptions = currentBattle.moveDetails?.length
    ? currentBattle.moveDetails
    : currentBattle.moves || [];
  const teamOptions = currentBattle.teamState || [];
  const switchOptions = teamOptions
    .filter((pokemon) => pokemon.name !== currentBattle.currentPokemonName);
  const locationLabel = currentBattle.levelName || 'Combate';
  const levelInfo = Number.isFinite(currentBattle.level) ? getLevelInfo(currentBattle.level) : null;
  const scene = getArenaScene(levelInfo?.zoneIndex);
  const badge = getBattleBadge(currentBattle);

  useBattleSounds(playback);

  // El efecto del movimiento sigue visible durante el paso de daño que le sigue.
  const lastMoveRef = useRef(null);
  if (!playback) {
    lastMoveRef.current = null;
  } else if (playbackEvent?.type === 'move') {
    lastMoveRef.current = { event: playbackEvent, stepKey: playbackStepKey };
  }
  const activeMove = lastMoveRef.current;

  // Centros de los sprites en coordenadas de la arena, para colocar los efectos.
  const layoutRef = useRef({});
  const [spritePositions, setSpritePositions] = useState(null);
  const trackLayout = (key) => (event) => {
    const { x, y, width: layoutWidth, height: layoutHeight } = event.nativeEvent.layout;
    layoutRef.current[key] = { x, y, width: layoutWidth, height: layoutHeight };
    const { enemyFormation, enemySprite, playerFormation, playerSprite } = layoutRef.current;
    if (!enemyFormation || !enemySprite || !playerFormation || !playerSprite) return;
    const next = {
      enemy: {
        x: enemyFormation.x + enemySprite.x + enemySprite.width / 2,
        y: enemyFormation.y + enemySprite.y + enemySprite.height / 2,
      },
      player: {
        x: playerFormation.x + playerSprite.x + playerSprite.width / 2,
        y: playerFormation.y + playerSprite.y + playerSprite.height / 2,
      },
    };
    setSpritePositions((previous) => (samePositions(previous, next) ? previous : next));
  };

  // Los movimientos de tipo terremoto sacuden toda la arena.
  const arenaShake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (playbackEvent?.type !== 'move' || getMoveAnimation(playbackEvent).kind !== 'quake') {
      return undefined;
    }
    const animation = Animated.sequence([
      Animated.delay(200),
      ...QUAKE_SHAKE_OFFSETS.map((offset) => Animated.timing(arenaShake, {
        toValue: offset,
        duration: 55,
        useNativeDriver: USE_NATIVE_DRIVER,
      })),
    ]);
    animation.start();
    return () => {
      animation.stop();
      arenaShake.setValue(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackStepKey]);

  if (showSwitchPanel) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.screen}>
          <View style={styles.partyHeader}>
            <Text style={styles.partyTitle}>
              {currentBattle.needsSwitch ? '¿Qué Pokémon sale?' : 'Cambiar Pokémon'}
            </Text>
            <Text style={styles.partyHint}>
              {currentBattle.needsSwitch
                ? 'Tu Pokémon se ha debilitado. Elige quién continúa.'
                : 'Elige un compañero para continuar el combate.'}
            </Text>
          </View>

          <BattleMessagePanel messages={currentBattle.battleMessages} compact />

          <View style={styles.partyList}>
            {teamOptions.map((pokemon) => {
              const isActive = pokemon.name === currentBattle.currentPokemonName;
              const isFainted = pokemon.currentHp <= 0;
              const isDisabled = isActive || isFainted || isBattleEnding;
              return (
                <Pressable
                  key={pokemon.name}
                  accessibilityLabel={`${isActive ? 'Pokémon activo' : 'Elegir'} ${pokemon.name}${isFainted ? ', debilitado' : ''}`}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isDisabled }}
                  disabled={isDisabled}
                  onPress={() => onSwitch(pokemon.name)}
                  style={({ hovered, pressed, focused }) => [
                    styles.partyRow,
                    isActive && styles.partyRowActive,
                    hovered && !isDisabled && styles.partyRowHover,
                    focused && styles.focusRing,
                    pressed && !isDisabled && styles.buttonPressedFlat,
                    isFainted && styles.partyRowFainted,
                  ]}
                >
                  <View style={styles.partySpriteWrap}>
                    <Image
                      source={{ uri: getStaticPokemonSpriteUri(pokemon.name) }}
                      style={styles.partySprite}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.partyInfo}>
                    <View style={styles.partyNameRow}>
                      <Text style={styles.partyName} numberOfLines={1}>
                        {formatPokemonName(pokemon.name)}
                      </Text>
                      <Text style={styles.partyLevel}>
                        {Number.isFinite(pokemon.level) ? `Nv. ${pokemon.level}` : ''}
                      </Text>
                    </View>
                    <View style={styles.hpLine}>
                      <View style={styles.hpLabelPill}>
                        <Text style={styles.hpLabel}>PS</Text>
                      </View>
                      <View style={styles.hpTrack}>
                        <View
                          style={[
                            styles.hpFill,
                            {
                              width: hpPercentage(pokemon.currentHp, pokemon.maxHp),
                              backgroundColor: hpColor(pokemon.currentHp, pokemon.maxHp),
                            },
                          ]}
                        />
                      </View>
                    </View>
                    <View style={styles.partyFooter}>
                      <Text style={styles.partyHp}>{pokemon.currentHp} / {pokemon.maxHp}</Text>
                      {isActive && (
                        <View style={[styles.partyTag, styles.partyTagActive]}>
                          <Text style={styles.partyTagText}>EN COMBATE</Text>
                        </View>
                      )}
                      {isFainted && (
                        <View style={[styles.partyTag, styles.partyTagFainted]}>
                          <Text style={styles.partyTagText}>DEBILITADO</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </Pressable>
              );
            })}

            {switchOptions.length === 0 && (
              <Text style={styles.partyHint}>No hay otros Pokémon en el equipo.</Text>
            )}
          </View>

          {!currentBattle.needsSwitch && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isBattleEnding }}
              disabled={isBattleEnding}
              onPress={() => setShowSwitchPanel(false)}
              style={({ hovered, pressed, focused }) => [
                styles.backButton,
                hovered && !isBattleEnding && styles.buttonHover,
                focused && styles.focusRing,
                pressed && !isBattleEnding && styles.buttonPressedFlat,
              ]}
            >
              <Text style={styles.backButtonText}>Volver al combate</Text>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const enemyTypes = getShownTypes(currentBattle, 'enemy', enemySpriteName);
  const aliveCount = teamOptions.filter((pokemon) => pokemon.currentHp > 0).length;
  const backFromMoves = showMoveMenu ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Volver"
      accessibilityState={{ disabled: isBattleEnding }}
      disabled={isBattleEnding}
      onPress={() => setShowMoveMenu(false)}
      style={({ hovered, pressed, focused }) => [
        styles.inlineBackButton,
        hovered && !isBattleEnding && styles.buttonHover,
        focused && styles.focusRing,
        pressed && !isBattleEnding && styles.buttonPressedFlat,
      ]}
    >
      <Text style={styles.backButtonText}>‹ Volver</Text>
    </Pressable>
  ) : null;

  const menu = showMoveMenu ? (
    <View style={[styles.menuBox, sideBySideControls && styles.menuBoxSide]}>
      <View style={styles.menuGrid}>
        {moveOptions.map((move, index) => {
          const details = getMoveDetails(move);
          return (
            <View key={`${details.name}-${index}`} style={styles.menuGridItem}>
              <MoveButton
                details={details}
                hint={getMoveHint(details, enemyTypes)}
                disabled={actionDisabled}
                compact={compact}
                onPress={() => {
                  setShowMoveMenu(false);
                  onAttack(details.id);
                }}
              />
            </View>
          );
        })}
      </View>
      {moveOptions.length === 0 && (
        <Text style={styles.partyHint}>No hay movimientos.</Text>
      )}
    </View>
  ) : (
    <View style={[styles.menuBox, sideBySideControls && styles.menuBoxSide]}>
      <View style={styles.menuGrid}>
        <View style={styles.menuGridItem}>
          <ActionButton
            label="LUCHAR"
            icon="⚔"
            hint={`${moveOptions.length} movimiento${moveOptions.length === 1 ? '' : 's'}`}
            color={THEME.actionRed}
            disabled={actionDisabled}
            compact={compact}
            onPress={() => setShowMoveMenu(true)}
          />
        </View>
        <View style={styles.menuGridItem}>
          <ActionButton
            label="POKÉMON"
            icon="◓"
            hint={`${aliveCount} de ${teamOptions.length} en pie`}
            accessibilityLabel="Cambiar Pokémon"
            color={THEME.green}
            disabled={isBattleEnding}
            compact={compact}
            onPress={() => setShowSwitchPanel((previous) => !previous)}
          />
        </View>
        <View style={styles.menuGridItem}>
          <ActionButton
            label="POKÉ BALL"
            icon="●"
            hint={currentBattle.isBoss ? 'No en jefes' : 'Solo salvajes'}
            accessibilityLabel="Lanzar Pokéball"
            color={THEME.yellow}
            textColor="#2A2100"
            disabled={isBattleEnding || currentBattle.isBoss}
            compact={compact}
            onPress={onCatch}
          />
        </View>
        <View style={styles.menuGridItem}>
          <ActionButton
            label="HUIR"
            icon="➜"
            hint={currentBattle.isBoss ? 'No puedes huir de un jefe' : 'Vuelves al menú'}
            color={THEME.blue}
            disabled={isBattleEnding || currentBattle.isBoss}
            compact={compact}
            onPress={onFlee}
          />
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.screen, shortViewport && styles.screenShort]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.locationPill}>
            <Text style={styles.locationText} numberOfLines={1}>{locationLabel}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: badge.color }]}>
            <Text style={[styles.badgeText, badge.dark && styles.badgeTextDark]}>
              {badge.label}
            </Text>
          </View>
        </View>

        <Animated.View
          style={[
            styles.arena,
            compact && styles.arenaCompact,
            shortViewport && !compact && styles.arenaShort,
            { transform: [{ translateX: arenaShake }] },
          ]}
        >
          <LinearGradient colors={scene.sky} style={styles.sky} />
          <LinearGradient colors={scene.ground} style={styles.ground} />

          <View style={[styles.statusSlot, styles.enemyStatusSlot]}>
            <PokemonStatusPanel
              name={enemySpriteName}
              hp={shownEnemy.hp}
              maxHp={shownEnemy.maxHp}
              level={currentBattle.enemyLevel}
              compact={compact}
              team={currentBattle.isBoss ? currentBattle.enemyTeamState : null}
              types={enemyTypes}
              enemy
            />
          </View>

          <View
            onLayout={trackLayout('enemyFormation')}
            style={[styles.formation, styles.enemyFormation]}
          >
            <View
              style={[
                styles.platform,
                compact && styles.platformCompact,
                { backgroundColor: scene.platform, borderColor: scene.rim },
              ]}
            />
            <AnimatedPokemon
              key={`enemy-${enemySpriteName}`}
              side="enemy"
              event={playbackEvent}
              stepKey={playbackStepKey}
              fainted={shownEnemy.fainted}
              hidden={shownEnemy.hidden}
              onLayout={trackLayout('enemySprite')}
            >
              <PokemonSprite name={enemySpriteName} side="enemy" style={spriteSizeStyle} />
            </AnimatedPokemon>
          </View>

          <View
            onLayout={trackLayout('playerFormation')}
            style={[styles.formation, styles.playerFormation]}
          >
            <View
              style={[
                styles.platform,
                styles.platformPlayer,
                compact && styles.platformCompact,
                { backgroundColor: scene.platform, borderColor: scene.rim },
              ]}
            />
            <AnimatedPokemon
              key={`player-${shownPlayer.name}`}
              side="player"
              event={playbackEvent}
              stepKey={playbackStepKey}
              fainted={shownPlayer.fainted}
              hidden={shownPlayer.hidden}
              onLayout={trackLayout('playerSprite')}
            >
              <PokemonSprite name={shownPlayer.name} side="player" style={spriteSizeStyle} />
            </AnimatedPokemon>
          </View>

          <View style={[styles.statusSlot, styles.playerStatusSlot]}>
            <PokemonStatusPanel
              name={shownPlayer.name}
              hp={shownPlayer.hp}
              maxHp={shownPlayer.maxHp}
              level={currentBattle.playerLevel}
              compact={compact}
              team={teamOptions}
              types={getShownTypes(currentBattle, 'player', shownPlayer.name)}
            />
          </View>

          <MoveEffect
            event={activeMove?.event}
            stepKey={activeMove?.stepKey}
            positions={spritePositions}
          />
          <BattleIntro key={currentBattle.battleId || 'intro'} />
        </Animated.View>

        <View style={[styles.controls, sideBySideControls && styles.controlsSide]}>
          <View style={[styles.messageSlot, sideBySideControls && styles.messageSlotSide]}>
            <BattleMessagePanel
              messages={shownMessages}
              compact={compact || shortViewport}
              fill={sideBySideControls}
              prompt={playback || currentBattle.needsSwitch
                ? null
                : showMoveMenu
                  ? 'Elige un movimiento'
                  : `¿Qué hará ${formatPokemonName(currentBattle.currentPokemonName)}?`}
              action={backFromMoves}
            />
          </View>
          {menu}
        </View>
        <TeamHpStrip team={teamOptions} />
      </ScrollView>
    </SafeAreaView>
  );
}

const bold = { color: THEME.text, fontWeight: '800' };

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.appBg,
  },
  screen: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 12,
  },
  screenShort: {
    paddingTop: 2,
    paddingBottom: 10,
    gap: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  locationPill: {
    flexShrink: 1,
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  locationText: {
    ...bold,
    fontSize: 14,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: {
    ...bold,
    fontSize: 12,
    letterSpacing: 1,
  },
  badgeTextDark: {
    color: '#2A2100',
  },
  arena: {
    height: 420,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 22,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    ...cardShadow,
  },
  arenaShort: {
    height: 330,
  },
  arenaCompact: {
    height: 300,
  },
  sky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
  ground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '42%',
  },
  statusSlot: {
    position: 'absolute',
    zIndex: 3,
    width: '46%',
    maxWidth: 320,
  },
  enemyStatusSlot: {
    top: 14,
    left: 14,
  },
  playerStatusSlot: {
    right: 14,
    bottom: 14,
  },
  status: {
    backgroundColor: THEME.panel,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    gap: 6,
    ...cardShadow,
  },
  statusEnemy: {
    borderLeftWidth: 4,
    borderLeftColor: THEME.red,
  },
  statusPlayer: {
    borderLeftWidth: 4,
    borderLeftColor: THEME.blue,
  },
  statusCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusName: {
    ...bold,
    flexShrink: 1,
    fontSize: 17,
  },
  statusNameCompact: {
    fontSize: 13,
  },
  statusLevel: {
    color: THEME.textSoft,
    fontWeight: '700',
    fontSize: 13,
  },
  statusLevelCompact: {
    fontSize: 11,
  },
  typeChips: {
    flexDirection: 'row',
    gap: 4,
  },
  typeChip: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  typeChipCompact: {
    paddingHorizontal: 5,
  },
  typeChipText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  typeChipTextCompact: {
    fontSize: 8,
  },
  hpLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hpLabelPill: {
    backgroundColor: THEME.yellow,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  hpLabel: {
    color: '#2A2100',
    fontWeight: '900',
    fontSize: 10,
  },
  hpTrack: {
    flex: 1,
    height: 9,
    backgroundColor: THEME.hpTrack,
    borderRadius: 999,
    overflow: 'hidden',
  },
  hpFill: {
    height: '100%',
    borderRadius: 999,
  },
  statusFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 12,
    gap: 6,
  },
  hpNumbers: {
    ...bold,
    marginLeft: 'auto',
    fontSize: 14,
  },
  hpNumbersCompact: {
    fontSize: 11,
  },
  teamBalls: {
    flexDirection: 'row',
    gap: 3,
  },
  teamBallFainted: {
    opacity: 0.25,
  },
  formation: {
    position: 'absolute',
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  enemyFormation: {
    top: '12%',
    right: '7%',
  },
  playerFormation: {
    bottom: 2,
    left: '5%',
  },
  platform: {
    position: 'absolute',
    bottom: 2,
    width: '96%',
    height: 34,
    borderRadius: 999,
    borderBottomWidth: 6,
    opacity: 0.95,
  },
  platformPlayer: {
    width: '110%',
    height: 42,
  },
  platformCompact: {
    height: 20,
    borderBottomWidth: 4,
  },
  pokemonSprite: {
    width: 190,
    height: 190,
    flexShrink: 0,
  },
  pokemonSpriteLarge: {
    width: 190,
    height: 190,
  },
  pokemonSpriteMedium: {
    width: 150,
    height: 150,
  },
  pokemonSpriteCompact: {
    width: 110,
    height: 110,
  },
  spritePlaceholder: {
    width: 190,
    height: 190,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderGlyph: {
    ...bold,
    fontSize: 40,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  controls: {
    gap: 12,
  },
  controlsSide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  messageSlot: {
    gap: 8,
  },
  messageSlotSide: {
    flex: 1,
    minWidth: 0,
  },
  messageBox: {
    minHeight: 96,
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 6,
    ...cardShadow,
  },
  messageBoxFill: {
    flexGrow: 1,
  },
  messageBoxCompact: {
    minHeight: 72,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  messageLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  messageText: {
    color: THEME.text,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  messageTextCompact: {
    fontSize: 15,
    lineHeight: 21,
  },
  messageTag: {
    backgroundColor: THEME.cardRaised,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  messageTagStrong: {
    backgroundColor: THEME.green,
  },
  messageTagCritical: {
    backgroundColor: THEME.red,
  },
  messageTagText: {
    ...bold,
    fontSize: 12,
  },
  promptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  prompt: {
    flexShrink: 1,
    color: THEME.yellow,
    fontSize: 14,
    fontWeight: '800',
  },
  inlineBackButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardRaised,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
  },
  focusRing: THEME.focusRing,
  hpPercent: {
    ...bold,
    minWidth: 34,
    textAlign: 'right',
    fontSize: 12,
  },
  actionTextWrap: {
    flexShrink: 1,
  },
  actionHint: {
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.92,
  },
  moveHint: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  moveHintText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  teamStrip: {
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  teamStripTitle: {
    color: THEME.textSoft,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  teamStripRow: {
    flexDirection: 'row',
    gap: 6,
  },
  teamStripItem: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  teamStripItemOff: {
    opacity: 0.4,
  },
  teamStripName: {
    ...bold,
    fontSize: 10,
  },
  teamStripTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: THEME.hpTrack,
    overflow: 'hidden',
  },
  menuBox: {
    width: '100%',
    gap: 8,
  },
  menuBoxSide: {
    width: '46%',
    maxWidth: 380,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  menuGridItem: {
    width: '50%',
    padding: 4,
  },
  actionButton: {
    minHeight: 62,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
    overflow: 'hidden',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0, 0, 0, 0.28)',
    ...cardShadow,
  },
  actionButtonCompact: {
    minHeight: 54,
  },
  actionShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  actionIcon: {
    fontSize: 18,
    fontWeight: '900',
  },
  actionLabel: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1,
  },
  actionLabelCompact: {
    fontSize: 14,
  },
  buttonHover: {
    transform: [{ translateY: -1 }],
    opacity: 0.95,
  },
  buttonPressed: {
    transform: [{ translateY: 2 }],
    borderBottomWidth: 2,
  },
  buttonPressedFlat: {
    transform: [{ translateY: 1 }],
    opacity: 0.9,
  },
  buttonDisabled: {
    opacity: 0.38,
  },
  moveButton: {
    minHeight: 66,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0, 0, 0, 0.28)',
    ...cardShadow,
  },
  moveButtonCompact: {
    minHeight: 58,
    paddingHorizontal: 9,
  },
  moveName: {
    fontSize: 16,
    fontWeight: '900',
  },
  moveNameCompact: {
    fontSize: 13,
  },
  moveMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  moveTypeChip: {
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  moveTypeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  movePower: {
    fontSize: 11,
    fontWeight: '800',
  },
  backButton: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardRaised,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
  },
  backButtonText: {
    ...bold,
    fontSize: 15,
  },
  partyHeader: {
    gap: 6,
    paddingHorizontal: 4,
  },
  partyTitle: {
    ...bold,
    fontSize: 24,
  },
  partyHint: {
    color: THEME.textSoft,
    fontSize: 14,
    lineHeight: 20,
  },
  partyList: {
    gap: 8,
  },
  partyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 76,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    gap: 10,
  },
  partyRowActive: {
    borderColor: THEME.blue,
    borderWidth: 2,
  },
  partyRowHover: {
    backgroundColor: THEME.cardRaised,
  },
  partyRowFainted: {
    opacity: 0.5,
  },
  partySpriteWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partySprite: {
    width: 52,
    height: 52,
  },
  partyInfo: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  partyNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  partyName: {
    ...bold,
    flex: 1,
    fontSize: 16,
  },
  partyLevel: {
    color: THEME.textSoft,
    fontWeight: '700',
    fontSize: 13,
  },
  partyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  partyHp: {
    color: THEME.textSoft,
    fontWeight: '700',
    fontSize: 13,
  },
  partyTag: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  partyTagActive: {
    backgroundColor: THEME.blue,
  },
  partyTagFainted: {
    backgroundColor: THEME.red,
  },
  partyTagText: {
    ...bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
});
