import React, { useEffect } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './ui/Text';
import { useAppStore, type PrimaryTab } from '../lib/store';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { coachmarksStyles as styles } from '../styles/screens/coachmarks';
import { useStyles } from '../styles/useStyles';
import { useFields } from '../stores/useFields';

interface Props {
  /** Space taken by the corner buttons, which stay visible below the guide */
  bottom: number;
  cashRegister: boolean;
  onDone: () => void;
}

const STEPS: { tab: PrimaryTab; title: string; text: string }[] = [
  {
    tab: 'Inventory',
    title: 'Add your first product',
    text: 'Tap the menu button below and choose Stock. Then tap Add Product or scan a supplier bill.',
  },
  {
    tab: 'Home',
    title: 'Enter your starting cash',
    text: 'On Home, tap Open and enter the cash in your drawer. You need this before you take cash.',
  },
  {
    tab: 'POS',
    title: 'Make your first bill',
    text: 'Choose Billing from the menu, tap an item to add it to the bill, then tap Take Payment.',
  },
];

export const Coachmarks: React.FC<Props> = ({ bottom, cashRegister, onDone }) => {
  const { setActiveTab } = useAppStore('setActiveTab');
  const { s, colors } = useStyles();
  const steps = STEPS.filter((x) => x.tab !== 'Home' || cashRegister);
  const [{ index }, { index: setIndex }] = useFields(() => ({
    index: 0,
  }));
  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Show the screen being explained behind the dim layer
  useEffect(() => {
    setActiveTab(step.tab);
  }, [step.tab, setActiveTab]);

  return (
    <View style={styles.overlay}>
      <View style={[styles.main, computed.padBottom(bottom + 6)]}>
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
            <Button
              title={isLast ? 'Start' : 'Next'}
              size="sm"
              onPress={() => (isLast ? onDone() : setIndex(index + 1))}
            />
          </View>
        </View>
        {/* Points at the menu button */}
        <View style={styles.pointer}>
          <IconifyIcon name="lucide:chevron-down" size={20} color={colors.primary} />
        </View>
      </View>
    </View>
  );
};
