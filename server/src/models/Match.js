import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    season: { type: String, required: true },
    team1: { type: String, required: true },
    team2: { type: String, required: true },
    venue: { type: String, default: "" },
    tossWinner: { type: String, default: "" },
    tossDecision: { type: String, enum: ["bat", "field", ""], default: "" },
    actualWinner: { type: String, default: null },
    date: { type: Date },
  },
  { timestamps: true }
);

export const Match = mongoose.models.Match || mongoose.model("Match", matchSchema);
