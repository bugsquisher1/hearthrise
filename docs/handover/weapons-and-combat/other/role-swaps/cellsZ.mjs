// Series Z: saved size at every moment of a 4 h hunt, for the retry-ladder emulation (ladder.mjs). node cellsZ.mjs -> Z.json
import { writeFileSync } from 'node:fs';
const M = ['mage', 'tank', 'healer', 'bow'], H = ['hammer', 'tank', 'healer', 'bow'];
const Z = [];
const c = (key, g, L, seats, o) => Z.push({ key, g, L, seats, seed: 11, h: 4, warm: 0.5, ...o });
c('muster60-mage-untouched', 'muster_barrows', 60, M, { bar: 'untouched' });
c('muster60-mage-prop', 'muster_barrows', 60, M, { bar: 'prop', rune: 'best' });
c('muster60-mage-full', 'muster_barrows', 60, M, { bar: 'full', rune: 'best' });
c('muster60-hammer-untouched', 'muster_barrows', 60, H, { bar: 'untouched' });
c('muster55-mage-untouched', 'muster_barrows', 55, M, { bar: 'untouched' });
c('ford46-mage-full', 'hasks_ford', 46, M, { bar: 'full', rune: 'best' });
c('warrens41-mage-full', 'coppercap_warrens', 41, M, { bar: 'full', rune: 'best' });
c('glade23-mage-full', 'mosslight_glade', 23, M, { bar: 'full', rune: 'best' });
c('wickstead14-hammer-untouched', 'wickstead', 14, H, { bar: 'untouched' });
writeFileSync('Z.json', JSON.stringify(Z)); console.log(Z.length);
