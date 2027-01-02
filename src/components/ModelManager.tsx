import { modelManagerStyles as styles } from '../styles/global';
import React, { useCallback, useEffect, useRef } from 'react';
import { Alert, Switch, TouchableOpacity, View } from 'react-native';
import { Modal } from './ui/Modal';
import { Text } from './ui/Text';
import { useStyles } from '../styles/useStyles';
import {
  ModelSetupError,
  deleteModel,
  downloads,
  fitsPhone,
  installModel,
  inventory,
  Model,
  models,
  pauseDownload,
  phoneMemory,
  selectModel,
  setCpu,
  size,
} from '../lib/localAI';
import { typed, useFields } from '../stores/useFields';
import { useStore } from 'zustand';
import { useMutation } from '../stores/useMutation';

const showError = (error: unknown) =>
  Alert.alert('Local AI', error instanceof ModelSetupError ? error.message : 'Please try again.');

export function ModelManager({ close, onUse }: { close: () => void; onUse?: (m: Model) => void }) {
  const { s } = useStyles();
  const [{ data }, { data: setData }] = useFields(() => ({
    data: typed<Awaited<ReturnType<typeof inventory>> | undefined>(undefined),
  }));
  const download = useStore(downloads, (state) => state.download);
  const isOpen = useRef(true);
  const ram = Math.round(phoneMemory());
  // The biggest one that fits
  const recommended = ram ? models.filter(fitsPhone).at(-1) : undefined;

  const refresh = useCallback(async () => {
    const next = await inventory();
    if (isOpen.current) setData(next);
  }, [setData]);

  const { busy: isUpdating, submit } = useMutation();
  const run = (task: () => Promise<void>) =>
    submit(async () => {
      await task();
      await refresh();
    }, showError);

  const isDownloading = !!download;
  useEffect(() => {
    isOpen.current = true;
    // Also runs when a download ends, even one that was started before this screen was opened
    refresh().catch(showError);
    return () => {
      isOpen.current = false;
    };
  }, [isDownloading, refresh]);

  const start = (m: Model) => {
    installModel(m).catch(showError);
  };

  function confirm(m: Model, remove: boolean) {
    const have = data?.partial[m.file] ?? 0;
    const action = remove ? 'Delete' : 'Download';
    const isLast = data?.installed.length === 1 && data.installed[0] === m;
    Alert.alert(
      action + ' ' + m.name + '?',
      remove
        ? 'Frees ' +
            size(have || m.bytes) +
            '. Your chats will stay on this device.' +
            (isLast ? ' Local AI stops until you download a model again. The Store Assistant still works.' : '')
        : size(m.bytes) + ' from Hugging Face. Use Wi-Fi. Keep the app open. The app will then use this model.',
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
                const isTooBig = !installed && !fitsPhone(m);
                return (
                  <View key={m.file} style={[styles.card, active ? s.softPrimary : s.fillElevated]}>
                    <Text style={[styles.title, s.text]}>
                      {m.name}
                      {active ? ' (active)' : ''}
                    </Text>
                    <Text style={s.textMuted}>
                      {size(m.bytes)} / {m.ram} GB memory needed
                    </Text>
                    {isTooBig && <Text style={s.textDanger}>Needs more memory than this phone has</Text>}
                    {recommended === m && <Text style={s.textPrimary}>Best for this phone</Text>}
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
                      ) : isTooBig ? null : (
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
            {data.gpuFailed && (
              <Text style={s.textMuted}>
                Turned off because the GPU did not work on this phone. Replies are slower, but they work.
              </Text>
            )}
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
