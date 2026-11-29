import type { Scenario } from '../types';
import inn1 from './inn-1.json';
import lifeboat1 from './lifeboat-1.json';
import garage1 from './garage-1.json';
import cafeteria1 from './cafeteria-1.json';
import inn2 from './inn-2.json';
import lifeboat2 from './lifeboat-2.json';
import garage2 from './garage-2.json';
import cafeteria2 from './cafeteria-2.json';
import inn3 from './inn-3.json';
import lifeboat3 from './lifeboat-3.json';
import garage3 from './garage-3.json';
import cafeteria3 from './cafeteria-3.json';
import inn4 from './inn-4.json';
import lifeboat4 from './lifeboat-4.json';
import garage4 from './garage-4.json';
import cafeteria4 from './cafeteria-4.json';

/** Rotation order: Inn → Lifeboat → Garage → Cafeteria, four variants per skin, difficulty rising per skin. */
export const SCENARIOS: Scenario[] = [
  inn1, lifeboat1, garage1, cafeteria1,
  inn2, lifeboat2, garage2, cafeteria2,
  inn3, lifeboat3, garage3, cafeteria3,
  inn4, lifeboat4, garage4, cafeteria4,
] as Scenario[];

export const scenarioById = (id: string): Scenario | undefined => SCENARIOS.find((s) => s.id === id);
export const scenarioForDay = (day: number): Scenario =>
  SCENARIOS[((day % SCENARIOS.length) + SCENARIOS.length) % SCENARIOS.length]!;
