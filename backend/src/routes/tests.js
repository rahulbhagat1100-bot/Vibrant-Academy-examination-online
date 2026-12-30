const express = require("express");
const { PrismaClient } = require("@prisma/client");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();
const prisma = new PrismaClient();

function normalizeCategory(raw) {
  const s = String(raw || "IIT_JEE").toUpperCase().replace(/[^A-Z]/g, "_");
  if (s.includes("NEET")) return "NEET";
  if (s.includes("CET")) return "MHT_CET";
  return "IIT_JEE";
}

router.get("/", authenticate, async (req, res, next) => {
  try {
    const where = req.user.role === "STUDENT" ? { isPublished: true } : {};
    const tests = await prisma.test.findMany({
      where,
      include: {
        batch: { select: { id: true, name: true } },
        _count: { select: { questions: true, attempts: true } }
      },
      orderBy: { createdAt: "desc" }
    });
    res.json({ tests });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const { title, category, batchId, durationMin, questionIds, isPublished, showSolutions } = req.body;
    if (!title || !Array.isArray(questionIds) || questionIds.length === 0) {
      return res.status(400).json({ error: "Test title and at least one questionId are required" });
    }

    const qs = await prisma.question.findMany({ where: { id: { in: questionIds } } });
    const maxMarks = qs.reduce((sum, q) => sum + Number(q.marks || 4), 0);

    const test = await prisma.test.create({
      data: {
        title,
        category: normalizeCategory(category),
        batchId: batchId || null,
        durationMin: Number(durationMin || 60),
        maxMarks,
        isPublished: Boolean(isPublished ?? true),
        showSolutions: Boolean(showSolutions ?? true),
        createdById: req.user.id,
        questions: {
          create: qs.map((q, idx) => ({
            questionId: q.id,
            orderIndex: idx,
            section: q.subject
          }))
        }
      },
      include: { _count: { select: { questions: true } } }
    });
    res.status(201).json({ test });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    await prisma.test.delete({ where: { id: req.params.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
