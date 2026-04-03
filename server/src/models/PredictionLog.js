import mongoose from "mongoose";

const predictionLogSchema = new mongoose.Schema(
  {
    team1: String,
    team2: String,
    venue: String,
    predictedWinner: String,
    winProbabilityTeam1: Number,
    winProbabilityTeam2: Number,
    modelVersion: String,
    features: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export const PredictionLog =
  mongoose.models.PredictionLog || mongoose.model("PredictionLog", predictionLogSchema);
