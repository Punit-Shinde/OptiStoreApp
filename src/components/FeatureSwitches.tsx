import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import type { AppFeatureFlags } from '../lib/businessConfig';
import { useStyles } from '../styles/useStyles';
import { Card } from './ui/Card';
import { Text } from './ui/Text';

const FEATURES: { key: keyof AppFeatureFlags; label: string; detail: string }[] = [
  { key: 'enableKhataCRM', label: 'Khata', detail: 'Udhar for customers and suppliers' },
  { key: 'enableCashRegister', label: 'Cash Register', detail: 'Count the cash in your drawer' },
  { key: 'enableStaffPayroll', label: 'Staff', detail: 'Attendance and salaries' },
  { key: 'enableInventoryBOM', label: 'Recipes and raw materials', detail: 'For items you make yourself' },
];

interface Props {
  flags: AppFeatureFlags;
  onChange: (key: keyof AppFeatureFlags, on: boolean) => void;
  /** Leaves out recipes, for a business that makes nothing itself */
  hideRecipes?: boolean;
}

/** The parts of the app a store can switch on or off */
export const FeatureSwitches: React.FC<Props> = ({ flags, onChange, hideRecipes }) => {
  const { s, colors } = useStyles();
  return (
    <Card style={s.menu}>
      {FEATURES.filter(({ key }) => !hideRecipes || key !== 'enableInventoryBOM').map(({ key, label, detail }, i) => (
        <Pressable key={key} style={[s.menuRow, i > 0 && s.menuDivider]} onPress={() => onChange(key, !flags[key])}>
          <View style={s.fill}>
            <Text style={s.menuTitle}>{label}</Text>
            <Text style={s.menuDetail}>{detail}</Text>
          </View>
          <Switch
            accessibilityLabel={label}
            value={flags[key]}
            onValueChange={(on) => onChange(key, on)}
            thumbColor={flags[key] ? colors.primary : colors.textTertiary}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
          />
        </Pressable>
      ))}
    </Card>
  );
};
