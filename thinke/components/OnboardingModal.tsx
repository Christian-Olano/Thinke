"use client";

import { useState, FormEvent } from "react";

interface OnboardingModalProps {
  onComplete: (name: string) => void;
}

export default function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [name, setName] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onComplete(trimmed);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#fdf2f4]/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-pink-200/70 bg-white p-6 text-center shadow-xl">
        <img
          src="/thinke-logo.webp"
          alt="Thinke mascot"
          className="mx-auto mb-3 h-20 w-20 rounded-full object-cover shadow-sm"
        />
        <h2 className="text-xl font-bold text-zinc-900">
          Welcome to Thinke!
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          What should I call you?
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name..."
            autoFocus
            maxLength={30}
            className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-200"
          />
          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full rounded-2xl bg-[#f48fb1] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#ec709a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Get Started
          </button>
        </form>

        <p className="mt-4 text-[11px] text-zinc-400">
          Your tasks and notes stay privately on this device.
        </p>
      </div>
    </div>
  );
}