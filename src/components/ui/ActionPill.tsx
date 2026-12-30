import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Text } from './Text';
import { useStyles } from '../../styles/useStyles';

interface Props {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}

/** Small rounded button for quick actions inside cards and lists. */
export const ActionPill: React.FC<Props> = ({ label, onPress, primary = false, disabled = false }) => {
  const { s } = useStyles();
  return (
    <TouchableOpacity
      style={[s.pill, primary && s.pillPrimary, disabled && s.dimmed]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <Text style={[s.pillText, primary && s.textOnPrimary]}>{label}</Text>
    </TouchableOpacity>
  );
};
