import React from 'react';
import { View } from 'react-native';
import { ModelChoices } from '../../components/ModelMenu';
import { ModelManager } from '../../components/ModelManager';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { Input } from '../../components/ui/Input';
import { MenuList } from '../../components/ui/MenuList';
import { Text } from '../../components/ui/Text';
import {
  countChats,
  countOldChats,
  deleteAllChats,
  deleteOldChats,
  KEEP_DAYS,
  LOCAL_MEMORY,
  MAX_NOTES,
} from '../../lib/aiMemory';
import { type AiSettings, changeAiSettings, useAiSettings } from '../../lib/aiSettings';
import { customAlert as Alert } from '../../lib/customAlert';
import { getDatabase } from '../../lib/db';
import { localAIBlocked, releaseLocalAI } from '../../lib/localAI';
import { useFields } from '../../stores/useFields';
import { useMutation } from '../../stores/useMutation';
import { useStyles } from '../../styles/useStyles';

const chats = (count: number) => `${count} ${count === 1 ? 'chat' : 'chats'}`;

/** The model, what it remembers, and how long chats are kept */
export const AiSettingsPage: React.FC<{ onActivity: () => void }> = ({ onActivity }) => {
  const { s } = useStyles();
  const settings = useAiSettings();
  const [{ isManaging, notes }, { isManaging: setIsManaging, notes: setNotes }] = useFields(() => ({
    isManaging: false,
    notes: settings.notes,
  }));
  const { busy, submit } = useMutation();
  const save = (work: () => Promise<void>) =>
    submit(work, (err) => {
      console.warn('[AiSettings] Could not save:', err);
      Alert.alert('Not Changed', 'Please try again.');
    });
  const change = (next: Partial<AiSettings>) => save(() => changeAiSettings(next));

  /** Says how many chats go before any is deleted */
  const keepFor = (days: number) =>
    save(async () => {
      const db = await getDatabase();
      const count = await countOldChats(db, days);
      if (!count) return changeAiSettings({ keepDays: days });
      Alert.alert(
        'Delete Old Chats?',
        `${chats(count)} not used for ${days} days will be deleted now, and older ones from then on. Your store records stay.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () =>
              save(async () => {
                await changeAiSettings({ keepDays: days });
                await deleteOldChats(db, days);
              }),
          },
        ],
      );
    });

  const deleteAll = () =>
    save(async () => {
      const db = await getDatabase();
      const count = await countChats(db);
      if (!count) return Alert.alert('No Chats', 'There are no saved chats to delete.');
      Alert.alert(
        'Delete All Chats?',
        `${chats(count)} with all assistants will be deleted. Your store records stay.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete All',
            style: 'destructive',
            onPress: () =>
              save(async () => {
                await deleteAllChats(db);
                releaseLocalAI();
              }),
          },
        ],
      );
    });

  const clearMemory = () =>
    save(async () => {
      await changeAiSettings({ memoryClearedAt: Date.now() });
      releaseLocalAI();
      Alert.alert('Memory Cleared', 'AI models start fresh. Your chats and shop notes are still here.');
    });

  return (
    <>
      <Card>
        <ModelChoices onManage={() => setIsManaging(true)} />
        {!localAIBlocked() && (
          <Button title="Manage Models" variant="outline" onPress={() => setIsManaging(true)} style={s.mt12} />
        )}
      </Card>
      <Card>
        <Text style={s.fieldTitle}>Conversation memory</Text>
        <Text style={s.pageNote}>
          About how many earlier questions and answers of a chat Local AI is told. More helps it follow you, but makes
          replies slower.
        </Text>
        <View style={[s.row, s.wrap, s.gap8]}>
          {LOCAL_MEMORY.map((pairs) => (
            <Chip
              key={pairs}
              label={pairs ? `${pairs} pairs` : 'Off'}
              selected={settings.localMemory === pairs}
              onPress={() => change({ localMemory: pairs })}
            />
          ))}
        </View>
        <Button title="Clear AI Memory" variant="outline" disabled={busy} onPress={clearMemory} style={s.mt12} />
      </Card>
      <Card>
        <Text style={s.fieldTitle}>Shop notes</Text>
        <Text style={s.pageNote}>
          Things an AI model should always know, such as what you sell and your opening hours. Do not write passwords
          here.
        </Text>
        <Input
          label="Shop notes"
          value={notes}
          onChangeText={setNotes}
          maxLength={MAX_NOTES}
          multiline
          helperText={`${notes.length} of ${MAX_NOTES}`}
        />
        <Button
          title="Save Notes"
          disabled={busy || notes.trim() === settings.notes}
          onPress={() =>
            save(async () => {
              await changeAiSettings({ notes });
              setNotes(notes.trim());
            })
          }
        />
      </Card>
      <Card>
        <Text style={s.fieldTitle}>Keep chats for</Text>
        <Text style={s.pageNote}>Counted from the last message in a chat. Your store records are never deleted.</Text>
        <View style={[s.row, s.wrap, s.gap8]}>
          {KEEP_DAYS.map((days) => (
            <Chip
              key={days}
              label={days ? `${days} days` : 'Always'}
              selected={settings.keepDays === days}
              onPress={() => keepFor(days)}
            />
          ))}
        </View>
        <Button
          title="Delete All Chats"
          variant="outline"
          textStyle={s.textDanger}
          disabled={busy}
          onPress={deleteAll}
          style={s.mt12}
        />
      </Card>
      <MenuList
        items={[
          {
            title: 'AI Activity',
            icon: 'lucide:history',
            detail: 'Changes made through the assistant',
            onPress: onActivity,
          },
        ]}
      />
      {isManaging && <ModelManager close={() => setIsManaging(false)} />}
    </>
  );
};
