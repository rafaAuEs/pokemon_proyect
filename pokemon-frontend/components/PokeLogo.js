import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/modern';

// Texto al estilo del logo de Pokémon: relleno amarillo con un contorno azul grueso.
// El contorno se dibuja con copias del texto desplazadas en 8 direcciones.
const OUTLINE_OFFSETS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export default function PokeLogo({ text = 'PokéBattle', size = 34, style }) {
  const stroke = Math.max(2, Math.round(size / 11));
  const textStyle = [styles.text, { fontSize: size, lineHeight: size * 1.2 }];
  return (
    <View style={[styles.wrap, style]} accessibilityRole="header" accessibilityLabel={text}>
      {/* Sombra azul oscura bajo el contorno, como el relieve del logo. */}
      <Text
        style={[textStyle, styles.layer, { color: THEME.logoBlueDark, transform: [{ translateY: stroke * 1.6 }] }]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {text}
      </Text>
      {OUTLINE_OFFSETS.map(([x, y]) => (
        <Text
          key={`${x}${y}`}
          style={[textStyle, styles.layer, { color: THEME.logoBlue, transform: [{ translateX: x * stroke }, { translateY: y * stroke }] }]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {text}
        </Text>
      ))}
      <Text style={[textStyle, { color: THEME.yellow }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', alignSelf: 'flex-start' },
  text: { fontWeight: '900', letterSpacing: 0.5 },
  layer: { position: 'absolute', left: 0, top: 0 },
});
