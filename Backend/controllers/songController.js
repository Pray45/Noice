import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import path from "path";
import Songmodel from "../models/song.model.js";
import { COVERS_DIR, SONGS_DIR } from "../services/songStorageService.js";

const addSong = async (req, res) => {
  try {
    const { name, artist, artistalbum, album, playlist, liked } = req.body;
    if (!req.files || !req.files.audio || !req.files.img) {
      return res.status(400).json({ success: false, message: "Audio and image files are required" });
    }
    const audio = req.files.audio[0];
    const img = req.files.img[0];

    let audioUrl = "";
    let imgUrl = "";
    let duration = "0:00";
    let durationSec = 0;
    let localAudioPath = null;
    let localCoverPath = null;

    const hasCloudinary =
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET &&
      !process.env.CLOUDINARY_CLOUD_NAME.startsWith("your_");

    let uploadedToCloud = false;
    if (hasCloudinary) {
      try {
        const audioUpload = await cloudinary.uploader.upload(audio.path, { resource_type: "video" });
        const imgUpload = await cloudinary.uploader.upload(img.path, { resource_type: "image" });
        audioUrl = audioUpload.secure_url;
        imgUrl = imgUpload.secure_url;
        durationSec = Math.round(audioUpload.duration || 0);
        duration = `${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, "0")}`;
        uploadedToCloud = true;
      } catch {
        uploadedToCloud = false;
      }
    }

    if (!uploadedToCloud) {
      const stamp = Date.now();
      const audioExt = path.extname(audio.originalname) || ".mp3";
      const imgExt = path.extname(img.originalname) || ".jpg";
      localAudioPath = `upload_${stamp}${audioExt}`;
      localCoverPath = `upload_${stamp}${imgExt}`;
      fs.copyFileSync(audio.path, path.join(SONGS_DIR, localAudioPath));
      fs.copyFileSync(img.path, path.join(COVERS_DIR, localCoverPath));
      audioUrl = `/api/music/file/${localAudioPath}`;
      imgUrl = `/api/music/cover/${localCoverPath}`;
    }

    const uploaded = {
      externalId: `upload:${Date.now()}`,
      source: "upload",
      name,
      artist,
      album: album || "Single",
      artistalbum: artistalbum || "none",
      playlist,
      liked,
      img: imgUrl,
      audio: audioUrl,
      duration,
      durationSec,
      storedOffline: true,
      localAudioPath,
      localCoverPath,
    };

    const song = new Songmodel(uploaded);
    await song.save();

    if (fs.existsSync(audio.path)) fs.unlinkSync(audio.path);
    if (fs.existsSync(img.path)) fs.unlinkSync(img.path);

    res.status(200).json({ success: true, song, message: "Song uploaded successfully" });
  } catch (error) {
    if (req.files?.audio?.[0]?.path && fs.existsSync(req.files.audio[0].path)) {
      fs.unlinkSync(req.files.audio[0].path);
    }
    if (req.files?.img?.[0]?.path && fs.existsSync(req.files.img[0].path)) {
      fs.unlinkSync(req.files.img[0].path);
    }
    res.status(400).json({ success: false, error: error.message || error, message: "Failed to upload song" });
  }
};

const listSong = async (req, res) => {
  try {
    const songlist = await Songmodel.find({}).sort({ createdAt: -1 });
    res.status(200).json({ success: true, songlist, message: "Song listed successfully" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message || error, message: "failed to list songs" });
  }
};

const removeSong = async (req, res) => {
  try {
    const id = req.body.id || req.query.id || req.params.id;
    await Songmodel.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: "Song deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message || error, message: "Failed to remove song" });
  }
};

const updateAlbum = async (req, res) => {
  try {
    const { songId, newAlbum } = req.body;
    const updatedSong = await Songmodel.findByIdAndUpdate(songId, { album: newAlbum }, { new: true });
    res.status(200).json({ success: true, updatedSong, message: "Song album updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, error, message: "Failed to update song album" });
  }
};

const updateArtistAlbum = async (req, res) => {
  try {
    const { songId, newArtistAlbum } = req.body;
    const updatedSong = await Songmodel.findByIdAndUpdate(songId, { artistalbum: newArtistAlbum }, { new: true });
    res.status(200).json({ success: true, updatedSong, message: "Song album updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, error, message: "Failed to update song artistalbum" });
  }
};

export { addSong, listSong, removeSong, updateAlbum, updateArtistAlbum };
