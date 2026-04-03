import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDb } from "./config/db.js";
import predictionsRouter from "./routes/predictions.js";
import matchesRouter from "./routes/matches.js";

const app = express();
const PORT = process.env.PORT || 5000;

const allowed = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(",").map((s) => s.trim())
  : ["http://localhost:5173", "http://127.0.0.1:5173"];
app.use(
  cors({
    origin: allowed,
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ipl-prediction-api" });
});

app.use("/api/predictions", predictionsRouter);
app.use("/api/matches", matchesRouter);

await connectDb(process.env.MONGODB_URI).catch((err) => console.error("DB:", err.message));

app.listen(PORT, () => {
  console.log(`API http://localhost:${PORT}`);
});
