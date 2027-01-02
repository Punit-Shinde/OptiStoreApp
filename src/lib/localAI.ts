import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';
import type { AppFeatureFlags } from './businessConfig';
import { getLiteRTLM, type LiteRTLMNative } from './LiteRTLM';
import { buildPrompt, clip, estimateTokens, readReply, visibleReply, type PastTurn } from './localPrompt';
import { createStore } from 'zustand/vanilla';

export const models = [
  {
    name: 'Lite',
    noThink: true,
    ram: 6,
    bytes: 613722264,
    file: 'Qwen3-0.6B.litertlm',
    repo: 'Qwen3-0.6B/resolve/8d42ab5f1db14cad987fac57aeb17d070f9e180d',
    digest: 'c5f39b4191926786c3e6668b62af4d6eb15248dfc7a5348252a9b406f33f2108',
  },
  {
    name: 'Balanced',
    noThink: true,
    ram: 6,
    bytes: 977184032,
    file: 'Qwen3-1.7B_dynamic_wi4b32_afp32.litertlm',
    repo: 'Qwen3-1.7B/resolve/3e71fdc616e563401dead2e0992fbf39c79390f6',
    digest: '2a72330b504a6596d53a2c00923c57173b10f1b83e6a541213ffec08d1fc5de8',
  },
  {
    name: 'Enhanced',
    noThink: true,
    ram: 7,
    bytes: 1754890240,
    file: 'Qwen3_1.7B.litertlm',
    repo: 'Qwen3-1.7B/resolve/3e71fdc616e563401dead2e0992fbf39c79390f6',
    digest: 'e40599625f3e446d6522674586a40566d6a3a117af608f6e9ea46ac86d326461',
  },
  {
    name: 'Advanced',
    noThink: false,
    ram: 8,
    bytes: 2588147712,
    file: 'gemma-4-E2B-it.litertlm',
    repo: 'gemma-4-E2B-it-litert-lm/resolve/0cf3bf1bda4b23e529296ca85ea8ba97807e027c',
    digest: '181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c',
  },
];

export function assistantText(text: string) {
  return text
    .replace(/^(?:Qwen3 0\.6B|Qwen3 1\.7B INT[48]|Gemma 4 E2B) - /i, 'Local AI - ')
    .replace(/\b(?:qwen|gemma)[ -]?\d*(?:[ _-]+E?\d+(?:\.\d+)?B)?(?: INT[48])?\b/gi, 'Local AI');
}

export type Model = (typeof models)[number];
const uri = (m: Model) => FS.documentDirectory + m.file;
const partUri = (m: Model) => uri(m) + '.part';
const path = (value: string) => decodeURIComponent(value.slice('file://'.length));
export const size = (bytes: number) =>
  bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + ' GB' : Math.round(bytes / 1e6) + ' MB';
const selectedKey = 'localAI.selected';
const cpuKey = 'localAI.cpu';
export const selectModel = (m: Model) => AsyncStorage.setItem(selectedKey, m.file);
export const setCpu = (cpu: boolean) => AsyncStorage.setItem(cpuKey, String(cpu));

const fileSize = async (file: string) => {
  const info = await FS.getInfoAsync(file);
  return info.exists ? info.size : 0;
};

/** True when at least one model is fully downloaded and this phone can run it */
export async function hasModel(): Promise<boolean> {
  if (!getLiteRTLM()) return false;
  for (const m of models) if ((await fileSize(uri(m))) === m.bytes) return true;
  return false;
}

export async function inventory() {
  const installed: Model[] = [];
  /** Bytes already downloaded of the unfinished models, by file name */
  const partial: Record<string, number> = {};
  for (const m of models) {
    if ((await fileSize(uri(m))) === m.bytes) installed.push(m);
    else partial[m.file] = await fileSize(partUri(m));
  }
  const selected = await AsyncStorage.getItem(selectedKey);
  const active = installed.find((m) => m.file === selected) ?? installed[0];
  const cpu = (await AsyncStorage.getItem(cpuKey)) === 'true';
  return { installed, partial, active, cpu, free: await FS.getFreeDiskStorageAsync() };
}

/** Removes the model, or what was downloaded of it so far. */
export async function deleteModel(m: Model) {
  releaseLocalAI();
  await FS.deleteAsync(uri(m), { idempotent: true });
  await FS.deleteAsync(partUri(m), { idempotent: true });
  if ((await AsyncStorage.getItem(selectedKey)) === m.file) await AsyncStorage.removeItem(selectedKey);
  notifyWatchers();
}

export class ModelSetupError extends Error {}

/** The one running download. It lives here so it goes on when the models screen is closed. */
export interface DownloadState {
  model: Model;
  status: string;
  canPause: boolean;
}
/** `changes` goes up when a model is added or deleted too */
export const downloads = createStore(() => ({ download: null as DownloadState | null, changes: 0 }));
let pause: (() => void) | null = null;
export const getDownload = () => downloads.getState().download;
export const watchDownload = (watcher: () => void) => downloads.subscribe(watcher);
const notifyWatchers = () => downloads.setState(({ changes }) => ({ changes: changes + 1 }));
const setDownload = (download: DownloadState | null) => downloads.setState({ download });
export const pauseDownload = () => pause?.();

/** Downloads the model, going on from where an earlier try stopped. False when it was paused. */
export async function installModel(m: Model): Promise<boolean> {
  const engine = getLiteRTLM();
  if (!engine) throw new ModelSetupError('Local AI does not work on this phone.');
  if (getDownload()) throw new ModelSetupError('Another model is downloading. Wait for it, or pause it first.');
  const temp = partUri(m);
  setDownload({ model: m, status: 'Starting ' + m.name, canPause: false });
  try {
    let have = await fileSize(temp);
    if (have > m.bytes) {
      await FS.deleteAsync(temp, { idempotent: true });
      have = 0;
    }
    if (have < m.bytes) {
      const needed = m.bytes - have + 100000000;
      if ((await FS.getFreeDiskStorageAsync()) < needed)
        throw new ModelSetupError('You need ' + size(needed) + ' of free space.');
      const url = 'https://huggingface.co/litert-community/' + m.repo + '/' + m.file;
      let paused = false;
      const task = FS.createDownloadResumable(
        url,
        temp,
        {},
        (event) => {
          if (paused) return;
          setDownload({
            model: m,
            status: m.name + '  ' + Math.min(100, Math.floor((event.totalBytesWritten * 100) / m.bytes)) + '%',
            canPause: true,
          });
        },
        have ? String(have) : undefined,
      );
      pause = () => {
        paused = true;
        setDownload({ model: m, status: 'Pausing', canPause: false });
        void task.cancelAsync().catch(() => {});
      };
      setDownload({ model: m, status: 'Downloading ' + m.name, canPause: true });
      let result;
      try {
        result = await (have ? task.resumeAsync() : task.downloadAsync());
      } catch {
        if (!paused)
          throw new ModelSetupError('The connection was lost. What was downloaded is kept. Tap Resume to go on.');
      }
      pause = null;
      if (paused) return false;
      // 206 is the rest of the file, 200 the whole file. An error page must not stay in the file.
      if (result?.status !== (have ? 206 : 200)) {
        await FS.deleteAsync(temp, { idempotent: true });
        throw new ModelSetupError('The download did not start. Please try again later.');
      }
    }
    setDownload({ model: m, status: 'Checking ' + m.name, canPause: false });
    if ((await engine.sha256File(path(temp))) !== m.digest) {
      await FS.deleteAsync(temp, { idempotent: true });
      throw new ModelSetupError('The downloaded file was damaged and has been removed. Please download it again.');
    }
    await FS.moveAsync({ from: temp, to: uri(m) });
    await selectModel(m);
    return true;
  } finally {
    pause = null;
    setDownload(null);
  }
}

// The model stays loaded while Local AI is open, so only the first reply has to wait for it.
const MAX_TOKENS = 2048;
/** A new session starts above this, which leaves room for the reply */
const FULL = 1450;
const MAX_REPLY = 420;
const SILENCE_MS = 120000;

let session: { id: string; key: string; chatId: string; used: number } | null = null;
let isLoaded = false;
/** What the app itself answered since the model last spoke, so that follow-up questions make sense */
let notes = '';
let stopReply: (() => void) | null = null;

export const noteAppAnswer = (question: string, answer: string) => {
  notes += (question ? 'Owner: ' + clip(question, 50) + '\n' : '') + 'App showed: ' + clip(answer, 80) + '\n';
};

const endSession = async (engine: LiteRTLMNative) => {
  const old = session;
  session = null;
  if (old) await engine.destroySession(old.id).catch(() => {});
};

export const stopLocalReply = () => stopReply?.();

/** Frees the memory. Call when the assistant or Local AI is closed. */
export function releaseLocalAI() {
  stopReply?.();
  session = null;
  notes = '';
  if (!isLoaded) return;
  isLoaded = false;
  void getLiteRTLM()
    ?.releaseEngine()
    .catch(() => {});
}

export interface LocalRequest {
  model: Model;
  question: string;
  chatId: string;
  /** The chat so far, used when a new session has to start */
  past: PastTurn[];
  flags: AppFeatureFlags;
  onText: (text: string) => void;
}

export interface LocalReply {
  /** A request for the store records, to be checked and run by the app */
  command?: string;
  text: string;
  isStopped: boolean;
}

export async function localReply({ model, question, chatId, past, flags, onText }: LocalRequest): Promise<LocalReply> {
  const engine = getLiteRTLM();
  if (!engine) throw new ModelSetupError('Local AI is not working');
  let isStopped = false;
  let interrupt: (() => void) | undefined;
  const stop = () => {
    isStopped = true;
    interrupt?.();
  };
  stopReply = stop;

  const run = async (): Promise<string> => {
    const cpu = (await AsyncStorage.getItem(cpuKey)) === 'true';
    if (isStopped) return '';
    isLoaded = true;
    await engine.initializeEngine({ modelPath: path(uri(model)), preferGpu: !cpu, maxNumTokens: MAX_TOKENS });
    if (isStopped) return '';
    const key = model.file + cpu;
    let message = question + (model.noThink ? '\n/no_think' : '');
    const cost = estimateTokens(notes + message);
    if (!session || session.key !== key || session.chatId !== chatId || session.used + cost > FULL) {
      await endSession(engine);
      notes = ''; // the new session is told about the whole chat
      const systemPrompt = buildPrompt(flags, past);
      const id = await engine.createSession({ systemPrompt, toolsJson: '[]', temperature: 0.2, topK: 40, topP: 0.9 });
      session = { id, key, chatId, used: estimateTokens(systemPrompt) };
      if (isStopped) return '';
    }
    const current = session;
    if (notes) message = notes + 'Owner: ' + message;
    notes = '';
    current.used += estimateTokens(message);

    let output = '';
    const listeners: { remove(): void }[] = [];
    let silence: ReturnType<typeof setTimeout> | undefined;
    let isFinished = false;
    try {
      return await new Promise<string>((resolve, reject) => {
        const waitForMore = () => {
          clearTimeout(silence);
          silence = setTimeout(() => reject(new Error('It took too long')), SILENCE_MS);
        };
        interrupt = () => resolve(output);
        waitForMore();
        listeners.push(
          engine.addListener('onToken', (e) => {
            if (e.sessionId !== current.id) return;
            output += e.text;
            waitForMore();
            onText(assistantText(visibleReply(output)));
            // Small models can repeat themselves without end
            if (estimateTokens(output) > MAX_REPLY) resolve(output);
          }),
        );
        listeners.push(
          engine.addListener('onError', (e) => {
            if (e.sessionId === current.id) reject(new Error(e.message));
          }),
        );
        listeners.push(
          engine.addListener('onComplete', (e) => {
            if (e.sessionId !== current.id) return;
            isFinished = true;
            resolve(output);
          }),
        );
        engine.sendMessage(current.id, message).catch(reject);
      });
    } finally {
      interrupt = undefined;
      clearTimeout(silence);
      listeners.forEach((listener) => listener.remove());
      current.used += estimateTokens(output);
      // A session that was cut off is not used again. Closing it also ends the reply still being written.
      if (!isFinished && session === current) await endSession(engine);
    }
  };

  try {
    const hadSession = !!session;
    let raw: string;
    try {
      raw = await run();
    } catch (error) {
      if (isStopped) raw = '';
      else {
        // The chat may have become too long for the model, so try once more with a new session
        if (!hadSession || session || String(error).includes('It took too long')) throw error;
        onText('');
        raw = await run();
      }
    }
    const reply = readReply(raw);
    if (isStopped) return { text: assistantText(visibleReply(raw)).trim(), isStopped };
    if (reply.command === undefined && !reply.text) throw new Error('No answer came back');
    return { command: reply.command, text: assistantText(reply.text), isStopped };
  } finally {
    if (stopReply === stop) stopReply = null;
  }
}
