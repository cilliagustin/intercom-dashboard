"use client";

import * as React from "react";
import Image from "next/image";
import { useSidebar } from "../sidebar/sidebar-context";

type FrameLoaderProps = {
  open?: boolean;
  keepMounted?: boolean;

  /** Multiply all frame durations by this number. 1 = normal, 2 = 2x slower, 0.5 = 2x faster */
  speed?: number;

  /** Optional override per-frame base durations (length 5) */
  frameDurationsMs?: number[];

  /** Drift tuning */
  driftStepPx?: number;
  driftTransitionMs?: number;

  /** Small extra bias based on direction. Set 0 to disable. */
  directionalNudgePx?: number;

  /** Dots animation speed (ms per step) */
  dotsMs?: number;

  /** Extra hold time at frame 1 and frame 5 (ms). Default 100ms (0.1s) */
  extremeHoldMs?: number;

  /** Set false if you ever want it to cover everything */
  respectSidebar?: boolean;

  /** Sidebar widths must match your sidebar: w-64 and w-20 */
  sidebarOpenPx?: number;
  sidebarClosedPx?: number;
};

export default function FrameLoader({
  open = true,
  keepMounted = false,
  speed = 1,
  frameDurationsMs,
  driftStepPx = 55,
  driftTransitionMs = 120,
  directionalNudgePx = 8,
  dotsMs = 300,
  extremeHoldMs = 100,
  respectSidebar = true,
  sidebarOpenPx = 256, // w-64
  sidebarClosedPx = 80, // w-20
}: FrameLoaderProps) {
  const { isOpen } = useSidebar();
  const sidebarOffset = respectSidebar ? (isOpen ? sidebarOpenPx : sidebarClosedPx) : 0;

  const frames = React.useMemo(
    () => [
      "/frames/1.jpg",
      "/frames/2.jpg",
      "/frames/3.jpg",
      "/frames/4.jpg",
      "/frames/5.jpg",
    ],
    []
  );

  // Base pendulum timing: 1 & 5 longest, 2 & 4 medium, 3 shortest
  const baseDurations = React.useMemo(() => {
    const fallback = [180, 130, 95, 130, 180];
    if (!frameDurationsMs || frameDurationsMs.length !== frames.length) return fallback;
    return frameDurationsMs;
  }, [frameDurationsMs, frames.length]);

  // Apply multiplier (speed)
  const durations = React.useMemo(() => {
    const s = Number.isFinite(speed) ? Math.max(0.1, speed) : 1;
    return baseDurations.map((d) => Math.max(16, Math.round(d * s)));
  }, [baseDurations, speed]);

  const midIndex = 2; // frame 3

  const [idx, setIdx] = React.useState(0);
  const [travelDir, setTravelDir] = React.useState<1 | -1>(1);

  const timeoutRef = React.useRef<number | null>(null);
  const idxRef = React.useRef(0);
  const dirRef = React.useRef<1 | -1>(1);

  const [dots, setDots] = React.useState(1);

  // Preload frames (best effort)
  React.useEffect(() => {
    frames.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [frames]);

  React.useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  // Dots: ".", "..", "..."
  React.useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setDots((d) => (d % 3) + 1), dotsMs);
    return () => window.clearInterval(t);
  }, [open, dotsMs]);

  // Frame animation
  React.useEffect(() => {
    if (!open) {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      return;
    }

    const tick = () => {
      const cur = idxRef.current;
      const dir = dirRef.current;

      const baseDelay = durations[cur] ?? 120;
      const extraHold = cur === 0 || cur === frames.length - 1 ? extremeHoldMs : 0;
      const delay = baseDelay + extraHold;

      timeoutRef.current = window.setTimeout(() => {
        const atLast = cur === frames.length - 1;
        const atFirst = cur === 0;

        let nextDir: 1 | -1 = dir;
        let nextIdx = cur + dir;

        // Bounce: 1,2,3,4,5,4,3,2,1...
        if (atLast && dir === 1) {
          nextDir = -1;
          nextIdx = frames.length - 2; // 4 after 5
        } else if (atFirst && dir === -1) {
          nextDir = 1;
          nextIdx = 1; // 2 after 1
        }

        dirRef.current = nextDir;

        const nextTravelDir: 1 | -1 = nextIdx > cur ? 1 : -1;
        setTravelDir(nextTravelDir);

        setIdx(nextIdx);
        idxRef.current = nextIdx;

        tick();
      }, delay);
    };

    tick();

    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    };
  }, [open, durations, frames.length, extremeHoldMs]);

  if (!open && !keepMounted) return null;

  // Always: frame 1 left, frame 3 center, frame 5 right
  const offsetFromMid = idx - midIndex; // -2..+2
  const baseTranslateX = offsetFromMid * driftStepPx;

  // Optional subtle swing
  const strength = Math.min(1, Math.abs(offsetFromMid) / 2); // 0 at center, 1 at ends
  const nudge = travelDir * directionalNudgePx * strength;

  const translateX = baseTranslateX + nudge;

  return (
    <div
      className={[
        "fixed top-0 bottom-0 z-[9999] flex flex-col items-center justify-center",
        "bg-white",
        open ? "opacity-100" : "opacity-0 pointer-events-none",
        "transition-opacity duration-150",
      ].join(" ")}
      style={{
        left: sidebarOffset,
        width: `calc(100vw - ${sidebarOffset}px)`,
      }}
      aria-hidden={!open}
    >
      {/* moving image block */}
      <div
        className="flex items-center justify-center"
        style={{
          transform: `translateX(${translateX}px)`,
          transition: `transform ${driftTransitionMs}ms ease-out`,
        }}
      >
        <div className="w-[320px] rounded-xl overflow-hidden">
          <div className="relative w-full aspect-square">
            <Image
              src={frames[idx]}
              alt=""
              fill
              sizes="320px"
              priority
              draggable={false}
              className="object-contain"
            />
          </div>
        </div>
      </div>

      {/* fixed text */}
      <div className="mt-8 text-5xl font-semibold text-[#3e54cf]">
        Loading
        <span className="inline-block w-14 text-left">{".".repeat(dots)}</span>
      </div>
    </div>
  );
}
