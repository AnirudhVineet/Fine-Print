import type { SkinWords, WordList } from '../types';

/** Loophole-name wheels per skin. Names read as "The {Adjective} {Noun}". Title Case, single words ≤ 12 chars, inoffensive. */

const inn: WordList = {
  adjectives: [
    'Moneybags', 'Midnight', 'Polite', 'Sneaky', 'Double', 'Velvet', 'Backdoor', 'Cozy',
    'Lucky', 'Gilded', 'Sleepy', 'Fancy', 'Brisk', 'Plush', 'Nimble', 'Quiet',
    'Rustic', 'Shady', 'Tidy', 'Frugal', 'Gracious', 'Hasty', 'Jolly', 'Keen',
    'Loyal', 'Modest', 'Narrow', 'Oversized', 'Patient', 'Rapid', 'Savvy', 'Thrifty',
    'Upgraded', 'Vintage', 'Wobbly', 'Zippy', 'Bountiful', 'Cunning', 'Discreet', 'Eager',
  ],
  nouns: [
    'Rush', 'Shuffle', 'Gambit', 'Clause', 'Detour', 'Waltz', 'Swap', 'Squeeze',
    'Loophole', 'Upgrade', 'Voucher', 'Escape', 'Lobby', 'Keycard', 'Doorway', 'Checkout',
    'Suite', 'Pillow', 'Bellhop', 'Lantern', 'Hallway', 'Ledger', 'Booking', 'Refund',
    'Shortcut', 'Attic', 'Balcony', 'Cellar', 'Corridor', 'Dormer', 'Foyer', 'Garret',
    'Hammock', 'Lockbox', 'Parlor', 'Porch', 'Rooftop', 'Stairwell', 'Vestibule', 'Trapdoor',
  ],
};

const lifeboat: WordList = {
  adjectives: [
    'Calm', 'Salty', 'Plucky', 'Steady', 'Windward', 'Leeward', 'Crafty', 'Nautical',
    'Brisk', 'Sunny', 'Crooked', 'Modest', 'Humble', 'Lucky', 'Frugal', 'Sneaky',
    'Clever', 'Fair', 'Gallant', 'Gentle', 'Honest', 'Mellow', 'Nimble', 'Quiet',
    'Rapid', 'Savvy', 'Shrewd', 'Spry', 'Stalwart', 'Thrifty', 'Tidy', 'Vigilant',
    'Wary', 'Zealous', 'Ample', 'Bold', 'Candid', 'Dapper', 'Eager', 'Fogbound',
  ],
  nouns: [
    'Rudder', 'Anchor', 'Compass', 'Lifeline', 'Harbor', 'Tide', 'Current', 'Oar',
    'Mast', 'Sextant', 'Galley', 'Hatch', 'Gangway', 'Quay', 'Barnacle', 'Gull',
    'Lantern', 'Ledger', 'Loophole', 'Shuffle', 'Gambit', 'Clause', 'Detour', 'Swap',
    'Waltz', 'Squeeze', 'Bargain', 'Ferry', 'Jetty', 'Keel', 'Pier', 'Plank',
    'Reef', 'Riptide', 'Signal', 'Skiff', 'Sailcloth', 'Tiller', 'Voyage', 'Wharf',
  ],
};

const garage: WordList = {
  adjectives: [
    'Scaly', 'Smoky', 'Toasty', 'Sooty', 'Blazing', 'Sparky', 'Fiery', 'Rusty',
    'Gleaming', 'Hasty', 'Lucky', 'Sneaky', 'Brisk', 'Nimble', 'Thrifty', 'Savvy',
    'Quick', 'Modest', 'Handy', 'Speedy', 'Sturdy', 'Gritty', 'Dusty', 'Chrome',
    'Crimson', 'Golden', 'Tinted', 'Winged', 'Heated', 'Glossy', 'Polished', 'Ashen',
    'Bright', 'Cunning', 'Clever', 'Frugal', 'Mighty', 'Tidy', 'Vintage', 'Eager',
    'Discreet',
  ],
  nouns: [
    'Hoist', 'Wrench', 'Torque', 'Piston', 'Gasket', 'Bolt', 'Ratchet', 'Engine',
    'Chassis', 'Hubcap', 'Manifold', 'Muffler', 'Sprocket', 'Bearing', 'Crankcase', 'Gambit',
    'Clause', 'Loophole', 'Shuffle', 'Waltz', 'Swap', 'Rush', 'Detour', 'Shortcut',
    'Rampway', 'Bumper', 'Coupon', 'Retainer', 'Voucher', 'Tailpipe', 'Carburetor', 'Drivetrain',
    'Fender', 'Flywheel', 'Jackstand', 'Lugnut', 'Pulley', 'Socket', 'Turbo', 'Brakepad',
  ],
};

const cafeteria: WordList = {
  adjectives: [
    'Hungry', 'Crispy', 'Sneaky', 'Starchy', 'Zesty', 'Snappy', 'Wizardly', 'Mystic',
    'Brewing', 'Tasty', 'Frosty', 'Gilded', 'Sugary', 'Gleeful', 'Witty', 'Dapper',
    'Scholarly', 'Savvy', 'Speedy', 'Thrifty', 'Fluffy', 'Jolly', 'Cunning', 'Modest',
    'Polite', 'Lucky', 'Quick', 'Gentle', 'Golden', 'Lively', 'Nimble', 'Plucky',
    'Tidy', 'Vivid', 'Whimsical', 'Bubbly', 'Peppy', 'Cozy', 'Eager', 'Crafty',
  ],
  nouns: [
    'Ladle', 'Tray', 'Gravy', 'Crouton', 'Biscuit', 'Pudding', 'Potion', 'Spoon',
    'Napkin', 'Teacup', 'Wand', 'Scone', 'Cauldron', 'Pretzel', 'Muffin', 'Gambit',
    'Clause', 'Loophole', 'Shuffle', 'Waltz', 'Swap', 'Rush', 'Detour', 'Shortcut',
    'Voucher', 'Coupon', 'Rota', 'Queue', 'Lunchbox', 'Wafer', 'Dumpling', 'Crumpet',
    'Sprinkle', 'Syrup', 'Ticket', 'Pitcher', 'Tumbler', 'Cupcake', 'Meatball', 'Noodle',
  ],
};

export const WORDS: SkinWords = { inn, lifeboat, garage, cafeteria };
