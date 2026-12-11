import mongoose from "mongoose";

const LyricLineSchema = new mongoose.Schema(
  {
    time: { type: Number, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const SongSchema = new mongoose.Schema(
  {
    externalId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    source: {
      type: String,
      enum: ["youtube", "jiosaavn", "upload", "local"],
      default: "upload",
    },
    name: {
      type: String,
      required: true,
    },
    artist: {
      type: String,
      required: true,
    },
    artistId: {
      type: String,
      default: null,
    },
    artistalbum: {
      type: String,
      default: "none",
    },
    album: {
      type: String,
      default: "",
    },
    albumId: {
      type: String,
      default: null,
    },
    img: {
      type: String,
      required: true,
    },
    audio: {
      type: String,
      required: true,
    },
    duration: {
      type: String,
      required: true,
    },
    durationSec: {
      type: Number,
      default: 0,
    },
    explicit: {
      type: Boolean,
      default: false,
    },
    isVideo: {
      type: Boolean,
      default: false,
    },
    storedOffline: {
      type: Boolean,
      default: false,
    },
    localAudioPath: {
      type: String,
      default: null,
    },
    localCoverPath: {
      type: String,
      default: null,
    },
    mime: {
      type: String,
      default: "audio/mp4",
    },
    kbps: {
      type: Number,
      default: null,
    },
    playCount: {
      type: Number,
      default: 0,
    },
    lyrics: {
      provider: { type: String, default: null },
      plain: { type: String, default: null },
      synced: { type: [LyricLineSchema], default: [] },
    },
  },
  { timestamps: true }
);

const Songmodel = mongoose.model("Songmodel", SongSchema);

export default Songmodel;
