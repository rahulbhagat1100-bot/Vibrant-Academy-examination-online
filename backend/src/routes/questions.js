const express = require("express");
const multer = require("multer");
const { parse } = require("csv-parse/sync");
const { PrismaClient } = require("@prisma/client");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();
const prisma = new PrismaClient();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function normalizeCategory(raw) {
  const s = String(raw || "IIT_JEE").toUpperCase().replace(/[^A-Z]/g, "_");
  if (s.includes("NEET")) return "NEET";
  if (s.includes("CET")) return "MHT_CET";
  return "IIT_JEE";
}

router.get("/", authenticate, async (req, res, next) => {
  try {
    const { category, subject, chapter, difficulty, search } = req.query;
    const where = {};
    if (category && category !== "ALL") where.category = normalizeCategory(category);
    if (subject && subject !== "ALL") where.subject = subject;
    if (chapter) where.chapter = { contains: chapter, mode: "insensitive" };
    if (difficulty && difficulty !== "ALL") where.difficulty = difficulty;
    if (search) {
      where.OR = [
        { questionText: { contains: search, mode: "insensitive" } },
        { chapter: { contains: search, mode: "insensitive" } }
      ];
    }

    const questions = await prisma.question.findMany({
      where,
      orderBy: { createdAt: "desc" }
    });
    res.json({ count: questions.length, questions });
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const b = req.body;
    const created = await prisma.question.create({
      data: {
        category: normalizeCategory(b.category),
        subject: b.subject || "Physics",
        chapter: b.chapter || "General",
        topic: b.topic || null,
        type: b.type || "Single Correct MCQ",
        difficulty: b.difficulty || "Medium",
        marks: Number(b.marks ?? 4),
        negativeMarks: Number(b.negativeMarks ?? 1),
        questionText: b.questionText || b.question,
        diagramUrl: b.diagramUrl || null,
        optionA: b.optionA,
        optionB: b.optionB,
        optionC: b.optionC,
        optionD: b.optionD,
        correctAnswer: String(b.correctAnswer || "A").trim().toUpperCase(),
        explanation: b.explanation || "",
        createdById: req.user.id
      }
    });
    res.status(201).json({ question: created });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const b = req.body;
    const updated = await prisma.question.update({
      where: { id: req.params.id },
      data: {
        category: b.category ? normalizeCategory(b.category) : undefined,
        subject: b.subject,
        chapter: b.chapter,
        type: b.type,
        difficulty: b.difficulty,
        marks: b.marks !== undefined ? Number(b.marks) : undefined,
        negativeMarks: b.negativeMarks !== undefined ? Number(b.negativeMarks) : undefined,
        questionText: b.questionText || b.question,
        diagramUrl: b.diagramUrl,
        optionA: b.optionA,
        optionB: b.optionB,
        optionC: b.optionC,
        optionD: b.optionD,
        correctAnswer: b.correctAnswer ? String(b.correctAnswer).trim().toUpperCase() : undefined,
        explanation: b.explanation
      }
    });
    res.json({ question: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    await prisma.question.delete({ where: { id: req.params.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.post("/bulk-csv", authenticate, requireRole("SUPER_ADMIN", "TEACHER"), upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No CSV file uploaded" });
    const records = parse(req.file.buffer.toString("utf-8"), {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const rows = records
      .filter((r) => (r.question || r.questionText) && r.optionA && r.optionB)
      .map((r) => ({
        category: normalizeCategory(r.category),
        subject: r.subject || "Physics",
        chapter: r.chapter || "General",
        type: r.type || "Single Correct MCQ",
        difficulty: r.difficulty || "Medium",
        marks: Number(r.marks || 4),
        negativeMarks: Number(r.negativeMarks || 1),
        questionText: r.question || r.questionText,
        optionA: r.optionA || "",
        optionB: r.optionB || "",
        optionC: r.optionC || "",
        optionD: r.optionD || "",
        correctAnswer: String(r.correctAnswer || "A").trim().toUpperCase(),
        explanation: r.explanation || "",
        createdById: req.user.id
      }));

    if (rows.length === 0) {
      return res.status(400).json({ error: "No valid question rows found in CSV" });
    }

    const result = await prisma.question.createMany({ data: rows });
    res.status(201).json({ imported: result.count });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
