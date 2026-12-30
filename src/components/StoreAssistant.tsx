import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppStore } from '../lib/store';
import { getDatabase } from '../lib/db';
import { sendKhataReminderWhatsApp } from '../lib/messaging';
import { shareText } from '../lib/shareSummary';
import { answerQuestion, SUGGESTED_QUESTIONS, type AssistantAction, type AssistantAnswer } from '../lib/storeAssistant';
import { ActionPill } from './ui/ActionPill';
import { IconifyIcon } from './ui/IconifyIcon';

interface Props {
  onNavigate: (action: Extract<AssistantAction, { type: 'tab' }>) => void;
}

export const StoreAssistant: React.FC<Props> = ({ onNavigate }) => {
  const { colors, products, businessProfile } = useAppStore();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState<{ question: string; answer: AssistantAnswer }[]>([]);

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput('');
    setBusy(true);
    let answer: AssistantAnswer;
    try {
      answer = await answerQuestion(question, await getDatabase(), products);
    } catch (err) {
      console.warn('[StoreAssistant] Could not answer:', err);
      answer = { text: 'Something went wrong while reading your records. Please try again.' };
    }
    setThread((prev) => [{ question, answer }, ...prev]);
    setBusy(false);
  };

  const runAction = (action: AssistantAction) => {
    if (action.type === 'tab') onNavigate(action);
    if (action.type === 'share') shareText(action.text);
    if (action.type === 'remind') {
      sendKhataReminderWhatsApp({
        customerName: action.name,
        phone: action.phone,
        amountRupees: action.amountRupees,
        tradeName: businessProfile.tradeName || 'Store Counter',
        upiId: businessProfile.upiId,
      });
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        Reads only the records on this phone. Works without internet.
      </Text>

      <View style={[styles.inputRow, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <TextInput
          style={[styles.input, { color: colors.text }]}
          placeholder="Ask about stock, sales or udhar"
          placeholderTextColor={colors.textTertiary}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => ask(input)}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.primary : colors.border }]}
          onPress={() => ask(input)}
          disabled={!input.trim() || busy}
          accessibilityRole="button"
          accessibilityLabel="Ask"
        >
          <IconifyIcon
            name="lucide:arrow-right"
            size={18}
            color={!input.trim() ? colors.textTertiary : colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.pills}>
        {SUGGESTED_QUESTIONS.map((s) => (
          <ActionPill key={s} label={s} onPress={() => ask(s)} />
        ))}
      </View>

      {thread.map(({ question, answer }, i) => (
        <View key={thread.length - i} style={[styles.card, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.question, { color: colors.textSecondary }]}>{question}</Text>
          <Text style={[styles.answer, { color: colors.text }]}>{answer.text}</Text>
          {answer.source && (
            <Text style={[styles.source, { color: colors.textTertiary }]}>From: {answer.source}</Text>
          )}
          {answer.actions && (
            <View style={[styles.pills, { marginTop: 10 }]}>
              {answer.actions.map((a, n) => (
                <ActionPill key={a.label} label={a.label} primary={n === 0} onPress={() => runAction(a)} />
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 12 },
  note: { fontSize: 12, lineHeight: 17 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, padding: 4, paddingLeft: 14 },
  input: { flex: 1, minWidth: 0, fontSize: 14, paddingVertical: 8 },
  sendBtn: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: 14, padding: 14 },
  question: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  answer: { fontSize: 14, lineHeight: 21 },
  source: { fontSize: 11, marginTop: 8 },
});
