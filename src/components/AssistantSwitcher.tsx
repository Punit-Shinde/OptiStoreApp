import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import type { Assistant, AssistantId } from '../lib/assistants';
import { storeAssistantStyles as styles } from '../styles/screens/storeAssistant';
import { eyebrow } from '../styles/global';
import { useStyles } from '../styles/useStyles';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';

interface Props {
  assistants: Assistant[];
  current: AssistantId;
  disabled: boolean;
  onPick: (id: AssistantId) => void;
}

/** The list of assistants. Each one has its own chats, skills and part of the records. */
export const AssistantSwitcher: React.FC<Props> = ({ assistants, current, disabled, onPick }) => {
  const { s, colors } = useStyles();
  return (
    <View style={s.gap8} accessibilityRole="radiogroup">
      <Text style={[eyebrow, s.textMuted]}>Choose an assistant</Text>
      {assistants.map(({ id, name, about, icon }) => {
        const isCurrent = id === current;
        return (
          <TouchableOpacity
            key={id}
            style={[styles.option, styles.row, styles.assistant, isCurrent ? s.softPrimary : s.fillElevated]}
            onPress={() => onPick(id)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: isCurrent, disabled }}
          >
            <IconifyIcon name={icon} size={20} color={isCurrent ? colors.primary : colors.textSecondary} />
            <View style={styles.flex}>
              <Text style={[styles.optionLabel, s.text]}>{name}</Text>
              <Text style={[styles.small, s.textMuted]}>{about}</Text>
            </View>
            {isCurrent && <IconifyIcon name="lucide:check" size={18} color={colors.primary} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
