const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");

const Document = require("../models/Document");
const Chunk = require("../models/Chunk");
const Message = require("../models/Message");
const { extractPages } = require("../utils/pdf");
const { processDocument } = require("../services/processDocument");
const { answerQuestion, streamAnswer } = require("../services/answer");
const { getRecentHistory, saveExchange } = require("../services/history");
const { requireReadyDocument } = require("../middleware/requireReadyDocument");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// ---------- Upload settings ----------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

// ---------- Rate limits (protect your Gemini quota) ----------
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10,
  keyGenerator: (req) => req.userId,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Upload limit reached. Please try again in an hour." },
});

const askLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 10,
  keyGenerator: (req) => req.userId,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many questions. Please wait a minute." },
});

// For every route with :id, check the ID and make sure this user owns the document
router.param("id", async (req, res, next, id) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid document ID" });
    }

    const doc = await Document.findOne({ _id: id, userId: req.userId });

    // 404 rather than 403, so we don't reveal that the document exists
    if (!doc) return res.status(404).json({ error: "Document not found" });

    req.doc = doc;
    next();
  } catch (err) {
    next(err);
  }
});

// POST /api/documents/upload
router.post("/upload", uploadLimiter, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const pages = await extractPages(req.file.buffer);
    const totalText = pages.map((p) => p.text).join("").trim();

    if (!totalText) {
      return res.status(400).json({
        error: "No text found. Scanned PDFs are not supported yet.",
      });
    }

    const doc = await Document.create({
      userId: req.userId,
      name: req.file.originalname,
      pageCount: pages.length,
    });

    processDocument(doc._id, pages); // runs in the background

    res.status(202).json({ document: doc });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to process PDF" });
  }
});

// GET /api/documents
router.get("/", async (req, res) => {
  const docs = await Document.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(docs);
});

// POST /api/documents/:id/ask   (full answer at once)
router.post("/:id/ask", askLimiter, requireReadyDocument, async (req, res) => {
  try {
    const documentId = req.doc._id.toString();
    const history = await getRecentHistory(documentId);

    const { answer, sources } = await answerQuestion(req.question, documentId, history);
    await saveExchange(documentId, req.question, answer, sources);

    res.json({ answer, sources });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate answer" });
  }
});

// POST /api/documents/:id/ask/stream   (streams the answer with SSE)
router.post("/:id/ask/stream", askLimiter, requireReadyDocument, async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const documentId = req.doc._id.toString();
    const history = await getRecentHistory(documentId);

    const { answer, sources } = await streamAnswer(
      req.question,
      documentId,
      history,
      (text) => send({ type: "token", text })
    );

    await saveExchange(documentId, req.question, answer, sources);

    send({ type: "sources", sources });
    send({ type: "done" });
  } catch (err) {
    console.error(err);
    send({ type: "error", message: "Failed to generate answer" });
  } finally {
    res.end();
  }
});

// GET /api/documents/:id/messages   (chat history)
router.get("/:id/messages", async (req, res) => {
  const messages = await Message.find({ documentId: req.params.id })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  res.json(messages);
});

// DELETE /api/documents/:id/messages   (clear chat)
router.delete("/:id/messages", async (req, res) => {
  await Message.deleteMany({ documentId: req.params.id });
  res.status(204).end();
});

// GET /api/documents/:id
router.get("/:id", async (req, res) => {
  // const doc = await Document.findById(req.params.id);
  // if (!doc) return res.status(404).json({ error: "Document not found" });
  res.json(req.doc);
});

// DELETE /api/documents/:id   (document, chunks and chat history)
router.delete("/:id", async (req, res) => {
  try {
    await Promise.all([
      Chunk.deleteMany({ documentId: req.doc._id }),
      Message.deleteMany({ documentId: req.doc._id }),
      req.doc.deleteOne(),
    ]);

    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

module.exports = router;
