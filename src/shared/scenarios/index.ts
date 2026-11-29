import type { Scenario } from '../types';
import inn1 from './inn-1.json';

/** Rotation order: Inn → Lifeboat → Garage → Cafeteria, difficulty rising per skin. Content agent fills to 16. */
export const SCENARIOS: Scenario[] = [inn1 as Scenario];

export const scenarioById = (id: string): Scenario | undefined => SCENARIOS.find((s) => s.id === id);
export const scenarioForDay = (day: number): Scenario =>
  SCENARIOS[((day % SCENARIOS.length) + SCENARIOS.length) % SCENARIOS.length]!;
