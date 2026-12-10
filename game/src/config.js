// config.js — every constant the pass is built from: sizes, region themes,
// gear, hazards and foe kinds. Tuning the game means editing this file only.

export const REGION_W = 15;          // tiles across one region
export const REGION_H = 10;          // tiles down one region
export const GRID = 3;               // 3 x 3 = nine connected regions
export const MAP_W = REGION_W * GRID;
export const MAP_H = REGION_H * GRID;

export const PLAYER_HP = 34;
export const PLAYER_STAMINA = 10;

// One theme per region slot (row-major). `wall` is the blocking glyph,
// `hazard` the dangerous floor and `gear` the kit that makes it safe.
export const THEMES = [
  { name: "Trailhead Pines", wall: "T", wallWord: "pine",   hazard: null, gear: null,       foe: "wolf" },
  { name: "Scree Slope",     wall: "^", wallWord: "scree",  hazard: ":",  gear: "rope",     foe: "goat" },
  { name: "Wind Shrine",     wall: "O", wallWord: "pillar", hazard: "%",  gear: "ward",     foe: "wisp" },
  { name: "Frozen Tarn",     wall: "#", wallWord: "icewall",hazard: "~",  gear: "crampons", foe: "wolf" },
  { name: "Lantern Cave",    wall: "#", wallWord: "rock",   hazard: ",",  gear: "lantern",  foe: "bat" },
  { name: "Goat Ledge",      wall: "^", wallWord: "crag",   hazard: ":",  gear: "rope",     foe: "goat" },
  { name: "Blue Glacier",    wall: "#", wallWord: "serac",  hazard: "~",  gear: "crampons", foe: "wraith" },
  { name: "Old Battlefield", wall: "X", wallWord: "bones",  hazard: "%",  gear: "ward",     foe: "wraith" },
  { name: "Summit Gate",     wall: "A", wallWord: "peak",   hazard: "~",  gear: "crampons", foe: "wraith" },
];

// Gear found in the pass. Each piece both opens a hazard and is a combat
// tool (choice 3 in an encounter), so carrying it shapes two decisions.
export const GEAR = {
  crampons: { glyph: "c", label: "Crampons",   opens: "ice ~",     trick: "spike-kick: 3 dmg, foe slips a turn" },
  rope:     { glyph: "r", label: "Rope",       opens: "chasm :",   trick: "trip-line: foe falls, loses its strike" },
  lantern:  { glyph: "l", label: "Lantern",    opens: "dark ,",    trick: "flare: blind foe, its strike misses" },
  ward:     { glyph: "w", label: "Ward-charm", opens: "curse %",   trick: "ward-pulse: 2 dmg and you heal 2" },
  bane:     { glyph: "b", label: "Beast-bane", opens: "beast B",   trick: "bane-shot: 6 dmg to beasts, 2 else" },
};

// Dangerous floor: stepping on it without the matching gear costs health
// (and usually the move). With the gear it is just floor.
export const HAZARDS = {
  "~": { word: "glacier ice", gear: "crampons", hurt: 2, verb: "You slip on the ice" },
  ":": { word: "chasm edge",  gear: "rope",     hurt: 3, verb: "The ledge crumbles" },
  ",": { word: "pitch dark",  gear: "lantern",  hurt: 1, verb: "You stumble in the dark" },
  "%": { word: "cursed ground", gear: "ward",   hurt: 2, verb: "The curse bites" },
};

export const FOES = {
  wolf:   { glyph: "d", label: "pass wolf",  hp: 7,  hit: 1, heavy: 4, beast: true },
  goat:   { glyph: "g", label: "crag goat",  hp: 7,  hit: 1, heavy: 3, beast: true },
  bat:    { glyph: "v", label: "cave bat",   hp: 5,  hit: 1, heavy: 3, beast: true },
  wisp:   { glyph: "y", label: "shrine wisp",hp: 6,  hit: 1, heavy: 4, beast: false },
  wraith: { glyph: "W", label: "frost wraith",hp: 10, hit: 2, heavy: 5, beast: false },
  beast:  { glyph: "B", label: "THE BEAST",  hp: 18, hit: 2, heavy: 6, beast: true },
};

export const CONTROLS =
  "Move WASD / arrows · bump = strike · 1/2/3 encounter choice · G take gear · . wait · R same seed · N new seed";
export const CREDIT =
  "All ASCII art drawn for this game — no external assets. An original roguelike; no fork, no port.";
