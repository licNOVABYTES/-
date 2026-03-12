import axios from "axios";
import Cookies from "js-cookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api";
const AI_BASE = process.env.NEXT_PUBLIC_AI_BASE_URL || "/ai";

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

export const aiClient = axios.create({
  baseURL: AI_BASE,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT to every request
[apiClient, aiClient].forEach((client) => {
  client.interceptors.request.use((config) => {
    const token = Cookies.get("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (res) => res,
    (error) => {
      if (error.response?.status === 401) {
        Cookies.remove("access_token");
        window.location.href = "/login";
      }
      return Promise.reject(error);
    }
  );
});

// ── Auth ──────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { email: string; password: string; nickname: string }) =>
    apiClient.post("/users/register", data),
  login: (data: { email: string; password: string }) =>
    apiClient.post("/users/login", data),
};

// ── User ──────────────────────────────────────────────────────────────────
export const userApi = {
  getProfile: (userId: string) => apiClient.get(`/users/${userId}/profile`),
  addSpec: (userId: string, spec: object) =>
    apiClient.post(`/users/${userId}/specs`, spec),
  getSpecs: (userId: string) => apiClient.get(`/users/${userId}/specs`),
  deleteSpec: (userId: string, specId: string) =>
    apiClient.delete(`/users/${userId}/specs/${specId}`),
  completeOnboarding: (userId: string) =>
    apiClient.post(`/users/${userId}/onboarding/complete`),
  getPoints: (userId: string) => apiClient.get(`/api/users/${userId}/points`),
  getBadges: (userId: string) => apiClient.get(`/api/users/${userId}/badges`),
};

// ── Contests ──────────────────────────────────────────────────────────────
export const contestApi = {
  list: (params?: object) => apiClient.get("/contests", { params }),
  getById: (contestId: string) => apiClient.get(`/contests/${contestId}`),
  submit: (data: object) => apiClient.post("/contests", data),
  approve: (contestId: string) => apiClient.patch(`/contests/${contestId}/approve`),
  reject: (contestId: string) => apiClient.patch(`/contests/${contestId}/reject`),
  listPending: () => apiClient.get("/contests/admin/pending"),
};

// ── AI ────────────────────────────────────────────────────────────────────
export const aiApi = {
  extractOcr: (formData: FormData) =>
    aiClient.post("/ocr/extract", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  analyzeFraud: (data: object) => aiClient.post("/fraud/analyze", data),
  predictAcceptance: (data: object) => aiClient.post("/predict/acceptance", data),
  recommend: (data: object) => aiClient.post("/recommend/contests", data),
};
