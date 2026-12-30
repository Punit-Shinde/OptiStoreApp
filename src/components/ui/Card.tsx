import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { Text } from './Text';
import { useAppStore } from '../../lib/store';
import { RADII } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, style, elevated = false }: CardProps) => {
  const { colors } = useAppStore();
  const { s } = useStyles();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: elevated ? colors.surfaceElevated : colors.card,
          borderColor: colors.cardBorder,
        },
        elevated ? s.shadowDropdown : s.shadowCard,
        style,
      ]}
    >
      {children}
    </View>
  );
};

export interface CardHeaderProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ children, style }: CardHeaderProps) => (
  <View style={[styles.header, style]}>{children}</View>
);

export interface CardTitleProps {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}

export const CardTitle: React.FC<CardTitleProps> = ({ children, style }: CardTitleProps) => {
  const { colors } = useAppStore();
  return <Text style={[styles.title, { color: colors.text }, style]}>{children}</Text>;
};

export interface CardDescriptionProps {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}

export const CardDescription: React.FC<CardDescriptionProps> = ({ children, style }: CardDescriptionProps) => {
  const { colors } = useAppStore();
  return <Text style={[styles.description, { color: colors.textSecondary }, style]}>{children}</Text>;
};

export interface CardContentProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const CardContent: React.FC<CardContentProps> = ({ children, style }: CardContentProps) => (
  <View style={[styles.content, style]}>{children}</View>
);

export interface CardFooterProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const CardFooter: React.FC<CardFooterProps> = ({ children, style }: CardFooterProps) => (
  <View style={[styles.footer, style]}>{children}</View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    padding: 16,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    marginTop: 2,
  },
  content: {
    paddingVertical: 4,
  },
  footer: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
});
