import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useStyles } from '../../styles/useStyles';

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, style, elevated = false }) => {
  const { s } = useStyles();
  return (
    <View style={[s.card, elevated ? [s.cardElevated, s.shadowDropdown] : s.shadowCard, style]}>{children}</View>
  );
};
