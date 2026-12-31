import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { SelectField } from '../../components/ui/SelectField';
import { Text } from '../../components/ui/Text';
import { BUSINESS_CONFIGS, type AppFeatureFlags, type BusinessTypeId } from '../../lib/businessConfig';
import { useAppStore } from '../../lib/store';
import { useStyles } from '../../styles/useStyles';

const TYPES = Object.values(BUSINESS_CONFIGS).map((config) => ({ value: config.id, label: config.title }));

const FEATURES: { key: keyof AppFeatureFlags; label: string; detail: string }[] = [
  { key: 'enableKhataCRM', label: 'Khata', detail: 'Udhar for customers and suppliers' },
  { key: 'enableCashRegister', label: 'Cash Register', detail: 'Count the cash in your drawer' },
  { key: 'enableStaffPayroll', label: 'Staff', detail: 'Attendance and salaries' },
  { key: 'enableInventoryBOM', label: 'Recipes and raw materials', detail: 'For items you make yourself' },
];

export const StoreFeaturesPage: React.FC = () => {
  const { businessType, featureFlags, setBusinessType, toggleFeatureFlag } = useAppStore();
  const { s, colors } = useStyles();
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
            onPress={() => toggleFeatureFlag(key, !featureFlags[key])}
          >
            <View style={s.fill}>
              <Text style={s.menuTitle}>{label}</Text>
              <Text style={s.menuDetail}>{detail}</Text>
            </View>
            <Switch
              accessibilityLabel={label}
              value={featureFlags[key]}
              onValueChange={(on) => toggleFeatureFlag(key, on)}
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
