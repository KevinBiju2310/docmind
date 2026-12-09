const mongoose = require("mongoose");
const Document = require("../models/Document");

async function requireReadyDocument(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid document ID" });
    }

    const question = (req.body.question || "").trim();
    if (!question) {
      return res.status(400).json({ error: "Question is required" });
    }
    if (question.length > 500) {
      return res.status(400).json({ error: "Question is too long" });
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }
    if (doc.status !== "ready") {
      return res.status(409).json({ error: "Document is still processing" });
    }

    req.doc = doc;
    req.question = question;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireReadyDocument };
