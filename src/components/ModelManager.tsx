import { modelManagerStyles as styles } from '../styles/global';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Switch, TouchableOpacity, View } from 'react-native';
import { Modal } from './ui/Modal';
import { Text } from './ui/Text';
import { useStyles } from '../styles/useStyles';
import { getLiteRTLM } from '../lib/LiteRTLM';
import {
  ModelSetupError,
  deleteModel,
  getDownload,
  installModel,
  inventory,
  Model,
  models,
  pauseDownload,
  selectModel,
  setCpu,
  size,
  watchDownload,
} from '../lib/localAI';

const showError = (error: unknown) =>
  Alert.alert('Local AI', error instanceof ModelSetupError ? error.message : 'Please try again.');

export function ModelManager({ close, onUse }: { close: () => void; onUse?: (m: Model) => void }) {
  const { s } = useStyles();
  const [data, setData] = useState<Awaited<ReturnType<typeof inventory>>>();
  const [isUpdating, setIsUpdating] = useState(false);
  const download = useSyncExternalStore(watchDownload, getDownload);
  const isOpen = useRef(true);
  const lock = useRef(false);
  const ram = Math.round((getLiteRTLM()?.totalRamBytes?.() ?? 0) / 1e9);
  const recommended = ram >= 8 ? models[3] : ram >= 7 ? models[2] : ram >= 6 ? models[1] : models[0];

  const refresh = async () => {
    const next = await inventory();
    if (isOpen.current) setData(next);
  };

  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setIsUpdating(true);
    try {
      await task();
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      lock.current = false;
      setIsUpdating(false);
    }
  }

  const isDownloading = !!download;
  useEffect(() => {
    isOpen.current = true;
    // Also runs when a download ends, even one that was started before this screen was opened
    refresh().catch(showError);
    return () => {
      isOpen.current = false;
    };
  }, [isDownloading]);

  const start = (m: Model) => {
    installModel(m).catch(showError);
  };

  function confirm(m: Model, remove: boolean) {
    const have = data?.partial[m.file] ?? 0;
    const action = remove ? 'Delete' : 'Download';
    const isLast = data?.installed.length === 1 && data.installed[0] === m;
    const warning = ram && ram < m.ram ? ' This phone may run out of memory.' : '';
    Alert.alert(
      action + ' ' + m.name + '?',
      remove
        ? 'Frees ' +
            size(have || m.bytes) +
            '. Your chats will stay on this device.' +
            (isLast ? ' The Store Assistant stays locked until you download a model again.' : '')
        : size(m.bytes) +
            ' from Hugging Face. Use Wi-Fi. Keep the app open. The app will then use this model.' +
            warning,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action,
          style: remove ? 'destructive' : 'default',
          onPress: () => (remove ? run(() => deleteModel(m)) : start(m)),
        },
      ],
    );
  }

  const isBusy = isUpdating || isDownloading;
  return (
    <Modal visible title="Local AI models" onClose={close}>
      <View style={styles.stack}>
        <Text style={s.textMuted}>
          Understands questions about your store in your own words, without internet. Numbers come from your records.
          Nothing is changed or deleted until you confirm.
        </Text>
        {data && (
          <>
            <Text style={s.text}>
              {ram ? 'About ' + ram + ' GB RAM / ' : ''}
              {size(data.free)} free
            </Text>
            {/* One download at a time, so the others would only be in the way */}
            {models
              .filter((m) => !download || download.model === m)
              .map((m) => {
                const installed = data.installed.includes(m);
                const active = data.active === m;
                const have = data.partial[m.file] ?? 0;
                const isThis = download?.model === m;
                return (
                  <View key={m.file} style={[styles.card, active ? s.softPrimary : s.fillElevated]}>
                    <Text style={[styles.title, s.text]}>
                      {m.name}
                      {active ? ' (active)' : ''}
                    </Text>
                    <Text style={s.textMuted}>
                      {size(m.bytes)} / {m.ram} GB memory needed
                    </Text>
                    {recommended === m && ram >= m.ram && <Text style={s.textPrimary}>Best for this phone</Text>}
                    {isThis && (
                      <Text accessibilityLiveRegion="polite" style={s.textPrimary}>
                        {download.status}
                      </Text>
                    )}
                    {!isThis && !installed && have > 0 && (
                      <Text style={s.textMuted}>{size(have)} downloaded so far</Text>
                    )}
                    <View style={styles.row}>
                      {isThis ? (
                        download.canPause && (
                          <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={pauseDownload}>
                            <Text style={s.textPrimary}>Pause</Text>
                          </TouchableOpacity>
                        )
                      ) : (
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={isBusy}
                          style={[styles.action, isBusy && s.dimmed]}
                          onPress={() => (installed ? run(() => selectModel(m)) : have ? start(m) : confirm(m, false))}
                        >
                          <Text style={s.textPrimary}>
                            {installed ? (active ? 'Selected' : 'Select') : have ? 'Resume' : 'Download'}
                          </Text>
                        </TouchableOpacity>
                      )}
                      {!isThis && (installed || have > 0) && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={isBusy}
                          style={[styles.action, isBusy && s.dimmed]}
                          onPress={() => confirm(m, true)}
                        >
                          <Text style={s.textDanger}>Delete</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            <View style={styles.row}>
              <Text style={s.text}>Use the faster chip (GPU) when it works</Text>
              <Switch
                accessibilityLabel="Use the faster chip (GPU)"
                disabled={isUpdating}
                value={!data.cpu}
                onValueChange={(gpu) => run(() => setCpu(!gpu))}
              />
            </View>
          </>
        )}
        {download && <Text style={s.textMuted}>You can close this screen while it downloads. Keep the app open.</Text>}
        {data?.active && onUse && (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.card, s.softPrimary]}
            onPress={() => onUse(data.active)}
          >
            <Text style={[styles.title, s.textPrimary]}>Ask {data.active.name}</Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
}
