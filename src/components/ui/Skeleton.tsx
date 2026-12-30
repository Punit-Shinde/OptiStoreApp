import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import { animated } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

export interface SkeletonProps {
  /** Number of placeholder cards */
  cards?: number;
  /** A whole page: a large block on top, then the cards */
  page?: boolean;
}

/** Grey shapes that pulse gently in the place of what is loading. */
export const Skeleton: React.FC<SkeletonProps> = ({ cards = 3, page = false }) => {
  const { s } = useStyles();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let mounted = true;
    const step = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: 800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      });
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce || !mounted) return;
        loop = Animated.loop(Animated.sequence([step(0.45), step(1)]));
        loop.start();
      });
    return () => {
      mounted = false;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      style={[page ? s.skeletonPage : s.skeleton, animated.fade(opacity)]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      {page ? <View style={[s.bone, s.boneHero]} /> : null}
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={s.skeletonCard}>
          <View style={[s.bone, s.boneTitle]} />
          <View style={[s.bone, s.boneLine]} />
          <View style={[s.bone, s.boneShort]} />
        </View>
      ))}
    </Animated.View>
  );
};
