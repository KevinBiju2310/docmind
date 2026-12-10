const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },
    role: { type: String, enum: ["user", "assistant"], required: true },
    text: { type: String, required: true },
    sources: [
      {
        _id: false,
        id: Number,
        pageNumber: Number,
        text: String,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);