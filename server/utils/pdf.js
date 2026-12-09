const { PDFParse } = require("pdf-parse");

async function extractPages(buffer) {
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();

    return result.pages.map((page) => ({
      pageNumber: page.num,
      text: page.text.replace(/\s+/g, " ").trim(),
    }));
  } finally {
    await parser.destroy();
  }
}

module.exports = { extractPages };