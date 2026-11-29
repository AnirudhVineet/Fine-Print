# Fine Print

**A daily game of rules and loopholes, built on Devvit Web for Reddit.**
Write the rule. Find the loophole. A new case every day at 00:00 UTC.

▶ Play: [r/FinePrintGame](https://www.reddit.com/r/FinePrintGame/)

---

## How to play

Every day there's a new case: a place (the Gremlin Inn, the Last Lifeboat, the Dragon Garage, the Wizard Cafeteria),
a line of guests with tags (🎫 reservation, 💰 pays double, ♿ needs access…), not enough rooms, and a daily twist.

| Step | What you do | Why |
|---|---|---|
| **1 · Seat** | Tap tonight's guests into the rooms by hand. See your score vs. the best possible. | Practice. Learn who's worth the most, who costs points to turn away, and the lawsuit rule (a ♿ guest must get the ♿ room). |
| **2 · Note** | You're off tonight. Leave the doorman a note of up to 3 rules ("If 🎫 → let them in first"). Hold to sign. | Your entry for the day. One per player. |
| **3 · Cheat** | 5 tries a day: send up to 3 fake guests 🦦 to the front of someone else's line to make their note fail. | Damage you cause = points on the cheaters' board. First to find a trick names it ("The Midnight Shuffle"). |
| **Results** | Tomorrow: your note's **final score = its score − the worst cheat anyone could find**. | The best notes are the ones that score well *and* can't be cheated. |

**Every day is different:** 16 places/variants × 5 twists (🕵 Inspector visiting, ✨ VIP night, 🚧 Closed for repairs,
⏰ Rush hour, ⭐ Review week) × a random line of guests drawn from 8 guest types — the same for every player that day.
Each generated day is checked by a validator so it always has loopholes to find and no note is both top-scoring and cheat-proof.

**Community features:** cheat other redditors' notes (with their snoovatar on the card), name loopholes for everyone to see,
daily leaderboards, streaks, and flair for the top notes ("Ironclad") and top cheaters ("Loophole Lawyer").

---

## How it works

- **Engine** (`src/shared/engine`) — pure, deterministic TypeScript shared by client and server.
  Simulates a note on a line of guests, computes the best possible night, and runs an **exhaustive audit**
  of every possible cheat (all fake-guest combinations) in ~1–2 ms to get a note's worst-case damage.
- **Server** (`src/server`, Hono on Devvit Web) — re-simulates everything (the client never sends scores),
  stores data in Redis (hashes + sorted sets), enforces one note per player per day and first-finder rights with atomic writes.
  The verdict needs no batch job: the audit runs at signing time and results stay hidden until the day closes.
- **Daily loop** — a scheduler job at `0 0 * * *` creates and highlights the day's post and awards yesterday's flair (idempotent).
  A moderator menu item ("Fine Print: open today's case") is the manual fallback.
- **Client** (`src/client`) — two entry points: a tiny framework-free feed card (`inline.tsx`, ~11 KB gz) and the
  full game in expanded view (`game.tsx`, React + Motion, ~112 KB gz). Tap-only, mobile-first, light/dark themes, reduced-motion aware.
  All art is drawn in code (SVG/CSS).

```
src/
  shared/   types.ts (API contract) · engine/ · scenarios/ (16 JSON + daily guests, twists, validator) · day.ts
  server/   routes/ (api, cron, menu, triggers) · game/ (handlers, redis keys) · kit/ (store, leaderboard, streak helpers)
  client/   inline.tsx (feed card) · game/ (Seat, Note, Cheat, Results, Replay, Help) · kit/ (UI components, tokens)
tools/      validate-scenarios.ts · make-subreddit-art.py
```

## Development

Requires Node 22+ and a Reddit developer account.

```bash
npm install
npm test                                   # engine property tests, scenario validator, server handlers
npm run type-check
npx tsx tools/validate-scenarios.ts        # validate the 16 base scenarios and write par values
npx devvit playtest <your-test-subreddit>  # live dev install
npx devvit upload                          # private upload
```

Moderator-only dev tools in the subreddit menu: "dev: next day" / "dev: reset day" (shift the game clock to test
verdicts) and "dev: dump state to logs" (view with `npx devvit logs <subreddit>`).
A full data reset = bump `SEASON` in `src/server/game/keys.ts` and `LS_SEASON` in `src/client/game/ui.tsx`.

## License

BSD-3-Clause
