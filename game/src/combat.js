// combat.js — turns and the ordinary encounter. Every foe telegraphs its
// intent (stalk -> WIND-UP -> heavy strike), so the three choices beside a
// foe are a real decision, not a dice roll: strike hard and eat the reply,
// feint-step so the heavy blow whiffs, or spend stamina on a gear trick.

import { FOES, GEAR, HAZARDS } from "./config.js";
import { foeAt, isWall, key, raiseStorm, regionOf } from "./world.js";

export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function adjacentFoe(state) {
  const { x, y } = state.player;
  return state.foes.find((f) => f.hp > 0 &&
    Math.abs(f.x - x) + Math.abs(f.y - y) === 1) || null;
}

// The three tactical choices, worded with their trade-offs for the panel.
export function encounterChoices(state, foe) {
  const spec = FOES[foe.kind];
  const heavy = foe.intent === "windup";
  const trickGear = state.player.gear[0];
  return [
    { n: 1, name: "STRIKE", text: `deal 4-6 dmg${heavy ? ", but its heavy blow lands" : ", it replies for " + spec.hit}` },
    { n: 2, name: "FEINT-STEP", text: heavy ? "step aside: the heavy blow MISSES, foe overextends" : "step aside, foe loses its turn, you deal 0" },
    { n: 3, name: trickGear ? "GEAR: " + GEAR[trickGear].label.toUpperCase() : "GEAR (none carried)",
      text: trickGear ? `cost 3 stamina — ${GEAR[trickGear].trick}` : "find gear in the pass to unlock this" },
  ];
}

function hurtPlayer(state, amount, cause) {
  const p = state.player;
  p.hp -= amount;
  if (p.hp <= 0 && state.phase !== "dead") {
    p.hp = 0;
    state.phase = "dead";
    state.outcome = { won: false, cause, region: regionOf(p.x, p.y) + 1 };
    say(state, `You fall in region ${state.outcome.region}. The mountain keeps you.`);
  }
}

function completeQuest(state) {
  state.quest.done = true;
  // A second wind for the descent: the return is about the changed pass,
  // not about limping home on 1 HP.
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 10);
  state.phase = "return";
  const { drifts, iced } = raiseStorm(state);
  say(state, state.quest.doneLine);
  say(state, `THE PASS HAS CHANGED: storm snow (${drifts} drifts), doors iced shut (${iced.join(", ")}), storm wolves hunting. Reach the exit (<) in region 1.`);
}

function damageFoe(state, foe, amount, how) {
  foe.hp -= amount;
  say(state, `${how} — ${FOES[foe.kind].label} takes ${amount} (HP ${Math.max(0, foe.hp)}/${foe.maxHp}).`);
  if (foe.hp <= 0) {
    state.kills++;
    say(state, `The ${FOES[foe.kind].label} is driven off.`);
    if (foe.kind === "beast" && state.quest.kind === "beast" && !state.quest.done) completeQuest(state);
  }
}

// One foe's turn. Intent cycle: stalk (move/hit) -> windup (telegraphed,
// no hit) -> heavy strike if still adjacent, else the blow whiffs.
function foeTurn(state, foe) {
  const p = state.player, spec = FOES[foe.kind];
  if (foe.hp <= 0 || state.phase === "dead" || state.phase === "won") return;
  if (foe.stunned > 0) { foe.stunned--; foe.intent = "stalk"; return; }
  const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
  const sameRegion = regionOf(foe.x, foe.y) === regionOf(p.x, p.y);
  if (foe.intent === "windup") {
    foe.intent = "stalk";
    if (dist === 1) {
      say(state, `The ${spec.label}'s heavy blow lands for ${spec.heavy}!`);
      hurtPlayer(state, spec.heavy, `crushed by a ${spec.label}'s heavy blow`);
    } else say(state, `The ${spec.label}'s heavy blow whiffs past you.`);
    return;
  }
  if (dist === 1) {
    foe.cycle++;
    if (foe.cycle % 3 === 2) {
      foe.intent = "windup";
      say(state, `The ${spec.label} WINDS UP a heavy blow (${spec.heavy} dmg) — feint (2) or finish it!`);
    } else {
      say(state, `The ${spec.label} hits you for ${spec.hit}.`);
      hurtPlayer(state, spec.hit, `mauled by a ${spec.label}`);
    }
    return;
  }
  // Foes lumber: they close in only every other turn, so a climber can
  // break away — but standing beside one is still a real fight.
  if ((sameRegion || (state.phase === "return" && dist <= 9)) &&
      (state.turn + foe.id) % 2 === 0) {
    const steps = Math.abs(p.x - foe.x) > Math.abs(p.y - foe.y)
      ? [[Math.sign(p.x - foe.x), 0], [0, Math.sign(p.y - foe.y)]]
      : [[0, Math.sign(p.y - foe.y)], [Math.sign(p.x - foe.x), 0]];
    for (const [dx, dy] of steps) {
      const nx = foe.x + dx, ny = foe.y + dy;
      if (!isWall(state, nx, ny) && !foeAt(state, nx, ny) && !(nx === p.x && ny === p.y)) {
        foe.x = nx; foe.y = ny; break;
      }
    }
  }
}

function endTurn(state) {
  state.turn++;
  const p = state.player;
  p.stamina = Math.min(10, p.stamina + 1);
  for (const foe of [...state.foes]) foeTurn(state, foe);
  state.foes = state.foes.filter((f) => f.hp > 0);
}

// action: {type:"move",dx,dy} | {type:"wait"} | {type:"take"} | {type:"choice",n}
export function playerAction(state, action) {
  if (state.phase === "dead" || state.phase === "won") return state;
  const p = state.player;

  if (action.type === "choice") {
    const foe = adjacentFoe(state);
    if (!foe) { say(state, "No foe beside you — move to engage."); return state; }
    const spec = FOES[foe.kind];
    if (action.n === 1) {
      damageFoe(state, foe, state.rng.range(4, 6), "You strike");
    } else if (action.n === 2) {
      // Step to a free neighbour away from the foe; its blow then whiffs.
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [p.x + dx, p.y + dy])
        .filter(([x, y]) => !isWall(state, x, y) && !foeAt(state, x, y))
        .sort((a, b) => (Math.abs(b[0] - foe.x) + Math.abs(b[1] - foe.y)) -
                        (Math.abs(a[0] - foe.x) + Math.abs(a[1] - foe.y)));
      if (options.length) { [p.x, p.y] = options[0]; }
      say(state, `You feint-step away from the ${spec.label}.`);
      if (foe.intent !== "windup") foe.stunned = 1;
    } else if (action.n === 3) {
      const gear = p.gear[0];
      if (!gear) { say(state, "You carry no gear yet — find some in the pass."); return state; }
      if (p.stamina < 3) { say(state, "Too winded for a gear trick (needs 3 stamina)."); return state; }
      p.stamina -= 3;
      if (gear === "crampons") { damageFoe(state, foe, 3, "Spike-kick"); foe.stunned = 1; }
      else if (gear === "rope") { say(state, `Trip-line! The ${spec.label} falls and loses its strike.`); foe.stunned = 1; foe.intent = "stalk"; }
      else if (gear === "lantern") { say(state, `Lantern flare blinds the ${spec.label}.`); foe.stunned = 1; foe.intent = "stalk"; }
      else if (gear === "ward") { damageFoe(state, foe, 2, "Ward-pulse"); p.hp = Math.min(p.maxHp, p.hp + 2); say(state, "The ward knits you (+2 HP)."); }
      else if (gear === "bane") { damageFoe(state, foe, spec.beast ? 6 : 2, "Beast-bane shot"); }
    }
    endTurn(state);
    return state;
  }

  if (action.type === "take") {
    const here = state.items.get(key(p.x, p.y));
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [p.x + dx, p.y + dy])
      .find(([x, y]) => state.items.has(key(x, y)));
    const cell = here ? [p.x, p.y] : near;
    if (!cell) { say(state, "No gear within reach."); return state; }
    const kind = state.items.get(key(cell[0], cell[1]));
    state.items.delete(key(cell[0], cell[1]));
    if (!p.gear.includes(kind)) p.gear.unshift(kind);
    state.gearFound++;
    p.hp = Math.min(p.maxHp, p.hp + 4);
    say(state, `Taken: ${GEAR[kind].label} (+4 HP trail ration) — opens ${GEAR[kind].opens}; trick: ${GEAR[kind].trick}.`);
    endTurn(state);
    return state;
  }

  if (action.type === "wait") { say(state, "You wait, watching the pass."); endTurn(state); return state; }

  if (action.type === "move") {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const foe = foeAt(state, nx, ny);
    if (foe) { // bump-attack is the plain strike
      damageFoe(state, foe, state.rng.range(4, 6), "You strike");
      endTurn(state);
      return state;
    }
    if (isWall(state, nx, ny)) { say(state, "Blocked — the mountain says no."); return state; }
    const tile = state.tiles[ny][nx];
    const hazard = HAZARDS[tile];
    if (hazard && !p.gear.includes(hazard.gear)) {
      say(state, `${hazard.verb} (-${hazard.hurt} HP). ${GEAR[hazard.gear].label} would make ${hazard.word} safe.`);
      hurtPlayer(state, hazard.hurt, `lost to ${hazard.word} without ${GEAR[hazard.gear].label.toLowerCase()}`);
      p.x = nx; p.y = ny;
    } else {
      if (hazard) say(state, `Your ${GEAR[hazard.gear].label.toLowerCase()} carries you over the ${hazard.word}.`);
      p.x = nx; p.y = ny;
    }
    // Objective reached?
    if (!state.quest.done && state.quest.kind !== "beast" &&
        nx === state.objective.x && ny === state.objective.y) {
      if (state.quest.kind === "curse" && !p.gear.includes("ward"))
        say(state, "The cursed shrine repels you — bring a ward-charm (w) to break it.");
      else completeQuest(state);
    }
    // Home?
    if (tile === "<") {
      if (state.quest.done) {
        state.phase = "won";
        state.outcome = { won: true, cause: "quest complete, home safe", region: 1 };
        say(state, "You descend to the trailhead. The pass lets you go.");
      } else say(state, "The exit (<) — but your quest is not done. The mountain calls you back up.");
    }
    endTurn(state);
    return state;
  }
  return state;
}
