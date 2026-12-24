"use client";

import { useState } from "react";

type Star = {
  id: number;
  x: number;
  y: number;
  tx: string;
  ty: string;
  rot: string;
  glyph: string;
};

const GLYPHS = ["⭐", "✨", "🌟", "✦"];

export default function HeroStarBurst({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [stars, setStars] = useState<Star[]>([]);
  const [bounce, setBounce] = useState(false);

  const handleBurst = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setBounce(true);
    window.setTimeout(() => setBounce(false), 180);

    const now = Date.now();
    const nextStars: Star[] = Array.from({ length: 10 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const dist = 42 + Math.random() * 44;
      return {
        id: now + i,
        x,
        y,
        tx: `${Math.cos(angle) * dist}px`,
        ty: `${Math.sin(angle) * dist - 14}px`,
        rot: `${Math.round((Math.random() - 0.5) * 180)}deg`,
        glyph: GLYPHS[i % GLYPHS.length],
      };
    });

    setStars((prev) => [...prev, ...nextStars]);
    window.setTimeout(() => {
      const ids = new Set(nextStars.map((s) => s.id));
      setStars((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 750);
  };

  return (
    <div
      onClick={handleBurst}
      className={`relative inline-block cursor-pointer select-none transition-transform duration-150 ${
        bounce ? "scale-95" : "hover:scale-[1.03]"
      } ${className}`}
      title="Tap me!"
    >
      {children}
      {stars.map((s) => (
        <span
          key={s.id}
          className="thinke-star text-base sm:text-lg"
          style={
            {
              left: `${s.x}px`,
              top: `${s.y}px`,
              "--tx": s.tx,
              "--ty": s.ty,
              "--rot": s.rot,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          {s.glyph}
        </span>
      ))}
    </div>
  );
}
