# Project Context: Noice

## Project Overview
- **Author & Maintainer:** Pray (`praypatel45@gmail.com`, GitHub: `https://github.com/Pray45/Noice`)
- **Product Name:** Noice
- **Architecture:** Multi-platform music player and website by Pray (`@Pray45`), consisting of:
  1. **Backend (`Backend/`):** Node.js (ESM) + Express 5 + MongoDB/Mongoose + local disk song/cover storage (`Backend/storage/`) + optional Cloudinary. Provides catalog search/browse, stream resolution, lyrics fetching, and permanent server-side song storage.
  2. **Website & Web Player (`Noice/`):** React 19 + Vite 6 + Tailwind CSS 3.4 (`tailwind.config.js` + `src/styles/tokens.css`, `refinement.css`, `home.css`, `motion.css`) + Zustand + Motion + Phosphor Icons. Connects to Express via `src/webShim/tauri.ts` (`/api/music/proxy`, `/api/music/stream/:id`, `/api/music/store`, `/api/music/lyrics`), plus `WebsiteView` & `DownloadView`.
  3. **Windows Desktop App (`desktop/`):** Tauri v2 + Rust + React/TypeScript + Tailwind CSS. Native Windows desktop application (`Noice.exe`) with frameless chrome, SMTC media controls (`souvlaki`), tray icon, local library scanning, downloads, synced lyrics, and `"Store on Noice server"` backend integration.

---

## Song & Lyrics Sources
- **Primary Catalog & Streaming:** YouTube Music InnerTube API (`youtubei.js` v18.0.0) using `/browse` (`FEmusic_home`, `FEmusic_charts`, `FEmusic_new_releases`, albums `MPRE*`, artists `UC*`, playlists `VL*`/`PL*`), `/search`, `/music/get_search_suggestions`, and `/next` (`RDAMVM<videoId>` radio/autoplay).
- **Audio Stream Resolution:** Races InnerTube clients (`VISIONOS`, `ANDROID_VR`, `IOS`, `ANDROID`, `WEB`, `YTMUSIC`, `TV`), probes chunks past 1 MiB to bypass unauthenticated CDN gates, and falls back to Piped API mirrors (`pipedapi.kavin.rocks`, `pipedapi.adminforge.de`, `api.piped.private.coffee`). Bounded 1 MiB `Range` chunking is used for YouTube CDN downloads and browser streaming proxy.
- **Secondary Catalog & Streaming:** JioSaavn API (`https://www.jiosaavn.com/api.php`) with DES-ECB media URL decryption (key `38346591`) and `320`/`160`/`96` kbps stream probing.
- **Synced Lyrics:** Multi-provider cascade: `LRCLIB` (`/api/get`, `/api/search`) -> `LyricsPlus` (`lyricsplus.binimum.org/v2/lyrics/get`) -> `Genius` HTML scrape fallback, with MongoDB caching.

---

## Directory Map
- `Backend/`
  - `server.js` — Express server entry (port `4000`).
  - `models/song.model.js` — `Songmodel` schema (`externalId`, `source`, `name`, `artist`, `album`, `img`, `audio`, `durationSec`, `storedOffline`, `localAudioPath`, `localCoverPath`, `mime`, `kbps`, `playCount`, `lyrics`).
  - `models/history.model.js` — `HistoryModel` listening history schema.
  - `services/innertubeService.js` — YouTube Music InnerTube catalog, browse, radio, Piped fallback, and multi-client stream resolver.
  - `services/jiosaavnService.js` — JioSaavn search + DES-ECB stream decryption.
  - `services/lyricsService.js` — LRCLIB / LyricsPlus / Genius lyrics service.
  - `services/songStorageService.js` — Bounded-range chunked downloader saving audio to `Backend/storage/songs/` and covers to `Backend/storage/covers/` + MongoDB upsert.
  - `controllers/musicController.js` & `routes/musicRoutes.js` — `/api/music/*` catalog, Range-supporting stream proxy, stored song CRUD, lyrics, history, and `/api/music/proxy` CORS relay for browser InnerTube/JioSaavn/lyrics requests.
  - `controllers/songController.js` — Custom song upload (`/api/song/add`) with Cloudinary primary and local `Backend/storage/` fallback.
- `Noice/`
  - `vite.config.ts` — Aliases `@tauri-apps/*` to `src/webShim/tauri.ts` and proxies `/api` to `http://127.0.0.1:4000`.
  - `src/webShim/tauri.ts` — Browser shim for `invoke`, `fetch` (`/api/music/proxy`), `persist_read`/`persist_write` (`localStorage`), `lyrics_get` (`/api/music/lyrics`), `download_start` (`/api/music/store`), and `BroadcastChannel("noice-pip")` popup mini player (`pip_*`).
  - `src/App.tsx`, `src/styles/*`, `src/components/*`, `src/views/*`, `src/stores/*`, `src/lib/*` — Noice UI web player (`audio.ts` streams via `/api/music/stream/:id`, `desktopPlatform.ts` hides native caption buttons in browser), plus `src/views/WebsiteView.tsx` (`WebsiteView` & `DownloadView`).
- `desktop/`
  - Tauri v2 + Rust Windows desktop app (`com.noice.app`, `noice-desktop`, binary `Noice.exe`, plugin `tauri-plugin-noice-player`).
  - `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/main.rs`, `src-tauri/windows/hooks.nsi`.
  - `src-tauri/target/release/Noice.exe` — Compiled Windows release executable.
  - `src/lib/trackActions.ts` — Includes `"Store on Noice server"` calling `http://127.0.0.1:4000/api/music/store`.

---

## Commands & Verification
- **Backend:** `cd Backend; npm run dev` (starts on `http://localhost:4000`).
- **Web App:** `cd Noice; npm run dev` (starts on `http://localhost:5173`), `npm run build` (`vite build` verified passing).
- **Desktop App:** `cd desktop; pnpm dev` (Tauri dev on port `5174`), `pnpm build` (`tsc --noEmit && vite build` verified passing), `pnpm tauri build --bundles nsis` (`desktop/src-tauri/target/release/bundle/nsis/Noice_1.0.0_x64-setup.exe` and `Noice.exe`, exported under `export/`).
- **Icons:** Circular SVG logo (`src/assets/noice-logo.svg`, `public/noice-logo.svg`, plus web `Noice/public/logo.svg`) and rasterized `1024x1024` icon (`public/noice-logo.png`) used for `AppLogo`, `TopBar`, favicons, Android mipmaps, Windows `.ico`/`.png` icon sets (`pnpm icons`), and NSIS `installerIcon`/`uninstallerIcon` (`icons/icon.ico` in `tauri.conf.json`).
- **Layout Alignment:** `.app-main .app-view-content` uses `width: 100%; max-width: none; margin-inline: 0;` and `ViewTransition` uses `w-full min-w-0` so pages span full width left-to-right instead of shrink-wrapping/centering inside CSS grid.
- **Song Context Menus:** All song rows, feed tiles/cards/mixes/radios, quick tiles, featured hero, chart songs/albums, new releases, discography releases, and currently playing panels (`PlayerBar`, `RightRail`) wire `onContextMenu` / `openMenuFromKey` to `ContextMenu` (`trackMenuItems`, `browseMenuItems`, and `sourceMenuItems` in `playSource.ts`) in both `Noice/` and `desktop/`.
- **Stream Resolution & Proxy Chunking:** `resolveStream.ts` (`probeUrl`) probes both `bytes=0-4095` and (when >1 MiB) `bytes=1048576-1052671` to reject unauthenticated 1 MiB-gated clients (`IOS`, `ANDROID_VR`), while `desktop/src-tauri/src/stream.rs` (`play`) and `downloads.rs` (`transfer`) fetch upstream media in bounded 1 MiB (`1_048_576`) `Range` chunks so regional YouTube CDNs (`gl=IN`) do not return HTTP 403 on open-ended or full requests.
- **Resizable Sidebars & Combined Right Sidebar:** `useResizableWidth.ts` powers Spotify-style drag handles, double-click reset, and arrow-key resizing on both `Sidebar.tsx` (`200px–480px`, default `272px`, snap-collapse `<140px`, key `"noice.sidebarWidth"`) and `RightRail.tsx` (`240px–460px`, default `288px`, key `"noice.rightRailWidth"`) across `Noice/` and `desktop/`. `RightRail.tsx` combines the high-resolution `Now playing` hero (`upgradeArtwork(thumb, 1200)` matching full-screen `NowPlaying.tsx`) and `Queue | Recently played` tabs into one unified sidebar toggled open/closed by both the `PlayerBar` Queue button (`Q` / `toggleQueue` in `stores/ui.ts`) and the sidebar `Close` (`X`) button, alongside `Expand` and `Track options`. `TopBar`/`Sidebar`/filter search inputs place `MagnifyingGlass` (`z-[65]`/`z-10`) above opaque input surfaces alongside function-matched Phosphor icons (`SidebarSimple`, `MicrophoneStage`, `Devices`, `CloudArrowUp`, `Queue`, `MonitorPlay`, `Keyboard`, `Tray`, etc.).
- **Search Results Page:** `SearchView.tsx` combines compact pill filter tabs and scope switch into a single header toolbar, pairs a featured `TopBrowseCard`/`TopSongCard` beside the top 4 `Songs` in a responsive 2-column grid on desktop, and displays remaining browse sections (`Artists`, `Albums`, `Playlists`) in balanced cover grids.
- **Loading Skeletons:** `styles/motion.css` uses full-width `--sheen` sweep (`translateX(-100% -> 100%)`), and `BrowseSkeleton.tsx` (`BrowseSkeleton`, `TrackRowsSkeleton`, `CoverCardsSkeleton`) plus layout-matched skeletons in `HomeView`, `SearchView`, `ChartsView`, `NewReleasesView`, `DiscographyView`, and `HistoryView` mirror actual hero/row/grid layouts across `Noice/` and `desktop/`.
- **Accountless Local Experience:** Removed account, login, Google/YouTube sign-in & sync, Spotify OAuth connect, and Last.fm/ListenBrainz scrobble-connect UI flows across `Noice/` and `desktop/`. `SessionGate.tsx` and `App.tsx` boot directly without `startGoogleAuth()`/`startYtSync()`; `TopBar.tsx` and `PhoneProfileButton.tsx` open `Settings` directly (`GearSix`) instead of a profile/sign-in menu; `SettingsView.tsx` & `categories.tsx` default to `playback` without `account`/`scrobbling` tabs; `EraseDialog.tsx` & `en.ts` use local-only device erase/reset prompts; and `ImportPage.tsx` keeps link/text paste, file import, backup, and playlist export without OAuth connect rows.

---

## Known Issues and Decisions
- **Optional `mpv.exe` on Windows:** Desktop app uses `mpv.exe` from `desktop/src-tauri/resources/mpv/` if provided, and otherwise falls back automatically to WebView2 audio playback (`nativeAudioDeck.ts`).
