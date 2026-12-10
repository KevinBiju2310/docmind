const { GoogleGenAI } = require("@google/genai");
const { searchChunks } = require("../utils/vectorSearch");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const NOT_FOUND = "I couldn't find that in this document.";

const SYSTEM_PROMPT = `You are DocMind, an assistant that answers questions about a document.
Rules:
- Answer ONLY using the numbered sources provided. Do not use outside knowledge.
- Use the recent conversation only to understand what the user means.
- After each fact, cite its source number in square brackets, like [1] or [2][3].
- If the sources do not contain the answer, reply exactly: "${NOT_FOUND}"
- Be concise. Use bullet points for lists.`;

// Turns the chat history into plain text, shortening long answers to save tokens
function formatHistory(history) {
  return history
    .map((m) => {
      const speaker = m.role === "user" ? "User" : "Assistant";
      const text = m.text.length > 500 ? `${m.text.slice(0, 500)}…` : m.text;
      return `${speaker}: ${text}`;
    })
    .join("\n");
}

// Rewrites a follow-up like "how long does it take?" into a standalone question
async function rewriteQuestion(question, history) {
  if (history.length === 0) return question;

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_CHAT_MODEL,
    contents: `Conversation so far:
${formatHistory(history)}

Follow-up question: ${question}

Rewrite the follow-up as a standalone question that makes sense without the conversation.
If it is already standalone, return it unchanged. Reply with only the question.`,
    config: { temperature: 0 },
  });

  return response.text?.trim() || question;
}

// Retrieve the chunks and build the prompt (shared by both functions)
async function buildRequest(question, documentId, history) {
  const standaloneQuestion = await rewriteQuestion(question, history);
  const chunks = await searchChunks(standaloneQuestion, documentId, 5);

  const context = chunks
    .map((c, i) => `[${i + 1}] (page ${c.pageNumber})\n${c.text}`)
    .join("\n\n");

  const conversation = history.length
    ? `Recent conversation:\n${formatHistory(history)}\n\n`
    : "";

  const request = {
    model: process.env.GEMINI_CHAT_MODEL,
    contents: `${conversation}Sources:\n${context}\n\nQuestion: ${standaloneQuestion}`,
    config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.2 },
  };

  return { chunks, request };
}

// Keep only the sources the answer actually cited
function getCitedSources(answer, chunks) {
  const citedIds = new Set(
    [...answer.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1])),
  );

  return chunks
    .map((c, i) => ({
      id: i + 1,
      pageNumber: c.pageNumber,
      text: c.text,
      score: c.score,
    }))
    .filter((source) => citedIds.has(source.id));
}

// Non-streaming: returns the full answer at once
async function answerQuestion(question, documentId, history = []) {
  const { chunks, request } = await buildRequest(question, documentId, history);
  if (chunks.length === 0) return { answer: NOT_FOUND, sources: [] };

  const response = await ai.models.generateContent(request);
  const answer = response.text;

  return { answer, sources: getCitedSources(answer, chunks) };
}

// Streaming: calls onToken for each piece of text as it arrives
async function streamAnswer(question, documentId, history, onToken) {
  const { chunks, request } = await buildRequest(question, documentId, history);
  if (chunks.length === 0) {
    onToken(NOT_FOUND);
    return { answer: NOT_FOUND, sources: [] };
  }

  const stream = await ai.models.generateContentStream(request);

  let answer = "";
  for await (const piece of stream) {
    const text = piece.text;
    if (text) {
      answer += text;
      onToken(text);
    }
  }

  return { answer, sources: getCitedSources(answer, chunks) };
}

module.exports = { answerQuestion, streamAnswer };
