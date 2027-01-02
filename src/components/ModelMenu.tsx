import React from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { type AiSettings, changeAiSettings, REPLY_STYLES, useAiSettings } from '../lib/aiSettings';
import { customAlert as Alert } from '../lib/customAlert';
import { bestModel, fitsPhone, localAIBlocked, type Model, models, selectModel, size } from '../lib/localAI';
import { useLocalModels } from '../lib/useHasModel';
import { eyebrow } from '../styles/global';
import { storeAssistantStyles as styles } from '../styles/screens/storeAssistant';
import { useStyles } from '../styles/useStyles';
import { Chip } from './ui/Chip';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';

interface Props {
  onClose: () => void;
  /** Opens the models screen, to download or delete one */
  onManage: () => void;
}

/** Who answers, and how. Opens above the message box. */
export const ModelMenu: React.FC<Props> = ({ onClose, onManage }) => {
  const { s, colors } = useStyles();
  const settings = useAiSettings();
  const found = useLocalModels();
  const blocked = localAIBlocked();
  const best = bestModel();
  const hasLocal = settings.model === 'local' && !!found?.active;

  const change = async (next: Partial<AiSettings>, before?: () => Promise<void>) => {
    try {
      await before?.();
      await changeAiSettings(next);
    } catch (err) {
      console.warn('[ModelMenu] Could not save:', err);
      Alert.alert('Not Changed', 'Please try again.');
    }
  };
  const pickLocal = (model: Model) => {
    if (!found?.installed.includes(model)) return onManage();
    onClose();
    change({ model: 'local' }, () => selectModel(model));
  };

  const renderChoice = (label: string, detail: string, isOn: boolean, onPress: () => void, isOff = false) => (
    <TouchableOpacity
      key={label}
      style={[styles.modelRow, isOn && s.softPrimary, isOff && s.dimmed]}
      onPress={onPress}
      disabled={isOff}
      accessibilityRole="radio"
      accessibilityState={{ checked: isOn, disabled: isOff }}
    >
      <View style={styles.flex}>
        <Text style={[styles.optionLabel, s.text]}>{label}</Text>
        <Text style={[styles.small, s.textMuted]}>{detail}</Text>
      </View>
      {isOn && <IconifyIcon name="lucide:check" size={18} color={colors.primary} />}
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={[styles.modelMenu, s.fillElevated, s.shadowDropdown]}
      contentContainerStyle={styles.modelMenuInner}
      keyboardShouldPersistTaps="handled"
    >
      {renderChoice('Store Assistant', 'Ready now, nothing to download', !hasLocal, () => {
        onClose();
        change({ model: 'store' });
      })}
      <Text style={[eyebrow, s.textMuted, styles.modelGroup]}>On this phone</Text>
      {blocked ? (
        <Text style={[styles.small, s.textMuted, styles.modelGroup]}>{blocked}</Text>
      ) : (
        models.map((model) => {
          const isInstalled = !!found?.installed.includes(model);
          const isTooBig = !isInstalled && !fitsPhone(model);
          const notes = [
            size(model.bytes),
            isTooBig
              ? 'Needs more memory than this phone has'
              : model === best
                ? 'Best for this phone'
                : isInstalled
                  ? 'Downloaded'
                  : 'Tap to download',
          ];
          return renderChoice(
            model.name,
            notes.join(' • '),
            hasLocal && found?.active === model,
            () => pickLocal(model),
            isTooBig || !found,
          );
        })
      )}
      <Text style={[eyebrow, s.textMuted, styles.modelGroup]}>Reply style</Text>
      <View style={[styles.pills, styles.modelGroup]}>
        {REPLY_STYLES.map(({ id, label }) => (
          <Chip key={id} label={label} selected={settings.style === id} onPress={() => change({ style: id })} />
        ))}
      </View>
      <Text style={[styles.small, s.textMuted, styles.modelGroup]}>
        {REPLY_STYLES.find(({ id }) => id === settings.style)?.detail}. For replies an AI model writes, not for figures
        from your records.
      </Text>
      {!blocked && (
        <TouchableOpacity style={styles.plusOption} onPress={onManage} accessibilityRole="button">
          <IconifyIcon name="lucide:sliders-horizontal" size={19} color={colors.textSecondary} />
          <Text style={[styles.optionLabel, s.text]}>Manage Models</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};
