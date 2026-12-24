// node pool.mjs <out.jsonl> <cells.json> <seeds> <parallel> [budgetSec]: one hunt a process, paired seeds, resumes by id+seed
import {spawn} from 'child_process';import {appendFileSync,existsSync,readFileSync} from 'fs';
const [,,out,cellsF,seeds='3',par='4',budget='570']=process.argv;const cells=JSON.parse(readFileSync(cellsF));const t0=Date.now();
const done=new Set(existsSync(out)?readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(l=>{const r=JSON.parse(l);return r.err?'':r.id+'#'+r.seed}):[]);
const jobs=[];for(let s=1;s<=+seeds;s++)for(const c of cells)if(!done.has(c.id+'#'+s))jobs.push({...c,seed:s});console.log('todo',jobs.length);
const one=()=>{if((Date.now()-t0)/1000>+budget)return;const j=jobs.shift();if(!j)return;const p=spawn('node',['one3.mjs',JSON.stringify(j)],{env:process.env});let o='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>o+=d);p.on('close',()=>{const l=o.trim().split('\n').pop();if(l[0]==='{')appendFileSync(out,l+'\n');else console.log('BAD',j.id,o.slice(0,300));one()})};
for(let i=0;i<+par;i++)one();process.on('exit',()=>console.log('left',jobs.length,'sec',((Date.now()-t0)/1000)|0));
