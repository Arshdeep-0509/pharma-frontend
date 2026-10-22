"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};
const isFullscreen = () => document.fullscreenElement != null;
const isSupported = () => document.fullscreenEnabled;
const serverFalse = () => false;

const icons = {
  enter: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  exit: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
};

/**
 * Toggles browser full-screen mode for the whole app. Stays in sync when the user leaves
 * full screen with Esc/F11, and hides itself where the Fullscreen API isn't available (iPhone Safari).
 */
export default function FullscreenToggle({ showLabel = false }: { showLabel?: boolean }) {
  const active = useSyncExternalStore(subscribe, isFullscreen, serverFalse);
  const supported = useSyncExternalStore(subscribe, isSupported, serverFalse);
  if (!supported) return null;

  const toggle = () => {
    const action = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    action.catch(() => {}); // e.g. blocked by browser policy — nothing to do
  };
  const label = active ? "Exit full screen" : "Full screen";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={label}
      title={`${label} (Esc to exit)`}
      className={`flex items-center gap-2 rounded-lg text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700 ${
        showLabel ? "px-2.5 py-1.5 text-xs font-medium" : "p-2"
      } ${active ? "text-brand-700" : ""}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`shrink-0 ${showLabel ? "h-4 w-4" : "h-5 w-5"}`}
      >
        <path d={active ? icons.exit : icons.enter} />
      </svg>
      {showLabel && label}
    </button>
  );
}
