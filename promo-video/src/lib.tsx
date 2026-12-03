import React from "react";
import { Easing, interpolate, random, useCurrentFrame, staticFile, Img } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadHand } from "@remotion/google-fonts/Caveat";

export const SERIF = loadSerif().fontFamily;
export const SANS = loadInter("normal", { weights: ["400", "500", "600", "700"] }).fontFamily;
export const HAND = loadHand("normal", { weights: ["500", "700"] }).fontFamily;

export const FPS = 30;
export const VIOLET = "#8b5cf6";
export const CYAN = "#22b8f0";
export const INK = "#1c1c1e";

/** Apple-like "ease out expo-ish" curve used everywhere. */
export const APPLE = Easing.bezier(0.22, 1, 0.36, 1);
export const SMOOTH = Easing.bezier(0.65, 0, 0.35, 1);

/** Clamped interpolate with the Apple curve by default. */
export const tw = (
  f: number,
  [a, b]: [number, number],
  [from, to]: [number, number],
  ease: (t: number) => number = APPLE
) => interpolate(f, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

export const asset = (n: string) => staticFile(`assets/${n}`);
export const shot = (n: string) => staticFile(`shots/${n}`);

/* ------------------------------------------------------------------ */
/* Frosted glass (Apple "material") panel                              */
/* ------------------------------------------------------------------ */
export const glass = (opacity = 0.55, blur = 28, dark = false): React.CSSProperties => ({
  background: dark ? `rgba(28,28,30,${opacity})` : `rgba(255,255,255,${opacity})`,
  backdropFilter: `blur(${blur}px) saturate(180%)`,
  WebkitBackdropFilter: `blur(${blur}px) saturate(180%)`,
  border: dark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(255,255,255,0.75)",
  boxShadow: dark
    ? "0 30px 80px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12)"
    : "0 30px 70px rgba(40,30,60,0.16), 0 6px 18px rgba(40,30,60,0.08), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(0,0,0,0.04)",
});

export const Glass: React.FC<{ style?: React.CSSProperties; opacity?: number; blur?: number; dark?: boolean; radius?: number; children?: React.ReactNode }> = ({
  style, opacity, blur, dark, radius = 28, children,
}) => <div style={{ borderRadius: radius, ...glass(opacity, blur, dark), ...style }}>{children}</div>;

/* ------------------------------------------------------------------ */
/* Word-by-word blur-in text (the reference's signature title reveal)  */
/* ------------------------------------------------------------------ */
export const BlurWords: React.FC<{
  text: string; start: number; stagger?: number; dur?: number; style?: React.CSSProperties;
  out?: number; highlight?: Record<string, React.CSSProperties>;
}> = ({ text, start, stagger = 3, dur = 14, style, out, highlight = {} }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const outT = out !== undefined ? tw(f, [out, out + 10], [0, 1], SMOOTH) : 0;
  return (
    <span style={{ display: "inline", ...style }}>
      {words.map((w, i) => {
        const s = start + i * stagger;
        const t = tw(f, [s, s + dur], [0, 1]);
        const clean = w.replace(/[.,!?]/g, "");
        return (
          <span key={i} style={{
            display: "inline-block", whiteSpace: "pre",
            opacity: t * (1 - outT),
            filter: `blur(${(1 - t) * 14 + outT * 16}px)`,
            transform: `translateY(${(1 - t) * 18}px) scale(${1 + outT * 0.04})`,
            ...(highlight[clean] || {}),
          }}>{w}{i < words.length - 1 ? " " : ""}</span>
        );
      })}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Typewriter                                                          */
/* ------------------------------------------------------------------ */
export const typed = (f: number, text: string, start: number, cps = 1.4) =>
  text.slice(0, Math.max(0, Math.min(text.length, Math.floor((f - start) * cps))));

/* ------------------------------------------------------------------ */
/* Redacted reveal: words show as black bars, then flip to text        */
/* ------------------------------------------------------------------ */
export const Redact: React.FC<{ text: string; start: number; per?: number; style?: React.CSSProperties; bar?: string }> = ({
  text, start, per = 1.6, style, bar = "#111",
}) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  return (
    <span style={style}>
      {words.map((w, i) => {
        const appear = start + i * per * 0.6;
        const reveal = start + 6 + i * per;
        const visible = f >= appear;
        const shown = f >= reveal;
        const grey = random(`${text}-${i}`) > 0.7;
        return (
          <span key={i} style={{
            display: "inline-block", whiteSpace: "pre", position: "relative",
            opacity: visible ? 1 : 0,
          }}>
            <span style={{ color: shown ? undefined : "transparent" }}>{w}</span>
            {!shown && visible && (
              <span style={{ position: "absolute", inset: "12% 2px 8% 0", background: grey ? "rgba(0,0,0,0.22)" : bar, borderRadius: 2 }} />
            )}
            {i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Pixel dissolve overlay (little squares flickering over an element)  */
/* ------------------------------------------------------------------ */
export const Pixels: React.FC<{ start: number; dur: number; cols?: number; rows?: number; color?: string; seed?: string; style?: React.CSSProperties }> = ({
  start, dur, cols = 60, rows = 8, color = "rgba(139,92,246,0.9)", seed = "px", style,
}) => {
  const f = useCurrentFrame();
  if (f < start || f > start + dur) return null;
  const p = (f - start) / dur;
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const r = random(`${seed}-${x}-${y}`);
      const wave = x / cols;
      const on = Math.abs(wave - p) < 0.25 && random(`${seed}-${x}-${y}-${Math.floor(f / 2)}`) > 0.45;
      if (!on) continue;
      cells.push(<div key={`${x}-${y}`} style={{
        position: "absolute", left: `${(x / cols) * 100}%`, top: `${(y / rows) * 100}%`,
        width: `${100 / cols}%`, height: `${100 / rows}%`, background: color, opacity: 0.25 + r * 0.6,
      }} />);
    }
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", ...style }}>{cells}</div>;
};

/* ------------------------------------------------------------------ */
/* Mac hand cursor with big soft drop shadow                            */
/* ------------------------------------------------------------------ */
export const Cursor: React.FC<{ x: number; y: number; size?: number; press?: number; style?: React.CSSProperties }> = ({ x, y, size = 64, press = 0, style }) => (
  <div style={{ position: "absolute", left: x, top: y, width: size, height: size, transform: `scale(${1 - press * 0.15})`, transformOrigin: "30% 10%", zIndex: 50, ...style }}>
    <div style={{ position: "absolute", left: size * 0.25, top: size * 0.7, width: size * 0.7, height: size * 1.1, borderRadius: "50%", background: "rgba(0,0,0,0.55)", filter: `blur(${size * 0.22}px)`, transform: "rotate(-20deg)" }} />
    <svg viewBox="0 0 32 32" width={size} height={size} style={{ position: "relative" }}>
      <path d="M11 3.5c1.2 0 2.1.9 2.1 2.1v8.2l.6-.1V11c0-1.1.9-2 2-2s2 .9 2 2v2.6l.5-.1v-1.4c0-1.1.9-2 2-2s2 .9 2 2v2.1l.4-.1c0-1 .9-1.8 1.9-1.8 1.1 0 2 .9 2 2v6.2c0 4.6-3.2 8.5-8 8.5h-1.4c-2.6 0-4.4-1-6-3l-4.6-6c-.7-.9-.5-2.1.4-2.8.9-.6 2-.5 2.7.3l1.3 1.5V5.6c0-1.2.9-2.1 2.1-2.1z"
        fill="#fff" stroke="#111" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14.5 18v5M18 18v5M21.5 18v5" stroke="#111" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  </div>
);

/* ------------------------------------------------------------------ */
/* Sticky note (paper, handwriting, doodle)                             */
/* ------------------------------------------------------------------ */
export const Sticky: React.FC<{ label: string; doodle?: string; size?: number; rot?: number; style?: React.CSSProperties; color?: string }> = ({
  label, doodle, size = 120, rot = 0, style, color = "#fdf3b0",
}) => (
  <div style={{
    position: "absolute", width: size, height: size, transform: `rotate(${rot}deg)`,
    background: `linear-gradient(160deg, ${color} 0%, #f6e48c 100%)`,
    boxShadow: "0 18px 30px rgba(60,40,0,0.18), 0 2px 4px rgba(60,40,0,0.15), inset 0 -12px 18px rgba(200,160,40,0.18)",
    borderRadius: 3, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    fontFamily: HAND, color: "#3a3320", textAlign: "center", lineHeight: 1, padding: size * 0.08, boxSizing: "border-box",
    ...style,
  }}>
    <div style={{ fontSize: size * 0.2, fontWeight: 700 }}>{label}</div>
    {doodle && <div style={{ fontSize: size * 0.3, marginTop: size * 0.04, filter: "grayscale(1) contrast(1.4)", opacity: 0.75 }}>{doodle}</div>}
  </div>
);

/** Image prop (generated 3D assets), with subtle shadow. */
export const Prop: React.FC<{ name: string; w: number; style?: React.CSSProperties }> = ({ name, w, style }) => (
  <Img src={asset(name)} style={{ position: "absolute", width: w, filter: "drop-shadow(0 20px 25px rgba(0,0,0,0.18))", ...style }} />
);

/** Full-frame background image with slow Ken Burns drift. */
export const Bg: React.FC<{ name: string; from?: number; to?: number; dur?: number; style?: React.CSSProperties }> = ({ name, from = 1.05, to = 1.12, dur = 150, style }) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, dur], [from, to], { extrapolateRight: "clamp" });
  return <Img src={asset(name)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: `scale(${s})`, ...style }} />;
};

/** Onyx wordmark: crystal glyph + "Onyx." */
export const OnyxMark: React.FC<{ size?: number; color?: string; style?: React.CSSProperties }> = ({ size = 80, color = "#fff", style }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.22, color, fontFamily: SANS, fontWeight: 600, fontSize: size, letterSpacing: -size * 0.03, ...style }}>
    <svg viewBox="0 0 40 40" width={size * 0.95} height={size * 0.95}>
      <defs>
        <linearGradient id="og" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CYAN} /><stop offset="1" stopColor={VIOLET} />
        </linearGradient>
      </defs>
      <path d="M20 2 L35 12 L32 30 L20 38 L8 30 L5 12 Z" fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 2 L20 38 M5 12 L32 30 M35 12 L8 30" stroke="url(#og)" strokeWidth="1.6" opacity="0.9" />
      <circle cx="20" cy="20" r="3" fill="url(#og)" />
    </svg>
    <span>Onyx<span style={{ color: VIOLET }}>.</span></span>
  </div>
);

