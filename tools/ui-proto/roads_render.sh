#!/bin/sh
# renders every R-roads state at 1920x1080 and 2560x1440 (shots/R-roads-<state>-<w>.png)
cd /home/user/hearthrise
node tools/ui-proto/roads_data.mjs >/dev/null && python3 tools/ui-proto/roads_art.py 2>/dev/null >/dev/null && python3 tools/ui-proto/roads_page.py >/dev/null || exit 1
for s in ${@:-early advanced taken brannoc}; do
  node /home/user/scripts/render-as.mjs /home/user/hearthrise/docs/design/ui-overhaul/R-roads-$s.html 1920 1080 R-roads-$s-1920 >/dev/null &
  node /home/user/scripts/render-as.mjs /home/user/hearthrise/docs/design/ui-overhaul/R-roads-$s.html 2560 1440 R-roads-$s-2560 >/dev/null &
done
wait
