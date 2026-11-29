# Devpost submission — Fine Print

## Links
- **App listing:** https://developers.reddit.com/apps/fine-print-game
- **Demo subreddit:** https://www.reddit.com/r/FinePrintGame/ (public, < 200 members)
- **Demo post:** _paste today's case post URL here_
- **Code:** https://github.com/AnirudhVineet/Fine-Print

## Tagline
Write the rule. Find the loophole. A daily game where redditors write rules and cheat each other's.

## Description

**Fine Print** is a daily game of rules and loopholes.

Every day there's a new case: a place (the Gremlin Inn, the Last Lifeboat, the Dragon Garage, the Wizard Cafeteria),
a line of guests with tags — 🎫 reservation, 💰 pays double, ♿ needs access — not enough rooms, and a twist
(🕵 Inspector visiting: lawsuits cost double; ⏰ Rush hour: two extra guests…).

1. **Seat** — tap tonight's guests into the rooms yourself and see how close you get to a perfect night. It teaches the day's values by feel: who's worth the most, who costs you to turn away, and that a ♿ guest must get the ♿ room or you get sued.
2. **Note** — you're off tonight, so you leave the doorman a note of up to three rules. That's your entry.
3. **Cheat** — then you get five tries to break *other redditors'* notes by sending fake guests 🦦 to the front of the line. Find a trick first and you name it for everyone ("The Midnight Shuffle").

Tomorrow the verdict lands: your note's final score is how well it ran **minus the worst cheat anyone could find** — so the best notes score high *and* can't be cheated. Top notes earn "Ironclad" flair, top cheaters "Loophole Lawyer".

**Why it's daily:** 16 places × 5 twists × a random line of guests drawn each day (the same for everyone), every day checked by a validator so there's always a loophole to find. Streaks, daily leaderboards and named loopholes give you a reason to come back.

**Why it's Reddit:** the content is the community — you're attacking real people's rules, seeing their snoovatars on the case file, and leaving your name on the loopholes you discover.

**Under the hood:** a deterministic TypeScript engine shared by client and server runs an exhaustive audit of every possible cheat in ~1–2 ms; the server re-simulates everything (no client-trusted scores), atomic Redis writes for "first finder" and "one note per day", a 00:00 UTC scheduler posts each case, and a framework-free ~11 KB feed card keeps the inline view fast. All art is drawn in code.

## Video (< 1 min) — shot list
1. (0–5 s) Feed card in r/FinePrintGame → tap **🛎 Start your shift**.
2. (5–20 s) Seat: tap 4 guests in, put ♿ in the ♿ room → **Open the doors** → PERFECT NIGHT stamp.
3. (20–35 s) Note: add "If 💰 → let them in first", "If ♿ → give the accessible room" → Test tonight → hold to sign.
4. (35–50 s) Cheat: pick a note, add 3 fake guests → **Cheat!** → replay → LOOPHOLE → name it.
5. (50–60 s) Results: cheaters' board + "Verdict tomorrow at 05:30 IST". End on the banner.

## Checklist
- [x] `devvit upload` (private) — v0.0.2, installed on r/FinePrintGame
- [x] README in app root
- [x] Daily post via scheduler (00:00 UTC) + mod menu fallback
- [ ] Subreddit look + description (see `assets/subreddit/SETUP.md`)
- [ ] Delete old test posts, then mod menu → "Fine Print: open today's case"
- [ ] Demo post link above
- [ ] Video recorded
- [ ] Devpost form submitted before **Dec 8, 6:00 PM PT**; keep the app installed through Dec 16
- [ ] Confirm requirements on the official Devpost rules page
