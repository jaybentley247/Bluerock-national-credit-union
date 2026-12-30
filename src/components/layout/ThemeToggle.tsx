"use client";

import React, { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { THEME_KEY, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; icon: React.ElementType }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export default function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") setChoice(saved);
  }, []);

  const pick = (value: ThemeChoice) => {
    if (value === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, value);
    setChoice(value);
    setOpen(false);
    window.dispatchEvent(new Event("theme-change"));
  };

  const Current = OPTIONS.find((o) => o.value === choice)!.icon;

  return (
    <div
      className="relative shrink-0"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button
        type="button"
        onClick={(e) => { e.currentTarget.focus(); setOpen((v) => !v); }}
        className="w-9 h-9 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 flex items-center justify-center transition"
        aria-label={`Theme: ${choice}`}
        aria-expanded={open}
        title="Change theme"
      >
        <Current className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-36 rounded-xl border border-gray-200 bg-white p-1 shadow-xl z-50">
          {OPTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={(e) => { e.stopPropagation(); pick(value); }}
              aria-pressed={choice === value}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${
                choice === value ? "bg-[#0E3DAA] text-white font-semibold" : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
