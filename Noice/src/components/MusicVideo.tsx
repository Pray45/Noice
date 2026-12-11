import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { MusicVideo as MusicVideoData } from "../lib/musicVideo";
import { canvasFade, instant, useMotionReduced } from "../lib/motion";
import { audio } from "../lib/audio";
import { syncVideo } from "../lib/videoSync";
import { usePlayer } from "../stores/player";

type MusicVideoProps = { video: MusicVideoData; className?: string };

export function MusicVideo({ video, className }: MusicVideoProps) {
  const elementRef = useRef<HTMLVideoElement>(null);
  const position = usePlayer((state) => state.position);
  const playing = usePlayer((state) => state.playing);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const reduced = useMotionReduced();
  const positionRef = useRef(position);
  const playingRef = useRef(playing);

  positionRef.current = position;
  playingRef.current = playing;

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [video.url]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const applySync = () => {
      const action = syncVideo(positionRef.current, element.currentTime, playingRef.current);
      if (action.type === "seek") {
        if (Math.abs(element.currentTime - action.time) > 0.25) element.currentTime = action.time;
      } else if (action.type === "play") {
        if (element.paused) void element.play().catch(() => undefined);
      } else if (action.type === "pause") {
        if (!element.paused) element.pause();
      }
    };

    const events = ["timeupdate", "seeking", "seeked", "pause", "play", "loadeddata"] as const;
    for (const event of events) element.addEventListener(event, applySync);
    const audioEvents = ["timeupdate", "seeking", "seeked", "pause", "play", "playing"] as const;
    for (const event of audioEvents) audio.addEventListener(event, applySync);
    const timer = window.setInterval(applySync, 1000);
    applySync();
    return () => {
      for (const event of events) element.removeEventListener(event, applySync);
      for (const event of audioEvents) audio.removeEventListener(event, applySync);
      window.clearInterval(timer);
    };
  }, [video.url]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const action = syncVideo(position, element.currentTime, playing);
    if (action.type === "seek") {
      if (Math.abs(element.currentTime - action.time) > 0.25) element.currentTime = action.time;
    } else if (action.type === "play") {
      if (element.paused) void element.play().catch(() => undefined);
    } else if (action.type === "pause") {
      if (!element.paused) element.pause();
    }
  }, [position, playing]);

  if (failed) return null;

  return (
    <motion.video
      ref={elementRef}
      src={video.url}
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      onLoadedData={() => setReady(true)}
      onError={() => setFailed(true)}
      className={`size-full rounded-[inherit] object-cover ${className ?? ""}`}
      initial={false}
      animate={{ opacity: ready ? 1 : 0 }}
      transition={reduced ? instant : canvasFade}
    />
  );
}
