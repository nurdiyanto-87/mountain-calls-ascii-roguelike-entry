// render.js — draws the whole screen from state: the ASCII pass on the
// left (all nine regions at once, so the map reads at a glance) and the
// expedition panel on the right (seed, region, quest, clue, gear, intent).

import { CREDIT, CONTROLS, FOES, GEAR, THEMES } from "./config.js";
import { adjacentFoe, encounterChoices } from "./combat.js";
import { key, regionOf } from "./world.js";

const TILE_CLASS = {
  T: "pine", "^": "scree", O: "pillar", "#": "rock", X: "bones", A: "peak",
  ".": "floor", "+": "door", "<": "exit", '"': "snow",
  "~": "ice", ":": "chasm", ",": "dark", "%": "curse",
};

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function mapHtml(state) {
  const p = state.player;
  const foeCells = new Map(state.foes.filter((f) => f.hp > 0).map((f) => [key(f.x, f.y), f]));
  let html = "";
  for (let y = 0; y < state.tiles.length; y++) {
    for (let x = 0; x < state.tiles[y].length; x++) {
      let glyph = state.tiles[y][x], cls = TILE_CLASS[glyph] || "floor";
      const item = state.items.get(key(x, y));
      if (item) { glyph = GEAR[item].glyph; cls = "gear"; }
      if (!state.quest.done && state.quest.kind !== "beast" &&
          x === state.objective.x && y === state.objective.y) { glyph = "*"; cls = "objective"; }
      const foe = foeCells.get(key(x, y));
      if (foe) {
        glyph = FOES[foe.kind].glyph;
        cls = foe.kind === "beast" ? "beast" : foe.intent === "windup" ? "windup" : "foe";
      }
      if (x === p.x && y === p.y) { glyph = "@"; cls = "player"; }
      html += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    html += "\n";
  }
  return html;
}

function minimapHtml(state) {
  const here = regionOf(state.player.x, state.player.y);
  let cells = "";
  for (let r = 0; r < 9; r++) {
    const mark = r === here ? "@" : r === state.quest.region && !state.quest.done ? "*" : String(r + 1);
    const cls = r === here ? "mini here" : r === state.quest.region ? "mini questreg" : "mini";
    cells += `<span class="${cls}" title="${esc(THEMES[r].name)}">${mark}</span>`;
    if (r % 3 === 2 && r < 8) cells += "<br>";
  }
  return cells;
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.round((value / max) * 12));
  return `<span class="bar ${cls}">${"█".repeat(filled)}${"░".repeat(12 - filled)}</span>`;
}

export function render(state, els) {
  const p = state.player;
  const region = regionOf(p.x, p.y);
  els.map.innerHTML = mapHtml(state);
  els.seed.textContent = "SEED " + state.seed;
  els.region.innerHTML =
    `REGION ${region + 1}/9 — ${esc(THEMES[region].name)}` +
    `<span class="minimap">${minimapHtml(state)}</span>`;
  els.phase.textContent =
    state.phase === "climb" ? "▲ THE CLIMB" :
    state.phase === "return" ? "▼ THE RETURN — THE PASS HAS CHANGED" :
    state.phase === "won" ? "★ RUN COMPLETE" : "✝ RUN ENDED";
  els.phase.className = "phase " + state.phase;
  els.quest.innerHTML =
    `<b>QUEST: ${esc(state.quest.title)}</b>${state.quest.done ? " ✓ DONE — get home" : ""}<br>` +
    `${esc(state.quest.goal)}<br><span class="clue">${esc(state.quest.clue)}</span>`;
  els.vitals.innerHTML =
    `HP ${p.hp}/${p.maxHp} ${bar(p.hp, p.maxHp, "hp")}<br>` +
    `STAMINA ${p.stamina}/10 ${bar(p.stamina, 10, "st")} · TURN ${state.turn} · FOES DRIVEN OFF ${state.kills}`;
  els.gear.innerHTML = "<b>GEAR CARRIED</b> (G = take)<br>" + (p.gear.length
    ? p.gear.map((g) => `<span class="gearline">${GEAR[g].glyph} ${GEAR[g].label} — opens ${GEAR[g].opens}</span>`).join("<br>")
    : '<span class="dim">none yet — gear in regions 2-6 gates the hazards</span>');

  const foe = adjacentFoe(state);
  const nearest = [...state.foes].filter((f) => f.hp > 0)
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) -
                    (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  if (foe && state.phase !== "dead" && state.phase !== "won") {
    const spec = FOES[foe.kind];
    els.encounter.className = "encounter live";
    els.encounter.innerHTML =
      `<b>ENCOUNTER: ${spec.glyph} ${esc(spec.label)}</b> HP ${foe.hp}/${foe.maxHp} · ` +
      `intent: <b class="${foe.intent}">${foe.intent === "windup" ? `⚠ WIND-UP — heavy ${spec.heavy} next turn!` : "stalk (hit " + spec.hit + ")"}</b><br>` +
      encounterChoices(state, foe)
        .map((c) => `<span class="choice">[${c.n}] ${esc(c.name)}</span> ${esc(c.text)}`)
        .join("<br>");
  } else if (nearest) {
    const spec = FOES[nearest.kind];
    const d = Math.abs(nearest.x - p.x) + Math.abs(nearest.y - p.y);
    els.encounter.className = "encounter";
    els.encounter.innerHTML =
      `<b>NEAREST FOE:</b> ${spec.glyph} ${esc(spec.label)} — ${d} steps away, ` +
      `region ${regionOf(nearest.x, nearest.y) + 1}, intent ${nearest.intent}. ` +
      `<span class="dim">Step beside a foe for 3 tactical choices.</span>`;
  } else {
    els.encounter.className = "encounter";
    els.encounter.textContent = "No foes left in the pass.";
  }

  els.log.innerHTML = state.log.slice(-4).map((l) => esc(l)).join("<br>");
  els.controls.textContent = CONTROLS;
  els.credit.textContent = CREDIT;

  if (state.outcome) {
    const o = state.outcome;
    els.outcome.className = "outcome show " + (o.won ? "won" : "dead");
    els.outcome.innerHTML =
      `<div class="outcome-title">${o.won ? "★ THE MOUNTAIN LETS YOU GO" : "✝ THE MOUNTAIN KEEPS YOU"}</div>` +
      `Outcome: <b>${o.won ? "QUEST COMPLETE — HOME SAFE" : "DEATH"}</b> · ${esc(o.cause)}<br>` +
      `Quest: ${esc(state.quest.title)} ${state.quest.done ? "✓" : "✗"} · Seed ${esc(state.seed)} · ` +
      `Turns ${state.turn} · Region reached ${o.region}/9<br>` +
      `Gear carried: ${p.gear.length ? p.gear.map((g) => GEAR[g].label).join(", ") : "none"} · ` +
      `Foes driven off ${state.kills}<br>` +
      `<span class="dim">Press R to retry this seed · N for a new pass</span>`;
  } else {
    els.outcome.className = "outcome";
    els.outcome.innerHTML = "";
  }
}
