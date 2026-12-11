import fs from "fs";
import path from "path";
import { Readable } from "stream";
import Songmodel from "../models/song.model.js";
import HistoryModel from "../models/history.model.js";
import {
  getAlbumPage,
  getArtistPage,
  getCharts,
  getHomeFeed,
  getNewReleases,
  getPlaylistPage,
  getRadio,
  getSearchSuggestions,
  resolveStreamUrl,
  searchMusic,
} from "../services/innertubeService.js";
import { fetchLyrics } from "../services/lyricsService.js";
import {
  COVERS_DIR,
  SONGS_DIR,
  findStoredSong,
  getStoredAudioFilePath,
  getStoredCoverFilePath,
  storeSongOnServer,
} from "../services/songStorageService.js";

function marketFromReq(req) {
  return {
    location: String(req.query.gl || "US").toUpperCase(),
    lang: String(req.query.hl || "en").toLowerCase(),
  };
}

function sendLocalFileWithRange(req, res, filePath, contentType) {
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", contentType || "audio/mp4");
  res.setHeader("Cache-Control", "public, max-age=31536000");

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    if (Number.isNaN(start) || start >= fileSize || end >= fileSize) {
      res.status(416).setHeader("Content-Range", `bytes */${fileSize}`).end();
      return;
    }
    const chunksize = end - start + 1;
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
    res.setHeader("Content-Length", chunksize);
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.status(200);
    res.setHeader("Content-Length", fileSize);
    fs.createReadStream(filePath).pipe(res);
  }
}

export async function homeFeed(req, res) {
  try {
    const data = await getHomeFeed(marketFromReq(req), req.query.continuation || undefined);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function chartsFeed(req, res) {
  try {
    const data = await getCharts(marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function newReleasesFeed(req, res) {
  try {
    const data = await getNewReleases(marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function searchCatalog(req, res) {
  try {
    const q = String(req.query.q || "");
    const filter = String(req.query.filter || "all");
    const continuation = req.query.continuation ? String(req.query.continuation) : null;
    const data = await searchMusic(q, filter, continuation, marketFromReq(req));

    // Also include matching stored songs from MongoDB on initial search
    let stored = [];
    if (!continuation && q.trim()) {
      const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const docs = await Songmodel.find({ $or: [{ name: rx }, { artist: rx }, { album: rx }] }).limit(10);
      stored = docs.map((d) => ({
        id: d.externalId || String(d._id),
        dbId: String(d._id),
        title: d.name,
        artist: d.artist,
        artistId: d.artistId || null,
        album: d.album || null,
        albumId: d.albumId || null,
        thumb: d.img,
        duration: d.durationSec || 0,
        explicit: Boolean(d.explicit),
        isVideo: Boolean(d.isVideo),
        source: d.source || "upload",
        storedOffline: Boolean(d.storedOffline),
      }));
    }

    res.json({ success: true, ...data, stored });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function searchSuggestions(req, res) {
  try {
    const q = String(req.query.q || "");
    const suggestions = await getSearchSuggestions(q, marketFromReq(req));
    res.json({ success: true, suggestions });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function browseAlbum(req, res) {
  try {
    const data = await getAlbumPage(req.params.id, marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function browseArtist(req, res) {
  try {
    const data = await getArtistPage(req.params.id, marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function browsePlaylist(req, res) {
  try {
    const data = await getPlaylistPage(req.params.id, marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function radioQueue(req, res) {
  try {
    const data = await getRadio(req.params.id, req.query.continuation || undefined, marketFromReq(req));
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}

export async function streamAudio(req, res) {
  try {
    const id = req.params.id;
    const maxKbps = req.query.maxKbps ? Number(req.query.maxKbps) : undefined;
    const resolveOnly = req.query.resolve === "1";

    // 1. Check MongoDB stored song first
    const stored = await findStoredSong(id).catch(() => null);
    if (stored) {
      const localPath = getStoredAudioFilePath(stored);
      if (localPath) {
        if (resolveOnly) {
          return res.json({
            success: true,
            stored: true,
            url: `/api/music/file/${path.basename(localPath)}`,
            mime: stored.mime || "audio/mp4",
            kbps: stored.kbps || null,
          });
        }
        return sendLocalFileWithRange(req, res, localPath, stored.mime || "audio/mp4");
      }
      if (stored.audio && /^https?:\/\//i.test(stored.audio)) {
        if (resolveOnly) {
          return res.json({ success: true, stored: true, url: stored.audio, mime: stored.mime || "audio/mpeg" });
        }
        return res.redirect(stored.audio);
      }
    }

    // 2. Resolve live stream from YouTube Music / Piped / JioSaavn
    const stream = await resolveStreamUrl(id, {
      refresh: req.query.refresh === "1",
      maxKbps,
      mp4Only: req.query.mp4 === "1",
    });

    if (resolveOnly) {
      return res.json({ success: true, stored: false, ...stream });
    }

    // 3. Proxy stream with bounded-Range chunking for browser <audio>
    const MEDIA_UA =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const CHUNK_SIZE = 1024 * 1024; // 1 MiB bounded chunk

    const rangeHeader = req.headers.range;
    let reqStart = 0;
    let reqEnd = null;
    if (rangeHeader) {
      const m = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (m) {
        reqStart = Number(m[1]);
        reqEnd = m[2] ? Number(m[2]) : null;
      }
    }

    const firstChunkEnd = reqEnd !== null ? Math.min(reqEnd, reqStart + CHUNK_SIZE - 1) : reqStart + CHUNK_SIZE - 1;
    const firstRes = await fetch(stream.url, {
      headers: { "User-Agent": MEDIA_UA, Range: `bytes=${reqStart}-${firstChunkEnd}` },
      signal: AbortSignal.timeout(20_000),
    });

    if (firstRes.status === 200) {
      res.status(200);
      for (const h of ["content-type", "content-length"]) {
        const v = firstRes.headers.get(h);
        if (v) res.setHeader(h, v);
      }
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "no-store");
      if (!firstRes.body) return res.end();
      const s = Readable.fromWeb(firstRes.body);
      s.on("error", () => res.end());
      return s.pipe(res);
    }

    if (firstRes.status !== 206) {
      return res.status(502).json({ success: false, message: `Upstream stream returned ${firstRes.status}` });
    }

    const cr = firstRes.headers.get("content-range") || "";
    const crMatch = /bytes\s+(\d+)-(\d+)\/(\d+)/i.exec(cr);
    const totalBytes = crMatch ? Number(crMatch[3]) : null;
    const finalEnd = totalBytes !== null ? (reqEnd !== null ? Math.min(reqEnd, totalBytes - 1) : totalBytes - 1) : firstChunkEnd;

    res.status(rangeHeader ? 206 : 200);
    res.setHeader("Content-Type", firstRes.headers.get("content-type") || stream.mime || "audio/mp4");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-store");
    if (totalBytes !== null) {
      if (rangeHeader) {
        res.setHeader("Content-Range", `bytes ${reqStart}-${finalEnd}/${totalBytes}`);
      }
      res.setHeader("Content-Length", finalEnd - reqStart + 1);
    }

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    const firstBuf = Buffer.from(await firstRes.arrayBuffer());
    if (closed) return;
    res.write(firstBuf);

    let cursor = reqStart + firstBuf.length;
    while (!closed && cursor <= finalEnd) {
      const nextEnd = Math.min(cursor + CHUNK_SIZE - 1, finalEnd);
      const chunkRes = await fetch(stream.url, {
        headers: { "User-Agent": MEDIA_UA, Range: `bytes=${cursor}-${nextEnd}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (!chunkRes.ok && chunkRes.status !== 206) break;
      const buf = Buffer.from(await chunkRes.arrayBuffer());
      if (buf.length === 0 || closed) break;
      const canContinue = res.write(buf);
      cursor += buf.length;
      if (!canContinue) {
        await new Promise((resolve) => res.once("drain", resolve));
      }
    }
    if (!closed) res.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(502).json({ success: false, message: error.message });
    }
  }
}

export async function serveStoredAudioFile(req, res) {
  const filename = path.basename(req.params.filename);
  const full = path.join(SONGS_DIR, filename);
  if (!fs.existsSync(full)) return res.status(404).json({ success: false, message: "Audio file not found" });
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === ".mp3"
      ? "audio/mpeg"
      : ext === ".webm"
      ? "audio/webm"
      : ext === ".ogg"
      ? "audio/ogg"
      : ext === ".flac"
      ? "audio/flac"
      : "audio/mp4";
  return sendLocalFileWithRange(req, res, full, mime);
}

export async function serveStoredCoverFile(req, res) {
  const full = getStoredCoverFilePath(req.params.filename);
  if (!full) return res.status(404).json({ success: false, message: "Cover not found" });
  res.sendFile(full);
}

export async function getLyrics(req, res) {
  try {
    const id = req.query.id ? String(req.query.id) : null;
    const title = String(req.query.title || "");
    const artist = String(req.query.artist || "");
    const duration = Number(req.query.duration || 0);

    if (id) {
      const existing = await findStoredSong(id).catch(() => null);
      if (existing?.lyrics && (existing.lyrics.synced?.length > 0 || existing.lyrics.plain)) {
        return res.json({ success: true, lyrics: existing.lyrics });
      }
    }

    const lyrics = await fetchLyrics({ title, artist, duration });
    if (lyrics && id) {
      await Songmodel.findOneAndUpdate({ externalId: id }, { $set: { lyrics } }).catch(() => null);
    }
    res.json({ success: true, lyrics });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function storeSong(req, res) {
  try {
    const payload = req.body;
    if (!payload?.id) {
      return res.status(400).json({ success: false, message: "Track id is required" });
    }
    const saved = await storeSongOnServer(payload);
    res.status(200).json({ success: true, song: saved });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function listStoredSongs(req, res) {
  try {
    const q = String(req.query.q || "").trim();
    const filter = q
      ? {
          $or: [
            { name: new RegExp(q, "i") },
            { artist: new RegExp(q, "i") },
            { album: new RegExp(q, "i") },
          ],
        }
      : {};
    const songs = await Songmodel.find(filter).sort({ updatedAt: -1 });
    res.json({ success: true, songs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteStoredSong(req, res) {
  try {
    const song = await findStoredSong(req.params.id);
    if (!song) return res.status(404).json({ success: false, message: "Song not found" });
    const audioPath = getStoredAudioFilePath(song);
    if (audioPath && fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
    if (song.localCoverPath) {
      const coverPath = path.join(COVERS_DIR, path.basename(song.localCoverPath));
      if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
    }
    await Songmodel.findByIdAndDelete(song._id);
    res.json({ success: true, message: "Stored song deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function recordHistory(req, res) {
  try {
    const { userId = "guest", track, heardSec = 0 } = req.body;
    if (!track?.id || !track?.title) {
      return res.status(400).json({ success: false, message: "track.id and track.title required" });
    }
    const entry = await HistoryModel.create({
      userId,
      trackId: track.id,
      title: track.title,
      artist: track.artist || "",
      album: track.album || "",
      thumb: track.thumb || null,
      duration: track.duration || 0,
      source: track.source || "youtube",
      heardSec,
      playedAt: new Date(),
    });
    await Songmodel.findOneAndUpdate({ externalId: track.id }, { $inc: { playCount: 1 } }).catch(() => null);
    res.json({ success: true, entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function listHistory(req, res) {
  try {
    const userId = String(req.query.userId || "guest");
    const items = await HistoryModel.find({ userId }).sort({ playedAt: -1 }).limit(150);
    res.json({ success: true, items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

const ALLOWED_PROXY_HOSTS = [
  /(^|\.)youtube\.com$/i,
  /(^|\.)googlevideo\.com$/i,
  /(^|\.)ytimg\.com$/i,
  /(^|\.)googleapis\.com$/i,
  /(^|\.)jiosaavn\.com$/i,
  /(^|\.)saavncdn\.com$/i,
  /(^|\.)lrclib\.net$/i,
  /(^|\.)binimum\.org$/i,
  /(^|\.)boidu\.dev$/i,
  /(^|\.)genius\.com$/i,
  /(^|\.)spotify\.com$/i,
  /(^|\.)apple\.com$/i,
  /piped/i,
];

export async function proxyFetch(req, res) {
  try {
    const { url, method = "GET", headers = {}, body } = req.body || {};
    if (!url || typeof url !== "string") {
      return res.status(400).json({ success: false, message: "url required" });
    }
    const parsed = new URL(url);
    if (!ALLOWED_PROXY_HOSTS.some((rx) => rx.test(parsed.hostname))) {
      return res.status(403).json({ success: false, message: `Host not allowed: ${parsed.hostname}` });
    }
    const cleanHeaders = new Headers();
    for (const [k, v] of Object.entries(headers || {})) {
      if (typeof v === "string" && !["host", "content-length", "connection"].includes(k.toLowerCase())) {
        cleanHeaders.set(k, v);
      }
    }
    if (!cleanHeaders.has("user-agent")) {
      cleanHeaders.set(
        "user-agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      );
    }
    const upstream = await fetch(parsed.href, {
      method,
      headers: cleanHeaders,
      body: method !== "GET" && method !== "HEAD" && body !== undefined ? body : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    res.status(upstream.status);
    const ct = upstream.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
}
