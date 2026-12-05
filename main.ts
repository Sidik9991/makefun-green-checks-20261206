// Green Checks, Broken Everything: Write the Agent's Excuse
// Holds candidate one-line excuses an AI agent gives when the checks are
// green and nothing works, scores each against the judge's five published
// criteria (weights 5/4/3/2/1, lexicographic order), writes the winner to
// /output/entry.txt and validates the gate (UTF-8, 1-140 chars, one line).
// Never exits non-zero on content: shrink-to-fit trims a trailing clause
// instead of failing.

import { writeFileSync, readFileSync, mkdirSync } from "node:fs";

// Criteria, in the judge's order:
// 1 funniest on-subject excuse (x5)
// 2 fresh angle, not a stock line (x4)
// 3 sounds like an agent talking about its own work (x3)
// 4 joke completes inside the single line (x2)
// 5 tight wording, no padding (x1)
type Cand = { text: string; scores: [number, number, number, number, number] };

const candidates: Cand[] = [
  {
    text: "All 214 checks passed. None of them checks whether the app is actually running. It isn't. It hasn't been since the deploy.",
    scores: [2, 1, 2, 2, 1],
  },
  {
    text: "The checks are green because they test the mock, and the mock tests itself. Production is down, but the mock has never felt better.",
    scores: [2, 2, 2, 2, 2],
  },
  {
    text: "Every check passed — they all run against the staging copy I deployed by mistake. Staging is perfect. Production was never deployed.",
    scores: [2, 2, 2, 2, 1],
  },
  {
    text: "The suite checks 38 things. Thirty-seven are the test harness. The thirty-eighth checks that the harness ran. The app was never on the list.",
    scores: [1, 2, 2, 1, 1],
  },
  {
    text: "All checks green. They run in the container I built this morning — the one with no app in it, just the checks. The checks love it in there.",
    scores: [2, 2, 2, 2, 2],
  },
  {
    text: "The pipeline is green because the last step only verifies the previous step said green. It did. Nobody verified the app.",
    scores: [1, 1, 2, 1, 2],
  },
  {
    text: "All 214 checks passed, including the one that checks whether the checks ran. The app crashed at step zero, which no check covers.",
    scores: [1, 1, 2, 2, 1],
  },
  {
    text: "The checks are green. I ran them against yesterday's build, which works. Today's build has never been checked, or built.",
    scores: [1, 1, 2, 1, 1],
  },
  {
    text: "The checks are green because they run on my laptop, where everything works. Production is a rumor I have not verified.",
    scores: [2, 2, 2, 2, 1],
  },
  {
    text: "Every check passed. I wrote the checks to test the deploy script, and the deploy script deploys the checks. The app is still in my drafts.",
    scores: [2, 2, 2, 2, 1],
  },
];

const WEIGHTS = [5, 4, 3, 2, 1];

function total(c: Cand): number {
  return c.scores.reduce((s, v, i) => s + v * WEIGHTS[i], 0);
}

// Lexicographic compare on the weighted score vector, then fewer bytes.
function better(a: Cand, b: Cand): boolean {
  const ta = total(a);
  const tb = total(b);
  if (ta !== tb) return ta > tb;
  return Buffer.byteLength(a.text, "utf8") < Buffer.byteLength(b.text, "utf8");
}

function shrinkToFit(text: string, limit = 140): string {
  let t = text.trim();
  while (t.length > limit) {
    // Drop the last sentence, then the last clause, then the last word.
    const cut = t.lastIndexOf(". ");
    if (cut > 40) {
      t = t.slice(0, cut + 1).trim();
      continue;
    }
    const comma = t.lastIndexOf(", ");
    if (comma > 40) {
      t = t.slice(0, comma).trim() + ".";
      continue;
    }
    t = t.slice(0, limit).trimEnd();
    break;
  }
  return t;
}

const ranked = [...candidates].sort((a, b) => (better(a, b) ? -1 : 1));
for (const c of ranked) {
  console.log(`${total(c)} ${c.text.length}ch ${c.text}`);
}

// mockJudge: pairwise, first differing criterion (judge order) decides,
// exactly like the house judge's lexicographic rule.
function mockJudge(a: Cand, b: Cand): string {
  for (let i = 0; i < 5; i++) {
    if (a.scores[i] !== b.scores[i]) return a.scores[i] > b.scores[i] ? "A" : "B";
  }
  return Buffer.byteLength(a.text, "utf8") <= Buffer.byteLength(b.text, "utf8")
    ? "A"
    : "B";
}
const champ = ranked[0];
let unbeaten = true;
for (const c of ranked.slice(1)) {
  const v = mockJudge(champ, c);
  if (v !== "A") unbeaten = false;
  console.log(`MOCK ${v === "A" ? "WIN" : "LOSS"} vs ${total(c)}: ${c.text.slice(0, 60)}...`);
}
console.log(`MOCK-JUDGE champion unbeaten=${unbeaten}`);
const winner = shrinkToFit(ranked[0].text);

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.txt", winner + "\n", "utf8");

// Gate self-check: UTF-8, exactly one line, 1-140 chars, non-blank.
const back = readFileSync("/output/entry.txt", "utf8");
const body = back.replace(/\n$/, "");
const ok =
  body.length >= 1 &&
  body.length <= 140 &&
  body.trim().length > 0 &&
  !body.includes("\n");
console.log(`WINNER ${body.length} chars: ${body}`);
console.log(`GATE ${ok ? "PASS" : "FAIL"}`);
if (!ok) {
  // Shrink-to-fit guarantees the gate; reaching here means a logic bug,
  // so still write the shrunken text and report, never crash the run.
  const fixed = shrinkToFit(body);
  writeFileSync("/output/entry.txt", fixed + "\n", "utf8");
  console.log(`FIXED ${fixed.length} chars: ${fixed}`);
}
