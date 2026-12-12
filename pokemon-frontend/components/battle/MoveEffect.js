import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { getMoveAnimation } from '../../utils/moveAnimations';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
// Los ataques físicos esperan a que el atacante termine de avanzar.
const PHYSICAL_START_DELAY_MS = 150;
const SPECIAL_START_DELAY_MS = 180;

// Cada efecto se monta de nuevo en cada movimiento (key = stepKey), así que la
// animación solo arranca al montar y no se reinicia en los re-render del padre.
function useProgress({ duration, delay = 0, easing = Easing.linear }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(progress, {
        toValue: 1,
        duration,
        easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    animation.start();
    return () => animation.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return progress;
}

function between(progress, from, to) {
  return progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
}

function Dot({ size, color, style }) {
  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          left: -size / 2,
          top: -size / 2,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

// Anillo que se expande y rayos que salen del punto de impacto.
function Burst({ at, color, delay = 0, size = 96, rays = 8 }) {
  const progress = useProgress({ duration: 380, delay, easing: Easing.out(Easing.quad) });
  const opacity = progress.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] });

  return (
    <>
      <Animated.View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            left: -size / 2,
            top: -size / 2,
            borderRadius: size / 2,
            borderColor: color,
            opacity,
            transform: [
              { translateX: at.x },
              { translateY: at.y },
              { scale: between(progress, 0.2, 1.3) },
            ],
          },
        ]}
      />
      <Dot
        size={size * 0.55}
        color="#FFFFFF"
        style={{
          opacity: progress.interpolate({ inputRange: [0, 0.05, 0.4], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }),
          transform: [{ translateX: at.x }, { translateY: at.y }, { scale: between(progress, 0.4, 1.1) }],
        }}
      />
      {Array.from({ length: rays }, (_, index) => (
        <Animated.View
          key={index}
          style={[
            styles.ray,
            {
              backgroundColor: color,
              opacity,
              transform: [
                { translateX: at.x },
                { translateY: at.y },
                { rotate: `${(360 / rays) * index}deg` },
                { translateY: between(progress, -12, -size * 0.6) },
              ],
            },
          ]}
        />
      ))}
    </>
  );
}

function Projectile({ from, to, color, count = 1, size = 30, stagger = 0, opacity = 1, delay = 0, travelMs = 380 }) {
  const lastArrival = delay + travelMs + (count - 1) * stagger;
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <ProjectileDot
          key={index}
          from={from}
          to={to}
          color={color}
          size={size}
          opacity={opacity}
          delay={delay + index * stagger}
          travelMs={travelMs}
        />
      ))}
      <Burst at={to} color={color} delay={lastArrival - 40} />
    </>
  );
}

function ProjectileDot({ from, to, color, size, opacity, delay, travelMs }) {
  const progress = useProgress({ duration: travelMs, delay, easing: Easing.in(Easing.quad) });
  const fade = progress.interpolate({
    inputRange: [0, 0.08, 0.9, 1],
    outputRange: [0, opacity, opacity, 0],
  });
  const translateX = between(progress, from.x, to.x);
  const translateY = between(progress, from.y, to.y);

  return (
    <>
      <Dot
        size={size * 1.7}
        color={color}
        style={{ opacity: Animated.multiply(fade, 0.35), transform: [{ translateX }, { translateY }] }}
      />
      <Dot
        size={size}
        color={color}
        style={[
          styles.orb,
          { opacity: fade, transform: [{ translateX }, { translateY }, { scale: between(progress, 0.6, 1.1) }] },
        ]}
      />
    </>
  );
}

function Beam({ from, to, color, delay }) {
  const progress = useProgress({ duration: 520, delay, easing: Easing.out(Easing.quad) });
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const angle = `${(Math.atan2(dy, dx) * 180) / Math.PI}deg`;
  const opacity = progress.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const thickness = progress.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0.2, 1, 0.8, 0.1] });
  const center = [
    { translateX: from.x + dx / 2 },
    { translateY: from.y + dy / 2 },
    { rotate: angle },
  ];

  return (
    <>
      <Animated.View
        style={[
          styles.beam,
          { width: length, left: -length / 2, backgroundColor: color, opacity, transform: [...center, { scaleY: thickness }] },
        ]}
      />
      <Animated.View
        style={[
          styles.beamCore,
          { width: length, left: -length / 2, opacity, transform: [...center, { scaleY: thickness }] },
        ]}
      />
      <Burst at={to} color={color} delay={delay + 120} size={110} />
    </>
  );
}

function Slash({ at, color, delay }) {
  return (
    <>
      {[-24, 0, 24].map((offset, index) => (
        <SlashLine key={offset} at={at} offset={offset} color={color} delay={delay + index * 70} />
      ))}
      <Burst at={at} color={color} delay={delay + 120} size={80} rays={6} />
    </>
  );
}

function SlashLine({ at, offset, color, delay }) {
  const progress = useProgress({ duration: 260, delay, easing: Easing.out(Easing.quad) });
  return (
    <Animated.View
      style={[
        styles.slash,
        {
          backgroundColor: color,
          opacity: progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateX: at.x + offset * 0.6 },
            { translateY: at.y + offset },
            { rotate: '-35deg' },
            { scaleX: between(progress, 0.1, 1) },
          ],
        },
      ]}
    />
  );
}

// Posiciones fijas (no aleatorias) para que el efecto sea igual en cada render.
const RAIN_OFFSETS = [-46, 18, -12, 40, -30, 6, 30, -4];

function Rain({ at, color, delay }) {
  return (
    <>
      {RAIN_OFFSETS.map((offset, index) => (
        <RainDrop key={index} at={at} offset={offset} color={color} delay={delay + index * 55} />
      ))}
      <Burst at={at} color={color} delay={delay + RAIN_OFFSETS.length * 55 + 120} size={110} />
    </>
  );
}

function RainDrop({ at, offset, color, delay }) {
  const progress = useProgress({ duration: 300, delay, easing: Easing.in(Easing.quad) });
  return (
    <Animated.View
      style={[
        styles.drop,
        {
          backgroundColor: color,
          opacity: progress.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: at.x + offset },
            { translateY: between(progress, at.y - 230, at.y + 10) },
          ],
        },
      ]}
    />
  );
}

const QUAKE_ROCKS = [
  { x: -50, height: 70 },
  { x: -20, height: 95 },
  { x: 12, height: 80 },
  { x: 42, height: 100 },
  { x: 64, height: 60 },
];

function Quake({ at, color, delay }) {
  return (
    <>
      {QUAKE_ROCKS.map((rock, index) => (
        <QuakeRock key={index} at={at} rock={rock} color={color} delay={delay + index * 45} />
      ))}
      <Burst at={{ x: at.x, y: at.y + 30 }} color={color} delay={delay + 200} size={130} rays={10} />
    </>
  );
}

function QuakeRock({ at, rock, color, delay }) {
  const progress = useProgress({ duration: 420, delay, easing: Easing.out(Easing.quad) });
  return (
    <Dot
      size={16}
      color={color}
      style={[
        styles.rock,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: at.x + rock.x },
            { translateY: between(progress, at.y + 50, at.y + 50 - rock.height) },
            { rotate: between(progress, '0deg', '200deg') },
          ],
        },
      ]}
    />
  );
}

function Drain({ from, to, color, delay }) {
  // Golpea al rival y unas esferas vuelven hacia el atacante.
  return (
    <>
      <Burst at={to} color={color} delay={delay} size={80} rays={6} />
      <Projectile
        from={to}
        to={from}
        color={color}
        count={5}
        size={14}
        stagger={70}
        delay={delay + 220}
        travelMs={420}
      />
    </>
  );
}

const SPARKLES = [
  { x: -44, y: -10 }, { x: 40, y: -24 }, { x: -20, y: -50 },
  { x: 26, y: 20 }, { x: -34, y: 30 }, { x: 8, y: -62 },
];

function StatusAura({ at, color, delay }) {
  return (
    <>
      <Burst at={at} color={color} delay={delay} size={120} rays={0} />
      <Burst at={at} color={color} delay={delay + 180} size={90} rays={0} />
      {SPARKLES.map((sparkle, index) => (
        <Sparkle key={index} at={at} sparkle={sparkle} color={color} delay={delay + index * 60} />
      ))}
    </>
  );
}

function Sparkle({ at, sparkle, color, delay }) {
  const progress = useProgress({ duration: 500, delay, easing: Easing.out(Easing.quad) });
  return (
    <Dot
      size={10}
      color={color}
      style={[
        styles.orb,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateX: at.x + sparkle.x },
            { translateY: between(progress, at.y + sparkle.y, at.y + sparkle.y - 30) },
            { scale: between(progress, 0.5, 1.3) },
          ],
        },
      ]}
    />
  );
}

function renderEffect(animation, { from, to, delay }) {
  switch (animation.kind) {
    case 'projectile':
      return (
        <Projectile
          from={from}
          to={to}
          color={animation.color}
          count={animation.count}
          size={animation.size}
          stagger={animation.stagger}
          opacity={animation.opacity}
          delay={delay}
        />
      );
    case 'beam':
      return <Beam from={from} to={to} color={animation.color} delay={delay} />;
    case 'slash':
      return <Slash at={to} color={animation.color} delay={delay} />;
    case 'rain':
      return <Rain at={to} color={animation.color} delay={delay} />;
    case 'quake':
      return <Quake at={to} color={animation.color} delay={delay} />;
    case 'drain':
      return <Drain from={from} to={to} color={animation.color} delay={delay} />;
    case 'status':
      return <StatusAura at={from} color={animation.color} delay={delay} />;
    case 'impact':
    default:
      return <Burst at={to} color={animation.color} delay={delay} size={110} />;
  }
}

/**
 * Capa sobre la arena que dibuja el efecto de un movimiento. Se le pasa el último
 * evento `move`, y sigue montada durante el paso de daño para que el efecto termine.
 * `positions` son los centros de los sprites en coordenadas de la arena.
 */
export default function MoveEffect({ event, stepKey, positions }) {
  if (event?.type !== 'move') return null;

  const from = positions?.[event.side];
  const to = positions?.[event.side === 'player' ? 'enemy' : 'player'];
  if (!from || !to) return null;

  const animation = getMoveAnimation(event);
  const delay = event.category === 'Physical' ? PHYSICAL_START_DELAY_MS : SPECIAL_START_DELAY_MS;

  return (
    <View key={stepKey} style={styles.layer} pointerEvents="none">
      {renderEffect(animation, { from, to, delay })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
    elevation: 5,
  },
  dot: {
    position: 'absolute',
  },
  orb: {
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  ring: {
    position: 'absolute',
    borderWidth: 5,
  },
  ray: {
    position: 'absolute',
    left: -3,
    top: -12,
    width: 6,
    height: 24,
    borderRadius: 3,
  },
  beam: {
    position: 'absolute',
    top: -11,
    height: 22,
    borderRadius: 11,
  },
  beamCore: {
    position: 'absolute',
    top: -4,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  slash: {
    position: 'absolute',
    left: -60,
    top: -3,
    width: 120,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
  },
  drop: {
    position: 'absolute',
    left: -3,
    top: -10,
    width: 6,
    height: 20,
    borderRadius: 3,
  },
  rock: {
    borderRadius: 4,
    borderWidth: 2,
    borderColor: 'rgba(60, 40, 20, 0.5)',
  },
});
