import { Router } from "express";
import { Match } from "../models/Match.js";
import mongoose from "mongoose";

const router = Router();

router.get("/", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.json({ matches: [], note: "MongoDB not connected — configure MONGODB_URI" });
  }
  const matches = await Match.find().sort({ date: -1 }).limit(50).lean();
  res.json({ matches });
});

router.post("/", async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  const m = await Match.create(req.body);
  res.status(201).json(m);
});

export default router;
