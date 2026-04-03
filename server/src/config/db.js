import mongoose from "mongoose";

export async function connectDb(uri) {
  if (!uri) {
    console.warn("MONGODB_URI not set — API runs without persistence.");
    return;
  }
  await mongoose.connect(uri);
  console.log("MongoDB connected");
}
