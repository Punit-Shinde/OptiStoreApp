import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import { animated } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

export interface SkeletonProps {
  /** Number of placeholder cards */
  cards?: number;
  /** The card at the top of Home, and its round shortcuts */
  hero?: boolean;
  /** Cards for people: a round picture beside the name */
  avatar?: boolean;
  /** Cards that hold a chart under the title */
  chart?: boolean;
  /** Four small tiles, two in a row, above the cards */
  tiles?: boolean;
}

/** One grey shape that does not pulse, for a single number inside a card that is already there */
export const Bone: React.FC = () => {
  const { s } = useStyles();
  return <View style={[s.bone, s.boneValue]} accessible accessibilityLabel="Loading" />;
};

/** Grey shapes that pulse gently in the place of what is loading. */
export const Skeleton: React.FC<SkeletonProps> = ({ cards = 3, hero, avatar, chart, tiles }) => {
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
        isInteraction: false,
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
      style={[s.skeleton, animated.fade(opacity)]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      {hero ? (
        <>
          <View style={[s.bone, s.boneHero]} />
          <View style={s.quickRow}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={s.quickButton}>
                <View style={[s.bone, s.boneShortcut]} />
              </View>
            ))}
          </View>
        </>
      ) : null}
      {tiles ? (
        <View style={s.kpiGrid}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={s.kpiTile}>
              <View style={[s.bone, s.boneTitle]} />
              <View style={[s.bone, s.boneValue]} />
              <View style={[s.bone, s.boneShort]} />
            </View>
          ))}
        </View>
      ) : null}
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={s.skeletonCard}>
          <View style={s.boneRow}>
            {avatar ? <View style={[s.bone, s.boneAvatar]} /> : null}
            <View style={s.boneText}>
              <View style={[s.bone, s.boneTitle]} />
              <View style={[s.bone, s.boneShort]} />
            </View>
          </View>
          {chart ? <View style={[s.bone, s.boneChart]} /> : <View style={[s.bone, s.boneLine]} />}
        </View>
      ))}
    </Animated.View>
  );
};
