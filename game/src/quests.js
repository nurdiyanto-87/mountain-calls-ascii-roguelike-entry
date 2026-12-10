// quests.js — each seed sets exactly ONE quest. The clue is always true:
// it names the region and the compass direction of the objective.

export const QUEST_KINDS = ["relic", "curse", "beast"];

const WORDS = {
  relic: {
    title: "RECOVER THE RELIC",
    goal: "Take the Sun Relic (*) and carry it back to the trailhead exit (<).",
    objectiveWord: "the Sun Relic",
    doneLine: "The Sun Relic is in your pack. Now get back down.",
  },
  curse: {
    title: "BREAK THE CURSE",
    goal: "Reach the cursed shrine (*) and break it — a ward-charm (w) keeps its ground from biting.",
    objectiveWord: "the cursed shrine",
    doneLine: "The shrine cracks and the curse lifts. Now get back down.",
  },
  beast: {
    title: "DRIVE OUT THE BEAST",
    goal: "Face THE BEAST (B) and drive it from the pass — beast-bane (b) bites it hardest.",
    objectiveWord: "the Beast's lair",
    doneLine: "The Beast flees over the ridge. Now get back down.",
  },
};

export function compass(dx, dy) {
  const ns = dy < 0 ? "north" : dy > 0 ? "south" : "";
  const ew = dx < 0 ? "west" : dx > 0 ? "east" : "";
  return (ns + ew) || "here";
}

// rng picks the kind and a far region (7, 8 or 9 — never the trailhead).
export function rollQuest(rng, themes) {
  const kind = rng.pick(QUEST_KINDS);
  const region = rng.pick([6, 7, 8]); // 0-based: regions 7..9
  const col = region % 3, row = Math.floor(region / 3);
  const clue =
    `True clue: ${WORDS[kind].objectiveWord} waits ${compass(col, row)} of here, ` +
    `in region ${region + 1}, ${themes[region].name}.`;
  return { kind, region, clue, ...WORDS[kind], done: false };
}
