import {writeFileSync} from 'fs';const A=JSON.parse((await import('fs')).readFileSync('jobsA.json','utf8'));
const o=A.filter(j=>j.build===0&&j.bar==='def').map(j=>{const {build,...r}=j;return {...r,k:'V'+j.k,vary:true,h:0.6,seed:j.seed+9000};});writeFileSync('jobsV.json',JSON.stringify(o));console.log(o.length);
