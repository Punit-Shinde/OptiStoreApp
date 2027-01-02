const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createLoader, SRC } = require('./helpers/loadModule');

const FLAGS = { enableKhataCRM: true, enableStaffPayroll: true };

/** The app's Local AI code with a pretend engine, phone storage and downloader. */
function createLocalAI() {
  const fake = {
    files: {},
    log: [],
    script: [],
    hash: 'ok',
    prompt: '',
    download: async () => {},
    resumedFrom: undefined,
    memory: 0,
    noGpu: false,
    backend: '',
  };
  const saved = {};
  const listeners = {};
  let sessions = 0;
  const emit = (name, event) => (listeners[name] || []).slice().forEach((listener) => listener(event));

  const engine = {
    totalRamBytes: () => fake.memory * 1024 ** 3,
    initializeEngine: async ({ preferGpu }) => {
      fake.log.push('init');
      fake.backend = preferGpu && !fake.noGpu ? 'gpu' : 'cpu';
      return { backend: fake.backend };
    },
    createSession: async (options) => {
      fake.log.push('session');
      fake.prompt = options.systemPrompt;
      return `s${++sessions}`;
    },
    destroySession: async () => fake.log.push('destroy'),
    releaseEngine: async () => fake.log.push('release'),
    cancelGeneration: async () => {},
    sha256File: async () => fake.hash,
    addListener: (name, listener) => {
      (listeners[name] ??= []).push(listener);
      return { remove: () => (listeners[name] = listeners[name].filter((x) => x !== listener)) };
    },
    sendMessage: async (sessionId, message) => {
      fake.log.push(`send:${message.replace(/\n/g, '|')}`);
      const reply = fake.script.shift();
      if (!reply) return;
      setTimeout(() => {
        if (reply.error) return emit('onError', { sessionId, message: reply.error });
        for (const text of reply.text.match(/.{1,3}/gs)) emit('onToken', { sessionId, text });
        if (!reply.hangs) emit('onComplete', { sessionId });
      }, 5);
    },
  };
  const { files } = fake;
  const fileSystem = {
    documentDirectory: 'file:///d/',
    getInfoAsync: async (uri) => (uri in files ? { exists: true, size: files[uri] } : { exists: false }),
    getFreeDiskStorageAsync: async () => 9e9,
    deleteAsync: async (uri) => {
      delete files[uri];
    },
    moveAsync: async ({ from, to }) => {
      files[to] = files[from];
      delete files[from];
    },
    createDownloadResumable: (_url, to, _options, onProgress, resumeFrom) => {
      const start = () => fake.download({ to, onProgress, resumeFrom });
      return { downloadAsync: start, resumeAsync: start, cancelAsync: async () => fake.cancelDownload?.() };
    },
  };
  const storage = {
    getItem: async (key) => saved[key] ?? null,
    setItem: async (key, value) => {
      saved[key] = value;
    },
    removeItem: async (key) => {
      delete saved[key];
    },
  };
  // Only the pattern is needed from the commands file, not everything it imports
  const commands = fs.readFileSync(path.join(SRC, 'lib', 'assistantCommands.ts'), 'utf8');
  const [, pattern, patternFlags] = commands.match(/WRITE_VERB =\s*\/(.*)\/(\w*)/);
  const config = {};
  const load = createLoader({
    stubs: {
      '@react-native-async-storage/async-storage': { __esModule: true, default: storage },
      'expo-file-system/legacy': fileSystem,
    },
    replace: {
      'lib/db': {
        getConfigValue: async (key) => config[key] ?? null,
        setConfigValue: async (key, value) => {
          config[key] = value;
        },
      },
      'lib/LiteRTLM': { getLiteRTLM: () => engine },
      'lib/assistantCommands': { WRITE_VERB: new RegExp(pattern, patternFlags) },
    },
  });
  return { fake, load, config, ai: load('lib/localAI') };
}

test('the instructions and a long chat fit the model', () => {
  const { buildPrompt, estimateTokens } = createLocalAI().load('lib/localPrompt');
  const long = 'नमस्ते '.repeat(60);
  const past = Array(5).fill({ question: long, answer: long });
  assert.ok(estimateTokens(buildPrompt(FLAGS, past)) + estimateTokens('क'.repeat(300)) < 1628);
});

test('a request is refused when the model made up a name, amount or payment mode', () => {
  const { groundCommand } = createLocalAI().load('lib/localPrompt');
  // [what the model wrote, what the user said, what is used, the answer before it]
  const cases = [
    ['received 200 from Ravi cash', 'Ravi ne 200 cash diye', 'received 200 from Ravi cash'],
    ['received 200 from Ravi cash', 'usne 200 cash diye', null],
    ['give credit 500 to Meena', 'Meena ko udhar do', null],
    ['received 200 from Ravi cash', 'Ravi ne 200 diye', 'received 200 from Ravi'],
    ['received 200 from Ravi upi', 'ravi paid 200 by gpay', 'received 200 from Ravi upi'],
    ['give credit 5000 to Meena', 'give meena 5,000 udhar', 'give credit 5000 to Meena'],
    ['give credit 5000 to Meena', 'meena ko 5 hazaar udhar', 'give credit 5000 to Meena'],
    ['give credit 200 to Ravi', 'give him 200 more', 'give credit 200 to Ravi', 'Ravi: ₹500'],
    ['give credit 500 to Ravi', 'give him more', null, 'Ravi: ₹500'],
    ['How much did we sell today?', 'aaj kitna bika', 'How much did we sell today?'],
    ['sales last 7 days', 'pichle hafte ki bikri', 'sales last 7 days'],
    ['price of 3D TOP', 'what is the price of bell', null],
    ['price of 3D TOP', '3d tops ka rate', 'price of 3D TOP'],
    ['delete customer Ravi', 'usko hata do', null],
  ];
  for (const [command, said, expected, answers] of cases)
    assert.equal(groundCommand(command, said, answers), expected, `${command} / ${said}`);
});

test('menu examples are kept when said, and refused when only copied from the instructions', () => {
  const { load } = createLocalAI();
  const { groundCommand } = load('lib/localPrompt');
  const options = load('lib/assistantOptions').ASSISTANT_OPTIONS.flatMap((group) => group.options);
  const lost = options.map((o) => o.example || o.insert).filter((c) => groundCommand(c, c) === null);
  const copied = options.filter((o) => o.example && groundCommand(o.example, 'please do that thing') !== null);
  assert.deepEqual(lost, []);
  assert.deepEqual(copied, []);
});

test('store requests are never shown as text while they are written', () => {
  const { readReply, visibleReply } = createLocalAI().load('lib/localPrompt');
  assert.deepEqual(readReply('<think>x</think>\n`STORE: received 1 from A.`'), {
    command: 'received 1 from A.',
    text: '',
  });
  const partial = {
    S: '',
    STO: '',
    STORE: '',
    'STORE: gi': '',
    Sure: 'Sure',
    'Hi\nSTO': 'Hi',
    'Hi\nSTORE: x': 'Hi',
    '<think>abc': '',
  };
  for (const [written, shown] of Object.entries(partial)) assert.equal(visibleReply(written), shown, written);
});

test('replies: one session per chat, retry, stop and runaway text', async (t) => {
  const { fake, ai } = createLocalAI();
  const shown = [];
  const ask = (question, options = {}) =>
    ai.localReply({
      model: ai.models[0],
      question,
      chatId: 'c',
      past: [],
      flags: FLAGS,
      onText: (text) => shown.push(text),
      ...options,
    });

  await t.test('a store request, then advice, in one session', async () => {
    fake.script = [{ text: 'STORE: How much did we sell today?' }, { text: 'Give a small gift.' }];
    assert.equal((await ask('aaj kitna bika')).command, 'How much did we sell today?');
    assert.deepEqual(shown.filter(Boolean), []);
    ai.noteAppAnswer('', '₹360');
    assert.equal((await ask('how to get more buyers')).text, 'Give a small gift.');
    assert.ok(shown.filter(Boolean).length > 3, 'words appear while they are written');
    assert.deepEqual(
      fake.log.map((x) => x.slice(0, 22)),
      ['init', 'session', 'send:aaj kitna bika|/n', 'init', 'send:App showed: ₹360|'],
    );
  });

  await t.test('a full session is replaced and the question asked again', async () => {
    fake.log.length = 0;
    fake.script = [{ error: 'context full' }, { text: 'ok now' }];
    assert.equal((await ask('again')).text, 'ok now');
    assert.deepEqual(
      fake.log.map((x) => x.slice(0, 6)),
      ['init', 'send:a', 'destro', 'init', 'sessio', 'send:a'],
    );
  });

  await t.test('stopping keeps what was written and closes the session', async () => {
    fake.script = [{ text: 'Long answer here', hangs: true }];
    const onText = (text) => text === 'Long answer here' && ai.stopLocalReply();
    assert.deepEqual(await ask('x', { onText }), { text: 'Long answer here', isStopped: true });
    assert.equal(fake.log.at(-1), 'destroy');
  });

  await t.test('endless text is cut off', async () => {
    fake.script = [{ text: 'la '.repeat(2000), hangs: true }];
    const cut = await ask('loop');
    assert.ok(cut.text.length < 2000);
    assert.equal(cut.isCut, true);
    // Not for a request for the records, nor the next short reply
    fake.script = [{ text: `STORE: price of ${'la '.repeat(2000)}`, hangs: true }, { text: 'Short.' }];
    assert.ok(!('isCut' in (await ask('loop'))));
    assert.ok(!('isCut' in (await ask('short'))));
  });

  await t.test('closing the assistant while it writes frees the memory', async () => {
    fake.log.length = 0;
    fake.script = [{ text: 'hey', hangs: true }];
    setTimeout(ai.releaseLocalAI, 60);
    assert.equal((await ask('y')).isStopped, true);
    await new Promise((done) => setTimeout(done, 20));
    assert.ok(fake.log.includes('release'));
  });

  await t.test('another chat gets its own session', async () => {
    fake.log.length = 0;
    fake.script = [{ text: 'a' }, { text: 'b' }];
    await ask('z');
    await ask('z', { chatId: 'd' });
    assert.equal(fake.log.filter((x) => x === 'session').length, 2);
  });
});

test('downloads: lost connection, pause, bad file and finish', async () => {
  const { fake, ai } = createLocalAI();
  const [model] = ai.models;
  const full = `file:///d/${model.file}`;
  const part = `${full}.part`;
  const { files } = fake;

  fake.download = async ({ to, onProgress }) => {
    files[to] = 1000;
    onProgress({ totalBytesWritten: 1000 });
    throw new Error('net');
  };
  await assert.rejects(ai.installModel(model), /^Error: The connection was l/);
  assert.equal(files[part], 1000);
  assert.equal((await ai.inventory()).partial[model.file], 1000);

  let resumedFrom;
  fake.download = ({ to, resumeFrom }) =>
    new Promise((resolve) => {
      resumedFrom = resumeFrom;
      files[to] = 2000;
      fake.cancelDownload = () => resolve(undefined);
      setTimeout(ai.pauseDownload, 10);
    });
  assert.equal(await ai.installModel(model), false);
  assert.equal(resumedFrom, '1000');
  assert.equal(files[part], 2000);

  fake.download = async ({ to }) => {
    files[to] += 50;
    return { status: 503 };
  };
  await assert.rejects(ai.installModel(model), /^Error: The download did not start/);
  assert.ok(!(part in files));

  fake.download = async ({ to }) => {
    files[to] = model.bytes;
    return { status: 200 };
  };
  await assert.rejects(ai.installModel(model), /^Error: The downloaded file /);
  fake.hash = model.digest;
  assert.equal(await ai.installModel(model), true);
  assert.equal(files[full], model.bytes);
  assert.equal((await ai.inventory()).active.name, 'Lite');
  assert.equal(ai.getDownload(), null);

  // A complete part is only checked, not downloaded again
  files[part] = model.bytes;
  delete files[full];
  fake.download = () => {
    throw new Error('should not download');
  };
  assert.equal(await ai.installModel(model), true);
});

test('Local AI is ready only while a whole model is on the phone', async () => {
  const { fake, ai } = createLocalAI();
  const [model] = ai.models;
  let changes = 0;
  ai.watchDownload(() => changes++);
  assert.equal(await ai.hasModel(), false);
  fake.files[`file:///d/${model.file}.part`] = 1000;
  assert.equal(await ai.hasModel(), false);
  fake.files[`file:///d/${model.file}`] = 1000;
  assert.equal(await ai.hasModel(), false);
  fake.files[`file:///d/${model.file}`] = model.bytes;
  assert.equal(await ai.hasModel(), true);
  await ai.deleteModel(model);
  assert.equal(changes, 1);
  assert.equal(await ai.hasModel(), false);
});

test('the model is freed in the background, after a reply that is being written', async () => {
  const { fake, ai } = createLocalAI();
  const ask = () =>
    ai.localReply({ model: ai.models[0], question: 'x', chatId: 'c', past: [], flags: FLAGS, onText: () => {} });
  const releases = () => fake.log.filter((x) => x === 'release').length;
  fake.script = [{ text: 'one' }, { text: 'two' }, { text: 'three' }];
  await ask();
  ai.setInBackground(true);
  assert.equal(releases(), 1);
  ai.setInBackground(false);

  const reply = ask();
  await new Promise((done) => setTimeout(done, 2));
  ai.setInBackground(true);
  assert.equal(releases(), 1, 'not while it writes');
  assert.deepEqual(await reply, { command: undefined, text: 'two', isStopped: false });
  assert.equal(releases(), 2);

  ai.setInBackground(false);
  assert.equal((await ask()).text, 'three');
  assert.equal(releases(), 2);
});

test('a GPU failure is answered on the CPU and remembered', async () => {
  const { fake, ai } = createLocalAI();
  const ask = () =>
    ai.localReply({ model: ai.models[0], question: 'x', chatId: 'c', past: [], flags: FLAGS, onText: () => {} });
  fake.script = [{ error: 'OpenCL device lost' }, { text: 'ok' }, { text: 'again' }];
  assert.equal((await ask()).text, 'ok');
  assert.equal(fake.backend, 'cpu');
  await ask();
  assert.equal(fake.backend, 'cpu');
  let { cpu, gpuFailed } = await ai.inventory();
  assert.deepEqual([cpu, gpuFailed], [true, true]);

  // The owner can try the GPU again
  await ai.setCpu(false);
  ({ cpu, gpuFailed } = await ai.inventory());
  assert.deepEqual([cpu, gpuFailed], [false, false]);
  fake.script = [{ text: 'fast' }];
  await ask();
  assert.equal(fake.backend, 'gpu');

  // The engine itself fell back while starting
  fake.noGpu = true;
  fake.script = [{ text: 'slow' }];
  await ask();
  assert.equal((await ai.inventory()).cpu, true);

  // Other errors do not turn the GPU off
  fake.noGpu = false;
  await ai.setCpu(false);
  fake.script = [{ error: 'bad input' }, { error: 'bad input' }];
  await assert.rejects(ask());
  assert.equal((await ai.inventory()).cpu, false);
});

test('a model that needs more memory than the phone has is not downloaded', async () => {
  const { fake, ai } = createLocalAI();
  const fitting = (memory) => {
    fake.memory = memory;
    return ai.models.filter(ai.fitsPhone).map((m) => m.name);
  };
  assert.deepEqual(fitting(3.7), []);
  assert.match(ai.localAIBlocked(), /at least 6 GB/);
  assert.deepEqual(fitting(5.6), ['Lite', 'Balanced']);
  assert.deepEqual(fitting(7.4), ['Lite', 'Balanced', 'Enhanced', 'Advanced']);
  assert.equal(ai.localAIBlocked(), null);
  // An older app build cannot tell
  assert.equal(fitting(0).length, 4);
  fake.memory = 3.7;
  await assert.rejects(ai.installModel(ai.models[0]), /does not have enough memory/);
});

test('AI settings survive damage, and are saved before they are shown', async () => {
  const { load, config } = createLocalAI();
  const settings = load('lib/aiSettings');
  const { DEFAULT_AI_SETTINGS: first, readAiSettings } = settings;
  for (const bad of [null, '', '{broken', '[]', '7', '{"model":3,"style":"loud"}'])
    assert.deepEqual(readAiSettings(bad), first, String(bad));
  await settings.changeAiSettings({ style: 'simple' });
  assert.equal(JSON.parse(config.ai_settings).style, 'simple');
  delete config.ai_settings;
  await settings.loadAiSettings();
  assert.deepEqual(settings.aiSettings.getState(), first);
});

test('a reply style changes the instructions, the length and the session', async () => {
  const { fake, load, ai } = createLocalAI();
  const { changeAiSettings } = load('lib/aiSettings');
  const ask = () =>
    ai.localReply({ model: ai.models[0], question: 'x', chatId: 'c', past: [], flags: FLAGS, onText: () => {} });
  const endless = { text: 'la '.repeat(2000), hangs: true };
  const lengths = {};
  for (const style of ['concise', 'normal', 'detailed']) {
    await changeAiSettings({ style });
    fake.script = [endless];
    lengths[style] = (await ask()).text.length;
    assert.match(
      fake.prompt,
      { concise: /one or two short/, normal: /Keep it short/, detailed: /step by step/ }[style],
    );
  }
  assert.ok(lengths.concise < lengths.normal && lengths.normal < lengths.detailed, JSON.stringify(lengths));
  fake.log.length = 0;
  fake.script = [{ text: 'a' }, { text: 'b' }, { text: 'c' }];
  await ask();
  await ask();
  await changeAiSettings({ style: 'simple' });
  await ask();
  assert.equal(fake.log.filter((x) => x === 'session').length, 2);
});

test('the best model is the biggest one that fits', () => {
  const { fake, ai } = createLocalAI();
  const best = (memory) => {
    fake.memory = memory;
    return ai.bestModel()?.name;
  };
  assert.deepEqual([0, 4, 5.5, 6.6, 7.4, 12].map(best), [
    undefined,
    undefined,
    'Balanced',
    'Enhanced',
    'Advanced',
    'Advanced',
  ]);
});

test('memory off starts fresh each time, and new shop notes reach the model', async () => {
  const { fake, load, ai } = createLocalAI();
  const { changeAiSettings } = load('lib/aiSettings');
  const sessionsFor = async (count) => {
    fake.log.length = 0;
    fake.script = Array.from({ length: count }, () => ({ text: 'ok' }));
    for (let i = 0; i < count; i++)
      await ai.localReply({
        model: ai.models[0],
        question: 'x',
        chatId: 'c',
        past: [],
        flags: FLAGS,
        onText: () => {},
      });
    return fake.log.filter((x) => x === 'session').length;
  };
  assert.equal(await sessionsFor(6), 1);
  await changeAiSettings({ localMemory: 0 });
  assert.equal(await sessionsFor(3), 3);
  await changeAiSettings({ localMemory: 3, notes: 'We open at 9' });
  assert.equal(await sessionsFor(2), 1);
  assert.match(fake.prompt, /About this shop: We open at 9/);
});
