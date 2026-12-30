const express = require("express");
const { PrismaClient } = require("@prisma/client");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
const prisma = new PrismaClient();

// Start or Resume an Exam Attempt (Server-Authoritative Timer)
router.post("/start", authenticate, async (req, res, next) => {
  try {
    const { testId } = req.body;
    const test = await prisma.test.findUnique({
      where: { id: testId },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
          include: { question: true }
        }
      }
    });
    if (!test) return res.status(404).json({ error: "Test not found" });

    let attempt = await prisma.examAttempt.findUnique({
      where: { testId_studentId: { testId, studentId: req.user.id } }
    });

    if (attempt && attempt.status !== "IN_PROGRESS") {
      return res.status(409).json({ error: "You have already submitted this test", attempt });
    }

    if (!attempt) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + test.durationMin * 60 * 1000);
      attempt = await prisma.examAttempt.create({
        data: {
          testId,
          studentId: req.user.id,
          startedAt: now,
          expiresAt,
          answers: {},
          markedForReview: []
        }
      });
    }

    // Strip correct answers and explanations while exam is IN_PROGRESS
    const safeQuestions = test.questions.map((tq) => ({
      id: tq.question.id,
      subject: tq.question.subject,
      chapter: tq.question.chapter,
      type: tq.question.type,
      difficulty: tq.question.difficulty,
      marks: tq.question.marks,
      negativeMarks: tq.question.negativeMarks,
      questionText: tq.question.questionText,
      diagramUrl: tq.question.diagramUrl,
      optionA: tq.question.optionA,
      optionB: tq.question.optionB,
      optionC: tq.question.optionC,
      optionD: tq.question.optionD
    }));

    const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000));

    res.json({
      attemptId: attempt.id,
      testTitle: test.title,
      category: test.category,
      remainingSeconds,
      answers: attempt.answers,
      markedForReview: attempt.markedForReview,
      questions: safeQuestions
    });
  } catch (err) {
    next(err);
  }
});

// Auto-save answers & integrity logs to PostgreSQL
router.patch("/:id/save", authenticate, async (req, res, next) => {
  try {
    const attempt = await prisma.examAttempt.findUnique({ where: { id: req.params.id } });
    if (!attempt || attempt.studentId !== req.user.id) {
      return res.status(404).json({ error: "Attempt not found" });
    }
    if (attempt.status !== "IN_PROGRESS") {
      return res.status(409).json({ error: "Exam already submitted" });
    }

    const updated = await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        answers: req.body.answers ?? attempt.answers,
        markedForReview: req.body.markedForReview ?? attempt.markedForReview,
        tabSwitchCount: typeof req.body.tabSwitchCount === "number" ? req.body.tabSwitchCount : attempt.tabSwitchCount
      }
    });
    res.json({ saved: true, updatedAt: updated.updatedAt });
  } catch (err) {
    next(err);
  }
});

// Submit Exam & Auto-Evaluate + Recompute Rankings
router.post("/:id/submit", authenticate, async (req, res, next) => {
  try {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: req.params.id },
      include: {
        test: {
          include: {
            questions: { include: { question: true } }
          }
        }
      }
    });

    if (!attempt || attempt.studentId !== req.user.id) {
      return res.status(404).json({ error: "Attempt not found" });
    }
    if (attempt.status !== "IN_PROGRESS") {
      return res.json({ attempt, message: "Already submitted" });
    }

    const finalAnswers = req.body.answers ?? attempt.answers ?? {};
    let score = 0;
    let maxMarks = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    const subjectBreakdown = {};

    for (const tq of attempt.test.questions) {
      const q = tq.question;
      maxMarks += q.marks;
      if (!subjectBreakdown[q.subject]) {
        subjectBreakdown[q.subject] = { score: 0, maxMarks: 0, correct: 0, incorrect: 0, unattempted: 0 };
      }
      subjectBreakdown[q.subject].maxMarks += q.marks;

      const selected = finalAnswers[q.id];
      if (!selected) {
        unattemptedCount++;
        subjectBreakdown[q.subject].unattempted++;
      } else if (String(selected).trim().toUpperCase() === String(q.correctAnswer).trim().toUpperCase()) {
        score += q.marks;
        correctCount++;
        subjectBreakdown[q.subject].score += q.marks;
        subjectBreakdown[q.subject].correct++;
      } else {
        score -= q.negativeMarks;
        incorrectCount++;
        subjectBreakdown[q.subject].score -= q.negativeMarks;
        subjectBreakdown[q.subject].incorrect++;
      }
    }

    const attempted = correctCount + incorrectCount;
    const accuracy = attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;
    const isAuto = Date.now() > new Date(attempt.expiresAt).getTime() + 5000;

    const submitted = await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        status: isAuto ? "AUTO_SUBMITTED" : "SUBMITTED",
        submittedAt: new Date(),
        answers: finalAnswers,
        score,
        maxMarks,
        correctCount,
        incorrectCount,
        unattemptedCount,
        accuracy,
        subjectBreakdown
      }
    });

    // Recompute ranks with Standard Competition Tie-Breaking inside an atomic transaction
    const allSubmitted = await prisma.examAttempt.findMany({
      where: { testId: attempt.testId, status: { not: "IN_PROGRESS" } },
      orderBy: [{ score: "desc" }, { accuracy: "desc" }]
    });

    const total = allSubmitted.length;
    let prevRank = 1;
    const rankUpdates = allSubmitted.map((entry, i) => {
      const isTie = i > 0 && entry.score === allSubmitted[i - 1].score && entry.accuracy === allSubmitted[i - 1].accuracy;
      const rank = isTie ? prevRank : i + 1;
      prevRank = rank;
      const percentile = total > 1 ? Number((((total - rank) / (total - 1)) * 100).toFixed(2)) : 100;
      return prisma.examAttempt.update({
        where: { id: entry.id },
        data: { rank, percentile }
      });
    });
    if (rankUpdates.length > 0) {
      await prisma.$transaction(rankUpdates);
    }

    const finalRecord = await prisma.examAttempt.findUnique({ where: { id: submitted.id } });
    res.json({ result: finalRecord });
  } catch (err) {
    next(err);
  }
});

router.get("/my", authenticate, async (req, res, next) => {
  try {
    const attempts = await prisma.examAttempt.findMany({
      where: { studentId: req.user.id },
      include: { test: { select: { id: true, title: true, category: true, maxMarks: true } } },
      orderBy: { startedAt: "desc" }
    });
    res.json({ attempts });
  } catch (err) {
    next(err);
  }
});

router.get("/leaderboard/:testId", authenticate, async (req, res, next) => {
  try {
    const board = await prisma.examAttempt.findMany({
      where: { testId: req.params.testId, status: { not: "IN_PROGRESS" } },
      include: { student: { select: { name: true, studentCode: true } } },
      orderBy: [{ rank: "asc" }, { score: "desc" }],
      take: 100
    });
    res.json({ leaderboard: board });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
