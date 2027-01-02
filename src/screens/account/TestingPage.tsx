import React, { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DateField } from '../../components/ui/DateField';
import { SelectField } from '../../components/ui/SelectField';
import { Text } from '../../components/ui/Text';
import { daysFromToday, getShiftedDays, restartApp, setTestDate } from '../../devTools/clock';
import { PRACTICE_DAYS } from '../../devTools/practiceData';
import { countRecords, eraseEverything, getCopyTime, goBackToCopy, saveCopy } from '../../devTools/savedCopy';
import { BUSINESS_CONFIGS, type BusinessTypeId } from '../../lib/businessConfig';
import { customAlert as Alert } from '../../lib/customAlert';
import { getDatabase } from '../../lib/db';
import { useAppStore } from '../../lib/store';
import { localDateString } from '../../lib/utils';
import { useStyles } from '../../styles/useStyles';
import { typed, useFields } from '../../stores/useFields';

const TYPES = Object.values(BUSINESS_CONFIGS).map((config) => ({ value: config.id, label: config.title }));

/** Only in development and preview builds */
export const TestingPage: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const { businessType, loadSampleStore, reopenStore } = useAppStore('businessType', 'loadSampleStore', 'reopenStore');
  const { s } = useStyles();
  const [
    { type, date, copyTime, counts, busy },
    { type: setType, date: setDate, copyTime: setCopyTime, counts: setCounts, busy: setBusy },
  ] = useFields(() => ({
    type: typed<BusinessTypeId>(businessType),
    date: localDateString(),
    copyTime: typed<number | null>(null),
    counts: typed<{ label: string; count: number }[]>([]),
    busy: '',
  }));

  const refresh = useCallback(async () => {
    setCounts(await countRecords(await getDatabase()));
    setCopyTime(await getCopyTime());
  }, [setCounts, setCopyTime]);
  useEffect(() => {
    refresh().catch((err) => console.warn('[TestingPage] Could not read the records:', err));
  }, [refresh]);

  const run = async (name: string, job: () => Promise<void>, done?: string) => {
    if (busy) return;
    setBusy(name);
    try {
      await job();
      await refresh();
      onChanged();
      if (done) Alert.alert('Done', done);
    } catch (err: any) {
      console.warn(`[TestingPage] ${name} failed:`, err);
      Alert.alert('Did Not Work', err?.message || 'Please try again.');
    } finally {
      setBusy('');
    }
  };
  const confirmed = (title: string, message: string, action: string, job: () => void) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: 'destructive', onPress: job },
    ]);

  return (
    <>
      <Card>
        <Text style={s.fieldTitle}>Sample store</Text>
        <Text style={s.pageNote}>
          Products and customers, plus {PRACTICE_DAYS} days of bills, expenses and staff attendance.
        </Text>
        <SelectField
          label="Business Type"
          value={type}
          options={TYPES}
          onChangeText={(value) => setType(value as BusinessTypeId)}
        />
        <Button
          title={busy === 'sample' ? 'Loading...' : 'Load Sample Store'}
          disabled={!!busy}
          onPress={() =>
            confirmed(
              'Load Sample Store?',
              'This replaces your products, customers, suppliers, bills and Khata.',
              'Load',
              () => run('sample', () => loadSampleStore(type), 'The sample store is ready.'),
            )
          }
        />
      </Card>

      <Card style={s.gap10}>
        <Text style={s.fieldTitle}>Saved copy</Text>
        <Text style={s.pageNote}>
          {copyTime
            ? `Saved on ${new Date(copyTime).toLocaleString('en-IN')}.`
            : 'Save your data, test something, then go back.'}
        </Text>
        <Button
          title={copyTime ? 'Save Again' : 'Save a Copy'}
          variant="outline"
          disabled={!!busy}
          onPress={() => run('copy', async () => saveCopy(await getDatabase()), 'Your data is saved as it is now.')}
        />
        {!!copyTime && (
          <Button
            title="Go Back to Copy"
            variant="outline"
            disabled={!!busy}
            onPress={() =>
              confirmed('Go Back to Copy?', 'Everything changed since the copy will be lost.', 'Go Back', () =>
                run(
                  'back',
                  async () => {
                    await goBackToCopy(await getDatabase());
                    await reopenStore();
                  },
                  'Your data is back as it was.',
                ),
              )
            }
          />
        )}
      </Card>

      <Card>
        <Text style={s.fieldTitle}>Test date</Text>
        <Text style={s.pageNote}>
          Makes the app think it is another day. The app restarts. New bills get this date.
        </Text>
        <DateField label="App Date" value={date} onChangeText={setDate} />
        <Button
          title="Use This Date"
          variant="outline"
          disabled={!date || !!busy || daysFromToday(date) === getShiftedDays()}
          onPress={() => run('date', () => setTestDate(daysFromToday(date)))}
        />
        {getShiftedDays() !== 0 && (
          <Button
            title="Back to Real Date"
            disabled={!!busy}
            onPress={() => run('date', () => setTestDate(0))}
            style={s.mt10}
          />
        )}
      </Card>

      <Card>
        <Text style={s.fieldTitle}>Records on this phone</Text>
        {counts.map(({ label, count }) => (
          <View key={label} style={s.countRow}>
            <Text style={s.menuDetail}>{label}</Text>
            <Text style={s.menuTitle}>{count}</Text>
          </View>
        ))}
      </Card>

      <Button
        title="Erase Everything and Restart"
        variant="outline"
        textStyle={s.textDanger}
        disabled={!!busy}
        onPress={() =>
          confirmed(
            'Erase Everything?',
            'This removes all store data, your account and password, and opens the app like a new install.',
            'Erase',
            () =>
              run('erase', async () => {
                await eraseEverything(await getDatabase());
                await restartApp();
              }),
          )
        }
      />
    </>
  );
};
