const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createLoader, SRC } = require('./helpers/loadModule');

const { TOURS } = createLoader()('lib/tours');
const stepsOf = (id) => TOURS.find((tour) => tour.id === id).steps;
const both = [...stepsOf('search'), ...stepsOf('assistant')];

const read = (file) => fs.readFileSync(path.join(SRC, file), 'utf8');
const source = fs
  .readdirSync(SRC, { recursive: true })
  .filter((file) => /\.tsx$/.test(file))
  .map(read)
  .join('\n');

test('the Search tour has all its steps in order', () => {
  assert.deepEqual(
    stepsOf('search').map((step) => step.target),
    ['corner.search', 'search.box', 'search.categories', 'search.results', 'search.close'],
  );
});

test('the Assistant tour has all its steps in order', () => {
  assert.deepEqual(
    stepsOf('assistant').map((step) => [step.target, step.title]),
    [
      ['corner.assistant', 'Assistant button'],
      ['assistant.switch', 'Switch assistant'],
      ['assistant.questions', 'Ready questions'],
      ['assistant.box', 'Message box and @'],
      ['assistant.commands', 'All commands with /'],
      ['assistant.plus', 'The + button'],
      ['assistant.model', 'Choose who answers'],
      ['assistant.model', 'Reply style'],
      ['assistant.model', 'AI Settings'],
      ['assistant.mic', 'Mic and language'],
      ['assistant.chats', 'Past chats and New chat'],
      [undefined, 'You confirm every change'],
    ],
  );
});

test('every button in these tours is marked', () => {
  const targets = both.map((step) => step.target).filter(Boolean);
  assert.deepEqual(
    targets.filter((id) => !source.includes(`tourRef('${id}')`)),
    [],
  );
});

test('the first step is on the page, and the others are in their own window', () => {
  for (const id of ['search', 'assistant']) {
    const [button, ...inside] = stepsOf(id);
    assert.equal(button.window, undefined);
    assert.equal(button.tab, 'Home');
    for (const step of inside) assert.equal(step.window, id, step.title);
    assert.ok(source.includes(`<PageTour window="${id}" />`), id);
  }
});

test('a tour does not delete old chats or ask a question', () => {
  const chat = read('components/AssistantChat.tsx');
  assert.match(chat, /if \(!isTour\) await deleteOldChats\(/);
  assert.match(chat, /!spoken \|\| isTour\) return;/);
});

test('steps are short, without long dashes or cloud models', () => {
  for (const { title, text } of both) {
    assert.ok(title.length <= 30, title);
    assert.doesNotMatch(title + text, /[\u2013\u2014]|cloud/i);
  }
});
