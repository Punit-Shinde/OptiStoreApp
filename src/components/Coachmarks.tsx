import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './ui/Text';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { coachmarksStyles as styles } from '../styles/screens';
import { useStyles } from '../styles/useStyles';

interface Props {
  /** Visible bottom tabs, in order, used to place the spotlight. */
  tabs: PrimaryTab[];
  tabBarHeight: number;
  cashRegister: boolean;
  onDone: () => void;
}

const STEPS: { tab: PrimaryTab; title: string; text: string }[] = [
  { tab: 'Inventory', title: 'Add your first product', text: 'In Stock, tap Add Product or scan a supplier bill.' },
  { tab: 'Home', title: 'Set your opening cash', text: 'On Home, tap Open Shift and enter the cash in your drawer. Cash bills need an open shift.' },
  { tab: 'POS', title: 'Make your first bill', text: 'In POS, tap an item to add it to the cart, then tap Charge.' },
];

const SIDE_PADDING = 8; // same as the tab bar

export const Coachmarks: React.FC<Props> = ({ tabs, tabBarHeight, cashRegister, onDone }) => {
  const { setActiveTab } = useAppStore();
  const { s, colors } = useStyles();
  const steps = STEPS.filter((x) => x.tab !== 'Home' || cashRegister);
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Show the screen being explained behind the dim layer
  useEffect(() => {
    setActiveTab(step.tab);
  }, [step.tab]);

  const tabWidth = (width - SIDE_PADDING * 2) / tabs.length;
  const left = SIDE_PADDING + tabWidth * tabs.indexOf(step.tab);

  return (
    <View style={styles.overlay} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.main}>
        <View style={[styles.card, s.fillCard]}>
          <View style={styles.dots}>
            {steps.map((x, i) => (
              <View key={x.tab} style={[styles.dot, i === index ? s.fillPrimary : s.fillBorder]} />
            ))}
          </View>
          <Text style={[styles.title, s.text]}>{step.title}</Text>
          <Text style={[styles.text, s.textMuted]}>{step.text}</Text>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.skip} hitSlop={HIT_SLOP} onPress={onDone} accessibilityRole="button">
              <Text style={[styles.skipText, s.textMuted]}>{isLast ? '' : 'Skip'}</Text>
            </TouchableOpacity>
            <Button title={isLast ? 'Start' : 'Next'} size="sm" onPress={() => (isLast ? onDone() : setIndex(index + 1))} />
          </View>
        </View>
        {width > 0 && (
          <View style={[computed.width(tabWidth), computed.padTop(6), s.alignCenter, computed.marginLeft(Math.max(0, left - 16))]}>
            <IconifyIcon name="lucide:chevron-down" size={20} color={colors.primary} />
          </View>
        )}
      </View>
      {/* Dim the tab bar except for the tab being explained */}
      {width > 0 && (
        <View style={[computed.height(tabBarHeight), s.horizontal]}>
          <View style={[computed.width(left), s.fillScrim]} />
          <View style={[computed.width(tabWidth), s.border2, s.linePrimary, s.rounded]} />
          <View style={[s.fill, s.fillScrim]} />
        </View>
      )}
    </View>
  );
};
