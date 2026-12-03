'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LivePersonaAgent } from '@/lib/liveConfig';

export interface LiveSessionBootstrap {
  token: string;
  model: string;
  voiceName: string;
  systemInstruction: string;
  tools: any[];
  agent: LivePersonaAgent;
  simli?: {
    enabled: boolean;
    faceId?: string;
    sessionToken?: string;
    iceServers?: RTCIceServer[];
  };
}

// Dedicated off-main-thread AudioWorklet processor: 3840 samples @ 48kHz = 80ms exact (3840/3 = 1280 @ 16kHz, zero boundary clicks!)
const MIC_WORKLET_CODE = `
class OnyxMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = new Float32Array(3840);
    this._idx = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this._buf[this._idx++] = ch[i];
      if (this._idx >= this._buf.length) {
        const copy = new Float32Array(this._buf);
        this.port.postMessage(copy.buffer, [copy.buffer]);
        this._idx = 0;
      }
    }
    return true;
  }
}
registerProcessor('onyx-mic-processor', OnyxMicProcessor);
`;

export interface UseGeminiLiveOptions {
  /** Ref to the candidate's webcam <video> element for continuous vision streaming */
  webcamVideoRef?: React.RefObject<HTMLVideoElement | null>;
  /** Optional ref to a screen-share <video> element (used by Live Diva) */
  screenVideoRef?: React.RefObject<HTMLVideoElement | null>;
  /** Milliseconds between webcam/screen JPEG frames (default 2000ms for cost control) */
  frameIntervalMs?: number;
  /** If true, route output PCM to onAudioPcm24k instead of local Web Audio playback (e.g. when Simli plays audio) */
  muteLocalAudio?: boolean;
  /** Called with each 24kHz Int16 PCM chunk from Gemini Live */
  onAudioPcm24k?: (pcm: Int16Array) => void;
  /** Called immediately when the user barges in / interrupts the model */
  onInterrupted?: () => void;
  /** Called when input (user) or output (model) transcription text arrives */
  onTranscript?: (role: 'user' | 'ai', text: string, finished: boolean) => void;
  /** Backend tool executor: returns the JSON object to send back as FunctionResponse */
  onToolCall?: (name: string, args: Record<string, any>) => Promise<Record<string, any>>;
  /** Called when Live connection fails so caller can fall back to turn-based mode */
  onFallbackRequired?: (reason: string) => void;
  /** Called when an active Live session unexpectedly closes so caller can auto-reconnect */
  onUnexpectedClose?: (code?: number, reason?: string) => void;
}

function int16ToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToInt16(b64: string): Int16Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

function float32ToInt16Resampled(input: Float32Array, inRate: number, outRate = 16000): Int16Array {
  if (inRate === outRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inRate / outRate;
  const outLen = Math.floor(input.length / ratio);
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = i * ratio;
    const i0 = Math.floor(idx);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const frac = idx - i0;
    const sample = input[i0] * (1 - frac) + input[i1] * frac;
    const s = Math.max(-1, Math.min(1, sample));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function useGeminiLive(options: UseGeminiLiveOptions) {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isPttActive, setIsPttActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0); // 0..100 live visual VU meter
  const [micState, setMicState] = useState<'off' | 'active' | 'error'>('off');
  const [liveError, setLiveError] = useState<string | null>(null);

  /** Real-time normalized speaking energy [0..1] for Avatar3DTile lip-sync */
  const audioLevelRef = useRef<number>(0);
  const lastMicMeterAtRef = useRef<number>(0);
  const isPttActiveRef = useRef<boolean>(false);

  const sessionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micNodeRef = useRef<AudioNode | null>(null);
  const pttChunksSentRef = useRef<number>(0);
  const micGainRef = useRef<GainNode | null>(null);
  const micFilterRef = useRef<BiquadFilterNode | null>(null);
  const intentionalCloseRef = useRef<boolean>(false);
  const gateOpenUntilRef = useRef<number>(0);
  const outCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const frameTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityAtRef = useRef<number>(Date.now());
  const noiseStartAtRef = useRef<number | null>(null);
  const lastNoiseAlertAtRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resumptionHandleRef = useRef<string | undefined>(undefined);
  const lastAgentRef = useRef<LivePersonaAgent | null>(null);
  const isMicMutedRef = useRef(false);
  const isOpenRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outCtxRef.current) {
      nextPlayTimeRef.current = outCtxRef.current.currentTime;
    }
    audioLevelRef.current = 0;
    if (isSpeakingRef.current) {
      isSpeakingRef.current = false;
      setIsModelSpeaking(false);
    }
  }, []);

  const schedulePcm24kPlayback = useCallback((pcm: Int16Array) => {
    // Compute RMS energy for photoreal tile lip-sync
    let sumSq = 0;
    for (let i = 0; i < pcm.length; i += 4) {
      const v = pcm[i] / 32768;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, pcm.length / 4));
    audioLevelRef.current = Math.min(1, rms * 3.8);

    optionsRef.current.onAudioPcm24k?.(pcm);
    if (optionsRef.current.muteLocalAudio) {
      if (!isSpeakingRef.current) {
        isSpeakingRef.current = true;
        setIsModelSpeaking(true);
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!outCtxRef.current) {
      outCtxRef.current = new AudioCtx({ sampleRate: 24000 });
    }
    const ctx = outCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => { });
    }

    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = pcm[i] / 32768;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    // Small 45ms jitter buffer when starting a fresh burst prevents clicks/stuttering
    const startAt = nextPlayTimeRef.current > now + 0.005 ? nextPlayTimeRef.current : now + 0.045;
    nextPlayTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(src);
    if (!isSpeakingRef.current) {
      isSpeakingRef.current = true;
      setIsModelSpeaking(true);
    }
    src.onended = () => {
      activeSourcesRef.current.delete(src);
      if (activeSourcesRef.current.size === 0) {
        audioLevelRef.current = 0;
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          setIsModelSpeaking(false);
        }
      }
    };
    src.start(startAt);
  }, []);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    isOpenRef.current = false;
    if (frameTimerRef.current) {
      clearInterval(frameTimerRef.current);
      frameTimerRef.current = null;
    }
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      micSourceRef.current = null;
    }
    if (micNodeRef.current) {
      try {
        micNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      micNodeRef.current = null;
    }
    if (micFilterRef.current) {
      try {
        micFilterRef.current.disconnect();
      } catch {
        // ignore
      }
      micFilterRef.current = null;
    }
    if (micGainRef.current) {
      try {
        micGainRef.current.disconnect();
      } catch {
        // ignore
      }
      micGainRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => { });
      micCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    stopPlaybackQueue();
    if (sessionRef.current) {
      try {
        sessionRef.current.close();
      } catch {
        // ignore
      }
      sessionRef.current = null;
    }
    isPttActiveRef.current = false;
    setIsPttActive(false);
    setMicState('off');
    setMicLevel(0);
    setStatus('idle');
  }, [stopPlaybackQueue]);

  /** Start explicit Push-to-Talk turn (sends activityStart, opens PCM gate, barges in if AI speaking) */
  const startPushToTalk = useCallback(() => {
    if (!sessionRef.current || !isOpenRef.current || isPttActiveRef.current) return;
    if (micCtxRef.current?.state === 'suspended') {
      micCtxRef.current.resume().catch(() => {});
    }
    stopPlaybackQueue();
    pttChunksSentRef.current = 0;
    isPttActiveRef.current = true;
    setIsPttActive(true);
    try {
      sessionRef.current.sendRealtimeInput({ activityStart: {} });
      console.log('[useGeminiLive] PTT START');
    } catch {
      // ignore
    }
  }, [stopPlaybackQueue]);

  /** End explicit Push-to-Talk turn (closes PCM gate, sends activityEnd so Gemini answers immediately!) */
  const stopPushToTalk = useCallback(() => {
    if (!isPttActiveRef.current) return;
    isPttActiveRef.current = false;
    setIsPttActive(false);
    setMicLevel(0);
    try {
      sessionRef.current?.sendRealtimeInput({ activityEnd: {} });
      console.log('[useGeminiLive] PTT STOP (PCM chunks sent:', pttChunksSentRef.current, ')');
    } catch {
      // ignore
    }
  }, []);

  /** Call synchronously inside a click handler so Chrome unlocks AudioContext playback & mic capture */
  const primeAudio = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!outCtxRef.current) {
        outCtxRef.current = new AudioCtx({ sampleRate: 24000 });
      }
      if (outCtxRef.current.state === 'suspended') {
        outCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  const startMicAndVision = useCallback(async (session: any) => {
    // 1. Raw, unfiltered microphone PCM stream (no BiquadFilter / no noise gate mangling voice!)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
        },
      });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const micCtx = new AudioCtx();
      if (micCtx.state === 'suspended') {
        await micCtx.resume().catch(() => {});
      }
      micCtxRef.current = micCtx;
      const source = micCtx.createMediaStreamSource(stream);
      micSourceRef.current = source;

      // Zero-gain sink keeps AudioWorkletNode alive in Chrome (prevents GC/random mic shutoff!) with 0 speaker bleed
      const silentGain = micCtx.createGain();
      silentGain.gain.value = 0;
      silentGain.connect(micCtx.destination);
      micGainRef.current = silentGain;

      const sendFloatChunk = (input: Float32Array) => {
        // Explicit Push-to-Talk: ONLY capture/stream audio while PTT is actively held!
        if (!isPttActiveRef.current || isMicMutedRef.current || !sessionRef.current || !isOpenRef.current) return;

        let sumSq = 0;
        for (let i = 0; i < input.length; i += 4) sumSq += input[i] * input[i];
        const rms = Math.sqrt(sumSq / Math.max(1, input.length / 4));
        const now = Date.now();

        // Update live visual VU meter (throttled to ~12fps)
        if (now - lastMicMeterAtRef.current > 80) {
          lastMicMeterAtRef.current = now;
          setMicLevel(Math.min(100, Math.round(rms * 450)));
        }

        // Resample native hardware rate (48kHz) -> 16kHz PCM16 for Gemini Live
        const pcm16 = float32ToInt16Resampled(input, micCtx.sampleRate, 16000);
        const b64 = int16ToBase64(pcm16);
        try {
          session.sendRealtimeInput({
            audio: { data: b64, mimeType: 'audio/pcm;rate=16000' },
          });
          pttChunksSentRef.current++;
        } catch {
          // socket closing
        }
      };

      // Use off-main-thread AudioWorkletNode connected to silentGain; auto-fallback to ScriptProcessor if Worklet fails
      let workletAttached = false;
      if (micCtx.audioWorklet) {
        const blob = new Blob([MIC_WORKLET_CODE], { type: 'application/javascript' });
        const workletUrl = URL.createObjectURL(blob);
        try {
          await micCtx.audioWorklet.addModule(workletUrl);
          const workletNode = new AudioWorkletNode(micCtx, 'onyx-mic-processor');
          workletNode.port.onmessage = (ev) => {
            sendFloatChunk(new Float32Array(ev.data as ArrayBuffer));
          };
          source.connect(workletNode);
          workletNode.connect(silentGain);
          micNodeRef.current = workletNode;
          workletAttached = true;
          console.log('[useGeminiLive] Raw mic active via AudioWorklet @', micCtx.sampleRate, 'Hz -> 16000 Hz');
        } catch (workletErr: any) {
          console.warn('[useGeminiLive] AudioWorklet failed, falling back to ScriptProcessor:', workletErr?.message);
        } finally {
          URL.revokeObjectURL(workletUrl);
        }
      }
      if (!workletAttached) {
        const processor = micCtx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (ev) => sendFloatChunk(ev.inputBuffer.getChannelData(0));
        source.connect(processor);
        processor.connect(silentGain);
        micNodeRef.current = processor;
        console.log('[useGeminiLive] Raw mic active via ScriptProcessor @', micCtx.sampleRate, 'Hz -> 16000 Hz');
      }
      setMicState('active');
    } catch (err: any) {
      console.error('[useGeminiLive] Mic capture failed:', err?.message || err);
      setMicState('error');
    }

    // 2. Continuous webcam (+ optional screen-share) JPEG frames
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const interval = Math.max(1000, optionsRef.current.frameIntervalMs ?? 2000);
    let sendScreenNext = false;

    const sendFrameFromVideo = (video: HTMLVideoElement | null | undefined, maxWidth: number) => {
      if (!video || video.readyState < 2 || !video.videoWidth || !canvasRef.current) return;
      const aspect = video.videoHeight / video.videoWidth;
      const w = Math.min(maxWidth, video.videoWidth);
      const h = Math.round(w * aspect);
      const c = canvasRef.current;
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = c.toDataURL('image/jpeg', 0.6);
      const b64 = dataUrl.split(',')[1];
      if (!b64) return;
      try {
        session.sendRealtimeInput({
          video: { data: b64, mimeType: 'image/jpeg' },
        });
      } catch {
        // socket closing
      }
    };

    frameTimerRef.current = setInterval(() => {
      if (!sessionRef.current || !isOpenRef.current) return;
      const screenVid = optionsRef.current.screenVideoRef?.current;
      const camVid = optionsRef.current.webcamVideoRef?.current;
      if (screenVid && screenVid.readyState >= 2 && screenVid.videoWidth > 0) {
        if (sendScreenNext) {
          sendFrameFromVideo(screenVid, 640);
        } else {
          sendFrameFromVideo(camVid, 320);
        }
        sendScreenNext = !sendScreenNext;
      } else {
        sendFrameFromVideo(camVid, 320);
      }
    }, interval);
  }, []);

  const connect = useCallback(
    async (bootstrap: LiveSessionBootstrap, initialPrompt?: string) => {
      disconnect();
      intentionalCloseRef.current = false;
      // CRITICAL: Never reuse the previous interviewer's resumption handle when handing off to a new persona!
      if (lastAgentRef.current !== bootstrap.agent) {
        resumptionHandleRef.current = undefined;
        lastAgentRef.current = bootstrap.agent;
      }
      setStatus('connecting');
      setLiveError(null);

      try {
        const ai = new GoogleGenAI({
          apiKey: bootstrap.token,
          httpOptions: { apiVersion: 'v1alpha' },
        });

        let userTurnBuf = '';
        let aiTurnBuf = '';

        const session = await ai.live.connect({
          model: bootstrap.model,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              languageCode: 'en-US',
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: bootstrap.voiceName },
              },
            },
            enableAffectiveDialog: true,
            realtimeInputConfig: {
              automaticActivityDetection: {
                disabled: true,
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            contextWindowCompression: {
              slidingWindow: {},
            },
            sessionResumption: {
              handle: resumptionHandleRef.current,
            },
            systemInstruction: bootstrap.systemInstruction,
            tools: bootstrap.tools?.length ? [{ functionDeclarations: bootstrap.tools }] : undefined,
          },
          callbacks: {
            onopen: () => {
              isOpenRef.current = true;
              setStatus('connected');
            },
            onmessage: async (msg: any) => {
              if (msg?.setupComplete) {
                isOpenRef.current = true;
              }
              if (msg?.sessionResumptionUpdate?.newHandle) {
                resumptionHandleRef.current = msg.sessionResumptionUpdate.newHandle;
              }

              const sc = msg?.serverContent;
              if (sc?.interrupted) {
                stopPlaybackQueue();
                optionsRef.current.onInterrupted?.();
              }

              // Incoming native 24kHz PCM audio
              const parts = sc?.modelTurn?.parts || [];
              for (const part of parts) {
                const inline = part?.inlineData;
                if (inline?.data && String(inline?.mimeType || '').includes('audio/pcm')) {
                  const pcm = base64ToInt16(inline.data);
                  schedulePcm24kPlayback(pcm);
                }
              }

              // Live input/output transcripts (strip any internal <ctrlNN> tokens from Gemini Live)
              const cleanTranscript = (raw: string) => raw.replace(/<ctrl\d+>/gi, '').trim();
              if (sc?.inputTranscription?.text) {
                lastActivityAtRef.current = Date.now();
                userTurnBuf += sc.inputTranscription.text;
                const cleaned = cleanTranscript(userTurnBuf);
                if (cleaned) {
                  optionsRef.current.onTranscript?.('user', cleaned, Boolean(sc.inputTranscription.finished));
                }
                if (sc.inputTranscription.finished) userTurnBuf = '';
              }
              if (sc?.outputTranscription?.text) {
                lastActivityAtRef.current = Date.now();
                aiTurnBuf += sc.outputTranscription.text;
                const cleaned = cleanTranscript(aiTurnBuf);
                if (cleaned) {
                  optionsRef.current.onTranscript?.('ai', cleaned, Boolean(sc.outputTranscription.finished));
                }
              }
              if (sc?.turnComplete) {
                const cleanedUser = cleanTranscript(userTurnBuf);
                if (cleanedUser) {
                  optionsRef.current.onTranscript?.('user', cleanedUser, true);
                }
                userTurnBuf = '';
                const cleanedAi = cleanTranscript(aiTurnBuf);
                if (cleanedAi) {
                  optionsRef.current.onTranscript?.('ai', cleanedAi, true);
                }
                aiTurnBuf = '';
              }

              // Backend function calls
              const calls = msg?.toolCall?.functionCalls;
              if (Array.isArray(calls) && calls.length > 0 && optionsRef.current.onToolCall) {
                const responses = [];
                for (const fc of calls) {
                  try {
                    const result = await optionsRef.current.onToolCall(fc.name, fc.args || {});
                    responses.push({
                      id: fc.id,
                      name: fc.name,
                      response: result,
                    });
                  } catch (err: any) {
                    responses.push({
                      id: fc.id,
                      name: fc.name,
                      response: { ok: false, error: err?.message || 'Tool execution failed' },
                    });
                  }
                }
                try {
                  sessionRef.current?.sendToolResponse({ functionResponses: responses });
                } catch {
                  // session may have closed during handoff
                }
              }
            },
            onerror: (err: any) => {
              const message = err?.message || 'Gemini Live WebSocket error';
              console.warn('[useGeminiLive] Socket error:', message);
              setLiveError(message);
              setStatus('error');
              optionsRef.current.onFallbackRequired?.(message);
            },
            onclose: (ev: any) => {
              isOpenRef.current = false;
              if (isSpeakingRef.current) {
                isSpeakingRef.current = false;
                setIsModelSpeaking(false);
              }
              if (ev?.code && ev.code !== 1000) {
                console.warn('[useGeminiLive] Closed:', ev.code, ev.reason);
              }
              setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
              if (!intentionalCloseRef.current) {
                optionsRef.current.onUnexpectedClose?.(ev?.code, ev?.reason);
              }
            },
          },
        });

        sessionRef.current = session;
        await startMicAndVision(session);

        if (initialPrompt) {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: initialPrompt }] }],
            turnComplete: true,
          });
        }
      } catch (err: any) {
        const message = err?.message || 'Failed to connect to Gemini Live';
        console.warn('[useGeminiLive] Connect failed:', message);
        setLiveError(message);
        setStatus('error');
        optionsRef.current.onFallbackRequired?.(message);
      }
    },
    [disconnect, schedulePcm24kPlayback, startMicAndVision, stopPlaybackQueue]
  );

  const sendTextMessage = useCallback((text: string) => {
    if (!sessionRef.current || !text.trim()) return;
    try {
      sessionRef.current.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: text.trim() }] }],
        turnComplete: true,
      });
    } catch {
      // ignore
    }
  }, []);

  /** Inject silent context updates (e.g. Monaco code change or mood shift) without forcing a turn */
  const sendContextUpdate = useCallback((contextNote: string) => {
    if (!sessionRef.current || !contextNote.trim()) return;
    try {
      sessionRef.current.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: contextNote }] }],
        turnComplete: false,
      });
    } catch {
      // ignore
    }
  }, []);

  const toggleMicMute = useCallback(() => {
    isMicMutedRef.current = !isMicMutedRef.current;
    setIsMicMuted(isMicMutedRef.current);
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    status,
    isConnected: status === 'connected',
    isModelSpeaking,
    isMicMuted,
    isPttActive,
    micLevel,
    micState,
    liveError,
    audioLevelRef,
    primeAudio,
    startPushToTalk,
    stopPushToTalk,
    connect,
    disconnect,
    sendTextMessage,
    sendContextUpdate,
    toggleMicMute,
    stopPlaybackQueue,
  };
}
