import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import Songmodel from "../models/song.model.js";
import { resolveStreamUrl } from "./innertubeService.js";
import { isJioSaavnId } from "./jiosaavnService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const STORAGE_ROOT = path.resolve(__dirname, "../storage");
export const SONGS_DIR = path.join(STORAGE_ROOT, "songs");
export const COVERS_DIR = path.join(STORAGE_ROOT, "covers");

fs.mkdirSync(SONGS_DIR, { recursive: true });
fs.mkdirSync(COVERS_DIR, { recursive: true });

const CHUNK_BYTES = 1024 * 1024; // 1 MiB bounded Range chunks for googlevideo CDN
const MEDIA_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function safeId(id) {
  return String(id || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function extFromMime(mime) {
  if (!mime) return "m4a";
  if (mime.includes("webm") || mime.includes("opus")) return "webm";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("flac")) return "flac";
  return "m4a";
}

function formatDuration(sec) {
  const total = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export async function findStoredSong(idOrExternalId) {
  const queries = [{ externalId: idOrExternalId }];
  if (/^[0-9a-fA-F]{24}$/.test(String(idOrExternalId))) {
    queries.unshift({ _id: idOrExternalId });
  }
  return Songmodel.findOne({ $or: queries });
}

export function getStoredAudioFilePath(song) {
  if (!song?.localAudioPath) return null;
  const full = path.join(SONGS_DIR, path.basename(song.localAudioPath));
  return fs.existsSync(full) ? full : null;
}

export function getStoredCoverFilePath(filename) {
  const full = path.join(COVERS_DIR, path.basename(filename));
  return fs.existsSync(full) ? full : null;
}

async function downloadAudioInChunks(url, destPath) {
  const tempPath = `${destPath}.part`;
  const out = fs.createWriteStream(tempPath);
  let offset = 0;
  let total = null;

  try {
    while (total === null || offset < total) {
      const end = total === null ? offset + CHUNK_BYTES - 1 : Math.min(offset + CHUNK_BYTES - 1, total - 1);
      const res = await fetch(url, {
        headers: {
          "User-Agent": MEDIA_UA,
          Range: `bytes=${offset}-${end}`,
        },
        signal: AbortSignal.timeout(45_000),
      });

      if (res.status === 200) {
        // Upstream ignored Range and returned the full stream
        const buf = Buffer.from(await res.arrayBuffer());
        await new Promise((resolve, reject) => out.write(buf, (err) => (err ? reject(err) : resolve())));
        break;
      }

      if (res.status !== 206) {
        throw new Error(`Failed to download audio chunk (${res.status})`);
      }

      const cr = res.headers.get("content-range") || "";
      const match = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/i.exec(cr);
      if (match && match[3] !== "*") {
        total = Number(match[3]);
      }

      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) break;

      await new Promise((resolve, reject) => out.write(buf, (err) => (err ? reject(err) : resolve())));
      offset += buf.length;

      if (!match && buf.length < CHUNK_BYTES) break;
    }

    await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
    fs.renameSync(tempPath, destPath);
  } catch (err) {
    out.destroy();
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw err;
  }
}

export async function storeSongOnServer({
  id,
  title,
  name,
  artist = "Unknown Artist",
  artistId = null,
  album = "",
  albumId = null,
  thumb = null,
  img = null,
  duration = 0,
  explicit = false,
  isVideo = false,
  source,
}) {
  const externalId = id;
  const songTitle = title || name || "Untitled";
  const coverUrl = thumb || img || "";
  const detectedSource = source || (isJioSaavnId(externalId) ? "jiosaavn" : "youtube");

  const existing = await findStoredSong(externalId);
  if (existing && existing.storedOffline && getStoredAudioFilePath(existing)) {
    return existing;
  }

  const stream = await resolveStreamUrl(externalId, { mp4Only: true });
  const ext = extFromMime(stream.mime);
  const fileKey = safeId(externalId);
  const audioFile = `${fileKey}.${ext}`;
  const audioFull = path.join(SONGS_DIR, audioFile);

  await downloadAudioInChunks(stream.url, audioFull);

  let localCoverFile = null;
  if (coverUrl && /^https?:\/\//i.test(coverUrl)) {
    try {
      const imgRes = await fetch(coverUrl, { signal: AbortSignal.timeout(15_000) });
      if (imgRes.ok && imgRes.body) {
        const cType = imgRes.headers.get("content-type") || "";
        const imgExt = cType.includes("png") ? "png" : cType.includes("webp") ? "webp" : "jpg";
        localCoverFile = `${fileKey}.${imgExt}`;
        await pipeline(Readable.fromWeb(imgRes.body), fs.createWriteStream(path.join(COVERS_DIR, localCoverFile)));
      }
    } catch {
      localCoverFile = null;
    }
  }

  const durationSec = Number(duration) || 0;
  const docData = {
    externalId,
    source: detectedSource,
    name: songTitle,
    artist,
    artistId,
    album,
    albumId,
    img: localCoverFile ? `/api/music/cover/${localCoverFile}` : coverUrl || "/noice-cover.svg",
    audio: `/api/music/file/${audioFile}`,
    duration: formatDuration(durationSec),
    durationSec,
    explicit: Boolean(explicit),
    isVideo: Boolean(isVideo),
    storedOffline: true,
    localAudioPath: audioFile,
    localCoverPath: localCoverFile,
    mime: stream.mime || "audio/mp4",
    kbps: stream.kbps || null,
  };

  const saved = await Songmodel.findOneAndUpdate(
    { externalId },
    { $set: docData },
    { new: true, upsert: true }
  );

  return saved;
}
