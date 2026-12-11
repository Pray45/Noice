import { useState } from "react";
import {
  AndroidLogo,
  AppleLogo,
  CheckCircle,
  Desktop,
  DownloadSimple,
  LinuxLogo,
  Play,
  WindowsLogo,
} from "@phosphor-icons/react";
import { AppLogo } from "../components/AppLogo";
import { Icon } from "../components/Icon";
import { useNavigation } from "../stores/navigation";

const FEATURES = [
  {
    eyebrow: "Play",
    title: "Press play. Everything else stays out of the way.",
    body: "Search, press play and keep going. The queue is always one click away with shuffle, repeat, crossfade and endless Autoplay.",
  },
  {
    eyebrow: "Lyrics",
    title: "Lyrics that keep time with the song.",
    body: "Synced line by line from LRCLIB, LyricsPlus and Genius. Click any line to jump straight there or nudge timing when a song drifts.",
  },
  {
    eyebrow: "Offline & Server Storage",
    title: "Save it once. Play it anywhere.",
    body: "Store songs permanently on your Noice backend server & MongoDB, or download playlists directly on the Windows desktop app.",
  },
  {
    eyebrow: "Library",
    title: "Bring your playlists. Keep them in one place.",
    body: "Import from Spotify, Apple Music, YouTube, CSV, M3U8 or plain text. Noice matches each song cleanly into your library.",
  },
];

const FAQS = [
  {
    q: "Do I need an account?",
    a: "No. Noice works immediately with no ads and no mandatory sign-in. Your library stays on your device or syncs with your Noice server.",
  },
  {
    q: "Where do songs come from?",
    a: "Noice searches and streams from YouTube Music's public catalogue and JioSaavn through your Noice backend, and lets you store songs permanently on your server.",
  },
  {
    q: "Is there a Windows desktop app?",
    a: "Yes — Noice includes a native Windows desktop app built with Tauri + Rust, featuring media keys, system tray, local music folders and offline downloads.",
  },
];

export function WebsiteView() {
  const navigate = useNavigation((s) => s.navigate);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="max-w-5xl space-y-20 py-8 text-ink-1">
      {/* Hero */}
      <section className="mx-auto max-w-3xl space-y-6 pt-4 text-center">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-separator bg-wash px-4 py-1.5 text-meta font-medium text-ink-2">
          <AppLogo size={20} />
          <span>Noice 1.0 · Just the music</span>
        </div>

        <h1 className="font-display text-[42px] font-bold leading-[1.06] tracking-[-0.03em] sm:text-[56px]">
          Everything around the song. Nothing in the way.
        </h1>

        <p className="mx-auto max-w-xl text-[17px] leading-relaxed text-ink-2">
          Free music player with synced lyrics and offline downloads. For Windows, macOS, Linux and the web. No ads, no account required.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ name: "download" })}
            className="inline-flex items-center gap-2 rounded-[12px] bg-accent px-6 py-3 text-body font-semibold text-on-accent transition hover:opacity-90"
          >
            <Icon icon={DownloadSimple} size={18} />
            <span>Download Noice</span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: "home" })}
            className="inline-flex items-center gap-2 rounded-[12px] border border-separator bg-wash px-6 py-3 text-body font-semibold text-ink-1 transition hover:bg-hover"
          >
            <Icon icon={Play} size={16} />
            <span>Open Web Player</span>
          </button>
        </div>

        <p className="text-meta text-ink-3">
          Also on{" "}
          <button type="button" onClick={() => navigate({ name: "download" })} className="underline hover:text-ink-1">
            Windows
          </button>
          ,{" "}
          <button type="button" onClick={() => navigate({ name: "download" })} className="underline hover:text-ink-1">
            macOS
          </button>
          ,{" "}
          <button type="button" onClick={() => navigate({ name: "download" })} className="underline hover:text-ink-1">
            Linux
          </button>{" "}
          and{" "}
          <button type="button" onClick={() => navigate({ name: "download" })} className="underline hover:text-ink-1">
            Android
          </button>
          .
        </p>
      </section>

      {/* Live Preview Window */}
      <section className="rounded-[18px] border border-separator bg-base p-4 shadow-float sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-separator pb-3">
          <div className="flex items-center gap-2">
            <AppLogo size={22} />
            <span className="text-meta font-semibold text-ink-1">Noice</span>
          </div>
          <div className="rounded-full bg-wash px-4 py-1 text-caption text-ink-2">
            Search songs, artists, albums...
          </div>
          <span className="text-caption font-medium text-accent">v1.0.0</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[12px] border border-separator/70 bg-surface p-5 space-y-2">
            <p className="text-caption font-semibold uppercase tracking-wider text-accent">Discover</p>
            <h3 className="text-card-title text-ink-1">Home picks, Charts & Daylist</h3>
            <p className="text-meta text-ink-2">
              Quick tiles, personalised shelves and a Daylist that shifts every 4 hours.
            </p>
          </div>
          <div className="rounded-[12px] border border-separator/70 bg-surface p-5 space-y-2">
            <p className="text-caption font-semibold uppercase tracking-wider text-accent">Now Playing</p>
            <h3 className="text-card-title text-ink-1">Built around the cover</h3>
            <p className="text-meta text-ink-2">
              Ambient colours extracted from album art, live synced lyrics and queue right beside it.
            </p>
          </div>
          <div className="rounded-[12px] border border-separator/70 bg-surface p-5 space-y-2">
            <p className="text-caption font-semibold uppercase tracking-wider text-accent">Storage</p>
            <h3 className="text-card-title text-ink-1">Save songs to Noice Backend</h3>
            <p className="text-meta text-ink-2">
              Download and store audio + metadata + lyrics permanently in MongoDB and server storage.
            </p>
          </div>
        </div>
      </section>

      {/* Feature Sections */}
      <section className="grid gap-5 md:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-[14px] border border-separator bg-wash/40 p-6 space-y-2.5">
            <p className="text-caption font-semibold uppercase tracking-wider text-accent">{f.eyebrow}</p>
            <h2 className="text-section font-semibold text-ink-1">{f.title}</h2>
            <p className="text-body leading-relaxed text-ink-2">{f.body}</p>
          </div>
        ))}
      </section>

      {/* FAQ */}
      <section className="space-y-4">
        <h2 className="text-section font-semibold text-ink-1">FAQ</h2>
        <div className="divide-y divide-separator rounded-[14px] border border-separator bg-wash/30">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="p-5">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="flex w-full items-center justify-between text-left text-body font-semibold text-ink-1"
              >
                <span>{item.q}</span>
                <span className="text-ink-3">{openFaq === idx ? "−" : "+"}</span>
              </button>
              {openFaq === idx && (
                <p className="mt-2 text-meta leading-relaxed text-ink-2">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DownloadView() {
  const navigate = useNavigation((s) => s.navigate);
  const platforms = [
    {
      name: "Windows",
      icon: WindowsLogo,
      desc: "Windows 10 and 11 (64-bit). Native Tauri desktop executable with media keys and tray.",
      file: "Noice.exe",
      primary: true,
    },
    {
      name: "macOS",
      icon: AppleLogo,
      desc: "For macOS 13 or later on Apple silicon and Intel.",
      file: "Noice-1.0.0-arm64.dmg",
    },
    {
      name: "Linux",
      icon: LinuxLogo,
      desc: "For Debian, Ubuntu (.deb), Fedora and openSUSE (.rpm).",
      file: "Noice-1.0.0-amd64.deb",
    },
    {
      name: "Android",
      icon: AndroidLogo,
      desc: "APK for Android 8.0 or later.",
      file: "noice-1.0.0-universal.apk",
    },
  ];

  return (
    <div className="max-w-4xl space-y-8 py-6 text-ink-1">
      <div className="space-y-2">
        <p className="text-caption font-semibold uppercase tracking-wider text-accent">Version 1.0.0</p>
        <h1 className="text-page-title">Download Noice</h1>
        <p className="text-body text-ink-2">Free, no account. Pick your platform.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {platforms.map((p) => (
          <div
            key={p.name}
            className={`rounded-[14px] border p-6 space-y-3 ${
              p.primary ? "border-accent bg-accent/[0.06]" : "border-separator bg-wash/30"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-[10px] bg-wash text-ink-1">
                  <Icon icon={p.icon} size={24} />
                </div>
                <div>
                  <h2 className="text-card-title text-ink-1">{p.name}</h2>
                  <p className="text-caption text-ink-3">{p.file}</p>
                </div>
              </div>
              {p.primary && (
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-caption font-semibold text-on-accent">
                  Ready
                </span>
              )}
            </div>
            <p className="text-meta text-ink-2">{p.desc}</p>
            {p.primary && (
              <div className="flex items-center gap-2 text-meta text-ink-2">
                <CheckCircle size={16} className="text-accent" />
                <span>Exported executable: export/Noice/Noice.exe</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-separator bg-wash/40 p-6">
        <div>
          <h3 className="text-card-title text-ink-1">Listen right here in your browser</h3>
          <p className="text-meta text-ink-2">Same UI, synced lyrics, and server song storage. Built by Pray (@Pray45).</p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ name: "home" })}
          className="inline-flex items-center gap-2 rounded-[12px] bg-ink-1 px-5 py-2.5 text-body font-semibold text-base"
        >
          <Icon icon={Desktop} size={16} />
          <span>Open Web Player</span>
        </button>
      </div>
    </div>
  );
}
