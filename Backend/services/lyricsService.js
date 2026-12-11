// Multi-provider lyrics service for Noice (LRCLIB -> LyricsPlus -> Genius)
const LRC_LINE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const TIMEOUT_MS = 7000;

export function parseLrc(lrc) {
  if (!lrc || typeof lrc !== "string") return [];
  const lines = [];
  for (const rawLine of lrc.split(/\r?\n/)) {
    const times = [];
    let match;
    LRC_LINE.lastIndex = 0;
    while ((match = LRC_LINE.exec(rawLine)) !== null) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const msRaw = match[3] || "0";
      const ms = Number(msRaw.padEnd(3, "0").slice(0, 3));
      times.push(min * 60 + sec + ms / 1000);
    }
    const text = rawLine.replace(LRC_LINE, "").trim();
    if (!text) continue;
    for (const time of times) {
      lines.push({ time, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function cleanQuery(str) {
  return String(str || "")
    .replace(/\((?:feat\.|ft\.|official|lyrics|audio|video|hd|4k)[^)]*\)/gi, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": "Noice/1.0", Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return null;
  return res.json();
}

async function fromLrclib(title, artist, duration) {
  const cleanTitle = cleanQuery(title);
  const cleanArtist = cleanQuery(artist.split(",")[0] || artist);

  // 1. Exact lookup
  const exactUrl = new URL("https://lrclib.net/api/get");
  exactUrl.searchParams.set("track_name", cleanTitle);
  exactUrl.searchParams.set("artist_name", cleanArtist);
  if (duration > 0) exactUrl.searchParams.set("duration", String(Math.round(duration)));

  const exact = await fetchJson(exactUrl.href).catch(() => null);
  if (exact && (exact.syncedLyrics || exact.plainLyrics)) {
    return {
      provider: "LRCLIB",
      synced: parseLrc(exact.syncedLyrics),
      plain: exact.plainLyrics || null,
    };
  }

  // 2. Search fallback
  const searchUrl = new URL("https://lrclib.net/api/search");
  searchUrl.searchParams.set("q", `${cleanTitle} ${cleanArtist}`.trim());
  const list = await fetchJson(searchUrl.href).catch(() => null);
  if (Array.isArray(list) && list.length > 0) {
    const match =
      list.find((item) => {
        if (!item.syncedLyrics && !item.plainLyrics) return false;
        if (duration > 0 && item.duration && Math.abs(item.duration - duration) > 6) return false;
        return true;
      }) || list.find((item) => item.syncedLyrics || item.plainLyrics);
    if (match) {
      return {
        provider: "LRCLIB",
        synced: parseLrc(match.syncedLyrics),
        plain: match.plainLyrics || null,
      };
    }
  }
  return null;
}

async function fromLyricsPlus(title, artist, duration) {
  const url = new URL("https://lyricsplus.binimum.org/v2/lyrics/get");
  url.searchParams.set("title", cleanQuery(title));
  url.searchParams.set("artist", cleanQuery(artist.split(",")[0] || artist));
  if (duration > 0) url.searchParams.set("duration", String(Math.round(duration)));
  const data = await fetchJson(url.href).catch(() => null);
  if (!data || !Array.isArray(data.lyrics) || data.lyrics.length === 0) return null;
  const synced = data.lyrics
    .filter((l) => typeof l.text === "string" && l.text.trim())
    .map((l) => ({
      time: typeof l.time === "number" ? l.time / 1000 : 0,
      text: l.text.trim(),
    }));
  if (synced.length === 0) return null;
  return {
    provider: "LyricsPlus",
    synced,
    plain: synced.map((l) => l.text).join("\n"),
  };
}

async function fromGenius(title, artist) {
  const q = `${cleanQuery(title)} ${cleanQuery(artist.split(",")[0] || artist)}`.trim();
  const searchUrl = `https://genius.com/api/search/multi?per_page=3&q=${encodeURIComponent(q)}`;
  const data = await fetchJson(searchUrl).catch(() => null);
  const sections = data?.response?.sections;
  if (!Array.isArray(sections)) return null;
  let songUrl = null;
  for (const sec of sections) {
    if (sec.type === "song" && Array.isArray(sec.hits) && sec.hits[0]?.result?.url) {
      songUrl = sec.hits[0].result.url;
      break;
    }
  }
  if (!songUrl) return null;
  const res = await fetch(songUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!res?.ok) return null;
  const html = await res.text();
  const blocks = [...html.matchAll(/data-lyrics-container="true"[^>]*>([\s\S]*?)<\/div>/g)].map((m) =>
    m[1]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .trim()
  );
  const plain = blocks.filter(Boolean).join("\n\n").trim();
  if (!plain) return null;
  return { provider: "Genius", synced: [], plain };
}

export async function fetchLyrics({ title, artist = "", duration = 0 }) {
  if (!title) return null;
  const lrclib = await fromLrclib(title, artist, duration).catch(() => null);
  if (lrclib && lrclib.synced.length >= 3) return lrclib;

  const plus = await fromLyricsPlus(title, artist, duration).catch(() => null);
  if (plus && plus.synced.length >= 3) return plus;

  if (lrclib) return lrclib;
  if (plus) return plus;

  return fromGenius(title, artist).catch(() => null);
}
