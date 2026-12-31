import React from 'react';
import { View } from 'react-native';
import { Text } from './Text';
import { Card } from './Card';
import { useStyles } from '../../styles/useStyles';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, icon }) => {
  const { s } = useStyles();
  return (
    <Card style={s.stat}>
      <View style={s.statHeader}>
        <Text style={s.statTitle}>{title}</Text>
        {icon}
      </View>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {subtitle ? <Text style={s.statSubtitle}>{subtitle}</Text> : null}
    </Card>
  );
};
