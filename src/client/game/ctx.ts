import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import type { Action, CaseResponse, Fallback, LawCard, MeSummary, Scenario, SimResult, TraitId } from '../../shared/types';

export type Tab = 'seat' | 'note' | 'cheat' | 'court';
export type SeatState = { done: boolean; best: number | null };
export type DraftClause = { if: TraitId | null; then: Action };
export type ReplayReq = { key: string; title: string; sim: SimResult; damage?: number; optimal?: number; hand?: number | null; onDone?: () => void };

export type Game = {
  scenario: Scenario;
  caseData: CaseResponse;
  me: MeSummary | null;
  setMe: Dispatch<SetStateAction<MeSummary | null>>;
  myLaw: LawCard | null;
  setMyLaw: Dispatch<SetStateAction<LawCard | null>>;
  streak: number;
  setStreak: (n: number) => void;
  clauses: DraftClause[];
  setClauses: Dispatch<SetStateAction<DraftClause[]>>;
  fallback: Fallback;
  setFallback: (f: Fallback) => void;
  openReplay: (r: ReplayReq) => void;
  go: (t: Tab) => void;
  seat: SeatState;
  setSeat: (s: SeatState) => void;
  hunterPoints: number;
  setHunterPoints: (n: number) => void;
  readOnly: boolean;
  replayOpen: boolean;
};

export const GameCtx = createContext<Game | null>(null);
export const useGame = (): Game => {
  const g = useContext(GameCtx);
  if (!g) throw new Error('no game');
  return g;
};
