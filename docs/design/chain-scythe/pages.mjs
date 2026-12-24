import {createRequire} from 'node:module';const {chromium}=createRequire('R:/the game/the game/package.json')('playwright');
const S='./';const b=await chromium.launch();
for(const [p,n] of [['p1','1-reap-in-a-hunt'],['p2','2-three-looks'],['p3','3-item-icons']]){const g=await b.newPage({viewport:{width:1200,height:600}});await g.goto('file:///'+S+'concept/'+p+'.html');await g.screenshot({path:S+'chain-scythe-'+n+'.png',fullPage:true})}await b.close();
