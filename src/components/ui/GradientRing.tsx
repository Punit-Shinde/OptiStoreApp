import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { animated } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

const PIECES = 60;

const point = (size: number, radius: number, piece: number) => {
  const angle = (piece / PIECES) * 2 * Math.PI;
  return `${size / 2 + radius * Math.cos(angle)} ${size / 2 + radius * Math.sin(angle)}`;
};

/** The colour part of the way round, blended from the two nearest */
const colorAt = (colors: string[], part: number) => {
  const place = part * colors.length;
  const from = colors[Math.floor(place) % colors.length];
  const to = colors[(Math.floor(place) + 1) % colors.length];
  const blend = [1, 3, 5].map((i) => {
    const [a, b] = [from, to].map((color) => parseInt(color.slice(i, i + 2), 16));
    return Math.round(a + (b - a) * (place % 1));
  });
  return `rgb(${blend.join(', ')})`;
};

/** SVG has no gradient that follows a circle, so it is drawn in short pieces. They overlap a little to hide the joins. */
const drawRing = (size: number, colors: string[], thickness: number) => {
  const radius = (size - thickness) / 2;
  return Array.from({ length: PIECES }, (_, i) => (
    <Path
      key={i}
      d={`M${point(size, radius, i)}A${radius} ${radius} 0 0 1 ${point(size, radius, i + 1.3)}`}
      stroke={colorAt(colors, i / PIECES)}
      strokeWidth={thickness}
      fill="none"
    />
  ));
};

interface Props {
  /** The same as the round button or picture it goes around */
  size: number;
  /** The first follows the last, so the circle has no seam */
  colors: string[];
  thickness?: number;
}

/** A gradient border that keeps circling whatever it is placed in. It stays still when the phone is set to reduce motion. */
export const GradientRing: React.FC<Props> = ({ size, colors, thickness = 1.5 }) => {
  const { s } = useStyles();
  const turn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let isCurrent = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce || !isCurrent) return;
        loop = Animated.loop(
          Animated.timing(turn, {
            toValue: 1,
            duration: 2800,
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
          }),
        );
        loop.start();
      });
    return () => {
      isCurrent = false;
      loop?.stop();
    };
  }, [turn]);

  const ring = useMemo(() => drawRing(size, colors, thickness), [size, colors, thickness]);
  return (
    <Animated.View style={[s.ringLine, animated.spin(turn)]}>
      <Svg width={size} height={size}>
        {ring}
      </Svg>
    </Animated.View>
  );
};
