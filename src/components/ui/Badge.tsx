import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { Text } from './Text';
import { cva, type VariantProps } from 'class-variance-authority';
import { useAppStore } from '../../lib/store';

export const badgeVariants = cva(
  'px-2.5 py-1 rounded-full flex-row items-center align-self-start',
  {
    variants: {
      variant: {
        primary: 'bg-indigo-100 text-indigo-700',
        success: 'bg-emerald-100 text-emerald-700',
        warning: 'bg-amber-100 text-amber-700',
        danger: 'bg-rose-100 text-rose-700',
        info: 'bg-sky-100 text-sky-700',
        neutral: 'bg-slate-200 text-slate-700',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  }
);

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BadgeProps extends VariantProps<typeof badgeVariants> {
  label?: string;
  children?: React.ReactNode;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const Badge: React.FC<BadgeProps> = ({ label, children, variant = 'primary', style, textStyle }: BadgeProps) => {
  const { colors } = useAppStore();

  const getVariantStyles = () => {
    switch (variant) {
      case 'success':
        return { bg: colors.successLight, text: colors.success };
      case 'warning':
        return { bg: colors.warningLight, text: colors.warning };
      case 'danger':
        return { bg: colors.dangerLight, text: colors.danger };
      case 'info':
        return { bg: colors.infoLight, text: colors.info };
      case 'neutral':
        return { bg: colors.border, text: colors.textSecondary };
      case 'primary':
      default:
        return { bg: colors.border, text: colors.text };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <View style={[styles.badge, { backgroundColor: vStyles.bg }, style]}>
      {label ? (
        <Text style={[styles.text, { color: vStyles.text }, textStyle]}>{label}</Text>
      ) : (
        children
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
