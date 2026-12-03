'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  Target,
  Brain,
  Zap,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Home,
  Activity,
  CodeXml,
  MessageSquare,
} from 'lucide-react';
import OnyxLogo from '@/app/components/OnyxLogo';
import { evaluateInterviewAction } from '@/app/actions';

interface NormalizedReport {
  score: number;
  summary: string;
  cognitive_analysis: string;
  strengths: string[];
  weaknesses: string[];
  targetCompany: string;
  peakStress: string;
  astComplexity: string;
  panelSatisfaction?: Record<string, boolean>;
  moods?: Record<string, { value: number; label: string }>;
  transcript: { role: string; text: string; agent?: string }[];
  finalCode?: string;
}

export default function ResultsPage() {
  const router = useRouter();
  const [report, setReport] = useState<NormalizedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAndEvaluate() {
      const raw = sessionStorage.getItem('onyx_interview_report');
      if (!raw) {
        if (!cancelled) {
          setErrorMsg('No recent interview session found.');
          setLoading(false);
        }
        return;
      }

      let parsed: any;
      try {
        parsed = JSON.parse(raw);
      } catch {
        if (!cancelled) {
          setErrorMsg('Interview telemetry payload was malformed.');
          setLoading(false);
        }
        return;
      }

      // Case 1: Already evaluated report stored directly
      if (typeof parsed.score === 'number' && parsed.summary) {
        if (!cancelled) {
          setReport({
            score: parsed.score,
            summary: parsed.summary,
            cognitive_analysis:
              parsed.cognitive_analysis || 'Candidate exhibited stable cognitive load during questioning.',
            strengths: parsed.strengths || [],
            weaknesses: parsed.weaknesses || [],
            targetCompany: parsed.targetCompany || parsed.telemetry?.targetCompany || 'FAANG',
            peakStress: parsed.telemetry?.peakStress || 'Nominal',
            astComplexity: parsed.telemetry?.astAnalysis?.complexity || 'Unknown',
            panelSatisfaction: parsed.telemetry?.panelSatisfaction,
            moods: parsed.telemetry?.moods,
            transcript: parsed.transcript || [],
            finalCode: parsed.finalCode,
          });
          setLoading(false);
        }
        return;
      }

      // Case 2: Raw session payload { transcript, finalCode, telemetry } from InterviewRoom -> run AI evaluation
      const transcript = Array.isArray(parsed.transcript) ? parsed.transcript : [];
      const finalCode = parsed.finalCode || '';
      const telemetry = parsed.telemetry || {};
      const targetCompany = telemetry.targetCompany || 'FAANG';
      const deterministicScore =
        typeof telemetry.scorecard?.total_score === 'number'
          ? Math.round(telemetry.scorecard.total_score)
          : null;

      try {
        const res = await evaluateInterviewAction(transcript, targetCompany, finalCode, telemetry);
        if (!cancelled && res.success && res.report) {
          const aiScore = typeof res.report.score === 'number' ? Math.round(res.report.score) : 0;
          const finalScore = deterministicScore !== null ? Math.round((aiScore + deterministicScore) / 2) : aiScore;
          const fb = res.report.feedback || res.report;

          const normalized: NormalizedReport = {
            score: Math.max(0, Math.min(100, finalScore)),
            summary: fb.summary || 'Interview evaluation completed.',
            cognitive_analysis:
              fb.cognitive_analysis || 'Candidate composure and reasoning were evaluated across the panel.',
            strengths: Array.isArray(fb.strengths) && fb.strengths.length ? fb.strengths : ['Completed the panel session'],
            weaknesses: Array.isArray(fb.weaknesses) && fb.weaknesses.length ? fb.weaknesses : ['Needs deeper optimization and architecture rigor'],
            targetCompany,
            peakStress: telemetry.peakStress || 'Nominal',
            astComplexity: telemetry.astAnalysis?.complexity || 'Not analyzed',
            panelSatisfaction: telemetry.panelSatisfaction,
            moods: telemetry.moods,
            transcript,
            finalCode,
          };
          // Cache evaluated report so refreshing /dashboard/results is instant
          sessionStorage.setItem('onyx_interview_report', JSON.stringify(normalized));
          setReport(normalized);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn('[ResultsPage] AI evaluation failed, using deterministic fallback:', err);
      }

      // Deterministic fallback if Gemini evaluation is temporarily unavailable
      const goalsMet = telemetry.panelSatisfaction
        ? Object.values(telemetry.panelSatisfaction).filter(Boolean).length
        : 0;
      const fallbackScore = deterministicScore ?? Math.min(100, Math.max(15, goalsMet * 30 + (transcript.length > 4 ? 10 : 0)));
      if (!cancelled) {
        setReport({
          score: fallbackScore,
          summary: `Session concluded with ${goalsMet}/3 panel approvals and ${transcript.length} recorded exchanges.`,
          cognitive_analysis: `Observed peak stress: ${telemetry.peakStress || 'Nominal'}.`,
          strengths: goalsMet > 0 ? [`Cleared ${goalsMet} of 3 panel interviewer goals`] : ['Engaged with the live interview panel'],
          weaknesses: goalsMet < 3 ? ['Did not satisfy all 3 panel interviewers before ending the call'] : [],
          targetCompany,
          peakStress: telemetry.peakStress || 'Nominal',
          astComplexity: telemetry.astAnalysis?.complexity || 'Not analyzed',
          panelSatisfaction: telemetry.panelSatisfaction,
          moods: telemetry.moods,
          transcript,
          finalCode,
        });
        setLoading(false);
      }
    }

    loadAndEvaluate();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="w-full h-screen bg-black flex flex-col items-center justify-center text-white">
        <div className="w-20 h-20 mb-6 relative flex items-center justify-center">
          <div className="absolute inset-0 border-t-2 border-blue-500 rounded-full animate-spin" />
          <div className="absolute inset-2 border-r-2 border-purple-500 rounded-full animate-[spin_1.5s_linear_infinite_reverse]" />
          <Brain size={28} className="text-purple-400 animate-pulse" />
        </div>
        <h2 className="text-lg font-bold uppercase tracking-widest mb-2">Onyx Neural Evaluator</h2>
        <p className="font-mono text-xs uppercase tracking-widest text-gray-500 animate-pulse">
          Synthesizing Transcript, Code Complexity & Biometrics...
        </p>
      </div>
    );
  }

  if (errorMsg || !report) {
    return (
      <div className="w-full h-screen bg-black flex flex-col items-center justify-center text-white gap-5 p-6 text-center">
        <Brain size={44} className="text-gray-600" />
        <h2 className="text-xl font-bold uppercase tracking-widest">{errorMsg || 'No Report Available'}</h2>
        <p className="text-sm text-gray-400 font-mono max-w-md">
          Complete an interview in the Grand Panel or HR Basecamp to generate your post-interview scorecard.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="px-6 py-3 rounded-xl bg-white text-black font-bold uppercase tracking-widest text-xs hover:bg-gray-200 transition-colors"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const safeScore = Number.isFinite(report.score) ? Math.max(0, Math.min(100, report.score)) : 0;
  const isPass = safeScore >= 75;
  const mainColor = isPass ? 'text-green-500' : safeScore >= 55 ? 'text-amber-400' : 'text-red-500';
  const verdictLabel = safeScore >= 80 ? 'STRONG HIRE' : safeScore >= 75 ? 'FAANG-READY' : safeScore >= 55 ? 'BORDERLINE' : 'NO HIRE';
  const glowColor = isPass ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)';
  const glassClasses = 'bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-2xl p-8';

  return (
    <div className="w-full min-h-screen bg-black font-sans text-white overflow-y-auto custom-scrollbar p-8 md:p-10 relative">
      {/* Background Glow */}
      <div
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full blur-[150px] pointer-events-none"
        style={{ backgroundColor: glowColor, opacity: 0.45 }}
      />

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <div className="flex justify-between items-center mb-10">
          <div className="flex items-center gap-5">
            <OnyxLogo size={34} href="/dashboard" />
            <div className="h-4 w-[1px] bg-white/15" />
            <button
              onClick={() => router.push('/dashboard')}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-xs font-mono uppercase tracking-widest"
            >
              <ChevronLeft size={16} /> Exit to Orbit
            </button>
          </div>
          <div className="px-4 py-1.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-widest border border-white/20 bg-white/5">
            Onyx Protocol // {report.targetCompany} After-Action Report
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* THE VERDICT (Hero Section) */}
          <div
            className={`${glassClasses} lg:col-span-1 flex flex-col items-center text-center relative overflow-hidden`}
            style={{ boxShadow: `0 20px 80px -20px ${glowColor}` }}
          >
            <h2 className="font-mono text-sm uppercase tracking-widest text-gray-400 mb-6">Overall Assessment</h2>

            <div className="relative flex items-center justify-center mb-6">
              <svg className="w-48 h-48 transform -rotate-90">
                <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-gray-800" />
                <circle
                  cx="96"
                  cy="96"
                  r="88"
                  stroke="currentColor"
                  strokeWidth="5"
                  fill="transparent"
                  strokeDasharray="553"
                  strokeDashoffset={553 - (553 * safeScore) / 100}
                  className={`${mainColor} transition-all duration-1000 ease-out`}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className={`text-6xl font-bold tracking-tighter ${mainColor}`}>{safeScore}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-gray-500 mt-1">out of 100</span>
              </div>
            </div>

            <div
              className={`px-6 py-2 rounded-xl border mb-6 ${isPass
                ? 'bg-green-500/10 border-green-500/30 text-green-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
            >
              <h3 className="font-bold tracking-widest uppercase text-base">{verdictLabel}</h3>
            </div>

            <p className="text-gray-300 text-sm leading-relaxed mb-6">{report.summary}</p>

            {/* Panel Goals & Moods */}
            {report.panelSatisfaction && (
              <div className="w-full pt-4 border-t border-white/10 space-y-2 text-left">
                <div className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-2">Panel Consensus</div>
                {(['Tech Lead', 'Architect', 'HR'] as const).map((role) => {
                  const ok = Boolean(report.panelSatisfaction?.[role]);
                  const mood = report.moods?.[role]?.label;
                  return (
                    <div key={role} className="flex items-center justify-between text-xs font-mono bg-white/5 px-3 py-2 rounded-xl">
                      <span className="text-gray-200">{role}</span>
                      <div className="flex items-center gap-2">
                        {mood && <span className="text-[10px] uppercase text-gray-400">({mood})</span>}
                        <span className={ok ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                          {ok ? 'PASS' : 'UNMET'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN */}
          <div className="lg:col-span-2 flex flex-col gap-8">
            {/* BIOMETRICS & CODE TELEMETRY */}
            <div className={`${glassClasses} flex flex-col gap-6`}>
              <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <Activity className="text-purple-500" size={20} />
                <h2 className="font-bold uppercase tracking-widest text-white">Telemetry & Code Analysis</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#111] rounded-xl p-5 border border-white/5">
                  <div className="flex items-center gap-2 mb-2 text-gray-400">
                    <Target size={15} /> <span className="font-mono text-[10px] uppercase tracking-widest">Peak Stress</span>
                  </div>
                  <div className="text-xl font-bold text-white">{report.peakStress}</div>
                </div>
                <div className="bg-[#111] rounded-xl p-5 border border-white/5">
                  <div className="flex items-center gap-2 mb-2 text-gray-400">
                    <CodeXml size={15} /> <span className="font-mono text-[10px] uppercase tracking-widest">AST Complexity</span>
                  </div>
                  <div className="text-xl font-bold text-blue-400">{report.astComplexity}</div>
                </div>
                <div className="bg-[#111] rounded-xl p-5 border border-white/5">
                  <div className="flex items-center gap-2 mb-2 text-gray-400">
                    <Zap size={15} /> <span className="font-mono text-[10px] uppercase tracking-widest">Turns Logged</span>
                  </div>
                  <div className="text-xl font-bold text-white">{report.transcript.length}</div>
                </div>
              </div>

              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 flex gap-4 items-start">
                <Brain className="text-purple-400 shrink-0 mt-1" size={20} />
                <div>
                  <h4 className="text-xs font-mono uppercase tracking-widest text-purple-400 mb-1">Cognitive Analysis</h4>
                  <p className="text-sm text-gray-300 leading-relaxed">{report.cognitive_analysis}</p>
                </div>
              </div>
            </div>

            {/* STRENGTHS & WEAKNESSES */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className={`${glassClasses} flex flex-col gap-4 border-t-2 border-t-green-500`}>
                <h3 className="font-bold uppercase tracking-widest text-green-500 flex items-center gap-2">
                  <CheckCircle2 size={18} /> Strengths
                </h3>
                <ul className="space-y-3">
                  {report.strengths.map((strength, i) => (
                    <li
                      key={i}
                      className="text-sm text-gray-300 leading-relaxed pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-green-500 before:rounded-full"
                    >
                      {strength}
                    </li>
                  ))}
                </ul>
              </div>

              <div className={`${glassClasses} flex flex-col gap-4 border-t-2 border-t-red-500`}>
                <h3 className="font-bold uppercase tracking-widest text-red-500 flex items-center gap-2">
                  <XCircle size={18} /> Weaknesses
                </h3>
                <ul className="space-y-3">
                  {report.weaknesses.map((weakness, i) => (
                    <li
                      key={i}
                      className="text-sm text-gray-300 leading-relaxed pl-4 relative before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-red-500 before:rounded-full"
                    >
                      {weakness}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* INTERVIEW TRANSCRIPT */}
            {report.transcript.length > 0 && (
              <div className={`${glassClasses} flex flex-col gap-4`}>
                <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                  <MessageSquare size={16} className="text-cyan-400" />
                  <h3 className="font-bold uppercase tracking-widest text-xs text-white">Recorded Transcript</h3>
                </div>
                <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-2.5 pr-2">
                  {report.transcript.map((m, idx) => (
                    <div key={idx} className="text-xs font-mono bg-white/5 rounded-xl px-3.5 py-2.5 border border-white/5">
                      <span className="text-[10px] uppercase tracking-widest text-gray-400 mr-2">
                        [{m.role === 'user' ? 'Candidate' : m.agent || 'Panel'}]:
                      </span>
                      <span className="text-gray-200">{m.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-12 flex justify-center gap-6">
          <button
            onClick={() => router.push('/dashboard')}
            className="px-8 py-4 rounded-xl bg-[#111] hover:bg-[#222] border border-white/10 text-white font-bold uppercase tracking-widest text-xs transition-all flex items-center gap-3"
          >
            <Home size={16} /> Return to Dashboard
          </button>
          <button
            onClick={() => router.back()}
            className="px-8 py-4 rounded-xl text-black font-bold uppercase tracking-widest text-xs transition-all hover:scale-[1.03] active:scale-95 flex items-center gap-3 bg-white"
          >
            <RotateCcw size={16} /> Try Again
          </button>
        </div>
      </div>
    </div>
  );
}
