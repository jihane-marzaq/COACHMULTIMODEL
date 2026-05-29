'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, getMediaUrl } from '@/lib/api';
import axios from 'axios';
import PresentationAnalysisPanel from '@/components/presentation/PresentationAnalysisPanel';
import {
  ArrowLeft,
  Loader,
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  RotateCw,
  Maximize,
  Mic,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import type { PresentationAnalysis } from '@/lib/presentation-analysis';

/* ─────────────────────── Types ─────────────────────── */
interface AnalysisResult {
  overallScore?: number;
  voiceScore?: number;    // 0–10
  confidence?: number;    // 0–100
  clarity?: number;       // 0–100
  hesitations?: number;   // integer
  hesitationCount?: number;
  pace?: string;          // 'slow' | 'normal' | 'fast'
  speakingPace?: string;
  transcript?: string;
  feedback?: string | string[];
  segments?: { start: number; end: number; label: string }[];
  presentationAnalysis?: PresentationAnalysis;
  postureAnalysis?: {
    postureScore?: number;
    dominantPosture?: string;
    confidence?: number;
    feedback?: string;
  };
}

interface Session {
  _id: string;
  mediaType: 'audio' | 'video';
  mediaPath: string;
  duration: number;
  createdAt: string;
  title?: string;
  description?: string;
  analysisResult: AnalysisResult;
  isParent?: boolean;
  parentSessionId?: string;
  subSessions?: Session[];
}

/* ─────────────────────── Helpers ─────────────────────── */
const FILLERS = /\b(uh|um|euh|er|err|hm|hmm|like|you know|en fait|genre|donc)\b/gi;

const formatTime = (s: number): string => {
  if (!isFinite(s) || isNaN(s)) return '00:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

const formatLabel = (label: string): string => {
  return label
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const scoreMessage = (s: number) => {
  if (s >= 80) return { text: 'Excellent! Keep it up.', color: '#10B981' };
  if (s >= 60) return { text: "Good job! You're on the right track.", color: '#7C3AED' };
  if (s >= 40) return { text: 'Medium – keep practicing.', color: '#F59E0B' };
  return { text: 'Needs improvement – keep going!', color: '#EF4444' };
};

const normalizeScoreTo100 = (score?: number): number => {
  if (typeof score !== 'number' || !Number.isFinite(score)) return 0;
  return score <= 10 ? Math.round(score * 10) : Math.round(score);
};

const RETURN_SESSION_PATH = '/dashboard';

const highlightFillers = (text: string): React.ReactNode => {
  const parts = text.split(FILLERS);
  const matches = text.match(FILLERS) || [];
  return parts.reduce<React.ReactNode[]>((acc, part, i) => {
    acc.push(part);
    if (matches[i]) {
      acc.push(
        <mark
          key={i}
          className="bg-amber-500/30 text-amber-300 rounded px-0.5 not-italic"
        >
          {matches[i]}
        </mark>
      );
    }
    return acc;
  }, []);
};

/* ─────────────────────── Component ─────────────────────── */
const NUM_WAVE_BARS = 200;
const DASHBOARD_PATH = '/dashboard';

export default function SessionDetailPage() {
  const params = useParams();
  const sessionId = params.sessionId as string;

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mediaUrl, setMediaUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [metadataReady, setMetadataReady] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<'analysis' | 'transcript'>('analysis');
  const [scoreAnimated, setScoreAnimated] = useState(false);
  const [waveformData, setWaveformData] = useState<number[]>([]);
  const [isRetryingPresentation, setIsRetryingPresentation] = useState(false);

  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  /* ── Fetch session ── */
  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      try {
        const res = await api.get(`/sessions/${sessionId}`);
        const data: Session = res.data?.data ?? res.data;
        setSession(data);
        setMediaUrl(getMediaUrl(data.mediaPath));
        setDuration(data.duration || 0);
      } catch (e: unknown) {
        // 404 is a valid UX case (deleted/unknown session). Avoid noisy console errors.
        if (axios.isAxiosError(e) && e.response?.status === 404) {
          setSession(null);
          return;
        }
        console.error('Failed to load session:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  /* ── Fetch and decode audio for real waveform ── */
  useEffect(() => {
    if (!mediaUrl || session?.mediaPath === 'none' || session?.isParent) return;
    let isMounted = true;
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(mediaUrl, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Unable to load media for waveform (${response.status})`);
        }
        const arrayBuffer = await response.arrayBuffer();

        // Use AudioContext to decode
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

        // Extract channel 0
        const channelData = audioBuffer.getChannelData(0);

        // Divide into NUM_WAVE_BARS blocks
        const blockSize = Math.floor(channelData.length / NUM_WAVE_BARS);
        const newData: number[] = [];

        let maxVal = 0;
        for (let i = 0; i < NUM_WAVE_BARS; i++) {
          let blockStart = blockSize * i;
          let blockMax = 0;
          for (let j = 0; j < blockSize; j++) {
            const val = Math.abs(channelData[blockStart + j] || 0);
            if (val > blockMax) blockMax = val;
          }
          newData.push(blockMax);
          if (blockMax > maxVal) maxVal = blockMax;
        }

        // Normalize between 0 and 100
        const normalized = newData.map(val => (maxVal === 0 ? 0 : (val / maxVal) * 100));

        if (isMounted) {
          setWaveformData(normalized);
        }

        // Close context after use
        if (audioCtx.state !== 'closed') {
          await audioCtx.close().catch(() => {});
        }
      } catch (err) {
        // Keep UI stable when media cannot be fetched/decoded (CORS, private URL, 404, etc.)
        if (controller.signal.aborted) return;
        if (isMounted) {
          setWaveformData(new Array(NUM_WAVE_BARS).fill(10));
        }
      }
    })();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [mediaUrl]);

  useEffect(() => {
    if (!loading && session) {
      setTimeout(() => setScoreAnimated(true), 300);
    }
  }, [loading, session]);

  /* ── Derived analysis ── */
  const analysis = useMemo(() => {
    if (!session) return null;
    const a = session.analysisResult;
    const voice = Math.round((a.voiceScore ?? 0) * 10);          // 0–10 → 0–100
    const confidence = a.confidence ?? 0;
    const clarity = typeof a.clarity === 'number' && Number.isFinite(a.clarity)
      ? a.clarity
      : null;
    const hasClarity = clarity !== null;
    const hesitations = a.hesitations ?? a.hesitationCount ?? 0;
    const postureScore =
      typeof a.postureAnalysis?.postureScore === 'number' && Number.isFinite(a.postureAnalysis.postureScore)
        ? Math.round(a.postureAnalysis.postureScore)
        : null;
    const hasPosture = postureScore !== null;
    const presentationScore =
      a.presentationAnalysis && a.presentationAnalysis.status === 'completed'
        ? Math.round(a.presentationAnalysis.score * 10)
        : null;
    const hasPresentation = presentationScore !== null;
    const pace = a.pace ?? a.speakingPace ?? 'normal';
    const paceScore = pace === 'normal' ? 85 : pace === 'fast' ? 62 : 55;

    // Calculate overall score based on components to ensure it includes presentation analysis
    const overall = (() => {
      const v = voice;
      const p = hasPresentation ? presentationScore : v;
      
      if (session.mediaType === 'audio') {
        return Math.round((v + p) / 2);
      } else {
        const vid = hasPosture ? postureScore : v;
        return Math.round((v + p + vid) / 3);
      }
    })();

    const feedbackRaw = a.feedback;
    const feedbackList: string[] = Array.isArray(feedbackRaw)
      ? feedbackRaw.filter(Boolean)
      : feedbackRaw
        ? [feedbackRaw]
        : [];

    return {
      overall: Math.min(100, overall),
      voice,
      confidence,
      clarity,
      hasClarity,
      paceScore,
      hesitations,
      postureScore,
      hasPosture,
      presentationScore,
      hasPresentation,
      pace,
      transcript: a.transcript ?? '',
      feedbackList,
      segments: a.segments ?? [],
      presentationAnalysis: a.presentationAnalysis ?? null,
    };
  }, [session, duration]);



  /* ── Media controls ── */
  const togglePlay = useCallback(() => {
    if (!mediaRef.current) return;
    if (mediaRef.current.paused) {
      void mediaRef.current.play();
      return;
    }
    mediaRef.current.pause();
  }, []);

  const toggleMute = useCallback(() => {
    if (!mediaRef.current) return;
    mediaRef.current.muted = !isMuted;
    setIsMuted((p) => !p);
  }, [isMuted]);

  const seek = useCallback((offset: number) => {
    if (!mediaRef.current) return;
    mediaRef.current.currentTime = Math.max(0, mediaRef.current.currentTime + offset);
  }, []);

  const handleProgressClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !mediaRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    mediaRef.current.currentTime = pct * (duration || 1);
  }, [duration]);

  const retryPresentationAnalysis = useCallback(async () => {
    if (!sessionId) return;

    setIsRetryingPresentation(true);
    try {
      const response = await api.post(`/sessions/${sessionId}/presentation-analysis/retry`);
      const data: Session = response.data?.data ?? response.data;
      setSession(data);
    } catch (e) {
      console.error('Failed to retry presentation analysis:', e);
    } finally {
      setIsRetryingPresentation(false);
    }
  }, [sessionId]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    const update = () => setCurrentTime(el.currentTime);
    const onDuration = () => {
      const resolvedDuration = Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : (session?.duration ?? 0);
      setDuration(resolvedDuration);
      setMetadataReady(resolvedDuration > 0);
    };
    const onLoadedMetadata = () => {
      const resolvedDuration = Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : (session?.duration ?? 0);
      setDuration(resolvedDuration);
      setMetadataReady(resolvedDuration > 0);
      setCurrentTime(0);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    el.addEventListener('timeupdate', update);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('durationchange', onDuration);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    onDuration();
    return () => {
      el.removeEventListener('timeupdate', update);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('durationchange', onDuration);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
    };
  }, [session]);

  const displayDuration = duration || session?.duration || 0;
  const progress = displayDuration > 0 ? (currentTime / displayDuration) * 100 : 0;

  /* ── SVG Score ring ── */
  const RADIUS = 42;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  /* ─────────── Loading / Error ─────────── */
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0A0812]">
        <div className="flex flex-col items-center gap-4">
          <Loader className="animate-spin text-purple-500" size={40} />
          <p className="text-gray-400 text-sm">Loading session…</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0A0812] text-white flex-col gap-4">
        <AlertCircle size={48} className="text-red-400" />
        <p className="text-xl font-semibold">Session not found</p>
        <Link href={RETURN_SESSION_PATH} className="text-purple-400 hover:underline text-sm">
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const isAudio = session.mediaType === 'audio';
  const msg = analysis ? scoreMessage(analysis.overall) : null;

  // Check if this is a parent session with subsessions
  const isParentSession = session.isParent && session.subSessions && session.subSessions.length > 0;

  // Calculate overall score from subsessions if parent
  const parentOverallScore = isParentSession
    ? Math.round(
        session.subSessions!.reduce((sum, s) => {
          const a = s.analysisResult;
          const voice = normalizeScoreTo100(a.voiceScore);
          const presentation = a.presentationAnalysis?.status === 'completed' 
            ? Math.round(a.presentationAnalysis.score * 10) 
            : voice;
          
          if (s.mediaType === 'audio') {
            return sum + (voice + presentation) / 2;
          } else {
            const posture = a.postureAnalysis?.postureScore ? Math.round(a.postureAnalysis.postureScore) : voice;
            return sum + (voice + presentation + posture) / 3;
          }
        }, 0) / session.subSessions!.length
      )
    : analysis?.overall || 0;

  const parentPresentationSummary =
    isParentSession && session?.subSessions?.length
      ? (() => {
          const completedPresentation = session.subSessions
            .map((subSession) => subSession.analysisResult?.presentationAnalysis)
            .filter((item): item is PresentationAnalysis => Boolean(item && item.status === 'completed'));

          if (completedPresentation.length === 0) {
            return null;
          }

          const average = (values: number[]) =>
            Math.round(values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length));

          const topImprovements = Array.from(
            new Set(completedPresentation.flatMap((item) => item.improvements).filter(Boolean))
          ).slice(0, 4);

          const topStrengths = Array.from(
            new Set(completedPresentation.flatMap((item) => item.strengths).filter(Boolean))
          ).slice(0, 4);

          return {
            score: average(completedPresentation.map((item) => normalizeScoreTo100(item.score))),
            vocabularyRichness: average(completedPresentation.map((item) => item.vocabularyRichness)),
            repetitionScore: average(completedPresentation.map((item) => item.repetitionScore)),
            sentenceComplexity: average(completedPresentation.map((item) => item.sentenceComplexity)),
            connectorsUsage: average(completedPresentation.map((item) => item.connectorsUsage)),
            topImprovements,
            topStrengths,
          };
        })()
      : null;

  /* ─────────── Render ─────────── */
  return (
    <div className="min-h-screen bg-[#0A0812] text-white font-sans">
      {/* Ambient glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] rounded-full bg-purple-700/8 blur-[160px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full bg-cyan-600/6 blur-[140px]" />
      </div>

      <div className="relative max-w-[1400px] mx-auto p-4 md:p-6 xl:p-8 flex flex-col xl:flex-row gap-6 min-h-screen">

        {/* ═══════════ PARENT SESSION VIEW ═══════════ */}
        {isParentSession ? (
          <div className="w-full flex flex-col gap-6">
            {/* Header */}
            <div>
              <Link href={RETURN_SESSION_PATH} className="inline-flex items-center gap-2 text-purple-400 hover:text-purple-300 transition mb-4 text-sm">
                <ArrowLeft size={16} />
                Back to Dashboard
              </Link>
              <h1 className="text-4xl font-bold mb-2">{session.title}</h1>
              <p className="text-gray-400">{session.description}</p>
              <div className="mt-4 flex items-center gap-3 text-sm text-gray-400">
                <span>{new Date(session.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                <span className="w-1 h-1 rounded-full bg-gray-600" />
                <span className="uppercase tracking-wider">Complete Interview Session</span>
              </div>
            </div>

            {/* Overall Score */}
            <div className="bg-[#13111C]/80 backdrop-blur-md border border-white/5 rounded-2xl p-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-4">Overall Session Score</p>
              <div className="flex items-center gap-8">
                <div className="relative w-[150px] h-[150px] flex-shrink-0">
                  <svg viewBox="0 0 100 100" className="-rotate-90 w-full h-full">
                    <defs>
                      <linearGradient id="scoreGradParent" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#7C3AED" />
                        <stop offset="100%" stopColor="#06B6D4" />
                      </linearGradient>
                    </defs>
                    <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="12" />
                    <circle
                      cx="50" cy="50" r="42"
                      fill="none"
                      stroke="url(#scoreGradParent)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray="264"
                      style={{
                        strokeDashoffset: 264 * (1 - parentOverallScore / 100),
                        transition: 'stroke-dashoffset 1s ease-out'
                      }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="text-4xl font-bold text-white">{parentOverallScore}</div>
                      <div className="text-xs text-gray-500">/100</div>
                    </div>
                  </div>
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-300 mb-4">
                    {parentOverallScore >= 80
                      ? 'Excellent performance! You demonstrated strong interview skills.'
                      : parentOverallScore >= 60
                      ? 'Good job! Keep practicing to improve your score.'
                      : 'Room for improvement. Focus on the recommendations below.'}
                  </p>
                </div>
              </div>
            </div>

            {parentPresentationSummary && (
              <div className="rounded-[28px] border border-white/8 bg-[#13111C]/80 p-6 backdrop-blur-md">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-gray-500">Presentation Analysis</p>
                    <h2 className="text-2xl font-semibold text-white">Merged AI presentation insights</h2>
                  </div>
                  <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100">
                    {parentPresentationSummary.score}/100
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: 'Vocabulary richness', value: parentPresentationSummary.vocabularyRichness },
                    { label: 'Repetition control', value: parentPresentationSummary.repetitionScore },
                    { label: 'Sentence complexity', value: parentPresentationSummary.sentenceComplexity },
                    { label: 'Connectors usage', value: parentPresentationSummary.connectorsUsage },
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-sm text-gray-300">{metric.label}</span>
                        <span className="text-sm font-semibold text-white">{metric.value}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/8">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400"
                          style={{ width: `${metric.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-400/12 bg-emerald-400/[0.05] p-5">
                    <p className="text-xs uppercase tracking-[0.22em] text-emerald-200/70">Top strengths</p>
                    <div className="mt-3 space-y-2">
                      {parentPresentationSummary.topStrengths.map((item) => (
                        <div key={item} className="rounded-xl border border-emerald-400/15 bg-emerald-400/8 px-4 py-3 text-sm text-emerald-50">
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-amber-400/12 bg-amber-400/[0.05] p-5">
                    <p className="text-xs uppercase tracking-[0.22em] text-amber-200/70">Top improvements</p>
                    <div className="mt-3 space-y-2">
                      {parentPresentationSummary.topImprovements.map((item) => (
                        <div key={item} className="rounded-xl border border-amber-400/15 bg-amber-400/8 px-4 py-3 text-sm text-amber-50">
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Questions/SubSessions */}
            <div>
              <h2 className="text-2xl font-bold mb-4">Interview Questions</h2>
              <div className="space-y-4">
                {session.subSessions!.map((subSession, idx) => (
                  <Link
                    key={subSession._id}
                    href={`/dashboard/session/${subSession._id}`}
                    className="group block"
                  >
                    <div className="bg-[#13111C]/80 backdrop-blur-md border border-white/5 hover:border-purple-500/40 rounded-2xl p-5 hover:shadow-[0_10px_40px_-10px_rgba(168,85,247,0.3)] transition-all hover:-translate-y-1">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-white mb-2 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-cyan-400 transition-all">
                            Question {idx + 1}
                          </h3>
                          <p className="text-sm text-gray-300">{subSession.description}</p>
                          <div className="mt-3 flex items-center gap-3 text-xs text-gray-500">
                            <span>{formatTime(subSession.duration)}</span>
                            <span>•</span>
                            <span>{new Date(subSession.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                        <div className="flex-shrink-0 text-right">
                          <div className="text-3xl font-bold text-white">
                            {(() => {
                              const a = subSession.analysisResult;
                              const voice = normalizeScoreTo100(a.voiceScore);
                              const presentation = a.presentationAnalysis?.status === 'completed' 
                                ? Math.round(a.presentationAnalysis.score * 10) 
                                : voice;
                              
                              if (subSession.mediaType === 'audio') {
                                return Math.round((voice + presentation) / 2);
                              } else {
                                const posture = a.postureAnalysis?.postureScore ? Math.round(a.postureAnalysis.postureScore) : voice;
                                return Math.round((voice + presentation + posture) / 3);
                              }
                            })()}
                          </div>
                          <div className="text-xs text-gray-500">/100</div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
        {/* ═══════════ LEFT COLUMN ═══════════ */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">

          {/* Header */}
          <div className="flex items-start gap-4">
            <Link
              href={RETURN_SESSION_PATH}
              className="mt-1 w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition flex-shrink-0"
            >
              <ArrowLeft size={18} className="text-gray-300" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl md:text-2xl font-bold text-white truncate">
                {session.title || (isAudio ? 'Audio Interview' : 'Video Interview')}
              </h1>
              <div className="flex items-center gap-2 text-sm text-gray-400 mt-0.5 flex-wrap">
                <span>{new Date(session.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                <span className="w-1 h-1 rounded-full bg-gray-600" />
                <span>{formatTime(displayDuration)}</span>
                <span className="w-1 h-1 rounded-full bg-gray-600" />
                <span className="flex items-center gap-1">
                  {isAudio ? <Mic size={12} /> : null}
                  {isAudio ? 'Audio' : 'Video'}
                </span>
              </div>
            </div>
          </div>

          {/* Player area */}
          <div className="bg-[#13111C] rounded-2xl overflow-hidden border border-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
            {/* Media */}
            <div className={`relative w-full ${isAudio ? 'aspect-[16/7]' : 'aspect-video'} bg-black`}>
              {isAudio ? (
                <>
                  <audio ref={mediaRef} src={mediaUrl} preload="metadata" />
                  {/* Audio visual placeholder */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center border-2 ${isPlaying ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_40px_rgba(168,85,247,0.4)]' : 'border-white/10 bg-white/5'} transition-all duration-300`}>
                      <Mic size={30} className={isPlaying ? 'text-purple-400' : 'text-gray-500'} />
                    </div>
                    <p className="text-gray-400 text-sm">Audio Playback</p>
                  </div>
                  {/* Animated rings when playing */}
                  {isPlaying && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-32 h-32 rounded-full border border-purple-500/30 animate-ping-slow" />
                      <div className="absolute w-44 h-44 rounded-full border border-purple-500/15 animate-ping-slow" style={{ animationDelay: '0.6s' }} />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <video
                    ref={mediaRef as any}
                    src={mediaUrl}
                    className="w-full h-full object-cover"
                    onClick={togglePlay}
                    preload="metadata"
                  />
                  {!isPlaying && (
                    <div
                      className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black/30 hover:bg-black/20 transition"
                      onClick={togglePlay}
                    >
                      <div className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-white/20 transition">
                        <Play size={32} className="text-white ml-1" />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Controls bar */}
            <div className="px-5 py-4">
              {/* Progress */}
              <div
                ref={progressBarRef}
                className="relative h-1 bg-white/10 rounded-full mb-4 cursor-pointer group"
                onClick={handleProgressClick}
              >
                <div
                  className="absolute top-0 left-0 h-full bg-gradient-to-r from-purple-500 to-cyan-400 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-lg opacity-0 group-hover:opacity-100 transition -ml-1.5"
                  style={{ left: `${progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => seek(-10)}
                    className="p-2 rounded-full hover:bg-white/5 transition text-gray-400 hover:text-white"
                    title="Rewind 10s"
                  >
                    <RotateCcw size={16} />
                  </button>
                  <button
                    id="play-pause-btn"
                    onClick={togglePlay}
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                  >
                    {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
                  </button>
                  <button
                    onClick={() => seek(10)}
                    className="p-2 rounded-full hover:bg-white/5 transition text-gray-400 hover:text-white"
                    title="Forward 10s"
                  >
                    <RotateCw size={16} />
                  </button>
                  <span className="text-sm text-gray-400 font-mono tabular-nums">
                    {metadataReady
                      ? `${formatTime(currentTime)} / ${formatTime(displayDuration)}`
                      : 'Loading... / Loading...'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={toggleMute}
                    className="p-2 rounded-full hover:bg-white/5 transition text-gray-400 hover:text-white"
                  >
                    {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <button className="p-2 rounded-full hover:bg-white/5 transition text-gray-400 hover:text-white">
                    <Maximize size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Waveform visualization */}
          <div className="bg-[#13111C] rounded-2xl border border-white/5 px-6 py-6 shadow-[0_8px_30px_rgba(0,0,0,0.3)]">
            <div className="relative h-24 w-full flex flex-col items-center justify-center select-none overflow-visible">

              {/* Waveform Bars */}
              <div className="relative h-16 w-full flex items-center justify-center gap-[1px] z-10">
                {[...Array(NUM_WAVE_BARS)].map((_, i) => {
                  const t = i / NUM_WAVE_BARS;
                  const h = waveformData.length > 0 ? (waveformData[i] ?? 10) : 10;
                  const isPlayed = t < (progress / 100);
                  const barTime = t * displayDuration;

                  const segment = analysis?.segments?.find(s => barTime >= s.start && barTime <= s.end);

                  let bgColor = '';
                  let shadow = 'none';

                  if (segment) {
                    switch (segment.label) {
                      case 'strong_answer': bgColor = 'bg-[#00E676]'; shadow = '0 0 10px rgba(0,230,118,0.6)'; break;
                      case 'needs_improvement': bgColor = 'bg-[#FF9100]'; shadow = '0 0 10px rgba(255,145,0,0.6)'; break;
                      case 'good_example': bgColor = 'bg-[#00B0FF]'; shadow = '0 0 10px rgba(0,176,255,0.6)'; break;
                      case 'too_many_fillers': bgColor = 'bg-[#E91E63]'; shadow = '0 0 10px rgba(233,30,99,0.6)'; break;
                    }
                  } else {
                    bgColor = isPlayed ? 'bg-gradient-to-t from-purple-500 to-fuchsia-400' : 'bg-white/20';
                  }

                  // Determine opacity: if in segment, dim to 0.5 when played. Otherwise dim to 0.6 when played.
                  const barOpacity = segment ? (isPlayed ? 0.5 : 1) : (isPlayed ? 0.6 : 1);

                  return (
                    <div
                      key={i}
                      className={`rounded-full flex-shrink-0 transition-all duration-300 ${bgColor}`}
                      style={{
                        width: '1.5px',
                        height: `${Math.max(15, h)}%`,
                        opacity: barOpacity,
                        boxShadow: shadow
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="w-full h-[1px] bg-white/5 mt-5 mb-6" />

            {/* Legend as bordered cards */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-gray-300">
              <div className="flex items-center gap-2.5 border border-white/10 bg-[#1A1825] px-4 py-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-default">
                <span className="w-3 h-3 rounded-sm bg-[#00E676] shadow-[0_0_8px_rgba(0,230,118,0.5)]" />
                Strong answer
              </div>
              <div className="flex items-center gap-2.5 border border-white/10 bg-[#1A1825] px-4 py-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-default">
                <span className="w-3 h-3 rounded-sm bg-[#FF9100] shadow-[0_0_8px_rgba(255,145,0,0.5)]" />
                Needs improvement
              </div>
              <div className="flex items-center gap-2.5 border border-white/10 bg-[#1A1825] px-4 py-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-default">
                <span className="w-3 h-3 rounded-sm bg-[#00B0FF] shadow-[0_0_8px_rgba(0,176,255,0.5)]" />
                Good example
              </div>
              <div className="flex items-center gap-2.5 border border-white/10 bg-[#1A1825] px-4 py-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-default">
                <span className="w-3 h-3 rounded-sm bg-[#E91E63] shadow-[0_0_8px_rgba(233,30,99,0.5)]" />
                Too many fillers
              </div>
            </div>
          </div>

          {analysis?.presentationAnalysis && (
            <PresentationAnalysisPanel
              title="Presentation Analysis"
              analysis={analysis.presentationAnalysis}
              isLoading={isRetryingPresentation}
              onRetry={
                analysis.presentationAnalysis.status === 'failed'
                  ? retryPresentationAnalysis
                  : undefined
              }
              retryLabel="Retry presentation analysis"
            />
          )}

        </div>

        {/* ═══════════ RIGHT COLUMN ═══════════ */}
        <div className="w-full xl:w-[420px] flex-shrink-0 flex flex-col">
          <div className="bg-[#0F0D18] rounded-2xl border border-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden flex-1">

            {/* Tabs */}
            <div className="flex border-b border-white/5">
              {(['analysis', 'transcript'] as const).map((tab) => (
                <button
                  key={tab}
                  id={`tab-${tab}`}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-4 text-sm font-semibold capitalize relative transition-colors ${activeTab === tab ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                    }`}
                >
                  {tab}
                  {activeTab === tab && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 to-cyan-400 rounded-t-full" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">

              {/* ─── ANALYSIS TAB ─── */}
              {activeTab === 'analysis' && analysis && (
                <>
                  <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                    Overall Score
                  </p>

                  {/* Score ring + message */}
                  <div className="flex items-center gap-6">
                    <div className="relative w-[120px] h-[120px] flex-shrink-0">
                      <svg viewBox="0 0 100 100" className="-rotate-90 w-full h-full">
                        <defs>
                          <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#7C3AED" />
                            <stop offset="100%" stopColor="#06B6D4" />
                          </linearGradient>
                        </defs>
                        <circle
                          cx="50" cy="50" r={RADIUS}
                          fill="none"
                          stroke="rgba(255,255,255,0.06)"
                          strokeWidth="5"
                        />
                        <circle
                          cx="50" cy="50" r={RADIUS}
                          fill="none"
                          stroke="url(#scoreGrad)"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={CIRCUMFERENCE}
                          strokeDashoffset={
                            scoreAnimated
                              ? CIRCUMFERENCE * (1 - analysis.overall / 100)
                              : CIRCUMFERENCE
                          }
                          className="transition-all duration-[1500ms] ease-out"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-bold text-white">{analysis.overall}</span>
                        <span className="text-xs text-gray-500 font-medium">/100</span>
                      </div>
                    </div>

                    <div>
                      {msg && (
                        <p className="text-sm font-semibold leading-relaxed" style={{ color: msg.color }}>
                          {msg.text}
                        </p>
                      )}
                      <div className="flex gap-4 mt-3">
                        {[
                          { label: 'Voice', val: analysis.voice },
                        ...(analysis.hasClarity ? [{ label: 'Clarity', val: analysis.clarity }] : []),
                          ...(isAudio ? [] : (analysis.hasPosture ? [{ label: 'Posture', val: analysis.postureScore }] : [])),
                          ...(analysis.hasPresentation ? [{ label: 'Analysis', val: analysis.presentationScore }] : []),
                          { label: 'Confidence', val: analysis.confidence },
                          { label: 'Hesitation', val: `${analysis.hesitations}` },
                        ].map(({ label, val }) => (
                          <div key={label} className="text-center">
                            <p className="text-base font-bold text-white">{val}{label === 'Hesitation' ? '' : ''}</p>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wide">{label}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Metric bars */}
                  <div className="space-y-3">
                    {[
                      { label: 'Voice', value: analysis.voice, color: 'from-purple-500 to-violet-400', suffix: '' },
                      ...(analysis.hasClarity
                        ? [{ label: 'Clarity', value: analysis.clarity, color: 'from-cyan-500 to-blue-400', suffix: '' }]
                        : []),
                      ...(isAudio
                        ? []
                        : (analysis.hasPosture
                          ? [{ label: 'Posture', value: analysis.postureScore, color: 'from-fuchsia-500 to-purple-400', suffix: '' }]
                          : [])),
                      ...(analysis.hasPresentation
                        ? [{ label: 'Analysis', value: analysis.presentationScore, color: 'from-cyan-400 to-violet-400', suffix: '' }]
                        : []),
                      { label: 'Pace', value: analysis.paceScore, color: 'from-emerald-500 to-teal-400', suffix: '' },
                      { label: 'Confidence', value: analysis.confidence, color: 'from-amber-500 to-orange-400', suffix: '' },
                      {
                        label: 'Hesitation',
                        value: Math.max(0, Math.round(100 - (analysis.hesitations / 12) * 100)),
                        color: analysis.hesitations === 0 ? 'from-emerald-500 to-green-400' : analysis.hesitations <= 3 ? 'from-amber-500 to-yellow-400' : 'from-red-500 to-rose-400',
                        suffix: ` (${analysis.hesitations} fillers)`,
                      },
                    ].map(({ label, value, color, suffix }) => (
                      <div key={label} className="flex items-center gap-3">
                        <span className="w-24 text-sm text-gray-400 flex-shrink-0">{label}</span>
                        <div className="flex-1 h-2 bg-white/8 rounded-full overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${color} rounded-full origin-left transition-all duration-[1200ms] ease-out`}
                            style={{ width: scoreAnimated ? `${value}%` : '0%' }}
                          />
                        </div>
                        <span className="text-sm font-bold text-white w-28 text-right flex-shrink-0 tabular-nums">
                          {value}{suffix}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pace / Hesitations row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/4 rounded-xl p-4 border border-white/5">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp size={14} className="text-purple-400" />
                        <span className="text-xs text-gray-400 uppercase tracking-wider">Pace</span>
                      </div>
                      <p className={`text-lg font-bold capitalize ${analysis.pace === 'normal' ? 'text-emerald-400' :
                          analysis.pace === 'fast' ? 'text-amber-400' : 'text-sky-400'
                        }`}>
                        {analysis.pace}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {analysis.pace === 'normal' ? 'Great rhythm' : analysis.pace === 'fast' ? 'Slow down a bit' : 'Speed up slightly'}
                      </p>
                    </div>
                    <div className="bg-white/4 rounded-xl p-4 border border-white/5">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle size={14} className="text-amber-400" />
                        <span className="text-xs text-gray-400 uppercase tracking-wider">Fillers</span>
                      </div>
                      <p className={`text-lg font-bold ${analysis.hesitations === 0 ? 'text-emerald-400' :
                          analysis.hesitations <= 3 ? 'text-amber-400' : 'text-red-400'
                        }`}>
                        {analysis.hesitations}
                        <span className="text-sm text-gray-500 font-normal ml-1">detected</span>
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {analysis.hesitations === 0 ? 'No fillers 🎉' : analysis.hesitations <= 3 ? 'Minor fillers' : 'Reduce uh/um'}
                      </p>
                    </div>
                  </div>

                  {/* AI Feedback — 3 conseils */}
                  {analysis.feedbackList.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3">
                        AI Coaching Tips
                      </p>
                      <div className="space-y-2">
                        {analysis.feedbackList.map((tip, i) => (
                          <div
                            key={i}
                            className="flex gap-3 bg-white/4 rounded-xl p-3.5 border border-white/5"
                          >
                            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-[10px] font-bold text-purple-300">
                              {i + 1}
                            </span>
                            <p className="text-sm text-gray-300 leading-relaxed">{tip}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ─── TRANSCRIPT TAB ─── */}
              {activeTab === 'transcript' && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                      Transcript
                    </p>
                    {analysis && analysis.hesitations > 0 && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-400">
                        <span className="w-2 h-2 rounded-sm bg-amber-500/40 border border-amber-500/60" />
                        Fillers highlighted
                      </div>
                    )}
                  </div>

                  {analysis?.transcript ? (
                    <p className="text-sm text-gray-300 leading-7">
                      {highlightFillers(analysis.transcript)}
                    </p>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
                      <CheckCircle2 size={36} className="text-gray-700" />
                      <p className="text-gray-500 text-sm">No transcript available for this session.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

        </div>
        </>
        )}
      </div>

      <style jsx global>{`
        @keyframes ping-slow {
          0%   { transform: scale(1); opacity: 0.7; }
          100% { transform: scale(2); opacity: 0; }
        }
        .animate-ping-slow {
          animation: ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
      `}</style>
    </div>
  );
}
