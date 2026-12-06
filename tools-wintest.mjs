// tools-wintest.mjs — logic tests for THE LAST LIGHT OF TANJUNG SENJA.
// Runs the pure state machine (game/src/logic.js) with no browser:
// scripted win on 4 seeds, guards, locked doors, wrong combinations,
// crank guards, and every hotspot hit at its centre.
// Usage: node tools-wintest.mjs  ->  "25 passed, 0 failed"
import {
  createGame,
  clickHotspot,
  useItemOn,
  selectItem,
  goScene,
  askHint,
  isWon,
  hotspotAt,
  hotspotById,
  applyAction,
  progressStage,
  hasItem,
  SCRIPTED_WIN_ACTIONS,
  SQUAWK_LINES,
  HINT_LINES,
  HOTSPOTS,
} from './game/src/logic.js';

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    failed += 1;
    failures.push(name + ': ' + err.message);
  }
}

function eq(a, b, msg) {
  if (a !== b) throw new Error(msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

function clickId(game, id) {
  const hs = hotspotById(id);
  const ev = clickHotspot(game, hs.x + hs.w / 2, hs.y + hs.h / 2);
  ok(ev, 'click on ' + id + ' should hit');
  return ev;
}

// Reach a scene through the front door, the way a player does.
function reachCottage(game) {
  clickId(game, 'nailKey');
  clickId(game, 'toCottage');
  eq(game.scene, 'cottage', 'should be in the cottage');
}

function reachLamp(game) {
  reachCottage(game);
  clickId(game, 'oilShelf');
  clickId(game, 'clothTable');
  useItemOn(game, 'brassKey', 'drawer');
  clickId(game, 'drawer');
  clickId(game, 'toCliff');
  clickId(game, 'lighthouseDoor');
  eq(game.scene, 'lamp', 'should be in the lamp room');
}

function runScriptedWin(seed) {
  const game = createGame(seed);
  for (const action of SCRIPTED_WIN_ACTIONS) applyAction(game, action);
  return game;
}

// 1-4. The scripted win works on four seeds.
for (const seed of [1, 2, 3, 4]) {
  test('scripted win on seed ' + seed, () => {
    const game = runScriptedWin(seed);
    ok(isWon(game), 'game should be won');
    eq(game.scene, 'lamp', 'win happens in the lamp room');
    eq(game.inventory.length, 4, 'all four items collected');
  });
}

// 5. The scripted win counts 16 clicks and 1 hint, and ends on the crank line.
test('scripted win counts 16 clicks and 1 hint', () => {
  const game = runScriptedWin(1);
  eq(game.clicks, 16, 'click count');
  eq(game.hints, 1, 'hint count');
  eq(
    game.dialogue.text,
    'The crank turns — the lens swings round — and the beam EXPLODES across the sea! THE LIGHT IS LIT!',
    'final dialogue is the crank win line',
  );
});

// 6. The cottage stays locked without the key.
test('cottage locked without the key', () => {
  const game = createGame(1);
  const ev = clickId(game, 'toCottage');
  eq(game.scene, 'cliff', 'still on the cliff');
  ok(ev.text.indexOf('locked') !== -1, 'locked line shown');
  eq(game.cottageUnlocked, false, 'cottage still locked');
});

// 7. The key opens the cottage.
test('key unlocks the cottage', () => {
  const game = createGame(1);
  clickId(game, 'nailKey');
  ok(hasItem(game, 'brassKey'), 'key in inventory');
  const ev = clickId(game, 'toCottage');
  eq(game.scene, 'cottage', 'inside the cottage');
  eq(game.cottageUnlocked, true, 'cottage unlocked');
  ok(ev.text.indexOf('The key turns!') === 0, 'unlock line shown');
});

// 8. The drawer is locked until the key is used on it.
test('drawer locked until the key is used', () => {
  const game = createGame(1);
  reachCottage(game);
  const ev = clickId(game, 'drawer');
  ok(ev.text.indexOf('Locked.') === 0, 'locked drawer line');
  eq(game.drawerOpen, false, 'drawer still shut');
});

// 9. Key on the drawer opens it; the drawer then gives up its matches.
test('key opens the drawer, matches inside', () => {
  const game = createGame(1);
  reachCottage(game);
  const ev = useItemOn(game, 'brassKey', 'drawer');
  eq(game.drawerOpen, true, 'drawer open');
  ok(ev.text.indexOf('Click!') === 0, 'unlock line');
  clickId(game, 'drawer');
  ok(hasItem(game, 'matches'), 'matches taken');
});

// 10. Matches on a dry lamp fail with the eyebrow joke.
test('matches on a dry lamp fail', () => {
  const game = createGame(1);
  reachLamp(game);
  const ev = useItemOn(game, 'matches', 'lamp');
  eq(game.lampLit, false, 'lamp stays dark');
  ok(ev.text.indexOf('burn eyebrows') !== -1, 'dry-lamp joke');
});

// 11. Oil first, then matches: the lamp lights.
test('oil then matches lights the lamp', () => {
  const game = createGame(1);
  reachLamp(game);
  useItemOn(game, 'oilCan', 'lamp');
  eq(game.lampOiled, true, 'lamp oiled');
  const ev = useItemOn(game, 'matches', 'lamp');
  eq(game.lampLit, true, 'lamp lit');
  ok(ev.text.indexOf('Fwoosh!') === 0, 'ignite line');
});

// 12. The cloth on a dark lens fails.
test('cloth on the lens before lighting fails', () => {
  const game = createGame(1);
  reachLamp(game);
  const ev = useItemOn(game, 'lensCloth', 'lens');
  eq(game.lensClean, false, 'lens stays dirty');
  ok(ev.text.indexOf('Light the lamp first') !== -1, 'light-first line');
});

// 13. The crank before lighting only squeaks.
test('crank before lighting fails', () => {
  const game = createGame(1);
  reachLamp(game);
  const ev = clickId(game, 'crank');
  eq(game.won, false, 'no win yet');
  ok(ev.text.indexOf('squeaks') !== -1, 'squeak line');
});

// 14. The crank with a lit but dirty lens refuses to aim.
test('crank with a dirty lens fails', () => {
  const game = createGame(1);
  reachLamp(game);
  useItemOn(game, 'oilCan', 'lamp');
  useItemOn(game, 'matches', 'lamp');
  const ev = clickId(game, 'crank');
  eq(game.won, false, 'no win yet');
  ok(ev.text.indexOf('Polish it first') !== -1, 'polish-first line');
});

// 15. Clean the lens, turn the crank: the light is lit.
test('polish then crank wins', () => {
  const game = createGame(1);
  reachLamp(game);
  useItemOn(game, 'oilCan', 'lamp');
  useItemOn(game, 'matches', 'lamp');
  const cleanEv = useItemOn(game, 'lensCloth', 'lens');
  eq(game.lensClean, true, 'lens clean');
  ok(cleanEv.text.indexOf('lens gleams') !== -1, 'polish line');
  clickId(game, 'crank');
  ok(isWon(game), 'won');
});

// 16. A key fed to the seagull gets the rude joke.
test('wrong combo: key on the seagull', () => {
  const game = createGame(1);
  clickId(game, 'nailKey');
  const ev = useItemOn(game, 'brassKey', 'seagull');
  ok(ev.text.indexOf('You cannot feed a key to a seagull') === 0, 'seagull joke');
});

// 17. Anything offered to the cat gets a formal complaint.
test('wrong combo: oil on the cat', () => {
  const game = createGame(1);
  reachCottage(game);
  clickId(game, 'oilShelf');
  const ev = useItemOn(game, 'oilCan', 'cat');
  ok(ev.text.indexOf('formal complaint with her tail') !== -1, 'cat joke');
  eq(ev.speaker, 'MISO', 'the cat answers');
});

// 18. The crab is not interested either.
test('wrong combo: matches on the crab', () => {
  const game = createGame(1);
  reachCottage(game);
  clickId(game, 'oilShelf');
  clickId(game, 'clothTable');
  useItemOn(game, 'brassKey', 'drawer');
  clickId(game, 'drawer');
  clickId(game, 'toCliff');
  const ev = useItemOn(game, 'matches', 'crab');
  ok(ev, 'an event is returned');
  ok(ev.text.indexOf('crab') !== -1, 'crab answers back');
});

// 19. Every hotspot answers at its centre.
test('all 22 hotspots hit at centre', () => {
  for (const hs of HOTSPOTS) {
    const game = createGame(1);
    if (hs.scene === 'cottage') reachCottage(game);
    if (hs.scene === 'lamp') reachLamp(game);
    const hit = hotspotAt(game, hs.x + hs.w / 2, hs.y + hs.h / 2);
    ok(hit && hit.id === hs.id, 'hotspotAt finds ' + hs.id);
    const ev = clickHotspot(game, hs.x + hs.w / 2, hs.y + hs.h / 2);
    ok(ev && ev.text && ev.text.length > 0, hs.id + ' answers with a line');
  }
  eq(HOTSPOTS.length, 22, '22 hotspots in total');
});

// 20. Squawk's line follows progress through all 8 stages. (Squawk lives
// on the cliff, so the test walks back out to ask him after each step.)
test('Squawk is state-aware across 8 stages', () => {
  const seen = new Set();
  const game = createGame(1);
  const askSquawk = () => seen.add(clickId(game, 'seagull').text);
  askSquawk(); // stage 0: no key
  clickId(game, 'nailKey');
  askSquawk(); // stage 1: key, cottage locked
  clickId(game, 'toCottage');
  clickId(game, 'toCliff');
  askSquawk(); // stage 2: cottage open, items missing
  clickId(game, 'toCottage');
  clickId(game, 'oilShelf');
  clickId(game, 'clothTable');
  useItemOn(game, 'brassKey', 'drawer');
  clickId(game, 'drawer');
  clickId(game, 'toCliff');
  askSquawk(); // stage 3: all items, lamp not oiled
  clickId(game, 'lighthouseDoor');
  useItemOn(game, 'oilCan', 'lamp');
  clickId(game, 'stairsDown');
  askSquawk(); // stage 4: oiled, not lit
  clickId(game, 'lighthouseDoor');
  useItemOn(game, 'matches', 'lamp');
  clickId(game, 'stairsDown');
  askSquawk(); // stage 5: lit, lens dirty
  clickId(game, 'lighthouseDoor');
  useItemOn(game, 'lensCloth', 'lens');
  clickId(game, 'stairsDown');
  askSquawk(); // stage 6: clean, not aimed
  clickId(game, 'lighthouseDoor');
  clickId(game, 'crank');
  clickId(game, 'stairsDown');
  askSquawk(); // stage 7: won
  eq(seen.size, 8, '8 distinct Squawk lines');
  eq(SQUAWK_LINES.length, 8, '8 Squawk lines defined');
});

// 21. Hints track progress too, and count as hints.
test('hints follow progress and count', () => {
  const game = createGame(1);
  const first = askHint(game);
  eq(first.text, HINT_LINES[0], 'first hint is the key hint');
  eq(game.hints, 1, 'one hint used');
  clickId(game, 'nailKey');
  const second = askHint(game);
  eq(second.text, HINT_LINES[1], 'second hint is the cottage hint');
  eq(game.clicks, 3, 'hint clicks count (key + 2 hints)');
  eq(HINT_LINES.length, 8, '8 hint lines defined');
});

// 22. Inventory selection toggles and rejects what you do not own.
test('selectItem toggles and guards', () => {
  const game = createGame(1);
  eq(selectItem(game, 'oilCan'), null, 'cannot select what you do not own');
  clickId(game, 'nailKey');
  eq(selectItem(game, 'brassKey'), 'brassKey', 'key selected');
  eq(selectItem(game, 'brassKey'), null, 'second tap deselects');
  eq(selectItem(game, null), null, 'explicit clear');
});

// 23. Travel only goes where the paths go.
test('goScene guards invalid travel', () => {
  const game = createGame(1);
  eq(goScene(game, 'lamp'), true, 'cliff to lamp is a real path');
  eq(goScene(game, 'cottage'), false, 'lamp to cottage is not a path');
  eq(game.scene, 'lamp', 'still in the lamp room');
  eq(goScene(game, 'cliff'), true, 'lamp to cliff works');
  eq(goScene(game, 'lamp'), true, 'cliff to lamp works again');
});

// 24. Same seed plus same actions is the same game, twice.
test('determinism: same seed, same actions, same state', () => {
  const a = runScriptedWin(7);
  const b = runScriptedWin(7);
  eq(JSON.stringify(a), JSON.stringify(b), 'identical end states');
  const c = createGame(7);
  const d = createGame(7);
  eq(JSON.stringify(c), JSON.stringify(d), 'identical fresh states');
});

// 25. The canonical action list is 16 long, wins, and never loses progress.
test('scripted actions: 16, winning, no dead ends', () => {
  eq(SCRIPTED_WIN_ACTIONS.length, 16, '16 scripted actions');
  const game = createGame(1);
  let inv = 0;
  for (const action of SCRIPTED_WIN_ACTIONS) {
    applyAction(game, action);
    ok(game.inventory.length >= inv, 'inventory never shrinks');
    inv = game.inventory.length;
  }
  ok(isWon(game), 'scripted actions win');
  eq(progressStage(game), 7, 'final stage is won');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failures.length > 0) {
  for (const f of failures) console.log('FAIL: ' + f);
  process.exit(1);
}
