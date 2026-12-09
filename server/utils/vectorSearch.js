const mongoose = require("mongoose");
const Chunk = require("../models/Chunk");
const { embedQuery } = require("./embeddings");

async function searchChunks(question, documentId, limit = 5) {
  const queryVector = await embedQuery(question);

  return Chunk.aggregate([
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector,
        numCandidates: 100, // how many to consider before picking the best
        limit,              // how many to return
        filter: {
          // aggregate() doesn't convert strings to ObjectId, so do it here
          documentId: new mongoose.Types.ObjectId(documentId),
        },
      },
    },
    {
      $project: {
        _id: 0,
        text: 1,
        pageNumber: 1,
        chunkIndex: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ]);
}

module.exports = { searchChunks };