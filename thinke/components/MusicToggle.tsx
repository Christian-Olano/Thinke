"use client";

import { useEffect, useRef, useState } from "react";

const ENABLED_KEY = "thinke.musicEnabled";
const VOLUME_KEY = "thinke.musicVolume";
const DEFAULT_VOLUME = 0.22;

export default function MusicToggle() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);

  const clearFade = () => {
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  };

  const fadeTo = (audio: HTMLAudioElement, target: number, durationMs = 600) => {
    clearFade();
    const start = audio.volume;
    const steps = 12;
    const stepTime = durationMs / steps;
    let current = 0;

    fadeTimerRef.current = window.setInterval(() => {
      current += 1;
      const next = start + ((target - start) * current) / steps;
      audio.volume = Math.max(0, Math.min(1, next));
      if (current >= steps) {
        clearFade();
        if (target === 0) audio.pause();
      }
    }, stepTime);
  };

  useEffect(() => {
    let savedVolume = DEFAULT_VOLUME;
    try {
      const raw = localStorage.getItem(VOLUME_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (!Number.isNaN(parsed) && parsed >= 0.05 && parsed <= 0.6) {
          savedVolume = parsed;
        }
      }
    } catch {}

    setVolume(savedVolume);

    const audio = new Audio("/audio/thinke-lofi.mp3");
    audio.loop = true;
    audio.volume = 0;
    audio.preload = "none";
    audioRef.current = audio;

    return () => {
      clearFade();
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const toggleMusic = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      setPlaying(false);
      try {
        localStorage.setItem(ENABLED_KEY, "0");
      } catch {}
      fadeTo(audio, 0, 350);
    } else {
      try {
        audio.volume = 0.02;
        await audio.play();
        setPlaying(true);
        try {
          localStorage.setItem(ENABLED_KEY, "1");
        } catch {}
        fadeTo(audio, volume, 650);
      } catch {
        setPlaying(false);
      }
    }
  };

  const handleVolumeChange = (nextVolume: number) => {
    setVolume(nextVolume);
    try {
      localStorage.setItem(VOLUME_KEY, String(nextVolume));
    } catch {}
    if (audioRef.current && playing) {
      clearFade();
      audioRef.current.volume = nextVolume;
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-pink-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-md backdrop-blur">
      <button
        type="button"
        onClick={toggleMusic}
        aria-label={playing ? "Pause background music" : "Play background music"}
        title={playing ? "Pause study music" : "Play study music"}
        className="flex items-center gap-1.5 transition hover:text-pink-600 active:scale-95"
      >
        <span aria-hidden="true">{playing ? "🔊" : "🔇"}</span>
        <span>{playing ? "Music On" : "Music Off"}</span>
      </button>

      <input
        type="range"
        min={0.05}
        max={0.6}
        step={0.02}
        value={volume}
        onChange={(e) => handleVolumeChange(Number(e.target.value))}
        aria-label="Background music volume"
        title={`Volume: ${Math.round(volume * 100)}%`}
        className="h-1.5 w-16 cursor-pointer accent-[#f48fb1]"
      />
      <span className="w-8 text-right tabular-nums text-[11px] text-slate-500">
        {Math.round(volume * 100)}%
      </span>
    </div>
  );
}
