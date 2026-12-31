import React from 'react';
import { View } from 'react-native';
import { computed } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { Text } from './Text';

interface Props {
  /** The touched point, from the left edge of the chart */
  x: number;
  chartWidth: number;
  title: string;
  rows: { name: string; color: string; value: string }[];
}

/** Floating box beside the touched point. It opens towards the middle, so it never leaves the chart. */
export const ChartPopover: React.FC<Props> = ({ x, chartWidth, title, rows }) => {
  const { s } = useStyles();
  return (
    <View style={[s.chartPopover, computed.beside(x, chartWidth)]} accessibilityLiveRegion="polite">
      <Text style={s.chartPopoverTitle}>{title}</Text>
      {rows.map((row) => (
        <View key={row.name} style={s.legendItem}>
          <View style={[s.legendDot, computed.fill(row.color)]} />
          <Text style={[s.legendName, s.shrink]}>{row.name}</Text>
          <Text style={s.legendValue}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
};
