const {run}=await import('./lib3.mjs');
const a=JSON.parse(process.argv[2]);const r=run(a);const h=a.h||2;
console.log(a.g,a.seats.join('/'),'xp/h',Math.round(r.xp/h/ (a.seats.length)),'net',Math.round(r.net/h),'held',r.held,'falls',r.falls);
r.tl.forEach((t,i)=>console.log(' ',a.seats[i],Object.entries(t).filter(([k,x])=>k!=='basic'&&k!=='food').map(([k,x])=>`${k}:${x.c||x.n}${x.dmg?' d'+x.dmg:''}${x.heal?' h'+x.heal:''}${x.sh?' s'+x.sh:''}${x.st?' st'+x.st:''}`).join(' | ')));
