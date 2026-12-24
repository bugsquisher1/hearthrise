// after the merge: node docs/design/lay-ability-lines.mjs : writes new-ability-lines.mjs into the three src/data/text ability.js files (does_, hint_)
import fs from 'node:fs';
import { EN, PT, PL } from './new-ability-lines.mjs';
const q = (s) => "'" + s.replace(/'/g, "\\'") + "'";
for (const [d, rows] of [['', EN], ['pt-BR/', PT], ['pl-PL/', PL]]) {
  const p = 'src/data/text/' + d + 'ability.js', s = fs.readFileSync(p, 'utf8'), nl = s.includes('\r\n') ? '\r\n' : '\n', at = s.lastIndexOf('}');
  const out = Object.entries(rows).filter(([k]) => !s.includes('  does_' + k + ':')).flatMap(([k, [does, hint]]) => ['  does_' + k + ': ' + q(does) + ','].concat(hint ? ['  hint_' + k + ': ' + q(hint) + ','] : []));
  fs.writeFileSync(p, s.slice(0, at) + out.join(nl) + nl + s.slice(at));
}
