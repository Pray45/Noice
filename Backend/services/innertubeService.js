// YouTube Music InnerTube catalog, browse, search, and stream resolution service for Noice
import { Innertube } from "youtubei.js";
import { isJioSaavnId, resolveJioSaavnStream, searchJioSaavnSongs } from "./jiosaavnService.js";

const DEFAULT_MARKET = { location: "US", lang: "en" };
const MEDIA_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CLIENTS = ["VISIONOS", "ANDROID_VR", "IOS", "ANDROID", "WEB", "YTMUSIC", "TV"];
const PIPED_BASES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
];

const AUDIO_RANK = { 141: 6, 251: 5, 140: 4, 250: 3, 249: 2, 139: 1 };
const PROBE_TIMEOUT_MS = 6_000;
const PIPED_TIMEOUT_MS = 10_000;
const DEFAULT_TTL_MS = 10 * 60 * 1000;
const MAX_TTL_MS = 6 * 60 * 60 * 1000;
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;
const EXPIRE_PARAM = /[?&/]expire[=/](\d{9,11})/;

const SEARCH_FILTER_PARAMS = {
  all: null,
  songs: "EgWKAQIIAWoKEAkQChAFEAMQBA==",
  videos: "EgWKAQIQAWoKEAkQChAFEAMQBA==",
  albums: "EgWKAQIYAWoKEAkQChAFEAMQBA==",
  artists: "EgWKAQIgAWoKEAkQChAFEAMQBA==",
  playlists: "EgWKAQIoAWoKEAkQChAFEAMQBA==",
};

const DURATION = /^\d+(?::\d{2}){1,2}$/;
const BULLET = "•";
const SEPARATOR = "•";
const YEAR = /^\d{4}$/;
const TYPE_WORDS = new Set(["song", "video", "episode", "album", "single", "ep", "artist", "playlist"]);
const TALLY = /[\d.,]+\s*[KMB]?\s+(plays|views|likes|songs|tracks|subscribers|hours?|minutes?|seconds?)\b.*/i;
const RELEASE_TYPES = new Set(["album", "single", "ep"]);
const RELEASE_KINDS = { album: "Album", single: "Single", ep: "EP", compilation: "Compilation" };
const PLAYLIST_ID = /^(VL|PL|OLAK5uy)/;
const MUSIC_VIDEO_TYPES = {
  MUSIC_VIDEO_TYPE_ATV: "song",
  MUSIC_VIDEO_TYPE_UGC: "upload",
};

const sessions = new Map();
const streamCache = new Map();

function ytFetch(input, init) {
  const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(urlStr);
  if (!url.hostname.endsWith("youtube.com")) return fetch(input, init);
  const headers = new Headers(input instanceof Request ? input.headers : undefined);
  new Headers(init?.headers).forEach((v, k) => headers.set(k, v));
  headers.set("origin", url.origin);
  return fetch(input, { ...init, headers });
}

export async function getSession(market = DEFAULT_MARKET, withPlayer = false) {
  const key = `${market.location}:${market.lang}:${withPlayer ? "p" : "n"}`;
  if (!sessions.has(key)) {
    const promise = Innertube.create({
      retrieve_player: withPlayer,
      enable_session_cache: false,
      location: market.location,
      lang: market.lang,
      fetch: ytFetch,
    }).catch((err) => {
      sessions.delete(key);
      throw err;
    });
    sessions.set(key, promise);
  }
  return sessions.get(key);
}

// Shared response parsing helpers for Noice catalog adapters
function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function asArray(v) {
  return Array.isArray(v) ? v : [];
}
function at(v, ...path) {
  let cur = v;
  for (const k of path) {
    if (!isRecord(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
}
function text(v) {
  const simple = at(v, "simpleText");
  if (typeof simple === "string") return simple;
  return asArray(at(v, "runs"))
    .map((r) => String(at(r, "text") ?? ""))
    .join("");
}
function collect(root, key) {
  const found = [];
  const visit = (node) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isRecord(node)) return;
    for (const [name, child] of Object.entries(node)) {
      if (name === key && isRecord(child)) found.push(child);
      visit(child);
    }
  };
  visit(root);
  return found;
}
function parseDuration(value) {
  if (!DURATION.test(value)) return 0;
  return value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}
function upgradeArtwork(input, target = 544) {
  const url = String(input || "").trim();
  if (!url || !/^https?:\/\//i.test(url)) return "";
  return url
    .replace(/^http:\/\//i, "https://")
    .replace(/150x150|50x50/g, `${target}x${target}`)
    .replace(/=s\d+/g, `=s${target}`)
    .replace(/=w\d+(-c)?-h\d+/g, `=w${target}$1-h${target}`)
    .replace(/\/w\d+(-c)?-h\d+((?:-[a-z0-9]+)*)\//, `/w${target}$1-h${target}$2/`);
}
function thumbOf(node) {
  const thumbs = asArray(at(collect(node, "musicThumbnailRenderer")[0], "thumbnail", "thumbnails"));
  const last = thumbs.at(-1);
  const url = at(last, "url");
  const w = at(last, "width");
  const h = at(last, "height");
  const ratio = typeof w === "number" && typeof h === "number" && h > 0 ? w / h : null;
  return {
    url: typeof url === "string" ? upgradeArtwork(url) || null : null,
    square: ratio === null || (ratio >= 0.85 && ratio <= 1.15),
  };
}
function deepThumbOf(node) {
  const thumbs = collect(node, "thumbnails");
  const arr = asArray(thumbs.at(-1)?.thumbnails || at(node, "thumbnails") || []);
  const url = at(arr.at(-1), "url");
  if (typeof url === "string") return upgradeArtwork(url) || null;
  const rendererThumb = thumbOf(node).url;
  return rendererThumb;
}
function radioVideoType(row) {
  const musicType = at(
    row,
    "navigationEndpoint",
    "watchEndpoint",
    "watchEndpointMusicSupportedConfigs",
    "watchEndpointMusicConfig",
    "musicVideoType"
  );
  if (typeof musicType === "string") return MUSIC_VIDEO_TYPES[musicType] ?? "video";
  return thumbOf(row).square ? "song" : "video";
}
function hasValue(node, value) {
  if (node === value) return true;
  if (Array.isArray(node)) return node.some((c) => hasValue(c, value));
  if (isRecord(node)) return Object.values(node).some((c) => hasValue(c, value));
  return false;
}
function segmentsOf(value) {
  return String(value || "")
    .split(SEPARATOR)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ==================== HOME FEED ====================
function artistFromSubtitle(subtitle) {
  const seg = subtitle
    .split(/\s*•\s*/)
    .map((p) => p.trim())
    .find((p) => p.length > 0 && !TYPE_WORDS.has(p.toLowerCase()));
  return seg ?? "";
}

function homeCardOf(entry) {
  const two = at(entry, "musicTwoRowItemRenderer");
  if (isRecord(two)) return { renderer: two, title: text(two.title).trim(), subtitle: text(two.subtitle).trim() };
  const row = at(entry, "musicResponsiveListItemRenderer");
  if (!isRecord(row)) return null;
  const cols = asArray(row.flexColumns).map((c) => at(c, "musicResponsiveListItemFlexColumnRenderer"));
  return { renderer: row, title: text(at(cols[0], "text")).trim(), subtitle: text(at(cols[1], "text")).trim() };
}

function homeItemOf({ renderer, title, subtitle }) {
  if (!title) return null;
  const endpoint = renderer.navigationEndpoint;
  const thumb = thumbOf(renderer).url;
  const browseId = at(endpoint, "browseEndpoint", "browseId");
  if (typeof browseId === "string") {
    const pageType = at(
      endpoint,
      "browseEndpoint",
      "browseEndpointContextSupportedConfigs",
      "browseEndpointContextMusicConfig",
      "pageType"
    );
    if (pageType === "MUSIC_PAGE_TYPE_ALBUM" || browseId.startsWith("MPRE")) {
      return { kind: "album", id: browseId, title, artist: artistFromSubtitle(subtitle), thumb };
    }
    if (pageType === "MUSIC_PAGE_TYPE_ARTIST" || pageType === "MUSIC_PAGE_TYPE_USER_CHANNEL" || browseId.startsWith("UC")) {
      return { kind: "artist", id: browseId, name: title, thumb };
    }
    if (pageType === "MUSIC_PAGE_TYPE_PLAYLIST" || browseId.startsWith("VL") || browseId.startsWith("RD")) {
      return { kind: "playlist", id: browseId, title, subtitle, thumb };
    }
    return null;
  }
  const videoId = at(renderer, "playlistItemData", "videoId") ?? at(endpoint, "watchEndpoint", "videoId");
  if (typeof videoId !== "string") return null;
  return {
    kind: "track",
    track: {
      id: videoId,
      title,
      artist: artistFromSubtitle(subtitle),
      thumb,
      duration: 0,
      source: "youtube",
    },
  };
}

function parseHomeShelves(data) {
  const shelves = [];
  for (const shelf of collect(data, "musicCarouselShelfRenderer")) {
    const title = text(at(shelf, "header", "musicCarouselShelfBasicHeaderRenderer", "title")).trim();
    const items = asArray(shelf.contents)
      .map(homeCardOf)
      .flatMap((c) => {
        const item = c ? homeItemOf(c) : null;
        return item ? [item] : [];
      })
      .slice(0, 24);
    if (items.length >= 2) shelves.push({ title: title || "For you", items });
  }
  return shelves;
}

function continuationOf(data) {
  const tokens = [
    ...collect(data, "nextContinuationData").map((n) => at(n, "continuation")),
    ...collect(data, "continuationCommand").map((c) => at(c, "token")),
  ];
  return tokens.find((v) => typeof v === "string") ?? null;
}

export async function getHomeFeed(market = DEFAULT_MARKET, continuation) {
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", {
    ...(continuation ? { continuation } : { browseId: "FEmusic_home" }),
    client: "YTMUSIC",
  });
  let shelves = parseHomeShelves(res.data);
  let next = continuationOf(res.data);
  if (!continuation && shelves.length < 4 && next) {
    for (let i = 0; i < 2 && next; i++) {
      const more = await innertube.actions.execute("/browse", { continuation: next, client: "YTMUSIC" }).catch(() => null);
      if (!more) break;
      shelves.push(...parseHomeShelves(more.data));
      next = continuationOf(more.data);
    }
  }
  return { shelves, continuation: next };
}

// ==================== SEARCH ====================
function columnsOf(row) {
  return asArray(row.flexColumns)
    .map((c) => at(c, "musicResponsiveListItemFlexColumnRenderer"))
    .filter(isRecord);
}

function credits(columns) {
  let artist = null;
  let album = null;
  for (const col of columns) {
    for (const run of asArray(at(col, "text", "runs"))) {
      const ep = at(run, "navigationEndpoint", "browseEndpoint");
      const id = at(ep, "browseId");
      if (typeof id !== "string") continue;
      const pt = at(ep, "browseEndpointContextSupportedConfigs", "browseEndpointContextMusicConfig", "pageType");
      const name = String(at(run, "text") ?? "");
      if (!artist && (pt === "MUSIC_PAGE_TYPE_ARTIST" || pt === "MUSIC_PAGE_TYPE_USER_CHANNEL")) artist = { id, name };
      if (!album && pt === "MUSIC_PAGE_TYPE_ALBUM") album = { id, name };
    }
  }
  return { artist, album };
}

function trackFromRow(row) {
  const watch = collect(row, "watchEndpoint")[0];
  const videoId = at(row, "playlistItemData", "videoId") ?? at(watch, "videoId");
  if (typeof videoId !== "string") return null;
  const cols = columnsOf(row);
  const title = text(cols[0]?.text).trim();
  if (!title) return null;
  const segments = segmentsOf(text(cols[1]?.text));
  const fixed = asArray(row.fixedColumns).map((c) => text(at(c, "musicResponsiveListItemFixedColumnRenderer", "text")).trim());
  const overlay = text(at(collect(row, "thumbnailOverlayTimeStatusRenderer")[0], "text")).trim();
  const length = text(row.lengthText).trim();
  const durationText = [segments.at(-1) ?? "", ...fixed, overlay, length].find((v) => DURATION.test(v));
  const first = segments[0]?.toLowerCase();
  const rowType = first && TYPE_WORDS.has(first) ? first : null;
  const artistSeg = segments.find(
    (s) => s !== durationText && !TYPE_WORDS.has(s.toLowerCase()) && !TALLY.test(s)
  );
  const found = credits(cols);
  const thumb = thumbOf(row);
  const musicType = at(watch, "watchEndpointMusicSupportedConfigs", "watchEndpointMusicConfig", "musicVideoType");
  const isVideo =
    musicType === "MUSIC_VIDEO_TYPE_ATV"
      ? false
      : musicType === "MUSIC_VIDEO_TYPE_OMV" || musicType === "MUSIC_VIDEO_TYPE_UGC"
      ? true
      : rowType === "video" || (rowType !== "song" && !thumb.square);

  return {
    id: videoId,
    title,
    artist: artistSeg ?? found.artist?.name ?? "",
    artistId: found.artist?.id ?? null,
    album: found.album?.name ?? null,
    albumId: found.album?.id ?? null,
    thumb: thumb.url,
    duration: durationText ? parseDuration(durationText) : 0,
    explicit: hasValue(row, "MUSIC_EXPLICIT_BADGE"),
    isVideo,
    source: "youtube",
  };
}

function browseFromRow(row) {
  const cols = columnsOf(row);
  const title = text(cols[0]?.text).trim();
  if (!title) return null;
  const ep = [
    ...asArray(at(cols[0], "text", "runs")).map((r) => at(r, "navigationEndpoint", "browseEndpoint")),
    at(row, "navigationEndpoint", "browseEndpoint"),
  ].find((c) => typeof at(c, "browseId") === "string");
  const browseId = at(ep, "browseId");
  if (typeof browseId !== "string") return null;
  const pt = at(ep, "browseEndpointContextSupportedConfigs", "browseEndpointContextMusicConfig", "pageType");
  const map = {
    MUSIC_PAGE_TYPE_ARTIST: "artist",
    MUSIC_PAGE_TYPE_USER_CHANNEL: "artist",
    MUSIC_PAGE_TYPE_ALBUM: "album",
    MUSIC_PAGE_TYPE_PLAYLIST: "playlist",
  };
  const type = (typeof pt === "string" && map[pt]) || (browseId.startsWith("UC") ? "artist" : browseId.startsWith("MPRE") ? "album" : "playlist");
  return {
    type,
    browseId,
    title,
    subtitle: text(cols[1]?.text).trim(),
    thumb: thumbOf(row).url,
  };
}

function parseSearchPage(data, allowVideos = false) {
  const rows = [];
  const seen = new Set();

  for (const shelf of collect(data, "musicCardShelfRenderer")) {
    const watch = collect(shelf, "watchEndpoint")[0];
    const vid = at(watch, "videoId");
    const browseEp = at(shelf, "title", "runs", 0, "navigationEndpoint", "browseEndpoint") ?? at(shelf, "onTap", "browseEndpoint");
    const bid = at(browseEp, "browseId");
    const title = text(shelf.title).trim();
    const subtitle = text(shelf.subtitle).trim();
    const thumb = thumbOf(shelf).url;
    if (typeof vid === "string" && title) {
      const song = {
        id: vid,
        title,
        artist: artistFromSubtitle(subtitle),
        artistId: null,
        album: null,
        albumId: null,
        thumb,
        duration: 0,
        explicit: hasValue(shelf, "MUSIC_EXPLICIT_BADGE"),
        isVideo: false,
        source: "youtube",
      };
      if (!seen.has(`t:${vid}`)) {
        seen.add(`t:${vid}`);
        rows.push({ kind: "top", song });
      }
    } else if (typeof bid === "string" && title) {
      const pt = at(browseEp, "browseEndpointContextSupportedConfigs", "browseEndpointContextMusicConfig", "pageType");
      const type = pt === "MUSIC_PAGE_TYPE_ARTIST" || bid.startsWith("UC") ? "artist" : bid.startsWith("MPRE") ? "album" : "playlist";
      rows.push({ kind: "browse", item: { type, browseId: bid, title, subtitle, thumb }, top: true });
    }
  }

  for (const renderer of collect(data, "musicResponsiveListItemRenderer")) {
    const track = trackFromRow(renderer);
    if (track && (allowVideos || !track.isVideo)) {
      if (!seen.has(`t:${track.id}`)) {
        seen.add(`t:${track.id}`);
        rows.push({ kind: "track", track });
      }
      continue;
    }
    const browse = browseFromRow(renderer);
    if (browse && !seen.has(`b:${browse.browseId}`)) {
      seen.add(`b:${browse.browseId}`);
      rows.push({ kind: "browse", item: browse });
    }
  }

  return { rows, continuation: continuationOf(data) };
}

export async function searchMusic(query, filter = "all", continuation = null, market = DEFAULT_MARKET) {
  const q = String(query || "").trim();
  if (!q && !continuation) return { rows: [], continuation: null, jiosaavn: [] };
  const innertube = await getSession(market);
  const params = SEARCH_FILTER_PARAMS[filter] ?? null;
  const payload = continuation
    ? { continuation, client: "YTMUSIC" }
    : { query: q, ...(params ? { params } : {}), client: "YTMUSIC" };

  const [ytRes, saavnSongs] = await Promise.all([
    innertube.actions.execute("/search", payload).catch(() => null),
    !continuation && (filter === "all" || filter === "songs")
      ? searchJioSaavnSongs(q, 8).catch(() => [])
      : Promise.resolve([]),
  ]);

  const page = ytRes ? parseSearchPage(ytRes.data, filter === "all" || filter === "videos") : { rows: [], continuation: null };
  return { ...page, jiosaavn: saavnSongs };
}

export async function getSearchSuggestions(query, market = DEFAULT_MARKET) {
  const q = String(query || "").trim();
  if (!q) return [];
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/music/get_search_suggestions", { input: q, client: "YTMUSIC" });
  const suggestions = [];
  for (const r of collect(res.data, "searchSuggestionRenderer")) {
    const t = text(r.suggestion).trim();
    if (t) suggestions.push({ kind: "completion", text: t });
  }
  for (const r of collect(res.data, "musicResponsiveListItemRenderer")) {
    const tr = trackFromRow(r);
    if (tr) suggestions.push({ kind: "track", track: tr });
    else {
      const br = browseFromRow(r);
      if (br) suggestions.push({ kind: "browse", item: br });
    }
  }
  return suggestions.slice(0, 12);
}

// ==================== CHARTS & NEW RELEASES ====================
export async function getCharts(market = DEFAULT_MARKET) {
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", {
    browseId: "FEmusic_charts",
    params: "ggMGCgQIgAQ%3D",
    client: "YTMUSIC",
  });
  const shelves = [];
  for (const shelf of [...collect(res.data, "musicCarouselShelfRenderer"), ...collect(res.data, "musicShelfRenderer")]) {
    const title =
      text(at(shelf, "header", "musicCarouselShelfBasicHeaderRenderer", "title")).trim() ||
      text(shelf.title).trim() ||
      "Top Charts";
    const songs = [];
    const albums = [];
    for (const entry of asArray(shelf.contents)) {
      const two = at(entry, "musicTwoRowItemRenderer");
      if (isRecord(two)) {
        const id = at(two, "navigationEndpoint", "browseEndpoint", "browseId");
        const t = text(two.title).trim();
        if (typeof id === "string" && t) {
          albums.push({
            id,
            title: t,
            artist: artistFromSubtitle(text(two.subtitle)),
            thumb: thumbOf(two).url,
          });
        }
        continue;
      }
      const list = at(entry, "musicResponsiveListItemRenderer");
      if (isRecord(list)) {
        const song = trackFromRow(list);
        if (song) songs.push(song);
      }
    }
    if (songs.length > 0 || albums.length > 0) shelves.push({ title, songs, albums });
  }
  return { shelves };
}

export async function getNewReleases(market = DEFAULT_MARKET) {
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", {
    browseId: "FEmusic_new_releases",
    client: "YTMUSIC",
  });
  return { shelves: parseHomeShelves(res.data) };
}

// ==================== BROWSE: ALBUM / ARTIST / PLAYLIST ====================
function headerOf(data, names) {
  const tab = asArray(at(data, "contents", "twoColumnBrowseResultsRenderer", "tabs")).at(0);
  const contents = asArray(at(tab, "tabRenderer", "content", "sectionListRenderer", "contents"));
  for (const node of [at(data, "header"), ...contents]) {
    for (const name of names) {
      const found = at(node, name);
      if (isRecord(found)) return found;
      const editable = at(node, "musicEditablePlaylistDetailHeaderRenderer", "header", name);
      if (isRecord(editable)) return editable;
    }
  }
  return null;
}

export async function getAlbumPage(albumId, market = DEFAULT_MARKET) {
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", { browseId: albumId, client: "YTMUSIC" });
  const data = res.data;
  const header = headerOf(data, ["musicResponsiveHeaderRenderer", "musicDetailHeaderRenderer"]);
  const tracks = collect(data, "musicResponsiveListItemRenderer").map(trackFromRow).filter(Boolean);
  const thumb = thumbOf(header).url || tracks[0]?.thumb || null;
  const segments = segmentsOf(text(at(header, "subtitle")));
  const releaseType = segments.find((s) => RELEASE_TYPES.has(s.toLowerCase())) || "Album";
  const year = [...segments].reverse().find((s) => YEAR.test(s)) ?? null;
  const artistSeg = segments.find((s) => s.toLowerCase() !== releaseType.toLowerCase() && !YEAR.test(s));
  const title = text(at(header, "title")).trim() || tracks[0]?.album || "Album";
  const artistId =
    asArray(at(header, "subtitle", "runs"))
      .map((r) => at(r, "navigationEndpoint", "browseEndpoint", "browseId"))
      .find((id) => typeof id === "string" && id.startsWith("UC")) ??
    tracks[0]?.artistId ??
    null;

  return {
    album: {
      id: albumId,
      title,
      artist: artistSeg ?? tracks[0]?.artist ?? "",
      artistId,
      year,
      releaseType,
      thumb,
      description: text(at(collect(data, "musicDescriptionShelfRenderer")[0], "description")).trim() || null,
    },
    tracks: tracks.map((t) => ({ ...t, thumb: t.thumb || thumb, album: t.album || title })),
  };
}

export async function getArtistPage(artistId, market = DEFAULT_MARKET) {
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", { browseId: artistId, client: "YTMUSIC" });
  const data = res.data;
  const header = headerOf(data, ["musicImmersiveHeaderRenderer", "musicVisualHeaderRenderer"]);
  const name = text(at(header, "title")).trim() || "Artist";
  const thumb = thumbOf(header).url;
  const songs = collect(data, "musicResponsiveListItemRenderer")
    .map(trackFromRow)
    .filter(Boolean)
    .map((s) => ({ ...s, artist: s.artist || name, artistId: s.artistId || artistId }));
  const shelves = parseHomeShelves(data);
  const description =
    text(at(collect(data, "musicDescriptionShelfRenderer")[0], "description")).trim() ||
    text(at(header, "description")).trim() ||
    null;
  const monthlyListeners = text(at(header, "monthlyListenerCount")).trim() || null;
  const subscriberCount =
    text(at(header, "subscriptionButton2", "subscribeButtonRenderer", "subscriberCountWithSubscribeText")).trim() ||
    text(at(header, "subscriptionButton", "subscribeButtonRenderer", "longSubscriberCountText")).trim() ||
    null;

  return {
    artist: { id: artistId, name, thumb },
    description,
    subscriberCount,
    monthlyListeners,
    songs,
    shelves,
  };
}

export async function getPlaylistPage(playlistId, market = DEFAULT_MARKET) {
  const browseId = playlistId.startsWith("VL") ? playlistId : `VL${playlistId}`;
  const innertube = await getSession(market);
  const res = await innertube.actions.execute("/browse", { browseId, client: "YTMUSIC" });
  const data = res.data;
  const header = headerOf(data, ["musicResponsiveHeaderRenderer", "musicDetailHeaderRenderer"]);
  const tracks = collect(data, "musicResponsiveListItemRenderer").map(trackFromRow).filter(Boolean);
  const thumb = thumbOf(header).url || tracks[0]?.thumb || null;
  return {
    id: playlistId,
    title: text(at(header, "title")).trim() || "Playlist",
    credit: text(at(header, "subtitle")).trim(),
    thumb,
    tracks: tracks.map((t) => ({ ...t, thumb: t.thumb || thumb })),
  };
}

// ==================== RADIO / AUTOPLAY ====================
export async function getRadio(videoId, continuation, market = DEFAULT_MARKET) {
  const innertube = await getSession(market);
  const body = {
    videoId,
    playlistId: `RDAMVM${videoId}`,
    enablePersistentPlaylistPanel: true,
    tunerSettingValue: "AUTOMIX_SETTING_NORMAL",
    watchEndpointMusicSupportedConfigs: {
      watchEndpointMusicConfig: { hasPersistentPlaylistPanel: true, musicVideoType: "MUSIC_VIDEO_TYPE_ATV" },
    },
    ...(continuation ? { continuation } : {}),
    client: "YTMUSIC",
  };
  const res = await innertube.actions.execute("/next", body);
  const panel = collect(res.data, "playlistPanelContinuation")[0] ?? collect(res.data, "playlistPanelRenderer")[0];
  if (!panel) return { items: [], continuation: null };
  const items = [];
  for (const entry of asArray(panel.contents)) {
    const wrapper = at(entry, "playlistPanelVideoWrapperRenderer");
    const row = isRecord(wrapper)
      ? at(wrapper, "primaryRenderer", "playlistPanelVideoRenderer")
      : at(entry, "playlistPanelVideoRenderer");
    if (!isRecord(row) || at(row, "unplayableText")) continue;
    const vid = at(row, "videoId") ?? at(row, "navigationEndpoint", "watchEndpoint", "videoId");
    if (typeof vid !== "string" || vid === videoId || row.selected === true) continue;
    const runs = asArray(at(row, "longBylineText", "runs"));
    const bIdx = runs.findIndex((r) => String(at(r, "text") ?? "").trim() === BULLET);
    const credit = bIdx < 0 ? runs : runs.slice(0, bIdx);
    const artist = credit.map((r) => String(at(r, "text") ?? "")).join("").trim();
    const artistId = credit.map((r) => at(r, "navigationEndpoint", "browseEndpoint", "browseId")).find((id) => typeof id === "string") ?? null;
    const thumb = upgradeArtwork(at(asArray(at(row, "thumbnail", "thumbnails")).at(-1), "url")) || null;
    items.push({
      id: vid,
      title: text(row.title),
      artist,
      artistId,
      thumb,
      duration: parseDuration(text(row.lengthText)),
      source: "youtube",
    });
  }
  const tok = asArray(panel.continuations)[0];
  const next = at(tok, "nextRadioContinuationData", "continuation") ?? at(tok, "nextContinuationData", "continuation");
  return { items, continuation: typeof next === "string" ? next : null };
}

// ==================== STREAM RESOLUTION ====================
function streamTtlMs(url) {
  const expire = EXPIRE_PARAM.exec(url)?.[1];
  if (!expire) return DEFAULT_TTL_MS;
  return Math.min(MAX_TTL_MS, Math.max(0, Number(expire) * 1000 - Date.now() - EXPIRY_MARGIN_MS));
}

async function probeUrl(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": MEDIA_USER_AGENT, Range: "bytes=0-4095" },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    await res.body?.cancel();
    if (res.status !== 200 && res.status !== 206) return false;
    // Verify requests past 1 MiB are not gated by CDN (e.g. missing PO token on IOS)
    const cr = res.headers.get("content-range") || "";
    const totalMatch = /\/(\d+)$/.exec(cr);
    if (totalMatch && Number(totalMatch[1]) > 1_100_000) {
      const res2 = await fetch(url, {
        headers: { "User-Agent": MEDIA_USER_AGENT, Range: "bytes=1048576-1052671" },
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }).catch(() => null);
      await res2?.body?.cancel();
      if (!res2 || (res2.status !== 200 && res2.status !== 206)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function pickAudio(streaming, player, maxKbps, mp4Only) {
  if (!streaming) return null;
  const isAudioOnly = (f) => f.has_audio && !f.has_video;
  let candidates = (streaming.adaptive_formats || []).filter(isAudioOnly);
  if (candidates.length === 0) candidates = (streaming.formats || []).filter(isAudioOnly);
  if (candidates.length === 0) {
    return typeof streaming.url === "string"
      ? { url: streaming.url, mime: streaming.mime_type ?? "audio/mp4", lufs: null }
      : null;
  }
  const plain = candidates.filter((f) => !f.is_drc && f.is_original !== false);
  if (plain.length > 0) candidates = plain;
  candidates = [...candidates].sort(
    (a, b) => (AUDIO_RANK[b.itag] ?? 0) * 1e9 + (b.bitrate ?? 0) - ((AUDIO_RANK[a.itag] ?? 0) * 1e9 + (a.bitrate ?? 0))
  );
  if (maxKbps) {
    const within = candidates.filter((f) => ((f.average_bitrate ?? f.bitrate ?? 0) / 1000) <= maxKbps * 1.1);
    if (within.length > 0) candidates = within;
  }
  if (mp4Only) {
    const mp4 = candidates.filter((f) => f.mime_type?.includes("mp4"));
    if (mp4.length > 0) candidates = mp4;
  }
  for (const f of candidates) {
    let url = typeof f.url === "string" ? f.url : null;
    if (!url && typeof f.decipher === "function" && player) {
      try {
        url = await f.decipher(player);
      } catch {
        url = null;
      }
    }
    if (!url) continue;
    return {
      url,
      mime: f.mime_type ?? "audio/mp4",
      itag: f.itag,
      kbps: Math.round((f.average_bitrate ?? f.bitrate ?? 0) / 1000) || undefined,
      clen: f.content_length,
    };
  }
  return null;
}

async function resolveViaPiped(videoId) {
  for (const base of PIPED_BASES) {
    try {
      const res = await fetch(`${base}/streams/${videoId}`, {
        headers: { "User-Agent": MEDIA_USER_AGENT },
        signal: AbortSignal.timeout(PIPED_TIMEOUT_MS),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const streams = (data.audioStreams ?? []).filter((s) => typeof s.url === "string").sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
      const pick = streams.find((s) => /mp4|aac/i.test(s.mimeType ?? "")) ?? streams[0];
      if (pick && (await probeUrl(pick.url))) {
        return {
          url: pick.url,
          mime: pick.mimeType ?? "audio/mp4",
          kbps: Math.round((pick.bitrate ?? 0) / 1000) || undefined,
        };
      }
    } catch {
      // try next mirror
    }
  }
  throw new Error("No Piped mirror had a playable stream");
}

export async function resolveStreamUrl(id, { refresh = false, maxKbps, mp4Only = false } = {}) {
  const key = `${id}|${maxKbps ?? ""}|${mp4Only ? "mp4" : ""}`;
  const cached = streamCache.get(key);
  if (!refresh && cached && Date.now() < cached.expiresAt) return cached.value;

  if (isJioSaavnId(id)) {
    const stream = await resolveJioSaavnStream(id, maxKbps);
    streamCache.set(key, { value: stream, expiresAt: Date.now() + DEFAULT_TTL_MS });
    return stream;
  }

  const innertube = await getSession(DEFAULT_MARKET, true);
  for (const client of CLIENTS) {
    try {
      const info = await innertube.getBasicInfo(id, { client });
      const picked = await pickAudio(info.streaming_data, innertube.session.player, maxKbps, mp4Only);
      if (picked && (await probeUrl(picked.url))) {
        streamCache.set(key, { value: picked, expiresAt: Date.now() + streamTtlMs(picked.url) });
        return picked;
      }
    } catch {
      // try next client
    }
  }

  const piped = await resolveViaPiped(id);
  streamCache.set(key, { value: piped, expiresAt: Date.now() + DEFAULT_TTL_MS });
  return piped;
}
