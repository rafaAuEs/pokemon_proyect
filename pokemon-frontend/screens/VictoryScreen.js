import React from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Pokeball from '../components/Pokeball';
import { THEME, cardShadow } from '../theme/modern';
import { LEVELS_PER_ZONE, getLevelInfo } from '../utils/levelProgress';

export default function VictoryScreen({
  username,
  beatenLevel,
  gameCompleted,
  onContinue,
}) {
  const beatenInfo = gameCompleted ? null : getLevelInfo(beatenLevel);
  const reachedCheckpoint = !gameCompleted && beatenLevel % LEVELS_PER_ZONE === 0;
  const rewards = gameCompleted
    ? [
        '¡Has vencido a los 10 líderes!',
        'Puedes empezar una nueva aventura.',
      ]
    : [
        reachedCheckpoint
          ? `Medalla de ${beatenInfo.zoneName}.`
          : `Jefe del nivel ${beatenLevel} derrotado.`,
        `Nivel ${beatenLevel + 1} desbloqueado.`,
        reachedCheckpoint
          ? `¡Punto de control! Si pierdes, volverás al nivel ${beatenLevel + 1}.`
          : null,
      ].filter(Boolean);
  const highlight = gameCompleted || reachedCheckpoint;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, cardShadow]}>
          <LinearGradient
            colors={highlight ? ['#F5C542', '#C9841A'] : [THEME.blue, '#1F3F8F']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.banner}
          >
            <View style={styles.bannerDecor}>
              <Pokeball size={140} />
            </View>
            <Text style={styles.medal}>{highlight ? '🏅' : '✨'}</Text>
            <Text style={[styles.eyebrow, highlight && styles.eyebrowDark]}>
              {gameCompleted ? '¡AVENTURA COMPLETADA!' : reachedCheckpoint ? '¡MEDALLA CONSEGUIDA!' : '¡VICTORIA!'}
            </Text>
            <Text style={[styles.title, highlight && styles.titleDark]}>
              {gameCompleted
                ? `¡Enhorabuena${username ? `, ${username}` : ''}!`
                : `¡Nivel ${beatenLevel} superado!`}
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            {rewards.map((reward) => (
              <View key={reward} style={styles.rewardRow}>
                <Pokeball size={18} />
                <Text style={styles.reward}>{reward}</Text>
              </View>
            ))}

            <Pressable
              accessibilityRole="button"
              onPress={onContinue}
              style={({ hovered, pressed, focused }) => [
                styles.continueButton,
                (hovered || focused) && styles.continueButtonActive,
                pressed && styles.continueButtonPressed,
              ]}
            >
              <Text style={styles.continueText}>Continuar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.appBg,
  },
  screen: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: THEME.card,
    borderColor: THEME.cardBorder,
    borderWidth: 1,
    borderRadius: 24,
    overflow: 'hidden',
  },
  banner: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 6,
    overflow: 'hidden',
  },
  bannerDecor: {
    position: 'absolute',
    right: -30,
    bottom: -40,
    opacity: 0.15,
  },
  medal: {
    fontSize: 46,
  },
  eyebrow: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  eyebrowDark: {
    color: 'rgba(42, 33, 0, 0.8)',
  },
  title: {
    color: THEME.text,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  titleDark: {
    color: '#2A2100',
  },
  body: {
    padding: 20,
    gap: 12,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.cardRaised,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  reward: {
    flex: 1,
    color: THEME.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  continueButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.red,
    borderRadius: 16,
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0, 0, 0, 0.28)',
    marginTop: 6,
  },
  continueButtonActive: {
    opacity: 0.92,
  },
  continueButtonPressed: {
    transform: [{ translateY: 2 }],
  },
  continueText: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
