import type { SkinId, TraitDef } from '../types';

/**
 * Extra guest types per place. Together with each base scenario's 5 types this gives a pool of 8;
 * every day 5 are drawn (the mandate type always included) and a fresh line of guests is generated.
 * `value` = bonus when seated, `penalty` = cost when turned away (same meaning as Scenario.values).
 */
export type PoolTrait = TraitDef & { value: number; penalty: number };

export const EXTRA_TRAITS: Record<SkinId, PoolTrait[]> = {
  inn: [
    { id: 'bard', label: 'Bard', icon: '🎻', blurb: 'Plays all night. Tips in song.', value: 7, penalty: 4 },
    { id: 'pet', label: 'Has a pet', icon: '🐾', blurb: 'The pet has opinions.', value: 3, penalty: 9 },
    { id: 'regular', label: 'Regular', icon: '🍺', blurb: 'Comes every week. Remembers slights.', value: 6, penalty: 11 },
  ],
  lifeboat: [
    { id: 'navigator', label: 'Navigator', icon: '🧭', blurb: 'Knows the way home.', value: 9, penalty: 7 },
    { id: 'cat', label: "Ship's cat", icon: '🐈', blurb: 'Technically crew. Morale officer.', value: 3, penalty: 10 },
    { id: 'firstclass', label: 'First class', icon: '🎩', blurb: 'Paid for a better boat.', value: 12, penalty: 2 },
  ],
  garage: [
    { id: 'knight', label: "Knight's mount", icon: '🛡', blurb: 'Armored. Parks crooked.', value: 7, penalty: 9 },
    { id: 'nightshift', label: 'Night shift', icon: '🌙', blurb: 'Sleeps all day. Needs quiet.', value: 4, penalty: 8 },
    { id: 'hoard', label: 'Big hoard', icon: '🪙', blurb: 'Brings treasure. Takes space.', value: 11, penalty: 3 },
  ],
  cafeteria: [
    { id: 'bookworm', label: 'Bookworm', icon: '📚', blurb: 'Reads while eating. Quietly.', value: 5, penalty: 7 },
    { id: 'ghost', label: 'Ghost', icon: '👻', blurb: "Doesn't eat. Still wants a tray.", value: 2, penalty: 9 },
    { id: 'athlete', label: 'Team captain', icon: '🏆', blurb: 'Starving after practice.', value: 9, penalty: 10 },
  ],
};
