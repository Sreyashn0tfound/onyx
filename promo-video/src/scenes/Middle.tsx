import React from "react";
import { AbsoluteFill, Img, interpolate, random, useCurrentFrame } from "remotion";
import { COPY } from "../copy";
import { BlurWords, Bg, Glass, INK, Pixels, Prop, Redact, SANS, SMOOTH, Sticky, VIOLET, shot, tw } from "../lib";

const Label: React.FC<{ text: string; style?: React.CSSProperties }> = ({ text, style }) => {
  const f = useCurrentFrame();
  const s = (f * 3) % 220;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: SANS, fontSize: 22, ...style }}>
      <span style={{ color: "#555", fontSize: 20 }}>&#10022;</span>
      <span style={{ background: `linear-gradient(90deg,#77777c ${s - 60}%, #d8d8de ${s - 30}%, #77777c ${s}%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{text}</span>
    </div>
  );
};

/* ================================================================== */
/* SCENE 3 — White flash, real product screenshots in glass (0–80)     */
/* ================================================================== */
const SHOTS = ["welcome.png", "signup.png", "arena.png", "dashboard.png", "login.png"];

export const SceneShots: React.FC = () => {
  const f = useCurrentFrame();
  const scroll = interpolate(f, [0, 80], [80, -1500]);
  const whip = tw(f, [62, 80], [0, 1], (t) => t * t);
  return (
    <AbsoluteFill style={{ background: "#f4efe8", overflow: "hidden" }}>
      <Bg name="bg_light_shadows.png" from={1.05} to={1.12} dur={80} />
      <Label text={COPY.analyzing} style={{ position: "absolute", top: 120, right: 330, opacity: tw(f, [6, 16], [0, 1]), transform: `scale(${1 + whip * 1.4}) translate(${-whip * 300}px, ${whip * 260}px)`, filter: `blur(${whip * 6}px)` }} />
      <AbsoluteFill style={{ perspective: 1800, transform: `translate(${-whip * 500}px, ${whip * 300}px)`, filter: `blur(${whip * 14}px)` }}>
        <div style={{ position: "absolute", left: 470, top: 0, transformStyle: "preserve-3d", transform: `rotateX(14deg) rotateY(-14deg) rotateZ(2deg) translateY(${scroll}px)` }}>
          {SHOTS.map((s, i) => {
            const y = i * 520;
            const focus = 1 - Math.min(1, Math.abs(y + scroll - 260) / 700);
            return (
              <Glass key={s} radius={22} opacity={0.4} style={{ position: "absolute", top: y, left: (i % 2) * 40, width: 940, height: 500, padding: 10, boxSizing: "border-box", filter: `blur(${(1 - focus) * 5}px)`, opacity: 0.55 + focus * 0.45 }}>
                <Img src={shot(s)} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 14, display: "block" }} />
                {/* glass reflection sweep */}
                <div style={{ position: "absolute", inset: 10, borderRadius: 14, background: "linear-gradient(115deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 35%, rgba(255,255,255,0) 70%, rgba(255,255,255,0.12) 100%)" }} />
              </Glass>
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#fff", opacity: tw(f, [0, 12], [1, 0]) }} />
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 4 — Redacted analysis checklist (0–95)                        */
/* ================================================================== */
export const SceneChecklist: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = interpolate(tw(f, [0, 22], [0, 1], SMOOTH), [0, 1], [2.7, 1]);
  const panX = interpolate(tw(f, [0, 22], [0, 1], SMOOTH), [0, 1], [520, 0]);
  const scrollY = interpolate(f, [0, 95], [60, -160]);
  const out = tw(f, [74, 90], [0, 1]);
  const star = tw(f, [80, 95], [0, 1]);
  const bob = Math.sin(f / 12) * 8;
  return (
    <AbsoluteFill style={{ background: "#f4efe8", overflow: "hidden" }}>
      <Bg name="bg_light_shadows.png" from={1.12} to={1.18} dur={95} style={{ transform: "scale(1.15) scaleX(-1)" }} />
      <AbsoluteFill style={{ transform: `translateX(${panX}px) scale(${zoom})`, filter: `blur(${out * 12}px)`, opacity: 1 - out * 0.4 }}>
        <div style={{ position: "absolute", left: 560, top: 130 + scrollY, fontFamily: SANS, fontSize: 21, color: "#3a3a3f", lineHeight: "44px" }}>
          {COPY.checklist.map((line, i) => {
            const s = i * 4 - 2;
            const done = f > s + 26;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, opacity: f >= s ? 1 : 0 }}>
                <div style={{ width: 18, height: 18, borderRadius: 9, border: `2.5px solid ${done ? VIOLET : "#2a2a2e"}`, background: done ? VIOLET : "transparent", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11 }}>{done ? "\u2713" : ""}</div>
                <Redact text={line} start={s} per={1.4} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <Prop name="prop_moss_ball.png" w={260} style={{ left: -40, bottom: -70 + bob, opacity: 1 - out }} />
      <Prop name="prop_pencil.png" w={300} style={{ right: -60, top: 300 - bob, transform: "rotate(-8deg)", opacity: 1 - out }} />
      {/* moss star pops in, setting up the next scene */}
      <Prop name="prop_moss_star.png" w={170} style={{ left: 875, top: 455, transform: `scale(${star}) rotate(${(1 - star) * -90}deg)`, opacity: star }} />
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 5 — Moss star -> Diva quote card with props (0–95)            */
/* ================================================================== */
export const SceneQuote: React.FC = () => {
  const f = useCurrentFrame();
  const open = tw(f, [0, 14], [0, 1]);
  // camera: push in hard, then pull back to reveal the props
  const cam = f < 14 ? interpolate(f, [0, 14], [1, 2.1], { extrapolateRight: "clamp", easing: SMOOTH }) : interpolate(f, [14, 30, 95], [2.1, 1, 0.96], { extrapolateRight: "clamp", easing: SMOOTH });
  const camX = f < 14 ? interpolate(f, [0, 14], [0, 260], { extrapolateRight: "clamp" }) : interpolate(f, [14, 30], [260, 0], { extrapolateRight: "clamp", easing: SMOOTH });
  const props = tw(f, [18, 36], [0, 1]);
  const out = tw(f, [82, 95], [0, 1]);
  const bob = (k: number) => Math.sin((f + k * 20) / 14) * 7;
  return (
    <AbsoluteFill style={{ background: "#f4efe8", overflow: "hidden" }}>
      <Bg name="bg_light_shadows.png" from={1.2} to={1.1} dur={95} />
      <AbsoluteFill style={{ transform: `translateX(${camX}px) scale(${cam})`, filter: `blur(${out * 14}px)`, opacity: 1 - out }}>
        <Label text={COPY.quoteLabel} style={{ position: "absolute", left: 470, top: 340, opacity: props }} />
        {/* stacked glass cards (back layers give depth) */}
        <div style={{ position: "absolute", left: interpolate(open, [0, 1], [860, 460]), top: 400, width: interpolate(open, [0, 1], [200, 1000]), height: 190, opacity: tw(f, [0, 6], [0, 1]) }}>
          <Glass radius={30} opacity={0.35} style={{ position: "absolute", inset: 0, transform: "translate(10px, 24px) scale(0.985)", background: "rgba(255,228,230,0.45)" }} />
          <Glass radius={30} opacity={0.4} style={{ position: "absolute", inset: 0, transform: "translate(5px, 12px) scale(0.99)" }} />
          <Glass radius={30} opacity={0.66} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 175, right: 40, top: 0, bottom: 0, display: "flex", alignItems: "center", fontFamily: SANS, fontSize: 31, color: INK, lineHeight: 1.35, opacity: tw(f, [6, 16], [0, 1]), filter: `blur(${tw(f, [6, 16], [8, 0])}px)` }}>
              {COPY.quote}
            </div>
          </Glass>
        </div>
        <Prop name="prop_moss_star.png" w={interpolate(open, [0, 1], [170, 150])} style={{ left: interpolate(open, [0, 1], [875, 485]), top: interpolate(open, [0, 1], [455, 415]), transform: `rotate(${interpolate(f, [0, 95], [0, 10])}deg)` }} />
        {/* props */}
        <div style={{ opacity: props, transform: `scale(${0.8 + props * 0.2})`, position: "absolute", inset: 0 }}>
          <Prop name="prop_duck.png" w={130} style={{ left: 1040, top: 230 + bob(1) }} />
          <Prop name="prop_pencil.png" w={260} style={{ left: 1150, top: 200 + bob(2), transform: "rotate(-20deg)" }} />
          <Prop name="prop_moss_star.png" w={170} style={{ left: 1370, top: 250 + bob(3), transform: "rotate(18deg)" }} />
          <Prop name="prop_moss_star.png" w={150} style={{ left: 330, top: 540 + bob(4), transform: "rotate(-24deg)" }} />
          <Prop name="prop_moss_star.png" w={130} style={{ left: 1300, top: 560 + bob(5), transform: "rotate(30deg)" }} />
          <Sticky label="O(n) ✓" doodle={"\u270F\uFE0F"} size={130} rot={12} style={{ left: 1170, top: 520 + bob(6) }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ================================================================== */
/* SCENE 6 — "Weighing your code, complexity…" over pixel grid (0–50)  */
/* ================================================================== */
export const SceneComparing: React.FC = () => {
  const f = useCurrentFrame();
  const grid = tw(f, [8, 24], [0, 1]);
  const cells: React.ReactNode[] = [];
  const size = 34;
  for (let y = 0; y < 1080 / size; y++)
    for (let x = 0; x < 1920 / size; x++) {
      const r = random(`g${x}-${y}`);
      const on = r < grid * 0.9 && random(`g${x}-${y}-${Math.floor(f / 3)}`) > 0.15;
      if (!on) continue;
      cells.push(<div key={`${x}-${y}`} style={{ position: "absolute", left: x * size + 2, top: y * size + 2, width: size - 4, height: size - 4, border: "1px solid rgba(255,255,255,0.75)", borderRadius: 4, background: r > 0.85 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.12)" }} />);
    }
  const out = tw(f, [42, 50], [0, 1]);
  let idx = 0;
  return (
    <AbsoluteFill style={{ background: "#f2ede7", overflow: "hidden" }}>
      <Bg name="bg_light_shadows.png" from={1.1} to={1.14} dur={50} style={{ filter: "blur(6px)" }} />
      <AbsoluteFill>{cells}</AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: SANS, fontSize: 46, fontWeight: 500, letterSpacing: -0.5, opacity: 1 - out, filter: `blur(${out * 10}px)` }}>
        <div>
          {COPY.comparing.map((w, i) => {
            const key = COPY.comparingKeys.includes(w.replace(/[,.]/g, ""));
            const k = key ? idx++ : -1;
            const lit = key && f > 16 + k * 5;
            return (
              <span key={i} style={{ color: lit ? "#4c1d95" : VIOLET, fontWeight: lit ? 700 : 500, transition: "none" }}>
                <BlurWords text={w} start={2 + i * 2} dur={10} />{" "}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <Pixels start={0} dur={14} seed="cmp" cols={48} rows={27} color="rgba(255,255,255,0.8)" />
    </AbsoluteFill>
  );
};
