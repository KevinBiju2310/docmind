const { GoogleGenAI } = require("@google/genai");
const { searchChunks } = require("../utils/vectorSearch");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const NOT_FOUND = "I couldn't find that in this document.";

const SYSTEM_PROMPT = `You are DocMind, an assistant that answers questions about a document.
Rules:
- Answer ONLY using the numbered sources provided. Do not use outside knowledge.
- After each fact, cite its source number in square brackets, like [1] or [2][3].
- If the sources do not contain the answer, reply exactly: "${NOT_FOUND}"
- Be concise. Use bullet points for lists.`;

// Retrieve the chunks and build the prompt (shared by both functions)
async function buildRequest(question, documentId) {
  const chunks = await searchChunks(question, documentId, 5);

  const context = chunks
    .map((c, i) => `[${i + 1}] (page ${c.pageNumber})\n${c.text}`)
    .join("\n\n");

  const request = {
    model: process.env.GEMINI_CHAT_MODEL,
    contents: `Sources:\n${context}\n\nQuestion: ${question}`,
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
async function answerQuestion(question, documentId) {
  const { chunks, request } = await buildRequest(question, documentId);
  if (chunks.length === 0) return { answer: NOT_FOUND, sources: [] };

  const response = await ai.models.generateContent(request);
  const answer = response.text;

  return { answer, sources: getCitedSources(answer, chunks) };
}

// Streaming: calls onToken for each piece of text as it arrives
async function streamAnswer(question, documentId, onToken) {
  const { chunks, request } = await buildRequest(question, documentId);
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
