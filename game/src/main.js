// main.js — boots the game: reads ?seed= / ?shot=, owns the live state,
// turns key presses into actions and re-renders after every turn.

import { playerAction } from "./combat.js";
import { keyToAction } from "./input.js";
import { render } from "./render.js";
import { buildShot } from "./shots.js";
import { createGame } from "./world.js";

const els = {};
for (const id of ["map", "seed", "region", "phase", "quest", "vitals", "gear",
                  "encounter", "log", "controls", "credit", "outcome"])
  els[id] = document.getElementById(id);

const params = new URLSearchParams(location.search);
let seed = params.get("seed") || "MOUNTAIN-1";
let state = params.get("shot") ? buildShot(params.get("shot"), seed) : createGame(seed);
render(state, els);

addEventListener("keydown", (event) => {
  const action = keyToAction(event);
  if (!action) return;
  event.preventDefault();
  if (action.type === "restart") state = createGame(seed);
  else if (action.type === "newseed") {
    seed = "PASS-" + Math.floor(Math.random() * 90000 + 10000);
    state = createGame(seed);
  } else playerAction(state, action);
  render(state, els);
});
