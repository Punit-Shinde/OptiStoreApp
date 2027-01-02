import React from 'react';
import { FeatureSwitches } from '../../components/FeatureSwitches';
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

export const StoreFeaturesPage: React.FC<{ onLeave: () => void }> = ({ onLeave }) => {
  const { businessType, featureFlags, setBusinessType, toggleFeatureFlag, setActiveTab } = useAppStore(
    'businessType',
    'featureFlags',
    'setBusinessType',
    'toggleFeatureFlag',
    'setActiveTab',
  );
  const { s } = useStyles();

  // A store that starts making its own items needs recipes, which setup leaves off for other stores
  const changeType = async (type: BusinessTypeId) => {
    const startsMaking =
      BUSINESS_CONFIGS[type].allowManufacturedItems && !BUSINESS_CONFIGS[businessType].allowManufacturedItems;
    await setBusinessType(type);
    if (startsMaking && !featureFlags.enableInventoryBOM) await toggleFeatureFlag('enableInventoryBOM', true);
  };

  const change = async (key: keyof AppFeatureFlags, on: boolean) => {
    try {
      const drawer = key === 'enableCashRegister' && !on ? await getDrawerCash(await getDatabase()) : null;
      if (!drawer) return await toggleFeatureFlag(key, on);
      Alert.alert(
        'Cash Drawer Still Open',
        `The drawer should have ₹${(drawer.expected / 100).toFixed(2)}. Turning this off closes it without counting the cash.`,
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
          label="Store Type"
          value={businessType}
          options={TYPES}
          onChangeText={(type) => changeType(type as BusinessTypeId).catch(showError)}
          helperText="Changes which prices and stock tabs you see"
          containerStyle={s.mb0}
        />
      </Card>
      <FeatureSwitches flags={featureFlags} onChange={change} />
      <Text style={s.pageNote}>Turning one off only hides it. Your records are kept.</Text>
    </>
  );
};
