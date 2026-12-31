import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { SelectField } from '../../components/ui/SelectField';
import { Text } from '../../components/ui/Text';
import { BUSINESS_CONFIGS, type AppFeatureFlags, type BusinessTypeId } from '../../lib/businessConfig';
import { customAlert as Alert } from '../../lib/customAlert';
import { getDatabase } from '../../lib/db';
import { getDrawerCash } from '../../lib/drawer';
import { useAppStore } from '../../lib/store';
import { useStyles } from '../../styles/useStyles';

const TYPES = Object.values(BUSINESS_CONFIGS).map((config) => ({ value: config.id, label: config.title }));

const showError = (err: any) => Alert.alert('Not Changed', err?.message || 'Please try again.');

const FEATURES: { key: keyof AppFeatureFlags; label: string; detail: string }[] = [
  { key: 'enableKhataCRM', label: 'Khata', detail: 'Udhar for customers and suppliers' },
  { key: 'enableCashRegister', label: 'Cash Register', detail: 'Count the cash in your drawer' },
  { key: 'enableStaffPayroll', label: 'Staff', detail: 'Attendance and salaries' },
  { key: 'enableInventoryBOM', label: 'Recipes and raw materials', detail: 'For items you make yourself' },
];

export const StoreFeaturesPage: React.FC<{ onLeave: () => void }> = ({ onLeave }) => {
  const { businessType, featureFlags, setBusinessType, toggleFeatureFlag, setActiveTab } = useAppStore();
  const { s, colors } = useStyles();

  const change = async (key: keyof AppFeatureFlags, on: boolean) => {
    try {
      const drawer = key === 'enableCashRegister' && !on ? await getDrawerCash(await getDatabase()) : null;
      if (!drawer) return await toggleFeatureFlag(key, on);
      Alert.alert(
        'Cash Shift Still Open',
        `The drawer should have ₹${(drawer.expected / 100).toFixed(2)}. Turning this off closes the shift without counting it.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Count Cash First',
            onPress: () => {
              onLeave();
              setActiveTab('Register');
            },
          },
          {
            text: 'Turn Off Without Counting',
            style: 'destructive',
            onPress: () => toggleFeatureFlag(key, on).catch(showError),
          },
        ],
      );
    } catch (err) {
      showError(err);
    }
  };
  return (
    <>
      <Card>
        <SelectField
          label="Business Type"
          value={businessType}
          options={TYPES}
          onChangeText={(type) => setBusinessType(type as BusinessTypeId)}
          helperText="Changes which prices and stock tabs you see"
          containerStyle={s.mb0}
        />
      </Card>
      <Card style={s.menu}>
        {FEATURES.map(({ key, label, detail }, i) => (
          <Pressable
            key={key}
            style={[s.menuRow, i > 0 && s.menuDivider]}
            onPress={() => change(key, !featureFlags[key])}
          >
            <View style={s.fill}>
              <Text style={s.menuTitle}>{label}</Text>
              <Text style={s.menuDetail}>{detail}</Text>
            </View>
            <Switch
              accessibilityLabel={label}
              value={featureFlags[key]}
              onValueChange={(on) => change(key, on)}
              thumbColor={featureFlags[key] ? colors.primary : colors.textTertiary}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
            />
          </Pressable>
        ))}
      </Card>
      <Text style={s.pageNote}>Turning one off only hides it. Your records are kept.</Text>
    </>
  );
};
