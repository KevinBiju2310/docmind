const express = require("express");
const multer = require("multer");
const Document = require("../models/Document");
const { extractPages } = require("../utils/pdf");
const { processDocument } = require("../services/processDocument");
const { searchChunks } = require("../utils/vectorSearch");
const { answerQuestion, streamAnswer } = require("../services/answer");
const { requireReadyDocument } = require("../middleware/requireReadyDocument");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const pages = await extractPages(req.file.buffer);
    const totalText = pages
      .map((p) => p.text)
      .join("")
      .trim();

    // Scanned PDFs are images, so there is no text to extract
    if (!totalText) {
      return res.status(400).json({
        error: "No text found. Scanned PDFs are not supported yet.",
      });
    }

    const doc = await Document.create({
      name: req.file.originalname,
      pageCount: pages.length,
    });

    // Start processing in the background; don't make the user wait
    processDocument(doc._id, pages);

    res.status(202).json({ document: doc });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to process PDF" });
  }
});

router.get("/", async (req, res) => {
  const docs = await Document.find().sort({ createdAt: -1 });
  res.json(docs);
});

router.get("/:id/search", async (req, res) => {
  try {
    const results = await searchChunks(req.query.q, req.params.id);
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/ask", requireReadyDocument, async (req, res) => {
  try {
    const result = await answerQuestion(req.question, req.doc._id.toString());
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate answer" });
  }
});

router.post("/:id/ask/stream", requireReadyDocument, async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const { sources } = await streamAnswer(
      req.question,
      req.doc._id.toString(),
      (text) => send({ type: "token", text })
    );
    send({ type: "sources", sources });
    send({ type: "done" });
  } catch (err) {
    console.error(err);
    send({ type: "error", message: "Failed to generate answer" });
  } finally {
    res.end();
  }
});

router.get("/:id", async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  res.json(doc);
});

module.exports = router;
