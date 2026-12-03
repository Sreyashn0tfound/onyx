'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SimliClient } from 'simli-client';

export interface SimliConfigInput {
  sessionToken?: string;
  faceId?: string;
  iceServers?: RTCIceServer[];
  enabled: boolean;
}

/**
 * Downsample 24 kHz Int16 PCM (Gemini Live output) to 16 kHz Int16 PCM (Simli input)
 * using linear interpolation. Returns a Uint8Array view of little-endian Int16 samples.
 */
export function resamplePcm24kTo16k(pcm24k: Int16Array): Uint8Array {
  const ratio = 24000 / 16000; // 1.5
  const outLen = Math.floor(pcm24k.length / ratio);
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(i0 + 1, pcm24k.length - 1);
    const frac = srcIdx - i0;
    out[i] = Math.round(pcm24k[i0] * (1 - frac) + pcm24k[i1] * frac);
  }
  return new Uint8Array(out.buffer);
}

export function useSimliAvatar(config: SimliConfigInput) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clientRef = useRef<SimliClient | null>(null);
  const stopPromiseRef = useRef<Promise<void>>(Promise.resolve());

  const [isConnected, setIsConnected] = useState(false);
  const isConnectedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const close = useCallback(() => {
    const prev = clientRef.current;
    clientRef.current = null;
    isConnectedRef.current = false;
    setIsConnected(false);
    if (prev) {
      stopPromiseRef.current = prev
        .stop()
        .catch(() => {})
        .then(() => new Promise((r) => setTimeout(r, 250)));
    }
    return stopPromiseRef.current;
  }, []);

  useEffect(() => {
    if (!config.enabled || !config.sessionToken) {
      close();
      return;
    }

    let cancelled = false;
    let rafWait = 0;
    let attempts = 0;

    const startAfterPreviousStops = async () => {
      // Wait for any previous Simli LiveKit session to fully disconnect (critical for 1-concurrent-session Free tier!)
      await stopPromiseRef.current;
      if (cancelled) return;

      const tryMount = () => {
        if (cancelled) return;
        if (!videoRef.current || !audioRef.current) {
          if (attempts++ < 30) {
            rafWait = requestAnimationFrame(tryMount);
          }
          return;
        }

        // Pass LogLevel.CRITICAL (3) so WebRTC timeouts on restricted Wi-Fi fall back silently without triggering Next.js red console overlays
        const client = new SimliClient(
          config.sessionToken!,
          videoRef.current,
          audioRef.current,
          config.iceServers && config.iceServers.length > 0 ? config.iceServers : null,
          3
        );
        clientRef.current = client;

        client.on('start', () => {
          if (!cancelled && clientRef.current === client) {
            console.log('[useSimliAvatar] Simli WebRTC connected!');
            isConnectedRef.current = true;
            setIsConnected(true);
            setError(null);
          }
        });

        client.on('stop', () => {
          if (!cancelled && clientRef.current === client) {
            isConnectedRef.current = false;
            setIsConnected(false);
          }
        });

        client.on('error', (detail: string) => {
          if (!cancelled && clientRef.current === client) {
            console.warn('[useSimliAvatar] Simli error, using photoreal fallback:', detail);
            setError(detail);
            isConnectedRef.current = false;
            setIsConnected(false);
          }
        });

        client.start().catch((err: any) => {
          if (!cancelled && clientRef.current === client) {
            console.warn('[useSimliAvatar] Simli start failed, using photoreal fallback:', err?.message || err);
            setError(err?.message || 'Simli connection failed');
            isConnectedRef.current = false;
            setIsConnected(false);
          }
        });
      };

      tryMount();
    };

    startAfterPreviousStops();

    return () => {
      cancelled = true;
      if (rafWait) cancelAnimationFrame(rafWait);
      close();
    };
  }, [config.enabled, config.sessionToken, config.faceId, config.iceServers, close]);

  const sendPcm24k = useCallback((pcm24k: Int16Array) => {
    if (!clientRef.current || !isConnectedRef.current) return;
    try {
      const pcm16kBytes = resamplePcm24kTo16k(pcm24k);
      clientRef.current.sendAudioData(pcm16kBytes);
    } catch {
      // ignore transient send errors
    }
  }, []);

  const clearBuffer = useCallback(() => {
    try {
      clientRef.current?.ClearBuffer();
    } catch {
      // ignore
    }
  }, []);

  return {
    videoRef,
    audioRef,
    isConnected,
    error,
    sendPcm24k,
    clearBuffer,
    close,
  };
}
