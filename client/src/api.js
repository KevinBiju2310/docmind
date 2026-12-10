import axios from "axios";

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

// EventSource only supports GET, so we read the SSE stream from fetch() manually
export async function streamAnswer(documentId, question, { onToken, onSources }) {
  const res = await fetch(`/api/documents/${documentId}/ask/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  // Validation errors (400/404/409) come back as normal JSON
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

    // Events are separated by a blank line; keep any incomplete event in the buffer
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

export const deleteDocument = (id) => axios.delete(`/api/documents/${id}`);

export const getMessages = (id) =>
  axios.get(`/api/documents/${id}/messages`).then((res) => res.data);

export const clearMessages = (id) => axios.delete(`/api/documents/${id}/messages`);