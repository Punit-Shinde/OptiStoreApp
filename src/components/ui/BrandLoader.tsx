import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, View } from 'react-native';
import { animated } from '../../styles/global';
import { brandLoaderStyles as styles } from '../../styles/screens/app';

/** The logo, pulsing gently inside a soft halo, while the app opens */
export const BrandLoader: React.FC = () => {
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let mounted = true;
    const step = (toValue: number) =>
      Animated.timing(pulse, {
        toValue,
        duration: 950,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
        isInteraction: false,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!reduce && mounted) loop.start();
      });
    return () => {
      mounted = false;
      loop.stop();
    };
  }, [pulse]);

  return (
    <View style={styles.stage} accessible accessibilityRole="progressbar" accessibilityLabel="Opening your store">
      <Animated.View style={[styles.halo, animated.halo(pulse)]} />
      <Animated.View style={animated.breathe(pulse)}>
        <Image source={require('../../../assets/logo-large.png')} style={styles.logo} fadeDuration={0} />
      </Animated.View>
    </View>
  );
};
