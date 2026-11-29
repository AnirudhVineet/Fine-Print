> **Source of truth for all agents.** Deviations from the original plan: server uses **Hono** (template default) not Express; kit lives at `src/client/kit/` and `src/server/kit/` (tsconfig project boundaries); inline entry is `src/client/inline.html`, expanded is `src/client/game.html`; contract is `src/shared/types.ts` (Main-only edits).

# Fine Print — Implementation Plan

> Daily Devvit Web game for Reddit's Game of the Day Hackathon 2026.
> Players **draft** a law, other players **breach** it, and a **verdict** comes out the next day.

| | |
|---|---|
| **Deadline** | Dec 8 2026, 6:00 PM PT (Dec 9, 7:30 AM IST) |
| **Judging** | Dec 9–16. Daily posts must keep running throughout. |
| **Build budget** | About 2.5 days (Fine Print is one of several submissions) |
| **Team** | One main agent orchestrating 3 subagents. The user talks only to the main agent. |
| **Status** | Planning complete. No code yet. |

**Decisions**
1. The daily rollover is at **00:00 UTC** (05:30 IST).
2. **Option A:** build Fine Print normally and keep the reusable code in `src/kit/` so it can be copied to other games later. No separate template up front.

---

## 0. Success criteria

The four judging criteria carry equal weight.

| Criterion | How we answer it |
|---|---|
| **Delightful UX** | Tap-first editor, replays under 4 seconds, stamp feedback, hold to sign, first breach within 15 seconds |
| **Polish** | Every state designed (loading, empty, error, closed, logged out), dark mode, safe areas, Lighthouse score above 80 |
| **Reddity** | You attack other users' laws, name loopholes, earn flair, and see snoovatars on law cards |
| **Daily content** | 16 validated scenarios, a new case every day at 00:00 UTC, the verdict revealed the next day, streaks |

**Non-negotiables**
- If something isn't visible on a phone in the first 60 seconds, it's secondary.
- Each day has a clear end state: *"Case closed. Verdict at 05:30 IST."*
- No typing anywhere in the game.
- Use Reddit's *behaviors* (respect the light/dark theme, thumb-reachable controls, fast loads) but give the game its *own* look. No Reddit orange, no Snoo. The rules penalize on-the-nose Reddit theming.

---

## 1. Architecture

```
src/
  shared/            # imported by client AND server
    types.ts         # THE CONTRACT (frozen before agents start)
    engine/          # simulate, score, optimal, audit, signature, legalese
    scenarios/       # 16 JSON files + index.ts
    day.ts           # dayIndex(now), caseNumber, msUntilRollover
  kit/               # reusable across other hackathon games
    server/          # daily-post cron, user/streak/flair helpers, leaderboard helpers
    client/          # tokens.css, BottomSheet, Toast, Stamp, Tabs, HoldButton, api fetcher, theme hook
  server/            # Fine Print Express routes
  client/
    inline/          # tiny entry: index.html + main.tsx (no Motion)
    game/            # expanded entry: Draft, Breach, Court, Onboarding
tools/
  validate-scenarios.ts
```

- **Stack:** the Devvit Web React template (Vite, React, Express, Tailwind, TypeScript in strict mode), plus Motion, Lucide, Zod, Vitest and fast-check. **No dnd-kit.** Inline mode accepts tap input only, and dragging conflicts with page scrolling.
- **Entrypoints** in `devvit.json`:
  - `default`: inline view, `tall` height (512 px)
  - `game`: expanded view, opened with `requestExpandedMode` from a user tap
- **Vite multi-page build.** The inline bundle ships without Motion and without web fonts.
- **Pure TypeScript engine** with no Devvit imports:
  - The client runs it for live preview.
  - The server re-runs it on every write and is the authority.
- **Posts are bound to a day** through `postData: { day, scenarioId }`, which stays under the 2 KB limit.
- **The server bundle must be CommonJS.**

---

## 2. Daily loop

### 2.1 Clock
- `day = floor((Date.now() − EPOCH) / 86_400_000)`. `EPOCH` is the launch date at 00:00 UTC. The case number is `day + 1`.
- **The day rolls over at 00:00 UTC.** That's 05:30 IST and 4 PM PT the previous day.
- The day's scenario is `SCENARIOS[day % SCENARIOS.length]`, so the game never runs out. 16 scenarios cover Dec 5–20.

### 2.2 The verdict needs no batch job
- On sign, the server runs the full audit and stores `final = yield − worstDamage` in `lb:makers:{day}` right away.
- The server **hides** the maker leaderboard and each player's Ironclad result while `day == today`. Once `today > day`, the data becomes visible.
- **There is no finalization step.** A late or failed cron run doesn't affect scoring.

### 2.3 Cron (`0 0 * * *`, idempotent)
1. Create today's post if `case:{day}:postId` doesn't exist. Set the splash text and title.
2. Highlight the post.
3. Award flair for yesterday: the top 3 makers get **Ironclad**, the top 3 hunters get **Loophole Lawyer**. Merge with existing flair, because `setUserFlair` replaces it.

**Fallbacks:** a moderator menu item, *"Open today's case"*, runs the same function, and the `onAppInstall` trigger creates the first post.

### 2.4 Player day
```
Open post (inline) ──tap──► Expanded
  first time ever? → Onboarding: breach a house law (≈15 s)
  → Draft (live meter) → hold to sign → law locked
  → Breach: 5 subpoenas/day against other players' laws
  → End state: "Case closed for today ✓" + countdown + your stats
Later that day (return visit): inline shows "Your law: 4 breaches" → tap → watch each breach replay
Next day: new post. Inline shows yesterday's verdict teaser → Court → streak +1
```
- **You must sign before breaching player laws.** This stops copying and gives the day an order. House laws can be breached at any time.
- **Subpoenas:** 5 breach attempts per day. The scarcity creates a clear end state.
- **Streak:** the number of consecutive UTC days on which you signed a law. Missing a day resets it to 0. It's shown in Court and inline.
- **Past posts** open a read-only Court view for that day, with a *"Go to today's case →"* link. Check during the P0 scaffold that the client's `navigateTo` can open it.

### 2.5 Return triggers
| When | Trigger |
|---|---|
| Same day | Live breach count on your law, plus replays of how people broke it |
| Next day | Your hidden Ironclad score is revealed, along with your rank |
| Next day | Precedents are named |
| Ongoing | Streak and flair titles |

---

## 3. Game rules (engine spec)

### 3.1 Types
```ts
type TraitId = string;
type Action = 'first' | 'special' | 'last' | 'turnAway';
interface Clause { if: TraitId; then: Action }
interface Law { clauses: Clause[]; fallback: 'arrival' | 'reverseArrival' }
interface Claimant { id: string; traits: TraitId[]; arrival: number; troublemaker?: boolean }
interface Scenario {
  id: string; skin: SkinId; title: string; blurb: string;
  resources: { normal: number; special: 1 }; specialLabel: string; normalLabel: string;
  traits: TraitDef[];                        // 4–5, each { id, label, icon }
  baseQueue: Claimant[];                     // 5–6 claimants
  values: { filled: number; perTrait: Record<TraitId, number>;
            turnAwayPenalty: Record<TraitId, number> };
  mandate: { specialTo: TraitId; penalty: number };
  budget: { slots: 3; traitsPer: 2 };
  ink: 2 | 3 | 4;
  difficulty: 1 | 2 | 3;
  par?: { bestFinal: number; bestYield: number };   // written by the validator
}
```

### 3.2 Simulation (deterministic)
1. **Classify.** Each claimant takes the action of the **first clause whose trait it has**. If none match, it takes the fallback.
2. **Order.**
   - Claimants marked `turnAway` are rejected outright.
   - The rest are ordered in three groups:
     1. `first` and `special` claimants, sorted by clause index (an earlier clause means higher priority)
     2. the fallback group
     3. `last` claimants
   - Within a group, ties go by arrival order (reversed if the fallback is `reverseArrival`).
3. **Allocate.**
   - A `special` claimant takes the special resource if it's free, otherwise a normal one, otherwise they're rejected.
   - Everyone else takes a normal resource, otherwise the special one, otherwise they're rejected.
   - **This "spill into special" rule is the exploit surface.**
4. **Score.**
   - Each claimant served adds `filled + Σ perTrait`.
   - Each claimant rejected adds `−Σ turnAwayPenalty`.
   - If any claimant with the mandate trait is present and the special resource doesn't go to one of them, subtract `penalty` (shown as ⚖️ lawsuit).
5. **Output a trace:** each claimant's outcome plus events (`seated`, `rejected`, `lawsuit`). The replay is driven only by this trace.

### 3.3 Optimal, damage, audit
- `optimal(queue)` is the best score any allocation can reach.
  - Implement a **brute-force reference** and a **fast greedy solver**.
  - A property test proves the two always agree.
- `damage(law, queue) = optimal(queue) − score(law, queue)`. It's always ≥ 0.
- **Troublemaker input space:**
  - Up to 3 extra claimants with up to 2 traits each, which is 16 options per slot (empty included).
  - They're inserted as one block at any position from 0 to n.
  - That comes to about 28k inputs after removing duplicates.
- `audit(law)` returns the worst damage over all legal inputs, the input that caused it, and its signature. **Budget: under 150 ms on the server, enforced by a test.**
- `yield(law)` is the score on `baseQueue`.
- **`final = yield − audit.worst`.** Ties go to the law with fewer clauses.

### 3.4 Breaches and signatures
- A breach is a set of troublemaker slots plus an insertion position. The server re-simulates it and accepts it only if `damage > 0`.
- **Signature** = the sorted troublemaker trait sets plus the penalty causes (lawsuit, or which rejected traits cost points), hashed.
- The **first finder** of a signature that day, decided in a Redis transaction, gets to name it.
- **Hunter score:** for each law breached, your best damage against it, counted once per law. Add **+25** for a first-finder signature.

### 3.5 Loophole naming (no typing)
Two tap-to-spin wheels produce a name like ***"The [Moneybags] [Rush]"***. Each skin has about 40 adjectives and 40 nouns. Players can't type, so there's nothing to moderate.

---

## 4. UI/UX spec

### 4.1 Principles
1. **Thumb zone first.** Primary actions sit in the bottom 40% of the screen; the top is for reading.
2. **One decision per screen.** Pickers open in bottom sheets. No nested menus.
3. **Every action gets feedback within 100 ms:** a press state, then motion, then a silent "thunk" (stamp or jiggle).
4. **Failure is funny.** Show a lawsuit stamp and the weasel, never a red error banner.
5. **Native behavior, own identity.** Follow the system light/dark theme and use the system UI font. The typewriter font is only for display text.

### 4.2 Design tokens (`kit/client/tokens.css`)
| Token | Light | Dark |
|---|---|---|
| `--desk` (background) | `#EFE8DC` | `#14120E` |
| `--paper` (cards) | `#FFFDF7` | `#221F19` |
| `--paper-2` (tray, sheets) | `#F7F1E6` | `#2B2720` |
| `--ink` | `#1E1A15` | `#EEE7DA` |
| `--ink-muted` | `#6A6156` | `#A59C8E` |
| `--rule` | `#D9CFBF` | `#3A352C` |
| `--stamp-red` | `#C4302B` | `#F0675C` |
| `--ok-green` | `#2E7A4E` | `#5DC58C` |
| `--carbon-blue` | `#2A5BA6` | `#7EA4E9` |
| `--gold` | `#B9800F` | `#E2B34A` |

- **Contrast:** ink on paper at least 7:1, muted text at least 4.5:1.
- **Type:**
  - UI text uses `system-ui`.
  - Display text (case titles, stamps, legalese) uses **Courier Prime**, self-hosted and trimmed to Latin characters (about 18 KB), in the expanded view only.
  - The inline view uses `ui-monospace`.
  - Scale: 12 / 14 / 16 / 20 / 24 / 32. Body text is at least 14 px.
- **Spacing and shape:** 4 px grid. Corner radius 10 px on cards, 16 px on sheets. Paper shadow in light mode, a 1 px `--rule` border in dark mode.
- **Motion:**
  - Durations: 120 ms press, 220 ms sheet, 400 ms stamp.
  - Layout spring: stiffness 500, damping 38.
  - Stamp: scales from 1.6 to 1, settles at −8°, with a 2 px shake.
  - With `prefers-reduced-motion`, replays jump to the end state and stamps appear instantly.

### 4.3 Mobile and webview rules (checklist for every screen)
- **Width:** works from **288 px** to 880 px. Expanded content is capped at 480 px and centered on desktop.
- **Expanded height:** `100dvh` plus `env(safe-area-inset-*)` padding. Reserve 48 px at the top for Reddit's controls, and **check this on iOS during P0**.
- **Inline:** fixed 512 px. **No scrolling, tap only, no scroll traps.**
- **Touch targets:** at least **44×44 px**, at least 8 px apart. Also:
  - `touch-action: manipulation`, so there's no double-tap zoom
  - `user-select: none` and `-webkit-touch-callout: none` on game controls
  - the context menu disabled on the Sign button
- **No hover-only information.** Every tooltip must be tappable.
- **Haptics:** `navigator.vibrate(10)` where it's supported (Android). Skip silently on iOS.
- **No sound,** so there's no need for mute rules.
- **Scrolling:** only the middle region of the expanded view scrolls. The header, meter and tabs stay fixed. Use `overscroll-behavior: contain`.

### 4.4 Screens

**A. Inline view (512 px, 5 states)**
```
NEW TODAY                         SIGNED                         CLOSED (past post)
┌───────────────────────────┐    ┌───────────────────────────┐  ┌───────────────────────────┐
│ CASE Nº 14   ◷ 06:12:40   │    │ CASE Nº 14   ◷ 06:12:40   │  │ CASE Nº 13 · CLOSED       │
│ The Gremlin Inn           │    │ Your law  ✒ signed        │  │ Top law: u/ana  +62       │
│ 3 rooms · 6 guests ·      │    │ ⚠ 4 breaches so far       │  │ Precedent: "The Moneybags │
│ 1 weasel 🦦               │    │ Subpoenas left: ●●●○○     │  │ Rush" — u/kit             │
│ [3 guest tokens preview]  │    │ 🔥 streak 3               │  │ You: #41 of 412           │
│ 412 laws · 1,093 breaches │    │                           │  │                           │
│ ┌───────────────────────┐ │    │ ┌───────────────────────┐ │  │ ┌───────────────────────┐ │
│ │   ✒  Draft your law   │ │    │ │   🦦  Keep breaching  │ │  │ │  See verdict          │ │
│ └───────────────────────┘ │    │ └───────────────────────┘ │  │ └───────────────────────┘ │
│   Breach a house law →    │    │   Watch your breaches →   │  │  Today's case →           │
└───────────────────────────┘    └───────────────────────────┘  └───────────────────────────┘
```
- **The other two states:**
  - **Logged out:** stats plus a "Log in to sign" call to action.
  - **Loading:** a skeleton the same shape as the case card.
- **Data:** a single `GET /api/inline` call returning under 1 KB.
- **Bundle:** under **40 KB of gzipped JavaScript**.
- **Animation:** one CSS-only entrance (a stamp landing on "Nº 14").

**B. Expanded shell**
- **Header:** case title, countdown to rollover, 🔥 streak.
- **Bottom tabs:** **Draft · Breach · Court**. The tab bar is 56 px plus the safe-area inset.

**C. Onboarding** (first visit only; tracked by a flag in the user's Redis hash)
1. A full-screen card: *"Someone wrote a law. Break it."* with a **[Show me]** button.
2. The Breach screen, loaded with a house law that has one obvious hole. Coach marks walk through it:
   - *"Give a guest 💰 Pays Double."*
   - *"Add two more."*
   - **[Unleash]**
3. The replay plays: the lawsuit stamp lands and the weasel grins. The caption reads *"That's a loophole. Now write a law nobody can break."*, then the player moves to Draft.

Target: **3 coach marks in about 15 seconds.** Every coach mark can be skipped.

**D. Draft**
```
┌───────────────────────────────┐
│ Yield 70   ⚖ ● ●  Ink ▮▮▯     │ ← sticky meter (animated count-up)
├───────────────────────────────┤
│ TONIGHT: 🧳🧳💰♿👪🎫 (tap = info)│ ← typical night queue
│ ─────────────────────────────  │
│ §1  If  [💰 Pays Double]  →    │ ← tap blank → bottom sheet
│        [Go first]        ⋮    │ ← ⋮ → ↑ ↓ remove
│ §2  If  [🎫 Reservation]  →    │
│        [Go first]        ⋮    │
│ §3  (empty slot, dashed)       │
│ Otherwise: [by arrival]        │
│ ▶ Run tonight                  │ ← plays replay sheet
├───────────────────────────────┤
│ TRAY: [+ Go first] [+ Special] │ ← tap to append clause
│       [+ Last] [+ Turn away]   │
│ ┌───────────────────────────┐  │
│ │  Hold to sign  ◯           │ │ ← 600 ms ring fill
│ └───────────────────────────┘  │
└───────────────────────────────┘
```
- **Adding a clause:** tap a tray card to add it, and the trait sheet opens automatically. Choosing the action and the trait takes two taps.
- **The meter updates on every change** (the engine runs in under 1 ms).
  - Yield counts up or down.
  - Mandate lights turn green, or red with the ⚖ icon, so color is never the only signal.
- **Ink:** the ink meter fills as clauses are added. At zero ink the tray dims, and tapping it shows *"Out of ink — remove a clause."*
- **Legalese view:** tapping the § header flips the card to generated legalese, e.g. *"§1. Notwithstanding any reservation, a guest tendering double remittance…"*
- **Sign:** hold for 600 ms while a ring fills.
  - Releasing early cancels, with a shake.
  - On success, the SIGNED stamp lands, the law locks, and the screen shows *"Ironclad: ??? — revealed at verdict."* The player then moves to Breach.
- **Accessibility:** holding Space or Enter also signs, and the button has a screen-reader label.

**E. Replay sheet** (shared by Draft and Breach)
- **Layout:** a resource row at the top, the claimant queue as round tokens below, troublemakers marked with a 🦦 badge.
- **Animation:** claimants move one at a time into a resource or onto a "Turned away" pile, about 350 ms each. **The whole replay takes 4 seconds at most.**
- **Controls:** tap anywhere to skip to the end. There's a 2× speed toggle.
- **End card:** a 3-line score breakdown, a stamp (APPROVED or LAWSUIT), and the damage dealt.

**F. Breach**
```
┌───────────────────────────────┐
│ 🧑 u/innkeeper42 · 2 breaches  │ ← snoovatar + name, ‹ › to switch laws
│ §1 💰→first  §2 🎫→first        │
│ Otherwise: arrival            │
├───────────────────────────────┤
│ YOUR TROUBLEMAKERS (3 max)     │
│ [🦦 ①: 💰 ♿] [🦦 ②: 💰] [ + ]  │ ← tap slot → trait chips (max 2)
│ Insert at: ◀ before guest 1 ▶ │
│ ┌───────────────────────────┐  │
│ │  🦦 Unleash (●●●○○)       │  │
│ └───────────────────────────┘  │
└───────────────────────────────┘
```
- **The deck:** about 5 laws, preferring those with the fewest breaches. House laws fill it when there aren't enough players.
- **After Unleash:** the replay plays, then one of three results:
  - **Damage, first finder:** *"Loophole! +38"*, then the naming wheel opens.
  - **Damage, already known:** *"Known loophole: The Moneybags Rush (first found by u/kit)."*
  - **No damage:** an OVERRULED stamp. The subpoena is still used up.
- **Out of subpoenas:** the day-end card appears, with a summary, the countdown, and *"Come back for the verdict."*

**G. Court**
- **Today:**
  - your law, with its Yield and *"Ironclad: sealed 🔒"*
  - the breaches against it, each tappable to replay
  - the live hunter leaderboard
  - precedents found so far
- **Yesterday (the verdict):**
  - your final score and rank
  - the top 5 makers, each law tappable to view
  - the top hunters
  - the **worst damage found against your law**, with a replay: *"Here's how they'd have gotten you."*
- **Stats:** streak, best rank, number of loopholes named.

### 4.5 States on every screen
- **Loading:** skeletons shaped like the real content. Never spinners.
- **Network error:** a toast, *"Lost the paperwork. Retry?"*, with a retry button. Draft edits stay in memory.
- **Empty deck:** can't happen, because house laws are always available.
- **Already signed** (for example, a race between two devices): the server returns the stored law and the UI switches to its signed state.

### 4.6 Copy tone
Deadpan bureaucratic voice, **8 words or fewer** per line. Examples: *"Motion denied." "Out of ink." "The weasel thanks you." "Case closed."* No moralizing, no "correct" or "wrong", no Reddit in-jokes.

### 4.7 Performance budgets (enforced in CI)
| Item | Budget |
|---|---|
| Inline JS (gzip) | ≤ 40 KB |
| Inline first content | < 1 s |
| Expanded JS (gzip) | ≤ 170 KB (`LazyMotion`, individually imported Lucide icons) |
| Expanded font | 18 KB, preloaded |
| Lighthouse mobile (inline) | > 80 (target 90) |
| Engine audit | < 150 ms |
| API responses | < 300 ms |

---

## 5. Server API (Express, every input validated with Zod)

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/inline` | Inline view state | Case info, counts, your status, streak, countdown. Under 1 KB. |
| `GET /api/case` | Full state for the expanded view | Scenario, your law (if signed), subpoenas left, onboarding flag |
| `POST /api/sign` | Sign today's law | Validates against ink and allowed traits. Runs yield and audit, stores the law. A transaction enforces one law per user per day. Adds the law to `lb:makers` (hidden). |
| `GET /api/deck` | About 5 laws to breach | Excludes your own. Fewest breaches first. Falls back to house laws. |
| `POST /api/breach` | Submit a breach | Checks the trait budget and subpoenas. The server simulates it. Records the signature in a transaction. Updates the hunter score. |
| `POST /api/name` | Name a loophole | First finder only, once. Words must come from the allowed lists. |
| `GET /api/court?day=` | Court data | Maker results stay hidden for the current day |
| `POST /internal/cron/daily` | Daily scheduler job | Idempotent |
| `POST /internal/menu/open-case` | Moderator fallback | Same function as the cron job |

**Rules**
- The client never sends scores. The server derives everything from the law or breach plus that day's scenario.
- `day` always comes from the server clock or `postData`, never from the client.

---

## 6. Redis layout (sorted sets and hashes only; there are no plain sets or lists)

```
case:{day}                  hash  postId, scenarioId, lawCount, breachCount
law:{day}:{uid}             hash  law(json), yield, final, worst(json), breaches, createdAt
laws:{day}:byBreaches       zset  uid → breach count            (deck building)
house:{day}                 hash  houseId → law json           (written by cron)
breach:{day}:{uid}          zset  hunterUid → best damage      (breaches against uid's law)
sig:{day}                   hash  signature → json{finder, name, firstDamage}
sigs:{day}:byTime           zset  signature → timestamp        (precedent list)
lb:makers:{day}             zset  uid → final                  (hidden until the day closes)
lb:hunters:{day}            zset  uid → points
user:{uid}                  hash  streak, lastSignDay, onboarded, bestRank, named, flairTitles
userday:{day}:{uid}         hash  subpoenasUsed, hunterPoints
```

---

## 7. Content: 16 scenarios, 4 skins

| Skin | Resources (normal / special) | Traits (mandate trait first) |
|---|---|---|
| **Gremlin Inn** | rooms / accessible room | ♿ needs access, 🎫 reservation, 💳 prepaid, 💰 pays double, 👪 family |
| **Last Lifeboat** | seats / seat by the medic | 🩹 injured, 👶 child, ⚓ captain, 🪙 bribe, 🚣 rower |
| **Dragon Garage** | bays / fireproof bay | 🔥 fire-breather, 🐣 hatchling, 🎟 monthly pass, 💎 pays in gold, 👑 VIP |
| **Wizard Cafeteria** | trays / allergen-free tray | 🥜 allergy, 🎓 prefect, 🌅 early bird, 🪄 pays in galleons, 🐸 first-year |

- **Rotation:** Inn → Lifeboat → Garage → Cafeteria. Each skin gets 4 variants that differ in capacity (2–4 normal), ink (2–4) and values.
- **Difficulty** rises from 1 to 3 across each skin's variants, shown as ✒, ✒✒ or ✒✒✒.
- **Validator** (`tools/validate-scenarios.ts`, also run as a test). Each scenario must:
  - pass the Zod schema
  - have **at least 3 distinct exploit signatures** against naive one-clause laws
  - have **no law that has both the top Yield and zero damage**, so there's always a tradeoff
  - have every house law breakable
  - keep the audit under 150 ms

  The validator also writes each scenario's `par` values.
- **House laws:** each scenario gets the 3 naive laws that take the most damage, generated automatically rather than written by hand.

---

## 8. Testing

- **Engine (Vitest + fast-check) properties:**
  - the same law and input always give the same result
  - no resource is allocated twice
  - damage ≥ 0
  - the fast solver matches brute force
  - the audit's worst case is ≥ any random breach
  - the signature doesn't depend on troublemaker order
- **Content:** `validate-scenarios` runs as a test.
- **Server:** thin routes over pure handlers, tested against an in-memory Redis fake. Backend calls don't work in local dev, so integration testing happens in Playtest.
- **Device matrix:**
  - Reddit app on Android and iOS, in light and dark mode
  - desktop web at 288 px and at full width
  - logged out
  - each covering the full loop, rotation, and a next-day return (using a dev-only day offset)
- **Lighthouse** on the inline view before submission.

---

## 9. Agent breakdown (hub and spoke; the user talks only to Main)

| Phase | Owner | Deliverable | Done when |
|---|---|---|---|
| **P0** (~1.5 h) | **Main** (Opus) | Scaffold from the React template. Two Vite entries. `devvit.json` (Redis, scheduler, menu, 2 entrypoints). `SPEC.md` (this plan). **Frozen `shared/types.ts`**. `day.ts`, tokens CSS, mock data. | Both entries render in Playtest on a real phone |
| **P1a** | **Engine** (Sonnet, worktree) | simulate, optimal (brute force + fast), audit, signature, legalese, fast-check tests, validator, 4 seed scenarios | All tests green; audit < 150 ms |
| **P1b** | **UI** (Sonnet, worktree) | Kit components (BottomSheet, Toast, Stamp, Tabs, HoldButton). Draft, Replay, Breach, Court, Onboarding. All inline states. SVG weasel and stamps, dark mode. | Builds; every screen and state renders from mocks at 288 and 430 px; within bundle budgets |
| **P1c** | **Main** | Express routes, Redis, transactions, cron, menu, flair, streaks | Handler tests green |
| **P2** | **Content** (Haiku) | 12 more scenarios plus word lists, checked against the validator | Validator passes all 16 |
| **P2** | **Main** | Merge; swap mocks for the API; run the engine in the client | Full loop works in Playtest |
| **P3** | **Main + user** | Device pass, polish, Lighthouse, README, demo post, video under 1 minute | Submission checklist complete |

**Coordination rules**
- At most 2 subagents run at once.
- Agents receive only the relevant `SPEC.md` sections and `types.ts`, never the conversation history, in prompts of about 1–2k tokens.
- They report to Main in about 10 lines, not to each other.
- Only Main changes `types.ts` after P0.
- No research, reviewer or QA agents. One `/code-review low` at the end.

---

## 10. Timeline (about 2.5 days)

| Block | Work |
|---|---|
| Day 1 AM | P0 |
| Day 1 PM | P1a, P1b and P1c in parallel |
| Day 2 AM | Finish P1; P2 content |
| Day 2 PM | Integration, first full device pass |
| Day 3 (½ day) | Polish, Lighthouse, submission |

**If time runs short, cut in this order:**
1. flair
2. legalese flip
3. 2× replay toggle
4. drop to 2 skins (8 scenarios looped)
5. naming wheels (switch to auto-generated names)

**Never cut:** Breach, the replay, the onboarding breach, the inline states, dark mode.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Expanded mode or Reddit's controls behave unexpectedly on iOS | Test on a device at the end of P0, before any UI work |
| The audit is too slow | Remove duplicate inputs, use the fast solver, gate on a performance test |
| Inline Lighthouse score below 80 | Separate bundle, no fonts, CSS-only animation |
| The cron job doesn't run | The day comes from the clock and the cron only creates the post; moderator menu fallback |
| The game feels empty during judging | House laws plus about 10 seeded laws from test accounts |
| One strategy dominates | The validator's tradeoff check; difficulty rotation |
| Offensive loophole names | Word lists only |

---

## 12. Submission checklist

- [ ] `devvit upload` (private). **Not** `publish`. Keep the app available through Dec 16.
- [ ] Public test subreddit with fewer than 200 members, with the demo post live
- [ ] Posts running every day through Dec 16 (check the cron)
- [ ] README in the app root
- [ ] Devpost entry: app listing link, demo post link, description
- [ ] Video under 1 minute: inline → onboarding breach → draft → sign → breach → verdict
- [ ] Confirm the judging criteria and requirements on the official Devpost rules page

---

## Reference

- The Devvit docs are on GitHub: https://github.com/reddit/devvit-docs. Read them as raw files; developers.reddit.com and Devpost block automated fetching.
- **Platform limits:**
  - **Requests:** 30 s per request; 4 MB request and 10 MB response payloads.
  - **Redis:** 100 MB for unpublished apps; transactions time out after 5 s; no pipelining.
  - **Storage and messaging:** `postData` holds 2 KB; realtime messages up to 1 MB, 100 per second.
  - **Scheduler:** at most 10 recurring jobs.

---

## 13. SIMPLE MODE (2026-11-30, supersedes conflicting parts of §3–§4)

Playtest showed the concept was too complex. Rules are now:
- **Rule actions:** only `first` ("Let in first"), `special` ("Give the {specialLabel}"), `turnAway` ("Turn away"). No `last`. Fallback is always `arrival` ("Everyone else: first come, first served") — no fallback picker. Constants: `RULE_ACTIONS`, in types.ts.
- **Cheating:** up to 3 fake guests, **1 tag each**, who always **cut to the front** of the line (`position` is always `CUT_POSITION` = 0). No position picker, no tag pairs.
- **House laws** are 3 varied 1-rule laws (different tags/actions).

**Player-facing vocabulary** (use everywhere in UI copy; code identifiers stay as-is):
| Code | UI word |
|---|---|
| law | **rule** ("your rule", "The House's rule") |
| Draft tab | **Write** |
| Breach tab | **Cheat** |
| Court tab | **Results** |
| yield | **Score** ("Tonight's score") |
| damage | **Damage** ("cost the innkeeper N points") |
| subpoenas | **cheats left** |
| troublemaker | **fake guest** 🦦 |
| ironclad / final | **Cheat-proof score** = Score − worst damage |
| loophole / precedent | **loophole** |

**Explaining the game (the #1 priority):**
1. **3-card intro** (first visit, skippable, before the onboarding cheat):
   - "4 rooms. 6 guests. You decide who gets in." (show resource row + queue tokens)
   - "Others sneak in fake guests 🦦 to break your rule."
   - "Best rule: scores high and can't be cheated."
2. **"?" button** in the header → bottom sheet "How to play": the 3 lines above, then a **points table built from the scenario** (per tag: "+X if seated", "−Y if turned away"; "+filled per guest seated"; "⚖ −penalty if a {mandate icon} guest doesn't get the {specialLabel}"), then "Your final = Score − the worst cheat anyone could find. Revealed tomorrow."
3. **Write screen:** each rule reads as a plain sentence: "If guest is 🎫 Reservation → Let in first". Under the rules, a fixed line "Everyone else: first come, first served." A compact legend chip row showing each tag's +/− values (tap a tag → its info).
4. **Every replay end card** shows a plain breakdown: "Seated 4 guests +76", "Turned away 🎫 −12", "⚖ Lawsuit −25", total. For cheats also: "A perfect innkeeper would score X. This rule scored Y. Damage: X−Y."
5. **Cheat screen** header line: "Add fake guests. They cut to the front. Make the rule fail." Each fake-guest slot = pick ONE tag.
6. Onboarding coach marks updated to the new flow (pick a tag for fake guest 1 → add two more → Cheat!).

---

## 14. DOORMAN FIRST (2026-11-30, supersedes §13's intro/onboarding and tab names)

Playtest: even simplified, players didn't know *what to do*. Fix = teach by doing, as a 3-step day with one story:
**"You run the door. Tonight you're off duty — leave a note. Cheaters will try to exploit notes."**

### The day = 3 numbered steps (+ Results)
Bottom tabs become a **stepper**: `1 Seat` · `2 Note` · `3 Cheat` · `Results`. A step shows ✓ when done. On boot, open the first unfinished step. Each step's header is ONE plain instruction line.

**Step 1 — Seat (the Doorman).** "Tonight's guests. Tap who gets a room."
- Top: the rooms row: `normal` room slots + 1 special slot labelled with the mandate icon (e.g. "♿ room"). Below: the line of guests (tokens with tags; tap-and-hold or ⓘ for tag info).
- Interaction (tap only): one room slot is "selected" (highlight; default = first empty slot, special slot last). Tap a guest → seated in the selected slot, selection advances to next empty slot. Tap a room slot to select it (or, if filled, to send that guest back to the line). Guests not seated are turned away.
- Live mini score as you go. Button **"Open the doors"** → scored with `scoreSeating(s, s.baseQueue, seating)`; show the receipt (reuse replay end-card lines: Seated N +X, Turned away … −Y, ⚖ Lawsuit −Z, Score) and **"Best possible: B"** where `B = bestSeatingScore(s, s.baseQueue)`. If score == B: "Perfect night." stamp. Else: "Try again" (unlimited) or continue.
- This step is purely client-side (no API). Persist "done today" + best score in localStorage keyed by day (try/catch).
- CTA after first attempt: **"Next: leave a note for tonight →"**.

**Step 2 — Note (was Write).** Header: "You're off tonight. Leave the doorman a note." Sub-line: "Cheaters 🦦 will cut the line to exploit it."
- Same rule builder as now, but phrased as a note: "1. If a guest is 🎫 Reservation → let them in first". Footer line: "Everyone else: first come, first served."
- "Test tonight" runs the note on tonight's real line and shows the receipt + "You scored A by hand. Your note scores N." (if step 1 done).
- Hold to sign → **"Note locked in."** Then: "Next: cheat someone's note →".

**Step 3 — Cheat (was Breach).** Header: "Send fake guests 🦦 to the front. Make a note fail." Unchanged mechanics (1 tag per fake guest, ≤3, cut to front). Receipt line: "The best possible night was X. This note scored Y. Damage: X−Y." Stamps LOOPHOLE / RULE HELD.

**Results** (was Court): unchanged content, plain words.

### First-time onboarding
- Delete the 3 intro cards and the separate practice-cheat onboarding. **Step 1 IS the tutorial**: first time only, 2 coach marks: (a) "Tap a guest to give them a room." (b) after the first seat: "♿ guests need the ♿ room, or you get sued." (use mandate icon/label). Skippable.
- On first entry to Step 2 and Step 3, one coach mark each with the header line. Mark `onboarded` (POST /api/onboarded) after Step 1's first "Open the doors".
- Keep the "?" how-to sheet, rewritten as the 3 steps + points table.

### Inline (feed card)
- New today: title, "Step 1: seat tonight's guests" + guest token row preview; button **"🛎 Start your shift"**.
- Signed: "Your note: N cheats so far" + "🦦 Cheat a note →".

---

## 15. DAILY TWISTS (2026-11-30)
Each day = base scenario (16-day rotation) × twist (5-day rotation) → 80 distinct days. `scenarioForDay(day)` returns `'{base}~{twist}'` (e.g. `inn-1~vip`), resolved by `scenarioById`. Twists (`src/shared/scenarios/twists.ts`): 🕵 Inspector visiting (lawsuit ×2), ✨ VIP night (richest tag ×2), 🚧 Closed for repairs (−1 normal), ⏰ Rush hour (+2 guests: richest tag, mandate tag), ⭐ Review week (turn-away penalties ×2). All 80 combos pass the validator (test). UI: twist strip under the header on every step; inline card shows "✨ Tonight: VIP night".
