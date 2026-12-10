function requireReadyDocument(req, res, next) {
  const question = (req.body.question || "").trim();

  if (!question) {
    return res.status(400).json({ error: "Question is required" });
  }
  if (question.length > 500) {
    return res.status(400).json({ error: "Question is too long" });
  }
  if (req.doc.status !== "ready") {
    return res.status(409).json({ error: "Document is still processing" });
  }

  req.question = question;
  next();
}

module.exports = { requireReadyDocument };
