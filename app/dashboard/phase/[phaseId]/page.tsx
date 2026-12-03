'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ChevronLeft, 
  ChevronRight, 
  Play, 
  Target, 
  BookOpenText, 
  CodeXml, 
  Mic, 
  MicOff,
  Volume2, 
  VolumeX,
  Loader2, 
  CheckCircle, 
  XCircle, 
  Send,
  Monitor,
  MonitorOff,
  Radio
} from 'lucide-react';
import Editor from '@monaco-editor/react';

import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, Float, Center, Resize, Stars } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';

import InterviewRoom from '@/app/components/InterviewRoom';
import AmazonAIAssessment from '@/app/components/AmazonAIAssessment';
import OnyxLogo from '@/app/components/OnyxLogo';
import { 
  getUserRoadmapAction, 
  gradeAssignmentAction, 
  saveCodeSubmissionAction,
  startLectureAction,
  chatWithDivaAction,
  createLiveSessionAction,
  executeLiveToolAction
} from '@/app/actions';
import { useSpeechToText } from '@/lib/useSpeechToText';
import { useGeminiLive } from '@/lib/useGeminiLive';
import { useHoldToTalk } from '@/lib/useHoldToTalk';

const PHASE_THEMES: { [key: string]: { name: string, model: string, colors: { primary: string, accent: string, glow: string } } } = {
  '1': { name: 'Fractured Earth', model: 'planet1.glb', colors: { primary: '#3b82f6', accent: '#ea580c', glow: 'rgba(234, 88, 12, 0.4)' } },
  '2': { name: 'Volcanic Forge', model: 'planet2.glb', colors: { primary: '#f97316', accent: '#ef4444', glow: 'rgba(249, 115, 22, 0.4)' } },
  '3': { name: 'Amethyst Core', model: 'planet3.glb', colors: { primary: '#a855f7', accent: '#f0abfc', glow: 'rgba(168, 85, 247, 0.4)' } },
  '4': { name: 'Aegis Halo', model: 'planet4.glb', colors: { primary: '#6366f1', accent: '#fbbf24', glow: 'rgba(99, 102, 241, 0.4)' } },
  '5': { name: 'Glacial Nexus', model: 'planet5.glb', colors: { primary: '#0f766e', accent: '#22d3ee', glow: 'rgba(34, 211, 238, 0.4)' } },
  '99': { name: 'HR Basecamp', model: 'moon.glb', colors: { primary: '#e2e8f0', accent: '#94a3b8', glow: 'rgba(226, 232, 240, 0.4)' } },
  '100': { name: 'The Core (Tech Boss)', model: 'sun.glb', colors: { primary: '#fbbf24', accent: '#ef4444', glow: 'rgba(251, 191, 36, 0.6)' } }
};

const CinematicPlanet = ({ theme }: { theme: any }) => {
  const { scene } = useGLTF(`/${theme.model}`) as any;
  const ref = useRef<THREE.Group>(null);
  const copiedScene = useMemo(() => scene.clone(), [scene, theme.model]);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.1;
  });

  return (
    <Float speed={2} rotationIntensity={0.2} floatIntensity={1}>
      <group ref={ref} position={[-15, 0, -20]}>
        <Center><Resize scale={30}><primitive object={copiedScene} /></Resize></Center>
        <pointLight distance={150} intensity={80} color={theme.colors.primary} position={[10, 10, 10]} />
        <pointLight distance={100} intensity={40} color="#ffffff" position={[-10, -10, -10]} />
      </group>
    </Float>
  );
};

export default function PhasePage() {
  const router = useRouter();
  const params = useParams();
  const phaseId = (params?.phaseId as string) || '1';
  const theme = useMemo(() => PHASE_THEMES[phaseId] || PHASE_THEMES['1'], [phaseId]);
  const isSpecialPhase = phaseId === '99' || phaseId === '100';

  const [isSimpleMode, setIsSimpleMode] = useState(false);
  const [phaseState, setPhaseState] = useState<'overview' | 'roadmap' | 'moduleDetail' | 'interview'>('overview');
  const [isLoading, setIsLoading] = useState(true);
  const [phaseData, setPhaseData] = useState<any>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);

  // Audio, Speech-to-Text & Comlink States
  const [isOnyxThinking, setIsOnyxThinking] = useState(false);
  const [isOnyxSpeaking, setIsOnyxSpeaking] = useState(false);
  const [transcript, setTranscript] = useState<{ id: string; speaker: string; agent?: string; text: string; audio_base64?: string | null }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [pendingAudio, setPendingAudio] = useState<{ text: string; audioBase64?: string | null } | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const divaWebcamRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);

  // Live Diva (Faceless Gemini Live Voice + Screen Share + Barge-In)
  const [divaLiveMode, setDivaLiveMode] = useState(false);
  const [divaUserDraft, setDivaUserDraft] = useState('');
  const [divaAiDraft, setDivaAiDraft] = useState('');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [divaTheoryCleared, setDivaTheoryCleared] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const divaCamStreamRef = useRef<MediaStream | null>(null);

  const stopAllSpeech = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsOnyxSpeaking(false);
  };

  const playSpeech = async (text: string, audioBase64?: string | null) => {
    stopAllSpeech();

    const speakWithBrowser = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsOnyxSpeaking(false);
        return;
      }
      const clean = (text || '').replace(/[*#_`]/g, '').trim();
      if (!clean) {
        setIsOnyxSpeaking(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      utterance.pitch = 1.05;

      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => 
        /female|samantha|victoria|sonia|zira|karen|moira|tessa/i.test(v.name) && v.lang.startsWith('en')
      ) || voices.find(v => v.lang.startsWith('en'));
      if (femaleVoice) utterance.voice = femaleVoice;

      utterance.onstart = () => setIsOnyxSpeaking(true);
      utterance.onend = () => setIsOnyxSpeaking(false);
      utterance.onerror = () => setIsOnyxSpeaking(false);

      window.speechSynthesis.speak(utterance);
    };

    if (audioBase64 && audioRef.current) {
      const src = audioBase64.startsWith('data:')
        ? audioBase64
        : audioBase64.startsWith('UklGR')
        ? `data:audio/wav;base64,${audioBase64}`
        : `data:audio/mpeg;base64,${audioBase64}`;
      audioRef.current.src = src;
      setIsOnyxSpeaking(true);
      try {
        await audioRef.current.play();
        setAutoplayBlocked(false);
      } catch (err: any) {
        console.warn("[Diva TTS] Audio element playback error:", err);
        if (err?.name === "NotAllowedError") {
          setAutoplayBlocked(true);
          setPendingAudio({ text, audioBase64 });
          setIsOnyxSpeaking(false);
        } else {
          speakWithBrowser();
        }
      }
    } else {
      speakWithBrowser();
    }
  };

  // If autoplay was blocked by browser policy on initial load, unblock on first click/keypress
  useEffect(() => {
    if (!autoplayBlocked || !pendingAudio) return;
    const handleFirstInteraction = () => {
      setAutoplayBlocked(false);
      playSpeech(pendingAudio.text, pendingAudio.audioBase64);
      setPendingAudio(null);
    };
    window.addEventListener('click', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [autoplayBlocked, pendingAudio]);

  // Coding Assessment States
  const [dynamicQuestions, setDynamicQuestions] = useState<string[]>([]);
  const DEFAULT_COMMENT = "# Write your implementation here...\n";
  const [codeAnswers, setCodeAnswers] = useState<Record<number, string>>({});
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [isGrading, setIsGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState<any>(null);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  const [failedAttempts, setFailedAttempts] = useState<Record<number, number>>({});

  const glassClasses = `bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-2xl`;
  const getDynamicGlow = (intensity: number) => `-${intensity}0px 0 100px -30px ${theme.colors.glow}`;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Load Roadmap Data from DB
  useEffect(() => {
    async function loadData() {
      if (isSpecialPhase) {
        setPhaseData({
          summary: phaseId === '99' ? "Behavioral Analysis & Soft Skills Check." : "Final Technical Architecture Review.",
          targetCompany: "FAANG",
          learningGoals: phaseId === '99' ? ['Leadership Principles', 'Conflict Resolution'] : ['System Design', 'Scalability'],
          modules: []
        });
        setIsLoading(false);
        return;
      }

      const res = await getUserRoadmapAction();
      if (res.success && res.roadmap) {
        const pIdNum = parseInt(phaseId);
        const startIdx = (pIdNum - 1) * 3 + 1;
        const currentPhaseNodes = res.roadmap.nodes.filter((n: any) => n.sequenceIndex >= startIdx && n.sequenceIndex <= startIdx + 2);

        setPhaseData({
          summary: `Phase ${phaseId} of your ${res.roadmap.title} curriculum.`,
          targetCompany: res.roadmap.title,
          learningGoals: currentPhaseNodes.map((n: any) => n.chapterTitle),
          modules: currentPhaseNodes
        });
      }
      setIsLoading(false);
    }
    loadData();
  }, [phaseId, isSpecialPhase]);

  const currentModule = useMemo(() => {
    if (!phaseData || isSpecialPhase) return null;
    return phaseData.modules.find((m: any) => m.id === selectedModuleId);
  }, [selectedModuleId, phaseData, isSpecialPhase]);

  const currentCodeText = codeAnswers[currentQuestionIdx] ?? DEFAULT_COMMENT;
  const currentCodeRef = useRef(currentCodeText);
  const currentModuleRef = useRef(currentModule);
  useEffect(() => { currentCodeRef.current = currentCodeText; }, [currentCodeText]);
  useEffect(() => { currentModuleRef.current = currentModule; }, [currentModule]);

  const divaLive = useGeminiLive({
    webcamVideoRef: divaWebcamRef,
    screenVideoRef,
    frameIntervalMs: 2000,
    muteLocalAudio: false,
    onUnexpectedClose: () => {
      if (divaLiveMode) {
        setTimeout(() => {
          reconnectDivaLiveRef.current();
        }, 600);
      }
    },
    onTranscript: (role, text, finished) => {
      if (!text) return;
      if (role === 'user') {
        if (finished) {
          setDivaUserDraft('');
          setTranscript((prev) => [
            ...prev,
            { id: `live_${Date.now()}_${Math.random()}`, speaker: 'User', text },
          ]);
        } else {
          setDivaUserDraft(text);
        }
      } else {
        if (finished) {
          setDivaAiDraft('');
          setTranscript((prev) => [
            ...prev,
            { id: `live_${Date.now()}_${Math.random()}`, speaker: 'Diva', agent: 'Diva', text },
          ]);
        } else {
          setDivaAiDraft(text);
        }
      }
    },
    onToolCall: async (toolName, args) => {
      const mod = currentModuleRef.current;
      const result = await executeLiveToolAction({
        toolName,
        args,
        agent: 'Diva',
        liveCode: currentCodeRef.current,
        language: 'python',
        nodeId: mod?.id,
      });
      if (result?.action === 'theory_cleared') {
        setDivaTheoryCleared(true);
      }
      if (result?.action === 'grade_node_assignment') {
        setGradeResult({
          passed: result.passed,
          feedback: result.feedback,
          complexity: result.actual_complexity,
        });
      }
      return result;
    },
    onFallbackRequired: (reason) => {
      console.warn('[Diva Live] Falling back to standard chat:', reason);
      setDivaLiveMode(false);
    },
  });

  // Debounced Monaco editor sync to Live Diva (only when code actually changes)
  const lastDivaCodeRef = useRef(currentCodeText);
  useEffect(() => {
    if (!divaLive.isConnected) return;
    if (currentCodeText === lastDivaCodeRef.current) return;
    const t = setTimeout(() => {
      lastDivaCodeRef.current = currentCodeText;
      divaLive.sendContextUpdate(`[Candidate Monaco Editor Code]\n${currentCodeText}`);
    }, 2000);
    return () => clearTimeout(t);
  }, [currentCodeText, divaLive.isConnected, divaLive.sendContextUpdate]);

  const stopScreenShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setIsScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      stopScreenShare();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
        await screenVideoRef.current.play().catch(() => {});
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => stopScreenShare());
      setIsScreenSharing(true);
    } catch (err) {
      console.warn('[Diva ScreenShare] Cancelled or blocked:', err);
    }
  };

  const divaSwitchingRef = useRef(false);
  const reconnectDivaLiveRef = useRef<() => Promise<void>>(async () => {});

  const stopDivaLiveSession = async () => {
    divaLive.disconnect();
    stopScreenShare();
    divaCamStreamRef.current?.getTracks().forEach((t) => t.stop());
    divaCamStreamRef.current = null;
    setDivaLiveMode(false);
  };

  const startDivaLiveSession = async (customPrompt?: string) => {
    if (divaSwitchingRef.current) return;
    divaSwitchingRef.current = true;
    stopAllSpeech();
    divaLive.disconnect();
    setDivaLiveMode(true);
    try {
      const res = await createLiveSessionAction({
        agent: 'Diva',
        targetCompany: phaseData?.targetCompany || 'FAANG',
        targetRole: 'Software Engineer',
        moduleContext: `${currentModuleRef.current?.chapterTitle || 'Module'}\n${currentModuleRef.current?.studyMaterial || ''}`,
      });
      if (!res.success || !res.bootstrap) {
        throw new Error(res.error || 'Could not start Live Diva session.');
      }
      await divaLive.connect(
        res.bootstrap,
        customPrompt ||
          `[System]: Live Socratic tutoring session started for "${currentModuleRef.current?.chapterTitle || 'this module'}". Greet the student warmly in 2 sentences and ask a quick checkpoint question.`
      );
    } catch (err: any) {
      console.warn('[Diva Live] Bootstrap error:', err?.message);
      setDivaLiveMode(false);
    } finally {
      divaSwitchingRef.current = false;
    }
  };

  useEffect(() => {
    reconnectDivaLiveRef.current = () =>
      startDivaLiveSession('[System]: Live tutoring session reconnected. Continue seamlessly where we left off.');
  });

  const toggleDivaLive = async () => {
    divaLive.primeAudio();
    if (divaLiveMode) {
      await stopDivaLiveSession();
      return;
    }
    await startDivaLiveSession();
  };

  // Tear down Diva Live + Simli cleanly when switching modules or leaving moduleDetail so Simli's 1-session slot is freed
  useEffect(() => {
    if (phaseState !== 'moduleDetail' && divaLiveMode) {
      stopDivaLiveSession();
    }
  }, [phaseState, selectedModuleId]);

  const divaEffectiveSpeaking = divaLiveMode && divaLive.isConnected ? divaLive.isModelSpeaking : isOnyxSpeaking;

  const divaPtt = useHoldToTalk({
    enabled: divaLiveMode && divaLive.isConnected && phaseState === 'moduleDetail',
    holdMs: 1000,
    onStart: divaLive.startPushToTalk,
    onStop: divaLive.stopPushToTalk,
  });

  // AUTO-LECTURE & SPLIT-PANE INITIALIZATION
  useEffect(() => {
    if (!currentModule || isSpecialPhase) return;

    setCurrentQuestionIdx(0);
    setGradeResult(null);
    setCodeAnswers({});
    setFailedAttempts({});

    // Parse the assignment prompts immediately so the right panel is ready
    const prompts = currentModule?.assignmentPrompt?.split('\n\n') || [
      "1. Implement the core architectural class discussed in the briefing.",
      "2. Optimize the method to guarantee O(N) runtime constraints."
    ];
    setDynamicQuestions(prompts);

    setTranscript([
      { id: 'sys1', speaker: 'System', text: `// Target Node: ${currentModule.chapterTitle}` },
      { id: 'sys2', speaker: 'System', text: `// Initializing Socratic Mentor...` }
    ]);

    const triggerOpeningLecture = async () => {
      setIsOnyxThinking(true);
      try {
        const res = await startLectureAction(
          currentModule.chapterTitle,
          currentModule.studyMaterial || currentModule.notes || "Let's master the core architecture."
        );

        if (res.success && res.data) {
          const { lecture_text, audio_base64 } = res.data;
          setTranscript(prev => [
            ...prev,
            { id: Date.now().toString(), speaker: "AI", agent: "Diva", text: lecture_text, audio_base64 }
          ]);
          await playSpeech(lecture_text, audio_base64);
        }
      } catch (err) {
        console.error("Lecture start error:", err);
      } finally {
        setIsOnyxThinking(false);
      }
    };

    triggerOpeningLecture();
    setQuestionStartTime(Date.now());
  }, [selectedModuleId, currentModule, isSpecialPhase]);

  // ROBUST SPEECH RECOGNITION (WebSpeech + Groq Whisper fallback)
  const { isListening, isTranscribing, toggleListening, stopListening } = useSpeechToText();

  const toggleMicListening = () => {
    stopAllSpeech();
    toggleListening(chatInput, (updatedText) => {
      setChatInput(updatedText);
    });
  };

  // The master communication bridge to Diva
  const sendToHiveMind = async (text: string, isSystemTrigger: boolean = false) => {
    if (!text.trim()) return;
    if (isListening) stopListening();
    stopAllSpeech();

    if (!isSystemTrigger) {
      setTranscript(prev => [...prev, { id: Date.now().toString(), speaker: "User", text }]);
      setChatInput("");
    }
    setIsOnyxThinking(true);

    try {
      const codeContext = codeAnswers[currentQuestionIdx] && codeAnswers[currentQuestionIdx] !== DEFAULT_COMMENT
        ? codeAnswers[currentQuestionIdx]
        : "";

      const currentHistory = transcript
        .filter(t => t.speaker === 'User' || t.speaker === 'AI')
        .map(t => ({ role: t.speaker === 'User' ? 'user' : 'ai', text: t.text }));

      const res = await chatWithDivaAction({
        text,
        moduleContext: currentModule ? `${currentModule.chapterTitle}: ${currentModule.notes}` : "General Engineering",
        chatHistory: currentHistory,
        liveCode: codeContext
      });

      if (!res.success || !res.data) {
        throw new Error(res.error || "Diva link offline");
      }

      const data = res.data;

      setTranscript(prev => [
        ...prev,
        { id: Date.now().toString(), speaker: "AI", agent: data.agent || "Diva", text: data.ai_text, audio_base64: data.audio_base64 }
      ]);

      setIsOnyxThinking(false);
      await playSpeech(data.ai_text, data.audio_base64);
    } catch (err: any) {
      setTranscript(prev => [...prev, { id: Date.now().toString(), speaker: "System", text: `[Transmission Failed]: ${err.message}` }]);
      setIsOnyxThinking(false);
      setIsOnyxSpeaking(false);
    }
  };

  const handleExecuteCode = async () => {
    const currentCode = codeAnswers[currentQuestionIdx] || DEFAULT_COMMENT;
    if (!currentCode.trim() || currentCode.trim() === DEFAULT_COMMENT.trim()) {
      alert("Write your solution before executing.");
      return;
    }

    setIsGrading(true);
    setGradeResult(null);
    const timeSpentSeconds = Math.floor((Date.now() - questionStartTime) / 1000);
    const currentAttempts = failedAttempts[currentQuestionIdx] || 0;

    try {
      const res = await gradeAssignmentAction(currentCode, dynamicQuestions[currentQuestionIdx], phaseData?.targetCompany || "FAANG");

      if (res.success && res.result) {
        setGradeResult(res.result);

        if (res.result.passed) {
          // 🎉 CODE PASSED
          setTranscript(prev => [...prev, { id: Date.now().toString(), speaker: "System", text: `[AST EVALUATION]: Optimization Passed. Score: ${res.result.score}/100.` }]);
          sendToHiveMind("I successfully optimized the code and passed the assignment tests!", true);

          if (currentQuestionIdx === dynamicQuestions.length - 1) {
            await saveCodeSubmissionAction(
              currentModule.sequenceIndex, currentCode, res.result.feedback,
              res.result.score, true,
              { attempts: currentAttempts + 1, timeSpentSeconds }
            );
            setTimeout(() => {
              alert(`NODE SECURED! Score: ${res.result.score}/100.`);
              setPhaseState('roadmap');
            }, 3000);
          } else {
            setTimeout(() => {
              setCurrentQuestionIdx(prev => prev + 1);
              setGradeResult(null);
            }, 3000);
          }
        } else {
          // ❌ CODE FAILED - Auto-trigger Diva to help!
          setFailedAttempts(prev => ({ ...prev, [currentQuestionIdx]: currentAttempts + 1 }));
          setTranscript(prev => [...prev, { id: Date.now().toString(), speaker: "System", text: `[AST EVALUATION FAILED]: ${res.result.feedback}` }]);
          
          // Send the failure directly to Diva so she speaks and gives a hint
          sendToHiveMind(`My code failed the AST evaluation with this error: ${res.result.feedback}. Can you give me a hint on how to optimize it?`, true);
        }
      }
    } catch {
      setGradeResult({ passed: false, score: 0, feedback: "Execution failed." });
    } finally {
      setIsGrading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full h-screen bg-black flex flex-col items-center justify-center text-white">
        <Loader2 className="w-12 h-12 animate-spin mb-4" style={{ color: theme.colors.primary }} />
      </div>
    );
  }

  return (
    <div className="w-full h-screen bg-black font-sans text-white overflow-hidden p-6 relative">
      <audio ref={audioRef} onEnded={() => setIsOnyxSpeaking(false)} className="hidden" />

      {/* Top-Left Brand + 2D/3D Mode Toggle (Hidden when full-screen InterviewRoom/Crucible has its own header) */}
      {(!isSpecialPhase || phaseState !== 'interview') && (
        <div className="absolute top-6 left-6 z-50 flex items-center gap-4">
          <OnyxLogo size={32} href="/dashboard" showWordmark={phaseState !== 'moduleDetail'} />
          <button 
            onClick={() => setIsSimpleMode(!isSimpleMode)} 
            className="px-4 py-2 bg-black/40 border border-white/10 hover:bg-white/10 rounded-full font-mono text-[10px] text-gray-300 uppercase tracking-widest transition-colors backdrop-blur-md flex items-center gap-2"
          >
            <div className={`w-2 h-2 rounded-full ${isSimpleMode ? 'bg-green-500' : 'bg-[#0a84ff] animate-pulse'}`} />
            {isSimpleMode ? "2D Active" : "3D Active"}
          </button>
        </div>
      )}

      {/* 3D Background */}
      {(!isSpecialPhase || phaseState !== 'interview') && (
        <div className="absolute inset-0 z-0 opacity-80 pointer-events-none">
          {isSimpleMode ? (
            <div className="w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-black to-black" />
          ) : (
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 40], fov: 45 }}>
              <ambientLight intensity={1.5} />
              <directionalLight position={[0, 5, 10]} intensity={3} color="#ffffff" />
              <Stars radius={100} depth={50} count={2000} factor={3} fade speed={1} />
              <CinematicPlanet theme={theme} />
              <EffectComposer><Bloom luminanceThreshold={0.5} intensity={1.0} /></EffectComposer>
            </Canvas>
          )}
        </div>
      )}

      {/* STATE 1: OVERVIEW */}
      {phaseState === 'overview' && (
        <div className="absolute inset-0 z-10 flex items-center justify-end p-16 pointer-events-none">
          <div className={`${glassClasses} w-[600px] h-full p-10 flex flex-col transition-all duration-700 pointer-events-auto`} style={{ borderLeft: `2px solid ${theme.colors.accent}`, boxShadow: getDynamicGlow(20) }}>
            <div className="flex justify-between items-center mb-8">
              <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-gray-400 font-mono text-xs uppercase tracking-widest hover:text-white"><ChevronLeft size={16} /> Return to Orbit</button>
              <div className="px-3 py-1 rounded-full font-mono text-xs font-bold uppercase tracking-widest border" style={{ color: theme.colors.accent, borderColor: theme.colors.accent, backgroundColor: `${theme.colors.accent}20` }}>
                {isSpecialPhase ? "RESTRICTED ACCESS" : `Phase 0${phaseId}`}
              </div>
            </div>
            <h1 className="text-5xl font-bold uppercase tracking-tighter mb-2">{theme.name}</h1>
            <p className="text-gray-400 mb-10 leading-relaxed">{phaseData.summary}</p>
            
            <h2 className="text-xs font-mono uppercase tracking-widest text-gray-500 mb-4">{isSpecialPhase ? "Parameters:" : "Core Competencies:"}</h2>
            <div className="space-y-4 mb-10 flex-1 overflow-y-auto custom-scrollbar pr-2">
              {phaseData.learningGoals.map((goal: string, idx: number) => (
                <div key={idx} className="flex items-center gap-4 bg-white/5 border border-white/10 p-4 rounded-xl">
                  <BookOpenText className="w-6 h-6 shrink-0" style={{ color: theme.colors.primary }} />
                  <span className="text-white text-sm font-medium">{goal}</span>
                </div>
              ))}
            </div>
            
            <button onClick={() => setPhaseState(isSpecialPhase ? 'interview' : 'roadmap')} className="w-full text-black p-5 rounded-xl font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-95 shrink-0" style={{ backgroundColor: theme.colors.accent, boxShadow: `0 0 30px ${theme.colors.glow}` }}>
              <Play className="w-5 h-5 fill-black" /> {isSpecialPhase ? "Commence Interrogation" : "Initiate Journey"}
            </button>
          </div>
        </div>
      )}

      {/* STATE 2: INTERVIEW */}
      {phaseState === 'interview' && isSpecialPhase && (
        phaseId === '99' ? (
          <AmazonAIAssessment onExit={() => setPhaseState('overview')} />
        ) : (
          <InterviewRoom 
            phaseId={phaseId} 
            phaseData={phaseData} 
            theme={theme} 
            isSimpleMode={isSimpleMode} 
            onExit={() => setPhaseState('overview')} 
          />
        )
      )}

      {/* STATE 3: ROADMAP NODES */}
      {!isSpecialPhase && phaseState === 'roadmap' && (
        <div className="w-full h-full flex flex-col items-center justify-center animate-in fade-in duration-500 relative z-10">
          <div className="flex justify-center items-center gap-8 mb-16">
            <button onClick={() => setPhaseState('overview')} className="text-gray-400 hover:text-white transition-colors"><ChevronLeft size={32}/></button>
            <h1 className="text-4xl font-bold uppercase tracking-widest text-white">{theme.name} Nodes</h1>
          </div>
          <div className="flex justify-center gap-12 max-w-7xl w-full">
            {phaseData?.modules.map((module: any, idx: number) => (
              <div 
                key={module.id} 
                onClick={() => { 
                  if (module.status === 'LOCKED' && idx > 0) { 
                    alert("Clear previous node to unlock."); 
                    return; 
                  } 
                  setSelectedModuleId(module.id); 
                  setPhaseState('moduleDetail'); 
                }} 
                className={`${glassClasses} flex-1 p-8 text-center transition-all ${module.status === 'LOCKED' && idx > 0 ? 'opacity-50 cursor-not-allowed grayscale' : 'cursor-pointer hover:scale-[1.03]'}`} 
                style={{ border: `1px solid ${theme.colors.primary}50`, boxShadow: `0 10px 40px -15px ${theme.colors.glow}` }}
              >
                <Target className="w-16 h-16 mx-auto mb-6" style={{ color: module.status === 'LOCKED' && idx > 0 ? '#666' : theme.colors.accent }} />
                <p className="text-xs font-mono uppercase tracking-widest text-gray-500 mb-2">Node {module.sequenceIndex}</p>
                <h2 className="text-2xl font-bold uppercase tracking-tighter text-white mb-4 line-clamp-2">{module.chapterTitle}</h2>
                <div className="mt-6 flex items-center justify-center gap-2" style={{ color: module.status === 'LOCKED' && idx > 0 ? '#666' : theme.colors.primary }}>
                  {module.status === 'CLEARED' ? (
                    <span className="text-sm uppercase font-bold text-green-400">Node Secured</span>
                  ) : module.status === 'LOCKED' && idx > 0 ? (
                    <span className="text-sm uppercase font-bold text-red-400">Locked</span>
                  ) : (
                    <><Play size={16} fill={theme.colors.primary} /> <span className="text-sm uppercase font-semibold">Deploy Module</span></>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STATE 4: SIMULTANEOUS DUAL-PANE COMMAND CENTER */}
      {!isSpecialPhase && phaseState === 'moduleDetail' && currentModule && (
        <div className="w-full h-[calc(100vh-48px)] flex gap-6 animate-in fade-in slide-in-from-bottom-10 duration-700 relative z-10">
          
          {/* LEFT PANEL: Diva's Photorealistic Video Feed & Socratic Chat Interface */}
          <div className={`${glassClasses} w-[460px] flex flex-col overflow-hidden shrink-0`} style={{ borderLeft: `2px solid ${theme.colors.primary}`, boxShadow: getDynamicGlow(15) }}>
            
            {/* Header / Context */}
            <div className="px-5 pt-4 pb-3 border-b border-white/10 shrink-0 bg-gradient-to-b from-white/5 to-transparent">
              <div className="flex items-center justify-between mb-2">
                <button onClick={() => setPhaseState('roadmap')} className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-[10px] font-mono uppercase tracking-widest">
                  <ChevronLeft size={14} /> Return to Roadmap
                </button>
                <div className="flex items-center gap-2">
                  {isOnyxSpeaking && (
                    <span className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 uppercase tracking-widest animate-pulse">
                      <Volume2 size={12} /> Diva Speaking
                    </span>
                  )}
                  {isOnyxThinking && (
                    <span className="flex items-center gap-1.5 text-[10px] font-mono text-blue-400 uppercase tracking-widest">
                      <Loader2 size={12} className="animate-spin" /> Diva is thinking...
                    </span>
                  )}
                </div>
              </div>
              <h2 className="text-lg font-bold uppercase tracking-tighter text-white leading-tight truncate">{currentModule.chapterTitle}</h2>
            </div>

            {/* FACELESS LIVE VOICE & SCREEN-SHARE CONTROL BAR */}
            <div className="px-4 py-3 bg-[#050505] border-b border-white/10 shrink-0">
              <video ref={divaWebcamRef} autoPlay playsInline muted className="hidden" />
              <video ref={screenVideoRef} autoPlay playsInline muted className="hidden" />
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={toggleDivaLive}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-mono text-[10px] uppercase tracking-wider font-bold border transition-all ${
                    divaLiveMode
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  <Radio size={12} className={divaLive.isConnected ? 'animate-ping text-emerald-400' : ''} />
                  {divaLiveMode
                    ? divaLive.isConnected
                      ? divaEffectiveSpeaking
                        ? 'Diva Speaking (Interruptible)'
                        : 'Live Voice Active'
                      : 'Connecting Live...'
                    : 'Go Live (Voice + Screen)'}
                </button>
                <button
                  onClick={toggleScreenShare}
                  disabled={!divaLiveMode}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-mono text-[10px] uppercase tracking-wider font-bold border transition-all disabled:opacity-40 ${
                    isScreenSharing
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                  title="Share your screen so Diva can see your IDE, terminal, or diagrams live"
                >
                  {isScreenSharing ? <MonitorOff size={12} /> : <Monitor size={12} />}
                  {isScreenSharing ? 'Stop Share' : 'Share Screen'}
                </button>
              </div>
              {divaTheoryCleared && (
                <div className="mt-2 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-mono text-[10px] uppercase tracking-wider text-center">
                  Theory Cleared — Assignment Unlocked
                </div>
              )}
            </div>

            {/* Browser Autoplay Notification Banner */}
            {autoplayBlocked && (
              <div 
                onClick={() => {
                  setAutoplayBlocked(false);
                  if (pendingAudio) {
                    playSpeech(pendingAudio.text, pendingAudio.audioBase64);
                    setPendingAudio(null);
                  }
                }}
                className="mx-6 mt-3 px-3 py-2 bg-blue-500/20 border border-blue-500/40 rounded-xl flex items-center justify-between cursor-pointer hover:bg-blue-500/30 transition-all shadow-lg animate-pulse"
              >
                <div className="flex items-center gap-2 text-xs text-blue-200">
                  <VolumeX size={14} className="text-blue-400" />
                  <span>Browser paused audio. <strong>Click to hear Diva</strong></span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono uppercase bg-blue-500 text-white px-2 py-0.5 rounded">
                  <Volume2 size={12} /> Unmute
                </div>
              </div>
            )}

            {/* Chat Transcript Area */}
            <div className="flex-1 bg-[#050505] p-6 overflow-y-auto custom-scrollbar flex flex-col gap-5 shadow-inner">
              {transcript.map((msg) => (
                <div key={msg.id} className={`flex flex-col max-w-[90%] ${msg.speaker === 'User' ? 'self-end items-end' : 'self-start items-start'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-gray-500">
                      {msg.speaker === 'User' ? 'You' : (msg.agent || 'Diva')}
                    </span>
                    {msg.speaker !== 'User' && msg.speaker !== 'System' && (
                      <button 
                        onClick={() => playSpeech(msg.text, msg.audio_base64)} 
                        className="text-gray-400 hover:text-white p-0.5 rounded transition-colors"
                        title="Replay Diva's voice"
                      >
                        <Volume2 size={12} className={isOnyxSpeaking ? "text-purple-400" : ""} />
                      </button>
                    )}
                  </div>
                  <div 
                    className={`px-4 py-3 text-sm leading-relaxed font-mono whitespace-pre-wrap ${
                      msg.speaker === 'System' 
                        ? 'text-red-400 italic bg-red-500/10 border border-red-500/20 rounded-xl' 
                        : msg.speaker === 'User' 
                          ? 'bg-white/10 text-white rounded-2xl rounded-tr-sm' 
                          : 'bg-transparent text-gray-200 border-l-2'
                    }`}
                    style={msg.speaker !== 'User' && msg.speaker !== 'System' ? { borderColor: theme.colors.accent } : {}}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {divaUserDraft && (
                <div className="flex flex-col max-w-[90%] self-end items-end">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 mb-1">You (Live)</span>
                  <div className="px-4 py-3 text-sm leading-relaxed font-mono bg-emerald-500/15 border border-emerald-400/30 text-white rounded-2xl rounded-tr-sm">
                    {divaUserDraft}
                    <span className="inline-block w-1.5 h-3.5 bg-emerald-400 ml-1 align-middle animate-pulse" />
                  </div>
                </div>
              )}
              {divaAiDraft && (
                <div className="flex flex-col max-w-[90%] self-start items-start">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-purple-400 mb-1">Diva (Speaking)</span>
                  <div className="px-4 py-3 text-sm leading-relaxed font-mono text-gray-100 border-l-2" style={{ borderColor: theme.colors.accent }}>
                    {divaAiDraft}
                    <span className="inline-block w-1.5 h-3.5 bg-purple-400 ml-1 align-middle animate-pulse" />
                  </div>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Input & Mic Controller */}
            <div className="p-4 border-t border-white/10 bg-black/40 shrink-0">
              {divaLiveMode && divaLive.isConnected && (
                <div className="mb-2 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                    <span className={divaPtt.isArmed ? 'text-emerald-400 font-bold animate-pulse' : divaPtt.isHolding ? 'text-amber-300 font-bold' : 'text-gray-400'}>
                      {divaPtt.isArmed
                        ? '● MIC LIVE — Keep holding Space, release to send'
                        : divaPtt.isHolding
                        ? `Hold Space to open mic... (${((1000 * (100 - divaPtt.holdProgress)) / 100000).toFixed(1)}s)`
                        : 'Hold SPACE (1s) or hold Mic button to talk to Diva'}
                    </span>
                    {divaPtt.isArmed && <span className="text-emerald-400 font-bold">{divaLive.micLevel}%</span>}
                  </div>
                  {(divaPtt.isHolding || divaPtt.isArmed) && (
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${divaPtt.isArmed ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        style={{ width: `${divaPtt.isArmed ? Math.max(15, divaLive.micLevel) : divaPtt.holdProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <button 
                  onMouseDown={() => {
                    if (divaLiveMode && divaLive.isConnected) divaPtt.beginHold();
                  }}
                  onMouseUp={() => {
                    if (divaLiveMode && divaLive.isConnected) divaPtt.endHold();
                  }}
                  onMouseLeave={() => {
                    if (divaLiveMode && divaLive.isConnected) divaPtt.endHold();
                  }}
                  onClick={() => {
                    if (!(divaLiveMode && divaLive.isConnected)) {
                      toggleMicListening();
                    }
                  }}
                  disabled={!divaLiveMode && (isOnyxThinking || isTranscribing)}
                  className={`flex items-center justify-center px-4 py-3 rounded-xl border transition-all select-none ${
                    divaLiveMode && divaLive.isConnected
                      ? divaPtt.isArmed
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.45)]'
                        : divaPtt.isHolding
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-white/5 border-white/15 text-gray-300 hover:text-white hover:bg-white/10'
                      : isListening 
                      ? 'bg-red-500 border-red-400 text-white animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                      : isTranscribing
                      ? 'bg-blue-600/30 border-blue-500 text-blue-300'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:text-white hover:bg-white/10'
                  }`}
                  title={
                    divaLiveMode && divaLive.isConnected
                      ? 'Hold Spacebar (or hold this button) for 2 seconds to speak, release to send'
                      : isListening
                      ? 'Click to stop recording'
                      : 'Click to speak'
                  }
                >
                  {divaLiveMode && divaLive.isConnected ? (
                    <Mic size={16} />
                  ) : isTranscribing ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : isListening ? (
                    <MicOff size={16} />
                  ) : (
                    <Mic size={16} />
                  )}
                </button>
                <input 
                  type="text" 
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (divaLiveMode) {
                        const msg = chatInput.trim();
                        if (msg) {
                          setTranscript((prev) => [...prev, { id: `u_${Date.now()}`, speaker: 'User', text: msg }]);
                          setChatInput('');
                          if (divaLive.isConnected) {
                            divaLive.sendTextMessage(msg);
                          } else {
                            startDivaLiveSession(`Student typed: ${msg}`);
                          }
                        }
                      } else {
                        sendToHiveMind(chatInput);
                      }
                    }
                  }}
                  disabled={!divaLiveMode && (isOnyxThinking || isTranscribing)}
                  placeholder={
                    divaLiveMode
                      ? divaLive.isConnected
                        ? 'Live mic ON — talk naturally or type to Diva...'
                        : 'Connecting Live Diva + Simli...'
                      : isTranscribing
                      ? 'Transcribing speech...'
                      : isListening
                      ? 'Listening... click mic again when finished'
                      : 'Ask Diva a question...'
                  }
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-white/30 font-mono placeholder:text-gray-600 disabled:opacity-50"
                />
                <button 
                  onClick={() => {
                    if (divaLiveMode) {
                      const msg = chatInput.trim();
                      if (msg) {
                        setTranscript((prev) => [...prev, { id: `u_${Date.now()}`, speaker: 'User', text: msg }]);
                        setChatInput('');
                        if (divaLive.isConnected) {
                          divaLive.sendTextMessage(msg);
                        } else {
                          startDivaLiveSession(`Student typed: ${msg}`);
                        }
                      }
                    } else {
                      sendToHiveMind(chatInput);
                    }
                  }}
                  disabled={!chatInput.trim() || (!divaLiveMode && (isOnyxThinking || isTranscribing))}
                  className="p-3 rounded-xl bg-white text-black hover:bg-gray-200 transition-colors disabled:opacity-30 flex items-center justify-center shrink-0"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Live Code Editor & Assessment */}
          <div className={`${glassClasses} flex-1 flex flex-col p-6 overflow-hidden relative min-w-0`} style={{ borderTop: `2px solid ${theme.colors.accent}`, boxShadow: getDynamicGlow(10) }}>
            
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div className="flex items-center gap-3">
                <CodeXml className="w-5 h-5" style={{ color: theme.colors.primary }} />
                <span className="font-mono text-sm tracking-widest uppercase text-gray-300">The Crucible : Editor</span>
              </div>
              <div className="text-xs font-mono text-gray-500 uppercase tracking-widest">
                Attempts: <span className="text-white">{failedAttempts[currentQuestionIdx] || 0}</span>
              </div>
            </div>

            {/* Objective Carousel */}
            {dynamicQuestions.length > 0 && (
              <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl p-4 mb-4 shrink-0">
                <button onClick={() => setCurrentQuestionIdx(prev => Math.max(0, prev - 1))} disabled={currentQuestionIdx === 0} className="p-2 text-gray-400 hover:text-white disabled:opacity-30"><ChevronLeft size={20} /></button>
                <div className="flex-1 px-4 text-center">
                  <span className="text-[10px] font-mono mb-1 block uppercase tracking-widest" style={{ color: theme.colors.primary }}>Objective {currentQuestionIdx + 1} of {dynamicQuestions.length}</span>
                  <p className="text-xs text-gray-200">{dynamicQuestions[currentQuestionIdx]}</p>
                </div>
                <button onClick={() => setCurrentQuestionIdx(prev => Math.min(dynamicQuestions.length - 1, prev + 1))} disabled={currentQuestionIdx === dynamicQuestions.length - 1} className="p-2 text-gray-400 hover:text-white disabled:opacity-30"><ChevronRight size={20} /></button>
              </div>
            )}

            {/* Monaco Editor */}
            <div className="w-full flex-1 min-h-[300px] bg-[#050505] border border-white/10 rounded-xl overflow-hidden relative shrink-0 mb-4">
              <Editor 
                height="100%" 
                defaultLanguage="python" 
                theme="vs-dark" 
                value={codeAnswers[currentQuestionIdx] || DEFAULT_COMMENT} 
                onChange={(value) => setCodeAnswers(prev => ({ ...prev, [currentQuestionIdx]: value || '' }))} 
                options={{ minimap: { enabled: false }, fontSize: 13, fontFamily: 'JetBrains Mono, Menlo, monospace', padding: { top: 20, bottom: 20 } }} 
              />
            </div>

            {/* Grade Result */}
            {gradeResult && (
              <div className={`mb-4 p-4 rounded-xl border flex flex-col gap-2 ${gradeResult.passed ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {gradeResult.passed ? <CheckCircle size={16} className="text-green-500"/> : <XCircle size={16} className="text-red-500"/>}
                    <span className={`font-mono text-[10px] font-bold uppercase tracking-widest ${gradeResult.passed ? 'text-green-500' : 'text-red-500'}`}>{gradeResult.passed ? 'Objective Passed' : 'Optimization Failed'}</span>
                  </div>
                  <span className="font-mono text-[10px] text-gray-400">Score: {gradeResult.score}/100</span>
                </div>
                <p className="text-xs text-gray-300 mt-1">{gradeResult.feedback}</p>
              </div>
            )}

            {/* Submit Button */}
            <button 
              onClick={handleExecuteCode} 
              disabled={isGrading}
              className="w-full text-black py-3 rounded-xl font-bold uppercase tracking-widest transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-3 shrink-0 disabled:opacity-70 text-[10px]" 
              style={{ backgroundColor: theme.colors.accent, boxShadow: `0 0 30px ${theme.colors.glow}` }}
            >
              {isGrading ? <Loader2 size={16} className="animate-spin text-black" /> : <Play size={16} className="fill-black" />} 
              {isGrading ? "Executing AST Analysis..." : "Submit Code to AST Engine"}
            </button>

          </div>
        </div>
      )}
    </div>
  );
}