import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Pokeball from '../Pokeball';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const BAR_COUNT = 8;
const SPIN_MS = 520;
const OPEN_MS = 480;

// Transición de entrada al combate, como en los juegos: la pantalla empieza tapada por franjas
// negras con una Pokéball girando y las franjas se abren alternando izquierda y derecha.
export default function BattleIntro() {
  const spin = useRef(new Animated.Value(0)).current;
  const open = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(spin, {
        toValue: 1,
        duration: SPIN_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(open, {
        toValue: 1,
        duration: OPEN_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    animation.start(({ finished }) => {
      if (finished) setDone(true);
    });
    // Seguridad: la cortina nunca debe quedarse tapando el combate.
    const fallback = setTimeout(() => setDone(true), SPIN_MS + OPEN_MS + 400);
    return () => {
      animation.stop();
      clearTimeout(fallback);
    };
  }, [spin, open]);

  if (done) return null;

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] });
  const ballOpacity = open.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View pointerEvents="none" style={styles.overlay} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: BAR_COUNT }, (_, index) => {
        const direction = index % 2 === 0 ? -1 : 1;
        const translateX = open.interpolate({
          inputRange: [0, 1],
          outputRange: [0, direction * 1200],
        });
        return (
          <Animated.View
            key={index}
            style={[styles.bar, { transform: [{ translateX }] }]}
          />
        );
      })}
      <Animated.View style={[styles.ball, { opacity: ballOpacity, transform: [{ rotate }] }]}>
        <Pokeball size={64} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    overflow: 'hidden',
  },
  bar: {
    flex: 1,
    backgroundColor: '#05070F',
    marginVertical: -0.5,
  },
  ball: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -32,
    marginLeft: -32,
  },
});
