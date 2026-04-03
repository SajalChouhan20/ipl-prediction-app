import { Router } from "express";
import axios from "axios";
import mongoose from "mongoose";
import { PredictionLog } from "../models/PredictionLog.js";

const router = Router();
const ML_BASE = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

router.post("/match", async (req, res) => {
  try {
    const { team1, team2, venue, toss_winner, toss_decision } = req.body;
    if (!team1 || !team2) {
      return res.status(400).json({ error: "team1 and team2 are required" });
    }

    const { data } = await axios.post(
      `${ML_BASE}/predict/match`,
      {
        team1,
        team2,
        venue: venue || "",
        toss_winner: toss_winner || team1,
        toss_decision: toss_decision || "field",
      },
      { timeout: 60_000 }
    );

    if (mongoose.connection.readyState === 1) {
      await PredictionLog.create({
        team1,
        team2,
        venue: venue || "",
        predictedWinner: data.predicted_winner,
        winProbabilityTeam1: data.win_probability_team1,
        winProbabilityTeam2: data.win_probability_team2,
        modelVersion: data.model_version,
        features: data.features_used || {},
      });
    }

    res.json(data);
  } catch (e) {
    const refused =
      e.code === "ECONNREFUSED" ||
      e.code === "EHOSTUNREACH" ||
      String(e.message || "").includes("ECONNREFUSED");
    if (refused) {
      return res.status(503).json({
        error:
          "ML service is not running on port 8000. Open a terminal, go to the ml-service folder, activate .venv, then run: uvicorn main:app --reload --host 127.0.0.1 --port 8000",
      });
    }
    const msg = e.response?.data?.detail || e.message || "Prediction failed";
    const status = e.response?.status || 502;
    res.status(status).json({ error: String(msg) });
  }
});

router.get("/health-ml", async (_req, res) => {
  try {
    const { data } = await axios.get(`${ML_BASE}/health`, { timeout: 3000 });
    res.json(data);
  } catch {
    res.status(503).json({ ok: false, ml: "unreachable" });
  }
});

export default router;
