import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppStore } from '../../lib/store';

interface Props {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}

/** Small rounded button for quick actions inside cards and lists. */
export const ActionPill: React.FC<Props> = ({ label, onPress, primary = false, disabled = false }) => {
  const { colors } = useAppStore();
  const onPrimary = colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF';
  return (
    <TouchableOpacity
      style={[styles.pill, { backgroundColor: primary ? colors.primary : colors.border, opacity: disabled ? 0.5 : 1 }]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <Text style={[styles.text, { color: primary ? onPrimary : colors.text }]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  pill: { minHeight: 36, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, justifyContent: 'center' },
  text: { fontSize: 12.5, fontWeight: '700' },
});
