import React from 'react';
import { TouchableOpacity } from 'react-native';
import { useStyles } from '../../styles/useStyles';
import { IconifyIcon } from './IconifyIcon';
import { Text } from './Text';

interface Props {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A tick box with its sentence. The whole row can be tapped. */
export const CheckRow: React.FC<Props> = ({ label, checked, onChange }) => {
  const { s, colors } = useStyles();
  return (
    <TouchableOpacity
      style={s.checkRow}
      activeOpacity={0.7}
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
    >
      <IconifyIcon
        name={checked ? 'lucide:check-square' : 'lucide:square'}
        size={20}
        color={checked ? colors.primary : colors.textSecondary}
      />
      <Text style={s.checkText}>{label}</Text>
    </TouchableOpacity>
  );
};
