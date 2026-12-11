import mongoose from "mongoose";

const HistorySchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      default: "guest",
      index: true,
    },
    trackId: {
      type: String,
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    artist: { type: String, default: "" },
    album: { type: String, default: "" },
    thumb: { type: String, default: null },
    duration: { type: Number, default: 0 },
    source: { type: String, default: "youtube" },
    heardSec: { type: Number, default: 0 },
    playedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const HistoryModel = mongoose.model("History", HistorySchema);

export default HistoryModel;
