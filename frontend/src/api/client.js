const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function getToken() {
  return localStorage.getItem("vibrant_jwt") || "";
}

export function setToken(token) {
  if (token) localStorage.setItem("vibrant_jwt", token);
  else localStorage.removeItem("vibrant_jwt");
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  health: () => request("/health"),
  login: (email, password) => request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => request("/auth/me"),
  getQuestions: (params = "") => request(`/questions${params}`),
  createQuestion: (payload) => request("/questions", { method: "POST", body: JSON.stringify(payload) }),
  deleteQuestion: (id) => request(`/questions/${id}`, { method: "DELETE" }),
  bulkImportCsv: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return request("/questions/bulk-csv", { method: "POST", body: fd });
  },
  getTests: () => request("/tests"),
  createTest: (payload) => request("/tests", { method: "POST", body: JSON.stringify(payload) }),
  startAttempt: (testId) => request("/attempts/start", { method: "POST", body: JSON.stringify({ testId }) }),
  saveAttempt: (attemptId, payload) => request(`/attempts/${attemptId}/save`, { method: "PATCH", body: JSON.stringify(payload) }),
  submitAttempt: (attemptId, answers) => request(`/attempts/${attemptId}/submit`, { method: "POST", body: JSON.stringify({ answers }) }),
  myAttempts: () => request("/attempts/my"),
  leaderboard: (testId) => request(`/attempts/leaderboard/${testId}`)
};
