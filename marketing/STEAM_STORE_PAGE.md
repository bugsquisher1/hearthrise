# Hearthrise: Steam store page draft (2026-12-11)

Replaces the earlier draft of this page, which described an older game (single-player, 14 skills to 99, homestead, dungeons, a $9.99 DLC). Every claim below was checked against the repo at v0.3.7. Nothing here is "ready" until a stranger has played what it promises on live.

Capsule line (under the logo): **Log off. Your company keeps hunting.**

## Short description (300 max, this is 241)

> An online RPG where your company of heroes keeps hunting on a live server after you close the game. Build each hero's action bar, pick the ground and the risk, then come back to Levels, loot and a full purse, or to find out what broke first.

## About this game (Steam BBCode)

```
[h2]Log off. Your company keeps hunting.[/h2]
Hearthrise is an online RPG where you lead a company of up to four heroes. You don't swing the sword. You decide who fights, how each hero fights, what they carry and where they go. Then the server plays the hunt, whether you watch or sleep.

[h2]The plan is the play[/h2]
[list]
[*][b]Six ways to fight.[/b] Sword and shield, staff, bow, wand and spellbook, club, hatchets. Each one answers a different problem.
[*][b]Action bars with conditions.[/b] Heal when an ally drops below half. Save the big blow for the boss. Drink only when mana runs low.
[*][b]Pick your risk.[/b] Careful and Steady fall back before a death. Bold pushes deeper and can lose.
[*][b]Reports that say why.[/b] Every hunt ends with what held, what broke first and what dropped.
[/list]

[h2]A world that runs without you[/h2]
Hunts keep going on the server until your heroes run out of stamina, food or gold. Close the game at night. In the morning your company is home with its haul and a short list of decisions.

[h2]Loot worth a second look[/h2]
Plain gear is the floor. Rare pieces carry Traits that change how a hero plays. The rarest carry a Signature that reshapes one move. Every drop has a home you can learn, so the chase is a plan.

[h2]A town full of other players[/h2]
[list]
[*][b]Hunt together.[/b] Fill a party with friends' heroes or hire one you lack.
[*][b]The Weighhouse.[/b] One market for the whole realm. List what your heroes drop, buy what they burn.
[*][b]Ten trades.[/b] Mine, fish, farm, cook, smith and more after the hunting day. Your food and arrows feed someone else's hunt.
[/list]

[h2]Early Access[/h2]
Hearthrise is built in the open and patched often. Your purchase includes 30 days of Premium.
```

The Early Access questionnaire (why EA, how long, what changes, price change, community plan) is drafted in `ea-questionnaire.md` once the owner has picked the launch window.

## Tags (Steam picks the top 5 for discovery; order matters)

Idle, RPG, MMORPG, Pixel Graphics, Automation, Party-Based RPG, Strategy RPG, Character Customization, Loot, Crafting, Massively Multiplayer, Indie, Early Access, 2D, Top-Down, Fantasy, Medieval.

Do not use Cozy, Singleplayer, Farming Sim or Story Rich: the old draft had them and none fit. Wrong tags put the page in front of the wrong players, and Steam's recommender learns from who bounces.

## Categories

Online Co-op, MMO, In-App Purchases (when Crowns or Premium passes are sold), Steam Achievements (only if they ship), Full controller support NOT claimed.

## System requirements

Minimum: Windows 10 64-bit, 2 cores, 4 GB RAM, any GPU from 2016 on, 400 MB, broadband connection. Measure the real numbers on the wrapper build before posting.

## Must-fill items the old draft missed

- **AI disclosure (content survey).** PixelLab-generated sprites and the painted splash count as pre-generated AI content and must be disclosed; Steam shows the note on the page.
- **Third-party account.** If players need anything besides their Steam account, the page must say so. Plan: sign in with Steam only (see README).
- **Online-only.** State "Requires an internet connection" in the first lines of the EA section and in requirements.

---

## Steam capsule, screenshot and trailer briefs (2026-12-11)

Capsules sell the click. Players see the small ones at thumbnail size in search, the queue and sale pages, so one idea per image: **four heroes, mid-hunt, in our pixel art, with the logo big.**

### Rules for every capsule

- **Pixel art, the game's own.** Use the in-game look (`ART_DIRECTION.md` palette, integer scale, one grid). Do not use the painted splash (`assets/brand/hearthrise-splash.jpg`). It looks like a different game and is AI-painted, so it adds a disclosure and a "the capsule lied" risk in reviews.
- **The logo is the only text.** Use the wordmark (`assets/brand/hearthrise-wordmark.svg`), gold on dark, at least a third of the capsule's width. Steam rejects capsules with review quotes, "Early Access" banners or sale text on the base art.
- **Read at 20%.** Check every capsule shrunk to a fifth of its size. If the four heroes merge into a smudge, cut to two.
- **Draw at a base size and scale by whole numbers.** For example, the 616×353 main capsule is a 308×176 scene ×2 (cropped by 1 px). Never smooth-scale.

### The five store capsules (required for Coming Soon)

| Capsule | Size | What it shows |
|---|---|---|
| Header | 920×430 (shown at 460×215) | Left two thirds: the company of four (sword and shield in front, staff behind, bow and wand on the flanks) mid-fight against a Briarcoat Wolf pack in the Thicket, seen in the game's top-down angle but closer than in play. Right third: logo over a dark pine edge. A hearth glow behind the logo ties to the name |
| Small | 462×174 (shown at 231×87) | Logo only, with one hero silhouette. At this size nothing else reads |
| Main | 1232×706 (shown at 616×353) | The header scene, wider: add a fallen enemy, a loot glint (one Rare item's colour), and the town's chimney smoke on the horizon |
| Vertical | 748×896 (shown at 374×448) | Stacked: logo at top, the four heroes walking out of town's gate at the bottom, the road leading up to a distant ground. Says "they leave without you" |
| Library capsule | 600×900 | Same as Vertical, taller sky |
| Library hero | 3840×1240, no text | The town at dusk from the hill, players' heroes in the square, Great Hearth lit. Draw at 960×310 ×4 |
| Library logo | 1280×720 transparent | The wordmark plus crest |

How to make them: PixelLab can draw the four heroes and the wolves in our style (art credits reset ~12-14; this set is about 15 to 25 generations plus hand assembly). The art-director assembles each capsule from existing sprites first (heroes, wolves, Thicket tiles are already in the game) and generates only what's missing: larger hero poses at 2x detail. A paid capsule artist is the fallback if the result reads as amateur at 20%; good pixel capsule work runs about $300 to $1,500 for the set (a spend, owner's call).

### Screenshots (5 minimum; first 4 show in the carousel)

Take them at 1920×1080 from `play.html` on the QA account, UI on, no debug text, real heroes (not jumped ones with empty bars).

1. A party of four mid-hunt at a later ground (Pyre Field or Krell's Hold), damage numbers up, party frames full.
2. The action bar setup with a condition being set ("Heal when an ally is under 50%"). This is the game's skill, so show it.
3. The return summary after 8 hours away: Levels, loot, the "what broke first" line.
4. A Rare drop with a Trait card open.
5. The town square with other players and the Weighhouse window.
6. The Hunts map with grounds and risk choices.
7. Phone landscape view (proves "plays anywhere" later; optional at Coming Soon).

### Trailer (not required for Coming Soon, needed before Next Fest)

30 to 45 seconds, gameplay in the first 3 seconds, no logo first.
1. 0-4 s: four heroes pull a pack, the tank holds, the healer's bar fires. Text: "Plan the hunt."
2. 4-10 s: close-up of setting a bar condition. "Set how each hero fights."
3. 10-16 s: the browser closes, a clock spins, the world keeps running. "Log off."
4. 16-24 s: the return card, a Level-up, a Rare with a Trait. "Come back stronger."
5. 24-32 s: town full of players, the market, a party of friends heading out. "A live world."
6. 32-38 s: logo, "Wishlist now" (later "Early Access now").

Captured from the real game in the browser (Playwright video at 1920×1080) and cut in any free editor. No music license yet: use a track the owner owns or a royalty-free one with a written license.
