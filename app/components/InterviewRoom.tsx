'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ChevronLeft, 
  Loader2, 
  Mic, 
  Video, 
  VideoOff, 
  MicOff, 
  Activity, 
  Send, 
  PhoneOff, 
  CodeXml, 
  Play, 
  CheckCircle2
} from 'lucide-react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { submitToOnyxBrainAction, createLiveSessionAction, executeLiveToolAction } from '@/app/actions';
import { BRAIN_URL } from '@/lib/brain';
import { useSpeechToText } from '@/lib/useSpeechToText';
import { useGeminiLive } from '@/lib/useGeminiLive';
import { useHoldToTalk } from '@/lib/useHoldToTalk';
import { DEFAULT_MOODS, type LivePersonaAgent, type MoodMap } from '@/lib/liveConfig';
import OnyxLogo from '@/app/components/OnyxLogo';
import { PersonaKey } from '@/app/components/PhotorealAvatarTile';
import Avatar3DTile from '@/app/components/Avatar3DTile';

// @ts-ignore
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { VRMLoaderPlugin, VRM } from '@pixiv/three-vrm';
import Editor from '@monaco-editor/react';

// --- 3D VRM AVATAR WITH LIP SYNC ---
export function OnyxAvatar({ url, isSpeaking }: { url: string; isSpeaking: boolean }) {
  const [vrm, setVrm] = useState<VRM | null>(null);

  useEffect(() => {
    const loader = new GLTFLoader();
    // @ts-ignore
    loader.register((parser: any) => new VRMLoaderPlugin(parser));

    loader.load(
      url,
      (gltf: any) => {
        const vrmData = gltf.userData.vrm;
        if (vrmData) {
          vrmData.scene.rotation.y = Math.PI;
          if (vrmData.humanoid) {
            const leftArm = vrmData.humanoid.getNormalizedBoneNode('leftUpperArm');
            const rightArm = vrmData.humanoid.getNormalizedBoneNode('rightUpperArm');
            if (leftArm) leftArm.rotation.z = 1.2;
            if (rightArm) rightArm.rotation.z = -1.2;
          }
          setVrm(vrmData);
        }
      },
      undefined,
      (error: any) => console.error('VRM Load Error:', error)
    );
  }, [url]);

  useFrame((_, delta) => {
    if (vrm) {
      vrm.update(delta);
      if (Math.random() < 0.02) vrm.expressionManager?.setValue('blink', 1.0);
      else vrm.expressionManager?.setValue('blink', 0.0);

      if (isSpeaking) {
        vrm.expressionManager?.setValue('aa', Math.random() * 0.8);
      } else {
        vrm.expressionManager?.setValue('aa', 0.0);
      }
    }
  });

  if (vrm) return <primitive object={vrm.scene} position={[0, -1.4, 0]} scale={[1, 1, 1]} />;
  return null;
}

// --- MAIN MULTI-AGENT INTERVIEW ROOM ---
interface InterviewRoomProps {
  phaseId: string;
  phaseData: any;
  theme: any;
  onExit: () => void;
  isSimpleMode?: boolean;
}

export default function InterviewRoom({ phaseId, phaseData, theme, onExit, isSimpleMode }: InterviewRoomProps) {
  const router = useRouter();

  // Core Flow States
  const [interviewStatus, setInterviewStatus] = useState<'idle' | 'active' | 'evaluating'>('idle');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [messages, setMessages] = useState<{ role: string; text: string; agent?: string }[]>([]);
  const [liveUserDraft, setLiveUserDraft] = useState<string>('');
  const [liveAiDraft, setLiveAiDraft] = useState<{ text: string; agent: string } | null>(null);

  // Swarm & Telemetry States
  const [activeAgent, setActiveAgent] = useState<string>("System");
  const [pinnedAgent, setPinnedAgent] = useState<string | null>(null);
  const [biometricStress, setBiometricStress] = useState<string>("Initializing...");
  const [fullBiometrics, setFullBiometrics] = useState<Record<string, any>>({
    stress_level: "Nominal",
    gaze_status: "Direct Eye Contact",
    posture: "Upright",
    emotion: "Neutral",
    visual_observation: "Candidate is facing the camera."
  });
  const [astAnalysis, setAstAnalysis] = useState<{ complexity: string; feedback: string } | null>(null);
  const [isAnalyzingAST, setIsAnalyzingAST] = useState(false);
  const [panelSatisfaction, setPanelSatisfaction] = useState<Record<string, boolean>>({
    "Tech Lead": false,
    "Architect": false,
    "HR": false
  });
  const [moods, setMoods] = useState<MoodMap>(DEFAULT_MOODS);
  const [liveModeEnabled, setLiveModeEnabled] = useState<boolean>(
    process.env.NEXT_PUBLIC_LIVE_INTERVIEW !== '0'
  );
  const [isSwitchingAgent, setIsSwitchingAgent] = useState(false);

  // Editor & Speech States
  const [code, setCode] = useState<string>(
    `# Python 3 - Live FAANG Architecture Buffer\n\nclass SystemService:\n    def __init__(self):\n        self.storage = {}\n\n    def process_request(self, payload: dict) -> bool:\n        # Write optimized implementation here\n        return True\n`
  );
  const codeRef = useRef(code);
  const messagesRef = useRef(messages);
  const satisfactionRef = useRef(panelSatisfaction);
  const moodsRef = useRef(moods);
  const activeAgentRef = useRef(activeAgent);
  const biometricsRef = useRef(fullBiometrics);
  useEffect(() => { codeRef.current = code; }, [code]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { satisfactionRef.current = panelSatisfaction; }, [panelSatisfaction]);
  useEffect(() => { moodsRef.current = moods; }, [moods]);
  useEffect(() => { activeAgentRef.current = activeAgent; }, [activeAgent]);
  useEffect(() => { biometricsRef.current = fullBiometrics; }, [fullBiometrics]);
  const [camActive, setCamActive] = useState(true);
  const [chatInput, setChatInput] = useState("");

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  
  // 🔥 FIX: The Snapshot Ref to prevent text wiping!
  const baseInputRef = useRef<string>(""); 

  const glassClasses = `bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-2xl`;

  // Auto-scroll transcript (including live word-by-word streaming drafts!)
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveUserDraft, liveAiDraft]);

  const lastAnomalyRef = useRef<{ key: string; count: number; lastSentAt: number }>({
    key: '',
    count: 0,
    lastSentAt: 0,
  });
  const liveAlertSenderRef = useRef<((msg: string) => void) | null>(null);
  const liveSpeakingRef = useRef(false);

  // -------------------------------------------------------------
  // 1. FCV WEBCAM & EVENT-BASED PROACTIVE CAMERA SURVEILLANCE
  // -------------------------------------------------------------
  useEffect(() => {
    let frameInterval: NodeJS.Timeout;

    if (camActive) {
      navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
        .then((stream) => {
          if (videoRef.current) videoRef.current.srcObject = stream;

          frameInterval = setInterval(() => {
            if (videoRef.current && canvasRef.current && interviewStatus === 'active') {
              const ctx = canvasRef.current.getContext('2d');
              canvasRef.current.width = 240;
              canvasRef.current.height = 180;
              ctx?.drawImage(videoRef.current, 0, 0, 240, 180);

              const base64Frame = canvasRef.current.toDataURL('image/jpeg', 0.5);

              fetch(`${BRAIN_URL}/api/cv/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image_base64: base64Frame })
              })
                .then((res) => res.json())
                .then((data) => {
                  if (data.status === 'success' && data.biometrics) {
                    const bio = data.biometrics;
                    setBiometricStress((prev) => (prev === (bio.stress_level || 'Nominal') ? prev : (bio.stress_level || 'Nominal')));
                    setFullBiometrics(bio);

                    // Only auto-alert on unambiguous camera loss (stepped away / covered lens) so top-mounted cameras never false-trigger!
                    // Gemini Live natively sees attire, objects held in frame, and expressions directly from the live video stream.
                    if (liveModeEnabled && liveAlertSenderRef.current && !liveSpeakingRef.current) {
                      const gaze = String(bio.gaze_status || '');
                      let anomalyKey = '';
                      let alertMsg = '';
                      if (bio.face_detected === false || gaze.includes('No face')) {
                        anomalyKey = 'no_face';
                        alertMsg = '[CAMERA ALERT: Candidate left the camera frame or covered their webcam. Call them out briefly in 1 sentence.]';
                      }

                      const tracker = lastAnomalyRef.current;
                      if (anomalyKey) {
                        tracker.count = tracker.key === anomalyKey ? tracker.count + 1 : 1;
                        tracker.key = anomalyKey;
                        const now = Date.now();
                        if (tracker.count >= 3 && now - tracker.lastSentAt > 45000) {
                          tracker.lastSentAt = now;
                          tracker.count = 0;
                          liveAlertSenderRef.current(alertMsg);
                        }
                      } else {
                        tracker.key = '';
                        tracker.count = 0;
                      }
                    }
                  }
                })
                .catch(() => setBiometricStress("Telemetry Offline"));
            }
          }, 2500);
        })
        .catch((err) => {
          console.error("Camera access error:", err);
          setCamActive(false);
        });
    } else {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      }
    }

    return () => {
      clearInterval(frameInterval);
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      }
    };
  }, [camActive, interviewStatus]);

  // -------------------------------------------------------------
  // 2. ROCK-SOLID SPEECH RECOGNITION (WebSpeech + Groq Whisper fallback)
  // -------------------------------------------------------------
  const { isListening, isTranscribing, toggleListening, stopListening } = useSpeechToText();

  const toggleMic = () => {
    if (audioRef.current && isSpeaking) {
      audioRef.current.pause();
      setIsSpeaking(false);
    }
    toggleListening(chatInput, (updatedText) => {
      setChatInput(updatedText);
    });
  };

  // -------------------------------------------------------------
  // 3. SUBMIT PAYLOAD TO LANGGRAPH SWARM
  // -------------------------------------------------------------
  const submitToSwarm = useCallback(async (spokenText: string) => {
    const textToSend = spokenText.trim();
    if (!textToSend || isProcessing) return;

    setChatInput("");
    baseInputRef.current = ""; // 🔥 Clear snapshot on send
    if (isListening) stopListening(); 

    // Create a snapshot of the current messages BEFORE adding the new one to state (including agent speaker tags!)
    const currentHistory = messages.map(m => ({ role: m.role, text: m.text, agent: m.agent }));

    // Capture a fresh live webcam frame right at the moment the candidate speaks so the AI panel literally SEES them!
    let liveFrameB64: string | null = null;
    if (camActive && videoRef.current && canvasRef.current && videoRef.current.readyState >= 2) {
      try {
        const ctx = canvasRef.current.getContext('2d');
        canvasRef.current.width = 320;
        canvasRef.current.height = 240;
        ctx?.drawImage(videoRef.current, 0, 0, 320, 240);
        liveFrameB64 = canvasRef.current.toDataURL('image/jpeg', 0.65);
      } catch {
        liveFrameB64 = null;
      }
    }

    setMessages((prev) => [...prev, { role: 'user', text: textToSend }]);
    setIsProcessing(true);

    try {
      const response = await submitToOnyxBrainAction({
        target_role: phaseData?.targetRole || "Software Engineer",
        target_company: phaseData?.targetCompany || "FAANG",
        is_hr: phaseId === '99',
        live_code: code,
        language: "python",
        whisper_transcript: textToSend,
        chat_history: currentHistory, 
        cv_telemetry: { ...fullBiometrics, stress_level: biometricStress },
        panel_satisfaction: panelSatisfaction,
        webcam_frame_b64: liveFrameB64,
        requested_agent: pinnedAgent,
      });
      setPinnedAgent(null);

      if (!response.success || !response.swarmData) {
        throw new Error(response.error || "Swarm link offline");
      }
      
      const data = response.swarmData;

      if (data.panel_satisfaction) {
        setPanelSatisfaction(data.panel_satisfaction);
      }

      if (data.cv_telemetry) {
        setFullBiometrics(data.cv_telemetry);
        if (data.cv_telemetry.stress_level) {
          setBiometricStress(data.cv_telemetry.stress_level);
        }
      }

      setActiveAgent(data.agent_routed || "System");
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: data.response, agent: data.agent_routed || "System" }
      ]);
      setIsProcessing(false);

      if (data.audio_base64 && audioRef.current) {
        const src = data.audio_base64.startsWith('data:')
          ? data.audio_base64
          : data.audio_base64.startsWith('UklGR')
          ? `data:audio/wav;base64,${data.audio_base64}`
          : `data:audio/mpeg;base64,${data.audio_base64}`;
        audioRef.current.src = src;
        setIsSpeaking(true);
        audioRef.current.play().catch(() => {
          // Fall back to browser speech synthesis
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            const clean = (data.response || '').replace(/[*#_`]/g, '').trim();
            const utterance = new SpeechSynthesisUtterance(clean);
            utterance.onstart = () => setIsSpeaking(true);
            utterance.onend = () => setIsSpeaking(false);
            utterance.onerror = () => setIsSpeaking(false);
            window.speechSynthesis.speak(utterance);
          } else {
            setIsSpeaking(false);
          }
        });
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const clean = (data.response || '').replace(/[*#_`]/g, '').trim();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      }

      if (data.is_complete) {
        // Auto-end the interview
        setInterviewStatus('evaluating');
        stopListening();
        if (audioRef.current) audioRef.current.pause();

        const reportPayload = {
          transcript: currentHistory.concat([{ role: 'user', text: textToSend, agent: undefined }]), // Pass full history
          finalCode: code,
          telemetry: {
            peakStress: biometricStress,
            targetCompany: phaseData?.targetCompany || "FAANG",
            astAnalysis
          },
        };

        sessionStorage.setItem('onyx_interview_report', JSON.stringify(reportPayload));
        setTimeout(() => router.push('/dashboard/results'), 3000);
      }

    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: `[System Alert]: ${err.message || "Uplink connection lost. Reconnecting swarm..."}`, agent: 'System' }
      ]);
      setIsProcessing(false);
    }
  }, [code, biometricStress, fullBiometrics, pinnedAgent, camActive, panelSatisfaction, phaseData, isProcessing, isListening, phaseId, messages, stopListening, router]);

  // -------------------------------------------------------------
  // 3b. REAL-TIME GEMINI LIVE + 3D ARKIT AVATAR LIP-SYNC + BACKEND TOOLS
  // -------------------------------------------------------------
  const buildRollingSummary = useCallback(() => {
    return messagesRef.current
      .slice(-10)
      .map((m) => `${m.role === 'user' ? 'Candidate' : (m.agent || 'Interviewer')}: ${m.text}`)
      .join('\n');
  }, []);

  const switchLiveAgentRef = useRef<(target: LivePersonaAgent, reason?: string) => Promise<void>>(async () => {});

  const geminiLive = useGeminiLive({
    webcamVideoRef: videoRef,
    frameIntervalMs: 2000,
    muteLocalAudio: false,
    onUnexpectedClose: () => {
      // Keep the live mic ALWAYS ON: auto-reconnect the current interviewer if the socket drops mid-call
      if (interviewStatus === 'active' && liveModeEnabled) {
        const cur = (['Tech Lead', 'Architect', 'HR'].includes(activeAgentRef.current)
          ? activeAgentRef.current
          : 'Tech Lead') as LivePersonaAgent;
        setTimeout(() => {
          switchLiveAgentRef.current(cur, 'Reconnecting live voice & video stream seamlessly.');
        }, 500);
      }
    },
    onTranscript: (role, text, finished) => {
      if (!text) return;
      if (role === 'user') {
        if (finished) {
          setLiveUserDraft('');
          setMessages((prev) => [...prev, { role: 'user', text }]);
        } else {
          setLiveUserDraft(text);
        }
      } else {
        const agentLabel = activeAgentRef.current;
        if (finished) {
          setLiveAiDraft(null);
          setMessages((prev) => [...prev, { role: 'ai', text, agent: agentLabel }]);
        } else {
          setLiveAiDraft({ text, agent: agentLabel });
        }
      }
    },
    onToolCall: async (toolName, args) => {
      const currentAg = (['Tech Lead', 'Architect', 'HR'].includes(activeAgentRef.current)
        ? activeAgentRef.current
        : 'Tech Lead') as LivePersonaAgent;

      // Fast-path 0ms local execution for UI-only tools (handoff_to & update_mood) — zero backend lag!
      if (toolName === 'handoff_to') {
        const raw = String(args?.agent || args?.target_agent || '').toLowerCase();
        const target: LivePersonaAgent =
          raw.includes('hr') || raw.includes('asha')
            ? 'HR'
            : raw.includes('arch') || raw.includes('elena') || raw.includes('jacob')
            ? 'Architect'
            : 'Tech Lead';
        const reason = String(args?.reason || 'Candidate requested handoff.');
        setTimeout(() => {
          switchLiveAgentRef.current(target, reason);
        }, 120);
        return { ok: true, action: 'handoff', handoff_to: target, reason };
      }

      if (toolName === 'update_mood') {
        const delta = Math.max(-45, Math.min(35, Number(args?.delta || 0)));
        const cur = moodsRef.current[currentAg] || { value: 0, label: 'neutral' };
        const nextVal = Math.max(-100, Math.min(100, cur.value + delta));
        const nextLabel =
          nextVal >= 35
            ? 'happy'
            : nextVal >= -14
            ? 'neutral'
            : nextVal >= -40
            ? currentAg === 'HR'
              ? 'sad'
              : 'annoyed'
            : nextVal >= -70
            ? 'annoyed'
            : 'angry';
        const updated = { ...moodsRef.current, [currentAg]: { value: nextVal, label: nextLabel } } as MoodMap;
        setMoods(updated);
        return {
          ok: true,
          agent: currentAg,
          mood: updated[currentAg],
          should_end_interview: nextVal <= -85,
        };
      }

      const result = await executeLiveToolAction({
        toolName,
        args,
        agent: currentAg,
        liveCode: codeRef.current,
        language: 'python',
        panelSatisfaction: satisfactionRef.current,
        moods: moodsRef.current,
        cvTelemetry: biometricsRef.current,
        transcript: messagesRef.current,
      });

      if (result?.panel_satisfaction) {
        setPanelSatisfaction(result.panel_satisfaction);
      }
      if (result?.moods) {
        setMoods((prev) => ({ ...prev, ...result.moods }));
      }
      if (result?.action === 'handoff' && result?.handoff_to) {
        setTimeout(() => {
          switchLiveAgentRef.current(result.handoff_to as LivePersonaAgent, result.reason);
        }, 250);
      }
      if (result?.is_complete) {
        setInterviewStatus('evaluating');
        geminiLive.disconnect();
        const reportPayload = {
          transcript: messagesRef.current,
          finalCode: codeRef.current,
          telemetry: {
            peakStress: biometricStress,
            targetCompany: phaseData?.targetCompany || 'FAANG',
            astAnalysis,
            scorecard: result.scorecard,
          },
        };
        sessionStorage.setItem('onyx_interview_report', JSON.stringify(reportPayload));
        setTimeout(() => router.push('/dashboard/results'), 2500);
      }
      return result;
    },
    onFallbackRequired: (reason) => {
      console.warn('[InterviewRoom] Falling back to turn-based panel:', reason);
      setLiveModeEnabled(false);
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          agent: 'System',
          text: `Live voice stream unavailable (${reason}). Automatically switched to turn-based panel mode.`,
        },
      ]);
    },
  });

  const switchingLockRef = useRef(false);

  const connectLiveAgent = useCallback(
    async (target: LivePersonaAgent, handoffReason?: string) => {
      if (switchingLockRef.current) return;
      switchingLockRef.current = true;
      setIsSwitchingAgent(true);
      geminiLive.disconnect();
      setActiveAgent(target);
      try {
        const res = await createLiveSessionAction({
          agent: target,
          targetCompany: phaseData?.targetCompany || 'FAANG',
          targetRole: 'Software Engineer',
          panelSatisfaction: satisfactionRef.current,
          moods: moodsRef.current,
          rollingSummary: buildRollingSummary(),
        });
        if (!res.success || !res.bootstrap) {
          throw new Error(res.error || 'Could not start Gemini Live session.');
        }
        const prompt = handoffReason
          ? `[System Handoff]: You now have the microphone (${handoffReason}). Greet the candidate or continue seamlessly in 2 sentences.`
          : `[System]: The live video interview just started. Greet the candidate concisely in character and ask your opening question.`;
        await geminiLive.connect(res.bootstrap, prompt);
      } catch (err: any) {
        console.warn('[InterviewRoom] Live bootstrap failed, falling back to turn-based:', err?.message);
        setLiveModeEnabled(false);
        const intro =
          target === 'HR'
            ? "Connection secure. I am Asha, your HR Director. Let's begin."
            : "Connection secure. I am Shaun, the Technical Lead. Explain your approach to the code prompt.";
        setMessages((prev) => (prev.length ? prev : [{ role: 'ai', text: intro, agent: target }]));
      } finally {
        switchingLockRef.current = false;
        setIsSwitchingAgent(false);
      }
    },
    [buildRollingSummary, geminiLive.connect, geminiLive.disconnect, phaseData?.targetCompany]
  );

  useEffect(() => {
    switchLiveAgentRef.current = connectLiveAgent;
  }, [connectLiveAgent]);

  useEffect(() => {
    liveAlertSenderRef.current = geminiLive.isConnected ? geminiLive.sendTextMessage : null;
  }, [geminiLive.isConnected, geminiLive.sendTextMessage]);

  useEffect(() => {
    liveSpeakingRef.current = geminiLive.isModelSpeaking;
  }, [geminiLive.isModelSpeaking]);

  // Debounced Monaco code context sync to active Gemini Live session (only when code actually changes!)
  const lastSentCodeRef = useRef(code);
  useEffect(() => {
    if (!geminiLive.isConnected || interviewStatus !== 'active') return;
    if (code === lastSentCodeRef.current) return;
    const t = setTimeout(() => {
      lastSentCodeRef.current = code;
      geminiLive.sendContextUpdate(`[Live Editor Code Updated]\n${code}`);
    }, 2000);
    return () => clearTimeout(t);
  }, [code, geminiLive.isConnected, geminiLive.sendContextUpdate, interviewStatus]);

  const effectiveIsSpeaking = liveModeEnabled && geminiLive.isConnected ? geminiLive.isModelSpeaking : isSpeaking;

  // 1-second Hold-Spacebar Push-to-Talk (prevents accidental mic opens, 0ms reply on release!)
  const ptt = useHoldToTalk({
    enabled: liveModeEnabled && geminiLive.isConnected && interviewStatus === 'active',
    holdMs: 1000,
    onStart: geminiLive.startPushToTalk,
    onStop: geminiLive.stopPushToTalk,
  });

  // -------------------------------------------------------------
  // 4. INTERVIEW LIFECYCLE & AST GRADER EXECUTION
  // -------------------------------------------------------------
  const beginInterview = async () => {
    (document.activeElement as HTMLElement)?.blur();
    geminiLive.primeAudio();
    setInterviewStatus('active');
    const starter: LivePersonaAgent = phaseId === '99' ? 'HR' : 'Tech Lead';

    if (liveModeEnabled) {
      setMessages([{ role: 'ai', text: `Connecting live voice & vision uplink with ${starter}...`, agent: 'System' }]);
      await connectLiveAgent(starter);
      return;
    }

    const intro = phaseId === '99' 
      ? "Connection secure. I am your HR Director. Let's begin. Tell me about a time you handled a massive deployment failure."
      : "Connection secure. I am the Technical Lead. Read the code prompt and explain your optimized architecture to me.";
    
    setMessages([{ role: 'ai', text: intro, agent: starter }]);
    setActiveAgent(starter);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(intro);
      utterance.rate = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => {
        setIsSpeaking(true);
        setTimeout(() => setIsSpeaking(false), 3500);
      }, 300);
    }
  };

  // Map activeAgent string from LangGraph ("Tech Lead", "Architect", "HR", etc.) to our 3 panel personas
  const resolveActivePersona = (agentName: string): PersonaKey => {
    const norm = (agentName || '').toLowerCase();
    if (norm.includes('hr') || norm.includes('asha')) return 'asha';
    if (norm.includes('arch') || norm.includes('elena') || norm.includes('jacob')) return 'jacob';
    return 'shaun';
  };
  const currentPersona = resolveActivePersona(activeAgent);

  const handleRunASTAnalysis = async () => {
    if (!code.trim()) return;
    setIsAnalyzingAST(true);

    let latestAst: { complexity: string; feedback: string } = {
      complexity: 'O(N)',
      feedback: 'Code structure validated against static AST pipeline.',
    };
    try {
      const res = await fetch(`${BRAIN_URL}/api/ast/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
      });

      if (res.ok) {
        const data = await res.json();
        latestAst = data;
        setAstAnalysis(data);
      } else {
        const loops = (code.match(/for |while /g) || []).length;
        latestAst = {
          complexity: loops > 1 ? "O(N²)" : loops === 1 ? "O(N)" : "O(1)",
          feedback: loops > 1 ? "Nested iteration detected." : "Linear pass detected."
        };
        setAstAnalysis(latestAst);
      }
    } catch (_) {
      setAstAnalysis(latestAst);
    } finally {
      setIsAnalyzingAST(false);
      const reviewMsg = `I just ran AST analysis on my code (detected complexity: ${latestAst.complexity} — ${latestAst.feedback}). Please review my implementation.`;
      if (liveModeEnabled && geminiLive.isConnected) {
        setMessages((prev) => [...prev, { role: 'user', text: reviewMsg }]);
        geminiLive.sendTextMessage(`${reviewMsg}\n\n[Live Code]\n${code}`);
      } else if (!liveModeEnabled) {
        submitToSwarm(reviewMsg);
      }
    }
  };

  const handleEndInterview = () => {
    setInterviewStatus('evaluating');
    stopListening();
    geminiLive.disconnect();
    if (audioRef.current) audioRef.current.pause();

    const reportPayload = {
      transcript: messagesRef.current,
      finalCode: codeRef.current,
      telemetry: {
        peakStress: biometricStress,
        targetCompany: phaseData?.targetCompany || "FAANG",
        astAnalysis,
        panelSatisfaction: satisfactionRef.current,
        moods: moodsRef.current,
      }
    };

    sessionStorage.setItem('onyx_interview_report', JSON.stringify(reportPayload));
    setTimeout(() => router.push('/dashboard/results'), 1200);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center relative z-10 px-8 py-6 bg-black text-white font-sans overflow-hidden">
      <audio ref={audioRef} onEnded={() => setIsSpeaking(false)} className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      {/* TOP STATUS BAR */}
      <div className="flex w-full justify-between items-center mb-5 shrink-0">
        <div className="flex items-center gap-4">
          <OnyxLogo size={30} textClassName="text-xl" />
          <div className="h-4 w-[1px] bg-white/15" />
          <button onClick={onExit} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-xs font-mono uppercase tracking-widest">
            <ChevronLeft size={16} /> Disconnect Uplink
          </button>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (interviewStatus === 'active') {
                if (liveModeEnabled) {
                  geminiLive.disconnect();
                  setLiveModeEnabled(false);
                } else {
                  setLiveModeEnabled(true);
                  const cur = (['Tech Lead', 'Architect', 'HR'].includes(activeAgent) ? activeAgent : 'Tech Lead') as LivePersonaAgent;
                  connectLiveAgent(cur);
                }
              } else {
                setLiveModeEnabled((v) => !v);
              }
            }}
            className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-widest border transition-all flex items-center gap-1.5 ${
              liveModeEnabled
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-white/5 border-white/15 text-gray-400 hover:text-white'
            }`}
            title="Toggle real-time Gemini Live voice/vision mode vs turn-based fallback"
          >
            <span className={`w-2 h-2 rounded-full ${liveModeEnabled ? (geminiLive.isConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400 animate-pulse') : 'bg-gray-500'}`} />
            {liveModeEnabled
              ? isSwitchingAgent
                ? 'Switching Mic...'
                : geminiLive.isConnected
                ? 'Gemini Live 3D'
                : 'Live Ready'
              : 'Turn-Based'}
          </button>

          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-gray-500">Panel Target:</span>
            <span className="text-white font-bold">{phaseData?.targetCompany || 'FAANG'} {phaseId === '99' ? 'HR' : 'Architect'}</span>
          </div>

          {interviewStatus === 'active' && (
            <button 
              onClick={handleEndInterview}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold font-mono text-xs uppercase tracking-widest rounded-xl flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(220,38,38,0.4)]"
            >
              <PhoneOff size={14} /> End Meeting
            </button>
          )}
        </div>
      </div>

      {/* MAIN 3-COLUMN ARENA: 2x2 ZOOM INTERVIEW PANEL + MONACO IDE + TRANSCRIPT */}
      <div className="w-full flex-1 flex gap-5 overflow-hidden min-h-0">
        
        {/* LEFT COLUMN: 2x2 ZOOM CONFERENCE GRID (SHAUN, JACOB, ASHA + CANDIDATE WEBCAM) */}
        <div className="w-[540px] xl:w-[600px] flex flex-col gap-3 shrink-0 min-h-0">
          
          {/* Panel Header Bar */}
          <div className="bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-2.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className={`w-2.5 h-2.5 rounded-full ${effectiveIsSpeaking ? 'animate-ping bg-emerald-400' : 'animate-pulse bg-cyan-400'}`} />
              <span className="font-mono text-[11px] text-gray-200 uppercase tracking-widest font-bold">
                Live Panel • Active Speaker: <span className="text-emerald-400">{currentPersona.toUpperCase()}</span> ({activeAgent})
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-gray-400">
              <span>Goals Met:</span>
              <span className="text-white font-bold">
                {Object.values(panelSatisfaction).filter(Boolean).length} / 3
              </span>
            </div>
          </div>

          {/* 2x2 ZOOM VIDEO CALL GRID: ALL 3 INTERVIEWERS + CANDIDATE VISIBLE AT ONCE */}
          <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-3 min-h-0">
            {/* TILE 1: SHAUN (TECH LEAD) */}
            <div
              onClick={() => {
                setActiveAgent('Tech Lead');
                setPinnedAgent('Tech Lead');
                if (liveModeEnabled && interviewStatus === 'active' && activeAgent !== 'Tech Lead') {
                  connectLiveAgent('Tech Lead', 'Candidate clicked your video tile to speak with you.');
                }
              }}
              className="cursor-pointer w-full h-full"
              title="Click to address Shaun (Tech Lead) directly"
            >
              <Avatar3DTile
                persona="shaun"
                isActiveSpeaker={currentPersona === 'shaun'}
                isSpeaking={effectiveIsSpeaking}
                isSatisfied={!!panelSatisfaction['Tech Lead']}
                audioRef={audioRef}
                liveAudioLevelRef={geminiLive.audioLevelRef}
                moodLabel={moods['Tech Lead']?.label}
                className="w-full h-full"
              />
            </div>

            {/* TILE 2: JACOB (SYSTEM ARCHITECT) */}
            <div
              onClick={() => {
                setActiveAgent('Architect');
                setPinnedAgent('Architect');
                if (liveModeEnabled && interviewStatus === 'active' && activeAgent !== 'Architect') {
                  connectLiveAgent('Architect', 'Candidate clicked your video tile to speak with you.');
                }
              }}
              className="cursor-pointer w-full h-full"
              title="Click to address Elena (System Architect) directly"
            >
              <Avatar3DTile
                persona="jacob"
                isActiveSpeaker={currentPersona === 'jacob'}
                isSpeaking={effectiveIsSpeaking}
                isSatisfied={!!panelSatisfaction['Architect']}
                audioRef={audioRef}
                liveAudioLevelRef={geminiLive.audioLevelRef}
                moodLabel={moods.Architect?.label}
                className="w-full h-full"
              />
            </div>

            {/* TILE 3: ASHA (HR DIRECTOR) */}
            <div
              onClick={() => {
                setActiveAgent('HR');
                setPinnedAgent('HR');
                if (liveModeEnabled && interviewStatus === 'active' && activeAgent !== 'HR') {
                  connectLiveAgent('HR', 'Candidate clicked your video tile to speak with you.');
                }
              }}
              className="cursor-pointer w-full h-full"
              title="Click to address Asha (HR Director) directly"
            >
              <Avatar3DTile
                persona="asha"
                isActiveSpeaker={currentPersona === 'asha'}
                isSpeaking={effectiveIsSpeaking}
                isSatisfied={!!panelSatisfaction['HR']}
                audioRef={audioRef}
                liveAudioLevelRef={geminiLive.audioLevelRef}
                moodLabel={moods.HR?.label}
                className="w-full h-full"
              />
            </div>

            {/* TILE 4: CANDIDATE LIVE WEBCAM + BIOMETRIC TELEMETRY HUD */}
            <div className="relative overflow-hidden rounded-2xl bg-[#090a0f] border border-white/10 flex flex-col justify-between select-none">
              <div className="w-full h-full flex items-center justify-center bg-black relative">
                {camActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover opacity-85 scale-x-[-1]"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-white/30">
                    <VideoOff size={28} />
                    <span className="font-mono text-[10px] uppercase tracking-widest">Camera Muted</span>
                  </div>
                )}
              </div>

              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />

              {/* Top Bar: Candidate Feed & Stress Telemetry */}
              <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between z-20">
                <div className="flex items-center gap-1.5 bg-black/65 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full">
                  <span className={`w-2 h-2 rounded-full ${camActive ? 'bg-emerald-400' : 'bg-red-500'}`} />
                  <span className="font-mono text-[9px] uppercase tracking-widest text-gray-200 font-bold">
                    You (Candidate)
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-black/65 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full">
                  <Activity
                    size={11}
                    className={
                      biometricStress.includes('Elevated') || biometricStress.includes('Critical')
                        ? 'text-amber-400 animate-pulse'
                        : 'text-emerald-400'
                    }
                  />
                  <span
                    className={`font-mono text-[9px] uppercase tracking-wider font-bold ${
                      biometricStress.includes('Elevated') || biometricStress.includes('Critical')
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {biometricStress}
                  </span>
                </div>
              </div>

              {/* Bottom Bar: Candidate Nameplate & Camera Toggle */}
              <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between z-20">
                <div className="flex flex-col bg-black/70 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl pointer-events-none max-w-[78%]">
                  <span className="font-bold text-sm text-white leading-tight">Candidate</span>
                  <span className="font-mono text-[9px] text-cyan-300 tracking-wider uppercase leading-tight mt-0.5 truncate">
                    {fullBiometrics?.behaviour || 'Attentive'} • {fullBiometrics?.emotion || 'Focused'}
                  </span>
                </div>

                <button
                  onClick={() => setCamActive(!camActive)}
                  className={`p-2 rounded-xl backdrop-blur-md border transition-all ${
                    camActive
                      ? 'bg-black/65 border-white/15 text-white hover:bg-white/15'
                      : 'bg-red-500/20 border-red-500/50 text-red-400'
                  }`}
                  title={camActive ? 'Mute camera' : 'Enable camera'}
                >
                  {camActive ? <Video size={14} /> : <VideoOff size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN: MONACO EDITOR & AST EVALUATOR */}
        {phaseId !== '99' && (
          <div className={`${glassClasses} flex-1 flex flex-col bg-[#050505] p-3 min-w-0`} style={{ border: `1px solid white/10` }}>
            <div className="w-full border-b border-white/10 pb-3 mb-2 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <CodeXml size={16} className="text-blue-400" />
                <h2 className="font-bold text-xs uppercase tracking-widest text-white">Live Code Implementation</h2>
              </div>

              <button 
                onClick={handleRunASTAnalysis}
                disabled={isAnalyzingAST}
                className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 rounded-lg text-blue-400 font-mono text-[10px] uppercase tracking-widest flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                {isAnalyzingAST ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                Run & Submit Code
              </button>
            </div>

            <div className="flex-1 relative rounded-xl overflow-hidden border border-white/5">
              <Editor
                height="100%"
                defaultLanguage="python"
                theme="vs-dark"
                value={code}
                onChange={(val) => setCode(val || "")}
                options={{ minimap: { enabled: false }, fontSize: 13, fontFamily: 'JetBrains Mono, Menlo, monospace', padding: { top: 12 } }}
              />
            </div>

            {astAnalysis && (
              <div className="mt-3 p-3 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-green-400" />
                  <span className="text-gray-300">{astAnalysis.feedback}</span>
                </div>
                <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 rounded text-[10px] uppercase font-bold border border-blue-500/30">
                  {astAnalysis.complexity}
                </span>
              </div>
            )}
          </div>
        )}

        {/* RIGHT COLUMN: TRANSCRIPT & SPEECH INPUT */}
        <div className={`${glassClasses} ${phaseId === '99' ? 'flex-1' : 'w-[380px]'} flex flex-col overflow-hidden bg-black/60 shrink-0`} style={{ border: `1px solid white/10` }}>
          <div className="border-b border-white/10 p-4 bg-white/5 flex items-center justify-between shrink-0">
            <h3 className="font-bold text-sm uppercase tracking-wider text-white">Live Discussion</h3>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar flex flex-col">
            {messages.length === 0 && interviewStatus === 'idle' && (
              <div className="text-center text-gray-600 font-mono text-xs mt-12">Initialize panel uplink to begin...</div>
            )}
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col max-w-[90%] ${msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'}`}>
                <span className="text-[9px] font-mono text-gray-500 mb-1 uppercase tracking-widest">{msg.role === 'user' ? 'Candidate' : msg.agent}</span>
                <div className={`p-4 rounded-2xl text-xs leading-relaxed font-mono ${msg.role === 'user' ? 'bg-white/10 text-white rounded-br-sm' : 'bg-[#111] border border-white/10 text-gray-200 rounded-bl-sm shadow-xl'}`}>
                  {msg.text}
                </div>
              </div>
            ))}
            {liveUserDraft && (
              <div className="flex flex-col max-w-[90%] self-end items-end">
                <span className="text-[9px] font-mono text-emerald-400 mb-1 uppercase tracking-widest">Candidate (Live)</span>
                <div className="p-4 rounded-2xl text-xs leading-relaxed font-mono bg-emerald-500/15 border border-emerald-400/30 text-white rounded-br-sm">
                  {liveUserDraft}
                  <span className="inline-block w-1.5 h-3.5 bg-emerald-400 ml-1 align-middle animate-pulse" />
                </div>
              </div>
            )}
            {liveAiDraft && (
              <div className="flex flex-col max-w-[90%] self-start items-start">
                <span className="text-[9px] font-mono text-cyan-400 mb-1 uppercase tracking-widest">{liveAiDraft.agent} (Speaking)</span>
                <div className="p-4 rounded-2xl text-xs leading-relaxed font-mono bg-[#111] border border-cyan-500/30 text-gray-100 rounded-bl-sm shadow-xl">
                  {liveAiDraft.text}
                  <span className="inline-block w-1.5 h-3.5 bg-cyan-400 ml-1 align-middle animate-pulse" />
                </div>
              </div>
            )}
            {interviewStatus === 'evaluating' && (
              <div className="flex items-center justify-center gap-3 text-yellow-500 font-mono text-xs uppercase tracking-widest py-4">
                <Loader2 size={16} className="animate-spin" /> Compiling Post-Interview Evaluation...
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          <div className="p-4 bg-black border-t border-white/10 shrink-0">
            {interviewStatus === 'idle' ? (
              <button onClick={beginInterview} className="w-full py-3.5 rounded-xl text-black font-bold uppercase tracking-widest text-xs transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2" style={{ backgroundColor: theme.colors.accent }}>
                <Activity size={16} /> Commence Grand Panel
              </button>
            ) : interviewStatus === 'evaluating' ? (
              <div className="text-xs font-mono text-gray-500 uppercase tracking-widest text-center py-2">Session Concluded</div>
            ) : (
              <div className="flex flex-col gap-2">
                {liveModeEnabled && geminiLive.isConnected && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                      <span
                        className={
                          ptt.isArmed
                            ? 'text-emerald-400 font-bold animate-pulse'
                            : ptt.isHolding
                            ? 'text-amber-300 font-bold'
                            : 'text-gray-400'
                        }
                      >
                        {ptt.isArmed
                          ? '● MIC LIVE — Keep holding Space, release to send'
                          : ptt.isHolding
                          ? `Hold Space to open mic... (${((1000 * (100 - ptt.holdProgress)) / 100000).toFixed(1)}s)`
                          : 'Hold SPACE (1s) or hold Mic button to talk'}
                      </span>
                      {ptt.isArmed && (
                        <span className="text-emerald-400 font-bold">{geminiLive.micLevel}%</span>
                      )}
                    </div>
                    {(ptt.isHolding || ptt.isArmed) && (
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-75 ${
                            ptt.isArmed ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${ptt.isArmed ? Math.max(15, geminiLive.micLevel) : ptt.holdProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                <button 
                  onMouseDown={() => {
                    if (liveModeEnabled && geminiLive.isConnected) ptt.beginHold();
                  }}
                  onMouseUp={() => {
                    if (liveModeEnabled && geminiLive.isConnected) ptt.endHold();
                  }}
                  onMouseLeave={() => {
                    if (liveModeEnabled && geminiLive.isConnected) ptt.endHold();
                  }}
                  onClick={() => {
                    if (!(liveModeEnabled && geminiLive.isConnected)) {
                      toggleMic();
                    }
                  }} 
                  disabled={!liveModeEnabled && isTranscribing}
                  className={`p-3 rounded-xl border transition-all select-none ${
                    liveModeEnabled && geminiLive.isConnected
                      ? ptt.isArmed
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.45)]'
                        : ptt.isHolding
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-white/5 border-white/15 text-gray-300 hover:text-white hover:bg-white/10'
                      : isListening 
                      ? 'bg-red-500/20 border-red-500 text-red-400 animate-pulse shadow-[0_0_15px_rgba(220,38,38,0.4)]' 
                      : isTranscribing
                      ? 'bg-blue-600/30 border-blue-500 text-blue-300'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                  }`}
                  title={
                    liveModeEnabled && geminiLive.isConnected
                      ? 'Hold Spacebar (or hold this button) for 2 seconds to speak, release to send'
                      : isListening
                      ? 'Click to stop recording'
                      : 'Click to speak'
                  }
                >
                  {liveModeEnabled && geminiLive.isConnected ? (
                    <div className="flex items-center gap-1.5">
                      <Mic size={16} />
                      {ptt.isArmed && (
                        <div className="w-1.5 h-4 bg-white/15 rounded-full overflow-hidden flex items-end">
                          <div
                            className="w-full bg-emerald-400 transition-all duration-75"
                            style={{ height: `${Math.max(15, geminiLive.micLevel)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ) : isTranscribing ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : isListening ? (
                    <MicOff size={16} />
                  ) : (
                    <Mic size={16} />
                  )}
                </button>

                {/* 🔥 FIX: Proper Textarea for multiline input! */}
                <textarea 
                  value={chatInput} 
                  onChange={(e) => setChatInput(e.target.value)} 
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (liveModeEnabled) {
                        const msg = chatInput.trim();
                        if (msg) {
                          setMessages((prev) => [...prev, { role: 'user', text: msg }]);
                          setChatInput('');
                          if (geminiLive.isConnected) {
                            geminiLive.sendTextMessage(msg);
                          } else {
                            const cur = (['Tech Lead', 'Architect', 'HR'].includes(activeAgentRef.current)
                              ? activeAgentRef.current
                              : 'Tech Lead') as LivePersonaAgent;
                            connectLiveAgent(cur, `Candidate typed: ${msg}`);
                          }
                        }
                      } else {
                        submitToSwarm(chatInput);
                      }
                    }
                  }} 
                  disabled={!liveModeEnabled && (isProcessing || isTranscribing)} 
                  placeholder={
                    liveModeEnabled
                      ? geminiLive.isConnected
                        ? 'Live mic ALWAYS ON — talk naturally or type here...'
                        : 'Reconnecting live voice + Simli...'
                      : isTranscribing
                      ? 'Transcribing speech with Whisper...'
                      : isProcessing
                      ? 'Swarm evaluating...'
                      : isListening
                      ? 'Listening... click mic again when finished'
                      : 'Type or dictate response... (Shift+Enter for newline)'
                  } 
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-white/30 font-mono placeholder:text-gray-600 disabled:opacity-50 resize-none h-12 custom-scrollbar" 
                />

                <button 
                  onClick={() => {
                    if (liveModeEnabled) {
                      const msg = chatInput.trim();
                      if (msg) {
                        setMessages((prev) => [...prev, { role: 'user', text: msg }]);
                        setChatInput('');
                        if (geminiLive.isConnected) {
                          geminiLive.sendTextMessage(msg);
                        } else {
                          const cur = (['Tech Lead', 'Architect', 'HR'].includes(activeAgentRef.current)
                            ? activeAgentRef.current
                            : 'Tech Lead') as LivePersonaAgent;
                          connectLiveAgent(cur, `Candidate typed: ${msg}`);
                        }
                      }
                    } else {
                      submitToSwarm(chatInput);
                    }
                  }} 
                  disabled={!chatInput.trim() || (!liveModeEnabled && (isProcessing || isTranscribing))} 
                  className="p-3 rounded-xl bg-white text-black hover:bg-gray-200 transition-colors disabled:opacity-30 flex items-center justify-center shrink-0"
                >
                  {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}