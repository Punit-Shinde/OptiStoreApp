import React, { useRef } from 'react';
import { Image, Pressable, View } from 'react-native';
import { expo } from '../../../app.json';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon, type IconifyName } from '../../components/ui/IconifyIcon';
import { Text } from '../../components/ui/Text';
import { getShiftedDays } from '../../devTools/clock';
import { TEST_TOOLS_ALLOWED } from '../../devTools/flags';
import { useAppStore } from '../../lib/store';
import { useHasModel } from '../../lib/useHasModel';
import { accountStyles as styles } from '../../styles/screens/account';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

const TAPS = 7;
/** A longer wait between taps starts the count again */
const TAP_GAP = 1500;

export const AboutPage: React.FC<{ onTerms: () => void }> = ({ onTerms }) => {
  const { t, testToolsOn, setTestToolsOn } = useAppStore('t', 'testToolsOn', 'setTestToolsOn');
  const { s, colors } = useStyles();
  const hasModel = useHasModel();
  const taps = useRef({ count: 0, at: 0 });
  const [{ message }, { message: setMessage }] = useFields(() => ({
    message: '',
  }));

  /** Seven quick taps on the version show the test tools, or hide them again. Store builds do not have them. */
  const tapVersion = async () => {
    if (!TEST_TOOLS_ALLOWED) return;
    const now = Date.now();
    const count = now - taps.current.at < TAP_GAP ? taps.current.count + 1 : 1;
    taps.current = { count: count >= TAPS ? 0 : count, at: now };
    if (count < TAPS) {
      const left = TAPS - count;
      return setMessage(
        count >= 3 && !testToolsOn ? `${left} more ${left === 1 ? 'tap' : 'taps'} for the test tools` : '',
      );
    }
    if (testToolsOn && getShiftedDays() !== 0) {
      return setMessage('Go back to the real date in Testing first.');
    }
    try {
      await setTestToolsOn(!testToolsOn);
      setMessage(testToolsOn ? 'Test tools are hidden.' : 'Test tools are on. Find them in Account > Testing.');
    } catch (err) {
      console.warn('[AboutPage] Could not change the test tools:', err);
      setMessage('That did not work. Please try again.');
    }
  };

  const facts: { icon: IconifyName; label: string; value: string; onPress?: () => void }[] = [
    { icon: 'lucide:info', label: 'Version', value: expo.version, onPress: tapVersion },
    { icon: 'lucide:smartphone', label: 'Your data', value: 'Saved on this phone' },
    {
      icon: 'lucide:sparkles',
      label: 'Store Assistant',
      value: hasModel === null ? 'Checking...' : hasModel ? 'AI model ready' : 'No AI model yet',
    },
    { icon: 'lucide:globe', label: 'Languages', value: 'English, Hinglish' },
  ];

  return (
    <>
      <Card style={styles.aboutTop}>
        <Image source={require('../../../assets/logo.png')} style={styles.aboutLogo} accessible={false} />
        <Text style={s.heroTitle} accessibilityRole="header">
          OptiStore
        </Text>
        <Text style={s.menuDetail}>{t.hero.app}</Text>
        <Text style={[s.bodyText, s.textCentre]}>
          One app for your counter: GST bills, stock, udhar, cash, staff and reports. It works without internet.
        </Text>
      </Card>

      <View style={styles.facts}>
        {facts.map(({ icon, label, value, onPress }) => (
          <Pressable
            key={label}
            style={[styles.fact, s.fillCard, s.line]}
            disabled={!onPress}
            onPress={onPress}
            accessibilityLabel={`${label}: ${value}`}
          >
            <IconifyIcon name={icon} size={20} color={colors.primary} />
            <Text style={s.menuDetail}>{label}</Text>
            <Text style={s.menuTitle}>{value}</Text>
          </Pressable>
        ))}
      </View>
      {!!message && (
        <Text style={[s.menuDetail, s.textCentre]} accessibilityLiveRegion="polite">
          {message}
        </Text>
      )}

      <Card>
        <Text style={s.menuTitle}>Privacy</Text>
        <Text style={s.bodyText}>
          Your bills, customers and stock stay on this phone. They leave it only when you back up, share, print or send
          them.
        </Text>
        <Button title="Terms and Privacy" variant="outline" onPress={onTerms} style={s.mt12} />
      </Card>
      <Card>
        <Text style={s.menuTitle}>GST</Text>
        <Text style={s.bodyText}>
          OptiStore works out CGST, SGST and IGST for you. Please check your reports with your CA before filing.
        </Text>
      </Card>
    </>
  );
};
