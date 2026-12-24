#!/bin/bash
# every open ground's pay on /tmp/d42, early grounds first, one file a seed (resumes)
export PATH=/opt/node24/bin:$PATH; echo 4 > /proc/self/autogroup; cd /tmp/d42; rm -f /tmp/ev/gp42.done
for G in millrace_sewer,meadowbrook_thicket,wickstead,mosslight_glade mill_cellar,quickthorn_maze,bellstone_cut,coppercap_warrens,greenfire_smelter,hasks_ford the_icehouse,the_slake,muster_barrows,pyre_field,krells_hold,ash_gardens the_tanyards,lime_kilns,sallow_moss,charwood,cobalt_delvings,gallowgate; do
  for S in 0 1; do node tools/balance-program/redesign/ground-pay.mjs --measure /tmp/ev/gp42-s$S.json --grounds $G --workers 3 --seed $S >> /tmp/ev/gp42.log 2>&1; echo "$G seed $S rc $? $(date -u +%H:%M)" >> /tmp/ev/gp42.done; done
done
echo all >> /tmp/ev/gp42.done
