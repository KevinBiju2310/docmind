function chunkPages(pages, { chunkSize = 1000, overlap = 200 } = {}) {
  const chunks = [];

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);

      // Try to end the chunk at a full stop instead of mid-sentence
      if (end < text.length) {
        const lastBreak = text.lastIndexOf(". ", end);
        if (lastBreak > start + chunkSize * 0.5) end = lastBreak + 1;
      }

      const chunkText = text.slice(start, end).trim();
      if (chunkText) {
        chunks.push({ pageNumber: page.pageNumber, text: chunkText });
      }

      if (end >= text.length) break;
      start = end - overlap;
    }
  }

  return chunks.map((chunk, i) => ({ ...chunk, chunkIndex: i }));
}

module.exports = { chunkPages };
