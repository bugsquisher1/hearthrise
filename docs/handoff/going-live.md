# v0.3.52, how it goes live (December 26, about noon Central). One release, v0.3.51 is inside it.

DRAFT until "Ship one release a day" sends the final hash (about 7 AM Central). The [FINAL] hashes below change then.
Tyler said yes: update the server in two steps, delete v0.3.50's safety copy once a fresh one is made.

SAFE version: 118a03e9fa (bbe33c2d0e plus one test). Its engine: hr-accrue a1a8ad42df8f8e2da5fabe4475c807cf292584402ca048680bbb479925738f52
FINAL version: [FINAL] not set yet. Its engine without the tutorial: hr-accrue [FINAL] a3053725f32ed43cb4b7c8bea60f981cf79c05fe493fc5fee5ab0a065291a3b0
Pack the engine yourself from the final hash and check it matches. bug-digest and bug-report-bridge are the same as live: no deploy.

SAFE is for a real emergency only: it lacks everything new players will be told about. Both versions played clean: the weakest real party had no deaths in 32 ten-hour hunts at Depth 25 on SAFE's engine, and none in 32 on FINAL's, the same as live. Keep the time between step 1's engine and step 3's short anyway.

THE GAME STAYS UP. Played on Bold at Depth 25:
- live's engine to SAFE, mid-hunt: 48 hours, two grounds, no deaths, kills within 2.2%.
- FINAL and SAFE mid-hunt, both ways, taking turns every 90 seconds too, with Shield Throw, Hammerfall and Updraft in use: two grounds, 12 hours, no deaths, nothing stopped, kills within 3%.
Test parties on a test machine, not a live deploy.

## Check first (read only, player bars)
Any saved slot with enemies_in_aoe and an op of lt, lte, eq or ne on a food, drink or heal: it would now count every monster in range, so that hero could stop healing. 0 of 36 on December 25. Any: tell the coordinator before the engine.
Make the fresh safety copy, check it opens, then delete v0.3.50's.

## Step 1: the SAFE engine
a. Full run green on the FINAL version (release/v0.3.52). SAFE's own run is 51891152351 on bbe33c2d0e: every job green except db-replay-4, a test fault fixed in 118a03e9fa.
b. Apply, one file a time: 2822, 2823, 2824, 2830, 2831, 2833, 2835, 2836, 2860, 2865.
c. Deploy SAFE's hr-accrue to every copy (--copies 8, all VERIFIED).
d. Wait 5 minutes. Compare every open hunt's `refusals` with the reading from before. STOP if they rise.
e. Apply 2930, 2931, 2932, 2933, 2934, 2935, 2940, 2950, 2960, 2961, 2981, 3010, 3011, 3041, 3070, 3071.
   2935 once; if it says a plain Klub is still on the Market, run it again later. 2961 comes from the FINAL version (one line newer: Updraft). 3070 closes nothing before midnight Central on December 29.
WAY BACK: before 2934, live's own engine. After 2934, never: only SAFE.

## Step 2: files for the FINAL engine
Apply 2866, 2867, 2868, 2869, 2870.
[TUTORIAL, only with Tyler's yes] then 3081, 3120, 3122, 3124.
WAY BACK: none needed, SAFE keeps running with all of them. Never put 3081 or 2786 back after 3124; the files refuse it.

## Step 3: the FINAL engine
Deploy FINAL's hr-accrue to every copy, never before 2868 and 2870. Wait 5 minutes, read `refusals` again, STOP if they rise.
WAY BACK: SAFE's engine alone, with the tutorial on too. A hunt saved by FINAL plays on under SAFE: new effects, Shield Throw and the new moves are left out, nothing stops.

## Step 4: files after the FINAL engine
Without the tutorial: 3080, 3081, 3082, then 3130.
[TUTORIAL] with it: 3080, 3082, 3020, 3021, 3022, 3024, 3121, 3123, 3125, 3126, 3127, 3128, 3129, then 3130.
3130 is the town's and goes last, only if the town is in.
WAY BACK: SAFE's engine alone.

## Step 5: the page
Push main straight after step 4, wait for Pages, play it once: a hunt in the Mill Cellar, the town, Talents, a reload.
Discord: discord-post.md in this folder. Tyler's words win.
WAY BACK, in this order:
1. SAFE's engine.
2. SAFE's page, never an older one, as a normal commit on main, no force-push. Do it in a clean worktree of its own, because this command throws away uncommitted edits: git read-tree -u --reset 118a03e9fa, then ./bump-version.sh 0.3.53, then commit. Both versions call themselves 0.3.52, so without a new number players' browsers keep the files they already have.
3. A push to main alone doesn't publish it: pages.yml refuses a commit without its own green release run. Wait for a full run on a release branch, or, only in a real emergency and only with Tyler's yes, start the pages workflow by hand on main with an emergency_reason of 12 letters or more.
4. The next release must first revert that commit, or merging main brings SAFE's old files over everything new.

## Rehearsed December 25, 10:10 PM Central
On a copy of the database at live's exact files, both orders above: no error, and each ends in the same state as the order the tests replay (without the tutorial 1,551 functions, with it 1,554; 485 tables, all rows).
Applying an older whole list again after a newer one is refused by the file itself and changes nothing.

## Never
- An older whole list again on purpose. If 2960 is applied again, apply 2981 after it. If 2860 is, 3082 after it.
- 2625 again after 2971. 2027-02-25-character-wipe.sql. 2841 (already live).
- 2993, 3090, 3091, 3092: gone, they are 2869 and 2870 now.
- CAPTCHA stays OFF. Don't turn it on in Supabase.

Watch after: refused finds in Meadowbrook Thicket and Wickstead; heroes on dual axes low on gold (Gash buys runes).
