# Privacy Policy — Hearthrise

**Last updated:** December 24, 2026

**In effect:** from November 4, 2026, for the open test of Hearthrise on the web. A new date goes here when the Steam release opens.

> **Draft:** This page describes what Hearthrise does today, in plain words. It was written by the developer and has not been reviewed by a lawyer. A lawyer should read it before Steam Early Access.

<!-- OWNER AND LAWYER NOTES (not shown to players). Every claim below was checked against the repo on 2026-11-04 unless a note beside it says otherwise. Nothing was checked against production. -->

## The short version

* Hearthrise is online only. Your characters, items and gold live on our servers, not on your device.
* You sign in with an email address and a password.
* While you play, we collect game analytics. If you turn it on in Settings, we also collect a recording of your game screen. **The recording is off by default.** Typed text and chat are hidden in it.
* Your characters and progress will be wiped before Steam Early Access, and may be wiped between test phases. Do not play expecting progress to last.
* We do not sell your information. The game shows no ads and loads no advertising code.

## 1. Who we are

Hearthrise is in an open test, made and run by its developer ("we", "us"). We will name the person or company responsible, with a postal address, on this page before Steam Early Access. <!-- OWNER: no legal name, address, mailbox or governing law yet (Tyler 2026-11-04). Fill these before Steam Early Access, with the lawyer. -->

Privacy questions: message a moderator in [our Discord server](https://discord.gg/NH44eMUYDK).

If you are in the European Economic Area, we are the data controller for the information described here. We have not appointed an EU representative; if you would rather talk to one, message a moderator and we will point your request to the right place.

<!-- LAWYER: the old draft's contact details were all placeholders (privacy@[DOMAIN].com). No real mailbox is named anywhere in the repo, so [CONTACT EMAIL] is a placeholder for Tyler to fill in. The EU-representative sentence came from the old draft and is unchecked. -->

## 2. What we collect, and why

**Your account.** When you create an account we receive your email address and your password. The password is handled by our sign-in service, Supabase, which keeps only a scrambled (hashed) form of it. We give your account a random ID. Your email address is used to sign you in, to send you the confirmation and password-reset messages you ask for, and to show you "Signed in as" on the characters screen. Other players never see it. The messages are sent through Resend, an email service, so Resend handles your email address and those messages. To keep you signed in, your browser stores a sign-in session on your device, along with a few small notes such as which heroes you had open in that tab; signing out removes them. The game does not set cookies.

<!-- Verified in the repo: email and password through Supabase Auth (src/net/auth.js); mail host smtp.resend.com (docs/archive/design/signup-door-config-gates.md and .claude/coordination/DISCOVERIES.md, read from the live auth config on 2026-11-04). The session is kept in the device store (SESSION_CONFIG.authStore 'device') and removed on sign-out (tests/client-boot.mjs B-5). No cookie is set by our code (tests/platform-seam.mjs PS-1 forbids document.cookie) and PostHog is set to persistence 'memory'; a live browser's cookie jar was not inspected. Not in the repo: that Supabase stores a bcrypt hash. That is Supabase's documented behavior. -->

**Your game.** The server holds your characters and everything they own and have done: names, levels, skills, items, gold, equipment, houses and farms, hunts, your hunt history (each character keeps about its last 20 hunts), and your display settings (such as how big windows are and where panels sit). It also holds your friends and friend requests, the players you have blocked, your chat lines and whispers, your Market listings and sales, and a ledger of every movement of gold and items, which we keep to catch cheating and fix mistakes. The server decides what happens in the game, including while you are away. Your browser keeps only your preferences and what is on the screen.

**What other players can see.** Your character's name, title, level, outfit, worn equipment (with its Traits and Temper), maximum health and mana, and combat skill levels (when someone inspects you), where your character is in the shared world, whether you are online (your friends), the chat lines you post, and your place on the leaderboards. Whispers go only to the player you send them to, but they are stored where our team can technically reach them, and we may read them to look into abuse or cheating.

**What our Discord bot shows.** Nothing about a character by name, until you turn on **Show in Discord** in Settings, under Chat & Social. Once it is on, the bot in our Discord server can show anyone there your character's name, title, level, role, skills, outfit, worn equipment, deepest hunt and place on the leaderboards. It also posts big moments with the character's name: very rare finds and where they dropped, boss kills, depth records and level milestones. It never shows your email address or account ID. You can turn it off again at any time. A message already posted stays in Discord.

**Linking your Discord account.** This is optional. If you link one, we store its Discord ID with your account and use it only to give you roles in our server. The roles show what your characters have done: the Level they reached, bosses beaten, a Signature found, or a record held. Anyone in the server can see them, even with **Show in Discord** off. Other players in the game do not see the link. Unlink it in the same place, or with /unlink in Discord.

**Your network address, in scrambled form.** Hearthrise limits how many heroes can play at once, per account and per network. To count that, the server keeps a salted SHA-256 hash of your IP address (of the network prefix, for IPv6), never the address itself. One value is kept for your account and one for each hero, and a new one replaces the old when you connect from somewhere else. The same value is used to keep trades between two accounts on one network out of the Market's price history. Before you sign in, the server also uses a scrambled form of your network address, briefly, to slow down automated abuse.

**Sign-up attempts.** When someone creates an account, the server logs the attempt to stop mass sign-ups: the time, whether it went through, the invite code if one was used, the part of the email address after the @, and the same kind of salted hash of the network address, never the address itself. These rows are deleted after 90 days.

<!-- Verified 2026-12-17 (lane/privacy-deletion): supabase/migrations/1321-signup-log-net.sql (beta_signup_log.net through hr_signup_net, the no-raw-address CHECK, hr-signup-log-prune at 90 days). True in production once 1321 is applied; rows written before it held the raw address until 1324-signup-log-scrub.sql replaces them with the hash (held for Tyler). -->

<!-- Verified: supabase/migrations/2027-01-19-play-cap.sql (hr_play_net_hash, account_play_net, hero_play_net; both tables delete with the account), 2027-01-21-market-same-network.sql. The "briefly, before you sign in" sentence is from 2026-08-13-anon-rate-gate.sql (the key is an md5-derived uuid); how long the rate log is kept was not checked. -->

**Where you came from, and whether you came back.** When you create an account, your browser tells the server which kind of site sent you, as one word from a short list (such as Reddit, Discord or Steam), or nothing if it does not know. The game does not send the page you came from or what you searched for, and it keeps nothing about this on your device. The word stays with your account. For your first 31 days, the server also notes on which of those days you opened the game. After that it adds you to a weekly count and deletes the note. The counts name nobody. We send none of this to an analytics or advertising service. The word is part of the web address when the game's page opens, so GitHub Pages, which serves our files, sees it there. Your word and your days are in Download my data. To leave the word out, add ?noanalytics=1 to the game's address before you sign up.

**Problem reports.** If you press "Report a problem", we receive what you write, the game version, what we need to find the problem (your device and screen size, the windows you have open, your character's slot and name, its hunt and the state of the game), the most recent errors, and, if you leave "Include a picture of the game view" ticked, a picture of the game view. The report is saved in our database and posted to a channel on our Discord server that our team reads. The picture is posted to Discord with it and is not saved in our database.

<!-- Verified: src/shell/report-model.js, src/shell/windows/report.js (the checkbox, ticked by default), supabase/functions/bug-report-bridge/index.ts (stored by bug_report_submit, relayed to a Discord webhook, screenshot forwarded and not stored). Not checked: who can read that Discord channel. -->
**Errors and freezes (Sentry).** When the game hits an error, or the page freezes for several seconds, our error service, Sentry, receives the error message, where in the code it happened, the game version, your browser and device type, and your account ID. It does not receive your email address. The page address is sent without anything after a "?" or "#". For a freeze it also receives what the game was doing, such as the ID of your open hunt.

**Game analytics (PostHog).** Our analytics service, PostHog, receives named events tied to your account ID (not your email) and the game version: when a hunt starts and ends (which ground, how many in the party, how long, why it ended), when you leave a hunt, create a hero or buy a hero slot, milestones (your first visit to town, first hunt, first sale, first piece of gear equipped, steps of the tutorial, levels reached, and how many minutes you were away before you came back), and technical timings (how long the game took to load, and slow or frozen screens). It also receives "rage clicks" and "dead clicks": many fast clicks, or a click that did nothing. These are described by the button's type and style names, never by its words. Nothing is sent from the sign-in screens, and ordinary clicks are not sent. PostHog is set to keep nothing on your device.

<!-- Verified in src/net/observability.js (the event list, the account-id-only identity, persistence 'memory', no autocapture of ordinary clicks) and src/net/observability-config.js (US hosts). Not checked: PostHog's own project settings, for example whether it keeps the IP address it sees on each request. -->

## 3. Session recordings

We only collect this if you turn it on. Here is plainly what it is.

**What it is.** While the switch is on and the game screen is showing, PostHog's recorder makes a recording that can be played back like a video: what is drawn on your screen, where your mouse goes, and what you click and scroll. We watch recordings to find out why something broke or where players get stuck.

**When it records.** Only on the game screen. Never on the sign-in, create-account, reset-password, closed-notice or characters screens (the characters screen shows your email address). It starts once your characters have loaded, and it stops when you leave the game screen or sign out.

**What is hidden.** Everything you type into a box is replaced with stars in the recording, including your hero's name, searches, and the problem-report form. The text of the chat window, which holds public chat, party chat and whispers, is hidden too.

**What is not hidden.** Everything else on the game screen: your hero's name and level, your items and gold, the windows you open, and other players' names where the game shows them, such as your party, your friends list, the Market and the leaderboards.

**What it does not include.** No sound, no camera, no microphone. The game does not ask your device for them.

**Where it goes and how long.** To PostHog, in the United States, tied to your account ID. We set PostHog to delete recordings after 30 days.

**It is off by default.** You are not recorded unless you turn it on. To turn it on, open Settings (press Escape), search for **Share Session Recordings**, and switch it on. Switch it off in the same place. It stops at once, and nothing is recorded after that. The choice is saved with your characters, so it follows you to other devices. Recordings already made are deleted on the schedule above, or sooner if you ask us.

**Turning off all analytics and error reports for one visit.** Add ?noanalytics=1 to the end of the game's web address, for example https://hearthrise.net/play.html?noanalytics=1. For that visit, nothing is sent to PostHog or Sentry. You need to do this each time you open the game.

<!-- Verified: src/net/observability.js (recording only while screen 'game', started only after the open heroes' residue is read, stopped at once by the Settings switch; maskAllInputs true; maskTextSelector '.ph-mask, input, textarea'; the chat window is the only .ph-mask element; no element uses .ph-no-capture today; ?noanalytics=1 is read on every load and nothing is loaded or sent), src/data/settings.js (the switch, default off), src/session/replay-pref.js (one pick for every hero, newest wins), src/net/observability-config.js. NOT VERIFIABLE FROM THE REPO: the 30-day retention (a PostHog project setting; Tyler's memory note says 30 days, set by the Coordinator on 2026-10-20). If it is not 30 days, change the sentence. "Delete sooner if you ask" needs Tyler to delete by hand in PostHog; confirm he can and will. DEFAULT: opt-in since 2026-12-22 (the owner: "Make session recording explicitly opt-in"; src/data/privacy.js defaultOn false), so the page says "off by default". -->

## 4. How we use it

* To run the game, keep your progress and decide what your heroes did while you were away.
* To limit cheating, abuse and the number of heroes playing at once, and to fix mistakes.
* To find and fix bugs and slow or frozen screens, and to see where new players get stuck.
* To answer you when you contact us.
* To follow the law and to enforce our Terms of Service.

We do not sell your information, we do not build advertising profiles, and we do not use your information to show ads.

## 5. Who else handles your information

These services work for us. Supabase, PostHog, Sentry and GitHub Pages each see your IP address, as any website your browser connects to does. The game's fonts come from our own files, so no font service sees you.

* **Supabase** runs our database, our sign-in and our live connection to the game. Everything in section 2 that is about your account and your game lives there.
* **Resend** sends the confirmation and password-reset emails.
* **PostHog** (United States) receives analytics events and session recordings.
* **Sentry** (United States) receives error reports.
* **GitHub Pages** serves the game's files to your browser.
* **Discord** receives problem reports (in a channel for our team). Our community server is also on Discord, under Discord's own policies. Our bot there shows the characters and big moments of players who turned that on (section 2), and gives roles to accounts that were linked.

We may share information if the law requires it, or to protect the safety of players or the public.

<!-- Verified: play.html's Content Security Policy allows exactly Supabase, the Sentry and PostHog ingest hosts, and our own files (font-src 'self': the fonts are self-hosted from assets/fonts through src/styles/tokens.css, checked 2026-12-17). GitHub Pages: the repo's CNAME and deploy. Not checked: which region Supabase runs in. LAWYER: a data-processing agreement with each service, and whether a Google Fonts request needs a notice (the fonts could be hosted by us instead). -->

## 6. Where information is processed

Our providers may process information in the United States and other countries. Where the law requires it, we rely on standard contractual clauses or equivalent safeguards for transfers.

## 7. How long we keep it

* **Your account and characters:** until the account is deleted, or until a wipe (section 8).
* **Chat lines in public and party chat:** deleted after 60 days.
* **Whispers:** deleted after 30 days.
* **Hunt history:** each character keeps about its last 20 hunts.
* **The money ledger** (every movement of gold and items): the detailed rows are kept 90 days. After that they are folded into monthly totals for each hero, which we keep as long as needed for the game.
* **A log of requests the server refused:** 180 days.
* **Problem reports:** as long as needed to fix the problem.
* **Session recordings:** deleted after 30 days.
* **Discord link:** until you unlink it or delete the account. If the bot still has roles to take off, the Discord ID is kept until that is done, 30 days at most.
* **Error reports and analytics events:** kept by Sentry and PostHog under the limits we set with them.
* **Your network address in scrambled form:** as long as your account exists.
* **Sign-up attempts:** 90 days.
* **The word for where you came from:** as long as your account exists. **The days you opened the game:** your first 31 days. The weekly counts, which name nobody, are kept.
* **Records kept after an account is deleted:** see section 9. They carry no name, email or account ID.
* **Emails you send us:** as long as needed to answer you.

<!-- Verified in supabase/migrations: trim-chat-messages 60 days (2026-08-11-chat-name-authority.sql), trim-chat-whispers 30 days (2026-10-25-social.sql), SESSIONS_KEPT 20 (src/data/hunt-sessions.js), player_ledger 90 days then player_ledger_rollup per hero per month, never pruned (2026-08-11-player-state.sql), hr_rejections_prune 180 days. These are the repo's schedules; production was not read, and a schedule retuned by hand there would not show. NOT VERIFIED: Sentry's retention (set by its plan), PostHog analytics-event retention (the 30 days is the recording setting), Resend's own retention, Supabase's backups. If a number is unknown to Tyler, "as long as needed for the game" is the honest fallback. -->

## 8. Wipes: your progress will be erased

Hearthrise is in testing. Your characters, and everything they own and have done, may be erased at any time during testing, and **will be erased before Hearthrise opens on Steam Early Access**. When a wipe happens, the stored progress for those characters is deleted and everyone starts over. We will say so in our Discord server first when we can. Please do not play expecting what you earn to last, and do not spend real money on anything because of it. The game has no real-money purchases today.

## 9. Your choices and rights

Depending on where you live, you may have the right to:

* **See** the information we hold about you.
* **Correct** it.
* **Delete** it.
* **Receive a copy** of it in a common file format.
* **Object** to some uses, or ask us to limit them.
* **Withdraw consent** for anything you agreed to, such as session recordings (use the switch in section 3).
* **Complain** to your local data-protection authority.

**To ask for any of this,** message a moderator on Discord. We may ask you to prove the account is yours. We will answer within 30 days.

**Getting a copy of your data.** In Settings, under Account, press **Download my data**. You get a file of what the game keeps about your account and heroes. Other players' private information stays out of it, such as whispers they sent you and anything said about you in a report, and so do our internal security checks. Very long histories are cut to their most recent entries, and the file says which ones were cut. You can download it up to 3 times a day.

**Deleting your account.** In Settings, under Account, press **Delete account**, type DELETE and enter your password. Bring every hero home from hunting first: the request is refused while a hero is still out hunting. Your account then stops playing at once: your heroes leave their parties once they are home, and your Market listings come back to you. Nobody else loses anything: a party you were in carries on, and a clan you led passes to its next member. You then have 7 days to change your mind. Sign in and press **Keep my account**, and everything is as you left it. After 7 days the account is deleted for good. Once its 7 days have passed and its deletion has begun, it can no longer be kept. That removes your sign-in, email address, heroes, items, gold, unspent Crowns, house, farm, friends, whispers, the chat lines you wrote and your settings. Unspent Crowns are not refunded.

Some records stay, with your name, email and account ID taken off and replaced by a random number that leads back to no one:

* **The money ledger** and its monthly totals, because they are how we catch cheating and fix mistakes. The detailed rows are deleted on the 90-day schedule in section 7.
* **Market sales**, because the other player's record of what they bought or sold must stay true. They are deleted after 180 days.
* **Crowns purchases and spending**, because they are records of real-money purchases.
* **Chest openings and standing with the game's factions**, which feed the game's own checks on fairness.
* **Clan records** the clan still needs, such as votes and work orders you started and treasury withdrawals you made.
* **Moderation records** about your account, with the moderator's written reason removed.
* **Sign-up attempts**, until they are deleted at 90 days.
* **Problem reports** you sent stay, no longer linked to your account.

**If your account was banned,** you can still delete it, but a salted hash of your email address is kept so that the same email address is banned again if it signs up. If you changed your email address during the 7 days, both addresses are kept this way. Nothing is kept if you keep the account or the ban is lifted before it is deleted. The hash is not the address and cannot be turned back into it.

If you ask, we will also delete the session recordings we can find under your account ID.

Two things are not removed by the deletion itself. Your account ID can stay inside other players' own records, such as a trade in their money ledger, until those records are deleted on their own schedule. A profile picture uploaded during the early test is not deleted with the account. Ask a moderator and we will delete it.

<!-- Verified 2026-12-17 (lane/privacy-deletion): supabase/migrations/1322-account-privacy.sql (hr_account_data_map classifies every account column; hr_account_delete_request with a fresh password sign-in and the typed word; 7-day hr_account_grace; hr_account_keep; hr_account_purge run by pg_cron; the kept tables are the map's stand_in rows; hr_ban_marks for a banned account; hr_account_export, 3 a day). True in production once 1322 is applied. -->

California residents: we do not sell or share your personal information as those terms are used in California law.

<!-- Superseded 2026-12-17 by the note above (lane/privacy-deletion answers the ledger question: anonymized under a stand-in and kept). Earlier note: account deletion by hand removes player_state and the tables that reference auth.users with on delete cascade (whispers, friend requests and links, presence, network hashes, hero data). Not tied by a foreign key: player_ledger and player_ledger_rollup (no user reference) and bug_reports (on delete set null). Whether chat_messages is tied to the account was not checked, so the text says only that chat lines go within 60 days. DECISION FOR TYLER: should the delete-account lane also delete or anonymize the ledger rows? The text above says today's truth and must change if it does. -->

## 10. Children

Hearthrise is not meant for children under 13 (or under 16 where the law sets that age). We do not knowingly collect information from children. If you are a parent or guardian and think your child has given us information, contact us and we will delete it.

<!-- LAWYER: the minimum age is the old draft's (13, or 16 where it applies). Not checked against any age screen: the sign-up asks for no age. -->

## 11. Security

The game and its servers talk over encrypted connections (HTTPS and secure WebSockets). Each account can read only its own data. The important decisions in the game, such as what a hunt earned, are made on our servers, not in your browser. No system is perfectly secure. If you think your account has been compromised, contact us right away.

## 12. Changes to this policy

When this policy changes in a way that matters, we will post it in our Discord server and update the date at the top of this page. Where we can, we will do that at least 14 days before the change takes effect.

<!-- DECISION FOR TYLER AND LAWYER: the old draft promised 14 days' notice in the game's settings panel. There is no such notice panel, and test releases ship daily, so the promise was softened to "where we can". -->

## 13. Contact

* **Privacy questions and requests:** message a moderator on Discord.
* **Our Discord server:** [https://discord.gg/NH44eMUYDK](https://discord.gg/NH44eMUYDK)
