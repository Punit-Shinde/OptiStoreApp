import {
  assistantText,
  localAIBlocked,
  localReply,
  noteAppAnswer,
  releaseLocalAI,
  setInBackground,
  stopLocalReply,
  type Model,
} from '../lib/localAI';
import { groundCommand } from '../lib/localPrompt';
import { useLocalModels } from '../lib/useHasModel';
import { deleteOldChats, remembered } from '../lib/aiMemory';
import { changeAiSettings, useAiSettings } from '../lib/aiSettings';
import { ModelMenu } from './ModelMenu';
import { ModelManager } from './ModelManager';
import React, { useEffect, useRef } from 'react';
import { AppState, View, TouchableOpacity, Platform, Image, Keyboard, Linking, type ScrollView } from 'react-native';
import { Text, TextInput } from './ui/Text';
import { type PrimaryTab, useAppStore } from '../lib/store';
import { generateUUID, getConfigValue, getDatabase, logAuditEvent, setConfigValue } from '../lib/db';
import { eyebrow, HIT_SLOP } from '../styles/global';
import { sendKhataReminderWhatsApp, sendOrder } from '../lib/messaging';
import { shareText } from '../lib/shareSummary';
import type { PendingChange } from '../lib/assistantCommands';
import {
  deleteChat,
  listChats,
  loadChat,
  MAX_TITLE,
  renameChat,
  saveChat,
  type ChatEntry,
  type ChatSummary,
} from '../lib/assistantHistory';
import { findOptions, type AssistantOption } from '../lib/assistantOptions';
import { findSkill, SKILLS } from '../lib/skills';
import { findMentions, mentionSearch, type Mention } from '../lib/assistantMentions';
import { answerPhoto, pickPhoto, PRODUCT_PHOTO_PREFIX } from '../lib/assistantPhoto';
import { parseDocumentImage, type ScanResult } from '../lib/scannerEngine';
import { useReadAloud } from '../lib/readAloud';
import { setVoiceLanguage, spokenNumbersToDigits, useVoiceInput, useVoiceLanguage } from '../lib/voiceInput';
import type { AssistantAction, AssistantAnswer } from '../lib/storeAssistant';
import { answerAs } from '../lib/assistantAnswers';
import { assistantOf, assistantOnPage, type AssistantId, knows, openAssistants } from '../lib/assistants';
import { AssistantSwitcher } from './AssistantSwitcher';
import { VOICE_STATUS, VoiceOrb, type VoiceState } from './VoiceOrb';
import { ActionPill } from './ui/ActionPill';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { Modal } from './ui/Modal';
import { storeAssistantStyles as styles } from '../styles/screens/storeAssistant';
import { useStyles } from '../styles/useStyles';
import { typed, useFields } from '../stores/useFields';
import { useMutation } from '../stores/useMutation';

const CANCELLED: AssistantAnswer = { text: 'Cancelled. Nothing was changed.' };
const NOT_SURE: AssistantAnswer = {
  text: 'I was not sure what you meant, so nothing was changed. Please say it again with the full name and amount, such as "received 200 from Ravi cash".',
};

interface AskOptions {
  photoUri?: string;
  onWeb?: boolean;
  typed?: boolean;
  aloud?: boolean;
}

export interface AssistantProps {
  visible: boolean;
  /** Said while holding the assistant button: asked on opening, and the answer is read aloud */
  spoken?: string;
  /** The open page, which decides the assistant that opens */
  page: PrimaryTab;
  onClose: () => void;
  onNavigate: (action: Extract<AssistantAction, { type: 'tab' | 'account' }>) => void;
  /** Opens the bill details for checking. Nothing is saved before that. */
  onReviewBill: (bill: ScanResult) => void;
}

const CONFIG_KEY = 'assistant';

/** The assistants. They answer and save without an AI model. Only Local AI needs one. */
export const AssistantChat: React.FC<AssistantProps> = ({
  visible,
  spoken = '',
  page,
  onClose,
  onNavigate,
  onReviewBill,
}) => {
  const store = useAppStore();
  const { s } = useStyles();
  const { colors, businessProfile, featureFlags } = store;
  const [
    {
      input,
      example,
      assistantId,
      choosing,
      chatId,
      thread,
      history,
      chatToDelete,
      renaming,
      plusOpen,
      photo,
      modelsOpen,
      manager,
      writing,
      waiting,
      webMode,
      staff,
      problem,
    },
    {
      input: setInput,
      example: setExample,
      assistantId: setAssistantId,
      choosing: setChoosing,
      chatId: setChatId,
      thread: setThread,
      history: setHistory,
      chatToDelete: setChatToDelete,
      renaming: setRenaming,
      plusOpen: setPlusOpen,
      photo: setPhoto,
      modelsOpen: setModelsOpen,
      manager: setManager,
      writing: setWriting,
      waiting: setWaiting,
      webMode: setWebMode,
      staff: setStaff,
      problem: setProblem,
    },
  ] = useFields(() => ({
    input: '',
    example: '',
    assistantId: typed<AssistantId>('store'),
    /** The list of assistants is showing */
    choosing: false,
    chatId: generateUUID(),
    thread: typed<ChatEntry[]>([]),
    /** null while the chat is showing, a list while the history is showing */
    history: typed<ChatSummary[] | null>(null),
    chatToDelete: '',
    renaming: typed<{ id: string; name: string } | null>(null),
    plusOpen: false,
    photo: '',
    /** The menu with the models and reply styles is showing */
    modelsOpen: false,
    manager: false,
    /** The Local AI reply that is still being written */
    writing: typed<{ text: string } | null>(null),
    /** Sent, and not answered yet */
    waiting: typed<{ question: string; photo?: string } | null>(null),
    webMode: false,
    staff: typed<{ name: string; role: string }[]>([]),
    problem: '',
  }));
  /** One thing at a time: an answer, a change, or opening a chat */
  const { busy, submit: work, isLocked: isWorking } = useMutation();
  const assistant = assistantOf(assistantId);
  // A question asked right after switching must not go to the old assistant
  const answering = useRef(assistant);
  const pageBefore = useRef<PrimaryTab | null>(null);
  const hasUnsaved = useRef(false);
  const readNext = useRef(false);
  const [{ isThinkingAloud }, { isThinkingAloud: setIsThinkingAloud }] = useFields(() => ({
    /** Working on a question that was spoken */
    isThinkingAloud: false,
  }));
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const voice = useVoiceInput(setInput);
  const voiceLanguage = useVoiceLanguage();
  const localModels = useLocalModels();
  const ai = useAiSettings();
  const { model: modelChoice } = ai;
  /** Set while Local AI is chosen and its model is on this phone */
  const localModel = modelChoice === 'local' ? localModels?.active : undefined;
  const readAloud = useReadAloud();

  // "/collect udhar @Ravi": the name list opens over the menu
  const menuOpen = !webMode && input.startsWith('/') && !input.includes('@');
  const mention = webMode || menuOpen ? null : mentionSearch(input);
  const mentionOpen = mention !== null;
  const canSend = (!!input.trim() || !!photo) && (!menuOpen || !!findSkill(input, featureFlags)) && !busy;

  // The model takes a lot of memory, so it is only kept while Local AI is open
  const isLocalOpen = visible && !!localModel;
  useEffect(() => {
    if (!isLocalOpen) return;
    const watch = AppState.addEventListener('change', (state) => {
      if (state !== 'inactive') setInBackground(state === 'background');
    });
    return () => {
      watch.remove();
      setInBackground(false);
      releaseLocalAI();
    };
  }, [isLocalOpen]);

  const clearExtras = () => {
    setPlusOpen(false);
    setModelsOpen(false);
    setPhoto('');
    setWebMode(false);
    setProblem('');
  };

  const showChat = (id: string, entries: ChatEntry[], owner: AssistantId = answering.current.id) => {
    hasUnsaved.current = false;
    answering.current = assistantOf(owner);
    setAssistantId(owner);
    setChoosing(false);
    setChatId(id);
    setThread(
      entries.map((entry) =>
        /^(Qwen|Gemma|Local AI).*? - /i.test(entry.answer.text)
          ? { ...entry, answer: { ...entry.answer, text: assistantText(entry.answer.text) } }
          : entry,
      ),
    );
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
    const openLastChat = async () => {
      const db = await getDatabase();
      await deleteOldChats(db, ai.keepDays);
      // A new page brings its own assistant. On the same page the one picked there stays.
      let next = answering.current;
      if (pageBefore.current !== page)
        next = assistantOnPage(page, featureFlags) ?? assistantOf(await getConfigValue(CONFIG_KEY));
      if (!openAssistants(featureFlags).includes(next)) next = assistantOf('store');
      const chats = await listChats(db, next.id);
      if (!isCurrent || isWorking()) return;
      pageBefore.current = page;
      if (next === answering.current && chats.some((c) => c.id === chatId)) return;
      const entries = chats[0] ? await loadChat(db, chats[0].id) : [];
      if (isCurrent && !isWorking()) showChat(chats[0]?.id || generateUUID(), entries, next.id);
    };
    openLastChat()
      .catch((err) => console.warn('[StoreAssistant] Could not open history:', err))
      .then(() => {
        if (!isCurrent || !spoken) return;
        if (isWorking()) setInput(spoken);
        else ask(spoken, { aloud: true, typed: true });
      });
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once each time the assistant opens or closes
  }, [visible]);

  // The lists start at the top, even when the chat was scrolled to its end
  const listOpen = menuOpen || mentionOpen || !!history || choosing;
  useEffect(() => {
    if (listOpen) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [listOpen]);

  useEffect(() => {
    if (!mentionOpen) return;
    getDatabase()
      .then((db) =>
        db.getAllAsync<{ name: string; role: string }>(
          'SELECT name, role FROM staff WHERE is_active = 1 ORDER BY name',
        ),
      )
      .then(setStaff)
      .catch((err) => console.warn('[StoreAssistant] Could not list staff:', err));
  }, [mentionOpen, setStaff]);

  useEffect(() => {
    if (!hasUnsaved.current || !thread.length) return;
    hasUnsaved.current = false;
    getDatabase()
      .then((db) => saveChat(db, chatId, thread, assistantId))
      .catch((err) => console.warn('[StoreAssistant] Could not save chat:', err));
  }, [thread, chatId, assistantId]);

  // An answer to a spoken question is read aloud
  useEffect(() => {
    if (!readNext.current || !thread.length) return;
    readNext.current = false;
    const { answer } = thread[thread.length - 1];
    if (visible) readAloud.toggle(thread.length - 1, [answer.text, ...(answer.confirm?.lines || [])].join('\n'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each new answer
  }, [thread]);

  const updateThread = (change: (prev: ChatEntry[]) => ChatEntry[]) => {
    hasUnsaved.current = true;
    setThread(change);
  };
  const replaceNewest = (answer: AssistantAnswer) =>
    updateThread((prev) => [...prev.slice(0, -1), { ...prev[prev.length - 1], answer }]);

  const answerFor = async (question: string, photoUri?: string) => {
    const db = await getDatabase();
    return photoUri ? answerPhoto(question, photoUri, db, store) : answerAs(answering.current, question, db, store);
  };

  /** Opens the search in the phone's browser. Only these words are sent. */
  const searchWeb = async (query: string): Promise<AssistantAnswer> => {
    try {
      await Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(query)}`);
      return {
        text: 'The results are open in your browser.',
        actions: [{ label: 'Search Again', type: 'web', query }],
      };
    } catch {
      return {
        text: 'The browser could not be opened. Please try again.',
        actions: [{ label: 'Try Again', type: 'web', query }],
      };
    }
  };

  /** The model works out what is meant. The figures always come from the records, never from the model. */
  const askLocal = async (question: string, model: Model): Promise<Pick<ChatEntry, 'answer' | 'command'>> => {
    const spoken = spokenNumbersToDigits(question);
    // A message the assistant already knows needs no model
    const known = await answerFor(spoken);
    const isKnown =
      findSkill(spoken, featureFlags) ||
      known.actions?.some((a) => a.type === 'switch') ||
      known.source === 'stock levels' ||
      known.confirm ||
      known.actions?.some((a) => a.type === 'ask');
    if (isKnown && !known.isUnsure) {
      noteAppAnswer(question, known.text);
      return { answer: known, command: spoken };
    }
    setWriting({ text: '' });
    const recent = remembered(thread, ai.localMemory, ai.memoryClearedAt);
    const reply = await localReply({
      model,
      question,
      chatId,
      past: recent.map((e) => ({ question: e.question, answer: e.answer.text })),
      flags: featureFlags,
      assistant: answering.current,
      onText: (text) => setWriting({ text }),
    });
    if (reply.isStopped) return { answer: { text: reply.text ? `${reply.text}\n\n(Stopped)` : 'Stopped.' } };
    if (reply.command === undefined) {
      return { answer: { text: reply.text, source: `${model.name}, general advice, not your records` } };
    }
    const said = [...recent.map((e) => spokenNumbersToDigits(e.question)), spoken].join('\n');
    const command = groundCommand(reply.command, said, recent.map((e) => e.answer.text).join('\n'));
    const answer = command ? await answerFor(command) : { ...NOT_SURE, actions: known.actions };
    noteAppAnswer('', answer.text);
    return command
      ? { answer: { ...answer, text: `Understood as: ${command}\n\n${answer.text}` }, command }
      : { answer };
  };

  /** `typed` is for the owner's own words. What the app offers on a button needs no model. */
  const ask = (raw: string, { photoUri, onWeb = false, typed: isTyped = false, aloud = false }: AskOptions = {}) => {
    const local = isTyped && !photoUri && !onWeb && !raw.trimStart().startsWith('/') ? localModel : undefined;
    const question = (onWeb ? raw : raw.replace(/^\s*\//, '').replace(/(^|\s)@/g, '$1')).trim();
    if ((!question && !photoUri) || isWorking()) return;
    voice.cancel();
    voice.clearError();
    readAloud.stop();
    setInput('');
    setExample('');
    setHistory(null);
    setChoosing(false);
    clearExtras();
    setIsThinkingAloud(aloud);
    return work(async () => {
      setWaiting({ question, photo: photoUri });
      let answer: AssistantAnswer;
      let command: string | undefined;
      try {
        if (local) ({ answer, command } = await askLocal(question, local));
        else answer = onWeb ? await searchWeb(question) : await answerFor(question, photoUri);
        if (localModel && !local) noteAppAnswer(question, answer.text);
      } catch (err) {
        console.warn('[StoreAssistant] Could not answer:', err);
        answer = local
          ? { text: 'Local AI could not respond. Try a shorter question or close other apps.' }
          : { text: 'Something went wrong while reading your records. Please try again.' };
      }
      readNext.current = aloud;
      // Only the newest change can be confirmed, so an old one is never saved by mistake
      updateThread((prev) => [
        ...prev.map((e) => (e.answer.confirm ? { ...e, answer: CANCELLED } : e)),
        { question, answer, command, photo: photoUri, at: Date.now() },
      ]);
      setWriting(null);
      setWaiting(null);
      setIsThinkingAloud(false);
    });
  };
  const send = () => {
    if (canSend) ask(input, { photoUri: photo || undefined, onWeb: webMode, typed: true });
  };

  const confirmChange = ({ question: words, command, photo: photoUri }: ChatEntry, shown: PendingChange) =>
    work(async () => {
      const question = command ?? words;
      try {
        // Work it out again, in case stock or balances moved since the card was shown
        const fresh = await answerFor(question, photoUri);
        const change = fresh.confirm;
        if (!change || change.title !== shown.title || change.lines.join() !== shown.lines.join()) {
          replaceNewest(
            change ? { ...fresh, text: `Your records changed. Please check again.\n${fresh.text}` } : fresh,
          );
          return;
        }
        const done = await change.run();
        // Saved from here on. Nothing below may call it a failure.
        replaceNewest({ text: done });
        if (localModel) noteAppAnswer('', done);
        await logAuditEvent('ASSISTANT_CHANGE', { command: question });
        await store.refreshAfterSave();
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
    // After a name the message is complete, so the "/" menu need not open again
    setInput(`${input.slice(0, input.length - (mention || '').length - 1)}${picked.insert} `.replace(/^\//, ''));
    inputRef.current?.focus();
  };

  const manageModels = () => {
    if (isWorking()) return;
    Keyboard.dismiss();
    setPlusOpen(false);
    setModelsOpen(false);
    setManager(true);
  };

  const chooseLocalAI = () => {
    setManager(false);
    changeAiSettings({ model: 'local' }).catch((err) => {
      console.warn('[StoreAssistant] Could not save the model:', err);
      setProblem('The model could not be chosen. Please try again.');
    });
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

  /** Opens another assistant with its last chat, and asks it the question that brought the owner there */
  const switchTo = async (id: AssistantId, question?: string) => {
    const next = openAssistants(featureFlags).find((a) => a.id === id) ?? assistantOf('store');
    let isDone = false;
    await work(async () => {
      try {
        const db = await getDatabase();
        if (next !== answering.current) {
          const [last] = await listChats(db, next.id);
          showChat(last?.id || generateUUID(), last ? await loadChat(db, last.id) : [], next.id);
          clearExtras();
          setInput('');
          setExample('');
          await setConfigValue(CONFIG_KEY, next.id);
        }
        setHistory(null);
        setChoosing(false);
        isDone = true;
      } catch (err) {
        console.warn('[StoreAssistant] Could not switch:', err);
        setProblem('The assistant could not be opened. Please try again.');
      }
    });
    if (isDone && question) ask(question);
  };

  const runAction = (action: AssistantAction, photoUri?: string) => {
    if (action.type === 'ask') ask(action.question, { photoUri });
    if (action.type === 'switch') switchTo(action.assistant, action.question);
    if (action.type === 'web') ask(action.query, { onWeb: true });
    if (action.type === 'supplierBill') reviewBill(action.uri);
    if (action.type === 'productPhoto') {
      setProblem('');
      setWebMode(false);
      setPhoto(action.uri);
      setInput(`${PRODUCT_PHOTO_PREFIX}@`);
      inputRef.current?.focus();
    }
    if (action.type === 'tab' || action.type === 'account') onNavigate(action);
    if (action.type === 'share') shareText(action.text);
    if (action.type === 'order') sendOrder(action.phone, action.text);
    if (action.type === 'write') {
      clearExtras();
      setInput(action.insert);
      inputRef.current?.focus();
    }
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
    setModelsOpen(false);
    if (!text) setExample('');
    setChoosing(false);
    if (!webMode && (text.startsWith('/') || mentionSearch(text) !== null)) setHistory(null);
    setInput(text);
  };

  /** The Store Assistant also lists the chats of the others */
  const chatsToShow = async () => listChats(await getDatabase(), assistantId === 'store' ? undefined : assistantId);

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
      setChoosing(false);
      setHistory(history ? null : await chatsToShow());
    });

  const openChat = ({ id, assistant: owner }: ChatSummary) =>
    work(async () => showChat(id, await loadChat(await getDatabase(), id), owner));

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
      setHistory(await chatsToShow());
    });

  const saveName = () =>
    work(async () => {
      if (!renaming) return;
      const db = await getDatabase();
      await renameChat(db, renaming.id, renaming.name);
      setRenaming(null);
      setHistory(await chatsToShow());
    });

  const renderHistory = (chats: ChatSummary[]) => (
    <>
      <Text style={[eyebrow, s.textMuted]}>Past chats</Text>
      {!chats.length && <Text style={[styles.note, s.textMuted]}>No chats saved yet.</Text>}
      {chats.map((chat) => (
        <View key={chat.id} style={[styles.card, s.fillElevated]}>
          <View style={styles.row}>
            <TouchableOpacity style={styles.flex} onPress={() => openChat(chat)} accessibilityRole="button">
              <Text asIs style={[styles.optionLabel, chat.id === chatId ? s.textPrimary : s.text]} numberOfLines={2}>
                {chat.title}
              </Text>
              <Text style={[styles.small, s.textMuted]}>
                {new Date(chat.updated_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
              </Text>
              {chat.assistant !== assistantId && (
                <Text style={[styles.small, s.textPrimary]}>{assistantOf(chat.assistant).name}</Text>
              )}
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
            <View style={[s.mt10, s.gap10]}>
              <TextInput
                style={[styles.nameInput, s.text, s.fillInput, s.lineInput]}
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
            <View style={[s.mt10, s.gap10]}>
              <Text style={[styles.note, s.text]}>Delete this chat? Your store records are not affected.</Text>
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
    const groups = findOptions(input.slice(1), featureFlags, assistant);
    return (
      <>
        <Text style={[styles.note, s.textMuted]}>
          {groups.length
            ? 'Pick one, or keep typing after / to search.'
            : 'Nothing matches. Try a shorter word, such as /stock.'}
        </Text>
        {groups.map((group) => (
          <View key={group.title} style={s.gap4}>
            <Text style={[eyebrow, s.textMuted]}>{group.title}</Text>
            {group.options.map((option) => (
              <TouchableOpacity
                key={option.label}
                style={[styles.option, s.fillElevated]}
                onPress={() => pickOption(option)}
                disabled={busy}
                accessibilityRole="button"
              >
                <Text style={[styles.optionLabel, s.text]}>{option.label}</Text>
                {!!(option.detail || option.example) && (
                  <Text style={[styles.small, s.textMuted]}>{option.detail || option.example}</Text>
                )}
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
    const groups = findMentions(search, { ...store, staff }, featureFlags, forPhoto ? undefined : assistant).filter(
      (g) => !forPhoto || g.title === 'Products',
    );
    return (
      <>
        <Text style={[styles.note, s.textMuted]}>
          {groups.length ? 'Pick one, or keep typing after @ to search.' : 'Nothing matches. Check the spelling.'}
        </Text>
        {groups.map((group) => (
          <View key={group.title} style={s.gap4}>
            <Text style={[eyebrow, s.textMuted]}>{group.title}</Text>
            {group.options.map((option, i) => (
              <TouchableOpacity
                key={`${option.label}-${i}`}
                style={[styles.option, s.fillElevated]}
                onPress={() => pickMention(option)}
                accessibilityRole="button"
              >
                <Text style={[styles.optionLabel, s.text]}>{option.label}</Text>
                {!!option.detail && <Text style={[styles.small, s.textMuted]}>{option.detail}</Text>}
              </TouchableOpacity>
            ))}
            {group.more > 0 && (
              <Text style={[styles.small, s.textMuted]}>{group.more} more. Type a name to find them.</Text>
            )}
          </View>
        ))}
      </>
    );
  };

  const plusOptions: { label: string; icon: IconifyName; onPress: () => void }[] = [
    { label: 'Take a Photo', icon: 'lucide:camera', onPress: () => attachPhoto('camera') },
    { label: 'Choose a Photo', icon: 'lucide:image', onPress: () => attachPhoto('gallery') },
    { label: 'Mention a Name', icon: 'lucide:at-sign', onPress: startMention },
    { label: 'Search the Web', icon: 'lucide:globe', onPress: startWebSearch },
  ];

  const renderConfirmButton = (label: string, isDelete: boolean | undefined, onPress: () => void) => (
    <TouchableOpacity
      style={[styles.confirmBtn, isDelete ? s.fillDanger : s.fillPrimary, busy && s.dimmed]}
      disabled={busy}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[styles.confirmText, isDelete ? s.textOnStatus : s.textOnPrimary]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderThread = () => (
    <>
      {thread.map(({ question, answer, photo: sentPhoto }, i) => (
        <View key={i} style={s.gap8}>
          <View style={[styles.question, s.softPrimary]}>
            {!!sentPhoto && (
              <Image source={{ uri: sentPhoto }} style={styles.sentPhoto} accessibilityLabel="Attached photo" />
            )}
            {!!question && (
              <Text asIs style={[styles.answerText, s.text]}>
                {question}
              </Text>
            )}
          </View>
          <View style={[styles.reply, s.fillSurface, s.line]}>
            <Text style={[styles.answerText, s.text]}>{answer.text}</Text>
            {answer.confirm && (
              <>
                {answer.confirm.lines.map((line) => (
                  <Text key={line} style={[styles.line, s.textMuted]}>
                    {line}
                  </Text>
                ))}
                <View style={[styles.pills, s.mt12]}>
                  {renderConfirmButton(answer.confirm.confirmLabel, answer.confirm.isDelete, () =>
                    confirmChange(thread[i], answer.confirm!),
                  )}
                  <ActionPill label="Cancel" disabled={busy} onPress={() => replaceNewest(CANCELLED)} />
                </View>
              </>
            )}
            {!!answer.source && <Text style={[styles.small, s.textFaint, s.mt6]}>From: {answer.source}</Text>}
            {!!answer.actions?.length && (
              <View style={[styles.pills, s.mt10]}>
                {answer.actions.map((a, n) => (
                  <ActionPill
                    key={a.label}
                    label={a.label}
                    primary={n === 0}
                    disabled={busy}
                    onPress={() => runAction(a, sentPhoto)}
                  />
                ))}
              </View>
            )}
            <TouchableOpacity
              style={[styles.readBtn, readAloud.reading === i && s.softPrimary]}
              hitSlop={HIT_SLOP}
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
        </View>
      ))}
      {waiting && (
        <View style={s.gap8}>
          <View style={[styles.question, s.softPrimary]}>
            {!!waiting.photo && (
              <Image source={{ uri: waiting.photo }} style={styles.sentPhoto} accessibilityLabel="Attached photo" />
            )}
            {!!waiting.question && (
              <Text asIs style={[styles.answerText, s.text]}>
                {waiting.question}
              </Text>
            )}
          </View>
          <View style={[styles.reply, s.fillSurface, s.line]} accessibilityLiveRegion="polite">
            <Text style={[styles.answerText, writing?.text ? s.text : s.textMuted]}>
              {writing ? writing.text || 'Thinking... The first reply takes longer.' : 'Thinking...'}
            </Text>
          </View>
        </View>
      )}
    </>
  );

  const renderEmptyChat = () => (
    <>
      <Text style={[styles.note, s.textMuted]}>{assistant.about}</Text>
      <Text style={[styles.note, s.textMuted]}>Ask a question. Changes need your confirmation.</Text>
      <View style={styles.pills}>
        {SKILLS.filter(
          (skill) => !skill.example && (!skill.module || featureFlags[skill.module]) && knows(assistant, skill.areas),
        )
          .filter((skill, i) => assistantId !== 'store' || i < 3 || skill.question === 'Plan my month')
          .map((skill) => (
            <ActionPill
              key={skill.label}
              label={skill.label}
              primary
              disabled={busy}
              onPress={() => ask(skill.question)}
            />
          ))}
        {assistant.questions.map((q) => (
          <ActionPill key={q} label={q} disabled={busy} onPress={() => ask(q)} />
        ))}
      </View>
      {localModels?.installed.length === 0 && !localAIBlocked() && (
        <View style={[styles.card, s.fillElevated, s.gap10]}>
          <Text style={[styles.note, s.textMuted]}>
            To ask in your own words, set up Local AI. It is one download, and then it works without internet.
          </Text>
          <View style={styles.pills}>
            <ActionPill label="Set Up Local AI" disabled={busy} onPress={manageModels} />
          </View>
        </View>
      )}
    </>
  );

  const error = problem || voice.error || readAloud.error;
  const hint =
    error || (voice.listening ? 'Listening. Check the text before you send it.' : example ? `Example: ${example}` : '');

  const toggleMic = () => {
    setHistory(null);
    readAloud.stop(); // the mic must not hear the answer
    voice.toggle(menuOpen ? '' : input);
  };
  const voiceState: VoiceState = voice.listening
    ? 'listening'
    : isThinkingAloud
      ? 'thinking'
      : readAloud.reading >= 0
        ? 'replying'
        : 'idle';
  const orbAction = {
    idle: busy ? undefined : toggleMic,
    listening: voice.finish,
    thinking: undefined,
    replying: readAloud.stop,
  };

  return (
    <Modal
      visible={visible}
      title={assistant.name}
      titleMenu={{
        isOpen: choosing,
        label: 'Change assistant',
        onPress: () => {
          if (isWorking()) return;
          Keyboard.dismiss();
          voice.cancel();
          setPlusOpen(false);
          setHistory(null);
          if (menuOpen || mentionOpen) setInput('');
          setChoosing(!choosing);
        },
      }}
      headerIcon={<VoiceOrb state={voiceState} onPress={orbAction[voiceState]} />}
      status={VOICE_STATUS[voiceState]}
      onClose={onClose}
      fullScreen
      pageBackground
      scrollRef={scrollRef}
      onContentSizeChange={() => {
        if (!listOpen) scrollRef.current?.scrollToEnd({ animated: true });
      }}
      headerActions={
        <>
          <TouchableOpacity
            style={[styles.iconBtn, history && s.softPrimary]}
            onPress={toggleHistory}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Past chats"
          >
            <IconifyIcon name="lucide:history" size={20} color={history ? colors.primary : colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, thread.length || history ? null : s.dimmed]}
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
        <View style={[styles.footer, s.lineTop]}>
          {manager && visible && <ModelManager close={() => setManager(false)} onUse={chooseLocalAI} />}
          {modelsOpen && (
            <ModelMenu
              onClose={() => setModelsOpen(false)}
              onManage={manageModels}
              onSettings={() => {
                setModelsOpen(false);
                onNavigate({ label: 'AI Settings', type: 'account', page: 'ai' });
              }}
            />
          )}
          {!!hint && (
            <Text style={[styles.small, error ? s.textDanger : s.textMuted]} accessibilityLiveRegion="polite">
              {hint}
            </Text>
          )}
          {plusOpen && (
            <View style={[styles.plusMenu, s.fillElevated, s.shadowDropdown]}>
              {plusOptions.map((option) => (
                <TouchableOpacity
                  key={option.label}
                  style={styles.plusOption}
                  onPress={option.onPress}
                  accessibilityRole="button"
                >
                  <IconifyIcon name={option.icon} size={19} color={colors.textSecondary} />
                  <Text style={[styles.optionLabel, s.text]}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={[styles.inputBox, s.fillInput, voice.listening ? s.linePrimary : s.lineInput]}>
            {(!!photo || webMode) && (
              <View style={[styles.chip, s.fillElevated]}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.thumb} />
                ) : (
                  <IconifyIcon name="lucide:globe" size={18} color={colors.primary} />
                )}
                <Text style={[styles.small, s.text]}>{photo ? 'Photo attached' : 'Web search'}</Text>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => (photo ? setPhoto('') : clearExtras())}
                  accessibilityRole="button"
                  accessibilityLabel={photo ? 'Remove photo' : 'Stop web search'}
                >
                  <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            )}
            <TextInput
              ref={inputRef}
              style={[styles.input, s.text, Platform.OS === 'web' && (s.noOutline as object)]}
              placeholder={
                webMode
                  ? 'What do you want to search?'
                  : photo
                    ? 'Add a message, or just send'
                    : localModel
                      ? 'Ask in your own words'
                      : 'Ask, or type / for all options'
              }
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
                style={[styles.iconBtn, plusOpen ? s.softPrimary : s.fillElevated]}
                hitSlop={HIT_SLOP}
                onPress={() => {
                  if (!plusOpen) Keyboard.dismiss();
                  setModelsOpen(false);
                  setPlusOpen(!plusOpen);
                }}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="More options"
                accessibilityState={{ expanded: plusOpen }}
              >
                <IconifyIcon name="lucide:plus" size={20} color={plusOpen ? colors.primary : colors.text} />
              </TouchableOpacity>
              {!webMode && (!input || menuOpen) && (
                <TouchableOpacity
                  style={[styles.iconBtn, menuOpen ? s.softPrimary : s.fillElevated]}
                  accessibilityRole="button"
                  accessibilityLabel="Store commands"
                  accessibilityState={{ expanded: menuOpen }}
                  disabled={busy}
                  onPress={() => {
                    Keyboard.dismiss();
                    typeText(menuOpen ? '' : '/');
                  }}
                >
                  <IconifyIcon name="lucide:square-slash" size={21} color={menuOpen ? colors.primary : colors.text} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.modelBtn, modelsOpen ? s.softPrimary : s.fillElevated]}
                onPress={() => {
                  if (!modelsOpen) Keyboard.dismiss();
                  setPlusOpen(false);
                  if (menuOpen || mentionOpen) setInput('');
                  setModelsOpen(!modelsOpen);
                }}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`Model: ${localModel?.name ?? 'Store Assistant'}`}
                accessibilityHint="Changes who answers and the reply style"
                accessibilityState={{ expanded: modelsOpen }}
              >
                <Text style={[s.size12, s.weight700, s.text, s.shrink]} numberOfLines={1}>
                  {localModel?.name ?? 'Store'}
                </Text>
                <IconifyIcon
                  name={modelsOpen ? 'lucide:chevron-down' : 'lucide:chevron-up'}
                  size={14}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
              <View style={styles.flex} />
              <TouchableOpacity
                style={[styles.iconBtn, s.fillElevated, (busy || voice.listening) && s.dimmed]}
                onPress={() => setVoiceLanguage(voiceLanguage === 'hi' ? 'en' : 'hi')}
                disabled={busy || voice.listening}
                accessibilityRole="button"
                accessibilityLabel={voiceLanguage === 'hi' ? 'Voice: Hindi' : 'Voice: English'}
                accessibilityHint="Changes the language you speak in"
              >
                <Text asIs style={[s.size12, s.weight700, s.textPrimary]}>
                  {voiceLanguage === 'hi' ? 'हिं' : 'EN'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roundBtn, voice.listening && s.fillDanger]}
                hitSlop={HIT_SLOP}
                onPress={toggleMic}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={voice.listening ? 'Stop listening' : 'Speak'}
                accessibilityState={{ selected: voice.listening }}
              >
                <IconifyIcon
                  name="lucide:mic"
                  size={20}
                  color={voice.listening ? colors.onStatus : colors.textSecondary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roundBtn, canSend || writing ? s.fillPrimary : s.fillBorder]}
                hitSlop={HIT_SLOP}
                onPress={writing ? stopLocalReply : send}
                disabled={!canSend && !writing}
                accessibilityRole="button"
                accessibilityLabel={writing ? 'Stop reply' : 'Send'}
              >
                <IconifyIcon
                  name={writing ? 'lucide:square' : 'lucide:arrow-up'}
                  size={writing ? 16 : 20}
                  color={canSend || writing ? colors.onPrimary : colors.textTertiary}
                />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.disclaimer, s.textFaint]}>
            Offline ready • Internet needed only for voice &amp; web search.
          </Text>
        </View>
      }
    >
      <View style={styles.container}>
        {choosing ? (
          <AssistantSwitcher
            assistants={openAssistants(featureFlags)}
            current={assistantId}
            disabled={busy}
            onPick={(id) => switchTo(id)}
          />
        ) : menuOpen ? (
          renderMenu()
        ) : mention !== null ? (
          renderMentions(mention)
        ) : history ? (
          renderHistory(history)
        ) : thread.length || waiting ? (
          renderThread()
        ) : (
          renderEmptyChat()
        )}
      </View>
    </Modal>
  );
};
