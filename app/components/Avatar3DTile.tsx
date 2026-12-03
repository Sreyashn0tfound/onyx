'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { CheckCircle2, Clock, Radio, Volume2, Loader2 } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaKey } from '@/app/components/PhotorealAvatarTile';

const GLB_URLS: Record<Exclude<PersonaKey, 'diva'>, string> = {
  shaun: '/avatars/shaun.glb',
  jacob: '/avatars/jacob.glb',
  asha: '/avatars/asha.glb',
};

const BACKDROP_GRADIENTS: Record<Exclude<PersonaKey, 'diva'>, string> = {
  shaun: 'radial-gradient(circle at 50% 35%, #1e293b 0%, #0b1120 60%, #05070d 100%)',
  jacob: 'radial-gradient(circle at 50% 35%, #271b38 0%, #110c1c 60%, #06040a 100%)',
  asha: 'radial-gradient(circle at 50% 35%, #122b27 0%, #081715 60%, #040a09 100%)',
};

/** Shared Web Audio analyser map for turn-based fallback <audio> lip-sync */
const audioAnalyserMap = new WeakMap<
  HTMLAudioElement,
  { ctx: AudioContext; analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }
>();

function getAudioElementLevel(audioEl: HTMLAudioElement | null | undefined): number {
  if (!audioEl || audioEl.paused || audioEl.ended) return 0;
  try {
    let entry = audioAnalyserMap.get(audioEl);
    if (!entry) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      entry = { ctx, analyser, data: new Uint8Array(analyser.frequencyBinCount) };
      audioAnalyserMap.set(audioEl, entry);
    }
    if (entry.ctx.state === 'suspended') entry.ctx.resume().catch(() => {});
    entry.analyser.getByteFrequencyData(entry.data);
    let sum = 0;
    for (let i = 2; i < 34; i++) sum += entry.data[i];
    return Math.min(1, (sum / (32 * 255)) * 2.6);
  } catch {
    return 0;
  }
}

interface TalkingHeadSceneProps {
  glbUrl: string;
  phaseOffset: number;
  activelyTalking: boolean;
  moodLabel?: 'happy' | 'neutral' | 'sad' | 'annoyed' | 'angry';
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  liveAudioLevelRef?: React.RefObject<number>;
  onLevelUpdate: (lvl: number) => void;
}

function TalkingHeadModel({
  glbUrl,
  phaseOffset,
  activelyTalking,
  moodLabel = 'neutral',
  audioRef,
  liveAudioLevelRef,
  onLevelUpdate,
}: TalkingHeadSceneProps) {
  const { scene } = useGLTF(glbUrl) as any;
  const { camera } = useThree();

  // Clone scene once per mount so multiple tiles never fight over morphs
  const cloned = useMemo(() => scene.clone(true), [scene]);

  const morphMeshesRef = useRef<THREE.Mesh[]>([]);
  const headBoneRef = useRef<THREE.Object3D | null>(null);
  const neckBoneRef = useRef<THREE.Object3D | null>(null);
  const baseHeadRotRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });
  const baseNeckRotRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });

  const smoothOpenRef = useRef(0);
  const nextBlinkRef = useRef(performance.now() + 1800 + Math.random() * 2400);
  const blinkStartRef = useRef(-1);
  const lastUiMeterRef = useRef(0);

  // Locate morph meshes, head/neck bones, relax T-pose arms, and auto-frame camera on Head & Shoulders!
  useEffect(() => {
    const morphMeshes: THREE.Mesh[] = [];
    let headBone: THREE.Object3D | null = null;
    let neckBone: THREE.Object3D | null = null;

    cloned.traverse((obj: any) => {
      if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
        morphMeshes.push(obj as THREE.Mesh);
      }
      if (obj.isMesh) {
        obj.frustumCulled = false;
      }
      const n = String(obj.name || '').toLowerCase();
      if (!headBone && (n === 'head' || n === 'mixamorighead' || n.endsWith('_head'))) {
        headBone = obj;
      }
      if (!neckBone && (n === 'neck' || n === 'mixamorigneck' || n.endsWith('_neck'))) {
        neckBone = obj;
      }
      // Relax T-pose upper arms down naturally so shoulders look like a seated Zoom call
      if (n === 'leftarm' || n === 'mixamorigleftarm' || n === 'leftupperarm') {
        obj.rotation.z = 1.15;
        obj.rotation.x = 0.12;
      }
      if (n === 'rightarm' || n === 'mixamorigrightarm' || n === 'rightupperarm') {
        obj.rotation.z = -1.15;
        obj.rotation.x = 0.12;
      }
    });

    morphMeshesRef.current = morphMeshes;
    headBoneRef.current = headBone;
    neckBoneRef.current = neckBone;
    if (headBone) {
      const hb = headBone as THREE.Object3D;
      baseHeadRotRef.current = { x: hb.rotation.x, y: hb.rotation.y, z: hb.rotation.z };
    }
    if (neckBone) {
      const nb = neckBone as THREE.Object3D;
      baseNeckRotRef.current = { x: nb.rotation.x, y: nb.rotation.y, z: nb.rotation.z };
    }

    // Compute world-space head target to frame a tight Zoom-style portrait bust
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    let focusY = box.max.y - size.y * 0.12;
    let focusX = center.x;
    let focusZ = center.z;
    if (headBone) {
      const headPos = new THREE.Vector3();
      (headBone as THREE.Object3D).getWorldPosition(headPos);
      // Slight upward offset from neck/head pivot to center on eyes/mouth
      focusX = headPos.x;
      focusY = headPos.y + Math.min(0.08, size.y * 0.045);
      focusZ = headPos.z;
    }

    // Camera distance proportional to head size (~0.52m in front for standard ~1.7m human avatar)
    const dist = Math.max(0.46, Math.min(0.72, size.y * 0.34));
    camera.position.set(focusX, focusY + 0.01, focusZ + dist);
    camera.lookAt(focusX, focusY - 0.02, focusZ);
    camera.updateProjectionMatrix();
  }, [cloned, camera]);

  const setMorph = (name: string, value: number, lerp = 0.35) => {
    for (const mesh of morphMeshesRef.current) {
      const dict = mesh.morphTargetDictionary;
      const infl = mesh.morphTargetInfluences;
      if (!dict || !infl) continue;
      const idx = dict[name];
      if (idx !== undefined) {
        infl[idx] = THREE.MathUtils.lerp(infl[idx], THREE.MathUtils.clamp(value, 0, 1), lerp);
      }
    }
  };

  useFrame((state) => {
    const now = performance.now();
    const t = state.clock.elapsedTime + phaseOffset;

    // 1. Speech energy from Gemini Live PCM or HTML5 <audio> fallback
    let targetOpen = 0;
    if (activelyTalking) {
      const liveLvl = liveAudioLevelRef?.current ?? 0;
      const elLvl = getAudioElementLevel(audioRef?.current);
      const raw = Math.max(liveLvl, elLvl);
      if (raw > 0.015) {
        const syllabic = 0.62 + 0.38 * Math.sin(t * 17.0) * Math.cos(t * 11.0);
        targetOpen = Math.min(1.0, raw * 1.15 * syllabic);
      } else {
        // Fallback cadence if Web Speech API is talking
        const gate = Math.sin(t * 2.6) > -0.65 ? 1 : 0.05;
        const syll = Math.max(0, Math.sin(t * 14) * 0.45 + Math.sin(t * 21) * 0.3 + 0.25);
        targetOpen = Math.min(0.85, syll * gate);
      }
    }

    const rate = targetOpen > smoothOpenRef.current ? 0.45 : 0.28;
    smoothOpenRef.current += (targetOpen - smoothOpenRef.current) * rate;
    const open = smoothOpenRef.current;

    if (now - lastUiMeterRef.current > 80) {
      onLevelUpdate(open);
      lastUiMeterRef.current = now;
    }

    // 2. Real 3D movable jaw & viseme lip-sync
    const funnel = open * (0.35 + 0.35 * Math.max(0, Math.sin(t * 9.5)));
    const pucker = open * 0.22 * Math.max(0, Math.cos(t * 12.2));
    setMorph('jawOpen', open * 0.72, 0.5);
    setMorph('mouthOpen', open * 0.75, 0.5);
    setMorph('viseme_aa', open * 0.65, 0.5);
    setMorph('viseme_O', funnel * 0.55, 0.45);
    setMorph('mouthFunnel', funnel * 0.45, 0.45);
    setMorph('mouthPucker', pucker, 0.4);
    setMorph('mouthStretchLeft', open * 0.18, 0.35);
    setMorph('mouthStretchRight', open * 0.18, 0.35);

    // 3. Natural blinking (140ms blink every 2.4–5s)
    let blinkVal = 0;
    if (now >= nextBlinkRef.current && blinkStartRef.current < 0) {
      blinkStartRef.current = now;
    }
    if (blinkStartRef.current > 0) {
      const elapsed = now - blinkStartRef.current;
      if (elapsed < 140) {
        blinkVal = Math.sin((elapsed / 140) * Math.PI);
      } else {
        blinkStartRef.current = -1;
        nextBlinkRef.current = now + (Math.random() < 0.16 ? 200 : 2400 + Math.random() * 2600);
      }
    }
    setMorph('eyeBlinkLeft', blinkVal, 0.85);
    setMorph('eyeBlinkRight', blinkVal, 0.85);
    setMorph('eyesClosed', blinkVal, 0.85);

    // 4. Mood-driven 3D facial expressions (happy / neutral / sad / annoyed / angry)
    const isHappy = moodLabel === 'happy';
    const isSad = moodLabel === 'sad';
    const isAnnoyed = moodLabel === 'annoyed';
    const isAngry = moodLabel === 'angry';

    setMorph('mouthSmileLeft', isHappy ? 0.52 : moodLabel === 'neutral' ? 0.12 : 0, 0.12);
    setMorph('mouthSmileRight', isHappy ? 0.52 : moodLabel === 'neutral' ? 0.12 : 0, 0.12);
    setMorph('cheekSquintLeft', isHappy ? 0.32 : 0, 0.12);
    setMorph('cheekSquintRight', isHappy ? 0.32 : 0, 0.12);

    setMorph('browInnerUp', isSad ? 0.65 : isHappy ? 0.18 : 0, 0.12);
    setMorph('browDownLeft', isAngry ? 0.82 : isAnnoyed ? 0.48 : 0, 0.12);
    setMorph('browDownRight', isAngry ? 0.82 : isAnnoyed ? 0.48 : 0, 0.12);
    setMorph('eyeSquintLeft', isAngry ? 0.45 : isAnnoyed ? 0.25 : 0, 0.12);
    setMorph('eyeSquintRight', isAngry ? 0.45 : isAnnoyed ? 0.25 : 0, 0.12);
    setMorph('mouthFrownLeft', isAngry ? 0.55 : isSad ? 0.45 : isAnnoyed ? 0.22 : 0, 0.12);
    setMorph('mouthFrownRight', isAngry ? 0.55 : isSad ? 0.45 : isAnnoyed ? 0.22 : 0, 0.12);
    setMorph('noseSneerLeft', isAngry ? 0.38 : 0, 0.12);
    setMorph('noseSneerRight', isAngry ? 0.38 : 0, 0.12);

    // 5. Natural head & neck motion (breathing, listening nods, speaking emphasis)
    const talkBoost = activelyTalking ? 1.7 : 1.0;
    if (headBoneRef.current) {
      const b = baseHeadRotRef.current;
      const nod = !activelyTalking ? Math.max(0, Math.sin(t * 0.9)) * 0.035 : Math.sin(t * 3.1) * 0.03 * open;
      headBoneRef.current.rotation.x = b.x + (Math.sin(t * 1.1) * 0.025 + nod) * talkBoost;
      headBoneRef.current.rotation.y = b.y + Math.sin(t * 0.65) * 0.045 * talkBoost;
      headBoneRef.current.rotation.z = b.z + Math.cos(t * 0.55) * 0.022 * talkBoost;
    }
    if (neckBoneRef.current) {
      const bn = baseNeckRotRef.current;
      neckBoneRef.current.rotation.x = bn.x + Math.sin(t * 1.3) * 0.015;
    }
  });

  return <primitive object={cloned} />;
}

export interface Avatar3DTileProps {
  persona: Exclude<PersonaKey, 'diva'>;
  isActiveSpeaker: boolean;
  isSpeaking: boolean;
  isSatisfied?: boolean;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  liveAudioLevelRef?: React.RefObject<number>;
  moodLabel?: 'happy' | 'neutral' | 'sad' | 'annoyed' | 'angry';
  className?: string;
}

export default function Avatar3DTile({
  persona,
  isActiveSpeaker,
  isSpeaking,
  isSatisfied = false,
  audioRef,
  liveAudioLevelRef,
  moodLabel = 'neutral',
  className = '',
}: Avatar3DTileProps) {
  const cfg = PERSONA_CONFIGS[persona];
  const glbUrl = GLB_URLS[persona];
  const activelyTalking = isActiveSpeaker && isSpeaking;
  const [audioLevel, setAudioLevel] = useState(0);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl transition-all duration-300 select-none ${
        activelyTalking
          ? 'ring-2 ring-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.35)]'
          : isActiveSpeaker
          ? 'ring-1 ring-white/30'
          : 'border border-white/10'
      } ${className}`}
      style={{ background: BACKDROP_GRADIENTS[persona] }}
    >
      {/* 3D WebGL Talking-Head Canvas */}
      <Canvas
        camera={{ fov: 28, near: 0.05, far: 25 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        className="w-full h-full block"
      >
        {/* Studio 3-point Zoom interview lighting */}
        <ambientLight intensity={0.75} />
        <directionalLight position={[1.5, 2.2, 2.5]} intensity={1.8} color="#fff7ed" />
        <directionalLight position={[-1.8, 1.4, 1.5]} intensity={0.95} color="#bfdbfe" />
        <directionalLight position={[0, 1.8, -2.0]} intensity={1.1} color={cfg.accentColor} />

        <Suspense fallback={null}>
          <TalkingHeadModel
            glbUrl={glbUrl}
            phaseOffset={cfg.phaseOffset}
            activelyTalking={activelyTalking}
            moodLabel={moodLabel}
            audioRef={audioRef}
            liveAudioLevelRef={liveAudioLevelRef}
            onLevelUpdate={setAudioLevel}
          />
        </Suspense>
      </Canvas>

      {/* Subtle cinematic vignette for Zoom nameplate readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none z-10" />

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
      </div>

      {/* BOTTOM BAR: Zoom-style Nameplate & Live Voice Equalizer */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between z-20 pointer-events-none">
        <div className="flex flex-col bg-black/70 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white leading-tight text-sm">{cfg.name}</span>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cfg.accentColor }} />
          </div>
          <span className="font-mono text-[9px] text-gray-300 tracking-wider uppercase leading-tight mt-0.5">
            {cfg.role}
          </span>
        </div>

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
