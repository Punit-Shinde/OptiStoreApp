import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle, AccessibilityInfo } from 'react-native';
import { animated } from '../../styles/global';
import { isFailed, isFirstLoad, type Status } from '../../stores/resource';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { useFields } from '../../stores/useFields';

/** A quick update keeps the last numbers, so the page does not flash */
const SLOW_MS = 200;

interface Props {
  state: Status;
  /** Grey shapes in the layout of the content */
  skeleton: React.ReactNode;
  onRetry: () => void;
  /** Spacing between the children, the same as the page's */
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Content that is read from the phone: a skeleton first, then the content fades in. */
export const LoadArea: React.FC<Props> = ({ state, skeleton, onRetry, style, children }) => {
  const [{ isSlow }, { isSlow: setIsSlow }] = useFields(() => ({
    isSlow: false,
  }));

  useEffect(() => {
    if (state !== 'refreshing') return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [setIsSlow, state]);

  if (isFirstLoad(state) || (state === 'refreshing' && isSlow)) return <>{skeleton}</>;
  if (isFailed(state)) {
    return (
      <Card>
        <EmptyState
          icon="lucide:alert-triangle"
          title="Could not load this"
          description="Your data is still on this phone. Please try again."
          actionLabel="Try Again"
          onAction={onRetry}
        />
      </Card>
    );
  }
  return <FadeIn style={style}>{children}</FadeIn>;
};

const FadeIn: React.FC<{ style?: StyleProp<ViewStyle>; children: React.ReactNode }> = ({ style, children }) => {
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start();
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!reduce) return;
        fade.stop();
        opacity.setValue(1);
      })
      .catch(() => undefined);
    return () => fade.stop();
  }, [opacity]);

  return <Animated.View style={[style, animated.fade(opacity)]}>{children}</Animated.View>;
};
