const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MODEL = "gemini-embedding-001";
const DIMENSIONS = 768;
const BATCH_SIZE = 50;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function embedTexts(texts, taskType) {
  const vectors = [];

  // Send chunks in batches to stay within the free tier's rate limits
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);

    const response = await ai.models.embedContent({
      model: MODEL,
      contents: batch,
      config: { taskType, outputDimensionality: DIMENSIONS },
    });

    vectors.push(...response.embeddings.map((e) => e.values));

    if (i + BATCH_SIZE < texts.length) await sleep(1000);
  }

  return vectors;
}

// For document chunks that will be stored
const embedDocuments = (texts) => embedTexts(texts, "RETRIEVAL_DOCUMENT");

// For the user's question (used in Step 5)
const embedQuery = async (text) =>
  (await embedTexts([text], "RETRIEVAL_QUERY"))[0];

module.exports = { embedDocuments, embedQuery, DIMENSIONS };
