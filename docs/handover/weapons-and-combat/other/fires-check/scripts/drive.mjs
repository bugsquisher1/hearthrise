// node drive.mjs jobs.json out.jsonl [workers]
import {spawn} from 'child_process';import {readFileSync,appendFileSync,existsSync} from 'fs';import {createInterface} from 'readline';
const [,,jf,of,wn]=process.argv;const done=new Set(existsSync(of)?readFileSync(of,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(o=>!o.err).map(o=>o.k):[]);
const jobs=JSON.parse(readFileSync(jf,'utf8')).filter(j=>!done.has(j.k));let i=0,n=0;const t0=Date.now();console.log(jobs.length,'jobs');
for(let w=0;w<Number(wn||4);w++){const c=spawn(process.execPath,[new URL('./fires.mjs',import.meta.url).pathname,'--worker'],{stdio:['pipe','pipe','inherit'],env:process.env});
 const next=()=>{if(i<jobs.length)c.stdin.write(JSON.stringify(jobs[i++])+'\n');else c.stdin.end();};
 createInterface({input:c.stdout}).on('line',l=>{appendFileSync(of,l+'\n');n++;if(n%40===0)console.log(n,'/',jobs.length,Math.round((Date.now()-t0)/1000)+'s');next();});next();}
