/** Loads the app's TypeScript files in Node. Phone-only libraries are replaced by the given stubs. */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const SRC = path.join(__dirname, '..', '..', 'src');

/** `stubs` are packages by name; `replace` are app files by path inside src, such as 'lib/db'. */
function createLoader({ stubs = {}, replace = {} } = {}) {
  const cache = {};
  const load = (name) => {
    if (replace[name]) return replace[name];
    if (cache[name]) return cache[name].exports;
    const base = path.join(SRC, name);
    const file = [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')].find((f) => fs.existsSync(f));
    if (!file) throw new Error(`Test could not find src/${name}`);
    const module = (cache[name] = { exports: {} });
    const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      fileName: file,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    });
    const requireFrom = (wanted) => {
      // The stores run for real
      if (wanted.startsWith('zustand') && !stubs[wanted]) return require(wanted);
      if (!wanted.startsWith('.')) return stubs[wanted] ?? {};
      return load(path.relative(SRC, path.resolve(path.dirname(file), wanted)).replace(/\\/g, '/'));
    };
    new Function('require', 'module', 'exports', outputText)(requireFrom, module, module.exports);
    return module.exports;
  };
  return load;
}

module.exports = { createLoader, SRC };
