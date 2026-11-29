/**
 * THE CONTRACT. Frozen after P0 — only Main edits this file.
 * Imported by client, server, engine and tools. No runtime code except constants.
 */

// ───────────────────────── Engine / game rules ─────────────────────────

export type TraitId = string;
export type SkinId = 'inn' | 'lifeboat' | 'garage' | 'cafeteria';
export type Action = 'first' | 'special' | 'last' | 'turnAway';
export type Fallback = 'arrival' | 'reverseArrival';

export type Clause = { if: TraitId; then: Action };
export type Law = { clauses: Clause[]; fallback: Fallback };

export type Claimant = {
  id: string; // 'b0'..'b5' for base queue, 't0'..'t2' for troublemakers
  traits: TraitId[];
  arrival: number; // 0-based position in the final queue (after insertion)
  troublemaker?: boolean;
};

export type TraitDef = {
  id: TraitId;
  label: string; // e.g. "Pays double" (≤ 16 chars)
  icon: string; // single emoji
  blurb: string; // ≤ 8 words, shown in info sheet
};

export type Scenario = {
  id: string; // e.g. 'inn-1'
  skin: SkinId;
  title: string; // "The Gremlin Inn"
  blurb: string; // ≤ 12 words
  resources: { normal: number; special: 1 };
  normalLabel: string; // "room"  (singular, lowercase)
  specialLabel: string; // "accessible room"
  claimantLabel: string; // "guest"
  traits: TraitDef[]; // 4–5; traits[0] is the mandate trait
  baseQueue: Claimant[]; // 5–6 claimants, arrival 0..n-1, no troublemaker flag
  values: {
    filled: number; // points per claimant served
    perTrait: Record<TraitId, number>; // bonus when a claimant with this trait is served
    turnAwayPenalty: Record<TraitId, number>; // cost when a claimant with this trait is rejected
  };
  mandate: { specialTo: TraitId; penalty: number };
  budget: { slots: 3; traitsPer: 1 | 2 };
  ink: 2 | 3 | 4; // max clauses
  difficulty: 1 | 2 | 3;
  par?: { bestFinal: number; bestYield: number }; // written by the validator
  twist?: Twist; // today's twist (applied at runtime by scenarioForDay; never in JSON)
};

export type TwistId = 'inspector' | 'vip' | 'repairs' | 'rush' | 'reviews';
export type Twist = { id: TwistId; icon: string; title: string; blurb: string };

/** A breach: up to `budget.slots` troublemakers (each 1..traitsPer distinct traits), inserted as one block. */
export type Breach = {
  troublemakers: TraitId[][]; // length 1..3, each inner length 1..2, distinct traits, ordered
  position: number; // 0..baseQueue.length — block inserted before base claimant at this index
};

export type Placement = 'special' | 'normal' | 'rejected';

/** One step of the replay, in allocation order (turned-away claimants first, then the ordered queue). */
export type TraceStep = {
  claimantId: string;
  rule: number; // index of matched clause, or -1 for fallback
  action: Action | 'fallback';
  to: Placement;
  slot: number; // 0-based index within the resource kind; -1 if rejected
  delta: number; // points this step contributed (+served value / −reject penalty)
};

export type SimResult = {
  queue: Claimant[]; // the queue that was simulated (arrival-ordered)
  steps: TraceStep[];
  lawsuit: boolean; // mandate violated
  breakdown: { served: number; rejected: number; lawsuit: number }; // rejected & lawsuit are ≤ 0
  score: number; // served + rejected + lawsuit
};

export type DamageResult = {
  damage: number; // optimal − score, ≥ 0
  optimal: number;
  sim: SimResult;
};

export type AuditResult = {
  worst: number; // max damage over all legal breaches (0 = ironclad)
  breach: Breach | null; // an input achieving `worst` (null if worst == 0)
  signature: string | null;
};

/**
 * Engine public API — implemented in src/shared/engine/index.ts (pure, deterministic, no Devvit imports).
 *
 *   validateLaw(s, law): string | null                 // null = ok; else short reason
 *   validateBreach(s, b): string | null
 *   buildQueue(s, b?: Breach): Claimant[]              // base queue with troublemakers inserted, arrivals re-numbered
 *   simulate(s, law, queue): SimResult
 *   optimal(s, queue): number                          // fast solver (== optimalBrute, property-tested)
 *   optimalBrute(s, queue): number
 *   damage(s, law, b: Breach): DamageResult
 *   lawYield(s, law): number                           // simulate on baseQueue
 *   audit(s, law): AuditResult                         // < 150 ms
 *   finalScore(s, law): { yield: number; worst: number; final: number; audit: AuditResult }
 *   signature(s, b: Breach, sim: SimResult): string    // order-invariant, 8 hex chars
 *   houseLaws(s): Law[]                                // 3 naive laws with the most audit damage
 *   legalese(s, law): string[]                         // one sentence per clause + fallback
 *   describeClause(s, clause): string                  // short plain text: "💰 Pays double → go first"
 */

// ───────────────────────── Daily / content ─────────────────────────

export type WordList = { adjectives: string[]; nouns: string[] }; // ~40 each, ≤ 12 chars, Title Case
export type SkinWords = Record<SkinId, WordList>;

// ───────────────────────── API contract ─────────────────────────

export type ApiError = { error: string };

export type PublicUser = { username: string; snoovatar: string | null };

export type MeSummary = {
  username: string;
  signed: boolean;
  breachesOnMyLaw: number;
  subpoenasLeft: number;
  streak: number;
  onboarded: boolean;
};

/** GET /api/inline — < 1 KB */
export type InlineResponse = {
  day: number;
  caseNo: number;
  scenarioId: string;
  isToday: boolean; // false → this post is a past (closed) day
  msToRollover: number;
  counts: { laws: number; breaches: number };
  me: MeSummary | null; // null = logged out
  verdict: {
    // only when !isToday
    topMaker: { username: string; final: number } | null;
    precedent: { name: string; finder: string } | null;
    myRank: number | null;
    total: number;
  } | null;
};

export type LawCard = {
  id: string; // user id, or 'house:0'..'house:2'
  owner: PublicUser | null; // null = house law ("The House")
  law: Law;
  yield: number;
  breaches: number;
  final: number | null; // only revealed once the day is closed
};

/** GET /api/case — expanded view boot. Scenario itself is bundled client-side (SCENARIOS by id). */
export type CaseResponse = {
  day: number;
  caseNo: number;
  scenarioId: string;
  isToday: boolean;
  todayPostUrl: string | null; // for "Go to today's case →" on past posts
  msToRollover: number;
  me: MeSummary | null;
  myLaw: LawCard | null;
  hunterPoints: number;
};

/** POST /api/sign */
export type SignRequest = { law: Law };
export type SignResponse = { myLaw: LawCard; streak: number };

/** GET /api/deck — ~5 laws, fewest breaches first, never your own. House laws fill gaps. */
export type DeckResponse = { laws: LawCard[] };

/** POST /api/onboarded — marks onboarding done (no body). Returns { ok: true }. */

/** POST /api/breach */
export type BreachRequest = { targetId: string; breach: Breach };
export type BreachResponse = {
  result: 'loophole' | 'known' | 'overruled'; // loophole = first finder of this signature today
  damage: number;
  pointsGained: number; // hunter points added by this breach
  signature: string | null;
  precedent: { name: string | null; finder: string } | null; // for 'known'
  subpoenasLeft: number;
  hunterPoints: number;
};

/** POST /api/name — first finder only, once. Words must be in that skin's WordList. */
export type NameRequest = { signature: string; adjective: string; noun: string };
export type NameResponse = { name: string }; // "The Moneybags Rush"

export type LbRow = { rank: number; username: string; score: number };

export type Precedent = {
  signature: string;
  name: string | null; // null until named
  finder: string;
  example: Breach;
  firstDamage: number;
};

/** GET /api/court?day= */
export type CourtResponse = {
  day: number;
  caseNo: number;
  scenarioId: string;
  closed: boolean;
  myLaw: LawCard | null;
  breachesOnMine: { hunter: string; damage: number; breach: Breach }[]; // top 10 by damage
  hunters: LbRow[]; // top 10
  precedents: Precedent[]; // newest first, ≤ 20
  verdict: {
    // only when closed
    makers: (LbRow & { law: Law })[]; // top 5
    myFinal: number | null;
    myRank: number | null;
    total: number;
    worstAgainstMe: Breach | null; // audit's worst input against my law
  } | null;
  stats: { streak: number; bestRank: number | null; named: number } | null;
};

// ───────────────────────── Constants ─────────────────────────

export const SUBPOENAS_PER_DAY = 5;
export const FIRST_FINDER_BONUS = 25;
export const DECK_SIZE = 5;

/** Simple mode: rules may only use these actions; fallback is always 'arrival'. */
export const RULE_ACTIONS: readonly Action[] = ['first', 'special', 'turnAway'];
/** Simple mode: fake guests always cut to the very front of the line. */
export const CUT_POSITION = 0;
