// tools/strip-comments.mjs — A MODULE WITHOUT ITS COMMENTS, EVERY OTHER TOKEN AND EVERY LINE WHERE IT WAS.
// Used by tools/pack-edge.mjs on every file of an Edge Function's payload; proven by tests/edge-comments.mjs.
//
// A comment is found by TypeScript's own parser, never by a pattern: a `//` in a string, a template or a regular expression is
// part of that token and is never looked at. Only the space BETWEEN two tokens is rewritten, and only where it holds a comment:
//   • every line break stays, a block comment's own included, so a line number in a live error is the line in the repo, and a
//     statement that ends at a line break still does;
//   • a comment between two tokens on one line leaves one space, so the two never join;
//   • the indentation of a line of code stays.
import { createRequire } from 'node:module';
import { join } from 'node:path';

let TS = null;
/** The parser, loaded on first use: a guard that imports the packer for something else does not pay for it. A copy of this
    file with no node_modules above it (a kept release's tree, a balance candidate's) takes it from the checkout it is run in. */
function parser() {
  if (TS) return TS;
  for (const from of [import.meta.url, join(process.cwd(), 'package.json')]) {
    try { TS = createRequire(from)('typescript'); return TS; } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  }
  throw new Error('TypeScript is not installed here (npm install): the packer reads comments with its parser');
}

const BREAK = /\r\n|[\n\r\u2028\u2029]/g;
const LAST_LINE = /[^\n\r\u2028\u2029]*$/;

/** Every token of a parsed file in order, the end of the file among them: [{ from, start, end }], `from` where the space before it begins. */
export function tokensOf(src, fileName = 'x.js') {
  const ts = parser();
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, false, fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  if (sf.parseDiagnostics.length) {
    const d = sf.parseDiagnostics[0];
    throw new Error(`${fileName}:${sf.getLineAndCharacterOfPosition(d.start).line + 1}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  }
  const out = [];
  const visit = (node) => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const kids = node.getChildren(sf);
    if (kids.length) { for (const k of kids) visit(k); return; }
    if (node.kind === ts.SyntaxKind.SyntaxList) return;
    out.push({ from: node.pos, start: node.getStart(sf, false), end: node.end });
  };
  visit(sf);
  return out;
}

/** The space between two tokens, its comments gone. Space with no comment in it is returned as it is. */
function bare(gap) {
  if (!/\S/.test(gap)) return gap;
  const breaks = gap.match(BREAK);
  return breaks ? breaks.join('') + gap.match(LAST_LINE)[0].replace(/\S.*\S|\S/, '') : ' ';
}

export function stripComments(src, fileName = 'x.js') {
  let out = '';
  let at = 0;
  for (const t of tokensOf(src, fileName)) {
    if (t.from !== at) throw new Error(`${fileName}: the parser left a hole at ${at} to ${t.from}`);
    out += bare(src.slice(t.from, t.start)) + src.slice(t.start, t.end);
    at = t.end;
  }
  if (at !== src.length) throw new Error(`${fileName}: the parser stopped at ${at} of ${src.length}`);
  return out;
}
