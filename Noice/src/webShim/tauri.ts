// Browser shim for @tauri-apps/* APIs so the exact desktop UI runs natively in any browser
// backed by the Noice Express + MongoDB server (/api/music/*).

export type InvokeArgs = Record<string, unknown>;
export type UnlistenFn = () => void;

const PERSIST_PREFIX = "noice:persist:";
const eventListeners = new Map<string, Set<(event: { payload: unknown }) => void>>();
const pipChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("noice-pip") : null;
let pipPopup: Window | null = null;

if (pipChannel) {
  pipChannel.onmessage = (event: MessageEvent<{ name?: string; payload?: unknown }>) => {
    const data = event.data;
    if (data?.name) emitLocal(data.name, data.payload);
  };
}

function emitLocal(name: string, payload: unknown) {
  const set = eventListeners.get(name);
  if (!set) return;
  for (const fn of set) fn({ payload });
}

export function isTauri(): boolean {
  return false;
}

export function convertFileSrc(path: string): string {
  return path;
}

export async function getVersion(): Promise<string> {
  return "1.0.0";
}

export async function onBackButtonPress(): Promise<UnlistenFn> {
  return () => {};
}

export async function listen<T = unknown>(
  event: string,
  handler: (event: { payload: T }) => void,
): Promise<UnlistenFn> {
  let set = eventListeners.get(event);
  if (!set) {
    set = new Set();
    eventListeners.set(event, set);
  }
  const wrapped = handler as (event: { payload: unknown }) => void;
  set.add(wrapped);
  return () => {
    set?.delete(wrapped);
  };
}

export async function addPluginListener<T = unknown>(
  _plugin: string,
  event: string,
  handler: (payload: T) => void,
): Promise<{ unregister: () => Promise<void> }> {
  const unsub = await listen<T>(event, (e) => handler(e.payload));
  return { unregister: async () => unsub() };
}

export function getCurrentWindow() {
  return {
    label: "main",
    show: async () => {},
    hide: async () => {},
    close: async () => {},
    minimize: async () => {},
    toggleMaximize: async () => {},
    setFullscreen: async (enabled: boolean) => {
      try {
        if (enabled && !document.fullscreenElement) await document.documentElement.requestFullscreen();
        else if (!enabled && document.fullscreenElement) await document.exitFullscreen();
      } catch {
        // ignore fullscreen permission error
      }
    },
    isMaximized: async () => false,
    isFullscreen: async () => Boolean(document.fullscreenElement),
    onResized: async (cb: () => void) => {
      window.addEventListener("resize", cb);
      return () => window.removeEventListener("resize", cb);
    },
    onDragDropEvent: async () => () => {},
  };
}

export function getCurrentWebview() {
  return {
    setZoom: async (zoom: number) => {
      document.documentElement.style.zoom = String(zoom);
    },
  };
}

export const Image = {
  fromBytes: async () => ({}),
};

export async function writeImage(): Promise<void> {}

export async function openUrl(url: string): Promise<void> {
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function register(): Promise<void> {}
export async function unregister(): Promise<void> {}
export async function unregisterAll(): Promise<void> {}
export async function isRegistered(): Promise<boolean> {
  return false;
}

// @tauri-apps/plugin-http replacement: routes external music-domain requests through /api/music/proxy
export async function fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const parsed = new URL(rawUrl, window.location.origin);
  if (parsed.origin === window.location.origin || parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") {
    return window.fetch(input, init);
  }

  const hdrs: Record<string, string> = {};
  if (input instanceof Request) {
    input.headers.forEach((v, k) => {
      hdrs[k] = v;
    });
  }
  if (init?.headers) {
    new Headers(init.headers).forEach((v, k) => {
      hdrs[k] = v;
    });
  }

  let bodyStr: string | undefined;
  if (typeof init?.body === "string") {
    bodyStr = init.body;
  } else if (init?.body instanceof URLSearchParams) {
    bodyStr = init.body.toString();
  }

  return window.fetch("/api/music/proxy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: parsed.href,
      method: init?.method || "GET",
      headers: hdrs,
      body: bodyStr,
    }),
    signal: init?.signal ?? undefined,
  });
}

export async function invoke<T = unknown>(command: string, args: InvokeArgs = {}): Promise<T> {
  switch (command) {
    case "persist_read": {
      const owner = String(args.owner || "guest");
      const name = String(args.name || "");
      const raw = localStorage.getItem(`${PERSIST_PREFIX}${owner}:${name}`);
      return (raw ? JSON.parse(raw) : null) as T;
    }
    case "persist_write": {
      const owner = String(args.owner || "guest");
      const name = String(args.name || "");
      localStorage.setItem(`${PERSIST_PREFIX}${owner}:${name}`, JSON.stringify(args.data ?? null));
      return true as T;
    }
    case "persist_corrupt_list":
      return [] as T;

    case "desktop_playback_available":
      return false as T;

    case "lyrics_get": {
      const meta = (args.meta || {}) as { id?: string; title?: string; artist?: string; duration?: number };
      const qs = new URLSearchParams({
        id: meta.id || "",
        title: meta.title || "",
        artist: meta.artist || "",
        duration: String(meta.duration || 0),
      });
      const res = await window.fetch(`/api/music/lyrics?${qs.toString()}`);
      if (!res.ok) return null as T;
      const data = await res.json();
      const lyr = data?.lyrics;
      if (!lyr) return null as T;
      return {
        synced: Array.isArray(lyr.synced) && lyr.synced.length > 0 ? lyr.synced : null,
        plain: lyr.plain || null,
        source: lyr.provider || "LRCLIB",
        wordSynced: false,
      } as T;
    }

    case "download_start": {
      const track = (args.track || {}) as {
        id: string;
        title: string;
        artist: string;
        album?: string;
        thumb?: string;
        duration?: number;
      };
      emitLocal("download:event", { type: "start", id: track.id });
      try {
        const res = await window.fetch("/api/music/store", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(track),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const song = json?.song;
        emitLocal("download:event", {
          type: "done",
          id: track.id,
          path: song?.audio || `/api/music/stream/${encodeURIComponent(track.id)}`,
        });
      } catch (err) {
        emitLocal("download:event", {
          type: "failed",
          id: track.id,
          reason: err instanceof Error ? err.message : String(err),
        });
      }
      return undefined as T;
    }

    case "download_queue":
      return [] as T;

    case "download_cancel":
      return false as T;

    case "path_exists":
      return (typeof args.path === "string" && args.path.startsWith("/api/")) as T;

    case "local_library_get":
      return { folders: [], scannedAt: 0, tracks: [], unplayable: [] } as T;

    case "local_library_opened":
      return [] as T;

    case "local_library_folder_statuses":
      return [] as T;

    case "google_account":
      return {
        mode: "guest",
        googleSub: null,
        name: null,
        email: null,
        pictureUrl: null,
        keyringAvailable: true,
        canSignIn: false,
      } as T;

    case "spotify_account":
      return { connected: false, available: false, name: null } as T;

    case "scrobble_status":
      return {
        lastfm: { available: false, connected: false, username: null, enabled: false, awaitingApproval: false, reconnect: false },
        listenbrainz: { available: false, connected: false, username: null, enabled: false, awaitingApproval: false, reconnect: false },
      } as T;

    case "discord_status":
      return { available: false, enabled: false, connected: false } as T;

    case "network_servers":
      return [] as T;

    case "updates_state":
      return {
        status: "current",
        current: "1.0.0",
        version: null,
        percent: null,
        error: null,
        errorFrom: null,
        route: "website",
      } as T;

    case "launch_take":
      return [] as T;

    case "guest_detect_marker":
      return true as T;

    case "crash_list":
      return [] as T;

    case "audio_output_devices":
      return { devices: [], activeId: "" } as T;

    case "pip_is_open":
      return Boolean(pipPopup && !pipPopup.closed) as T;

    case "pip_toggle": {
      if (pipPopup && !pipPopup.closed) {
        pipPopup.close();
        pipPopup = null;
        emitLocal("pip:open-changed", false);
        return false as T;
      }
      const opened = window.open(`${window.location.pathname}?window=pip`, "noice-pip", "popup,width=352,height=370");
      pipPopup = opened;
      if (opened) {
        const poll = window.setInterval(() => {
          if (!pipPopup || pipPopup.closed) {
            window.clearInterval(poll);
            pipPopup = null;
            emitLocal("pip:open-changed", false);
          }
        }, 500);
        emitLocal("pip:open-changed", true);
        return true as T;
      }
      return false as T;
    }

    case "pip_close": {
      if (new URLSearchParams(window.location.search).get("window") === "pip") {
        window.close();
      } else if (pipPopup && !pipPopup.closed) {
        pipPopup.close();
        pipPopup = null;
        emitLocal("pip:open-changed", false);
      }
      return undefined as T;
    }

    case "pip_show_main":
      window.opener?.focus?.();
      return undefined as T;

    case "pip_ready":
      pipChannel?.postMessage({ name: "pip:open-changed", payload: true });
      pipChannel?.postMessage({ name: "pip:need-state", payload: undefined });
      return undefined as T;

    case "pip_send_state":
      pipChannel?.postMessage({ name: "pip:state", payload: a.payload });
      return undefined as T;

    case "pip_send_command":
      pipChannel?.postMessage({ name: "pip:command", payload: a.payload });
      return undefined as T;

    case "pip_session_erased":
      pipChannel?.postMessage({ name: "session:erased", payload: undefined });
      return undefined as T;

    case "pip_minimize":
    case "pip_set_compact":
      return undefined as T;

    case "notification_state":
      return "granted" as T;

    case "window_intro_done":
    case "window_set_reduce_transparency":
    case "tray_set_playing":
    case "menu_set_playback_state":
    case "media_set_track":
    case "media_set_playing":
    case "media_set_position":
    case "media_clear":
    case "lyrics_reset":
      return undefined as T;

    default:
      return null as T;
  }
}
