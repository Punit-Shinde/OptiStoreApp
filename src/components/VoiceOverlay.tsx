import React, { useEffect, useRef } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { Text } from './ui/Text';
import { Button } from './ui/Button';
import { VoiceWaves } from './ui/VoiceWaves';
import { computed, CORNER_BUTTON, VOICE_WAVES } from '../styles/global';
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
  const latestCancel = useRef(onCancel);
  latestCancel.current = onCancel;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latestCancel.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={s.voiceLayer}>
      <Pressable style={s.voiceScrim} onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel voice" />
      <View style={[s.voiceCard, computed.bottom(bottom + CORNER_BUTTON + 60)]} accessibilityLiveRegion="polite">
        <Text style={[s.voiceText, !!error && s.textDanger]}>{error || heard || 'Listening...'}</Text>
        {error ? (
          <Button title="Type Instead" size="sm" variant="outline" onPress={onType} />
        ) : (
          <Text style={s.voiceHint}>{held ? 'Let go when you are done' : 'Tap outside to cancel'}</Text>
        )}
      </View>
      {listening && (
        <View style={[s.voiceWaves, computed.bottom(bottom + (CORNER_BUTTON - VOICE_WAVES) / 2)]}>
          <VoiceWaves size={VOICE_WAVES} mode="listening" />
        </View>
      )}
    </View>
  );
};
