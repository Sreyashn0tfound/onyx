import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, interpolate } from "remotion";
import { COPY } from "../copy";
import { APPLE, BlurWords, Bg, Cursor, Glass, INK, Pixels, SANS, SERIF, SMOOTH, Sticky, VIOLET, asset, glass, tw, typed } from "../lib";

/* ================================================================== */
/* Shared: the Onyx "prompt" UI (used inside the flying window AND as  */
/* the full-screen scene, so the zoom-through is seamless)             */
/* ================================================================== */
export const PromptBar: React.FC<{ text: string; width?: number; caret?: boolean; avatar?: boolean; pressed?: number; blurText?: number }> = ({
  text, width = 1000, caret = false, avatar = false, pressed = 0, blurText = 0,
}) => (
  <div style={{ ...glass(0.62, 30), width, height: 84, borderRadius: 42, display: "flex", alignItems: "center", padding: "0 14px 0 22px", boxSizing: "border-box", gap: 16, position: "relative", overflow: "hidden" }}>
    <div style={{ width: 34, height: 34, borderRadius: 17, border: "1.5px solid rgba(0,0,0,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#666", fontSize: 22, fontFamily: SANS }}>+</div>
    <div style={{ width: 34, height: 42, borderRadius: 6, background: "linear-gradient(180deg,#fff,#f1eefc)", border: "1.5px solid rgba(139,92,246,0.45)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: VIOLET, fontFamily: SANS, fontWeight: 700 }}>CV</div>
    <div style={{ flex: 1, fontFamily: SANS, fontSize: 24, color: INK, whiteSpace: "nowrap", overflow: "hidden", filter: `blur(${blurText}px)` }}>
      {text}{caret && <span style={{ display: "inline-block", width: 2, height: 26, background: VIOLET, marginLeft: 2, verticalAlign: "middle" }} />}
    </div>
    {avatar ? (
      <Img src={asset("prop_onyx_crystal.png")} style={{ width: 56, height: 56, borderRadius: 28, objectFit: "cover", background: "#0b0b10", padding: 6, boxSizing: "border-box" }} />
    ) : (
      <div style={{ width: 56, height: 56, borderRadius: 28, background: "#111", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 26, transform: `scale(${1 - pressed * 0.12})`, boxShadow: "0 8px 20px rgba(0,0,0,0.25)" }}>&rarr;</div>
    )}
  </div>
);

const PromptHeading: React.FC<{ opacity?: number }> = ({ opacity = 1 }) => (
  <div style={{ textAlign: "center", opacity }}>
    <div style={{ fontFamily: SERIF, fontSize: 72, color: INK, letterSpacing: -1 }}>{COPY.promptTitle}</div>
    <div style={{ fontFamily: SANS, fontSize: 20, color: "#6b6b70", marginTop: 6 }}>{COPY.promptSub}</div>
  </div>
);

/** Miniature app window (sidebar + prompt) used in the opening fly-in. */
const AppWindow: React.FC = () => (
  <div style={{ width: 1280, height: 760, borderRadius: 26, overflow: "hidden", position: "relative", ...glass(0.72, 30) }}>
    <Img src={asset("bg_soft_blur.png")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
    {/* traffic lights */}
    <div style={{ position: "absolute", top: 18, left: 20, display: "flex", gap: 8 }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}
    </div>
    {/* sidebar */}
    <div style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: 230, ...glass(0.45, 20), borderRadius: 0, borderWidth: "0 1px 0 0", padding: "60px 20px", boxSizing: "border-box", fontFamily: SANS, fontSize: 15, color: "#444" }}>
      <div style={{ fontWeight: 700, fontSize: 20, color: INK, marginBottom: 26 }}>Onyx<span style={{ color: VIOLET }}>.</span></div>
      {["New goal", "Roadmap", "Diva tutor", "Black Hole Arena", "Boss Panel", "Reports"].map((t, i) => (
        <div key={t} style={{ padding: "9px 12px", borderRadius: 10, marginBottom: 4, background: i === 0 ? "rgba(139,92,246,0.12)" : "transparent", color: i === 0 ? VIOLET : "#555", fontWeight: i === 0 ? 600 : 400 }}>{t}</div>
      ))}
    </div>
    <div style={{ position: "absolute", left: 230, right: 0, top: 0, bottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, transform: "scale(0.82)" }}>
      <PromptHeading />
      <PromptBar text="" width={860} caret />
    </div>
  </div>
);

/* ================================================================== */
/* SCENE 1 — Landscape hook + window fly-in + zoom-through (0–140)     */
/* ================================================================== */
export const SceneHook: React.FC = () => {
  const f = useCurrentFrame();
  const bars = tw(f, [0, 16], [50, 0], SMOOTH); // letterbox opening (in %)
  // flying window
  const fly = tw(f, [82, 116], [0, 1]);
  const zoom = tw(f, [118, 140], [0, 1], Easing2);
  const winScale = interpolate(fly, [0, 1], [0.38, 0.62]) * interpolate(zoom, [0, 1], [1, 2.6]);
  const textOut = f > 78;

  return (
    <AbsoluteFill style={{ background: "#000", clipPath: `inset(${bars}% 0 ${bars}% 0)` }}>
      <Bg name="bg_landscape.png" from={1.14} to={1.04} dur={140} style={{ filter: `blur(${zoom * 8}px)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.35) 100%)" }} />

      {/* Hook copy */}
      {!textOut && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center", color: "#fff", fontFamily: SERIF, fontSize: 64, lineHeight: 1.08, textShadow: "0 4px 30px rgba(0,0,0,0.35)", paddingBottom: 60 }}>
          {f < 32 ? (
            <BlurWords text={COPY.hook1} start={8} stagger={3} out={24} />
          ) : (
            <div>
              <BlurWords text={COPY.hook2a} start={32} stagger={2.5} out={70} /><br />
              <BlurWords text={COPY.hook2b} start={44} stagger={2.5} out={70} />
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* 3D glass app window flies up and settles, then we dive into it */}
      {f >= 80 && (
        <AbsoluteFill style={{ perspective: 1600, alignItems: "center", justifyContent: "center" }}>
          <div style={{
            transform: `translateY(${interpolate(fly, [0, 1], [700, 40])}px) rotateX(${interpolate(fly, [0, 1], [58, 0])}deg) rotateZ(${interpolate(fly, [0, 1], [-14, 0])}deg) rotateY(${interpolate(fly, [0, 1], [-20, 0])}deg) scale(${winScale})`,
            opacity: interpolate(fly, [0, 0.15], [0, 1], { extrapolateRight: "clamp" }),
            transformStyle: "preserve-3d", position: "relative",
          }}>
            <AppWindow />
            <Sticky label="Google" doodle={"\u{1F3AF}"} size={150} rot={-14 + fly * 6}
              style={{ left: -90, bottom: 40 + (1 - fly) * 200, transform: `rotate(${-14 + fly * 8}deg) translateZ(80px)` }} />
            <Sticky label="O(n)" doodle={"\u2714\uFE0F"} size={120} rot={18}
              style={{ right: -50, top: -60 - (1 - fly) * 220, transform: `rotate(${18 - fly * 10}deg) translateZ(120px)` }} />
          </div>
        </AbsoluteFill>
      )}
      {/* whiteout of the dive */}
      <AbsoluteFill style={{ background: "#f3f1f4", opacity: tw(f, [128, 140], [0, 1]) }} />
    </AbsoluteFill>
  );
};
function Easing2(t: number) { return t * t * t; } // ease-in for the dive

/* ================================================================== */
/* SCENE 2 — Prompt: type goal, zoom to send, click, thinking (0–230)  */
/* ================================================================== */
export const ScenePrompt: React.FC = () => {
  const f = useCurrentFrame();
  const settle = tw(f, [0, 18], [0, 1]);
  const txt = typed(f, COPY.promptTyped, 14, 0.85);
  // camera: zoom into send button (right side of bar) then back out
  const zIn = tw(f, [100, 128], [0, 1], SMOOTH);
  const zOut = tw(f, [150, 168], [0, 1], SMOOTH);
  const z = zIn * (1 - zOut);
  const camScale = interpolate(settle, [0, 1], [1.35, 1]) * (1 + z * 1.5);
  const camX = -z * 955;
  const camY = -z * 30;
  const press = tw(f, [138, 142], [0, 1]) * (1 - tw(f, [143, 148], [0, 1]));
  // after send: bar moves up, heading fades, response card appears
  const sent = tw(f, [160, 185], [0, 1]);
  const resp = tw(f, [172, 195], [0, 1]);
  // cursor path
  const cx = f < 110 ? interpolate(f, [0, 60, 110], [1180, 1240, 1300], { extrapolateRight: "clamp" }) : f < 150 ? interpolate(f, [110, 134], [1300, 1398], { extrapolateRight: "clamp", easing: APPLE }) : interpolate(f, [150, 200], [1398, 560], { extrapolateRight: "clamp", easing: APPLE });
  const cy = f < 110 ? interpolate(f, [0, 60, 110], [700, 680, 650], { extrapolateRight: "clamp" }) : f < 150 ? interpolate(f, [110, 134], [650, 546], { extrapolateRight: "clamp", easing: APPLE }) : interpolate(f, [150, 200], [546, 640], { extrapolateRight: "clamp", easing: APPLE });
  const shimmer = ((f - 170) * 2.2) % 200;

  return (
    <AbsoluteFill style={{ background: "#efedf2", overflow: "hidden" }}>
      <Bg name="bg_soft_blur.png" from={1.1} to={1.25} dur={230} />
      <AbsoluteFill style={{ transform: `translate(${camX}px, ${camY}px) scale(${camScale})`, filter: `blur(${(1 - settle) * 10}px)` }}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 34, transform: `translateY(${-sent * 150}px)` }}>
          <PromptHeading opacity={1 - sent} />
          <div style={{ position: "relative", transform: `scale(${1 - sent * 0.08})` }}>
            <PromptBar text={txt} caret={f < 100} pressed={press} avatar={f > 150} blurText={tw(f, [148, 156], [0, 6]) * (1 - tw(f, [156, 166], [0, 1]))} />
            <Pixels start={88} dur={16} seed="bar" cols={70} rows={6} style={{ borderRadius: 42, overflow: "hidden" }} />
          </div>
          {/* Response / thinking card */}
          <div style={{ opacity: resp, transform: `translateY(${(1 - resp) * 40}px)`, position: "relative" }}>
            <Glass radius={26} opacity={0.5} style={{ width: 920, height: 92, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
              <span style={{
                fontFamily: SANS, fontSize: 24, fontWeight: 500,
                background: `linear-gradient(90deg, #9a9aa2 ${shimmer - 40}%, ${VIOLET} ${shimmer - 10}%, #9a9aa2 ${shimmer + 20}%)`,
                WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
              }}>{COPY.thinking}&hellip;</span>
              <Pixels start={172} dur={20} seed="resp" cols={60} rows={5} color="rgba(220,80,80,0.7)" />
            </Glass>
          </div>
        </AbsoluteFill>
        <Cursor x={cx} y={cy} size={58} press={press} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
