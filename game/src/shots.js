// shots.js — deterministic screenshot scenes (?shot=cover|encounter|return|end).
// Each scene is reached by really playing: a small pathfinder walks the
// adventurer through the pass with the same playerAction a key press uses,
// taking gear and fighting on the way. Nothing is drawn by hand.

import { HAZARDS } from "./config.js";
import { adjacentFoe, playerAction } from "./combat.js";
import { createGame, foeAt, isWall, key } from "./world.js";

function passable(state, x, y, targetKey) {
  if (isWall(state, x, y)) return false;
  if (foeAt(state, x, y) && key(x, y) !== targetKey) return false;
  // Hazards are walkable in a pinch (they hurt without the gear), so the
  // pathfinder may cross them when no clean route exists.
  return true;
}

// Breadth-first next step from the player toward (tx, ty).
function nextStep(state, tx, ty) {
  const start = key(state.player.x, state.player.y);
  const prev = new Map([[start, null]]);
  const queue = [[state.player.x, state.player.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      let cur = key(x, y), step = null;
      while (prev.get(cur)) { step = cur; cur = prev.get(cur); }
      if (!step) return null;
      const [sx, sy] = step.split(",").map(Number);
      return { dx: sx - state.player.x, dy: sy - state.player.y };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (!prev.has(k) && passable(state, nx, ny, key(tx, ty))) {
        prev.set(k, key(x, y));
        queue.push([nx, ny]);
      }
    }
  }
  return null;
}

function walkTo(state, tx, ty, maxSteps = 220) {
  for (let i = 0; i < maxSteps; i++) {
    if (state.phase === "dead" || state.phase === "won") return;
    if (state.player.x === tx && state.player.y === ty) return;
    const foe = adjacentFoe(state);
    if (foe && foe.intent === "windup" && !(foe.x === tx && foe.y === ty)) {
      playerAction(state, { type: "choice", n: 2 }); continue;
    }
    const step = nextStep(state, tx, ty);
    if (!step) { playerAction(state, { type: "wait" }); continue; }
    // A foe in the doorway gets struck rather than walked around forever.
    if (foe && foe.x === state.player.x + step.dx && foe.y === state.player.y + step.dy)
      playerAction(state, { type: "choice", n: 1 });
    else playerAction(state, { type: "move", ...step });
  }
}

function takeGear(state, kind) {
  for (const [k, v] of state.items) {
    if (v !== kind) continue;
    const [x, y] = k.split(",").map(Number);
    walkTo(state, x, y);
    playerAction(state, { type: "take" });
    return;
  }
}

function climbToObjective(state) {
  // Collect the kit the quest and the hazards demand, then the objective.
  takeGear(state, "crampons");
  takeGear(state, "ward");
  if (state.quest.kind === "beast") takeGear(state, "bane");
  takeGear(state, "lantern");
  const { x, y } = state.objective;
  if (state.quest.kind === "beast") {
    // Stand beside the Beast and trade blows, feinting its wind-ups.
    walkTo(state, x, y);
    for (let i = 0; i < 40 && !state.quest.done && state.phase !== "dead"; i++) {
      const foe = adjacentFoe(state);
      if (!foe) { walkTo(state, x, y, 30); continue; }
      playerAction(state, { type: "choice", n: foe.intent === "windup" ? 2 : (i % 3 === 2 ? 3 : 1) });
    }
  } else {
    walkTo(state, x, y);
  }
}

export function buildShot(name, seed) {
  const state = createGame(seed);
  if (name === "cover") return state;
  if (name === "encounter") {
    takeGear(state, "lantern");
    const foe = state.foes
      .filter((f) => f.hp > 0)
      .sort((a, b) => (Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y)) -
                      (Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y)))[0];
    for (let i = 0; i < 8 && !adjacentFoe(state) && state.phase !== "dead"; i++)
      walkTo(state, foe.x, foe.y, 60);
    // Wait beside it until its intent telegraphs the heavy blow.
    for (let i = 0; i < 6 && adjacentFoe(state)?.intent !== "windup" &&
         state.phase !== "dead"; i++)
      playerAction(state, { type: "wait" });
    return state;
  }
  if (name === "return" || name === "end") {
    climbToObjective(state);
    if (name === "return") {
      // Part-way home through the changed pass: region 5's middle.
      walkTo(state, 22, 15, 160);
      return state;
    }
    walkTo(state, state.player.x, state.player.y, 1);
    // Walk home to the trailhead exit tile.
    for (let y = 0; y < state.tiles.length; y++)
      for (let x = 0; x < state.tiles[y].length; x++)
        if (state.tiles[y][x] === "<") walkTo(state, x, y, 260);
    return state;
  }
  return state;
}
