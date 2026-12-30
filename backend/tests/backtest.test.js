const test = require("node:test");
const assert = require("node:assert/strict");

function evaluate(questions, answers) {
  let score = 0, maxMarks = 0, correct = 0, incorrect = 0, unattempted = 0;
  for (const q of questions) {
    maxMarks += q.marks;
    const ans = answers[q.id];
    if (!ans) { unattempted++; }
    else if (ans.toUpperCase() === q.correctAnswer.toUpperCase()) { score += q.marks; correct++; }
    else { score -= q.negativeMarks; incorrect++; }
  }
  const attempted = correct + incorrect;
  const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : 0;
  return { score, maxMarks, correct, incorrect, unattempted, accuracy };
}

function rankAttempts(attempts) {
  const sorted = [...attempts].sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy));
  const total = sorted.length;
  let prevRank = 1;
  return sorted.map((entry, i) => {
    const isTie = i > 0 && entry.score === sorted[i - 1].score && entry.accuracy === sorted[i - 1].accuracy;
    const rank = isTie ? prevRank : i + 1;
    prevRank = rank;
    const percentile = total > 1 ? Number((((total - rank) / (total - 1)) * 100).toFixed(2)) : 100;
    return { ...entry, rank, percentile };
  });
}

test("JEE/NEET +4/-1 scoring accuracy", () => {
  const qs = Array.from({ length: 50 }, (_, i) => ({ id: `q${i}`, marks: 4, negativeMarks: 1, correctAnswer: "A" }));
  const ans = {};
  for (let i = 0; i < 30; i++) ans[`q${i}`] = "A";
  for (let i = 30; i < 40; i++) ans[`q${i}`] = "B";
  const res = evaluate(qs, ans);
  assert.equal(res.score, 110);
  assert.equal(res.accuracy, 75);
  assert.equal(res.unattempted, 10);
});

test("Standard competition tie-breaking ranking", () => {
  const ranked = rankAttempts([
    { id: "s1", score: 180, accuracy: 92 },
    { id: "s2", score: 160, accuracy: 85 },
    { id: "s3", score: 160, accuracy: 85 },
    { id: "s4", score: 140, accuracy: 80 }
  ]);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].rank, 2);
  assert.equal(ranked[3].rank, 4);
});
