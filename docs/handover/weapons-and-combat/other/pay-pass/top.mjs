import {DANGER_GROUNDS as D} from './lib.mjs';import fs from 'fs';
const R=fs.readFileSync('out/spread.jsonl','utf8').trim().split('\n').map(JSON.parse);
for(const [g,L] of [['mosslight_glade',22],['coppercap_warrens',41],['muster_barrows',60],['krells_hold',87]]){const d=D[g];console.log(g,'ref',d.refStep,'top',d.topStep,'refLevel',d.refLevel,'held:',['weak','melee','mage','il20','il40','best'].map(n=>{const a=R.filter(r=>r.g===g&&r.name===n);return n+' '+(a.reduce((x,r)=>x+r.step,0)/a.length).toFixed(0)}).join(', '))}
