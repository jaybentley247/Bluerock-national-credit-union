"use client";

import React, { useEffect, useRef } from "react";
import Logo, { BIRO } from "./Logo";

const DURATION = 1800; // ms to fill the bar
const FADE = 400;

export default function TechLoader({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const root = rootRef.current;
    const bar = barRef.current;
    if (!root || !bar) return;

    const fill = bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: DURATION,
      easing: "ease-in-out",
      fill: "forwards",
    });
    const fadeTimer = window.setTimeout(() => (root.style.opacity = "0"), DURATION);
    const doneTimer = window.setTimeout(() => doneRef.current(), DURATION + FADE);

    return () => {
      fill.cancel();
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      role="progressbar"
      aria-label="Loading"
      style={{
        position: "fixed", inset: 0, zIndex: 9999, background: "#fff",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28,
        transition: `opacity ${FADE}ms ease`, pointerEvents: "none",
      }}
    >
      <Logo style={{ width: "min(300px, 75vw)", height: "auto" }} />
      <div style={{ width: 180, height: 3, borderRadius: 3, overflow: "hidden", background: "rgba(0,51,204,.12)" }}>
        <div ref={barRef} style={{ height: "100%", background: BIRO, transform: "scaleX(0)", transformOrigin: "left" }} />
      </div>
    </div>
  );
}
