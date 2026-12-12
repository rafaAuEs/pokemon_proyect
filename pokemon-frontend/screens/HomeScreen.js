import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Image,
  Modal,
  ScrollView,
  SafeAreaView,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import Pokeball from '../components/Pokeball';
import PokeLogo from '../components/PokeLogo';
import { THEME, cardShadow, getArenaScene } from '../theme/modern';
import { LEVELS_PER_ZONE, TOTAL_LEVELS, getLevelInfo } from '../utils/levelProgress';

const spriteUri = (name) =>
  `https://img.pokemondb.net/sprites/home/normal/${(name || '').toLowerCase()}.png`;

const formatName = (name) => {
  const clean = (name || '').replace(/-/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const BUTTON_VARIANTS = {
  primary: { backgroundColor: THEME.actionRed },
  success: { backgroundColor: THEME.green },
  info: { backgroundColor: THEME.blue },
  danger: { backgroundColor: THEME.redDark },
  ghost: { backgroundColor: THEME.cardRaised },
  link: { backgroundColor: 'transparent' },
};

const TEAM_SIZE = 6;

// Con `hint`: segunda línea que explica qué hace el botón (spec RF6.11).
function Button({ label, hint, onPress, disabled, accessibilityLabel, style, textStyle, variant = 'ghost' }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel || label}${hint ? `. ${hint}` : ''}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, pressed, focused }) => [
        styles.button,
        BUTTON_VARIANTS[variant],
        variant !== 'ghost' && variant !== 'link' && styles.buttonRaised,
        hovered && !disabled && styles.buttonHover,
        focused && styles.focusRing,
        pressed && !disabled && styles.buttonPressed,
        disabled && styles.buttonDisabled,
        hint && styles.buttonWithHint,
        style,
      ]}
    >
      <Text style={[styles.buttonText, textStyle]} numberOfLines={1}>
        {label}
      </Text>
      {hint ? <Text style={styles.buttonHint} numberOfLines={1}>{hint}</Text> : null}
    </Pressable>
  );
}

// Ruta de la zona: 10 casillas, la primera es el punto de control y la última el líder.
function ZoneRoute({ info }) {
  const steps = Array.from({ length: LEVELS_PER_ZONE }, (_, index) => index + 1);
  return (
    <View style={styles.routeWrap}>
    <View style={styles.route} accessibilityLabel={`Nivel ${info.stepInZone} de ${LEVELS_PER_ZONE} en ${info.zoneName}`}>
      {steps.map((step) => {
        const done = step < info.stepInZone;
        const current = step === info.stepInZone;
        const isCheckpoint = step === 1;
        const isLeader = step === LEVELS_PER_ZONE;
        return (
          <View
            key={step}
            style={[
              styles.routeStep,
              done && styles.routeStepDone,
              isLeader && styles.routeStepLeader,
              current && styles.routeStepCurrent,
            ]}
          >
            <Text style={[styles.routeStepText, (done || current) && styles.routeStepTextOn]}>
              {isLeader ? '★' : isCheckpoint ? '⚑' : step}
            </Text>
          </View>
        );
      })}
    </View>
      <View style={styles.routeLegend}>
        <Text style={styles.routeLegendText}>⚑ Punto de control</Text>
        <Text style={styles.routeLegendText}>Estás aquí: nivel {info.level}</Text>
        <Text style={styles.routeLegendText}>★ Líder</Text>
      </View>
    </View>
  );
}

export default function HomeScreen({
  user,
  onExplore,
  onGym,
  onReorder,
  onMoveToBox,
  onMoveToTeam,
  onConfirmRelease,
  onLogout,
}) {
  const [showTeamManager, setShowTeamManager] = useState(false);
  const [showPC, setShowPC] = useState(false);
  const [releaseConfirm, setReleaseConfirm] = useState(null);
  const { width } = useWindowDimensions();

  const team = user?.pokemonTeam || [];
  const box = user?.pokemonBox || [];
  const level = user?.levelProgress || 1;
  const info = getLevelInfo(level);
  const scene = getArenaScene(info.zoneIndex);
  const wideLayout = width >= 820;
  const compactLayout = width < 400;
  const progress = `${Math.round(((level - 1) / TOTAL_LEVELS) * 100)}%`;

  const confirmRelease = () => {
    const name = releaseConfirm;
    setReleaseConfirm(null);
    if (name) onConfirmRelease(name);
  };

  return (
    <View style={styles.background}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={[styles.scroll, wideLayout && styles.scrollWide]}
          showsVerticalScrollIndicator={false}
        >
          <LinearGradient
            colors={[THEME.red, '#8E1F0A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.brandGroup}>
              <Pokeball size={40} />
              <View style={styles.brandText}>
                <PokeLogo size={28} />
                <Text style={styles.brandCaption} numberOfLines={1}>
                  Entrenador {user?.username || ''}
                </Text>
              </View>
            </View>
            <View style={styles.levelBadge}>
              <Text style={styles.levelLabel}>NIVEL</Text>
              <Text style={styles.levelValue}>
                {level}<Text style={styles.levelTotal}>/{TOTAL_LEVELS}</Text>
              </Text>
            </View>
            <View style={styles.progressBlock}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: progress }]} />
              </View>
              <Text style={styles.progressText}>Aventura completada: {progress}</Text>
            </View>
          </LinearGradient>

          <View style={[styles.contentGrid, wideLayout && styles.contentGridWide]}>
            <View style={[styles.column, wideLayout && styles.primaryColumnWide]}>
              <View style={[styles.zoneCard, cardShadow]}>
                <LinearGradient colors={scene.sky} style={StyleSheet.absoluteFill} />
                <LinearGradient
                  colors={['rgba(10, 15, 28, 0.15)', 'rgba(10, 15, 28, 0.88)']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.zoneContent}>
                  <View style={styles.zoneChip}>
                    <Text style={styles.zoneChipText}>ZONA {info.zoneIndex + 1} / 10</Text>
                  </View>
                  <Text style={styles.zoneTitle} accessibilityRole="header">{info.zoneName}</Text>
                  <ZoneRoute info={info} />
                  <Text style={styles.zoneFact}>
                    {info.isLeaderLevel
                      ? `★ ¡El ${info.leaderName} te espera!`
                      : `★ ${info.leaderName} en el nivel ${info.leaderLevel} · faltan ${info.levelsToLeader}`}
                  </Text>
                  <Text style={styles.hintTextLight}>
                    Si pierdes un combate vuelves al nivel {info.checkpointLevel}. Vence al líder para fijar el siguiente punto de control.
                  </Text>
                </View>
              </View>

              <Card>
                <Text style={styles.cardTitle} accessibilityRole="header">¿Qué hacemos?</Text>
                <Button
                  label="🌿  Explorar hierba alta"
                  hint="Captura Pokémon para tu equipo"
                  accessibilityLabel="Explorar hierba alta"
                  onPress={onExplore}
                  variant="success"
                  style={styles.menuButton}
                  textStyle={styles.menuButtonText}
                />
                <Button
                  label={info.isLeaderLevel ? '★  Retar al líder' : '⚔  Retar al jefe'}
                  hint={info.isLeaderLevel
                    ? 'Gana para fijar el siguiente punto de control'
                    : `Gana para pasar al nivel ${Math.min(level + 1, TOTAL_LEVELS)}`}
                  accessibilityLabel={info.isLeaderLevel ? `Retar al ${info.leaderName}` : 'Retar al jefe del nivel'}
                  onPress={onGym}
                  variant="primary"
                  style={styles.menuButton}
                  textStyle={styles.menuButtonText}
                />
              </Card>
            </View>

            <View style={[styles.column, wideLayout && styles.secondaryColumnWide]}>
              <Card>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} accessibilityRole="header">Equipo <Text style={styles.cardCount}>{team.length}/{TEAM_SIZE}</Text></Text>
                  {team.length > 1 && (
                    <Button
                      label={showTeamManager ? 'Listo' : 'Ordenar'}
                      onPress={() => setShowTeamManager((p) => !p)}
                      style={styles.smallButton}
                      textStyle={styles.smallButtonText}
                    />
                  )}
                </View>

                {team.length === 0 ? (
                  <Text style={styles.bodyText}>Sin Pokémon. ¡Sal a explorar!</Text>
                ) : showTeamManager ? (
                  <View style={styles.managerWrap}>
                    <Text style={styles.hintText}>
                      El primer Pokémon de la lista será el que entre a combatir.
                    </Text>
                    {team.map((name, index) => (
                      <View
                        key={name}
                        style={[styles.row, compactLayout && styles.rowCompact]}
                      >
                        <Text style={styles.rowIndex}>{index + 1}</Text>
                        <Image
                          source={{ uri: spriteUri(name) }}
                          style={styles.rowSprite}
                          resizeMode="contain"
                        />
                        <View style={styles.rowInfo}>
                          <Text style={styles.rowName} numberOfLines={1}>{formatName(name)}</Text>
                          {index === 0 && <Text style={styles.rowTag}>SALE PRIMERO</Text>}
                        </View>
                        <View style={[styles.rowActions, compactLayout && styles.rowActionsCompact]}>
                          <Button
                            label="▲"
                            accessibilityLabel={`Mover a ${name} una posición arriba`}
                            onPress={() => onReorder(index, -1)}
                            disabled={index === 0}
                            style={styles.iconButton}
                          />
                          <Button
                            label="▼"
                            accessibilityLabel={`Mover a ${name} una posición abajo`}
                            onPress={() => onReorder(index, 1)}
                            disabled={index === team.length - 1}
                            style={styles.iconButton}
                          />
                          <Button
                            label="PC"
                            accessibilityLabel={`Enviar a ${name} al PC`}
                            onPress={() => onMoveToBox(name)}
                            disabled={team.length <= 1}
                            style={styles.iconButton}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.teamGrid}>
                    {team.map((name, index) => (
                      <View key={name} style={[styles.teamSlot, index === 0 && styles.teamSlotLeader]}>
                        <View style={styles.teamSpriteWrap}>
                          <Image
                            source={{ uri: spriteUri(name) }}
                            style={styles.teamSprite}
                            resizeMode="contain"
                          />
                        </View>
                        <Text style={styles.teamName} numberOfLines={1}>{formatName(name)}</Text>
                        {index === 0 && (
                          <View style={styles.leadChip}>
                            <Text style={styles.leadChipText}>SALE 1º</Text>
                          </View>
                        )}
                      </View>
                    ))}
                    {Array.from({ length: Math.max(0, TEAM_SIZE - team.length) }, (_, index) => (
                      <View key={`empty-${index}`} style={[styles.teamSlot, styles.teamSlotEmpty]}>
                        <View style={styles.teamSpriteWrap}>
                          <Text style={styles.emptySlotHint}>Captura en la hierba</Text>
                        </View>
                        <Text style={styles.emptySlotName}>Hueco libre</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Card>

              {box.length > 0 && (
                <View style={[styles.pcCard, cardShadow]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`PC de Bill, ${box.length} Pokémon guardados`}
                    accessibilityState={{ expanded: showPC }}
                    onPress={() => setShowPC((p) => !p)}
                    style={({ hovered, focused }) => [
                      styles.pcRow,
                      hovered && styles.pcRowHover,
                      focused && styles.focusRing,
                    ]}
                  >
                    <Text style={styles.pcIcon}>🖥</Text>
                    <View style={styles.rowInfo}>
                      <Text style={styles.rowName}>PC de Bill</Text>
                      <Text style={styles.pcCount}>
                        {box.length} Pokémon guardado{box.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <Text style={styles.pcChevron}>{showPC ? '▴' : '▾'}</Text>
                  </Pressable>

                  {showPC && (
                    <View style={[styles.managerWrap, styles.pcList]}>
                      <Text style={styles.hintText}>
                        Muévelos al equipo si tienes hueco (máx. {TEAM_SIZE}).
                      </Text>
                      {box.map((name) => (
                        <View key={name} style={styles.row}>
                          <Image source={{ uri: spriteUri(name) }} style={styles.rowSprite} resizeMode="contain" />
                          <View style={styles.rowInfo}>
                            <Text style={styles.rowName} numberOfLines={1}>{formatName(name)}</Text>
                          </View>
                          <View style={styles.rowActions}>
                            <Button
                              label="Equipo"
                              accessibilityLabel={`Devolver a ${name} al equipo`}
                              onPress={() => onMoveToTeam(name)}
                              disabled={team.length >= TEAM_SIZE}
                              variant="info"
                              style={styles.pillButton}
                              textStyle={styles.smallButtonText}
                            />
                            <Button
                              label="Soltar"
                              accessibilityLabel={`Soltar a ${name}`}
                              onPress={() => setReleaseConfirm(name)}
                              variant="danger"
                              style={styles.pillButton}
                              textStyle={styles.smallButtonText}
                            />
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>

          <Button
            label="Cerrar sesión"
            onPress={onLogout}
            variant="link"
            style={styles.logoutButton}
            textStyle={styles.logoutText}
          />
        </ScrollView>
      </SafeAreaView>

      <Modal transparent animationType="fade" visible={releaseConfirm !== null}>
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.cardTitle}>¿Soltar Pokémon?</Text>
            <Image
              source={{ uri: spriteUri(releaseConfirm) }}
              style={styles.modalSprite}
              resizeMode="contain"
            />
            <Text style={[styles.bodyText, styles.centerText]}>
              ¿Seguro que quieres soltar a {formatName(releaseConfirm)}? Es permanente.
            </Text>
            <View style={styles.modalActions}>
              <Button label="No" onPress={() => setReleaseConfirm(null)} style={styles.modalButton} />
              <Button label="Sí, soltar" onPress={confirmRelease} variant="danger" style={styles.modalButton} />
            </View>
          </Card>
        </View>
      </Modal>
    </View>
  );
}

const bold = { color: THEME.text, fontWeight: '800' };

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: THEME.appBg },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 32, gap: 14 },
  scrollWide: { paddingHorizontal: 28 },
  card: {
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    ...cardShadow,
  },
  header: {
    alignSelf: 'center',
    maxWidth: 1120,
    width: '100%',
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
    ...cardShadow,
  },
  brandGroup: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 12 },
  brandText: { flexShrink: 1, minWidth: 0, gap: 2 },
  brandCaption: { color: 'rgba(255, 255, 255, 0.85)', fontSize: 14, fontWeight: '600' },
  levelBadge: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  levelLabel: { color: 'rgba(255, 255, 255, 0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  levelValue: { ...bold, fontSize: 26, fontWeight: '900' },
  levelTotal: { fontSize: 14, color: 'rgba(255, 255, 255, 0.7)' },
  progressBlock: { width: '100%', gap: 5 },
  progressText: { color: 'rgba(255, 255, 255, 0.92)', fontSize: 12, fontWeight: '700' },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: THEME.yellow },
  contentGrid: { alignSelf: 'center', maxWidth: 1120, width: '100%', gap: 14 },
  contentGridWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { width: '100%', gap: 14 },
  primaryColumnWide: { flex: 1.2, width: undefined },
  secondaryColumnWide: { flex: 0.8, width: undefined },
  zoneCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderColor: THEME.cardBorder,
    borderWidth: 1,
  },
  zoneContent: { padding: 16, paddingTop: 22, gap: 10 },
  zoneChip: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(10, 15, 28, 0.6)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  zoneChipText: { ...bold, fontSize: 11, letterSpacing: 1 },
  zoneTitle: {
    ...bold,
    fontSize: 28,
    fontWeight: '900',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  zoneFacts: { gap: 4 },
  zoneFact: { color: THEME.text, fontSize: 14, fontWeight: '700' },
  hintTextLight: { color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, lineHeight: 17 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { ...bold, fontSize: 19, flexShrink: 1 },
  cardCount: { color: THEME.textMuted, fontSize: 15, fontWeight: '700' },
  bodyText: { color: THEME.textSoft, fontSize: 14, lineHeight: 20 },
  centerText: { textAlign: 'center' },
  hintText: { color: THEME.textMuted, fontSize: 12, lineHeight: 17 },
  routeWrap: { gap: 6 },
  route: { flexDirection: 'row', gap: 5, marginVertical: 2 },
  routeLegend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10, rowGap: 2 },
  routeLegendText: { color: 'rgba(255, 255, 255, 0.85)', fontSize: 11, fontWeight: '700' },
  routeStep: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  routeStepDone: { backgroundColor: 'rgba(61, 220, 107, 0.55)' },
  routeStepLeader: { borderColor: THEME.gold, borderWidth: 2 },
  routeStepCurrent: { backgroundColor: THEME.yellow, transform: [{ scale: 1.12 }] },
  routeStepText: { color: 'rgba(255, 255, 255, 0.75)', fontSize: 12, fontWeight: '800' },
  routeStepTextOn: { color: '#14181F' },
  managerWrap: { gap: 8 },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  buttonRaised: {
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0, 0, 0, 0.28)',
  },
  buttonHover: { opacity: 0.92, transform: [{ translateY: -1 }] },
  buttonPressed: { transform: [{ translateY: 1 }], opacity: 0.85 },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { ...bold, fontSize: 15 },
  buttonWithHint: { alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 8 },
  buttonHint: { color: 'rgba(255, 255, 255, 0.92)', fontSize: 12, fontWeight: '700', marginTop: 2 },
  focusRing: THEME.focusRing,
  menuButton: { minHeight: 58, borderRadius: 16 },
  menuButtonText: { fontSize: 17, fontWeight: '900' },
  smallButton: { minHeight: 36, paddingHorizontal: 12, borderRadius: 999 },
  smallButtonText: { fontSize: 13 },
  iconButton: { minWidth: 44, paddingHorizontal: 8 },
  pillButton: { minHeight: 38, paddingHorizontal: 12, borderRadius: 999 },
  teamGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  teamSlot: {
    width: '31%',
    minWidth: 96,
    alignItems: 'center',
    backgroundColor: THEME.cardRaised,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 6,
    gap: 6,
    borderColor: 'transparent',
    borderWidth: 2,
  },
  teamSlotLeader: { borderColor: THEME.yellow },
  teamSlotEmpty: { backgroundColor: 'transparent', borderColor: 'rgba(255, 255, 255, 0.2)', borderStyle: 'dashed' },
  emptySlotHint: { color: THEME.textMuted, fontSize: 10, fontWeight: '700', textAlign: 'center', paddingHorizontal: 6 },
  emptySlotName: { color: THEME.textMuted, fontSize: 13, fontWeight: '800' },
  teamSpriteWrap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamSprite: { width: 68, height: 68 },
  teamName: { ...bold, fontSize: 13, maxWidth: '100%' },
  leadChip: { backgroundColor: THEME.yellow, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  leadChipText: { color: '#2A2100', fontSize: 10, fontWeight: '900' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.cardRaised,
    borderRadius: 14,
    padding: 8,
    gap: 8,
  },
  rowCompact: { flexWrap: 'wrap' },
  rowIndex: { ...bold, fontSize: 14, width: 18, textAlign: 'center', color: THEME.textMuted },
  rowSprite: { width: 46, height: 46 },
  rowInfo: { flex: 1, minWidth: 60, gap: 2 },
  rowName: { ...bold, fontSize: 15 },
  rowTag: { color: THEME.yellow, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  rowActions: { flexDirection: 'row', gap: 6 },
  rowActionsCompact: { justifyContent: 'flex-end', width: '100%' },
  logoutButton: { alignSelf: 'center', marginTop: 4, paddingHorizontal: 22, borderRadius: 999 },
  logoutText: { color: THEME.textSoft, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  pcCard: {
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  pcRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16 },
  pcRowHover: { backgroundColor: THEME.cardRaised },
  pcIcon: { fontSize: 22 },
  pcCount: { color: THEME.textSoft, fontSize: 12 },
  pcChevron: { color: THEME.text, fontSize: 18, fontWeight: '900' },
  pcList: { paddingHorizontal: 16, paddingBottom: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 16, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { width: '100%', maxWidth: 360, alignItems: 'center' },
  modalSprite: { width: 100, height: 100 },
  modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
  modalButton: { flex: 1 },
});
