// after the merge: node lay-ability-lines.mjs <repo> : writes docs/design/new-ability-lines.json into the three ability.js files
import fs from 'node:fs';
const R=process.argv[2],J=JSON.parse(fs.readFileSync(R+'/docs/design/new-ability-lines.json','utf8'));
['','pt-BR/','pl-PL/'].forEach((d,i)=>{const p=R+'/src/data/text/'+d+'ability.js';let s=fs.readFileSync(p,'utf8');const nl=s.includes('\r\n')?'\r\n':'\n';const at=s.lastIndexOf('}');
const rows=Object.entries(J).filter(([k])=>!s.includes('  does_'+k+':')).map(([k,v])=>"  does_"+k+": '"+v[i].replace(/'/g,"\\'")+"',").join(nl);
fs.writeFileSync(p,s.slice(0,at)+rows+nl+s.slice(at));});
