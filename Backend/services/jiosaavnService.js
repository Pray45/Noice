// JioSaavn search and stream decryption service for Noice Backend
const API_URL = "https://www.jiosaavn.com/api.php";
const ID_PREFIX = "jiosaavn:";
const MEDIA_KEY = "38346591";
const TIMEOUT_MS = 8_000;
const RENDITION = /_(48|96|160|320)\.(mp4|aac|mp3)(?=[?#]|$)/i;

const ENTITIES = {
  "&amp;": "&",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
  "&#039;": "'",
  "&#39;": "'",
  "&#x27;": "'",
};

// DES ECB permutation tables for stream URL decryption
const IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
  57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7,
];
const FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31, 38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
  36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27, 34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25,
];
const E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17,
  16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1,
];
const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25];
const PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4,
];
const PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
  41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32,
];
const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const SBOX = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11],
];
const MASK28 = 0xfffffffn;
const MASK32 = 0xffffffffn;

function permute(value, table, width) {
  let out = 0n;
  for (const position of table) out = (out << 1n) | ((value >> BigInt(width - position)) & 1n);
  return out;
}
function rotl28(value, shift) {
  return ((value << BigInt(shift)) | (value >> BigInt(28 - shift))) & MASK28;
}
function subkeys(key) {
  const cd = permute(key, PC1, 64);
  let c = cd >> 28n;
  let d = cd & MASK28;
  return SHIFTS.map((shift) => {
    c = rotl28(c, shift);
    d = rotl28(d, shift);
    return permute((c << 28n) | d, PC2, 56);
  });
}
function feistel(right, key) {
  const mixed = permute(right, E, 32) ^ key;
  let out = 0n;
  for (let i = 0; i < 8; i++) {
    const six = Number((mixed >> BigInt(42 - 6 * i)) & 0x3fn);
    const row = ((six >> 4) & 2) | (six & 1);
    const column = (six >> 1) & 0xf;
    out = (out << 4n) | BigInt(SBOX[i][row * 16 + column]);
  }
  return permute(out, P, 32);
}
function crypt(block, keys) {
  const initial = permute(block, IP, 64);
  let left = initial >> 32n;
  let right = initial & MASK32;
  for (const key of keys) [left, right] = [right, left ^ feistel(right, key)];
  return permute((right << 32n) | left, FP, 64);
}
function bytesToBig(bytes) {
  let out = 0n;
  for (const b of bytes) out = (out << 8n) | BigInt(b);
  return out;
}
function bigToBytes(value, length) {
  const out = new Uint8Array(length);
  for (let i = length - 1; i >= 0; i--) {
    out[i] = Number(value & 0xffn);
    value >>= 8n;
  }
  return out;
}
export function decryptDesEcbBase64(encryptedBase64, keyStr) {
  const cipher = Uint8Array.from(Buffer.from(encryptedBase64, "base64"));
  if (cipher.length === 0 || cipher.length % 8 !== 0) return "";
  const keyBytes = Uint8Array.from(Buffer.from(keyStr, "utf8").subarray(0, 8));
  const key = bytesToBig(keyBytes);
  const revKeys = subkeys(key).reverse();
  const out = new Uint8Array(cipher.length);
  for (let offset = 0; offset < cipher.length; offset += 8) {
    const plain = crypt(bytesToBig(cipher.subarray(offset, offset + 8)), revKeys);
    out.set(bigToBytes(plain, 8), offset);
  }
  const pad = out[out.length - 1];
  const validPad = pad >= 1 && pad <= 8 && out.subarray(out.length - pad).every((b) => b === pad);
  const unpadded = validPad ? out.subarray(0, out.length - pad) : out;
  return Buffer.from(unpadded).toString("utf8");
}

export function isJioSaavnId(id) {
  return typeof id === "string" && id.startsWith(ID_PREFIX);
}

function decodeEntities(text) {
  return String(text || "").replace(/&(?:amp|quot|lt|gt|#039|#39|#x27);/g, (entity) => ENTITIES[entity] ?? entity);
}

function thumbOf(image) {
  if (!image) return null;
  return image.replace(/150x150|50x50/, "500x500").replace(/^http:\/\//, "https://");
}

export function mapJioSaavnSong(raw) {
  if (!raw?.id || !raw?.title) return null;
  const info = raw.more_info;
  const artists = (info?.artistMap?.primary_artists ?? [])
    .map((a) => a.name ?? "")
    .filter(Boolean)
    .join(", ");
  const seconds = Number(info?.duration);
  return {
    id: `${ID_PREFIX}${raw.id}`,
    title: decodeEntities(raw.title),
    artist: decodeEntities(artists || raw.subtitle || ""),
    thumb: thumbOf(raw.image),
    album: info?.album ? decodeEntities(info.album) : null,
    artistId: null,
    albumId: null,
    duration: Number.isFinite(seconds) ? seconds : 0,
    explicit: raw.explicit_content === "1",
    isVideo: false,
    source: "jiosaavn",
  };
}

async function jioSaavnCall(params) {
  const url = new URL(API_URL);
  const query = { _format: "json", _marker: "0", api_version: "4", ctx: "android", ...params };
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  const response = await fetch(url.href, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`JioSaavn HTTP ${response.status}`);
  return response.json();
}

export async function searchJioSaavnSongs(query, limit = 10) {
  const q = query.trim();
  if (!q) return [];
  const body = await jioSaavnCall({ __call: "search.getResults", p: "1", n: String(limit), q });
  return (body.results ?? []).map(mapJioSaavnSong).filter(Boolean);
}

function songFromDetails(body, saavnId) {
  if (!body || typeof body !== "object") return null;
  const candidate = body[saavnId] ?? (Array.isArray(body.songs) ? body.songs[0] : undefined);
  return candidate && typeof candidate === "object" ? candidate : null;
}

function withRendition(url, kbps) {
  const match = RENDITION.exec(url);
  if (!match) return null;
  return url.replace(RENDITION, `_${kbps}.${match[2]}`);
}

async function probeAudio(url) {
  try {
    const response = await fetch(url, {
      headers: { Range: "bytes=0-1023" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    return response.status === 200 || response.status === 206;
  } catch {
    return false;
  }
}

export async function resolveJioSaavnStream(id, maxKbps) {
  const saavnId = id.slice(ID_PREFIX.length);
  const body = await jioSaavnCall({ __call: "song.getDetails", pids: saavnId });
  const song = songFromDetails(body, saavnId);
  const info = song?.more_info;
  const encrypted = info?.encrypted_media_url;
  const decrypted = encrypted ? decryptDesEcbBase64(encrypted, MEDIA_KEY) : "";
  if (!decrypted) throw new Error(`JioSaavn has no playable stream for ${saavnId}`);

  const wanted = maxKbps === undefined || maxKbps >= 256 ? 320 : maxKbps >= 128 ? 160 : 96;
  const supports320 = info?.["320kbps"] === "true";
  const ladder = [320, 160, 96].filter((k) => k <= wanted && (k !== 320 || supports320));
  for (const kbps of ladder) {
    const url = withRendition(decrypted, kbps);
    if (url && (await probeAudio(url))) {
      return { url, mime: "audio/mp4", lufs: null, kbps };
    }
  }
  const offered = RENDITION.exec(decrypted);
  return { url: decrypted, mime: "audio/mp4", lufs: null, kbps: offered ? Number(offered[1]) : undefined };
}
