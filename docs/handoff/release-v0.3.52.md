# v0.3.52: where it stands (December 26, 12:25 AM Central)

One release, about noon Central on December 26, then a couple of quiet days with fixes only. Tyler said yes to it going live. Steps: `going-live.md`. Discord post: `discord-post.md`; what to cut if a part is left out: `discord-extra-lines.md`. The files are not finished until the FINAL hash is written in.

## Versions
- NOON: the tip of `claude/project-thread-s0advw`. Engine hr-accrue `a3053725f32ed43cb4b7c8bea60f981cf79c05fe493fc5fee5ab0a065291a3b0`. Security read it up to `a521c7ac8a`: GO.
- SAFE (emergency only): `118a03e9fa`, engine `a1a8ad42df8f8e2da5fabe4475c807cf292584402ca048680bbb479925738f52`.
- Live: v0.3.50, `756a7de5ab`.

## Joined after a521c7ac8a, security has not read these
- Open all caches in one window, `7ed6bd779c`. SECURITY WANTS ITS FIX FIRST: `37cdc147c3`, below.
- Stronger melee hits, `4ed8cb81e1` and `7c7040bd82` (Tyler: yes).
- Book pages that fit the new monsters and four repaired tests, `035ba545c7`.
The short guards are green on this tip. Not run on it: world-assets, the world and town tests, the page tests of caches and melee, the full window-rules.

## Waits to join
1. `37cdc147c377561313f7ebd2ef5bf2abd09ca4a6` (claude/quicker-caches-179826067527278): the cache window's fix. Must be in, or take the window out.
2. `8d351ae0db` (claude/project-thread-ommmt6): tests/book-iron.mjs only, marked WIP. Check: `node tests/book-iron.mjs --mutate "--only=BK-1 a page"`.
3. Seven redrawn grounds, one page-only commit each, no hashes yet: Quickthorn Maze, Bellstone Cut, Coppercap Warrens, Greenfire Smelter, Hask's Ford, the Icehouse, Slake. Cutoff was 7 AM, 0.4 MB each.
4. No hashes yet: the town's hitch fix, the bright night glow on your own hero off by default (stays as "Stronger Hero Outlines" in Settings), the skill window and swap fixes, the boss win screen with a "don't show boss kill reports" switch.
5. Last, only if tested: bosses facing the camera. It changes the engine, so it needs a security GO and a new line in the engine size record (1,922,992 bytes, exactly at its limit).
6. The tutorial: only with Tyler's yes.
Anything that isn't ready stays out with its What's New and Discord lines. The rest ships.

## Still to write
- What's New, three languages: "Melee hits land harder: a sword arc, sparks and a push you can see, the tank's most of all."
- Discord: "- you can open all your caches in one go now" (the post is at 1,965 of 2,000 characters).

## Red or not read yet
- perf-budget: coming back to the new town, worst frames 179 and 121 ms (limit 100).
- lineup-v4 on this engine: measured, not judged. A full run judges it.
- early-iron's fault EI-9: not seen caught yet.
- 12-machine run 51898013097 (859dd0c2f5) and SAFE's full run 51897392224: ending about 11:50 PM to 12:30 AM, not read.

## Room
46.52 MB of 50. The first download has about 850 bytes left, so new art data must load late.

## Next steps
1. Join 37cdc147c3 and 8d351ae0db. Then `module-preload --write`, `ci-shape --write`, `node tools/balance-program/graph.mjs --write`, and the guards.
2. Read the two runs above.
3. Join what else is finished, one part at a time.
4. Security compares the final hash.
5. 12-machine check: lane-tests.yml on this branch, `before_release=yes`, `base=release/v0.3.50`, about 65 minutes. Beside it one full run on `release/v0.3.52`, 70 to 90 minutes. Hash by about 8 AM Central for noon; engine and server parts closed at 5 AM.
6. Write the FINAL hash into going-live.md and follow it.

## Never
- `2625-javelin-outfits` after 2971 is live, `2027-02-25-character-wipe.sql`, or live's old engine after 2934.
- Leave out until Tyler has read the privacy text: player source tracking `d451e9f6e0` and the beta record. Also not to join: `8c00a53dad`.
- The new moves never ship without `94becfc8ed` (it is in).
- False reds in the 12-machine check: `guards-for --selftest`, `release-proven --touched`, `verdict-cache --selftest`.
