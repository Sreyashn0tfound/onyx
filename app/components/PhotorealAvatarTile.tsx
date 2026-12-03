'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Volume2, Sparkles, Radio } from 'lucide-react';

export type PersonaKey = 'shaun' | 'jacob' | 'asha' | 'diva';

interface PersonaRigConfig {
  id: PersonaKey;
  name: string;
  role: string;
  voiceLabel: string;
  accentColor: string;
  neutralUrl: string;
  talkSmallUrl: string;
  talkOpenUrl: string;
  blinkUrl: string;
  idleVideoUrl: string;
  talkingVideoUrl: string;
  phaseOffset: number;
}

export const PERSONA_CONFIGS: Record<PersonaKey, PersonaRigConfig> = {
  shaun: {
    id: 'shaun',
    name: 'Shaun',
    role: 'Tech Lead • Algorithms & Big-O',
    voiceLabel: 'en-US-GuyNeural',
    accentColor: '#38bdf8',
    neutralUrl: '/avatars/shaun.jpg?v=simli3',
    talkSmallUrl: '/avatars/shaun_talk_small.jpg?v=simli3',
    talkOpenUrl: '/avatars/shaun_talk_open.jpg?v=simli3',
    blinkUrl: '/avatars/shaun_blink.jpg?v=simli3',
    idleVideoUrl: '/avatars/shaun_idle.mp4',
    talkingVideoUrl: '/avatars/shaun_talking.mp4',
    phaseOffset: 0.0,
  },
  jacob: {
    id: 'jacob',
    name: 'Elena',
    role: 'Principal System Architect',
    voiceLabel: 'en-GB-SoniaNeural',
    accentColor: '#a855f7',
    neutralUrl: '/avatars/jacob.jpg?v=simli3',
    talkSmallUrl: '/avatars/jacob_talk_small.jpg?v=simli3',
    talkOpenUrl: '/avatars/jacob_talk_open.jpg?v=simli3',
    blinkUrl: '/avatars/jacob_blink.jpg?v=simli3',
    idleVideoUrl: '/avatars/jacob_idle.mp4',
    talkingVideoUrl: '/avatars/jacob_talking.mp4',
    phaseOffset: 2.1,
  },
  asha: {
    id: 'asha',
    name: 'Asha',
    role: 'HR Director • Composure & STAR',
    voiceLabel: 'en-US-MichelleNeural',
    accentColor: '#10b981',
    neutralUrl: '/avatars/asha.jpg?v=simli3',
    talkSmallUrl: '/avatars/asha_talk_small.jpg?v=simli3',
    talkOpenUrl: '/avatars/asha_talk_open.jpg?v=simli3',
    blinkUrl: '/avatars/asha_blink.jpg?v=simli3',
    idleVideoUrl: '/avatars/asha_idle.mp4',
    talkingVideoUrl: '/avatars/asha_talking.mp4',
    phaseOffset: 4.3,
  },
  diva: {
    id: 'diva',
    name: 'Diva',
    role: 'AI Socratic Tutor • Theory & Code',
    voiceLabel: 'en-US-JennyNeural',
    accentColor: '#c084fc',
    neutralUrl: '/avatars/diva.jpg?v=simli3',
    talkSmallUrl: '/avatars/diva_talk_small.jpg?v=simli3',
    talkOpenUrl: '/avatars/diva_talk_open.jpg?v=simli3',
    blinkUrl: '/avatars/diva_blink.jpg?v=simli3',
    idleVideoUrl: '/avatars/diva_idle.mp4',
    talkingVideoUrl: '/avatars/diva_talking.mp4',
    phaseOffset: 1.4,
  },
};

/** Shared singleton WeakMap so multiple tiles can tap into the same <audio> element safely */
const audioGraphMap = new WeakMap<
  HTMLAudioElement,
  { ctx: AudioContext; analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }
>();

function getOrCreateAudioAnalyser(audioEl: HTMLAudioElement) {
  const existing = audioGraphMap.get(audioEl);
  if (existing) {
    if (existing.ctx.state === 'suspended') {
      existing.ctx.resume().catch(() => {});
    }
    return existing;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const source = ctx.createMediaElementSource(audioEl);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.55;
  source.connect(analyser);
  analyser.connect(ctx.destination);
  const data = new Uint8Array(analyser.frequencyBinCount);
  const entry = { ctx, analyser, data };
  audioGraphMap.set(audioEl, entry);
  return entry;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Multi-texture photorealistic viseme & blink blending shader (ZERO procedural/fake mouth drawing!)
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform sampler2D u_texNeutral;
uniform sampler2D u_texSmall;
uniform sampler2D u_texOpen;
uniform sampler2D u_texBlink;

uniform float u_open;       // 0.0 (closed) .. 0.45 (small conversational) .. 1.0 (full open vowel)
uniform float u_blink;      // 0.0 (eyes open) .. 1.0 (eyes closed)
uniform vec2 u_headShift;
uniform float u_headTilt;
uniform float u_breath;

void main() {
  // Subtle natural head & torso motion around the chest/neck pivot (0.5, 0.78),
  // faded smoothly near the 16:9 frame borders so the office background stays rock-solid
  vec2 dCenter = (v_uv - vec2(0.5, 0.52)) / vec2(0.32, 0.44);
  float personMask = exp(-dot(dCenter, dCenter) * 1.15);

  vec2 pivot = vec2(0.5, 0.78);
  vec2 p = v_uv - pivot;
  p.y += u_breath * 0.0045 * personMask;
  float angle = u_headTilt * personMask;
  float c = cos(angle);
  float s = sin(angle);
  p = mat2(c, -s, s, c) * p;
  p -= u_headShift * personMask;
  vec2 uv = clamp(p + pivot, 0.002, 0.998);

  vec4 cNeutral = texture2D(u_texNeutral, uv);
  vec4 cSmall   = texture2D(u_texSmall, uv);
  vec4 cOpen    = texture2D(u_texOpen, uv);
  vec4 cBlink   = texture2D(u_texBlink, uv);

  // 1. Photorealistic 3-state mouth viseme interpolation:
  //    0.0 -> 0.42 blends Neutral -> TalkSmall (consonants & light vowels)
  //    0.42 -> 1.00 blends TalkSmall -> TalkOpen (strong open vowels "ah"/"oh")
  float wSmall = smoothstep(0.03, 0.42, u_open);
  float wOpen  = smoothstep(0.38, 0.92, u_open);

  vec4 col = mix(cNeutral, cSmall, wSmall);
  col = mix(col, cOpen, wOpen);

  // 2. Photorealistic eye blink overlay (only affects upper face y < 0.42 where eyes reside)
  float eyeRegionMask = 1.0 - smoothstep(0.38, 0.45, uv.y);
  col = mix(col, cBlink, u_blink * eyeRegionMask);

  gl_FragColor = col;
}
`;

export interface PhotorealAvatarTileProps {
  persona: PersonaKey;
  isActiveSpeaker: boolean;
  isSpeaking: boolean;
  isSatisfied?: boolean;
  showSatisfactionBadge?: boolean;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  /** Real-time normalized [0..1] speaking energy from Gemini Live PCM stream */
  liveAudioLevelRef?: React.RefObject<number>;
  /** Optional Simli WebRTC video/audio refs for neural lip-sync */
  simliVideoRef?: React.RefObject<HTMLVideoElement | null>;
  simliAudioRef?: React.RefObject<HTMLAudioElement | null>;
  simliActive?: boolean;
  /** Subtle mood indicator from the Mood Engine */
  moodLabel?: 'happy' | 'neutral' | 'sad' | 'annoyed' | 'angry';
  compact?: boolean;
  className?: string;
}

export default function PhotorealAvatarTile({
  persona,
  isActiveSpeaker,
  isSpeaking,
  isSatisfied = false,
  showSatisfactionBadge = true,
  audioRef,
  liveAudioLevelRef,
  simliVideoRef: externalSimliVideoRef,
  simliAudioRef: externalSimliAudioRef,
  simliActive = false,
  moodLabel,
  compact = false,
  className = '',
}: PhotorealAvatarTileProps) {
  const cfg = PERSONA_CONFIGS[persona];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [optionalVideoAvailable, setOptionalVideoAvailable] = useState<boolean>(false);
  const idleVideoRef = useRef<HTMLVideoElement | null>(null);
  const talkingVideoRef = useRef<HTMLVideoElement | null>(null);

  const activelyTalking = isActiveSpeaker && isSpeaking;

  // Check if user has dropped custom local MP4 overrides in /avatars/<persona>_idle.mp4
  useEffect(() => {
    let mounted = true;
    fetch(cfg.idleVideoUrl, { method: 'HEAD' })
      .then((r) => {
        if (mounted && r.ok && r.headers.get('content-type')?.includes('video')) {
          setOptionalVideoAvailable(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [cfg.idleVideoUrl]);

  // WebGL Multi-Texture Photorealistic Viseme Rig + Live Web Audio API Lip-Sync Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: true });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Shader error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uOpen = gl.getUniformLocation(prog, 'u_open');
    const uBlink = gl.getUniformLocation(prog, 'u_blink');
    const uHeadShift = gl.getUniformLocation(prog, 'u_headShift');
    const uHeadTilt = gl.getUniformLocation(prog, 'u_headTilt');
    const uBreath = gl.getUniformLocation(prog, 'u_breath');

    const urls = [cfg.neutralUrl, cfg.talkSmallUrl, cfg.talkOpenUrl, cfg.blinkUrl];
    const samplerNames = ['u_texNeutral', 'u_texSmall', 'u_texOpen', 'u_texBlink'];
    const textures: (WebGLTexture | null)[] = [null, null, null, null];
    let loadedCount = 0;

    urls.forEach((url, idx) => {
      const tex = gl.createTexture();
      textures[idx] = tex;
      const loc = gl.getUniformLocation(prog, samplerNames[idx]);
      gl.uniform1i(loc, idx);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + idx);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        loadedCount++;
      };
      img.src = url;
    });

    let rafId = 0;
    let smoothOpen = 0;
    let nextBlinkAt = performance.now() + 1600 + Math.random() * 2400;
    let blinkStart = -1;
    let lastMeterUpdate = 0;

    const render = (now: number) => {
      const t = now * 0.001 + cfg.phaseOffset;

      // 1. Compute viseme opening from live Web Audio API or natural syllable cadence
      let targetOpen = 0;

      if (activelyTalking) {
        let usedAnalyser = false;
        const audioEl = audioRef?.current;
        if (audioEl && !audioEl.paused && audioEl.src) {
          try {
            const graph = getOrCreateAudioAnalyser(audioEl);
            graph.analyser.getByteFrequencyData(graph.data);
            let lowSum = 0;
            let midSum = 0;
            let highSum = 0;
            for (let i = 2; i < 12; i++) lowSum += graph.data[i];
            for (let i = 12; i < 32; i++) midSum += graph.data[i];
            for (let i = 32; i < 64; i++) highSum += graph.data[i];

            const low = lowSum / (10 * 255);
            const mid = midSum / (20 * 255);
            const high = highSum / (32 * 255);
            const energy = low * 0.42 + mid * 0.46 + high * 0.12;

            if (energy > 0.015) {
              usedAnalyser = true;
              // Crisp syllabic articulation so consecutive words close & re-open the lips naturally
              const syllabicMod = 0.55 + 0.45 * Math.sin(now * 0.026) * Math.cos(now * 0.017);
              targetOpen = Math.min(1.0, Math.max(0, (energy - 0.025) * 2.8) * syllabicMod);
            }
          } catch {
            // Fallback to procedural syllable cadence below
          }
        }

        if (!usedAnalyser && liveAudioLevelRef && typeof liveAudioLevelRef.current === 'number' && liveAudioLevelRef.current > 0.01) {
          usedAnalyser = true;
          const syllabicMod = 0.65 + 0.35 * Math.sin(now * 0.024);
          targetOpen = Math.min(1.0, liveAudioLevelRef.current * syllabicMod);
        }

        if (!usedAnalyser) {
          // Natural multi-syllable speech cadence when Web Speech API fallback is speaking
          const phraseGate = Math.sin(t * 2.5) > -0.68 ? 1.0 : 0.05;
          const syll =
            Math.max(
              0,
              Math.sin(t * 14.5) * 0.52 + Math.sin(t * 22.5) * 0.35 + Math.cos(t * 9.0) * 0.25 + 0.18
            );
          targetOpen = Math.min(1.0, syll * phraseGate);
        }
      }

      // Crisp attack and release for realistic syllable-by-syllable lip movement
      const lerpRate = targetOpen > smoothOpen ? 0.45 : 0.32;
      smoothOpen += (targetOpen - smoothOpen) * lerpRate;

      if (now - lastMeterUpdate > 70) {
        setAudioLevel(smoothOpen);
        lastMeterUpdate = now;
      }

      // 2. Natural eye blinking (150ms blink every 2.2–4.8s, plus occasional double-blink)
      let blinkVal = 0;
      if (now >= nextBlinkAt && blinkStart < 0) {
        blinkStart = now;
      }
      if (blinkStart > 0) {
        const elapsed = now - blinkStart;
        const dur = 150;
        if (elapsed < dur) {
          blinkVal = Math.sin((elapsed / dur) * Math.PI);
        } else {
          blinkStart = -1;
          const doubleBlink = Math.random() < 0.18;
          nextBlinkAt = now + (doubleBlink ? 210 : 2200 + Math.random() * 2600);
        }
      }

      // 3. Natural head micro-motion, breathing, and attentive listening nods
      const breath = Math.sin(t * 1.45);
      const talkAmplifier = activelyTalking ? 1.65 : 1.0;
      const headX = (Math.sin(t * 0.75) * 0.003 + Math.cos(t * 1.3) * 0.0014) * talkAmplifier;
      const listeningNod = !activelyTalking ? Math.max(0, Math.sin(t * 0.95)) * 0.0024 : 0;
      const headY =
        (Math.sin(t * 1.15) * 0.0024 + listeningNod - smoothOpen * 0.0028) * talkAmplifier;
      const headTilt = (Math.sin(t * 0.62) * 0.0065 + Math.cos(t * 1.05) * 0.0028) * talkAmplifier;

      if (loadedCount === 4) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.03, 0.03, 0.05, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        for (let i = 0; i < 4; i++) {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        }

        gl.uniform1f(uOpen, smoothOpen);
        gl.uniform1f(uBlink, blinkVal);
        gl.uniform2f(uHeadShift, headX, headY);
        gl.uniform1f(uHeadTilt, headTilt);
        gl.uniform1f(uBreath, breath);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [cfg, activelyTalking, audioRef]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#090a0f] transition-all duration-300 select-none ${
        activelyTalking
          ? 'ring-2 ring-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.35)]'
          : isActiveSpeaker
          ? 'ring-1 ring-white/30'
          : 'border border-white/10'
      } ${className}`}
    >
      {/* WebGL Multi-Texture Photorealistic Viseme Canvas */}
      <canvas
        ref={canvasRef}
        width={688}
        height={384}
        className="w-full h-full object-cover block"
      />

      {/* If user drops custom local MP4 loops in public/avatars/<persona>_idle.mp4, crossfade automatically */}
      {optionalVideoAvailable && (
        <>
          <video
            ref={idleVideoRef}
            src={cfg.idleVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              activelyTalking ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <video
            ref={talkingVideoRef}
            src={cfg.talkingVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              activelyTalking ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      )}

      {/* SIMLI WEBRTC LIVE LIP-SYNC OVERLAY (Active when Simli is connected for this persona) */}
      {externalSimliVideoRef && (
        <video
          ref={externalSimliVideoRef}
          autoPlay
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 z-10 ${
            simliActive && isActiveSpeaker ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}
      {externalSimliAudioRef && <audio ref={externalSimliAudioRef} autoPlay className="hidden" />}

      {/* Subtle cinematic vignette & bottom gradient for Zoom nameplate readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35 pointer-events-none z-10" />

      {/* TOP BAR: Live Status + Mood + Goal Satisfaction Pill */}
      <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 bg-black/65 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full">
            <span
              className={`w-2 h-2 rounded-full ${
                activelyTalking
                  ? 'bg-emerald-400 animate-ping'
                  : isActiveSpeaker
                  ? 'bg-cyan-400 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            <span className="font-mono text-[9px] uppercase tracking-widest text-gray-200 font-bold">
              {activelyTalking ? 'Speaking' : isActiveSpeaker ? 'Active Turn' : 'Listening'}
            </span>
          </div>
          {moodLabel && moodLabel !== 'neutral' && (
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-[8px] uppercase tracking-wider font-bold backdrop-blur-md border ${
                moodLabel === 'happy'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : moodLabel === 'sad'
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                  : moodLabel === 'annoyed'
                  ? 'bg-amber-500/25 border-amber-400/50 text-amber-300'
                  : 'bg-red-500/30 border-red-400/60 text-red-200 animate-pulse'
              }`}
            >
              {moodLabel}
            </span>
          )}
        </div>

        {showSatisfactionBadge ? (
          <div
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider font-bold backdrop-blur-md border ${
              isSatisfied
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'bg-black/65 border-white/10 text-gray-400'
            }`}
          >
            {isSatisfied ? (
              <>
                <CheckCircle2 size={11} className="text-emerald-400" />
                <span>Satisfied</span>
              </>
            ) : (
              <>
                <Clock size={11} className="text-amber-400/80" />
                <span>Evaluating</span>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider font-bold bg-purple-500/20 border border-purple-400/40 text-purple-200 backdrop-blur-md">
            <Sparkles size={10} className="text-purple-300" />
            <span>Socratic AI</span>
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Zoom-style Nameplate & Live Voice Equalizer */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between z-20 pointer-events-none">
        <div className="flex flex-col bg-black/70 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl">
          <div className="flex items-center gap-2">
            <span className={`font-bold text-white leading-tight ${compact ? 'text-xs' : 'text-sm'}`}>
              {cfg.name}
            </span>
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: cfg.accentColor }}
            />
          </div>
          <span className="font-mono text-[9px] text-gray-300 tracking-wider uppercase leading-tight mt-0.5">
            {cfg.role}
          </span>
        </div>

        {/* Live Audio Waveform Bars (Zoom speaker indicator) */}
        <div
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md border transition-all ${
            activelyTalking
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              : 'bg-black/60 border-white/10 text-gray-500'
          }`}
        >
          {activelyTalking ? (
            <Volume2 size={12} className="text-emerald-400 mr-0.5" />
          ) : (
            <Radio size={11} className="text-gray-500 mr-0.5" />
          )}
          {[0.55, 1.0, 0.75, 0.9, 0.5].map((mult, idx) => {
            const h = activelyTalking
              ? Math.max(4, Math.min(16, Math.round((0.25 + audioLevel * mult) * 16)))
              : 4;
            return (
              <span
                key={idx}
                className={`w-0.5 rounded-full transition-all duration-75 ${
                  activelyTalking ? 'bg-emerald-400' : 'bg-gray-600'
                }`}
                style={{ height: `${h}px` }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
