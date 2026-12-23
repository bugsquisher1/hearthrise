/* PROTOTYPE DATA for the Welcome Back examples, put inside the approved Hunt Report's own script by make.py.
   Items, Traits: src/data/items.js, gear-steps.js. XP lost: core/action-rules.js levelDeathLoss at Level 17 (694,838 total XP), 6%. */
Object.assign(IT,{
 ihelm:P('pixel/items/iron_helm','Iron Helm','Helmet',{defB:7,rangeAtkB:-2,magicAtkB:-4},20,10,150),
 iboots:P('pixel/items/iron_boots','Iron Boots','Boots',{defB:5,rangeAtkB:-1,magicAtkB:-2},20,10,105),
 ibelt:P('pixel/items/iron_belt','Iron Belt','Belt',{defB:5,rangeAtkB:-1,magicAtkB:-2},20,10,110),
 shelm:P('pixel/items/studded_helmet','Studded Leather Hood','Helmet',{defB:4,rangeAtkB:4,magicAtkB:-1},20,10,110),
 stboots:P('pixel/items/studded_boots','Studded Leather Boots','Boots',{defB:3,rangeAtkB:2,magicAtkB:-1},20,10,75),
 ahat:P('pixel/items/adept_helmet','Adept Hat','Helmet',{defB:2,atkB:-2,rangeAtkB:-1,magicAtkB:4,magicStrB:1},20,10,110),
 adboots:P('pixel/items/adept_boots','Adept Slippers','Boots',{defB:1,atkB:-1,rangeAtkB:-1,magicAtkB:3,magicStrB:1},20,10,75)});
TR.last=['Last Light I','Deals 1.5% more damage while the party\u2019s healer is below 50% mana.','Healer below 50% mana'];
const R1={it:'iboots',tr:['last'],r:'rare',by:'Aldric',at:'Mosslight Glade',dp:6,b:'aldric',h:{aldric:['bboots'],brannoc:['iboots'],maela:['adboots'],tamsin:['stboots']}};
const MLOOT=[['ihelm',1,['up',0,'bhelm']],['ibelt',2,1],['shelm',1,['up',3,'lhood']],['ahat',1,1],['stboots',2,1]];
EX.push(['return','Still Hunting',{name:'Mosslight Glade',live:1,back:1,el:270,away:235,xp:601200,kills:1986,gold:33100,sup:6480,stam:330,depth:7,end:'',purse:0,seals:[R1],loot:MLOOT,hl:[],
  tasks:[['Rat King','4,700 gp']],party:[H('aldric',[16,17,.58],[['Melee',16,18],['Defense',12,13]],312400,0,14900),H('brannoc',[16,17,.55],[['Defense',17,19],['Melee',13,14]],118200,0,241600),H('maela',[16,17,.52],[['Magic',16,18]],40300,228800,6100),H('tamsin',[16,17,.61],[['Ranged',16,18]],287900,0,8200)]}],
 ['ended','Hunt Ended',{name:'Mosslight Glade',back:1,el:462,away:600,xp:1027000,kills:3394,gold:56600,sup:11080,stam:0,depth:5,end:'Out of Stamina',purse:0,seals:[],loot:MLOOT,hl:[],
  tasks:[['Rat King','4,700 gp']],party:[H('aldric',[16,18,.22],[['Melee',16,19],['Defense',12,14]],534000,0,25500),H('brannoc',[16,17,.04],[['Defense',17,19],['Melee',13,14]],98100,0,203400,{d:{by:'Walking Vine',at:6,xp:41690,bl:0,lost:.36,risk:['Bold','Steady']}}),H('maela',[16,18,.18],[['Magic',16,19]],68900,391100,10400),H('tamsin',[16,18,.27],[['Ranged',16,19]],492100,0,14000)]}]);
