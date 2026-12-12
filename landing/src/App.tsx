import { useCallback, useEffect, useRef, useState } from "react";
import {
  motion,
  type MotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  CheckCircle,
  Desktop,
  DeviceMobile,
  GithubLogo,
  Keyboard,
  List,
  MusicNotes,
  Sparkle,
  Waveform,
  X,
} from "@phosphor-icons/react";
import heroMountainsBg from "./assets/hero-mountains-bg.jpg";
import heroFlowersFg from "./assets/hero-flowers-fg.png";
import heroMountainsMobile from "./assets/hero-mountains-mobile.jpg";
import heroFlowersMobileFg from "./assets/hero-flowers-mobile-fg.png";
import appPanel from "./assets/app-panel.jpg";
import appPanelMobile from "./assets/app-panel-mobile.jpg";
import noiceLogo from "./assets/noice-logo.svg";
import { LotusPondFooter } from "./components/LotusPondFooter";
import { KineticIntro } from "./components/KineticIntro";
import { SideFlowerBranch } from "./components/SideFlowerBranch";
import { Wordmark3D } from "./components/Wordmark3D";

const GITHUB_URL = "https://github.com/Pray45/Noice";
const PARALLAX_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const WINDOWS_DOWNLOAD_URL =
  "https://github.com/Pray45/Noice/releases/download/Desktop_v1.0.0/Noice_1.0.0_x64.exe";
const ANDROID_DOWNLOAD_URL =
  "https://github.com/Pray45/Noice/releases/download/v1.0.0/Noice-1.0.0-android-arm64.apk";

const NAV_ITEMS = [
  { id: "top", href: "#top", label: "Overview" },
  { id: "advantages", href: "#advantages", label: "Advantages" },
  { id: "capabilities", href: "#capabilities", label: "Audio & UI" },
  { id: "downloads", href: "#downloads", label: "Releases" },
] as const;

type SectionId = (typeof NAV_ITEMS)[number]["id"];

const STATS = [
  { value: "0", label: "Accounts or logins needed" },
  { value: "10", label: "Parallel lyrics providers" },
  { value: "10-Band", label: "EQ with 20 custom presets" },
  { value: "Win + Android", label: "Native Tauri & mobile APK" },
];

const ADVANTAGES = [
  {
    step: "01",
    category: "Privacy",
    title: "Zero Accounts, Zero Tracking",
    body: "Open Noice and play immediately—no Google sign-in, no Spotify OAuth, and no ads. Pause listening or search history and filter explicit tracks anytime.",
    spec: "No login wall  ·  Zero ads  ·  History pause",
  },
  {
    step: "02",
    category: "Streaming",
    title: "Dual Catalog + SponsorBlock",
    body: "Streams from YouTube Music InnerTube and JioSaavn with resilient 1 MiB chunked loading, Piped mirrors, music video toggle, and automatic SponsorBlock skipping.",
    spec: "YouTube Music  ·  JioSaavn  ·  SponsorBlock",
  },
  {
    step: "03",
    category: "Audio DSP",
    title: "Studio-Grade Audio Engine",
    body: "Dial in a 10-band EQ (32 Hz–16 kHz, ±12 dB) with built-in and custom presets, gapless playback, up to 12s smart crossfade, skip silence, loudness normalization, and A–B loops.",
    spec: "10-Band EQ (±12 dB)  ·  12s crossfade  ·  A–B loop",
  },
  {
    step: "04",
    category: "Lyrics",
    title: "Word-Synced Multi-Source Lyrics",
    body: "Races 10 lyric sources in parallel—LRCLIB, LyricsPlus, BetterLyrics, PaxSenix, KuGou, SimpMusic, Unison, Portato, Video captions, and Genius—with romanization and ±3s sync offset.",
    spec: "10 providers  ·  Romanization  ·  ±3s offset",
  },
  {
    step: "05",
    category: "Offline",
    title: "Offline Downloads & Local Music",
    body: "Save tracks, albums, and liked songs offline (with a Wi-Fi-only guard) and scan local music folders so on-device audio lives seamlessly inside the same queue.",
    spec: "Folder scan  ·  Lossless save  ·  Wi-Fi guard",
  },
  {
    step: "06",
    category: "Ownership",
    title: "Import Everything, No Lock-In",
    body: "Bring playlists from URLs, text, M3U, JSON, Exportify CSV, Spotify, Apple, or Takeout files. Organize with nested folders, drag-reorder, and export portable local backups.",
    spec: "M3U / CSV / JSON  ·  Exportify / Takeout  ·  Full backup",
  },
];

const AUDIO_SPECS = [
  {
    title: "10-Band Equalizer & Auto Headroom",
    detail: "32 Hz to 16 kHz across ±12 dB with Flat, Bass, Treble, Vocal, and Loudness presets plus up to 20 user presets.",
  },
  {
    title: "Speed, Pitch Lock & Semitone Transpose",
    detail: "Adjust speed from 0.5x to 2.0x, toggle pitch lock, or shift pitch by ±6 semitones live during playback.",
  },
  {
    title: "Gapless, Crossfade & Skip Silence",
    detail: "Smooth transitions up to 12 seconds with optional smart fade, silence skipping, loudness control, and sleep timer.",
  },
  {
    title: "Output Device Picker & Native Audio",
    detail: "Pick specific playback outputs, enable exclusive output mode, or pair with an optional native mpv backend.",
  },
];

const ERGONOMIC_SPECS = [
  {
    title: "Spotify-Style Resizable Workspace",
    detail: "Drag or double-click to resize left library & right Now Playing/Queue sidebars, with combined Queue & Recently Played tabs (Q).",
  },
  {
    title: "Mini Player & System Tray Control",
    detail: "Pop out the compact Mini Player, minimize or close to the Windows tray, and bind custom global media hotkeys + Windows SMTC.",
  },
  {
    title: "Rich Right-Click Song Menus Everywhere",
    detail: "Right-click any home card, search result, chart track, album, or queue row to queue next, favorite, download, edit tags, or add to playlists.",
  },
  {
    title: "Edge-to-Edge Android Mobile App",
    detail: "Full-bleed arm64 APK with floating MiniPlayer capsule above the bottom navigation bar, swipe gestures, haptics, and data-saver presets.",
  },
];

export default function App() {
  const heroStageRef = useRef<HTMLElement>(null);
  const vineSectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [maxScrollX, setMaxScrollX] = useState(1400);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("top");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.scrollY < 80;
  });
  const [branchDelay] = useState(() => {
    if (typeof window === "undefined") return 0;
    return window.scrollY < 80 ? 1.62 : 0;
  });
  const heroPopDelay = branchDelay > 0 ? 1.62 : 0.04;
  const handleIntroComplete = useCallback(() => setShowIntro(false), []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
      const probeY = window.innerHeight * 0.35;
      let current: SectionId = "top";
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= probeY) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (!track || !viewport) return;
      setMaxScrollX(Math.max(0, track.scrollWidth - viewport.clientWidth));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    if (viewportRef.current) observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({
    target: heroStageRef,
    offset: ["start start", "end end"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const { scrollYProgress: vineRawProgress } = useScroll({
    target: vineSectionRef,
    offset: ["start start", "end end"],
  });
  const vineProgress = useSpring(vineRawProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });
  const trackX = useTransform(vineProgress, [0.04, 0.94], [0, -maxScrollX]);

  // 4-plane depth parallax: distant ridge scales subtly; wordmark & panel sink straight behind the rising wildflower slopes past the viewport bottom with zero fade.
  const skyScale = useTransform(smoothProgress, [0, 1], [1.01, 1.06]);
  const wordmarkY = useTransform(smoothProgress, [0, 0.92], ["0vh", "98vh"]);
  const wordmarkScale = useTransform(smoothProgress, [0, 0.92], [1, 0.94]);
  const dashboardY = useTransform(smoothProgress, [0, 0.92], ["0vh", "78vh"]);
  const dashboardScale = useTransform(smoothProgress, [0, 0.92], [1, 0.94]);
  const hillsScale = useTransform(smoothProgress, [0, 1], [1.01, 1.18]);

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#172116]">
      {showIntro && !reducedMotion && <KineticIntro onComplete={handleIntroComplete} />}

      {/* Unified Frosted Glass Floating Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-[1.6vh]">
        <div
          className={`pointer-events-auto mx-auto flex max-w-4xl items-center justify-between rounded-full border p-1.5 backdrop-blur-xl transition-all duration-300 ${
            scrolled
              ? "border-[#172116]/12 bg-white/90 shadow-[0_14px_38px_-12px_rgba(23,33,22,0.16)] ring-1 ring-inset ring-white"
              : "border-[#172116]/10 bg-[#FAF8F2]/75 shadow-[0_6px_26px_-8px_rgba(23,33,22,0.10)] ring-1 ring-inset ring-white/75"
          }`}
        >
          <a
            href="#top"
            className="inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-2 transition-opacity hover:opacity-80"
          >
            <img src={noiceLogo} alt="Noice logo" className="h-6 w-6" />
            <span className="text-[15px] font-bold tracking-tight text-[#172116]">Noice</span>
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`relative rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                    isActive
                      ? "font-semibold text-[#172116]"
                      : "font-medium text-[#5A6556] hover:text-[#172116]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#6E8B2D]/14"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </a>
              );
            })}

            <span aria-hidden="true" className="mx-1.5 h-3.5 w-px bg-[#172116]/12" />

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#5A6556] transition-colors hover:bg-[#172116]/5 hover:text-[#172116]"
            >
              <GithubLogo size={14} weight="bold" />
              <span>GitHub</span>
            </a>
          </nav>

          <div className="flex items-center gap-1.5">
            <a
              href="#downloads"
              className="group inline-flex items-center gap-1.5 rounded-full bg-[#1C2617] px-3.5 py-1.5 text-xs font-semibold text-[#FAF8F2] shadow-sm transition-colors duration-200 hover:bg-[#4F6A1D] sm:px-4"
            >
              <span>Download</span>
              <span className="hidden sm:inline">App</span>
              <ArrowRight
                size={13}
                weight="bold"
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </a>

            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#172116]/10 bg-white/80 text-[#172116] transition-colors hover:bg-[#172116]/5 md:hidden"
            >
              {mobileMenuOpen ? <X size={15} weight="bold" /> : <List size={15} weight="bold" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <motion.nav
            aria-label="Mobile"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.2, ease: PARALLAX_EASE }}
            className="pointer-events-auto mx-auto mt-2 flex max-w-4xl flex-col gap-1 rounded-2xl border border-[#172116]/12 bg-white/95 p-2 shadow-[0_18px_40px_-12px_rgba(23,33,22,0.18)] backdrop-blur-xl md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs transition-colors ${
                    isActive
                      ? "bg-[#6E8B2D]/14 font-semibold text-[#172116]"
                      : "font-medium text-[#5A6556] hover:bg-[#172116]/5 hover:text-[#172116]"
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#6E8B2D]" />}
                </a>
              );
            })}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 flex items-center gap-2 rounded-xl border-t border-[#172116]/10 px-3.5 py-2.5 text-xs font-medium text-[#5A6556] hover:text-[#172116]"
            >
              <GithubLogo size={15} weight="bold" />
              <span>GitHub (@Pray45)</span>
            </a>
          </motion.nav>
        )}
      </header>

      {/* 4-Layer Parallax Hero Stage: Misty Mountains (z-0) -> Title (z-10) -> App Panel (z-20) -> Wildflower Slopes (z-30) */}
      <section
        id="top"
        ref={heroStageRef}
        className="relative h-[180vh] w-full bg-[#FAF8F2] sm:h-[210vh]"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          {/* Layer 1 (Back): Cream sky, golden sun, birds & misty distant mountains */}
          <motion.div
            initial={reducedMotion ? false : { scale: 1.05 }}
            animate={{ scale: 1 }}
            transition={{
              duration: 1.95,
              delay: reducedMotion ? 0 : heroPopDelay,
              ease: PARALLAX_EASE,
            }}
            className="pointer-events-none absolute inset-0 z-0 origin-bottom will-change-transform"
          >
            <motion.div style={{ scale: skyScale }} className="h-full w-full origin-bottom">
              <img
                src={heroMountainsMobile}
                alt="Misty distant mountains and golden sun"
                className="block h-full w-full object-cover object-bottom select-none sm:hidden"
              />
              <img
                src={heroMountainsBg}
                alt="Misty distant mountains and golden sun"
                className="hidden h-full w-full object-cover object-bottom select-none sm:block"
              />
            </motion.div>
          </motion.div>

          {/* Side-framing swaying floral branches inspired by vanshnagar.com */}
          <SideFlowerBranch
            side="left"
            flipY
            variant="morning-glory"
            speed="sway-slow"
            size="sm"
            showOnMobile
            delayOffset={reducedMotion ? 0 : branchDelay}
            className="top-[11vh] z-10 sm:top-[16vh]"
          />
          <SideFlowerBranch
            side="right"
            flipY
            variant="clematis"
            speed="sway"
            showOnMobile
            delayOffset={reducedMotion ? 0 : branchDelay}
            className="top-[8vh] z-10 sm:top-[11vh]"
          />

          {/* Layer 2 (Mid-Back): 3D Noice wordmark—fully clear above panel on mobile, gently tucked behind panel bezel on desktop */}
          <motion.div
            style={{ y: wordmarkY, scale: wordmarkScale }}
            className="pointer-events-none relative z-10 flex origin-top flex-col items-center px-4 pt-[12.5vh] text-center will-change-transform sm:pt-[12vh]"
          >
            <motion.div
              initial={reducedMotion ? false : { y: "98vh", scale: 0.94 }}
              animate={{ y: "0vh", scale: 1 }}
              transition={{
                duration: 1.9,
                delay: reducedMotion ? 0 : heroPopDelay,
                ease: PARALLAX_EASE,
              }}
              className="origin-top will-change-transform"
            >
              <Wordmark3D as="h1" className="mt-[0.4vh] text-[24vw] sm:text-[min(21vw,28vh)]" />
            </motion.div>
          </motion.div>

          {/* Layer 3 (Sandwiched between misty mountains/title and foreground wildflower slopes): Mobile APK on < sm, Desktop App on sm+ */}
          <motion.div
            style={{ y: dashboardY, scale: dashboardScale }}
            className="absolute inset-x-0 top-[27.5vh] z-20 flex origin-top justify-center px-3 will-change-transform sm:top-[32.2vh] sm:px-6"
          >
            <motion.div
              initial={reducedMotion ? false : { y: "78vh", scale: 0.94 }}
              animate={{ y: "0vh", scale: 1 }}
              transition={{
                duration: 1.9,
                delay: reducedMotion ? 0 : heroPopDelay,
                ease: PARALLAX_EASE,
              }}
              className="origin-top will-change-transform"
            >
              {/* Mobile Portrait Android App Showcase (< 640px) */}
              <div className="w-[min(68vw,272px)] overflow-hidden rounded-[22px] border border-[#172116]/12 bg-white shadow-[0_28px_72px_-12px_rgba(20,30,15,0.24)] sm:hidden">
                <img
                  src={appPanelMobile}
                  alt="Noice Android mobile player interface in light theme"
                  className="block h-auto w-full object-cover object-top select-none"
                  draggable={false}
                />
              </div>

              {/* Desktop Windows App Showcase (>= 640px) */}
              <div className="hidden w-[min(90vw,110vh)] overflow-hidden rounded-[16px] border border-[#172116]/12 bg-white shadow-[0_32px_90px_-14px_rgba(20,30,15,0.28)] sm:block">
                <img
                  src={appPanel}
                  alt="Noice desktop music player interface"
                  className="block h-auto w-full object-cover object-top select-none"
                  draggable={false}
                />
              </div>
            </motion.div>
          </motion.div>

          {/* Layer 4 (Front): Sunflowers, pink lilies & mossy foreground slopes rising in parallax */}
          <motion.div
            style={{ scale: hillsScale }}
            className="pointer-events-none absolute inset-0 z-30 origin-bottom will-change-transform"
          >
            <motion.div
              initial={reducedMotion ? false : { scale: 1.16 }}
              animate={{ scale: 1 }}
              transition={{
                duration: 1.95,
                delay: reducedMotion ? 0 : heroPopDelay,
                ease: PARALLAX_EASE,
              }}
              className="h-full w-full origin-bottom will-change-transform"
            >
              <img
                src={heroFlowersMobileFg}
                alt="Sunlit green slopes with sunflowers, pink lilies, and purple tulips"
                className="block h-full w-full object-cover object-bottom select-none sm:hidden"
              />
              <img
                src={heroFlowersFg}
                alt="Sunlit green slopes with sunflowers and pink lilies"
                className="hidden h-full w-full object-cover object-bottom select-none sm:block"
              />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Proof Stats + Horizontal Climbing Flower Vine Showcase */}
      <section
        id="advantages"
        ref={vineSectionRef}
        className="relative z-40 h-[280vh] bg-white sm:h-[340vh]"
      >
        <div className="sticky top-0 flex h-screen flex-col justify-between overflow-hidden pt-16 pb-4 sm:pt-[9vh] sm:pb-10">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-10">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[#172116]/12 pb-3 sm:grid-cols-4 sm:gap-4 sm:pb-5">
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <p className="font-serif text-xl tracking-tight text-[#5B7722] sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#5A6556] sm:mt-1 sm:text-xs">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3.5 max-w-4xl sm:mt-16 lg:mt-22">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#6E8B2D] uppercase sm:text-xs">
                Why Noice
              </p>
              <h2 className="mt-1.5 font-serif text-[1.75rem] leading-[1.08] font-normal tracking-tight text-[#172116] sm:mt-2.5 sm:text-5xl">
                Everything a music player should be,{" "}
                <span className="italic text-[#6E8B2D]">without the bloat.</span>
              </h2>
              <p className="mt-2.5 hidden max-w-2xl text-sm leading-relaxed text-[#5A6556] sm:block">
                Crafted by Pray (<a href={GITHUB_URL} target="_blank" rel="noreferrer" className="underline decoration-[#6E8B2D]/40 underline-offset-4 hover:text-[#172116]">@Pray45</a>)
              </p>
            </div>
          </div>

          {/* Horizontal Scroll Track of Minimal Editorial Cards Connected by Climbing Flower Vines */}
          <div ref={viewportRef} className="relative flex flex-1 items-center overflow-hidden">
            <motion.div
              ref={trackRef}
              style={{ x: trackX }}
              className="flex w-max items-center pl-4 pr-[8vw] will-change-transform sm:pr-[10vw] sm:pl-[max(2.5rem,calc((100vw-72rem)/2+2.5rem))]"
            >
              {ADVANTAGES.map((item, index) => (
                <HorizontalVineSlot
                  key={item.step}
                  item={item}
                  index={index}
                  total={ADVANTAGES.length}
                  progress={vineProgress}
                />
              ))}
            </motion.div>
          </div>

          {/* Subtle horizontal vine scroll progress line */}
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-10">
            <div className="flex items-center gap-3 sm:gap-4">
              <span className="font-mono text-[11px] text-[#838D7E]">01</span>
              <div className="relative h-px flex-1 overflow-hidden bg-[#172116]/12">
                <motion.div
                  style={{ scaleX: vineProgress, transformOrigin: "left" }}
                  className="h-full w-full bg-[#6E8B2D]"
                />
              </div>
              <span className="font-mono text-[11px] text-[#838D7E]">06</span>
            </div>
          </div>
        </div>
      </section>

      {/* Audio Craft & Ergonomics Deep-Dive */}
      <section
        id="capabilities"
        className="relative z-40 overflow-hidden border-t border-[#172116]/10 bg-[#FAF8F2] px-4 py-16 sm:px-10 sm:py-24"
      >
        <SideFlowerBranch
          side="right"
          flipY
          variant="clematis"
          speed="sway"
          className="top-6 z-0 opacity-90"
        />
        <SideFlowerBranch
          side="left"
          variant="morning-glory"
          speed="sway-slow"
          className="bottom-6 z-0 opacity-90"
        />
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.14em] text-[#6E8B2D] uppercase">
              Under the Hood
            </p>
            <h2 className="mt-3 font-serif text-3xl leading-[1.08] tracking-tight text-[#172116] sm:text-5xl">
              Precision playback paired with calm ergonomics
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-12 sm:gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#172116]/10 bg-white p-5 shadow-sm sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#6E8B2D]/12 text-[#5B7523]">
                  <Waveform size={21} weight="duotone" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-[#172116]">Audio &amp; Sound Processing</h3>
                  <p className="text-xs text-[#5A6556]">Fine-grained control over every track</p>
                </div>
              </div>
              <ul className="mt-7 divide-y divide-[#172116]/10">
                {AUDIO_SPECS.map((spec) => (
                  <li key={spec.title} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-[#172116]">{spec.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5A6556]">{spec.detail}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#172116]/10 bg-white p-5 shadow-sm sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#6E8B2D]/12 text-[#5B7523]">
                  <Keyboard size={21} weight="duotone" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-[#172116]">Desktop &amp; Mobile Ergonomics</h3>
                  <p className="text-xs text-[#5A6556]">Designed for daily listening without friction</p>
                </div>
              </div>
              <ul className="mt-6 divide-y divide-[#172116]/10 sm:mt-7">
                {ERGONOMIC_SPECS.map((spec) => (
                  <li key={spec.title} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-[#172116]">{spec.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5A6556]">{spec.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Download & Platform Releases Section */}
      <section
        id="downloads"
        className="relative z-40 overflow-hidden border-t border-[#172116]/10 bg-[#FAF8F2] px-4 py-16 sm:px-10 sm:py-24"
      >
        <SideFlowerBranch
          side="left"
          flipY
          variant="meadow"
          speed="sway-slow"
          size="sm"
          className="top-6 z-0 opacity-90"
        />
        <SideFlowerBranch
          side="right"
          variant="clematis"
          speed="sway"
          className="bottom-6 z-0 opacity-90"
        />
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-[#6E8B2D] uppercase">
                <Sparkle weight="fill" size={13} />
                Version 1.0.0
              </span>
              <h2 className="mt-3 font-serif text-3xl tracking-tight text-[#172116] sm:text-5xl">
                Ready on desktop and mobile
              </h2>
            </div>

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#172116]/15 bg-white px-5 py-2.5 text-xs font-semibold text-[#172116] transition-colors hover:bg-[#172116]/5"
            >
              <GithubLogo size={16} weight="bold" />
              <span>View Source on GitHub</span>
            </a>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-12 sm:gap-6 md:grid-cols-2">
            {/* Windows Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#172116]/10 bg-white p-6 shadow-sm sm:p-8">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#6E8B2D]/12 text-[#5B7523]">
                  <Desktop size={22} weight="duotone" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-[#172116]">Noice for Windows</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5A6556]">
                  Frameless Tauri + Rust desktop player with Windows media controls, mini-player, tray playback, and resizable sidebars.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-[#4C5648]">
                  <li className="flex items-center gap-2">
                    <CheckCircle size={15} weight="fill" className="shrink-0 text-[#6E8B2D]" />
                    <span>Windows Installer: <code className="rounded bg-[#FAF8F2] px-1.5 py-0.5 font-mono">Noice_1.0.0_x64.exe</code></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={15} weight="fill" className="shrink-0 text-[#6E8B2D]" />
                    <span>Portable ZIP: <code className="rounded bg-[#FAF8F2] px-1.5 py-0.5 font-mono">Noice-1.0.0-Windows-x64.zip</code></span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap gap-3 sm:mt-8">
                <a
                  href={WINDOWS_DOWNLOAD_URL}
                  download="Noice_1.0.0_x64.exe"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1C2617] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <span>Download for Windows</span>
                  <ArrowRight size={14} weight="bold" />
                </a>
              </div>
            </div>

            {/* Android Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#172116]/10 bg-white p-6 shadow-sm sm:p-8">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#6E8B2D]/12 text-[#5B7523]">
                  <DeviceMobile size={22} weight="duotone" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-[#172116]">Noice for Android</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5A6556]">
                  Smooth edge-to-edge mobile UI with floating mini-player capsule, background playback notification, and offline song downloads.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-[#4C5648]">
                  <li className="flex items-center gap-2">
                    <CheckCircle size={15} weight="fill" className="shrink-0 text-[#6E8B2D]" />
                    <span>Signed APK (arm64-v8a): <code className="rounded bg-[#FAF8F2] px-1.5 py-0.5 font-mono">Noice-1.0.0-android-arm64.apk</code></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={15} weight="fill" className="shrink-0 text-[#6E8B2D]" />
                    <span>Android 8.0+ (API 26) · Direct lossless &amp; synced lyrics</span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap gap-3 sm:mt-8">
                <a
                  href={ANDROID_DOWNLOAD_URL}
                  download="Noice-1.0.0-android-arm64.apk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#6E8B2D] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <MusicNotes size={14} weight="bold" />
                  <span>Download Android APK</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <LotusPondFooter githubUrl={GITHUB_URL} />
    </div>
  );
}

type AdvantageItem = (typeof ADVANTAGES)[number];

function VineBlossom({ variant }: { variant: "clematis" | "morning-glory" }) {
  if (variant === "clematis") {
    const outerPetals = [0, 60, 120, 180, 240, 300];
    const stamens = [15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345];
    return (
      <g>
        <circle r="19" fill="#FAF8F2" fillOpacity="0.92" />
        {/* Calyx vine sepals underneath */}
        {[30, 90, 150, 210, 270, 330].map((angle) => (
          <path
            key={angle}
            d="M0 0 C -2.5 -7, -2 -14, 0 -17 C 2 -14, 2.5 -7, 0 0 Z"
            fill="#5B7722"
            transform={`rotate(${angle})`}
          />
        ))}
        {/* 6 pointed climbing clematis petals */}
        {outerPetals.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path
              d="M0 0 C -6.5 -6, -6 -16, 0 -20.5 C 6 -16, 6.5 -6, 0 0 Z"
              fill="#F5D3DE"
              stroke="#DC7A98"
              strokeWidth="0.7"
            />
            <path
              d="M0 -2 C -2.4 -7, -2 -13, 0 -17.5 C 2 -13, 2.4 -7, 0 -2 Z"
              fill="#E57D9F"
              fillOpacity="0.78"
            />
          </g>
        ))}
        {/* Crown of golden stamens */}
        {stamens.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <line x1="0" y1="-2" x2="0" y2="-6.8" stroke="#D98B26" strokeWidth="0.7" />
            <circle cx="0" cy="-7.2" r="1.05" fill="#F8D568" />
          </g>
        ))}
        <circle r="3.4" fill="#F2E2A4" stroke="#B68A24" strokeWidth="0.6" />
      </g>
    );
  }

  // Morning Glory: iconic 5-lobed climbing trumpet blossom with radiating star throat
  const lobes = [0, 72, 144, 216, 288];
  return (
    <g>
      <circle r="19" fill="#FAF8F2" fillOpacity="0.92" />
      <path
        d="M 0,-19.5 C 7,-19 14,-13 18.5,-6 C 18.5,2 15,10 11.5,16 C 5,18 -5,18 -11.5,16 C -15,10 -18.5,2 -18.5,-6 C -14,-13 -7,-19 0,-19.5 Z"
        fill="#9C95E4"
        stroke="#736AC4"
        strokeWidth="0.75"
      />
      {/* Star-folded midrib rays */}
      {lobes.map((angle) => (
        <path
          key={angle}
          d="M0 0 L -2.8 -11.5 L 0 -18.2 L 2.8 -11.5 Z"
          fill="#FAF6EE"
          fillOpacity="0.92"
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="6.2" fill="#FFF8E6" />
      <circle r="3.2" fill="#F4C752" />
    </g>
  );
}

function HorizontalVineSlot({
  item,
  index,
  total,
  progress,
}: {
  item: AdvantageItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const hasNext = index < total - 1;
  const isEven = index % 2 === 0;
  const variant = isEven ? "clematis" : "morning-glory";

  // Card reveal window (card 01 is immediately crisp; 02-06 awaken as the vine reaches them)
  const cardStart = Math.max(0, (index - 1) * 0.16);
  const cardEnd = cardStart + 0.18;
  const cardOpacity = useTransform(
    progress,
    [cardStart, cardEnd],
    [index === 0 ? 1 : 0.32, 1],
  );
  const cardLift = useTransform(
    progress,
    [cardStart, cardEnd],
    [index === 0 ? 0 : 14, 0],
  );

  // Horizontal vine bridge window growing from card `index` -> card `index + 1`
  const connStart = index * 0.16;
  const connEnd = connStart + 0.19;
  const branchLength = useTransform(progress, [connStart, connEnd - 0.03], [0, 1]);
  const spiralLength = useTransform(progress, [connStart + 0.04, connEnd], [0, 1]);
  const leafScale = useTransform(progress, [connStart + 0.04, connEnd], [0, 1]);
  const flowerScale = useTransform(progress, [connStart + 0.02, connEnd - 0.02], [0.22, 1]);
  const flowerRotate = useTransform(progress, [connStart + 0.02, connEnd], [-40, 0]);
  const flowerOpacity = useTransform(progress, [connStart + 0.01, connStart + 0.1], [0.25, 1]);

  const yStart = isEven ? 24 : 88;
  const yEnd = isEven ? 88 : 24;
  const stemPath = isEven
    ? "M0 24 C 52 10, 124 102, 176 88"
    : "M0 88 C 52 102, 124 10, 176 24";
  const braidPath = isEven
    ? "M0 24 C 46 68, 130 44, 176 88"
    : "M0 88 C 46 44, 130 68, 176 24";
  const spiralPath = isEven
    ? "M52 38 C 53 16, 70 15, 68 26 C 66 34, 57 31, 59 24 C 60 20, 64 21, 62 25"
    : "M52 74 C 53 96, 70 97, 68 86 C 66 78, 57 81, 59 88 C 60 92, 64 91, 62 87";
  const spiralPathEnd = isEven
    ? "M124 72 C 122 93, 138 95, 136 84 C 134 76, 126 79, 128 86 C 129 90, 133 89, 131 85"
    : "M124 40 C 122 19, 138 17, 136 28 C 134 36, 126 33, 128 26 C 129 22, 133 23, 131 27";

  return (
    <div className="flex shrink-0 items-center">
      {/* Minimal Editorial Card */}
      <motion.div
        style={{ opacity: cardOpacity, y: cardLift }}
        className={`w-[78vw] shrink-0 will-change-transform sm:w-[370px] md:w-[395px] ${
          isEven ? "-translate-y-2.5 sm:-translate-y-8" : "translate-y-2.5 sm:translate-y-8"
        }`}
      >
        <article className="group rounded-xl border border-[#172116]/12 bg-white p-5 shadow-[0_2px_12px_-4px_rgba(23,33,22,0.05)] transition-colors duration-300 hover:border-[#6E8B2D]/45 sm:p-7">
          <div className="flex items-center gap-3 text-[11px] font-medium">
            <span className="font-mono text-[#6E8B2D] tabular-nums">{item.step}</span>
            <span className="h-px flex-1 bg-[#172116]/10" />
            <span className="tracking-[0.06em] text-[#838D7E] uppercase">{item.category}</span>
          </div>

          <h3 className="mt-3 font-serif text-[1.45rem] leading-[1.12] font-normal tracking-tight text-[#172116] sm:mt-4 sm:text-[1.9rem]">
            {item.title}
          </h3>
          <p className="mt-2 text-[13px] leading-[1.6] text-[#556051] sm:mt-2.5 sm:text-[14px] sm:leading-[1.65]">
            {item.body}
          </p>

          <p className="mt-3.5 border-t border-[#172116]/8 pt-2.5 font-mono text-[10.5px] text-[#7A8475] sm:mt-4 sm:pt-3 sm:text-[11px]">
            {item.spec}
          </p>
        </article>
      </motion.div>

      {/* Long Diagonal Zig-Zag Climbing Vine Bridge + Blossom Connecting to Next Card */}
      {hasNext && (
        <div
          aria-hidden="true"
          className="pointer-events-none flex h-24 w-20 shrink-0 items-center justify-center sm:h-28 sm:w-44"
        >
          <svg viewBox="0 0 176 112" className="h-24 w-20 overflow-visible sm:h-28 sm:w-44">
            {/* Subtle guide curve */}
            <path
              d={stemPath}
              fill="none"
              stroke="#6E8B2D"
              strokeOpacity="0.16"
              strokeWidth="2.2"
            />
            {/* Braided climbing tendril */}
            <motion.path
              d={braidPath}
              fill="none"
              stroke="#86A740"
              strokeOpacity="0.85"
              strokeWidth="1.6"
              strokeLinecap="round"
              style={{ pathLength: branchLength }}
            />
            {/* Primary woody vine stalk */}
            <motion.path
              d={stemPath}
              fill="none"
              stroke="#4D681B"
              strokeWidth="2.9"
              strokeLinecap="round"
              style={{ pathLength: branchLength }}
            />
            {/* Two curling spiral vine tendrils along the long span */}
            <motion.path
              d={spiralPath}
              fill="none"
              stroke="#7D9E34"
              strokeWidth="1.5"
              strokeLinecap="round"
              style={{ pathLength: spiralLength }}
            />
            <motion.path
              d={spiralPathEnd}
              fill="none"
              stroke="#7D9E34"
              strokeWidth="1.5"
              strokeLinecap="round"
              style={{ pathLength: spiralLength }}
            />
            {/* Three cordate climbing vine leaves */}
            <motion.g
              style={{
                opacity: flowerOpacity,
                scale: leafScale,
                transformOrigin: isEven ? "28px 31px" : "28px 81px",
              }}
            >
              <path
                d={
                  isEven
                    ? "M28 31 C 22 17, 10 19, 14 30 C 17 36, 24 35, 28 31 Z"
                    : "M28 81 C 22 95, 10 93, 14 82 C 17 76, 24 77, 28 81 Z"
                }
                fill="#7E9E36"
              />
              <path
                d={isEven ? "M27 30 Q 21 25, 17 25" : "M27 82 Q 21 87, 17 87"}
                fill="none"
                stroke="#FAF8F2"
                strokeOpacity="0.65"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </motion.g>
            <motion.g
              style={{
                opacity: flowerOpacity,
                scale: leafScale,
                transformOrigin: isEven ? "112px 66px" : "112px 46px",
              }}
            >
              <path
                d={
                  isEven
                    ? "M112 66 C 117 51, 129 53, 125 65 C 122 71, 115 70, 112 66 Z"
                    : "M112 46 C 117 61, 129 59, 125 47 C 122 41, 115 42, 112 46 Z"
                }
                fill="#7E9E36"
              />
              <path
                d={isEven ? "M113 65 Q 119 60, 123 60" : "M113 47 Q 119 52, 123 52"}
                fill="none"
                stroke="#FAF8F2"
                strokeOpacity="0.65"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </motion.g>
            <motion.g
              style={{
                opacity: flowerOpacity,
                scale: leafScale,
                transformOrigin: isEven ? "148px 80px" : "148px 32px",
              }}
            >
              <path
                d={
                  isEven
                    ? "M148 80 C 153 94, 165 91, 161 80 C 159 75, 151 76, 148 80 Z"
                    : "M148 32 C 153 18, 165 21, 161 32 C 159 37, 151 36, 148 32 Z"
                }
                fill="#5B7722"
              />
              <path
                d={isEven ? "M149 81 Q 155 85, 159 85" : "M149 31 Q 155 27, 159 27"}
                fill="none"
                stroke="#FAF8F2"
                strokeOpacity="0.55"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </motion.g>
            {/* Border clasp dots linking card edges */}
            <circle cx={0} cy={yStart} r="3.8" fill="#6E8B2D" stroke="#FFFFFF" strokeWidth="1.8" />
            <motion.circle
              cx={176}
              cy={yEnd}
              r="3.8"
              fill="#6E8B2D"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              style={{ opacity: flowerOpacity, scale: flowerScale }}
            />
            {/* Blooming Clematis or Morning Glory blossom at diagonal midpoint */}
            <g transform="translate(88, 56)">
              <motion.g
                style={{
                  scale: flowerScale,
                  rotate: flowerRotate,
                  opacity: flowerOpacity,
                  transformOrigin: "0px 0px",
                }}
              >
                <VineBlossom variant={variant} />
              </motion.g>
            </g>
          </svg>
        </div>
      )}
    </div>
  );
}
