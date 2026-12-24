const a=JSON.parse(process.argv[2]);const {run}=await import('./lib5.mjs');let r;const t=Date.now();try{r=run(a);delete r.seatOf;}catch(e){r={err:String(e.stack).slice(0,600)}}
const cc=(r.tl||[]).map(o=>{let n=0,c=0;for(const k in o)if(o[k].c&&o[k].dmg){n+=o[k].n;c+=o[k].c;}return +(n/(c||1)).toFixed(2);});
if(process.env.SHORT)console.log(a.id,a.seed,r.err||[r.xp,'step',r.held,'falls',r.falls,'hits/cast',cc.join('/'),'pulled',globalThis.LABN||0,'chal',r.tl[0].challenge&&r.tl[0].challenge.c,'taken',r.extra[0].taken].join(' '),((Date.now()-t)/1000|0)+'s');
else console.log(JSON.stringify({...a,...r,cc,sec:(Date.now()-t)/1000}));
