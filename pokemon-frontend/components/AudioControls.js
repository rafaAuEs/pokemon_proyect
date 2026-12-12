import React, { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useMusic } from '../audio/MusicProvider';

export default function AudioControls() {
  const { muted, toggleMuted, updateVolume, volume } = useMusic();
  const { width } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const sliderWidth = useRef(0);
  const showSlider = expanded || width >= 640;
  const percentage = Math.round(volume * 100);

  const updateFromPosition = (event) => {
    if (sliderWidth.current <= 0) return;
    updateVolume(event.nativeEvent.locationX / sliderWidth.current);
  };

  const handleAccessibilityAction = (event) => {
    const amount = event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05;
    updateVolume(volume + amount);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityLabel={muted ? 'Activar música' : 'Silenciar música'}
        accessibilityRole="button"
        onPress={toggleMuted}
        style={styles.iconButton}
      >
        <Text style={styles.icon}>{muted || percentage === 0 ? '🔇' : '🔊'}</Text>
      </TouchableOpacity>

      {showSlider ? (
        <>
          <View
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            accessibilityLabel="Volumen de música"
            accessibilityRole="adjustable"
            accessibilityValue={{ min: 0, max: 100, now: percentage }}
            onAccessibilityAction={handleAccessibilityAction}
            onLayout={(event) => {
              sliderWidth.current = event.nativeEvent.layout.width;
            }}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={updateFromPosition}
            onResponderMove={updateFromPosition}
            onStartShouldSetResponder={() => true}
            style={styles.sliderTouchArea}
          >
            <View style={styles.sliderTrack}>
              <View style={[styles.sliderFill, { width: `${percentage}%` }]} />
              <View style={[styles.sliderThumb, { left: `${percentage}%` }]} />
            </View>
          </View>
          <Text style={styles.percentage}>{percentage}%</Text>
        </>
      ) : (
        <TouchableOpacity
          accessibilityLabel="Mostrar control de volumen"
          accessibilityRole="button"
          onPress={() => setExpanded(true)}
          style={styles.expandButton}
        >
          <Text style={styles.expandText}>Volumen</Text>
        </TouchableOpacity>
      )}

      {width < 640 && showSlider && (
        <TouchableOpacity
          accessibilityLabel="Ocultar control de volumen"
          accessibilityRole="button"
          onPress={() => setExpanded(false)}
          style={styles.closeButton}
        >
          <Text style={styles.closeText}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderColor: '#E5EBF0',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 42,
    paddingHorizontal: 8,
    shadowColor: '#203040',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  iconButton: {
    alignItems: 'center',
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  icon: { fontSize: 17 },
  sliderTouchArea: {
    height: 36,
    justifyContent: 'center',
    marginHorizontal: 8,
    width: 128,
  },
  sliderTrack: {
    backgroundColor: '#DDE5EC',
    borderRadius: 3,
    height: 6,
    justifyContent: 'center',
    width: '100%',
  },
  sliderFill: {
    backgroundColor: '#4C78D0',
    borderRadius: 3,
    height: 6,
  },
  sliderThumb: {
    backgroundColor: '#FFFFFF',
    borderColor: '#4C78D0',
    borderRadius: 8,
    borderWidth: 2,
    height: 16,
    marginLeft: -8,
    position: 'absolute',
    width: 16,
  },
  percentage: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    minWidth: 34,
    textAlign: 'right',
  },
  expandButton: { paddingHorizontal: 8, paddingVertical: 8 },
  expandText: { color: '#334155', fontSize: 12, fontWeight: '700' },
  closeButton: { paddingHorizontal: 5, paddingVertical: 2 },
  closeText: { color: '#68778A', fontSize: 20, fontWeight: '700' },
});
