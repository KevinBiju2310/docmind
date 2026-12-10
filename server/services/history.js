const Message = require("../models/Message");

const HISTORY_LIMIT = 6; // the last 3 questions and answers

async function getRecentHistory(documentId) {
  const messages = await Message.find({ documentId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(HISTORY_LIMIT)
    .lean();
  return messages.reverse(); // oldest first
}

async function saveExchange(documentId, question, answer, sources) {
  await Message.insertMany([
    { documentId, role: "user", text: question },
    {
      documentId,
      role: "assistant",
      text: answer,
      sources: sources.map(({ id, pageNumber, text }) => ({ id, pageNumber, text })),
    },
  ]);
}

module.exports = { getRecentHistory, saveExchange };