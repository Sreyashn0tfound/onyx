import React from "react";
import { AbsoluteFill, Img, interpolate, random, useCurrentFrame } from "remotion";
import { COMPANIES, COPY, PANEL } from "../copy";
import { APPLE, BlurWords, Bg, CYAN, Cursor, Glass, HAND, INK, OnyxMark, Pixels, Redact, SANS, SERIF, SMOOTH, Sticky, VIOLET, asset, glass, tw, typed } from "../lib";
import { PromptBar } from "./Intro";

const Avatar: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ width: size, height: size, borderRadius: size / 2, background: "#0b0b10", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(0,0,0,0.25)", flexShrink: 0 }}>
    <Img src={asset("prop_onyx_crystal.png")} style={{ width: size * 0.7, height: size * 0.7, objectFit: "contain" }} />
  </div>
);

/* ================================================================== */
/* SCENE 7 — Sam's answer card: close-up redaction, then pull back     */
/* ================================================================== */
export const SceneResult: React.FC = () => {
  const f = useCurrentFrame();
  const pull = tw(f, [42, 62], [0, 1], SMOOTH);
  const cam = interpolate(pull, [0, 1], [2.05, 1]);
  const camX = interpolate(pull, [0, 1], [560, 0]);
  const camY = interpolate(pull, [0, 1], [-60, 0]);
  const enter = tw(f, [0, 10], [0, 1]);
  const out = tw(f, [86, 95], [0, 1]);
  const bob = Math.sin(f / 10) * 6;
  return (
    <AbsoluteFill style={{ background: "#efedf2", overflow: "hidden" }}>
      <Bg name="bg_soft_blur.png" from={1.2} to={1.1} dur={95} />
      <AbsoluteFill style={{ transform: `translate(${camX}px, ${camY}px) scale(${cam})`, opacity: enter * (1 - out), filter: `blur(${(1 - enter) * 10 + out * 10}px)` }}>
        <div style={{ position: "absolute", left: 480, top: 240, opacity: pull }}>
          <PromptBar text={COPY.promptTyped} width={960} avatar />
        </div>
        <Glass radius={30} opacity={0.62} style={{ position: "absolute", left: 480, top: 360, width: 960, height: 290, padding: "36px 40px", boxSizing: "border-box", display: "flex", gap: 26 }}>
          <Avatar size={74} />
          <div style={{ fontFamily: SANS, fontSize: 28, color: INK, lineHeight: 1.42 }}>
            <div>
              <span style={{ fontFamily: SERIF, fontStyle: "italic", color: VIOLET, fontSize: 32 }}>{COPY.resultHandle}</span>{" "}
              <Redact text={COPY.result1} start={4} per={1.6} />
            </div>
            <div><Redact text={COPY.result2} start={12} per={1.4} /></div>
            <div><Redact text={COPY.result3} start={22} per={1.6} /></div>
            <div style={{ marginTop: 18 }}><Redact text={COPY.result4} start={30} per={1.4} /></div>
          </div>
        </Glass>
        <div style={{ opacity: pull }}>
          <Sticky label="READY!" doodle={"\u2728"} size={140} rot={-16 + Math.sin(f / 9) * 3} style={{ left: 370, top: 600 + bob }} />
          <Sticky label="+1 node" doodle={"\u{1F44D}"} size={120} rot={10} style={{ left: 1400, top: 470 - bob }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 8+9 — Interview panel cards on a grass ledge, click, then     */
/* camera pans down under the ledge to "Get FAANG-ready." (0–90)       */
/* ================================================================== */
const PanelCard: React.FC<{ p: (typeof PANEL)[number]; pressed?: number; pixels?: boolean }> = ({ p, pressed = 0, pixels }) => {
  const featured = "featured" in p && p.featured;
  return (
    <Glass radius={30} opacity={featured ? 0.72 : 0.5} style={{ width: 520, height: 400, padding: 26, boxSizing: "border-box", position: "relative", overflow: "hidden", fontFamily: SANS }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: 28, background: `linear-gradient(135deg, ${p.grad[0]}, ${p.grad[1]})`, color: "#fff", fontWeight: 700, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center" }}>{p.initials}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: SERIF, fontSize: 32, color: INK, lineHeight: 1 }}>{p.name}</div>
          <div style={{ fontSize: 15, color: "#777", marginTop: 4 }}>{p.role}</div>
        </div>
        {featured && <div style={{ background: "#111", color: "#fff", fontSize: 13, padding: "6px 12px", borderRadius: 20 }}>Up first</div>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 22 }}>
        {p.stats.map(([a, b]) => (
          <div key={b} style={{ ...glass(0.5, 10), borderRadius: 14, padding: "12px 16px" }}>
            <div style={{ fontSize: 19, fontWeight: 600, color: INK }}>{a}</div>
            <div style={{ fontSize: 13, color: "#888" }}>{b}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        {["Complexity", "Edge cases", "Trade-offs"].map((t) => <div key={t} style={{ fontSize: 13, color: "#555", border: "1px solid rgba(0,0,0,0.15)", borderRadius: 20, padding: "5px 12px" }}>{t}</div>)}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
        <div style={{ flex: 1, textAlign: "center", fontSize: 16, padding: "13px 0", borderRadius: 26, border: "1px solid rgba(0,0,0,0.18)", color: INK }}>View brief</div>
        <div style={{ flex: 1, textAlign: "center", fontSize: 16, padding: "13px 0", borderRadius: 26, background: "#111", color: "#fff", transform: `scale(${1 - pressed * 0.08})` }}>Start interview</div>
      </div>
      {pixels && <Pixels start={36} dur={18} seed="card" cols={52} rows={40} color="rgba(220,80,80,0.55)" />}
    </Glass>
  );
};

export const ScenePanel: React.FC = () => {
  const f = useCurrentFrame();
  const rise = tw(f, [0, 16], [0, 1]);
  const push = tw(f, [14, 34], [0, 1], SMOOTH);
  const pan = tw(f, [48, 72], [0, 1], SMOOTH);
  const cam = interpolate(rise, [0, 1], [0.8, 1]) * interpolate(push, [0, 1], [1, 1.75]) * interpolate(pan, [0, 1], [1, 1 / 1.75]);
  const camX = interpolate(push, [0, 1], [0, -100]) * (1 - pan);
  const camY = interpolate(push, [0, 1], [0, 40]) * (1 - pan) - pan * 1080;
  const press = tw(f, [38, 41], [0, 1]) * (1 - tw(f, [42, 46], [0, 1]));
  const cursorX = interpolate(f, [10, 36], [1500, 1060], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: APPLE });
  const cursorY = interpolate(f, [10, 36], [980, 540], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: APPLE });
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#f4f2f6 0%, #ebe6ee 50%, #e6e0dc 100%)", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${camX}px, ${camY}px) scale(${cam})`, transformOrigin: "50% 50%" }}>
        {/* Stage A: cards on the ledge */}
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, perspective: 1800 }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 220 + (1 - rise) * 200, display: "flex", justifyContent: "center", gap: 36, transform: "rotateX(14deg)", transformStyle: "preserve-3d", opacity: rise }}>
            <div style={{ transform: "translateZ(-80px) rotateY(10deg)", filter: "blur(1px)" }}><PanelCard p={PANEL[0]} /></div>
            <div><PanelCard p={PANEL[1]} pressed={press} pixels /></div>
            <div style={{ transform: "translateZ(-80px) rotateY(-10deg)", filter: "blur(1px)" }}><PanelCard p={PANEL[2]} /></div>
          </div>
          <Img src={asset("prop_grass_ledge.png")} style={{ position: "absolute", left: -120, width: 2160, top: 560, filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.25))" }} />
          <Cursor x={cursorX} y={cursorY} size={60} press={press} />
        </div>
        {/* Stage B: tagline under the ledge */}
        <div style={{ position: "absolute", left: 0, top: 1080, width: 1920, height: 1080, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontFamily: SERIF, fontSize: 104, color: INK, letterSpacing: -1.5, }}>
            <BlurWords text={COPY.tagline1} start={56} stagger={4} dur={16} />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 10 — letters scatter and re-assemble into "Every round."      */
/* ================================================================== */
const ScatterText: React.FC<{ text: string; mode: "in" | "out"; start: number; dur: number; seed: string; size: number }> = ({ text, mode, start, dur, seed, size }) => {
  const f = useCurrentFrame();
  const raw = tw(f, [start, start + dur], [0, 1], mode === "in" ? APPLE : (t) => t * t);
  return (
    <div style={{ fontFamily: SERIF, fontSize: size, color: INK, letterSpacing: -1, whiteSpace: "pre" }}>
      {text.split("").map((ch, i) => {
        const d = Math.min(1, Math.max(0, raw * 1.3 - random(`${seed}${i}d`) * 0.3));
        const t = mode === "in" ? 1 - d : d; // t = how scattered
        const dx = (random(`${seed}${i}x`) - 0.5) * 1100 * t;
        const dy = (random(`${seed}${i}y`) - 0.5) * 700 * t;
        const sc = 1 + (random(`${seed}${i}s`) - 0.3) * 0.8 * t;
        return <span key={i} style={{ display: "inline-block", transform: `translate(${dx}px, ${dy}px) scale(${sc})`, filter: `blur(${t * 6 * random(`${seed}${i}b`)}px)`, opacity: 1 - t * 0.35 }}>{ch}</span>;
      })}
    </div>
  );
};

export const SceneEvery: React.FC = () => {
  const f = useCurrentFrame();
  const note = tw(f, [8, 44], [0, 1], SMOOTH);
  const out = tw(f, [50, 60], [0, 1]);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #f1ece8 0%, #ddd6d1 100%)", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        {f < 18 && <div style={{ position: "absolute" }}><ScatterText text={COPY.tagline1} mode="out" start={0} dur={18} seed="a" size={182} /></div>}
        <div style={{ position: "absolute", opacity: 1 - out, filter: `blur(${out * 12}px)` }}><ScatterText text={COPY.tagline2} mode="in" start={4} dur={26} seed="b" size={150} /></div>
      </AbsoluteFill>
      <Sticky label="Hired!" doodle={"\u{1F44D}"} size={150} rot={interpolate(note, [0, 1], [-30, 40])} style={{ left: interpolate(note, [0, 1], [1500, 1000]), top: interpolate(note, [0, 1], [-200, 1150]), filter: `blur(${note > 0.6 ? 3 : 0}px)` }} />
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 11 — "For every company on your list." + company sticky notes */
/* ================================================================== */
const NOTE_POS = [
  { x: 180, y: 150, r: -8 }, { x: 760, y: 110, r: 6 }, { x: 1500, y: 170, r: 10 },
  { x: 300, y: 700, r: 8 }, { x: 960, y: 760, r: -10 }, { x: 1560, y: 700, r: -6 },
];
export const SceneCompanies: React.FC = () => {
  const f = useCurrentFrame();
  const out = tw(f, [50, 64], [0, 1], (t) => t * t);
  const hand = f > 30; // "every" becomes handwritten (as in the reference)
  const italic = f > 15;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #f1ece8 0%, #ddd6d1 100%)", overflow: "hidden" }}>
      {COMPANIES.map((c, i) => {
        const p = NOTE_POS[i];
        const inn = tw(f, [i * 2, i * 2 + 16], [0, 1]);
        const sx = (p.x - 960) * (1 - inn) * 0.8;
        const sy = (p.y - 540) * (1 - inn) * 0.8;
        const ox = (960 - p.x) * out * 0.9;
        const oy = (540 - p.y) * out * 0.9;
        return (
          <Sticky key={c.label} label={c.label} doodle={c.doodle} size={150}
            style={{ left: p.x + sx + ox, top: p.y + sy + oy + Math.sin((f + i * 13) / 12) * 6, transform: `rotate(${p.r + (1 - inn) * 40 + out * 220 * (i % 2 ? 1 : -1)}deg) scale(${(0.6 + inn * 0.4) * (1 - out * 0.6)})`, opacity: inn * (1 - out), filter: `blur(${out * 4}px)` }} />
        );
      })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - out, filter: `blur(${out * 8}px)`, transform: `scale(${1 - out * 0.15})` }}>
        <div style={{ fontFamily: SERIF, fontSize: 96, color: INK, letterSpacing: -1 }}>
          <BlurWords text={COPY.tagline3a} start={0} />{" "}
          <span style={{ display: "inline-block", minWidth: 220, textAlign: "center", color: VIOLET, fontFamily: hand ? HAND : italic ? SERIF : SANS, fontStyle: italic && !hand ? "italic" : "normal", fontWeight: hand ? 700 : 500, fontSize: hand ? 118 : italic ? 104 : 86, transform: hand ? "rotate(-3deg)" : undefined }}>
            <BlurWords text={COPY.tagline3b} start={3} />
          </span>{" "}
          <BlurWords text={COPY.tagline3c} start={6} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 12 — Landscape + Onyx logo flies in + CTA pill + click        */
/* ================================================================== */
export const SceneLogo: React.FC = () => {
  const f = useCurrentFrame();
  const glyph = tw(f, [0, 26], [0, 1]);
  const word = tw(f, [10, 30], [0, 1]);
  const pill = tw(f, [14, 30], [0, 1]);
  const cta = typed(f, COPY.cta, 26, 0.9);
  const curIn = tw(f, [28, 56], [0, 1]);
  const press = tw(f, [60, 63], [0, 1]) * (1 - tw(f, [64, 68], [0, 1]));
  const fade = tw(f, [108, 124], [0, 1]);
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <Bg name="bg_landscape.png" from={1.02} to={1.1} dur={125} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0.15) 30%, rgba(0,0,0,0.45) 100%)" }} />
      <AbsoluteFill style={{ background: "#fff", opacity: tw(f, [0, 8], [0.85, 0]) }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 34, paddingBottom: 40 }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          {/* glyph flies in from lower-left with a trailing "string" */}
          <div style={{ transform: `translate(${(1 - glyph) * -520}px, ${(1 - glyph) * 300}px) rotate(${(1 - glyph) * -40}deg)`, opacity: glyph }}>
            <OnyxMark size={110} style={{ gap: 0 }} />
          </div>
          <svg width="600" height="300" style={{ position: "absolute", left: -560, top: 40, opacity: (1 - word) * glyph }}>
            <path d="M560 40 C 420 140, 260 120, 0 280" stroke="rgba(255,255,255,0.6)" strokeWidth="2" fill="none" strokeDasharray="6 8" />
          </svg>
        </div>
        <div style={{ ...glass(0.9, 20), borderRadius: 40, height: 60, minWidth: interpolate(pill, [0, 1], [90, 280]), padding: "0 30px", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 28, color: INK, opacity: pill, transform: `scale(${(0.9 + pill * 0.1) * (1 - press * 0.06)})` }}>
          {cta}
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", bottom: 90, width: "100%", textAlign: "center", fontFamily: SANS, fontSize: 18, color: "rgba(255,255,255,0.9)", letterSpacing: 0.5, opacity: tw(f, [20, 34], [0, 1]) }}>{COPY.url}</div>
      <Cursor x={interpolate(curIn, [0, 1], [1500, 1040])} y={interpolate(curIn, [0, 1], [1000, 620])} size={58} press={press} style={{ opacity: curIn > 0 ? 1 : 0 }} />
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 13 — Black end card                                           */
/* ================================================================== */
export const SceneEndCard: React.FC = () => {
  const f = useCurrentFrame();
  const a = tw(f, [4, 22], [0, 1]);
  const b = tw(f, [18, 32], [0, 1]);
  const c = tw(f, [28, 40], [0, 1]);
  const out = tw(f, [140, 157], [0, 1]);
  return (
    <AbsoluteFill style={{ background: "#000", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 26, opacity: 1 - out }}>
      <div style={{ position: "absolute", width: 900, height: 500, borderRadius: "50%", background: `radial-gradient(ellipse, ${VIOLET}33 0%, ${CYAN}11 40%, transparent 70%)`, filter: "blur(40px)", opacity: a }} />
      <div style={{ opacity: a, filter: `blur(${(1 - a) * 14}px)`, transform: `scale(${0.96 + a * 0.04})` }}>
        <OnyxMark size={96} />
      </div>
      <div style={{ opacity: b, transform: `translateY(${(1 - b) * 10}px)`, background: b > 0.6 ? "#fff" : "#888", color: "#111", fontFamily: SANS, fontWeight: 500, fontSize: 20, borderRadius: 30, padding: "10px 26px" }}>{COPY.endPill}</div>
      <div style={{ position: "absolute", bottom: 300, fontFamily: SANS, fontSize: 18, color: "rgba(255,255,255,0.85)", opacity: c }}>{COPY.url}</div>
    </AbsoluteFill>
  );
};
