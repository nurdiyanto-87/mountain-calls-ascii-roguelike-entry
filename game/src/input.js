// input.js — keyboard turns only. Maps a key press to a game action;
// main.js owns the state and decides what an action means.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function keyToAction(event) {
  const k = event.key;
  if (MOVES[k]) return { type: "move", dx: MOVES[k][0], dy: MOVES[k][1] };
  if (k === "1" || k === "2" || k === "3") return { type: "choice", n: Number(k) };
  if (k === "g" || k === "G") return { type: "take" };
  if (k === "." || k === " ") return { type: "wait" };
  if (k === "r" || k === "R") return { type: "restart" };
  if (k === "n" || k === "N") return { type: "newseed" };
  return null;
}
