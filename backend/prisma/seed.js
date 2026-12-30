const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Vibrant Academy Kota - Baramati Center database...");

  const jeeBatch = await prisma.batch.upsert({
    where: { name: "JEE-2027-Alpha (40)" },
    update: {},
    create: { name: "JEE-2027-Alpha (40)", category: "IIT_JEE", academicYr: "2027-28", maxStudents: 40 }
  });

  const neetBatch = await prisma.batch.upsert({
    where: { name: "NEET-2027-Medicos (40)" },
    update: {},
    create: { name: "NEET-2027-Medicos (40)", category: "NEET", academicYr: "2027-28", maxStudents: 40 }
  });

  await prisma.batch.upsert({
    where: { name: "MHT-CET-2027-PCM (40)" },
    update: {},
    create: { name: "MHT-CET-2027-PCM (40)", category: "MHT_CET", academicYr: "2027-28", maxStudents: 40 }
  });

  const adminPass = await bcrypt.hash("Vibrant@Admin2027", 10);
  const teacherPass = await bcrypt.hash("Vibrant@Teacher2027", 10);
  const studentPass = await bcrypt.hash("Student@2027", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@vibrantbaramati.in" },
    update: {},
    create: {
      name: "Rahul Bhagat Sir (Director)",
      email: "admin@vibrantbaramati.in",
      phone: "9552951095",
      passwordHash: adminPass,
      role: "SUPER_ADMIN"
    }
  });

  await prisma.user.upsert({
    where: { email: "teacher@vibrantbaramati.in" },
    update: {},
    create: {
      name: "Pankaj Kumar Sir (Physics HOD)",
      email: "teacher@vibrantbaramati.in",
      phone: "8189092165",
      passwordHash: teacherPass,
      role: "TEACHER"
    }
  });

  const student = await prisma.user.upsert({
    where: { email: "student@vibrantbaramati.in" },
    update: {},
    create: {
      name: "Aarav Deshmukh",
      email: "student@vibrantbaramati.in",
      studentCode: "VAB-2027-001",
      passwordHash: studentPass,
      role: "STUDENT",
      batchId: jeeBatch.id
    }
  });

  await prisma.user.upsert({
    where: { email: "parent@vibrantbaramati.in" },
    update: {},
    create: {
      name: "Mr. Suresh Deshmukh (Parent)",
      email: "parent@vibrantbaramati.in",
      passwordHash: studentPass,
      role: "PARENT",
      parentOfId: student.id
    }
  });

  const existingQ = await prisma.question.count();
  if (existingQ === 0) {
    const q1 = await prisma.question.create({
      data: {
        category: "IIT_JEE",
        subject: "Physics",
        chapter: "Kinematics",
        type: "Single Correct MCQ",
        difficulty: "Medium",
        marks: 4,
        negativeMarks: 1,
        questionText: "The position of a particle is $x(t) = 2t^3 - 9t^2 + 12t + 5$. At what times is velocity zero?",
        optionA: "t = 1 s and t = 2 s",
        optionB: "t = 2 s and t = 3 s",
        optionC: "t = 1 s and t = 3 s",
        optionD: "t = 0 s and t = 2 s",
        correctAnswer: "A",
        explanation: "v = dx/dt = 6t^2 - 18t + 12 = 6(t-1)(t-2) = 0 => t = 1s, 2s.",
        createdById: admin.id
      }
    });

    const q2 = await prisma.question.create({
      data: {
        category: "NEET",
        subject: "Physics",
        chapter: "Laws of Motion",
        type: "Single Correct MCQ",
        difficulty: "Easy",
        marks: 4,
        negativeMarks: 1,
        questionText: "Two masses 4 kg and 6 kg are connected over a smooth massless pulley. Find string tension (g = 10 m/s^2).",
        optionA: "24 N",
        optionB: "48 N",
        optionC: "50 N",
        optionD: "60 N",
        correctAnswer: "B",
        explanation: "T = 2*m1*m2*g / (m1 + m2) = 2*4*6*10 / 10 = 48 N.",
        createdById: admin.id
      }
    });

    await prisma.test.create({
      data: {
        title: "JEE Main Mock Test 01 - Mechanics",
        category: "IIT_JEE",
        batchId: jeeBatch.id,
        durationMin: 60,
        maxMarks: 8,
        isPublished: true,
        showSolutions: true,
        createdById: admin.id,
        questions: {
          create: [
            { questionId: q1.id, orderIndex: 0, section: "Physics" },
            { questionId: q2.id, orderIndex: 1, section: "Physics" }
          ]
        }
      }
    });
  }

  console.log("Seed complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
