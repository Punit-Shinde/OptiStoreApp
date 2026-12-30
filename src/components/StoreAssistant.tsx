import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform, Image, Keyboard, Linking, type ScrollView } from 'react-native';
import { useAppStore } from '../lib/store';
import { generateUUID, getDatabase, logAuditEvent } from '../lib/db';
import { eyebrow } from '../lib/theme';
import { sendKhataReminderWhatsApp } from '../lib/messaging';
import { shareText } from '../lib/shareSummary';
import type { PendingChange } from '../lib/assistantCommands';
import { deleteChat, listChats, loadChat, MAX_TITLE, renameChat, saveChat, type ChatEntry, type ChatSummary } from '../lib/assistantHistory';
import { findOptions, type AssistantOption } from '../lib/assistantOptions';
import { findMentions, mentionSearch, type Mention } from '../lib/assistantMentions';
import { answerPhoto, pickPhoto, PRODUCT_PHOTO_PREFIX } from '../lib/assistantPhoto';
import { parseDocumentImage, type ScanResult } from '../lib/scannerEngine';
import { useReadAloud } from '../lib/readAloud';
import { useVoiceInput } from '../lib/voiceInput';
import { answerQuestion, SUGGESTED_QUESTIONS, type AssistantAction, type AssistantAnswer } from '../lib/storeAssistant';
import { ActionPill } from './ui/ActionPill';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { Modal } from './ui/Modal';

const CANCELLED: AssistantAnswer = { text: 'Cancelled. Nothing was changed.' };

interface Props {
  visible: boolean;
  onClose: () => void;
  onNavigate: (action: Extract<AssistantAction, { type: 'tab' }>) => void;
  /** Opens the bill details for checking. Nothing is saved before that. */
  onReviewBill: (bill: ScanResult) => void;
}

export const StoreAssistant: React.FC<Props> = ({ visible, onClose, onNavigate, onReviewBill }) => {
  const store = useAppStore();
  const { colors, businessProfile, featureFlags } = store;
  const onPrimary = colors.statusBarStyle === 'light-content' ? '#09090B' : '#FFFFFF';
  const [input, setInput] = useState('');
  const [example, setExample] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatId, setChatId] = useState(generateUUID);
  const [thread, setThread] = useState<ChatEntry[]>([]);
  /** null while the chat is showing, a list while the history is showing */
  const [history, setHistory] = useState<ChatSummary[] | null>(null);
  const [chatToDelete, setChatToDelete] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [plusOpen, setPlusOpen] = useState(false);
  const [photo, setPhoto] = useState('');
  const [webMode, setWebMode] = useState(false);
  const [staff, setStaff] = useState<{ name: string; role: string }[]>([]);
  const [problem, setProblem] = useState('');
  const isWorking = useRef(false);
  const hasUnsaved = useRef(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const voice = useVoiceInput(setInput);
  const readAloud = useReadAloud();

  const menuOpen = !webMode && input.startsWith('/');
  const mention = webMode || menuOpen ? null : mentionSearch(input);
  const mentionOpen = mention !== null;
  const canSend = (!!input.trim() || !!photo) && !menuOpen && !busy;

  const clearExtras = () => {
    setPlusOpen(false);
    setPhoto('');
    setWebMode(false);
    setProblem('');
  };

  const showChat = (id: string, entries: ChatEntry[]) => {
    hasUnsaved.current = false;
    setChatId(id);
    setThread(entries);
    setHistory(null);
    setChatToDelete('');
    setRenaming(null);
    readAloud.stop();
  };

  // Opening continues the last chat. It is read again each time, as the data may have been cleared or restored.
  const stopVoice = voice.cancel;
  const stopReading = readAloud.stop;
  useEffect(() => {
    if (!visible) {
      stopVoice();
      stopReading();
      return;
    }
    let isCurrent = true;
    (async () => {
      const db = await getDatabase();
      const chats = await listChats(db);
      if (!isCurrent || isWorking.current || chats.some((c) => c.id === chatId)) return;
      const entries = chats[0] ? await loadChat(db, chats[0].id) : [];
      if (isCurrent && !isWorking.current) showChat(chats[0]?.id || generateUUID(), entries);
    })().catch((err) => console.warn('[StoreAssistant] Could not open history:', err));
    return () => {
      isCurrent = false;
    };
  }, [visible]);

  // The lists start at the top, even when the chat was scrolled to its end
  const listOpen = menuOpen || mentionOpen || !!history;
  useEffect(() => {
    if (listOpen) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [listOpen]);

  useEffect(() => {
    if (!mentionOpen) return;
    getDatabase()
      .then((db) => db.getAllAsync<{ name: string; role: string }>('SELECT name, role FROM staff WHERE is_active = 1 ORDER BY name'))
      .then(setStaff)
      .catch((err) => console.warn('[StoreAssistant] Could not list staff:', err));
  }, [mentionOpen]);

  useEffect(() => {
    if (!hasUnsaved.current || !thread.length) return;
    hasUnsaved.current = false;
    getDatabase()
      .then((db) => saveChat(db, chatId, thread))
      .catch((err) => console.warn('[StoreAssistant] Could not save chat:', err));
  }, [thread, chatId]);

  const updateThread = (change: (prev: ChatEntry[]) => ChatEntry[]) => {
    hasUnsaved.current = true;
    setThread(change);
  };
  const replaceNewest = (answer: AssistantAnswer) =>
    updateThread((prev) => [...prev.slice(0, -1), { ...prev[prev.length - 1], answer }]);

  const work = async (task: () => Promise<void>) => {
    if (isWorking.current) return;
    isWorking.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      isWorking.current = false;
      setBusy(false);
    }
  };

  const answerFor = async (question: string, photoUri?: string) => {
    const db = await getDatabase();
    return photoUri ? answerPhoto(question, photoUri, db, store) : answerQuestion(question, db, store);
  };

  /** Opens the search in the phone's browser. Only these words are sent. */
  const searchWeb = async (query: string): Promise<AssistantAnswer> => {
    try {
      await Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(query)}`);
      return { text: 'The results are open in your browser.', actions: [{ label: 'Search Again', type: 'web', query }] };
    } catch {
      return { text: 'The browser could not be opened. Please try again.', actions: [{ label: 'Try Again', type: 'web', query }] };
    }
  };

  const ask = (raw: string, photoUri?: string, onWeb = false) => {
    const question = (onWeb ? raw : raw.replace(/(^|\s)@/g, '$1')).trim();
    if ((!question && !photoUri) || isWorking.current) return;
    voice.cancel();
    voice.clearError();
    readAloud.stop();
    setInput('');
    setExample('');
    setHistory(null);
    clearExtras();
    return work(async () => {
      let answer: AssistantAnswer;
      try {
        answer = onWeb ? await searchWeb(question) : await answerFor(question, photoUri);
      } catch (err) {
        console.warn('[StoreAssistant] Could not answer:', err);
        answer = { text: 'Something went wrong while reading your records. Please try again.' };
      }
      // Only the newest change can be confirmed, so an old one is never saved by mistake
      updateThread((prev) => [...prev.map((e) => (e.answer.confirm ? { ...e, answer: CANCELLED } : e)), { question, answer, photo: photoUri }]);
    });
  };
  const send = () => {
    if (canSend) ask(input, photo || undefined, webMode);
  };

  const confirmChange = ({ question, photo: photoUri }: ChatEntry, shown: PendingChange) =>
    work(async () => {
      try {
        // Work it out again, in case stock or balances moved since the card was shown
        const fresh = await answerFor(question, photoUri);
        const change = fresh.confirm;
        if (!change || change.title !== shown.title || change.lines.join() !== shown.lines.join()) {
          replaceNewest(change ? { ...fresh, text: `Your records changed. Please check again.\n${fresh.text}` } : fresh);
          return;
        }
        const done = await change.run();
        replaceNewest({ text: done });
        await logAuditEvent('ASSISTANT_CHANGE', { command: question });
        await store.reloadFromDatabase();
      } catch (err: any) {
        console.warn('[StoreAssistant] Change failed:', err);
        replaceNewest({ text: `This could not be saved. ${err?.message || 'Please try again.'}` });
      }
    });

  const attachPhoto = async (from: 'camera' | 'gallery') => {
    setPlusOpen(false);
    setProblem('');
    try {
      const uri = await pickPhoto(from);
      if (!uri) return;
      setHistory(null);
      setWebMode(false);
      setPhoto(uri);
    } catch (err: any) {
      setProblem(err?.message || 'The photo could not be added.');
    }
  };

  const startMention = () => {
    setPlusOpen(false);
    setHistory(null);
    setWebMode(false);
    setInput(menuOpen || !input.trim() ? '@' : `${input.trimEnd()} @`);
    inputRef.current?.focus();
  };

  const pickMention = (picked: Mention) => {
    setInput(`${input.slice(0, input.length - (mention || '').length - 1)}${picked.insert} `);
    inputRef.current?.focus();
  };

  const startWebSearch = () => {
    setPlusOpen(false);
    setHistory(null);
    setPhoto('');
    setExample('');
    if (menuOpen) setInput('');
    setWebMode(true);
    inputRef.current?.focus();
  };

  const reviewBill = (uri: string) =>
    work(async () => {
      setProblem('');
      try {
        onReviewBill(await parseDocumentImage(uri));
      } catch (err) {
        console.warn('[StoreAssistant] Could not open the bill:', err);
        setProblem('This photo could not be opened as a bill. Please try another photo.');
      }
    });

  const runAction = (action: AssistantAction, photoUri?: string) => {
    if (action.type === 'ask') ask(action.question, photoUri);
    if (action.type === 'web') ask(action.query, undefined, true);
    if (action.type === 'supplierBill') reviewBill(action.uri);
    if (action.type === 'productPhoto') {
      setProblem('');
      setWebMode(false);
      setPhoto(action.uri);
      setInput(`${PRODUCT_PHOTO_PREFIX}@`);
      inputRef.current?.focus();
    }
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

  const pickOption = (option: AssistantOption) => {
    if (option.isQuestion) {
      ask(option.insert);
      return;
    }
    setInput(option.insert);
    setExample(option.example || '');
    inputRef.current?.focus();
  };

  const typeText = (text: string) => {
    voice.cancel();
    voice.clearError();
    setProblem('');
    setPlusOpen(false);
    if (!text) setExample('');
    if (!webMode && (text.startsWith('/') || mentionSearch(text) !== null)) setHistory(null);
    setInput(text);
  };

  const toggleHistory = () =>
    work(async () => {
      readAloud.stop();
      voice.cancel();
      voice.clearError();
      setChatToDelete('');
      setRenaming(null);
      setPlusOpen(false);
      setProblem('');
      if (menuOpen || mentionOpen) setInput('');
      setHistory(history ? null : await listChats(await getDatabase()));
    });

  const openChat = (id: string) => work(async () => showChat(id, await loadChat(await getDatabase(), id)));

  const removeChat = (id: string) =>
    work(async () => {
      const db = await getDatabase();
      await deleteChat(db, id);
      if (id === chatId) {
        hasUnsaved.current = false;
        setChatId(generateUUID());
        setThread([]);
      }
      setChatToDelete('');
      setHistory(await listChats(db));
    });

  const saveName = () =>
    work(async () => {
      if (!renaming) return;
      const db = await getDatabase();
      await renameChat(db, renaming.id, renaming.name);
      setRenaming(null);
      setHistory(await listChats(db));
    });

  const renderHistory = (chats: ChatSummary[]) => (
    <>
      <Text style={[eyebrow, { color: colors.textSecondary }]}>Past chats</Text>
      {!chats.length && <Text style={[styles.note, { color: colors.textSecondary }]}>No chats saved yet.</Text>}
      {chats.map((chat) => (
        <View key={chat.id} style={[styles.card, { backgroundColor: colors.surfaceElevated }]}>
          <View style={styles.row}>
            <TouchableOpacity style={styles.flex} onPress={() => openChat(chat.id)} accessibilityRole="button">
              <Text style={[styles.optionLabel, { color: chat.id === chatId ? colors.primary : colors.text }]} numberOfLines={2}>
                {chat.title}
              </Text>
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                {new Date(chat.updated_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => {
                setChatToDelete('');
                setRenaming(renaming?.id === chat.id ? null : { id: chat.id, name: chat.title });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Rename chat ${chat.title}`}
            >
              <IconifyIcon name="lucide:edit" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => {
                setRenaming(null);
                setChatToDelete(chatToDelete === chat.id ? '' : chat.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Delete chat ${chat.title}`}
            >
              <IconifyIcon name="lucide:trash-2" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {renaming?.id === chat.id && (
            <View style={{ marginTop: 10, gap: 10 }}>
              <TextInput
                style={[styles.nameInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}
                value={renaming.name}
                onChangeText={(name) => setRenaming({ id: chat.id, name })}
                onSubmitEditing={saveName}
                placeholder="Leave empty to use the first question"
                placeholderTextColor={colors.textTertiary}
                accessibilityLabel="Chat name"
                maxLength={MAX_TITLE}
                returnKeyType="done"
                autoFocus
                selectTextOnFocus
              />
              <View style={styles.pills}>
                {renderConfirmButton('Save Name', false, saveName)}
                <ActionPill label="Cancel" onPress={() => setRenaming(null)} />
              </View>
            </View>
          )}
          {chatToDelete === chat.id && (
            <View style={{ marginTop: 10, gap: 10 }}>
              <Text style={[styles.note, { color: colors.text }]}>Delete this chat? Your store records are not affected.</Text>
              <View style={styles.pills}>
                {renderConfirmButton('Delete Chat', true, () => removeChat(chat.id))}
                <ActionPill label="Cancel" onPress={() => setChatToDelete('')} />
              </View>
            </View>
          )}
        </View>
      ))}
    </>
  );

  const renderMenu = () => {
    const groups = findOptions(input.slice(1), featureFlags);
    return (
      <>
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {groups.length ? 'Pick one, or keep typing after / to search.' : 'Nothing matches. Try a shorter word, such as /stock.'}
        </Text>
        {groups.map((group) => (
          <View key={group.title} style={{ gap: 4 }}>
            <Text style={[eyebrow, { color: colors.textSecondary }]}>{group.title}</Text>
            {group.options.map((option) => (
              <TouchableOpacity
                key={option.label}
                style={[styles.option, { backgroundColor: colors.surfaceElevated }]}
                onPress={() => pickOption(option)}
                disabled={busy}
                accessibilityRole="button"
              >
                <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                {option.example && <Text style={[styles.small, { color: colors.textSecondary }]}>{option.example}</Text>}
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </>
    );
  };

  const renderMentions = (search: string) => {
    // A photo can only be given to a product
    const forPhoto = !!photo && input.startsWith(PRODUCT_PHOTO_PREFIX);
    const groups = findMentions(search, { ...store, staff }, featureFlags).filter((g) => !forPhoto || g.title === 'Products');
    return (
      <>
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {groups.length ? 'Pick one, or keep typing after @ to search.' : 'Nothing matches. Check the spelling.'}
        </Text>
        {groups.map((group) => (
          <View key={group.title} style={{ gap: 4 }}>
            <Text style={[eyebrow, { color: colors.textSecondary }]}>{group.title}</Text>
            {group.options.map((option, i) => (
              <TouchableOpacity
                key={`${option.label}-${i}`}
                style={[styles.option, { backgroundColor: colors.surfaceElevated }]}
                onPress={() => pickMention(option)}
                accessibilityRole="button"
              >
                <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                {!!option.detail && <Text style={[styles.small, { color: colors.textSecondary }]}>{option.detail}</Text>}
              </TouchableOpacity>
            ))}
            {group.more > 0 && (
              <Text style={[styles.small, { color: colors.textSecondary }]}>{group.more} more. Type a name to find them.</Text>
            )}
          </View>
        ))}
      </>
    );
  };

  const plusOptions: { label: string; icon: IconifyName; onPress: () => void }[] = [
    { label: 'Take a Photo', icon: 'lucide:camera', onPress: () => attachPhoto('camera') },
    { label: 'Choose a Photo', icon: 'lucide:image', onPress: () => attachPhoto('gallery') },
    { label: 'Mention a Name or Data', icon: 'lucide:at-sign', onPress: startMention },
    { label: 'Search the Web', icon: 'lucide:globe', onPress: startWebSearch },
  ];

  const renderConfirmButton = (label: string, isDelete: boolean | undefined, onPress: () => void) => (
    <TouchableOpacity
      style={[styles.confirmBtn, { backgroundColor: isDelete ? colors.danger : colors.primary, opacity: busy ? 0.5 : 1 }]}
      disabled={busy}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[styles.confirmText, { color: onPrimary }]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderThread = () => (
    <>
      {thread.map(({ question, answer, photo: sentPhoto }, i) => (
        <View key={i} style={{ gap: 8 }}>
          <View style={[styles.question, { backgroundColor: colors.primaryLight }]}>
            {!!sentPhoto && <Image source={{ uri: sentPhoto }} style={styles.sentPhoto} accessibilityLabel="Attached photo" />}
            {!!question && <Text style={[styles.answerText, { color: colors.text }]}>{question}</Text>}
          </View>
          <View style={[styles.card, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.answerText, { color: colors.text }]}>{answer.text}</Text>
            {answer.confirm && (
              <>
                {answer.confirm.lines.map((line) => (
                  <Text key={line} style={[styles.line, { color: colors.textSecondary }]}>{line}</Text>
                ))}
                <View style={[styles.pills, { marginTop: 12 }]}>
                  {renderConfirmButton(answer.confirm.confirmLabel, answer.confirm.isDelete, () => confirmChange(thread[i], answer.confirm!))}
                  <ActionPill label="Cancel" disabled={busy} onPress={() => replaceNewest(CANCELLED)} />
                </View>
              </>
            )}
            <View style={[styles.row, { marginTop: 6 }]}>
              <Text style={[styles.small, styles.flex, { color: colors.textTertiary }]}>
                {answer.source ? `From: ${answer.source}` : ''}
              </Text>
              <TouchableOpacity
                style={[styles.iconBtn, readAloud.reading === i && { backgroundColor: colors.primaryLight }]}
                onPress={() => {
                  voice.cancel();
                  voice.clearError();
                  readAloud.toggle(i, [answer.text, ...(answer.confirm?.lines || [])].join('\n'));
                }}
                accessibilityRole="button"
                accessibilityLabel={readAloud.reading === i ? 'Stop reading' : 'Read aloud'}
              >
                <IconifyIcon
                  name={readAloud.reading === i ? 'lucide:circle-stop' : 'lucide:volume-2'}
                  size={18}
                  color={readAloud.reading === i ? colors.primary : colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
            {!!answer.actions?.length && (
              <View style={[styles.pills, { marginTop: 10 }]}>
                {answer.actions.map((a, n) => (
                  <ActionPill key={a.label} label={a.label} primary={n === 0} disabled={busy} onPress={() => runAction(a, sentPhoto)} />
                ))}
              </View>
            )}
          </View>
        </View>
      ))}
    </>
  );

  const renderEmptyChat = () => (
    <>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        Ask about your store, or make a change by typing. Nothing is changed or deleted until you confirm.
      </Text>
      <View style={styles.pills}>
        {SUGGESTED_QUESTIONS.map((s) => (
          <ActionPill key={s} label={s} disabled={busy} onPress={() => ask(s)} />
        ))}
      </View>
    </>
  );

  const error = problem || voice.error || readAloud.error;
  const hint = error || (voice.listening ? 'Listening. Check the text before you send it.' : example ? `Example: ${example}` : '');

  return (
    <Modal
      visible={visible}
      title="Store Assistant"
      onClose={onClose}
      tall
      scrollRef={scrollRef}
      onContentSizeChange={() => {
        if (!listOpen) scrollRef.current?.scrollToEnd({ animated: true });
      }}
      headerActions={
        <>
          <TouchableOpacity
            style={[styles.iconBtn, history && { backgroundColor: colors.primaryLight }]}
            onPress={toggleHistory}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Past chats"
          >
            <IconifyIcon name="lucide:history" size={20} color={history ? colors.primary : colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { opacity: thread.length || history ? 1 : 0.4 }]}
            onPress={() => {
              setInput('');
              setExample('');
              clearExtras();
              showChat(generateUUID(), []);
            }}
            disabled={busy || (!thread.length && !history)}
            accessibilityRole="button"
            accessibilityLabel="New chat"
          >
            <IconifyIcon name="lucide:square-pen" size={19} color={colors.textSecondary} />
          </TouchableOpacity>
        </>
      }
      footer={
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          {!!hint && (
            <Text style={[styles.small, { color: error ? colors.danger : colors.textSecondary }]} accessibilityLiveRegion="polite">
              {hint}
            </Text>
          )}
          {plusOpen && (
            <View style={[styles.plusMenu, { backgroundColor: colors.surfaceElevated }]}>
              {plusOptions.map((option) => (
                <TouchableOpacity key={option.label} style={styles.plusOption} onPress={option.onPress} accessibilityRole="button">
                  <IconifyIcon name={option.icon} size={19} color={colors.textSecondary} />
                  <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: voice.listening ? colors.primary : colors.inputBorder }]}>
            {(!!photo || webMode) && (
              <View style={[styles.chip, { backgroundColor: colors.surfaceElevated }]}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.thumb} />
                ) : (
                  <IconifyIcon name="lucide:globe" size={18} color={colors.primary} />
                )}
                <Text style={[styles.small, { color: colors.text }]}>{photo ? 'Photo attached' : 'Web search'}</Text>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => (photo ? setPhoto('') : setWebMode(false))}
                  accessibilityRole="button"
                  accessibilityLabel={photo ? 'Remove photo' : 'Stop web search'}
                >
                  <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            )}
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: colors.text }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              placeholder={webMode ? 'What do you want to search?' : photo ? 'Add a message, or just send' : 'Ask, or type / for all options'}
              placeholderTextColor={colors.textTertiary}
              value={input}
              onChangeText={typeText}
              onSubmitEditing={send}
              submitBehavior="submit"
              returnKeyType="send"
              maxLength={300}
            />
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.iconBtn, { backgroundColor: plusOpen ? colors.primaryLight : colors.surfaceElevated }]}
                onPress={() => {
                  if (!plusOpen) Keyboard.dismiss();
                  setPlusOpen(!plusOpen);
                }}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Add photo, mention or web search"
                accessibilityState={{ expanded: plusOpen }}
              >
                <IconifyIcon name="lucide:plus" size={20} color={plusOpen ? colors.primary : colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.slashBtn, { backgroundColor: menuOpen ? colors.primaryLight : colors.surfaceElevated }]}
                onPress={() => {
                  setWebMode(false);
                  setHistory(null);
                  typeText(menuOpen ? '' : '/');
                }}
                accessibilityRole="button"
                accessibilityLabel="Show all options"
              >
                <Text style={[styles.slashText, { color: menuOpen ? colors.primary : colors.text }]}>/</Text>
                <Text style={[styles.small, { color: menuOpen ? colors.primary : colors.textSecondary }]}>All options</Text>
              </TouchableOpacity>
              <View style={styles.flex} />
              <TouchableOpacity
                style={[styles.roundBtn, voice.listening && { backgroundColor: colors.danger }]}
                onPress={() => {
                  setHistory(null);
                  readAloud.stop(); // the mic must not hear the answer
                  voice.toggle(menuOpen ? '' : input);
                }}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={voice.listening ? 'Stop listening' : 'Speak'}
                accessibilityState={{ selected: voice.listening }}
              >
                <IconifyIcon name="lucide:mic" size={20} color={voice.listening ? onPrimary : colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roundBtn, { backgroundColor: canSend ? colors.primary : colors.border }]}
                onPress={send}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send"
              >
                <IconifyIcon name="lucide:arrow-up" size={20} color={canSend ? onPrimary : colors.textTertiary} />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.disclaimer, { color: colors.textTertiary }]}>
            Works without internet, except web search. Voice may need it too.
          </Text>
        </View>
      }
    >
      <View style={styles.container}>
        {menuOpen ? renderMenu() : mention !== null ? renderMentions(mention) : history ? renderHistory(history) : thread.length ? renderThread() : renderEmptyChat()}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { fontSize: 13, lineHeight: 19 },
  small: { fontSize: 11.5, lineHeight: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: 14, padding: 14 },
  question: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  answerText: { fontSize: 14, lineHeight: 21 },
  line: { fontSize: 13, lineHeight: 20, marginTop: 2 },
  confirmBtn: { minHeight: 36, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18, justifyContent: 'center' },
  confirmText: { fontSize: 12.5, fontWeight: '700' },
  option: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  optionLabel: { fontSize: 13.5, fontWeight: '600' },
  nameInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, gap: 6 },
  inputBox: { borderWidth: 1, borderRadius: 18, padding: 6 },
  input: { fontSize: 14.5, paddingHorizontal: 10, paddingVertical: 8 },
  slashBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, borderRadius: 18, paddingHorizontal: 14 },
  slashText: { fontSize: 16, fontWeight: '800' },
  plusMenu: { borderRadius: 14, paddingVertical: 4 },
  plusOption: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderRadius: 12, paddingLeft: 8, marginBottom: 2 },
  thumb: { width: 40, height: 40, borderRadius: 8, marginVertical: 6 },
  sentPhoto: { width: 160, height: 160, borderRadius: 10, marginVertical: 4 },
  roundBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  disclaimer: { fontSize: 10.5, lineHeight: 14, textAlign: 'center' },
});
