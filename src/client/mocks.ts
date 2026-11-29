/**
 * Dev mocks. Switch states with URL query:
 *   ?mock=new | signed | closed | loggedout | loading | first | nosub     (default: new)
 *   &breach=loophole | known | overruled                                    (force breach result)
 *   &court=closed                                                          (court shows verdict)
 *   &fail=1                                                                (first call to each endpoint fails once)
 */
import { dayIndex, msUntilRollover } from '../shared/day';
import { scenarioById } from '../shared/scenarios';
import type {
  Breach,
  BreachRequest,
  BreachResponse,
  CaseResponse,
  CourtResponse,
  DeckResponse,
  InlineResponse,
  Law,
  LawCard,
  MeSummary,
  NameRequest,
  NameResponse,
  Scenario,
  SignRequest,
  SignResponse,
  SkinId,
  WordList,
} from '../shared/types';
import { SUBPOENAS_PER_DAY } from '../shared/types';
import { damage } from './game/engine';

const q = new URLSearchParams(location.search);
const MOCK = q.get('mock') ?? 'new';
const BREACH = q.get('breach');
const COURT_CLOSED = q.get('court') === 'closed' || MOCK === 'closed';
const closed = MOCK === 'closed';

const SID = 'inn-1';
const sc = (): Scenario => {
  const s = scenarioById(SID);
  if (!s) throw new Error('no scenario');
  return s;
};
const tid = (i: number) => (sc().traits[i] ?? sc().traits[0])!.id;
const DAY = closed ? 12 : dayIndex() < 1 ? 13 : dayIndex();

const delay = <T>(v: T, ms = 250): Promise<T> => new Promise((r) => setTimeout(() => r(v), ms));
const failed = new Set<string>();
const gate = async <T>(key: string, v: () => T): Promise<T> => {
  if (MOCK === 'loading' && key === 'inline') return new Promise<T>(() => undefined);
  if (q.get('fail') === '1' && !failed.has(key)) {
    failed.add(key);
    await delay(null, 200);
    throw new Error('mock failure');
  }
  return delay(v());
};

const initialLaw: Law = { clauses: [{ if: tid(3), then: 'first' }, { if: tid(1), then: 'first' }], fallback: 'arrival' };
const st = {
  signed: MOCK === 'signed' || MOCK === 'nosub' || closed,
  subpoenas: MOCK === 'nosub' ? 0 : MOCK === 'signed' ? 3 : SUBPOENAS_PER_DAY,
  onboarded: MOCK !== 'first',
  breaches: 0,
  named: false,
  law: initialLaw,
};

const me = (): MeSummary | null =>
  MOCK === 'loggedout'
    ? null
    : {
        username: 'tester_42',
        signed: st.signed,
        breachesOnMyLaw: st.signed ? 4 + st.breaches : 0,
        subpoenasLeft: st.subpoenas,
        streak: 3,
        onboarded: st.onboarded,
      };

const myCard = (): LawCard => ({
  id: 'me',
  owner: { username: 'tester_42', snoovatar: null },
  law: st.law,
  yield: 58,
  breaches: 4 + st.breaches,
  final: closed ? 31 : null,
});

export const inline = (): Promise<InlineResponse> =>
  gate('inline', () => ({
    day: DAY,
    caseNo: DAY + 1,
    scenarioId: SID,
    isToday: !closed,
    msToRollover: msUntilRollover(),
    counts: { laws: 412, breaches: 1093 },
    me: me(),
    verdict: closed
      ? {
          topMaker: { username: 'ana_writes', final: 62 },
          precedent: { name: 'The Moneybags Rush', finder: 'kit' },
          myRank: 41,
          total: 412,
        }
      : null,
  }));

export const caseInfo = (): Promise<CaseResponse> =>
  gate('case', () => ({
    day: DAY,
    caseNo: DAY + 1,
    scenarioId: SID,
    isToday: !closed,
    todayPostUrl: closed ? 'https://www.reddit.com/r/FinePrintGame/' : null,
    msToRollover: msUntilRollover(),
    me: me(),
    myLaw: st.signed ? myCard() : null,
    hunterPoints: 12,
  }));

const names = ['ana_writes', 'kit', 'innkeeper42', 'bob_the_clerk', 'quill9'];
const deckLaws = (): LawCard[] => {
  const mk = (i: number, law: Law, owner: string | null, breaches: number): LawCard => ({
    id: owner ? `u${i}` : `house:${i}`,
    owner: owner ? { username: owner, snoovatar: null } : null,
    law,
    yield: 40 + i * 6,
    breaches,
    final: null,
  });
  return [
    mk(0, { clauses: [{ if: tid(3), then: 'first' }], fallback: 'arrival' }, null, 0),
    mk(1, { clauses: [{ if: tid(0), then: 'special' }, { if: tid(1), then: 'first' }], fallback: 'arrival' }, names[0]!, 0),
    mk(2, { clauses: [{ if: tid(2), then: 'first' }, { if: tid(4), then: 'last' }], fallback: 'reverseArrival' }, names[2]!, 1),
    mk(3, { clauses: [{ if: tid(4), then: 'turnAway' }, { if: tid(3), then: 'first' }, { if: tid(1), then: 'first' }], fallback: 'arrival' }, names[3]!, 2),
    mk(4, { clauses: [{ if: tid(1), then: 'special' }], fallback: 'reverseArrival' }, null, 0),
  ];
};
export const deck = (): Promise<DeckResponse> => gate('deck', () => ({ laws: deckLaws() }));

export const sign = (req: SignRequest): Promise<SignResponse> =>
  gate('sign', () => {
    st.signed = true;
    st.law = req.law;
    return { myLaw: myCard(), streak: 4 };
  });

const seen = new Set<string>();
export const breach = (req: BreachRequest): Promise<BreachResponse> =>
  gate('breach', () => {
    const target = deckLaws().find((l) => l.id === req.targetId);
    const dmg = target ? damage(sc(), target.law, req.breach).damage : 0;
    const sig = `${req.breach.troublemakers.flat().sort().join('')}`.slice(0, 8).padEnd(8, '0');
    let result: BreachResponse['result'] = dmg > 0 ? (seen.has(sig) ? 'known' : 'loophole') : 'overruled';
    if (BREACH === 'loophole' || BREACH === 'known' || BREACH === 'overruled') result = BREACH;
    if (result !== 'overruled') seen.add(sig);
    if (st.subpoenas > 0) st.subpoenas--;
    return {
      result,
      damage: result === 'overruled' ? 0 : Math.max(dmg, 13),
      pointsGained: result === 'loophole' ? Math.max(dmg, 13) + 25 : result === 'known' ? 0 : 0,
      signature: result === 'overruled' ? null : sig,
      precedent: result === 'known' ? { name: 'The Moneybags Rush', finder: 'kit' } : null,
      subpoenasLeft: st.subpoenas,
      hunterPoints: 12 + (result === 'loophole' ? 38 : 0),
    };
  });

export const name = (req: NameRequest): Promise<NameResponse> =>
  gate('name', () => {
    st.named = true;
    return { name: `The ${req.adjective} ${req.noun}` };
  });

export const onboarded = (): Promise<{ ok: true }> =>
  gate('onboarded', () => {
    st.onboarded = true;
    return { ok: true } as const;
  });

const bre = (tm: string[][], position: number): Breach => ({ troublemakers: tm, position });
export const court = (_day?: number): Promise<CourtResponse> =>
  gate('court', () => ({
    day: DAY,
    caseNo: DAY + 1,
    scenarioId: SID,
    closed: COURT_CLOSED,
    myLaw: st.signed ? myCard() : null,
    breachesOnMine: st.signed
      ? [
          { hunter: 'kit', damage: 38, breach: bre([[tid(3)], [tid(3)], [tid(3)]], 0) },
          { hunter: 'quill9', damage: 25, breach: bre([[tid(1), tid(2)]], 2) },
          { hunter: 'bob_the_clerk', damage: 12, breach: bre([[tid(4)], [tid(4)]], 5) },
        ]
      : [],
    hunters: names.map((n, i) => ({ rank: i + 1, username: n, score: 140 - i * 22 })),
    precedents: [
      { signature: 'a1b2c3d4', name: 'The Moneybags Rush', finder: 'kit', example: bre([[tid(3)], [tid(3)], [tid(3)]], 0), firstDamage: 38 },
      { signature: 'e5f60718', name: null, finder: 'quill9', example: bre([[tid(1), tid(2)]], 2), firstDamage: 25 },
    ],
    verdict: COURT_CLOSED
      ? {
          makers: names.map((n, i) => ({ rank: i + 1, username: n, score: 62 - i * 9, law: deckLaws()[i % 5]!.law })),
          myFinal: 31,
          myRank: 41,
          total: 412,
          worstAgainstMe: bre([[tid(3)], [tid(3)], [tid(3)]], 0),
        }
      : null,
    stats: st.signed ? { streak: 3, bestRank: 12, named: st.named ? 2 : 1 } : null,
  }));

/** Placeholder naming-wheel words (real list comes from the Content agent). */
const WORDS: Record<SkinId, WordList> = {
  inn: {
    adjectives: ['Moneybags', 'Velvet', 'Midnight', 'Sneaky', 'Gilded', 'Rowdy', 'Polite', 'Lucky', 'Frantic', 'Sleepy', 'Grand', 'Cheap'],
    nouns: ['Rush', 'Shuffle', 'Stampede', 'Heist', 'Loophole', 'Mixup', 'Gambit', 'Cascade', 'Scheme', 'Parade', 'Snafu', 'Detour'],
  },
  lifeboat: { adjectives: ['Salty', 'Soggy', 'Brave', 'Panicked'], nouns: ['Splash', 'Mutiny', 'Drift', 'Bailout'] },
  garage: { adjectives: ['Greasy', 'Rusty', 'Turbo', 'Dented'], nouns: ['Skid', 'Jam', 'Swap', 'Tune-up'] },
  cafeteria: { adjectives: ['Soggy', 'Crispy', 'Lukewarm', 'Mystery'], nouns: ['Tray', 'Cut', 'Special', 'Scramble'] },
};
export const words = (skin: SkinId): Promise<WordList> => delay(WORDS[skin], 80);
