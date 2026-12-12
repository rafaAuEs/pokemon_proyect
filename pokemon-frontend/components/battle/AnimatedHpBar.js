import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';

const HP_ANIMATION_MS = 650;

function hpRatio(hp, maxHp) {
  if (!maxHp || maxHp <= 0 || !Number.isFinite(hp)) return 0;
  return Math.max(0, Math.min(1, hp / maxHp));
}

// Barra de PS que se vacía o rellena poco a poco al cambiar `hp`.
export default function AnimatedHpBar({ hp, maxHp, color, trackStyle, fillStyle }) {
  const ratio = hpRatio(hp, maxHp);
  const progress = useRef(new Animated.Value(ratio)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: ratio,
      duration: HP_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      // `width` no admite el driver nativo.
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [ratio, progress]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={trackStyle}>
      <Animated.View style={[fillStyle, { width, backgroundColor: color }]} />
    </View>
  );
}
