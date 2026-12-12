import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Hacia dónde avanza cada lado al atacar: el jugador está abajo a la izquierda
// y el enemigo arriba a la derecha.
const LUNGE_OFFSET = {
  player: { x: 38, y: -26 },
  enemy: { x: -38, y: 26 },
};

function timing(value, toValue, duration, easing = Easing.out(Easing.quad)) {
  return Animated.timing(value, {
    toValue,
    duration,
    easing,
    useNativeDriver: USE_NATIVE_DRIVER,
  });
}

function buildAnimation({ event, side, values }) {
  const { translateX, translateY, opacity, scale } = values;
  if (!event) return null;

  if (event.type === 'move' && event.side === side && event.category !== 'Physical') {
    // Ataques especiales y de estado: el Pokémon se carga de energía sin moverse.
    return Animated.sequence([
      Animated.parallel([
        timing(scale, 1.12, 160),
        timing(translateY, -8, 160),
      ]),
      Animated.parallel([
        timing(scale, 1, 220, Easing.inOut(Easing.quad)),
        timing(translateY, 0, 220, Easing.inOut(Easing.quad)),
      ]),
    ]);
  }

  if (event.type === 'move' && event.side === side) {
    const offset = LUNGE_OFFSET[side];
    return Animated.sequence([
      Animated.parallel([
        timing(translateX, offset.x, 170),
        timing(translateY, offset.y, 170),
      ]),
      Animated.parallel([
        timing(translateX, 0, 230, Easing.inOut(Easing.quad)),
        timing(translateY, 0, 230, Easing.inOut(Easing.quad)),
      ]),
    ]);
  }

  if (event.type === 'damage' && event.target === side && !event.isImmune && event.amount > 0) {
    return Animated.parallel([
      Animated.sequence([
        timing(translateX, 9, 55),
        timing(translateX, -9, 55),
        timing(translateX, 7, 55),
        timing(translateX, -7, 55),
        timing(translateX, 0, 55),
      ]),
      Animated.sequence([
        timing(opacity, 0.2, 90),
        timing(opacity, 1, 90),
        timing(opacity, 0.2, 90),
        timing(opacity, 1, 90),
      ]),
    ]);
  }

  if (event.type === 'faint' && event.side === side) {
    return Animated.parallel([
      timing(translateY, 60, 650, Easing.in(Easing.quad)),
      timing(opacity, 0, 650),
    ]);
  }

  if (event.type === 'switch' && event.side === side) {
    translateX.setValue(0);
    translateY.setValue(0);
    opacity.setValue(0);
    scale.setValue(0.3);
    return Animated.parallel([
      timing(opacity, 1, 350),
      timing(scale, 1, 450, Easing.out(Easing.back(1.6))),
    ]);
  }

  if (event.type === 'catch' && side === 'enemy') {
    if (event.caught) {
      return Animated.parallel([
        timing(scale, 0, 550, Easing.in(Easing.quad)),
        timing(opacity, 0, 550),
      ]);
    }
    return Animated.sequence([
      Animated.parallel([
        timing(scale, 0.1, 350, Easing.in(Easing.quad)),
        timing(opacity, 0.15, 350),
      ]),
      Animated.delay(350),
      Animated.parallel([
        timing(scale, 1, 350, Easing.out(Easing.back(1.4))),
        timing(opacity, 1, 250),
      ]),
    ]);
  }

  return null;
}

/**
 * Envuelve el sprite de un Pokémon y reproduce la animación que corresponde a su lado
 * para el evento actual. Sin evento, vuelve al reposo (invisible si está debilitado).
 */
export default function AnimatedPokemon({
  side,
  event = null,
  stepKey = null,
  fainted = false,
  hidden = false,
  style,
  onLayout,
  children,
}) {
  const values = useRef({
    translateX: new Animated.Value(0),
    translateY: new Animated.Value(0),
    opacity: new Animated.Value(fainted || hidden ? 0 : 1),
    scale: new Animated.Value(1),
  }).current;

  useEffect(() => {
    if (hidden) {
      values.opacity.setValue(0);
      return undefined;
    }

    const animation = buildAnimation({ event, side, values });
    if (animation) {
      animation.start();
      return () => animation.stop();
    }

    if (!event) {
      values.translateX.setValue(0);
      values.translateY.setValue(0);
      values.scale.setValue(1);
      values.opacity.setValue(fainted ? 0 : 1);
    }
    return undefined;
    // stepKey identifica cada paso; event cambia a la vez que él.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, hidden, fainted, side]);

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        style,
        {
          opacity: values.opacity,
          transform: [
            { translateX: values.translateX },
            { translateY: values.translateY },
            { scale: values.scale },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
