import React, { useEffect } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './ui/Text';
import { guideSteps } from '../lib/guideSteps';
import { useAppStore } from '../lib/store';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { coachmarksStyles as styles } from '../styles/screens/coachmarks';
import { useStyles } from '../styles/useStyles';

interface Props {
  /** Space taken by the corner buttons, which stay visible below the guide */
  bottom: number;
  cashRegister: boolean;
  /** Kept by the page, whose back button goes through these steps too */
  index: number;
  onIndexChange: (index: number) => void;
  onSkip: () => void;
  /** From the last step, which leaves the billing page open */
  onStart: () => void;
}

/** The first-time guide. Shows each page behind a short note about it. */
export const Coachmarks: React.FC<Props> = ({ bottom, cashRegister, index, onIndexChange, onSkip, onStart }) => {
  const { setActiveTab } = useAppStore('setActiveTab');
  const { s, colors } = useStyles();
  const steps = guideSteps(cashRegister);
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
            {isLast ? (
              <View />
            ) : (
              <TouchableOpacity style={styles.skip} hitSlop={HIT_SLOP} onPress={onSkip} accessibilityRole="button">
                <Text style={[styles.skipText, s.textMuted]}>Skip</Text>
              </TouchableOpacity>
            )}
            <View style={[s.row, s.gap10]}>
              {index > 0 && (
                <Button title="Back" variant="outline" size="sm" onPress={() => onIndexChange(index - 1)} />
              )}
              <Button
                title={isLast ? 'Start' : 'Next'}
                size="sm"
                onPress={() => (isLast ? onStart() : onIndexChange(index + 1))}
              />
            </View>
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
