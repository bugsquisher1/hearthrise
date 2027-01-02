// ════════════════════════════════════════════════════════════════════════
// tools/lib/edits-installed-text.mjs — DOES A MIGRATION EDIT A FUNCTION THE DATABASE ALREADY HOLDS? (code verdict 2026-12-31, repair 3)
//
// Pure: a migration's text in, the reason or '' out. The reader behind PATCH-6 (tests/patch-chain-guard.mjs, which plants every shape).
//
// THE RULE. What a migration RUNS is its own statements, its do-blocks and the helpers it makes. If any of that reads installed text and any
// of that executes text it built, the file edits a function, however many blocks, helpers or tables the text went through on the way. A
// function the file leaves in the database counts too: when it reads installed text, or when it executes what it is handed.
// Writing to pg_proc is an edit by itself.
//
// WHAT STAYS LEGAL. A self-check that reads a body. `execute` of plain words. `execute` of one statement that begins with a verb that cannot
// make a function (SAFE), with no second statement in it.
// ════════════════════════════════════════════════════════════════════════

/** One pass over SQL: comments gone, strings kept, and `code`, the same length, with every string's inside blanked. A dollar body is code, read on its own: a piece of a function in one may hold half a string. */
export function lex(sql) {
  let text = '', code = '';
  const put = (s, c = s) => { text += s; code += c; };
  for (let i = 0; i < sql.length;) {
    const two = sql.slice(i, i + 2);
    if (two === '--') { while (i < sql.length && sql[i] !== '\n') i++; put(' '); continue; }
    if (two === '/*') {
      let deep = 1; i += 2;
      while (i < sql.length && deep) {
        const t = sql.slice(i, i + 2);
        if (t === '/*') { deep++; i += 2; } else if (t === '*/') { deep--; i += 2; } else i++;
      }
      put(' '); continue;
    }
    if (sql[i] === "'") {
      const esc = /(^|[^\w])e$/i.test(sql.slice(Math.max(0, i - 2), i));
      let j = i + 1;
      for (; j < sql.length; j++) {
        if (esc && sql[j] === '\\') { j++; continue; }
        if (sql[j] !== "'") continue;
        if (sql[j + 1] === "'") { j++; continue; }
        break;
      }
      const s = sql.slice(i, j + 1);
      put(s, "'" + ' '.repeat(Math.max(0, s.length - 2)) + (s.length > 1 ? "'" : '')); i = j + 1; continue;
    }
    const d = sql[i] === '$' && !/\w/.test(sql[i - 1] || '') ? /^\$(?:[a-z_]\w*)?\$/i.exec(sql.slice(i, i + 64)) : null, end = d ? sql.indexOf(d[0], i + d[0].length) : -1;
    if (end > 0) { const inside = lex(sql.slice(i + d[0].length, end)); put(d[0]); put(inside.text, inside.code); put(d[0]); i = end + d[0].length; continue; }
    put(sql[i]); i++;
  }
  return { text, code };
}

const READS = /\bpg_get_function(?:def|_sqlbody)\b|\bprosrc\b|\bprosqlbody\b|\broutine_definition\b/i;
const SAFE = /^(?:grant|revoke|alter\s+(?:table|index|sequence|view|type|role|default|publication|policy)|comment|create\s+(?:unique\s+)?(?:index|table|temp|policy|trigger|type|sequence|role)|drop|truncate|analyze|vacuum|lock|insert|delete|select|with|set|update|refresh|cluster|reindex)\b/i;

/** Pieces of a name put back together: 'pg_get_function'||'def(' is pg_get_functiondef( . */
const joined = (s) => s.replace(/'\s*\|\|\s*'/g, '');

/** Does it execute text it built? */
function builds({ text, code }) {
  for (const m of code.matchAll(/\bexecute\b(?!\s+(?:on|function|procedure|privilege)\b)/gi)) {
    if (/\b(?:grant|revoke)\s+(?:[\w\s,]*,\s*)?$/i.test(code.slice(Math.max(0, m.index - 80), m.index))) continue;
    const from = m.index + m[0].length;
    let end = from, deep = 0;
    for (; end < code.length; end++) {
      const c = code[end];
      if (c === '(') deep++;
      else if (c === ')') { if (!deep) break; deep--; } else if (c === ';' && !deep) break;
    }
    const words = code.slice(from, end), said = text.slice(from, end).replace(/^[\s(]*/, '');
    /* plain words, and nothing joined on */
    if (/^\s*\(*\s*'\s*'\s*\)*\s*(?:$|into\b|using\b)/i.test(words)) continue;
    /* the same in dollar quotes; what those words execute is looked at in its own turn */
    const d = /^\s*\(*\s*(\$\w*\$)/.exec(code.slice(from)), shut = d ? code.indexOf(d[1], from + d[0].length) : -1;
    if (shut > 0 && /^\s*\)*\s*(?:;|into\b|using\b)/i.test(code.slice(shut + d[1].length))) continue;
    const first = /^(?:format\s*\(\s*)?(?:e?'|\$\w*\$)\s*([\s\S]*)/i.exec(said);
    const second = (said.match(/'(?:[^']|'')*'/g) || []).some((l) => l.includes(';')) || /\bchr\s*\(/i.test(words); // a second statement, or a sign spelled by number
    if (first && SAFE.test(first[1]) && !second) continue;
    return true;
  }
  return false;
}

/** The file taken apart: what runs when it is applied, and the body of each function it leaves behind. */
export function parts(sqlText) {
  let { text } = lex(String(sqlText).replace(/\r/g, ''));
  /* a do-block or a body in single quotes is the same code: its quotes are opened first */
  text = text.replace(/\b(do(?:\s+language\s+\w+)?|as)\s*(?:'((?:[^']|'')*)'|e'((?:[^'\\]|\\[\s\S]|'')*)')/gi, (all, word, plain, escaped) => {
    const body = plain ?? escaped.replace(/\\n/g, '\n').replace(/\\([\s\S])/g, '$1');
    return /;|\bselect\b/i.test(body) ? `${word} $unquoted$${lex(body.replace(/''/g, "'")).text}$unquoted$` : all;
  });
  /* looked for in the code, so words inside a string that happen to make a function are not taken for one */
  const { code } = lex(text), kept = [];
  let now = '', at = 0;
  let past = 0;
  for (const m of code.matchAll(/\bdo(?:\s+language\s+\w+)?\s*(\$\w*\$)|\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\s+("?\w+"?(?:\."?\w+"?)?)\s*\(/gi)) {
    if (m.index < past) continue;
    /* a do-block runs whole, the functions it writes about included */
    if (m[1]) { const end = code.indexOf(m[1], m.index + m[0].length); past = end < 0 ? past : end + m[1].length; continue; }
    if (/^"?pg_temp/i.test(m[2])) continue;
    const q = /^[^;$]*?\bas\s+(\$\w*\$)/i.exec(code.slice(m.index)); // its own header only: a mention has no body
    if (!q) continue;
    const from = m.index + q.index + q[0].length, to = text.indexOf(q[1], from);
    if (to < 0) continue;
    kept.push({ name: m[2].replace(/"/g, '').replace(/^public\./i, '').toLowerCase(), body: text.slice(from, to) });
    now += text.slice(at, m.index);
    at = past = to + q[1].length;
  }
  return { now: now + text.slice(at), kept };
}

/** Why the file is an edit, or ''. */
export function editsInstalledText(sqlText) {
  const { now, kept } = parts(sqlText), run = lex(joined(now));
  if (/\b(?:update|insert\s+into|delete\s+from|merge\s+into)\s+(?:only\s+)?(?:pg_catalog\.)?pg_proc\b/i.test(run.text)) return 'it writes to pg_proc';
  const makes = builds(run), runner = kept.find((k) => builds(lex(joined(k.body)))), reader = kept.find((k) => READS.test(joined(k.body)));
  if (READS.test(run.text) && makes) return 'it reads installed text and executes text it built';
  if (READS.test(run.text) && runner) return `it reads installed text, and ${runner.name}, which it makes, executes what it is handed`;
  if (reader && (makes || runner)) return `${reader.name}, which it makes, reads installed text, and it executes text it built`;
  return '';
}
