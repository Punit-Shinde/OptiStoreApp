import React from 'react';
import { View } from 'react-native';
import { TERMS, TERMS_DATE } from '../lib/terms';
import { useStyles } from '../styles/useStyles';
import { Text } from './ui/Text';

export const TermsText: React.FC = () => {
  const { s } = useStyles();
  return (
    <View style={s.gap12}>
      <Text style={s.menuDetail}>Last changed on {TERMS_DATE}</Text>
      {TERMS.map(({ title, text }, i) => (
        <View key={title}>
          <Text style={s.menuTitle} accessibilityRole="header">
            {i + 1}. {title}
          </Text>
          <Text style={s.bodyText}>{text}</Text>
        </View>
      ))}
    </View>
  );
};
