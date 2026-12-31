/**
 * Keeps styling in src/styles/global.ts. Counts inline styles, local StyleSheets and typed-in
 * colours in every other file, and fails when a file has more than style-baseline.json allows.
 * After removing some, run `npm run check:styles -- --update` to lower the allowance.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BASELINE = path.join(__dirname, 'style-baseline.json');

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });

/** Counts `{` objects written directly inside style={...} */
function countInline(code) {
  let count = 0;
  const re = /\b\w*[sS]tyle=\{/g;
  while (re.exec(code)) {
    let depth = 1;
    let objectAt = 0;
    for (let i = re.lastIndex; i < code.length && depth > 0; i++) {
      if (code[i] === '{') {
        depth++;
        if (!objectAt) {
          objectAt = depth;
          // `${` inside a template is not an object
          if (code[i - 1] !== '$') count++;
        }
      } else if (code[i] === '}') {
        if (depth === objectAt) objectAt = 0;
        depth--;
      }
    }
  }
  return count;
}

const found = {};
for (const file of [...walk(path.join(ROOT, 'src')), path.join(ROOT, 'App.tsx')]) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (rel.startsWith('src/styles/')) continue;
  let code = fs.readFileSync(file, 'utf8');
  // Google's own logo colours
  if (rel.endsWith('IconifyIcon.tsx')) code = code.replace(/fill="#(4285F4|34A853|FBBC05|EA4335)"/g, '');
  const counts = {
    inline: countInline(code),
    sheets: (code.match(/StyleSheet\.create\(/g) || []).length,
    colours: (code.match(/['"]#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})['"]|['"]rgba?\(/g) || []).length,
  };
  if (counts.inline || counts.sheets || counts.colours) found[rel] = counts;
}

const total = (k) => Object.values(found).reduce((n, f) => n + f[k], 0);
const summary = `inline styles ${total('inline')}, local style sheets ${total('sheets')}, typed-in colours ${total('colours')}`;
const allowed = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
const worse = Object.entries(found).flatMap(([file, counts]) =>
  Object.keys(counts)
    .filter((k) => counts[k] > (allowed[file]?.[k] ?? 0))
    .map((k) => `  ${file}: ${k} ${counts[k]}, allowed ${allowed[file]?.[k] ?? 0}`),
);

if (process.argv.includes('--update')) {
  fs.writeFileSync(BASELINE, JSON.stringify(found, null, 2) + '\n');
  console.log(`Saved. ${summary}`);
} else if (worse.length) {
  console.error(`New styling outside src/styles/global.ts:\n${worse.join('\n')}`);
  process.exit(1);
} else {
  console.log(`OK, nothing new. Still to move: ${summary}`);
}
