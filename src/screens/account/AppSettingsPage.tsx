import React from 'react';
import { Linking, Switch, View } from 'react-native';
import { ModelManager } from '../../components/ModelManager';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Text } from '../../components/ui/Text';
import { AI_BLOCKED_REASON } from '../../lib/LiteRTLM';
import { localAIBlocked } from '../../lib/localAI';
import { customAlert as Alert } from '../../lib/customAlert';
import { allowPhoneAlerts, PHONE_ALERTS_SUPPORTED } from '../../lib/phoneAlerts';
import { useAppStore } from '../../lib/store';
import type { ThemeMode } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

export const AppSettingsPage: React.FC = () => {
  const { language, setLanguage, setThemeMode, themeMode, phoneAlertsOn, setPhoneAlertsOn } = useAppStore(
    'language',
    'setLanguage',
    'setThemeMode',
    'themeMode',
    'phoneAlertsOn',
    'setPhoneAlertsOn',
  );
  const { s, colors } = useStyles();
  const alertsOn = PHONE_ALERTS_SUPPORTED && phoneAlertsOn;
  const [{ modelsVisible }, { modelsVisible: setModelsVisible }] = useFields(() => ({
    modelsVisible: false,
  }));

  const switchAlerts = async (on: boolean) => {
    try {
      await setPhoneAlertsOn(on);
      if (!on || (await allowPhoneAlerts())) return;
      Alert.alert(
        'Notifications Are Blocked',
        'Your phone is blocking them. Allow notifications for OptiStore in settings.',
        [
          { text: 'Not Now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
    } catch (err: any) {
      Alert.alert('Not Changed', err?.message || 'Please try again.');
    }
  };

  return (
    <>
      <Card>
        <Text style={s.fieldTitle}>Language</Text>
        <Tabs<'en_simple' | 'hinglish'>
          options={[
            { value: 'en_simple', label: 'English' },
            { value: 'hinglish', label: 'Hinglish' },
          ]}
          value={language === 'hinglish' ? 'hinglish' : 'en_simple'}
          onChange={setLanguage}
        />
        <Text style={[s.fieldTitle, s.mt16]}>Colours</Text>
        <Tabs<ThemeMode>
          options={[
            { value: 'light', label: 'Light', icon: 'lucide:sun' },
            { value: 'dark', label: 'Dark', icon: 'lucide:moon' },
            { value: 'system', label: 'Phone', icon: 'lucide:smartphone' },
          ]}
          value={themeMode}
          onChange={setThemeMode}
        />
      </Card>
      <Card>
        <View style={[s.row, s.gap12]}>
          <View style={s.fill}>
            <Text style={s.fieldTitle}>Phone Notifications</Text>
            <Text style={s.menuDetail}>
              {PHONE_ALERTS_SUPPORTED
                ? 'Low stock, UPI bills not marked paid and backup reminders, at the top of your phone and on the app icon.'
                : 'These need the installed OptiStore app. They do not work in Expo Go or a browser.'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Phone Notifications"
            disabled={!PHONE_ALERTS_SUPPORTED}
            value={alertsOn}
            onValueChange={switchAlerts}
            thumbColor={alertsOn ? colors.primary : colors.textTertiary}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
          />
        </View>
      </Card>
      <Card>
        <Text style={s.fieldTitle}>Local AI</Text>
        <Text style={s.pageNote}>
          {localAIBlocked() ??
            'The Store Assistant works without a model. To ask in your own words, download one here, then tap + in the assistant and choose Local AI.'}
        </Text>
        <Button
          title="Manage Models"
          variant="outline"
          disabled={!!AI_BLOCKED_REASON}
          onPress={() => setModelsVisible(true)}
        />
      </Card>
      {modelsVisible && <ModelManager close={() => setModelsVisible(false)} />}
    </>
  );
};
