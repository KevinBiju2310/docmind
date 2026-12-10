const Chunk = require("../models/Chunk");
const Document = require("../models/Document");
const { chunkPages } = require("../utils/chunker");
const { embedDocuments } = require("../utils/embeddings");

async function processDocument(documentId, pages) {
  try {
    const chunks = chunkPages(pages);
    const vectors = await embedDocuments(chunks.map((c) => c.text));

    if (!(await Document.exists({ _id: documentId }))) return;

    await Chunk.insertMany(
      chunks.map((chunk, i) => ({
        ...chunk,
        documentId,
        embedding: vectors[i],
      }))
    );

    await Document.findByIdAndUpdate(documentId, {
      status: "ready",
      chunkCount: chunks.length,
    });
    console.log(`Document ${documentId} ready: ${chunks.length} chunks`);
  } catch (err) {
    console.error(`Processing failed for ${documentId}:`, err.message);
    await Document.findByIdAndUpdate(documentId, { status: "failed" });
  }
}

module.exports = { processDocument };