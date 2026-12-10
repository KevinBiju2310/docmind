require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());


const documentRoutes = require("./routes/documents");
const authRoutes = require("./routes/auth");

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);

app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(process.env.PORT, () =>
      console.log(`Server running on port ${process.env.PORT}`)
    );
  })
  .catch((err) => console.error(err));