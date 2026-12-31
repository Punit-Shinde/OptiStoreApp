import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { ORB_BUTTON, ORB_WAVES, storeAssistantStyles as styles } from '../styles/screens/storeAssistant';
import { useStyles } from '../styles/useStyles';
import { GradientRing } from './ui/GradientRing';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';
import { VoiceWaves } from './ui/VoiceWaves';

const WORDS = {
  listening: { label: 'Listening. Tap when you are done', action: 'Finish speaking' },
  thinking: { label: 'Thinking...', action: 'Thinking' },
  replying: { label: 'Replying. Tap to stop', action: 'Stop the spoken reply' },
};

interface Props {
  state: keyof typeof WORDS;
  /** Left out while there is nothing to stop */
  onPress?: () => void;
}

/** The assistant button with waves around it, shown in the chat while it listens or speaks. */
export const VoiceOrb: React.FC<Props> = ({ state, onPress }) => {
  const { s, colors } = useStyles();
  const { label, action } = WORDS[state];
  const isListening = state === 'listening';
  return (
    <View style={styles.orb}>
      <View style={styles.orbWaves}>
        <VoiceWaves size={ORB_WAVES} mode={isListening ? 'listening' : 'replying'} />
        <TouchableOpacity
          style={[styles.orbButton, isListening ? s.fillAssistant : s.fillButtonPlain]}
          onPress={onPress}
          disabled={!onPress}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={action}
        >
          <GradientRing size={ORB_BUTTON} colors={colors.ringAssistant} />
          <IconifyIcon
            name={isListening ? 'lucide:mic' : 'lucide:sparkles'}
            size={22}
            color={isListening ? colors.onPrimary : colors.assistantIcon}
          />
        </TouchableOpacity>
      </View>
      <Text style={[styles.small, s.textMuted]} accessibilityLiveRegion="polite">
        {label}
      </Text>
    </View>
  );
};
