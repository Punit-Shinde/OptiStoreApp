import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { IconifyIcon } from './IconifyIcon';
import { Text } from './Text';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

/** Keeps rarely used options out of sight until they are asked for. */
export const MoreOptions: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { s, colors } = useStyles();
  const [{ open }, { open: setOpen }] = useFields(() => ({
    open: false,
  }));
  return (
    <View>
      <TouchableOpacity
        style={s.moreOptions}
        activeOpacity={0.7}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={s.linkText}>{title}</Text>
        <IconifyIcon name={open ? 'lucide:chevron-up' : 'lucide:chevron-down'} size={18} color={colors.primary} />
      </TouchableOpacity>
      {open && children}
    </View>
  );
};
