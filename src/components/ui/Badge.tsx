import React from 'react';
import { View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { useStyles } from '../../styles/useStyles';

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BadgeProps {
  label?: string;
  children?: React.ReactNode;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const Badge: React.FC<BadgeProps> = ({ label, children, variant = 'primary', style, textStyle }) => {
  const { s } = useStyles();
  const [box, text] = {
    primary: [null, null],
    neutral: [null, s.textMuted],
    success: [s.softSuccess, s.textSuccess],
    warning: [s.softWarning, s.textWarning],
    danger: [s.softDanger, s.textDanger],
    info: [s.badgeInfo, s.textInfo],
  }[variant] as [StyleProp<ViewStyle>, StyleProp<TextStyle>];

  return (
    <View style={[s.badge, box, style]}>
      {label ? <Text style={[s.badgeText, text, textStyle]}>{label}</Text> : children}
    </View>
  );
};
