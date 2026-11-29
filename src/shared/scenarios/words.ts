import type { SkinWords } from '../types';

/** Loophole-name wheels. Placeholder — Content agent expands to ~40 per list per skin (≤12 chars, Title Case, inoffensive). */
const common = {
  adjectives: ['Moneybags', 'Midnight', 'Polite', 'Sneaky', 'Double', 'Paper', 'Velvet', 'Backdoor'],
  nouns: ['Rush', 'Shuffle', 'Gambit', 'Clause', 'Detour', 'Waltz', 'Swap', 'Squeeze'],
};

export const WORDS: SkinWords = { inn: common, lifeboat: common, garage: common, cafeteria: common };
