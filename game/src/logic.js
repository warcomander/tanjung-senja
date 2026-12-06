// THE LAST LIGHT OF TANJUNG SENJA — pure game logic.
// No DOM, no clock, no unseeded randomness: every random value comes from the
// seeded generator below, so the same seed and the same actions always give
// the same game. The renderer and the sound engine read only this state.

// Seeded PRNG (mulberry32). All chance in the game flows from here.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Every hotspot in the game, in 1280x720 canvas space.
export const HOTSPOTS = [
  { id: 'nailKey', scene: 'cliff', x: 668, y: 268, w: 46, h: 70, label: 'Brass key on a nail' },
  { id: 'lighthouseDoor', scene: 'cliff', x: 556, y: 330, w: 104, h: 200, label: 'Lighthouse door' },
  { id: 'seagull', scene: 'cliff', x: 872, y: 330, w: 120, h: 110, label: 'Captain Squawk, the seagull' },
  { id: 'telescope', scene: 'cliff', x: 168, y: 400, w: 110, h: 130, label: 'Brass telescope' },
  { id: 'boat', scene: 'cliff', x: 90, y: 218, w: 190, h: 60, label: 'Fishing boat on the horizon' },
  { id: 'crab', scene: 'cliff', x: 1030, y: 496, w: 90, h: 56, label: 'A grumpy crab' },
  { id: 'driftwood', scene: 'cliff', x: 300, y: 505, w: 130, h: 45, label: 'Driftwood' },
  { id: 'toCottage', scene: 'cliff', x: 30, y: 300, w: 70, h: 120, label: 'Path to the cottage' },
  { id: 'drawer', scene: 'cottage', x: 250, y: 360, w: 150, h: 110, label: 'Locked desk drawer' },
  { id: 'oilShelf', scene: 'cottage', x: 660, y: 250, w: 130, h: 110, label: 'Oil can on the shelf' },
  { id: 'clothTable', scene: 'cottage', x: 920, y: 400, w: 140, h: 90, label: 'Lens cloth on the table' },
  { id: 'cat', scene: 'cottage', x: 470, y: 465, w: 130, h: 80, label: 'Miso the cat' },
  { id: 'portrait', scene: 'cottage', x: 110, y: 150, w: 120, h: 150, label: 'Portrait of the old keeper' },
  { id: 'radio', scene: 'cottage', x: 1040, y: 250, w: 110, h: 100, label: 'Old radio' },
  { id: 'stove', scene: 'cottage', x: 800, y: 450, w: 130, h: 90, label: 'Cold stove' },
  { id: 'toCliff', scene: 'cottage', x: 30, y: 300, w: 70, h: 120, label: 'Door back to the cliff' },
  { id: 'lamp', scene: 'lamp', x: 560, y: 250, w: 170, h: 260, label: 'The great lamp' },
  { id: 'lens', scene: 'lamp', x: 560, y: 130, w: 170, h: 130, label: 'The Fresnel lens' },
  { id: 'crank', scene: 'lamp', x: 930, y: 380, w: 110, h: 110, label: 'Lens crank' },
  { id: 'lampWindow', scene: 'lamp', x: 180, y: 180, w: 180, h: 160, label: 'Storm window' },
  { id: 'logbook', scene: 'lamp', x: 1030, y: 450, w: 130, h: 80, label: "Keeper's logbook" },
  { id: 'stairsDown', scene: 'lamp', x: 30, y: 400, w: 80, h: 140, label: 'Stairs down' },
];

export const ITEMS = {
  brassKey: { id: 'brassKey', name: 'Brass Key' },
  oilCan: { id: 'oilCan', name: 'Oil Can' },
  matches: { id: 'matches', name: 'Matches' },
  lensCloth: { id: 'lensCloth', name: 'Lens Cloth' },
};

export const INTRO =
  'The lamp is dead, the storm is coming, and the Cahaya Bahari is out there. I have to light the lighthouse — tonight.';

// Captain Squawk's line follows your progress (one line per stage, no loop).
export const SQUAWK_LINES = [
  'CAW. Translation: "Oil, fire, clean glass. Even a gull knows that. And I eat garbage."',
  'CAW. Translation: "You have the key. The cottage. Go. I will watch the boat. Someone has to."',
  'CAW. Translation: "Oil from the shelf, matches from the drawer, cloth from the table. I have seen Father do this a hundred times."',
  'CAW. Translation: "Pour the oil in first. A dry lamp is just an expensive hat."',
  'CAW. Translation: "Now the matches. Mind your eyebrows. I like your eyebrows."',
  'CAW. Translation: "The lens! It is filthy! Polish it, then turn the crank. I am practically doing this myself."',
  'CAW. Translation: "The crank! Turn it! The sea is THAT way, Mira."',
  'CAW. Translation: "I take full credit. Obviously. I supervised the whole thing."',
];

// The hint button asks Squawk; the hint knows exactly where you are stuck.
export const HINT_LINES = [
  'Father always hangs the spare key by the lighthouse door. He thinks nobody knows.',
  'The cottage is locked. The key on the nail should open it.',
  'The lamp needs three things: oil from the shelf, matches from the locked drawer, and the lens cloth from the table.',
  'Pour the oil into the lamp first. A dry lamp is just an expensive hat.',
  'Strike a match on the lamp now that it has oil. Mind your eyebrows.',
  "The lens is filthy — the light can't get out. Polish it with the lens cloth.",
  'The beam points at the ceiling — turn the crank to aim the lens at the sea.',
  'It is done. The light is lit. Go watch the boat come home.',
];

export function createGame(seed = 1) {
  return {
    seed,
    tick: 0,
    scene: 'cliff',
    inventory: [],
    selected: null,
    cottageUnlocked: false,
    drawerOpen: false,
    lampOiled: false,
    lampLit: false,
    lensClean: false,
    won: false,
    radioOn: false,
    clicks: 0,
    hints: 0,
    rngState: seed >>> 0,
    dialogue: { speaker: 'MIRA', text: INTRO },
  };
}

// Advance the game's seeded random stream by one step (deterministic).
export function nextRandom(game) {
  let a = (game.rngState + 0x6d2b79f5) | 0;
  game.rngState = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hasItem(game, itemId) {
  return game.inventory.indexOf(itemId) !== -1;
}

function hasAllCottageItems(game) {
  return hasItem(game, 'oilCan') && hasItem(game, 'matches') && hasItem(game, 'lensCloth');
}

// Progress stage 0..7, shared by Squawk's dialogue and the hint button.
export function progressStage(game) {
  if (game.won) return 7;
  if (game.lensClean) return 6;
  if (game.lampLit) return 5;
  if (game.lampOiled) return 4;
  if (hasAllCottageItems(game)) return 3;
  if (game.cottageUnlocked) return 2;
  if (hasItem(game, 'brassKey')) return 1;
  return 0;
}

export function isWon(game) {
  return game.won;
}

export function hotspotAt(game, x, y) {
  for (const hs of HOTSPOTS) {
    if (hs.scene !== game.scene) continue;
    if (x >= hs.x && x < hs.x + hs.w && y >= hs.y && y < hs.y + hs.h) return hs;
  }
  return null;
}

export function hotspotById(id) {
  return HOTSPOTS.find((hs) => hs.id === id) || null;
}

const VALID_MOVES = {
  cliff: ['cottage', 'lamp'],
  cottage: ['cliff'],
  lamp: ['cliff'],
};

export function goScene(game, scene) {
  const allowed = VALID_MOVES[game.scene] || [];
  if (allowed.indexOf(scene) === -1) return false;
  game.scene = scene;
  return true;
}

export function selectItem(game, itemId) {
  if (itemId === null || itemId === undefined) {
    game.selected = null;
    return null;
  }
  if (!hasItem(game, itemId)) return game.selected;
  game.selected = game.selected === itemId ? null : itemId;
  return game.selected;
}

// The hint button: a click on it counts as a click, and as a hint.
export function askHint(game) {
  game.hints += 1;
  game.clicks += 1;
  const ev = { speaker: 'SQUAWK', text: HINT_LINES[progressStage(game)], sound: 'caw' };
  game.dialogue = { speaker: ev.speaker, text: ev.text };
  return ev;
}

// Click a point on the canvas. Returns the dialogue event, or null when
// nothing was hit (a miss is not a click: it changes nothing).
export function clickHotspot(game, x, y) {
  const hs = hotspotAt(game, x, y);
  if (!hs) return null;
  game.clicks += 1;
  return applyHotspot(game, hs.id);
}

function say(game, speaker, text, sound) {
  const ev = { speaker, text, sound };
  game.dialogue = { speaker, text };
  return ev;
}

function takeItem(game, itemId, text) {
  game.inventory.push(itemId);
  return say(game, 'MIRA', text, 'pickup');
}

// What a plain click on each hotspot does.
export function applyHotspot(game, id) {
  switch (id) {
    case 'nailKey':
      if (hasItem(game, 'brassKey')) {
        return say(game, 'MIRA', 'Just the nail now. It misses the key already.', 'click');
      }
      return takeItem(game, 'brassKey', 'Got it — the brass key! It even smells like responsibility.');

    case 'lighthouseDoor':
      goScene(game, 'lamp');
      return say(game, 'MIRA', 'Up the spiral stairs. Ninety-seven steps. My legs are already writing a complaint letter.', 'click');

    case 'seagull':
      return say(game, 'SQUAWK', SQUAWK_LINES[progressStage(game)], 'caw');

    case 'telescope':
      return say(game, 'MIRA', 'Through the telescope: the Cahaya Bahari, fighting the swell. She needs our light. Soon.', 'click');

    case 'boat':
      return say(game, 'MIRA', 'There she is — the Cahaya Bahari, out in the dark. If the lamp stays dead, she meets the rocks.', 'click');

    case 'crab':
      return say(game, 'MIRA', 'The crab clicks at me. I click back. We understand each other perfectly.', 'click');

    case 'driftwood':
      return say(game, 'MIRA', 'Driftwood. Beautiful, useless, and — unlike my ex — at least it stays where I put it.', 'click');

    case 'toCottage':
      if (!game.cottageUnlocked) {
        if (hasItem(game, 'brassKey')) {
          game.cottageUnlocked = true;
          goScene(game, 'cottage');
          return say(game, 'MIRA', "The key turns! The cottage smells of salt, old books, and Miso's disapproval.", 'unlock');
        }
        return say(game, 'MIRA', 'The cottage is locked. Father hides the key somewhere "obvious". Probably by the lighthouse door.', 'click');
      }
      goScene(game, 'cottage');
      return { speaker: game.dialogue.speaker, text: game.dialogue.text, sound: 'click' };

    case 'drawer':
      if (!game.drawerOpen) {
        return say(game, 'MIRA', "Locked. Of course it's locked. Father hides the matches from himself. For safety.", 'click');
      }
      if (hasItem(game, 'matches')) {
        return say(game, 'MIRA', 'The drawer is empty now. Seven matches, all mine.', 'click');
      }
      return takeItem(game, 'matches', 'Matches! Seven of them. I will waste zero. Probably. Okay, maybe one, for morale.');

    case 'oilShelf':
      if (hasItem(game, 'oilCan')) {
        return say(game, 'MIRA', 'The shelf holds only dust and a jar that says DO NOT DRINK.', 'click');
      }
      return takeItem(game, 'oilCan', 'Lamp oil, acquired! It sloshes like a promise.');

    case 'clothTable':
      if (hasItem(game, 'lensCloth')) {
        return say(game, 'MIRA', 'The table is bare now. The cloth did its job by leaving with me.', 'click');
      }
      return takeItem(game, 'lensCloth', 'The lens cloth. Soft, grey, and cleaner than my entire life choices.');

    case 'cat':
      if (hasAllCottageItems(game)) {
        return say(game, 'MISO', 'Mrrp. (Translation: "You have everything. Even I am impressed. Do not tell the gull.")', 'meow');
      }
      return say(game, 'MISO', 'Mrrp. (Translation: "You may pass. I have decided to allow it. This time.")', 'meow');

    case 'portrait':
      return say(game, 'MIRA', '"Grandfather kept this light for forty years," Father always says. "No pressure, Mira." No pressure at all.', 'click');

    case 'radio':
      game.radioOn = !game.radioOn;
      if (game.radioOn) {
        return say(game, 'RADIO', '♪ ...and the old lighthouse keeper, he never lost his light... ♪ (The shanty helps. Do not ask why.)', 'click');
      }
      return say(game, 'MIRA', 'The radio goes quiet. Even the shanty knows we have work to do.', 'click');

    case 'stove':
      return say(game, 'MIRA', 'The stove is cold. The kettle judges me. The kettle is right.', 'click');

    case 'toCliff':
      goScene(game, 'cliff');
      return { speaker: game.dialogue.speaker, text: game.dialogue.text, sound: 'click' };

    case 'lamp':
      if (!game.lampOiled) {
        return say(game, 'MIRA', "The lamp is dry as Father's jokes. It needs oil first.", 'click');
      }
      if (!game.lampLit) {
        return say(game, 'MIRA', 'It has oil, but no flame. Matches, Mira. Matches.', 'click');
      }
      if (!game.lensClean) {
        return say(game, 'MIRA', 'It burns — but the beam is weak. The lens is filthy. Polish it with the cloth!', 'click');
      }
      if (!game.won) {
        return say(game, 'MIRA', 'It burns bright — but the beam points at the ceiling. The crank, Mira. The crank!', 'click');
      }
      return say(game, 'MIRA', 'The lamp burns bright and steady, its beam sweeping the sea.', 'click');

    case 'lens':
      if (!game.lampLit) {
        return say(game, 'MIRA', 'The lens is dark and filmed with soot. Light the lamp first, then polish it.', 'click');
      }
      if (!game.lensClean) {
        return say(game, 'MIRA', 'The lens is filmed with soot. The light can barely get out. Polish it with the cloth!', 'click');
      }
      if (!game.won) {
        return say(game, 'MIRA', 'The lens gleams — but the beam points at the ceiling! Turn the crank to aim it at the sea.', 'click');
      }
      return say(game, 'MIRA', 'The lens gleams. It could cut glass with that shine. It IS glass. Never mind.', 'click');

    case 'crank':
      if (!game.lampLit) {
        return say(game, 'MIRA', 'The crank squeaks. Somewhere, a ghost of a keeper winces.', 'click');
      }
      if (!game.lensClean) {
        return say(game, 'MIRA', 'The crank would turn a filthy lens. Polish it first, then aim.', 'click');
      }
      if (!game.won) {
        game.won = true;
        return say(game, 'MIRA', 'The crank turns — the lens swings round — and the beam EXPLODES across the sea! THE LIGHT IS LIT!', 'win');
      }
      return say(game, 'MIRA', 'The crank rests. The lens turns on its own now, sweeping the sea.', 'click');

    case 'lampWindow':
      return say(game, 'MIRA', 'Black clouds, white caps, one small boat. Hurry, Mira.', 'click');

    case 'logbook':
      if (game.won) {
        return say(game, 'LOG', '"Day 4,013: The light is lit. Mira did it. The seagull takes full credit. — Father"', 'click');
      }
      return say(game, 'LOG', '"Day 4,012: Lens still dirty. Oil still low. Seagull still a criminal. — Father"', 'click');

    case 'stairsDown':
      goScene(game, 'cliff');
      return say(game, 'MIRA', 'Down the ninety-seven steps. My knees have filed a formal complaint.', 'click');

    default:
      return say(game, 'MIRA', 'Nothing happens. The scenery declines to comment.', 'click');
  }
}

// Wrong combinations get their own joke. The seagull and the cat answer back.
function wrongCombo(game, itemId, hotspotId) {
  const item = ITEMS[itemId];
  const hs = hotspotById(hotspotId);
  const name = item ? item.name : itemId;
  if (hotspotId === 'seagull') {
    if (itemId === 'brassKey') {
      return say(game, 'MIRA', 'You cannot feed a key to a seagull. Probably illegal. Definitely rude.', 'caw');
    }
    return say(game, 'MIRA', 'You cannot feed the ' + name + ' to a seagull. Probably illegal. Definitely rude.', 'caw');
  }
  if (hotspotId === 'cat') {
    return say(game, 'MISO', 'Miso sniffs it, sneezes, and files a formal complaint with her tail.', 'meow');
  }
  if (hotspotId === 'crab') {
    return say(game, 'MIRA', 'The crab eyes the ' + name + ' with deep suspicion, then clicks louder. Message received: no.', 'click');
  }
  if (hotspotId === 'stove') {
    return say(game, 'MIRA', 'The cold stove wants nothing to do with the ' + name + '. It is on strike until the lamp is lit.', 'click');
  }
  if (hotspotId === 'portrait') {
    return say(game, 'MIRA', "Grandfather's portrait does not want the " + name + '. His painted eyes say so.', 'click');
  }
  if (hotspotId === 'radio') {
    return say(game, 'MIRA', 'The radio crackles at the ' + name + '. Even the shanty refuses it.', 'click');
  }
  if (hotspotId === 'boat') {
    return say(game, 'MIRA', 'The boat is far out at sea. The ' + name + ' will never reach it. Throwing is not a puzzle solution.', 'click');
  }
  const label = hs ? hs.label : hotspotId;
  return say(game, 'MIRA', 'That achieves nothing. The ' + name + ' and the ' + label + ' are not on speaking terms.', 'click');
}

// Use an inventory item on a hotspot. Returns the dialogue event, or null
// when the target is not in this scene.
export function useItemOn(game, itemId, hotspotId) {
  const hs = hotspotById(hotspotId);
  if (!hs || hs.scene !== game.scene) return null;
  if (!hasItem(game, itemId)) {
    return say(game, 'MIRA', "I don't have that.", 'click');
  }
  game.clicks += 1;

  if (itemId === 'brassKey' && hotspotId === 'drawer') {
    if (!game.drawerOpen) {
      game.drawerOpen = true;
      return say(game, 'MIRA', 'Click! The little lock gives up. The drawer slides open — matches inside!', 'unlock');
    }
    return say(game, 'MIRA', 'The drawer is already open.', 'click');
  }
  if (itemId === 'brassKey' && hotspotId === 'toCottage') {
    if (!game.cottageUnlocked) {
      game.cottageUnlocked = true;
      goScene(game, 'cottage');
      return say(game, 'MIRA', "The key turns! The cottage smells of salt, old books, and Miso's disapproval.", 'unlock');
    }
    goScene(game, 'cottage');
    return { speaker: game.dialogue.speaker, text: game.dialogue.text, sound: 'click' };
  }
  if (itemId === 'oilCan' && hotspotId === 'lamp') {
    if (!game.lampOiled) {
      game.lampOiled = true;
      return say(game, 'MIRA', 'Glug, glug, glug. The lamp drinks the oil like a sailor drinks rum. Full!', 'pickup');
    }
    return say(game, 'MIRA', 'The lamp is already full of oil.', 'click');
  }
  if (itemId === 'matches' && hotspotId === 'lamp') {
    if (!game.lampOiled) {
      return say(game, 'MIRA', 'Strike a match on a dry lamp? That is how you burn eyebrows, not lighthouses. Oil first.', 'click');
    }
    if (!game.lampLit) {
      game.lampLit = true;
      return say(game, 'MIRA', 'Fwoosh! The wick catches! The lamp burns — dim and smoky through the dirty lens, but it BURNS.', 'ignite');
    }
    return say(game, 'MIRA', 'The lamp already burns.', 'click');
  }
  if (itemId === 'lensCloth' && hotspotId === 'lens') {
    if (!game.lampLit) {
      return say(game, 'MIRA', 'The lens is cold and dark. Light the lamp first, then polish it.', 'click');
    }
    if (!game.lensClean) {
      game.lensClean = true;
      return say(game, 'MIRA', 'The cloth sweeps the soot away — the lens gleams! But the beam points at the ceiling. Turn the crank to aim it at the sea.', 'pickup');
    }
    return say(game, 'MIRA', 'The lens already gleams.', 'click');
  }
  return wrongCombo(game, itemId, hotspotId);
}

// The canonical solution: 16 actions, including one deliberate mistake
// (matches on a dry lamp) and one hint. Finishes with 16 clicks, 1 hint.
export const SCRIPTED_WIN_ACTIONS = [
  { type: 'click', id: 'seagull' },
  { type: 'click', id: 'nailKey' },
  { type: 'hint' },
  { type: 'click', id: 'toCottage' },
  { type: 'click', id: 'oilShelf' },
  { type: 'click', id: 'clothTable' },
  { type: 'use', item: 'brassKey', target: 'drawer' },
  { type: 'click', id: 'drawer' },
  { type: 'click', id: 'cat' },
  { type: 'click', id: 'toCliff' },
  { type: 'click', id: 'lighthouseDoor' },
  { type: 'use', item: 'matches', target: 'lamp' },
  { type: 'use', item: 'oilCan', target: 'lamp' },
  { type: 'use', item: 'matches', target: 'lamp' },
  { type: 'use', item: 'lensCloth', target: 'lens' },
  { type: 'click', id: 'crank' },
];

export function applyAction(game, action) {
  if (action.type === 'click') {
    const hs = hotspotById(action.id);
    if (!hs) return null;
    return clickHotspot(game, hs.x + hs.w / 2, hs.y + hs.h / 2);
  }
  if (action.type === 'use') return useItemOn(game, action.item, action.target);
  if (action.type === 'hint') return askHint(game);
  if (action.type === 'select') return selectItem(game, action.item);
  if (action.type === 'scene') return goScene(game, action.scene);
  return null;
}
