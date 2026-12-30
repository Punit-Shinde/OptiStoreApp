import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './ui/Text';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { Button } from './ui/Button';
import { FIXED } from '../styles/global';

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

const DIM = FIXED.scrim;
const SIDE_PADDING = 8; // same as the tab bar

export const Coachmarks: React.FC<Props> = ({ tabs, tabBarHeight, cashRegister, onDone }) => {
  const { colors, setActiveTab } = useAppStore();
  const steps = STEPS.filter((s) => s.tab !== 'Home' || cashRegister);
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
        <View style={[styles.card, { backgroundColor: colors.surfaceElevated }]}>
          <View style={styles.dots}>
            {steps.map((s, i) => (
              <View key={s.tab} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]} />
            ))}
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{step.title}</Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>{step.text}</Text>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.skip} onPress={onDone} accessibilityRole="button">
              <Text style={[styles.skipText, { color: colors.textSecondary }]}>{isLast ? '' : 'Skip'}</Text>
            </TouchableOpacity>
            <Button title={isLast ? 'Start' : 'Next'} size="sm" onPress={() => (isLast ? onDone() : setIndex(index + 1))} />
          </View>
        </View>
      </View>
      {/* Dim the tab bar except for the tab being explained */}
      {width > 0 && (
        <View style={{ height: tabBarHeight, flexDirection: 'row' }}>
          <View style={{ width: left, backgroundColor: DIM }} />
          <View style={{ width: tabWidth, borderWidth: 2, borderColor: colors.primary, borderRadius: 12 }} />
          <View style={{ flex: 1, backgroundColor: DIM }} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 998, elevation: 19 },
  main: { flex: 1, backgroundColor: DIM, justifyContent: 'flex-end', padding: 16 },
  card: { borderRadius: 18, padding: 18 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 17, fontWeight: '800' },
  text: { fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  skip: { minHeight: 40, minWidth: 48, justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '600' },
});
