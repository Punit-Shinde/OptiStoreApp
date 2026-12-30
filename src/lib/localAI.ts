import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';
import { getLiteRTLM } from './LiteRTLM';

export const models = [
  {
    name: 'Lite', noThink: true, ram: 6, bytes: 613722264, file: 'Qwen3-0.6B.litertlm',
    repo: 'Qwen3-0.6B/resolve/8d42ab5f1db14cad987fac57aeb17d070f9e180d',
    digest: 'c5f39b4191926786c3e6668b62af4d6eb15248dfc7a5348252a9b406f33f2108',
  },
  {
    name: 'Balanced', noThink: true, ram: 6, bytes: 977184032, file: 'Qwen3-1.7B_dynamic_wi4b32_afp32.litertlm',
    repo: 'Qwen3-1.7B/resolve/3e71fdc616e563401dead2e0992fbf39c79390f6',
    digest: '2a72330b504a6596d53a2c00923c57173b10f1b83e6a541213ffec08d1fc5de8',
  },
  {
    name: 'Enhanced', noThink: true, ram: 7, bytes: 1754890240, file: 'Qwen3_1.7B.litertlm',
    repo: 'Qwen3-1.7B/resolve/3e71fdc616e563401dead2e0992fbf39c79390f6',
    digest: 'e40599625f3e446d6522674586a40566d6a3a117af608f6e9ea46ac86d326461',
  },
  {
    name: 'Advanced', noThink: false, ram: 8, bytes: 2588147712, file: 'gemma-4-E2B-it.litertlm',
    repo: 'gemma-4-E2B-it-litert-lm/resolve/0cf3bf1bda4b23e529296ca85ea8ba97807e027c',
    digest: '181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c',
  },
];

export function assistantText(text: string) {
  return text.replace(/^(?:Qwen3 0\.6B|Qwen3 1\.7B INT[48]|Gemma 4 E2B) - /i, 'Local AI - ')
    .replace(/\b(?:qwen|gemma)[ -]?\d*(?:[ _-]+E?\d+(?:\.\d+)?B)?(?: INT[48])?\b/gi, 'Local AI');
}

export type Model = typeof models[number];
const uri = (m: Model) => FS.documentDirectory + m.file;
const path = (value: string) => decodeURIComponent(value.slice('file://'.length));
export const size = (bytes: number) => bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + ' GB' : Math.round(bytes / 1e6) + ' MB';
const selectedKey = 'localAI.selected';
const cpuKey = 'localAI.cpu';
export const selectModel = (m: Model) => AsyncStorage.setItem(selectedKey, m.file);
export const setCpu = (cpu: boolean) => AsyncStorage.setItem(cpuKey, String(cpu));

export async function inventory() {
  const installed = [];
  for (const m of models) {
    const info = await FS.getInfoAsync(uri(m));
    if (info.exists && info.size === m.bytes) installed.push(m);
  }
  const selected = await AsyncStorage.getItem(selectedKey);
  const active = installed.find(m => m.file === selected) ?? installed[0];
  const cpu = await AsyncStorage.getItem(cpuKey) === 'true';
  return { installed, active, cpu, free: await FS.getFreeDiskStorageAsync() };
}

export async function deleteModel(m: Model) {
  await FS.deleteAsync(uri(m), { idempotent: true });
  if (await AsyncStorage.getItem(selectedKey) === m.file) await AsyncStorage.removeItem(selectedKey);
}

export class ModelSetupError extends Error {}

export async function installModel(m: Model, progress: (status: string) => void, onCancel: (stop?: () => void) => void) {
  const engine = getLiteRTLM();
  if (!engine) throw new ModelSetupError('Local AI requires a supported Android build.');
  const temp = uri(m) + '.part';
  try {
    await FS.deleteAsync(temp, { idempotent: true });
    if (await FS.getFreeDiskStorageAsync() < m.bytes + 100000000)
      throw new ModelSetupError('You need ' + size(m.bytes + 100000000) + ' of free space.');
    progress('Downloading ' + m.name);
    const url = 'https://huggingface.co/litert-community/' + m.repo + '/' + m.file;
    const download = FS.createDownloadResumable(url, temp, {}, event => {
      progress(m.name + '  ' + Math.floor(event.totalBytesWritten * 100 / m.bytes) + '%');
    });
    let cancelled = false;
    onCancel(() => {
      cancelled = true;
      void download.cancelAsync().catch(() => {});
    });
    const result = await download.downloadAsync().catch(error => {
      if (!cancelled) throw error;
    });
    onCancel();
    if (cancelled) return;
    if (result?.status !== 200) throw new ModelSetupError('Download failed. Check your connection and retry.');
    progress('Verifying ' + m.name);
    if (await engine.sha256File(path(temp)) !== m.digest) throw new ModelSetupError('Model verification failed. Download again.');
    await FS.moveAsync({ from: temp, to: uri(m) });
    await selectModel(m);
  } finally {
    await FS.deleteAsync(temp, { idempotent: true });
  }
}

export async function localAnswer(question: string, m: Model) {
  const engine = getLiteRTLM();
  if (!engine) throw new ModelSetupError('Local AI unavailable');
  try {
    const cpu = await AsyncStorage.getItem(cpuKey) === 'true';
    await engine.initializeEngine({ modelPath: path(uri(m)), preferGpu: !cpu, maxNumTokens: 2048 });
    const id = await engine.createSession({
      systemPrompt: 'You are OptiStore’s offline retail helper. Identify yourself only as OptiStore Assistant. Never mention the underlying model. Give brief practical advice in the user’s language. You cannot access records or take actions. Never invent store data.',
      toolsJson: '[]', temperature: 0.4, topK: 40, topP: 0.9,
    });
    let output = '';
    const listeners: { remove(): void }[] = [];
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<string>((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error('Timed out')), 120000);
        listeners.push(engine.addListener('onToken', e => {
          if (e.sessionId === id) output += e.text;
        }));
        listeners.push(engine.addListener('onError', e => {
          if (e.sessionId === id) reject(new Error(e.message));
        }));
        listeners.push(engine.addListener('onComplete', e => {
          if (e.sessionId !== id) return;
          const answer = output.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').trim();
          if (answer) resolve(assistantText(answer));
          else reject(new Error('Empty response'));
        }));
        engine.sendMessage(id, m.noThink ? question + '\n/no_think' : question).catch(reject);
      });
    } finally {
      clearTimeout(timeout);
      listeners.forEach(listener => listener.remove());
      await engine.cancelGeneration(id).catch(() => {});
      await engine.destroySession(id);
    }
  } finally {
    await engine.releaseEngine();
  }
}
