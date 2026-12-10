// world.js — generates the seeded pass: nine themed regions in a 3x3 grid,
// doors on every shared edge (so all nine are always connected), gear and
// foes scattered by the seed, and the storm that changes the pass on return.

import { GRID, MAP_H, MAP_W, REGION_H, REGION_W, THEMES, FOES, PLAYER_HP, PLAYER_STAMINA } from "./config.js";
import { makeRng } from "./random.js";
import { rollQuest } from "./quests.js";

export const key = (x, y) => x + "," + y;
export const regionOf = (x, y) =>
  Math.floor(y / REGION_H) * GRID + Math.floor(x / REGION_W);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

export function createGame(seed) {
  const rng = makeRng(seed);
  const quest = rollQuest(rng, THEMES);
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) tiles.push(new Array(MAP_W).fill("."));

  // Region borders are themed walls; a door (+) opens the middle of each
  // shared edge, which is what makes the nine regions one connected pass.
  const doors = [];
  for (let r = 0; r < 9; r++) {
    const ox = (r % GRID) * REGION_W, oy = Math.floor(r / GRID) * REGION_H;
    const wall = THEMES[r].wall;
    for (let x = 0; x < REGION_W; x++) { tiles[oy][ox + x] = wall; tiles[oy + REGION_H - 1][ox + x] = wall; }
    for (let y = 0; y < REGION_H; y++) { tiles[oy + y][ox] = wall; tiles[oy + y][ox + REGION_W - 1] = wall; }
  }
  for (let r = 0; r < 9; r++) {
    const col = r % GRID, row = Math.floor(r / GRID);
    const ox = col * REGION_W, oy = row * REGION_H;
    if (col < GRID - 1) {
      const y = oy + Math.floor(REGION_H / 2);
      tiles[y][ox + REGION_W - 1] = "+"; tiles[y][ox + REGION_W] = "+";
      doors.push({ a: r, b: r + 1, cells: [[ox + REGION_W - 1, y], [ox + REGION_W, y]] });
    }
    if (row < GRID - 1) {
      const x = ox + Math.floor(REGION_W / 2);
      tiles[oy + REGION_H - 1][x] = "+"; tiles[oy + REGION_H][x] = "+";
      doors.push({ a: r, b: r + GRID, cells: [[x, oy + REGION_H - 1], [x, oy + REGION_H]] });
    }
  }

  // Interior dressing: themed obstacles and hazard patches. The middle row
  // and column of each region stay clear, so doors always reach each other.
  const midX = Math.floor(REGION_W / 2), midY = Math.floor(REGION_H / 2);
  for (let r = 0; r < 9; r++) {
    const ox = (r % GRID) * REGION_W, oy = Math.floor(r / GRID) * REGION_H;
    const theme = THEMES[r];
    for (let i = 0; i < 16; i++) {
      const x = ox + rng.range(1, REGION_W - 2), y = oy + rng.range(1, REGION_H - 2);
      if (x - ox === midX || y - oy === midY) continue;
      if (tiles[y][x] === ".") tiles[y][x] = theme.wall;
    }
    if (theme.hazard) {
      for (let i = 0; i < 9; i++) {
        const x = ox + rng.range(1, REGION_W - 2), y = oy + rng.range(1, REGION_H - 2);
        if (x - ox === midX && y - oy === midY) continue;
        if (tiles[y][x] === ".") tiles[y][x] = theme.hazard;
      }
    }
  }

  const freeCell = (r, avoid = []) => {
    const ox = (r % GRID) * REGION_W, oy = Math.floor(r / GRID) * REGION_H;
    for (let tries = 0; tries < 200; tries++) {
      const x = ox + rng.range(1, REGION_W - 2), y = oy + rng.range(1, REGION_H - 2);
      if (tiles[y][x] === "." && !avoid.some(([ax, ay]) => ax === x && ay === y)) return [x, y];
    }
    return [ox + midX, oy + midY];
  };

  // All five gear pieces wait in regions 2-6, before the quest region, so
  // the right kit is always findable before the danger it gates.
  const items = new Map();
  const gearKinds = rng.shuffle(["crampons", "rope", "lantern", "ward", "bane"]);
  gearKinds.forEach((kind, i) => {
    const [x, y] = freeCell(1 + i);
    items.set(key(x, y), kind);
  });

  // Objective in the quest region; the Beast itself is the objective there.
  const [objX, objY] = freeCell(quest.region);
  const foes = [];
  const addFoe = (kind, x, y) => foes.push({
    kind, x, y, hp: FOES[kind].hp, maxHp: FOES[kind].hp,
    intent: "stalk", cycle: rng.int(3), stunned: 0, id: foes.length + 1,
  });
  for (let r = 1; r < 9; r++) {
    const [x, y] = freeCell(r, [[objX, objY]]);
    addFoe(THEMES[r].foe, x, y);
    if (r >= 4 && rng.chance(0.6)) { const [x2, y2] = freeCell(r, [[objX, objY], [x, y]]); addFoe(THEMES[r].foe, x2, y2); }
  }
  if (quest.kind === "beast") addFoe("beast", objX, objY);

  const startX = midX, startY = midY;
  tiles[startY][startX - 2] = "<"; // trailhead exit, region 1

  return {
    seed: String(seed), rng, quest, tiles, doors, items, foes,
    objective: { x: objX, y: objY },
    player: { x: startX, y: startY, hp: PLAYER_HP, maxHp: PLAYER_HP, stamina: PLAYER_STAMINA, gear: [] },
    turn: 0, phase: "climb", // climb -> return -> won | dead
    log: [`You shoulder your pack at the trailhead. Seed ${seed}.`, quest.clue],
    outcome: null, kills: 0, gearFound: 0,
  };
}

// The pass changes on the way back: storm snow drifts over the floors, two
// doors ice shut (the grid still connects around them) and storm wolves
// come down to hunt the returning climber.
export function raiseStorm(state) {
  const { rng, tiles } = state;
  let drifts = 0;
  for (let y = 1; y < MAP_H - 1; y++)
    for (let x = 1; x < MAP_W - 1; x++)
      if (tiles[y][x] === "." && rng.chance(0.16)) { tiles[y][x] = '"'; drifts++; }
  const iced = [];
  for (const door of state.doors) {
    const pair = door.a + "-" + door.b;
    if (pair === "1-4" || pair === "5-8") {
      for (const [x, y] of door.cells) tiles[y][x] = "#";
      iced.push(`region ${door.a + 1}–${door.b + 1}`);
    }
  }
  for (const r of [1, 3, 4]) {
    const ox = (r % GRID) * REGION_W, oy = Math.floor(r / GRID) * REGION_H;
    for (let tries = 0; tries < 60; tries++) {
      const x = ox + rng.range(1, REGION_W - 2), y = oy + rng.range(1, REGION_H - 2);
      if ((tiles[y][x] === "." || tiles[y][x] === '"') &&
          !state.foes.some((f) => f.x === x && f.y === y) &&
          !(state.player.x === x && state.player.y === y)) {
        state.foes.push({ kind: "wolf", x, y, hp: FOES.wolf.hp, maxHp: FOES.wolf.hp,
          intent: "stalk", cycle: 0, stunned: 0, id: 100 + r, storm: true });
        break;
      }
    }
  }
  return { drifts, iced };
}

export function foeAt(state, x, y) {
  return state.foes.find((f) => f.hp > 0 && f.x === x && f.y === y) || null;
}

export function isWall(state, x, y) {
  if (!inBounds(x, y)) return true;
  const t = state.tiles[y][x];
  return t !== "." && t !== "+" && t !== "<" && t !== '"' &&
    !Object.hasOwn({ "~": 1, ":": 1, ",": 1, "%": 1 }, t);
}
