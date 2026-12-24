import json,sys
G=[('coppercap_warrens',41),('muster_barrows',60),('pyre_field',80),('wyvern_roost',140)]
FAM={'tank':'tank','hammer':'hammer_f','bow':'bow_f','healer':'healer_f','mage':'mage','javelin':'javelin','sword':'sword_f','axes':'axes','crossbow':'xbow_f'}
def line(id,g,L,seats,seed=1,h=1,risk='steady',tree='/home/user/j7',**kw):
    o={'id':f'{g}|{id}','g':g,'L':L,'seats':seats,'bar':'full','rune':'best','tal':'none','h':h,'fresh':True,'risk':risk,'fam':{str(i):FAM[s] for i,s in enumerate(seats)},'seed':seed,**kw}
    return f"FX=1 TREE={tree} node one5.mjs '"+json.dumps(o)+"'"
