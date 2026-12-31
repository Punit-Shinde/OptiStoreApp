import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { ORB_BUTTON, ORB_WAVES, storeAssistantStyles as styles } from '../styles/screens/storeAssistant';
import { HIT_SLOP } from '../styles/global';
import { useStyles } from '../styles/useStyles';
import { GradientRing } from './ui/GradientRing';
import { IconifyIcon } from './ui/IconifyIcon';
import { VoiceWaves } from './ui/VoiceWaves';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'replying';

/** Shown under the title while the assistant is busy with a spoken question */
export const VOICE_STATUS: Record<VoiceState, string> = {
  idle: '',
  listening: 'Listening...',
  thinking: 'Thinking...',
  replying: 'Tap to stop',
};

const ACTIONS: Record<VoiceState, string> = {
  idle: 'Speak to the assistant',
  listening: 'Finish speaking',
  thinking: 'Thinking',
  replying: 'Stop the spoken reply',
};

interface Props {
  state: VoiceState;
  /** Left out while there is nothing to start or stop */
  onPress?: () => void;
}

/** The assistant button before the chat's title, with waves around it while it listens, thinks or speaks. */
export const VoiceOrb: React.FC<Props> = ({ state, onPress }) => {
  const { s, colors } = useStyles();
  const isListening = state === 'listening';
  return (
    <View style={styles.orb}>
      {state !== 'idle' && (
        <View style={styles.orbWaves}>
          <VoiceWaves size={ORB_WAVES} mode={isListening ? 'listening' : 'replying'} />
        </View>
      )}
      <TouchableOpacity
        style={[styles.orbButton, isListening ? s.fillAssistant : s.fillButtonPlain]}
        hitSlop={HIT_SLOP}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={ACTIONS[state]}
      >
        <GradientRing size={ORB_BUTTON} colors={colors.ringAssistant} thickness={3} />
        <IconifyIcon
          name={isListening ? 'lucide:mic' : 'lucide:sparkles'}
          size={18}
          color={isListening ? colors.onPrimary : colors.assistantIcon}
        />
      </TouchableOpacity>
    </View>
  );
};
