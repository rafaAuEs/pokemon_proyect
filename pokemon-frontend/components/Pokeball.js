import React from 'react';
import { StyleSheet, View } from 'react-native';

// Pokéball dibujada con Views (sin imágenes): mitad roja, mitad blanca, franja y botón.
export default function Pokeball({ size = 24, style }) {
  const border = Math.max(1, Math.round(size / 14));
  const band = Math.max(2, Math.round(size / 9));
  const button = Math.round(size * 0.36);

  return (
    <View
      style={[
        styles.ball,
        { width: size, height: size, borderRadius: size / 2, borderWidth: border },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.top, { height: size / 2 }]} />
      <View style={[styles.band, { height: band, marginTop: -band / 2 }]} />
      <View
        style={[
          styles.button,
          {
            width: button,
            height: button,
            borderRadius: button / 2,
            borderWidth: border,
            marginLeft: -button / 2,
            marginTop: -button / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ball: {
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderColor: '#1E1E24',
  },
  top: {
    backgroundColor: '#E3350D',
  },
  band: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    backgroundColor: '#1E1E24',
  },
  button: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    backgroundColor: '#FFFFFF',
    borderColor: '#1E1E24',
  },
});
