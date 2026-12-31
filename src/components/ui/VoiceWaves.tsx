import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { animated, computed } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

/** Each wave: how many bumps, how deep, how far out it sits and how solid it is */
const WAVES = [
  { bumps: 5, depth: 0.06, reach: 0.96, opacity: 0.22 },
  { bumps: 4, depth: 0.07, reach: 0.84, opacity: 0.32 },
  { bumps: 6, depth: 0.05, reach: 0.72, opacity: 0.45 },
];
const STEPS = 72;

/** Listening is quick and wide. Replying is slower and softer. Times are in milliseconds. */
const PACE = {
  listening: { turn: 5000, swell: 480, from: 0.86, to: 1.1 },
  replying: { turn: 9000, swell: 950, from: 0.88, to: 1.02 },
};

/** A circle with a wavy edge */
const wavePath = (size: number, bumps: number, depth: number, reach: number) => {
  const middle = size / 2;
  const points = Array.from({ length: STEPS }, (_, i) => {
    const angle = (i / STEPS) * 2 * Math.PI;
    const radius = middle * reach * (1 - depth + depth * Math.sin(bumps * angle));
    return `${(middle + radius * Math.cos(angle)).toFixed(2)} ${(middle + radius * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
};

interface Props {
  /** Width of the waves at rest. The button in the middle covers about half of it. */
  size: number;
  mode: keyof typeof PACE;
}

/** Waves that move around the assistant button. They stay still when the phone is set to reduce motion. */
export const VoiceWaves: React.FC<Props> = ({ size, mode }) => {
  const { s, colors } = useStyles();
  const turn = useRef(new Animated.Value(0)).current;
  const swells = useRef(WAVES.map(() => new Animated.Value(0.5))).current;
  const pace = PACE[mode];

  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let isCurrent = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce || !isCurrent) return;
        const swell = (value: Animated.Value, toValue: number, duration: number) =>
          Animated.timing(value, {
            toValue,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
          });
        turn.setValue(0);
        loops = [
          Animated.loop(
            Animated.timing(turn, {
              toValue: 1,
              duration: pace.turn,
              easing: Easing.linear,
              useNativeDriver: true,
              isInteraction: false,
            }),
          ),
          // Slightly different times, so the waves do not move as one
          ...swells.map((value, i) => {
            const duration = pace.swell * (1 + i * 0.23);
            return Animated.loop(Animated.sequence([swell(value, 1, duration), swell(value, 0, duration)]));
          }),
        ];
        loops.forEach((loop) => loop.start());
      });
    return () => {
      isCurrent = false;
      loops.forEach((loop) => loop.stop());
    };
  }, [pace, swells, turn]);

  const paths = useMemo(() => WAVES.map((w) => wavePath(size, w.bumps, w.depth, w.reach)), [size]);
  return (
    <View style={[s.noTouch, computed.width(size), computed.height(size)]}>
      {WAVES.map((wave, i) => (
        <Animated.View key={i} style={[s.waveLayer, animated.wave(turn, swells[i], i % 2 === 1, pace.from, pace.to)]}>
          <Svg width={size} height={size}>
            <Path d={paths[i]} fill={colors.ringAssistant[i]} fillOpacity={wave.opacity} />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
};
