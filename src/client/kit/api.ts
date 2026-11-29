import type {
  BreachRequest,
  BreachResponse,
  CaseResponse,
  CourtResponse,
  DeckResponse,
  InlineResponse,
  NameRequest,
  NameResponse,
  SignRequest,
  SignResponse,
  SkinId,
  WordList,
} from '../../shared/types';

/** Mocks only when the URL has ?mock=… (local preview). Real server otherwise; mocks chunk is lazy-loaded.  */
export const USE_MOCKS = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mock');

const call = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, {
    method,
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
};

const mocks = () => import('../mocks');

export const api = {
  inline: (): Promise<InlineResponse> => (USE_MOCKS ? mocks().then((m) => m.inline()) : call('GET', '/api/inline')),
  case: (): Promise<CaseResponse> => (USE_MOCKS ? mocks().then((m) => m.caseInfo()) : call('GET', '/api/case')),
  deck: (): Promise<DeckResponse> => (USE_MOCKS ? mocks().then((m) => m.deck()) : call('GET', '/api/deck')),
  court: (day?: number): Promise<CourtResponse> =>
    USE_MOCKS
      ? mocks().then((m) => m.court(day))
      : call('GET', day === undefined ? '/api/court' : `/api/court?day=${day}`),
  sign: (req: SignRequest): Promise<SignResponse> =>
    USE_MOCKS ? mocks().then((m) => m.sign(req)) : call('POST', '/api/sign', req),
  breach: (req: BreachRequest): Promise<BreachResponse> =>
    USE_MOCKS ? mocks().then((m) => m.breach(req)) : call('POST', '/api/breach', req),
  name: (req: NameRequest): Promise<NameResponse> =>
    USE_MOCKS ? mocks().then((m) => m.name(req)) : call('POST', '/api/name', req),
  onboarded: (): Promise<{ ok: true }> =>
    USE_MOCKS ? mocks().then((m) => m.onboarded()) : call('POST', '/api/onboarded'),
};

/** Naming-wheel words (lazy chunk). */
export const wordsFor = (skin: SkinId): Promise<WordList> => import('../../shared/scenarios/words').then((m) => m.WORDS[skin]);
