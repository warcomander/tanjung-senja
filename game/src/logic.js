// game/src/logic.js — pure state machine for The Last Light of Tanjung Senja.
// No DOM, no clock, no unseeded randomness: every random draw comes from
// mulberry32(seed). The render layer reads state; the input layer calls the
// verbs below. Nothing here touches the network or the clock.

// Seeded PRNG (mulberry32). Deterministic for a given seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const PLAY_H = 636;

export const ITEMS = {
  brassKey: { name: "Brass Key" },
  oilCan: { name: "Oil Can" },
  matches: { name: "Matches" },
  lensCloth: { name: "Lens Cloth" },
};

// All 22 hotspots. Coordinates in 1280x720 space. Order matters only where
// two rects overlap: the lens is listed before the lamp so its centre strip
// resolves to the lens.
export const HOTSPOTS = [
  { id: "lens", scene: "lamp", x: 560, y: 130, w: 170, h: 130, label: "The Fresnel lens" },
  { id: "lamp", scene: "lamp", x: 560, y: 250, w: 170, h: 260, label: "The great lamp" },
  { id: "nailKey", scene: "cliff", x: 668, y: 268, w: 46, h: 70, label: "Brass key on a nail" },
  { id: "lighthouseDoor", scene: "cliff", x: 556, y: 330, w: 104, h: 200, label: "Lighthouse door" },
  { id: "seagull", scene: "cliff", x: 872, y: 330, w: 120, h: 110, label: "Captain Squawk, the seagull" },
  { id: "telescope", scene: "cliff", x: 168, y: 400, w: 110, h: 130, label: "Brass telescope" },
  { id: "boat", scene: "cliff", x: 90, y: 218, w: 190, h: 60, label: "Fishing boat on the horizon" },
  { id: "crab", scene: "cliff", x: 1030, y: 496, w: 90, h: 56, label: "A grumpy crab" },
  { id: "driftwood", scene: "cliff", x: 300, y: 505, w: 130, h: 45, label: "Driftwood" },
  { id: "toCottage", scene: "cliff", x: 30, y: 300, w: 70, h: 120, label: "Path to the cottage" },
  { id: "drawer", scene: "cottage", x: 250, y: 360, w: 150, h: 110, label: "Locked desk drawer" },
  { id: "oilShelf", scene: "cottage", x: 660, y: 250, w: 130, h: 110, label: "Oil can on the shelf" },
  { id: "clothTable", scene: "cottage", x: 920, y: 400, w: 140, h: 90, label: "Lens cloth on the table" },
  { id: "cat", scene: "cottage", x: 470, y: 465, w: 130, h: 80, label: "Miso the cat" },
  { id: "portrait", scene: "cottage", x: 110, y: 150, w: 120, h: 150, label: "Portrait of the old keeper" },
  { id: "radio", scene: "cottage", x: 1040, y: 250, w: 110, h: 100, label: "Old radio" },
  { id: "stove", scene: "cottage", x: 800, y: 450, w: 130, h: 90, label: "Cold stove" },
  { id: "toCliff", scene: "cottage", x: 30, y: 300, w: 70, h: 120, label: "Door back to the cliff" },
  { id: "crank", scene: "lamp", x: 930, y: 380, w: 110, h: 110, label: "Lens crank" },
  { id: "lampWindow", scene: "lamp", x: 180, y: 180, w: 180, h: 160, label: "Storm window" },
  { id: "logbook", scene: "lamp", x: 1030, y: 450, w: 130, h: 80, label: "Keeper's logbook" },
  { id: "stairsDown", scene: "lamp", x: 30, y: 400, w: 80, h: 140, label: "Stairs down" },
];

export const INTRO = {
  speaker: "MIRA",
  text: "The lamp is dead, the storm is coming, and the Cahaya Bahari is out there. I have to light the lighthouse — tonight.",
};

// Captain Squawk's state-aware lines, one per progress state (0..7).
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

// Hint lines, one per progress state (0..7).
export const HINT_LINES = [
  "Father always hangs the spare key by the lighthouse door. He thinks nobody knows.",
  "The cottage is locked. The key on the nail should open it.",
  "The lamp needs three things: oil from the shelf, matches from the locked drawer, and the lens cloth from the table.",
  "Pour the oil into the lamp first. A dry lamp is just an expensive hat.",
  "Strike a match on the lamp now that it has oil. Mind your eyebrows.",
  "The lens is filthy — the light can't get out. Polish it with the lens cloth.",
  "The beam points at the ceiling — turn the crank to aim the lens at the sea.",
  "It is done. The light is lit. Go watch the boat come home.",
];

export const WIN_BANNER = "THE LIGHT IS LIT!";
export const WIN_SUB = "The Cahaya Bahari sees the beam — she turns for home.";

export function winStatsLine(state) {
  return (
    "Solved in " +
    state.clicks +
    " clicks · " +
    state.hints +
    (state.hints === 1 ? " hint" : " hints") +
    " · Thank you for playing!"
  );
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export function createGame(seed) {
  const s = seed === undefined ? 20261206 : seed;
  return {
    seed: s,
    tick: 0,
    scene: "cliff",
    inventory: [],
    selected: null,
    keyTaken: false,
    cottageOpen: false,
    drawerOpen: false,
    matchesTaken: false,
    oilTaken: false,
    clothTaken: false,
    lampOiled: false,
    lampLit: false,
    lensClean: false,
    won: false,
    radioOn: false,
    started: false,
    hover: null,
    dialogue: { speaker: INTRO.speaker, text: INTRO.text },
    clicks: 0,
    hints: 0,
  };
}

// Progress index 0..7, driving Squawk's memory and the hint book.
export function progressIndex(state) {
  if (state.won) return 7;
  if (state.lensClean) return 6;
  if (state.lampLit) return 5;
  if (state.lampOiled) return 4;
  if (state.oilTaken && state.matchesTaken && state.clothTaken) return 3;
  if (state.cottageOpen) return 2;
  if (state.keyTaken) return 1;
  return 0;
}

export function allCottageItems(state) {
  return state.oilTaken && state.matchesTaken && state.clothTaken;
}

function say(state, speaker, text) {
  state.dialogue = { speaker: speaker, text: text };
}

export function hotspotAt(state, x, y) {
  for (const h of HOTSPOTS) {
    if (h.scene !== state.scene) continue;
    if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h.id;
  }
  return null;
}

export function hotspotById(id) {
  for (const h of HOTSPOTS) {
    if (h.id === id) return h;
  }
  return null;
}

export function isWon(state) {
  return state.won;
}

function takeItem(state, item, line) {
  state.inventory.push(item);
  state.selected = item;
  say(state, "MIRA", line);
}

// ---------------------------------------------------------------------------
// Clicking a hotspot
// ---------------------------------------------------------------------------

export function clickHotspot(state, id) {
  const h = hotspotById(id);
  if (!h || h.scene !== state.scene) return state;
  state.clicks += 1;
  state.selected = state.selected;
  switch (id) {
    case "nailKey": {
      if (!state.keyTaken) {
        state.keyTaken = true;
        takeItem(state, "brassKey", "Got it — the brass key! It even smells like responsibility.");
      } else {
        say(state, "MIRA", "Just the nail now. It misses the key already.");
      }
      break;
    }
    case "lighthouseDoor": {
      state.scene = "lamp";
      say(state, "MIRA", "Up the spiral stairs. Ninety-seven steps. My legs are already writing a complaint letter.");
      break;
    }
    case "seagull": {
      say(state, "SQUAWK", SQUAWK_LINES[progressIndex(state)]);
      break;
    }
    case "telescope": {
      say(state, "MIRA", "Through the telescope: the Cahaya Bahari, fighting the swell. She needs our light. Soon.");
      break;
    }
    case "boat": {
      say(state, "MIRA", "There she is — the Cahaya Bahari, out in the dark. If the lamp stays dead, she meets the rocks.");
      break;
    }
    case "crab": {
      say(state, "MIRA", "The crab clicks at me. I click back. We understand each other perfectly.");
      break;
    }
    case "driftwood": {
      say(state, "MIRA", "Driftwood. Beautiful, useless, and — unlike my ex — at least it stays where I put it.");
      break;
    }
    case "toCottage": {
      if (!state.cottageOpen) {
        if (state.inventory.indexOf("brassKey") !== -1) {
          state.cottageOpen = true;
          state.scene = "cottage";
          say(state, "MIRA", "The key turns! The cottage smells of salt, old books, and Miso's disapproval.");
        } else {
          say(state, "MIRA", 'The cottage is locked. Father hides the key somewhere "obvious". Probably by the lighthouse door.');
        }
      } else {
        state.scene = "cottage";
      }
      break;
    }
    case "drawer": {
      if (!state.drawerOpen) {
        say(state, "MIRA", "Locked. Of course it's locked. Father hides the matches from himself. For safety.");
      } else if (!state.matchesTaken) {
        state.matchesTaken = true;
        takeItem(state, "matches", "Matches! Seven of them. I will waste zero. Probably. Okay, maybe one, for morale.");
      } else {
        say(state, "MIRA", "Empty now. Just the smell of matches and Father's secrets.");
      }
      break;
    }
    case "oilShelf": {
      if (!state.oilTaken) {
        state.oilTaken = true;
        takeItem(state, "oilCan", "Lamp oil, acquired! It sloshes like a promise.");
      } else {
        say(state, "MIRA", "The shelf holds dust and one very smug spider.");
      }
      break;
    }
    case "clothTable": {
      if (!state.clothTaken) {
        state.clothTaken = true;
        takeItem(state, "lensCloth", "The lens cloth. Soft, grey, and cleaner than my entire life choices.");
      } else {
        say(state, "MIRA", "Just the table now. It looks relieved.");
      }
      break;
    }
    case "cat": {
      if (allCottageItems(state)) {
        say(state, "MISO", 'Mrrp. (Translation: "You have everything. Even I am impressed. Do not tell the gull.")');
      } else {
        say(state, "MISO", 'Mrrp. (Translation: "You may pass. I have decided to allow it. This time.")');
      }
      break;
    }
    case "portrait": {
      say(state, "MIRA", '"Grandfather kept this light for forty years," Father always says. "No pressure, Mira." No pressure at all.');
      break;
    }
    case "radio": {
      if (!state.radioOn) {
        state.radioOn = true;
        say(state, "RADIO", "♪ ...and the old lighthouse keeper, he never lost his light... ♪ (The shanty helps. Do not ask why.)");
      } else {
        state.radioOn = false;
        say(state, "MIRA", "The radio goes quiet. Even the shanty knows we have work to do.");
      }
      break;
    }
    case "stove": {
      say(state, "MIRA", "The stove is cold. The kettle judges me. The kettle is right.");
      break;
    }
    case "toCliff": {
      state.scene = "cliff";
      break;
    }
    case "lamp": {
      if (!state.lampOiled) {
        say(state, "MIRA", "The lamp is dry as Father's jokes. It needs oil first.");
      } else if (!state.lampLit) {
        say(state, "MIRA", "It has oil, but no flame. Matches, Mira. Matches.");
      } else if (!state.lensClean) {
        say(state, "MIRA", "It burns — but the beam is weak. The lens is filthy. Polish it with the cloth!");
      } else if (!state.won) {
        say(state, "MIRA", "It burns bright — but the beam points at the ceiling. The crank, Mira. The crank!");
      } else {
        say(state, "MIRA", "The lamp burns bright and true. The beam sweeps the sea. It is done.");
      }
      break;
    }
    case "lens": {
      if (state.won) {
        say(state, "MIRA", "The lens gleams. It could cut glass with that shine. It IS glass. Never mind.");
      } else if (state.lensClean) {
        say(state, "MIRA", "The lens gleams — but the beam points at the ceiling! Turn the crank to aim it at the sea.");
      } else {
        say(state, "MIRA", "The lens is filthy with soot. No light gets through that. Polish it with the cloth.");
      }
      break;
    }
    case "crank": {
      if (state.won) {
        say(state, "MIRA", "The crank rests. The lens turns on its own now, sweeping the sea.");
      } else if (!state.lampLit) {
        say(state, "MIRA", "The crank squeaks. Somewhere, a ghost of a keeper winces.");
      } else if (!state.lensClean) {
        say(state, "MIRA", "The crank would turn a filthy lens. Polish it first, then aim.");
      } else {
        state.won = true;
        say(state, "MIRA", "The crank turns — the lens swings round — and the beam EXPLODES across the sea! THE LIGHT IS LIT!");
      }
      break;
    }
    case "lampWindow": {
      say(state, "MIRA", "Black clouds, white caps, one small boat. Hurry, Mira.");
      break;
    }
    case "logbook": {
      if (state.won) {
        say(state, "LOG", '"Day 4,013: The light is lit. Mira did it. The seagull takes full credit. — Father"');
      } else {
        say(state, "LOG", '"Day 4,012: Lens still dirty. Oil still low. Seagull still a criminal. — Father"');
      }
      break;
    }
    case "stairsDown": {
      state.scene = "cliff";
      say(state, "MIRA", "Down the ninety-seven steps. My knees have filed a formal complaint.");
      break;
    }
    default:
      break;
  }
  return state;
}

// ---------------------------------------------------------------------------
// Using an inventory item on a hotspot
// ---------------------------------------------------------------------------

// One-liners for wrong combinations, one per stubborn target.
const WRONG_LINES = {
  seagull: "You cannot feed a key to a seagull. Probably illegal. Definitely rude.",
  cat: "Miso sniffs it, sneezes, and files a formal complaint with her tail.",
  crab: "The crab eyes the offering, unimpressed. It has standards. Low ones, but standards.",
  stove: "The stove is cold and uninterested. It has seen better fuel than this.",
  portrait: "Grandfather's portrait does not want it. His painted eyes say so.",
  radio: "The radio crackles at the offering, then goes back to its shanty.",
  boat: "The boat is too far away to take deliveries. Shame.",
};

export function useItemOn(state, item, id) {
  const h = hotspotById(id);
  if (!h || h.scene !== state.scene) return state;
  state.clicks += 1;
  if (state.inventory.indexOf(item) === -1) {
    say(state, "MIRA", "I do not have that.");
    return state;
  }
  if (item === "brassKey" && id === "drawer" && state.scene === "cottage") {
    if (!state.drawerOpen) {
      state.drawerOpen = true;
      say(state, "MIRA", "Click! The little lock gives up. The drawer slides open — matches inside!");
    } else {
      say(state, "MIRA", "The drawer is already open.");
    }
    return state;
  }
  if (item === "brassKey" && id === "toCottage" && state.scene === "cliff") {
    if (!state.cottageOpen) {
      state.cottageOpen = true;
      state.scene = "cottage";
      say(state, "MIRA", "The key turns! The cottage smells of salt, old books, and Miso's disapproval.");
    }
    return state;
  }
  if (item === "oilCan" && id === "lamp" && state.scene === "lamp") {
    if (!state.lampOiled) {
      state.lampOiled = true;
      say(state, "MIRA", "Glug, glug, glug. The lamp drinks the oil like a sailor drinks rum. Full!");
    } else {
      say(state, "MIRA", "The lamp is already full of oil.");
    }
    return state;
  }
  if (item === "matches" && id === "lamp" && state.scene === "lamp") {
    if (!state.lampOiled) {
      say(state, "MIRA", "Strike a match on a dry lamp? That is how you burn eyebrows, not lighthouses. Oil first.");
    } else if (!state.lampLit) {
      state.lampLit = true;
      say(state, "MIRA", "Fwoosh! The wick catches! The lamp burns — dim and smoky through the dirty lens, but it BURNS.");
    } else {
      say(state, "MIRA", "The lamp already burns.");
    }
    return state;
  }
  if (item === "lensCloth" && id === "lens" && state.scene === "lamp") {
    if (!state.lampLit) {
      say(state, "MIRA", "The lens is cold and dark. No point polishing glass no light passes through yet. Light the lamp first.");
    } else if (!state.lensClean) {
      state.lensClean = true;
      say(state, "MIRA", "The cloth sweeps the soot away — the lens gleams! But the beam points at the ceiling. Turn the crank to aim it at the sea.");
    } else {
      say(state, "MIRA", "The lens already gleams.");
    }
    return state;
  }
  const line = WRONG_LINES[id] || "That does not go there. Mira reconsiders her life choices briefly.";
  say(state, "MIRA", line);
  return state;
}

export function selectItem(state, index) {
  const item = state.inventory[index - 1];
  if (item) state.selected = item;
  return state;
}

export function goScene(state, scene) {
  if (scene === "cliff" || scene === "cottage" || scene === "lamp") {
    state.scene = scene;
  }
  return state;
}

export function askHint(state) {
  state.clicks += 1;
  state.hints += 1;
  say(state, "SQUAWK", HINT_LINES[progressIndex(state)]);
  return state.dialogue.text;
}

// ---------------------------------------------------------------------------
// Scripted solution + action application
// ---------------------------------------------------------------------------

// Canonical 16-action solution: 15 clicks plus 1 hint, including one
// deliberate matches-before-oil failure at step 11.
export const scriptedWinActions = [
  { type: "click", id: "nailKey" },
  { type: "click", id: "seagull" },
  { type: "click", id: "toCottage" },
  { type: "click", id: "oilShelf" },
  { type: "click", id: "clothTable" },
  { type: "use", item: "brassKey", id: "drawer" },
  { type: "click", id: "drawer" },
  { type: "click", id: "cat" },
  { type: "click", id: "toCliff" },
  { type: "click", id: "lighthouseDoor" },
  { type: "use", item: "matches", id: "lamp" },
  { type: "use", item: "oilCan", id: "lamp" },
  { type: "use", item: "matches", id: "lamp" },
  { type: "use", item: "lensCloth", id: "lens" },
  { type: "hint" },
  { type: "click", id: "crank" },
];

export function applyAction(state, action) {
  if (!action || !action.type) return state;
  if (action.type === "click") return clickHotspot(state, action.id);
  if (action.type === "use") return useItemOn(state, action.item, action.id);
  if (action.type === "hint") {
    askHint(state);
    return state;
  }
  if (action.type === "select") return selectItem(state, action.index);
  if (action.type === "go") return goScene(state, action.scene);
  return state;
}
