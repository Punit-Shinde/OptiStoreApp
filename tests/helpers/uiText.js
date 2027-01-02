/** Finds the text people see in the app, with {} in place of each value. Used to check that all of it has Hinglish. */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const SRC = path.join(__dirname, '../../src');
// Bills, messages to customers and sample data stay in English. So do the terms, the AI prompt and the test tools.
const SKIP_FILES =
  /styles|devTools|TestingPage|i18n|hinglish|localPrompt|terms\.ts|modelSampleData|messaging|printerEngine|shareSummary|taxEngine|scannerEngine|IconifyIcon|[\\/]db\.ts|GradientRing|useReceipt/;
const SKIP_PROPS =
  /^(style|icon|key|testID|keyboardType|autoCapitalize|accessibility.*|variant|size|contentContainerStyle|keywords|id|type|insert|expertise|tabs|question|category|tab|kind|event|mimeType|dialogTitle|className|role|name|d|url|file|status|mode|gstin|heading|rows|tradeName|sellerTradeName|customerName|notes|source|textContentType|autoComplete|supplierName|unit)$/;
const SKIP_CALLS =
  /^(console\.|require|logAudit|getConfig|setConfig|recordSync|buildSummary|shareText|Share\.|test|RegExp|new RegExp|includes|setActiveTab|onNavigateTab|navigate)|\.(runAsync|getAllAsync|getFirstAsync|execAsync|includes|startsWith|endsWith|match|test|replace|split|join|toLocale\w+|indexOf|localeCompare|fetch)$/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const full = path.join(dir, f.name);
    return f.isDirectory() ? files(full) : /\.tsx?$/.test(f.name) && !SKIP_FILES.test(full) ? [full] : [];
  });
}

function isSkipped(node) {
  for (let n = node, p = node.parent; p; n = p, p = p.parent) {
    if (ts.isImportDeclaration(p) || ts.isTypeNode(p) || ts.isCaseClause(p) || ts.isElementAccessExpression(p))
      return true;
    if (ts.isBinaryExpression(p) && /^(===|!==)$/.test(p.operatorToken.getText())) return true;
    if ((ts.isJsxAttribute(p) || ts.isPropertyAssignment(p)) && SKIP_PROPS.test(p.name.getText())) return true;
    if (ts.isPropertyAssignment(p) && p.name === n) return true;
    if (ts.isCallExpression(p) && SKIP_CALLS.test(p.expression.getText())) return true;
    if (ts.isJsxElement(p) || ts.isBlock(p)) return false;
  }
  return false;
}

/** JSX drops line breaks and the spaces around them */
const jsxText = (text) =>
  text
    .split('\n')
    .map((line, i, all) => {
      let part = line;
      if (i > 0) part = part.replace(/^\s+/, '');
      if (i < all.length - 1) part = part.replace(/\s+$/, '');
      return part;
    })
    .filter(Boolean)
    .join(' ')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

function flat(node) {
  if (ts.isParenthesizedExpression(node)) return flat(node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map((x) => `{}${x.literal.text}`).join('');
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return flat(node.left) + flat(node.right);
  }
  return '{}';
}

function collect() {
  const found = new Map();
  for (const file of files(SRC)) {
    const source = ts.createSourceFile(
      file,
      fs.readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const add = (node, text, sure) => {
      for (const line of text.split('\n')) {
        const key = line.trim();
        const words = key.replace(/\{\}/g, ' ');
        if (!/[A-Za-z]{2}/.test(words) || isSkipped(node)) continue;
        if (!sure && !/[A-Za-z]\S* \S/.test(words.trim()) && !/^[A-Z][a-z]{2}/.test(words.trim())) continue;
        if (
          /^(SELECT|COALESCE\(SUM|INSERT|UPDATE|DELETE|lucide:|bitcoin|M\d|rgb|[a-z_]+ = |\(salary|Bearer|Content-)|\(\?:|\/resolve\/|media\/|base64|upi:|documentDirectory|useAppStore must|https?:|IN \(|\.db$|litertlm/.test(
            key,
          )
        )
          continue;
        if (!found.has(key))
          found.set(
            key,
            `${path.relative(SRC, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
          );
      }
    };
    const visit = (node) => {
      if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
        const parts = node.children.map((c) =>
          ts.isJsxText(c)
            ? jsxText(c.text)
            : ts.isJsxExpression(c)
              ? c.expression
                ? flat(c.expression)
                : ''
              : '\u0000',
        );
        if (node.children.some((c) => ts.isJsxText(c) && c.text.trim())) {
          for (const text of parts.join('').split('\u0000')) add(node, text, true);
        }
        node.children.forEach((c) => !ts.isJsxText(c) && visit(c));
        if (ts.isJsxElement(node)) visit(node.openingElement);
        return;
      }
      const isPlus = ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;
      if (isPlus && /['"`]/.test(node.getText())) {
        add(node, flat(node));
        const inner = (n) => {
          if (ts.isBinaryExpression(n)) return [n.left, n.right].forEach(inner);
          if (ts.isTemplateExpression(n)) return n.templateSpans.forEach((x) => visit(x.expression));
          if (!ts.isStringLiteral(n) && !ts.isNoSubstitutionTemplateLiteral(n)) visit(n);
        };
        inner(node);
        return;
      }
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node, node.text);
      if (ts.isTemplateExpression(node)) add(node, flat(node));
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

module.exports = { collect };
