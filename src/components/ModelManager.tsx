import { modelManagerStyles as styles } from '../styles/global';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Switch, TouchableOpacity, View } from 'react-native';
import { Modal } from './ui/Modal';
import { Text } from './ui/Text';
import { useStyles } from '../styles/useStyles';
import { getLiteRTLM } from '../lib/LiteRTLM';
import { ModelSetupError, deleteModel, installModel, inventory, Model, models, selectModel, setCpu, size } from '../lib/localAI';

export function ModelManager({ close, useModel }: { close: () => void; useModel: (m: Model) => void }) {
  const { s } = useStyles();
  const [data, setData] = useState<Awaited<ReturnType<typeof inventory>>>();
  const [status, setStatus] = useState('');
  const [cancel, setCancel] = useState<() => void>();
  const lock = useRef(false);
  const ram = Math.round((getLiteRTLM()?.totalRamBytes?.() ?? 0) / 1e9);
  const recommended = ram >= 8 ? models[3] : ram >= 7 ? models[2] : ram >= 6 ? models[1] : models[0];

  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setStatus('Updating...');
    try {
      await task();
      setData(await inventory());
    } catch (error) {
      Alert.alert('Local AI', error instanceof ModelSetupError ? error.message : 'Please try again.');
    } finally {
      setCancel(undefined);
      lock.current = false;
      setStatus('');
    }
  }
  useEffect(() => { void run(async () => {}); }, []);

  function confirm(m: Model, remove: boolean) {
    const action = remove ? 'Delete' : 'Download';
    const warning = ram && ram < m.ram ? ' This phone may run out of memory.' : '';
    Alert.alert(action + ' ' + m.name + '?', remove ? 'Frees ' + size(m.bytes) + '. Your chats will stay on this device.'
      : size(m.bytes) + ' from Hugging Face. Wi-Fi recommended. This will become your active model.' + warning, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: remove ? 'destructive' : 'default',
        onPress: () => run(() => remove ? deleteModel(m) : installModel(m, setStatus, stop => setCancel(() => stop))) },
    ]);
  }

  return (
    <Modal visible title="Local AI models" onClose={() => { if (!lock.current) close(); }}>
      <View style={styles.stack}>
        <Text style={s.textMuted}>Ask one question at a time offline. Models cannot read or change store records.</Text>
        {data && <>
          <Text style={s.text}>{ram ? 'About ' + ram + ' GB RAM / ' : ''}{size(data.free)} free</Text>
          {models.map(m => {
            const installed = data.installed.includes(m);
            const active = data.active === m;
            return (
              <View key={m.file} style={[styles.card, active ? s.softPrimary : s.fillElevated]}>
                <Text style={[styles.title, s.text]}>{m.name}{active ? ' (active)' : ''}</Text>
                <Text style={s.textMuted}>{size(m.bytes)} / {m.ram} GB RAM suggested</Text>
                {recommended === m && ram >= m.ram && <Text style={s.textPrimary}>Recommended for this phone</Text>}
                <View style={styles.row}>
                  <TouchableOpacity accessibilityRole="button" disabled={!!status} style={styles.action}
                    onPress={() => installed ? run(() => selectModel(m)) : confirm(m, false)}>
                    <Text style={s.textPrimary}>{installed ? active ? 'Selected' : 'Select' : 'Download'}</Text>
                  </TouchableOpacity>
                  {installed && <TouchableOpacity accessibilityRole="button" disabled={!!status} style={styles.action} onPress={() => confirm(m, true)}>
                    <Text style={s.textDanger}>Delete</Text>
                  </TouchableOpacity>}
                </View>
              </View>
            );
          })}
          <View style={styles.row}>
            <Text style={s.text}>Prefer GPU with CPU fallback</Text>
            <Switch accessibilityLabel="Prefer GPU" disabled={!!status} value={!data.cpu} onValueChange={gpu => run(() => setCpu(!gpu))} />
          </View>
        </>}
        {!!status && <Text accessibilityLiveRegion="polite" style={s.textPrimary}>{status}</Text>}
        {cancel && <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={cancel}>
          <Text style={s.textDanger}>Cancel download</Text>
        </TouchableOpacity>}
        {data?.active && !status && <TouchableOpacity accessibilityRole="button" style={[styles.card, s.softPrimary]} onPress={() => useModel(data.active)}>
          <Text style={[styles.title, s.textPrimary]}>Ask {data.active.name}</Text>
        </TouchableOpacity>}
      </View>
    </Modal>
  );
}
