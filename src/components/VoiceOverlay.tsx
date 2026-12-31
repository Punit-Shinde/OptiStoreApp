import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, Pressable, View } from 'react-native';
import { Text } from './ui/Text';
import { Button } from './ui/Button';
import { animated, computed, CORNER_BUTTON } from '../styles/global';
import { useStyles } from '../styles/useStyles';

interface Props {
  listening: boolean;
  held: boolean;
  heard: string;
  error: string;
  /** Where the assistant button starts */
  bottom: number;
  onCancel: () => void;
  onType: () => void;
}

/** Shown over the page while the assistant button is held: what was heard so far, or what went wrong. */
export const VoiceOverlay: React.FC<Props> = ({ listening, held, heard, error, bottom, onCancel, onType }) => {
  const { s } = useStyles();
  const pulse = useRef(new Animated.Value(0)).current;
  const latestCancel = useRef(onCancel);
  latestCancel.current = onCancel;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latestCancel.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!listening) return;
    let loop: Animated.CompositeAnimation | undefined;
    let isCurrent = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce || !isCurrent) return;
        loop = Animated.loop(
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1300,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        );
        loop.start();
      });
    return () => {
      isCurrent = false;
      loop?.stop();
      pulse.setValue(0);
    };
  }, [listening, pulse]);

  return (
    <View style={s.voiceLayer}>
      <Pressable style={s.voiceScrim} onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel voice" />
      <View style={[s.voiceCard, computed.bottom(bottom + CORNER_BUTTON + 36)]} accessibilityLiveRegion="polite">
        <Text style={[s.voiceText, !!error && s.textDanger]}>{error || heard || 'Listening...'}</Text>
        {error ? (
          <Button title="Type Instead" size="sm" variant="outline" onPress={onType} />
        ) : (
          <Text style={s.voiceHint}>{held ? 'Let go when you are done' : 'Tap outside to cancel'}</Text>
        )}
      </View>
      {listening && <Animated.View style={[s.voicePulse, computed.bottom(bottom), animated.pulse(pulse)]} />}
    </View>
  );
};
