import axios from "axios";

// ---------- Token storage ----------
const TOKEN_KEY = "docmind_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// App.jsx registers what to do when the session expires
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

// Attach the token to every axios request
axios.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Log out on 401, except on login/register, where 401 means a wrong password
axios.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthRoute = err.config?.url?.startsWith("/api/auth/");
    if (err.response?.status === 401 && !isAuthRoute) onUnauthorized();
    return Promise.reject(err);
  }
);

// ---------- Auth ----------
export const register = (name, email, password) =>
  axios.post("/api/auth/register", { name, email, password }).then((res) => res.data);

export const login = (email, password) =>
  axios.post("/api/auth/login", { email, password }).then((res) => res.data);

export const getMe = () => axios.get("/api/auth/me").then((res) => res.data.user);

// ---------- Documents ----------
export const getDocuments = () =>
  axios.get("/api/documents").then((res) => res.data);

export const getDocument = (id) =>
  axios.get(`/api/documents/${id}`).then((res) => res.data);

export const uploadDocument = (file, onProgress) => {
  const form = new FormData();
  form.append("file", file);

  return axios
    .post("/api/documents/upload", form, {
      onUploadProgress: (e) =>
        onProgress?.(Math.round((e.loaded * 100) / e.total)),
    })
    .then((res) => res.data.document);
};

export const deleteDocument = (id) => axios.delete(`/api/documents/${id}`);

// ---------- Chat ----------
export const getMessages = (id) =>
  axios.get(`/api/documents/${id}/messages`).then((res) => res.data);

export const clearMessages = (id) => axios.delete(`/api/documents/${id}/messages`);

// fetch() doesn't use the axios interceptors, so add the token by hand
export async function streamAnswer(documentId, question, { onToken, onSources }) {
  const res = await fetch(`/api/documents/${documentId}/ask/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ question }),
  });

  if (res.status === 401) {
    onUnauthorized();
    throw new Error("Session expired. Please log in again.");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Something went wrong");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop();

    for (const event of events) {
      if (!event.startsWith("data: ")) continue;
      const data = JSON.parse(event.slice(6));

      if (data.type === "token") onToken(data.text);
      else if (data.type === "sources") onSources(data.sources);
      else if (data.type === "error") throw new Error(data.message);
    }
  }
}
