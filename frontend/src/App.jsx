import React, { useEffect, useState, useRef } from "react";
import { api, setToken, getToken } from "./api/client";
import { BookOpen, ClipboardList, PlayCircle, Upload, Plus, LogOut, Trophy, Clock, CheckCircle2, AlertCircle } from "lucide-react";

export default function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("admin@vibrantbaramati.in");
  const [password, setPassword] = useState("Vibrant@Admin2027");
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState("questions");

  const [questions, setQuestions] = useState([]);
  const [tests, setTests] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");

  // Active CBT Exam state
  const [activeExam, setActiveExam] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Add Question form
  const [newQ, setNewQ] = useState({
    category: "IIT_JEE", subject: "Physics", chapter: "Kinematics",
    difficulty: "Medium", marks: 4, negativeMarks: 1,
    questionText: "", optionA: "", optionB: "", optionC: "", optionD: "",
    correctAnswer: "A", explanation: ""
  });

  // Create Test form
  const [testTitle, setTestTitle] = useState("");
  const [testCategory, setTestCategory] = useState("IIT_JEE");
  const [testDuration, setTestDuration] = useState(60);
  const [selectedQIds, setSelectedQIds] = useState([]);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (getToken()) {
      api.me().then((res) => {
        setUser(res.user);
        loadAll();
      }).catch(() => setToken(""));
    }
  }, []);

  useEffect(() => {
    if (!activeExam || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, secondsLeft]);

  async function loadAll() {
    try {
      const [qRes, tRes, aRes] = await Promise.all([
        api.getQuestions(),
        api.getTests(),
        api.myAttempts()
      ]);
      setQuestions(qRes.questions || []);
      setTests(tRes.tests || []);
      setAttempts(aRes.attempts || []);
    } catch (e) {
      setStatusMsg(e.message);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      setUser(res.user);
      loadAll();
    } catch (err) {
      setAuthError(err.message);
    }
  }

  function handleLogout() {
    setToken("");
    setUser(null);
    setActiveExam(null);
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    try {
      await api.createQuestion(newQ);
      setStatusMsg("Question saved to PostgreSQL backend!");
      setNewQ({ ...newQ, questionText: "", optionA: "", optionB: "", optionC: "", optionD: "", explanation: "" });
      loadAll();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.bulkImportCsv(file);
      setStatusMsg(`Imported ${res.imported} questions into PostgreSQL!`);
      loadAll();
    } catch (err) {
      setStatusMsg(err.message);
    }
    e.target.value = "";
  }

  async function handleCreateTest(e) {
    e.preventDefault();
    if (selectedQIds.length === 0) return setStatusMsg("Select at least 1 question.");
    try {
      await api.createTest({
        title: testTitle,
        category: testCategory,
        durationMin: Number(testDuration),
        questionIds: selectedQIds,
        isPublished: true
      });
      setTestTitle("");
      setSelectedQIds([]);
      setStatusMsg("Test created and published!");
      loadAll();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function handleStartExam(testId) {
    try {
      const data = await api.startAttempt(testId);
      setActiveExam(data);
      setAnswers(data.answers || {});
      setSecondsLeft(data.remainingSeconds);
      setQIndex(0);
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function handleSelectOption(questionId, opt) {
    const updated = { ...answers, [questionId]: opt };
    setAnswers(updated);
    if (activeExam?.attemptId) {
      api.saveAttempt(activeExam.attemptId, { answers: updated }).catch(() => {});
    }
  }

  async function handleSubmitExam() {
    if (!activeExam) return;
    try {
      const res = await api.submitAttempt(activeExam.attemptId, answers);
      setActiveExam(null);
      setTab("results");
      setStatusMsg(`Submitted! Score: ${res.result.score}/${res.result.maxMarks} | Rank: #${res.result.rank}`);
      loadAll();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0F2557] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-[#0F2557] text-[#F59E0B] font-black text-xl rounded-xl flex items-center justify-center mx-auto mb-3">VAK</div>
            <h1 className="text-xl font-extrabold text-[#0F2557]">VIBRANT ACADEMY KOTA</h1>
            <p className="text-xs font-semibold text-[#DC2626] tracking-wider">BARAMATI CENTER • BELIEVE IN EXCELLENCE</p>
          </div>
          {authError && <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-lg flex items-center gap-2"><AlertCircle className="w-4 h-4" />{authError}</div>}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" required />
            </div>
            <button type="submit" className="w-full bg-[#DC2626] hover:bg-red-700 text-white font-bold py-2.5 rounded-lg text-sm">
              Sign In to CBT Platform
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (activeExam) {
    const q = activeExam.questions[qIndex];
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, "0");
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <header className="bg-[#0F2557] text-white px-4 py-3 flex items-center justify-between">
          <div>
            <div className="font-bold text-sm">{activeExam.testTitle}</div>
            <div className="text-xs text-amber-300">Auto-saving directly to server</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="bg-red-600 px-3 py-1 rounded-lg font-mono font-bold text-sm flex items-center gap-1">
              <Clock className="w-4 h-4" /> {mins}:{secs}
            </span>
            <button onClick={handleSubmitExam} className="bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg text-xs font-bold">
              Submit Exam
            </button>
          </div>
        </header>
        <main className="max-w-3xl w-full mx-auto p-4 flex-1">
          {q && (
            <div className="bg-white rounded-xl shadow p-6">
              <div className="flex justify-between text-xs font-bold text-slate-500 mb-3">
                <span>Question {qIndex + 1} of {activeExam.questions.length} • {q.subject} ({q.chapter})</span>
                <span className="text-emerald-700">+{q.marks} / -{q.negativeMarks}</span>
              </div>
              <p className="text-base font-medium text-slate-900 mb-5">{q.questionText}</p>
              <div className="space-y-2.5">
                {["A", "B", "C", "D"].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => handleSelectOption(q.id, opt)}
                    className={`w-full text-left p-3.5 rounded-lg border text-sm transition ${
                      answers[q.id] === opt ? "border-[#0F2557] bg-blue-50 font-semibold" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className="font-bold mr-2">{opt}.</span> {q[`option${opt}`]}
                  </button>
                ))}
              </div>
              <div className="flex justify-between mt-6 pt-4 border-t">
                <button disabled={qIndex === 0} onClick={() => setQIndex(qIndex - 1)} className="px-4 py-2 bg-slate-200 rounded-lg text-sm font-semibold disabled:opacity-40">Previous</button>
                <button disabled={qIndex === activeExam.questions.length - 1} onClick={() => setQIndex(qIndex + 1)} className="px-4 py-2 bg-[#0F2557] text-white rounded-lg text-sm font-semibold disabled:opacity-40">Save & Next</button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#0F2557] text-white px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-extrabold text-sm md:text-base">VIBRANT ACADEMY KOTA – BARAMATI CENTER</h1>
          <p className="text-[11px] text-amber-300">{user.name} ({user.role})</p>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-1 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-semibold">
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </header>

      <nav className="bg-white border-b px-4 py-2 flex gap-2 overflow-x-auto">
        {(user.role === "SUPER_ADMIN" || user.role === "TEACHER") && (
          <>
            <button onClick={() => setTab("questions")} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${tab === "questions" ? "bg-[#0F2557] text-white" : "bg-slate-100 text-slate-700"}`}>
              <BookOpen className="w-4 h-4" /> Question Bank ({questions.length})
            </button>
            <button onClick={() => setTab("builder")} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${tab === "builder" ? "bg-[#0F2557] text-white" : "bg-slate-100 text-slate-700"}`}>
              <ClipboardList className="w-4 h-4" /> Test Builder
            </button>
          </>
        )}
        <button onClick={() => setTab("exams")} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${tab === "exams" ? "bg-[#0F2557] text-white" : "bg-slate-100 text-slate-700"}`}>
          <PlayCircle className="w-4 h-4" /> Live Exams ({tests.length})
        </button>
        <button onClick={() => setTab("results")} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${tab === "results" ? "bg-[#0F2557] text-white" : "bg-slate-100 text-slate-700"}`}>
          <Trophy className="w-4 h-4" /> Results ({attempts.length})
        </button>
      </nav>

      <main className="max-w-5xl mx-auto p-4 space-y-4">
        {statusMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-sm flex items-center justify-between">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {statusMsg}</span>
            <button onClick={() => setStatusMsg("")} className="text-xs font-bold">✕</button>
          </div>
        )}

        {tab === "questions" && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl shadow-sm border flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-[#0F2557]">Question Bank (PostgreSQL Live)</h2>
              <div>
                <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5">
                  <Upload className="w-4 h-4" /> Bulk Import CSV
                </button>
              </div>
            </div>

            <form onSubmit={handleAddQuestion} className="bg-white p-4 rounded-xl shadow-sm border grid grid-cols-1 md:grid-cols-2 gap-3">
              <input placeholder="Chapter (e.g., Kinematics)" value={newQ.chapter} onChange={(e) => setNewQ({ ...newQ, chapter: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" required />
              <select value={newQ.subject} onChange={(e) => setNewQ({ ...newQ, subject: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
                <option>Physics</option><option>Chemistry</option><option>Mathematics</option><option>Botany</option><option>Zoology</option>
              </select>
              <textarea placeholder="Question text (supports LaTeX $...$)" value={newQ.questionText} onChange={(e) => setNewQ({ ...newQ, questionText: e.target.value })} className="md:col-span-2 border rounded-lg px-3 py-2 text-sm" rows={2} required />
              <input placeholder="Option A" value={newQ.optionA} onChange={(e) => setNewQ({ ...newQ, optionA: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" required />
              <input placeholder="Option B" value={newQ.optionB} onChange={(e) => setNewQ({ ...newQ, optionB: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" required />
              <input placeholder="Option C" value={newQ.optionC} onChange={(e) => setNewQ({ ...newQ, optionC: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" required />
              <input placeholder="Option D" value={newQ.optionD} onChange={(e) => setNewQ({ ...newQ, optionD: e.target.value })} className="border rounded-lg px-3 py-2 text-sm" required />
              <select value={newQ.correctAnswer} onChange={(e) => setNewQ({ ...newQ, correctAnswer: e.target.value })} className="border rounded-lg px-3 py-2 text-sm">
                <option value="A">Correct: A</option><option value="B">Correct: B</option><option value="C">Correct: C</option><option value="D">Correct: D</option>
              </select>
              <button type="submit" className="bg-[#DC2626] text-white font-bold rounded-lg px-4 py-2 text-sm flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" /> Save Question
              </button>
            </form>

            <div className="space-y-2">
              {questions.map((q, idx) => (
                <div key={q.id} className="bg-white p-4 rounded-xl border text-sm">
                  <div className="flex justify-between text-xs text-slate-500 font-bold mb-1">
                    <span>#{idx + 1} • {q.category} • {q.subject} • {q.chapter}</span>
                    <span className="text-emerald-700">Ans: {q.correctAnswer} (+{q.marks}/-{q.negativeMarks})</span>
                  </div>
                  <p className="font-medium text-slate-800">{q.questionText}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "builder" && (
          <form onSubmit={handleCreateTest} className="bg-white p-5 rounded-xl border space-y-4">
            <h2 className="font-bold text-[#0F2557]">Create & Publish New Test</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input placeholder="Test Title" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" required />
              <select value={testCategory} onChange={(e) => setTestCategory(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                <option value="IIT_JEE">IIT-JEE</option><option value="NEET">NEET UG</option><option value="MHT_CET">MHT-CET</option>
              </select>
              <input type="number" placeholder="Duration (mins)" value={testDuration} onChange={(e) => setTestDuration(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" required />
            </div>
            <div className="max-h-64 overflow-y-auto border rounded-lg p-3 space-y-2">
              {questions.map((q) => (
                <label key={q.id} className="flex items-start gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedQIds.includes(q.id)}
                    onChange={(e) => setSelectedQIds(e.target.checked ? [...selectedQIds, q.id] : selectedQIds.filter((id) => id !== q.id))}
                  />
                  <span><b>[{q.subject}]</b> {q.questionText}</span>
                </label>
              ))}
            </div>
            <button type="submit" className="bg-[#0F2557] text-white px-5 py-2 rounded-lg text-sm font-bold">
              Publish Test ({selectedQIds.length} Questions)
            </button>
          </form>
        )}

        {tab === "exams" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tests.map((t) => (
              <div key={t.id} className="bg-white p-5 rounded-xl border shadow-sm flex flex-col justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold bg-blue-50 text-[#0F2557] px-2 py-0.5 rounded">{t.category}</span>
                  <h3 className="font-bold text-slate-900 mt-1">{t.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{t._count?.questions || 0} Questions • {t.durationMin} Mins • Max {t.maxMarks} Marks</p>
                </div>
                <button onClick={() => handleStartExam(t.id)} className="bg-[#DC2626] hover:bg-red-700 text-white py-2 rounded-lg text-xs font-bold">
                  Start Live Exam
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "results" && (
          <div className="space-y-3">
            {attempts.map((a) => (
              <div key={a.id} className="bg-white p-4 rounded-xl border flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h3 className="font-bold text-sm text-[#0F2557]">{a.test?.title}</h3>
                  <p className="text-xs text-slate-500">Status: {a.status} • Accuracy: {a.accuracy ?? 0}%</p>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-base text-emerald-700">{a.score ?? 0} / {a.maxMarks ?? 0}</div>
                  <div className="text-xs font-bold text-amber-600">Rank #{a.rank ?? "-"} ({a.percentile ?? 0}%ile)</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
