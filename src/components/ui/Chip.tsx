import React from 'react';
import { TouchableOpacity } from 'react-native';
import { useStyles } from '../../styles/useStyles';
import { Text } from './Text';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
}

/** One choice in a row of filters. */
export const Chip: React.FC<Props> = ({ label, selected, onPress }) => {
  const { s } = useStyles();
  return (
    <TouchableOpacity
      style={[s.chip, selected && s.fillSelected]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[s.chipText, selected && s.textSelected]}>{label}</Text>
    </TouchableOpacity>
  );
};
