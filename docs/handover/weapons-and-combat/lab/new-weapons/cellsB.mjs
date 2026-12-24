import {writeFileSync} from 'fs';
const G=[['coppercap_warrens',41],['muster_barrows',60],['the_tanyards',100]];const c=[];
for(const [g,L] of G)for(const x of ['hammer','sword','axes','mage']){const s=x==='mage'?['tank','bow','mage','healer']:['tank',x,'bow','healer'];const b={g,L,seats:s,bar:'full',rune:'best',h:2,risk:'bold'};
 const all=[...FULL_()];function FULL_(){return []}
 c.push({id:`${g}/${x}|base`,...b},{id:`${g}/${x}|all`,...b,fresh:true,...(x==='hammer'?{fam:{1:'hammer2'}}:{})},{id:`${g}/${x}|nomend`,...b,drop:{0:['mend'],1:['mend'],2:['mend'],3:['mend']}});}
writeFileSync('B.json',JSON.stringify(c));console.log(c.length);
