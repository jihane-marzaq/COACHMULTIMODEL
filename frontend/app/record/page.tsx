'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Briefcase,
  GraduationCap,
  Loader2,
  LogOut,
  MessageCircle,
  Mic,
  Play,
  RotateCcw,
  Square,
  Video,
  Settings,
  Sparkles
} from 'lucide-react';
import { useAuthStore } from '@/context/authStore';
import apiClient, { extractData } from '@/lib/api';
import PresentationAnalysisPanel from '@/components/presentation/PresentationAnalysisPanel';
import type { PresentationAnalysis } from '@/lib/presentation-analysis';

type FlowStep = 1 | 2 | 3 | 4;
type SessionTrack = 'Interview' | 'Internship' | 'Oral Presentation';

const FREE_PRESENTATION_PROMPT = 'Please introduce and present your topic freely.';

interface InterviewQuestionResult {
  question: string;
  postureScore: number;
  dominantPosture: string;
  confidence: number;
  feedback: string;
  sessionId?: string;
  presentationAnalysis?: PresentationAnalysis | null;
}

interface UploadPayload {
  _id?: string;
  postureAnalysis?: {
    postureScore?: number;
    dominantPosture?: string;
    feedback?: string | string[];
    confidence?: number;
  };
  analysisResult?: {
    postureAnalysis?: {
      postureScore?: number;
      dominantPosture?: string;
      feedback?: string | string[];
      confidence?: number;
    };
    presentationAnalysis?: PresentationAnalysis;
  };
}

const AUDIO_REDIRECT_PATH = '/record/audio';
const VIDEO_BACK_SESSION_PATH = '/dashboard/session/69ff9aa419502b36e1b66758';
const UPLOAD_TIMEOUT_MS = 300000;

const QUESTIONS_BY_TRACK: Record<SessionTrack, string[]> = {
  Interview: [
    'Tell me about yourself.',
    'Why do you want this job?',
    'What are your biggest strengths?',
    'Where do you see yourself in 5 years?',
    'Do you have any questions for us?',
  ],
  Internship: [
    'Tell me about yourself.',
    'Why did you choose this field of study?',
    'What skills can you bring to our company?',
    'Describe a challenge you faced and how you solved it.',
    'What are your goals for this internship?',
  ],
  'Oral Presentation': [
    FREE_PRESENTATION_PROMPT,
  ],
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

const normalizeFeedback = (feedback: unknown): string => {
  if (Array.isArray(feedback)) {
    const joined = feedback.filter(Boolean).join(' ');
    return joined || 'No feedback available.';
  }
  if (typeof feedback === 'string' && feedback.trim().length > 0) {
    return feedback.trim();
  }
  return 'No feedback available.';
};

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function RecordPage() {
  const router = useRouter();
  const { token, user, logout } = useAuthStore();

  const [step, setStep] = useState<FlowStep>(1);
  const [track, setTrack] = useState<SessionTrack | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [results, setResults] = useState<InterviewQuestionResult[]>([]);
  const [parentSessionId, setParentSessionId] = useState<string | null>(null);
  const [latestPresentationAnalysis, setLatestPresentationAnalysis] = useState<PresentationAnalysis | null>(null);
  const [activeQuestionSessionId, setActiveQuestionSessionId] = useState<string | null>(null);
  const [isRetryingPresentation, setIsRetryingPresentation] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [canGoNext, setCanGoNext] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [error, setError] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startedAtRef = useRef<number>(0);

  const questions = useMemo(() => (track ? QUESTIONS_BY_TRACK[track] : []), [track]);
  const currentQuestion = questions[questionIndex] || '';
  const isPresentationTrack = track === 'Oral Presentation';

  const averagePostureScore = useMemo(() => {
    if (!results.length) return 0;
    const total = results.reduce((sum, item) => sum + item.postureScore, 0);
    return Math.round(total / results.length);
  }, [results]);

  const uniqueRecommendations = useMemo(() => {
    const set = new Set<string>();
    results.forEach((result) => {
      result.feedback
        .split(/[\n.]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .forEach((item) => set.add(item));
    });
    return Array.from(set);
  }, [results]);

  useEffect(() => {
    if (!token) {
      router.push('/auth/login');
    }
  }, [token, router]);

  useEffect(() => {
    if (step !== 3) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((trackItem) => trackItem.stop());
        streamRef.current = null;
      }
      return;
    }

    let mounted = true;

    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!mounted) {
          stream.getTracks().forEach((trackItem) => trackItem.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setError('Camera or microphone access was denied.');
      }
    };

    void initCamera();

    return () => {
      mounted = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((trackItem) => trackItem.stop());
        streamRef.current = null;
      }
    };
  }, [step]);

  const uploadAnswer = async (blob: Blob, duration: number) => {
    if (!track || !currentQuestion) return;

    setIsUploading(true);
    setError('');

    try {
      const formData = new FormData();
      const recordingLabel = isPresentationTrack ? 'full-presentation' : `q${questionIndex + 1}`;
      const sessionTitle = isPresentationTrack ? `${track} - Full Presentation` : `${track} - Question ${questionIndex + 1}`;
      formData.append('media', blob, `interview-${recordingLabel}-${Date.now()}.webm`);
      formData.append('title', sessionTitle);
      formData.append('description', currentQuestion);
      formData.append('mediaType', 'video');
      formData.append('duration', String(duration));
      if (parentSessionId) {
        formData.append('parentSessionId', parentSessionId);
      }

      const response = await apiClient.post('/sessions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: UPLOAD_TIMEOUT_MS,
      });

      const payload = extractData<UploadPayload>(response.data);
      const presentationAnalysis = payload?.analysisResult?.presentationAnalysis ?? null;
      const posture =
        response.data?.postureAnalysis ??
        payload?.postureAnalysis ??
        payload?.analysisResult?.postureAnalysis;

      const nextResult: InterviewQuestionResult = {
        question: currentQuestion,
        postureScore: clamp(Number(posture?.postureScore ?? 0), 0, 100),
        dominantPosture: String(posture?.dominantPosture ?? 'Unknown'),
        confidence: clamp(Number(posture?.confidence ?? 0), 0, 100),
        feedback: normalizeFeedback(posture?.feedback),
        sessionId: payload?._id,
        presentationAnalysis,
      };

      setResults((prev) => [...prev, nextResult]);
      setLatestPresentationAnalysis(presentationAnalysis);
      setActiveQuestionSessionId(payload?._id || null);
      setCanGoNext(true);
    } catch (err: any) {
      if (err.code === 'ECONNABORTED') {
        setError('Upload timeout: analysis is still running. Please retry this question.');
        return;
      }
      setError(err.response?.data?.message || err.message || 'Failed to upload this answer.');
    } finally {
      setIsUploading(false);
    }
  };

  const startRecording = () => {
    setError('');

    if (!streamRef.current) {
      setError('Camera stream is not available yet.');
      return;
    }

    try {
      const preferredMimeType = 'video/webm;codecs=vp8,opus';
      const recorder = MediaRecorder.isTypeSupported(preferredMimeType)
        ? new MediaRecorder(streamRef.current, { mimeType: preferredMimeType })
        : new MediaRecorder(streamRef.current);

      chunksRef.current = [];
      startedAtRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        await uploadAnswer(blob, duration);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();

      setCanGoNext(false);
      setRecordingSeconds(0);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setError('Recording could not be started on this device/browser.');
    }
  };

  const stopRecording = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;

    mediaRecorderRef.current.stop();
    setIsRecording(false);

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const selectTrack = async (nextTrack: SessionTrack) => {
    setTrack(nextTrack);
    setQuestionIndex(0);
    setResults([]);
    setCanGoNext(false);
    setRecordingSeconds(0);
    setError('');
    setLatestPresentationAnalysis(null);
    setActiveQuestionSessionId(null);

    // Create parent session
    try {
      const isPresentationSession = nextTrack === 'Oral Presentation';
      const response = await apiClient.post('/sessions/create-parent', {
        title: `${nextTrack} - Session`,
        description: isPresentationSession
          ? 'Complete one full free-form video presentation without interruptions.'
          : `Complete ${nextTrack} interview session with 5 questions`,
        mediaType: 'video',
      });

      const parentId = response.data?.data?._id;
      if (parentId) {
        setParentSessionId(parentId);
        console.log('Parent session created:', parentId);
      }
    } catch (err: any) {
      console.error('Error creating parent session:', err);
      setError('Failed to create session. Please try again.');
      return;
    }

    setStep(3);
  };

  const nextQuestion = () => {
    if (questionIndex < questions.length - 1) {
      setQuestionIndex((prev) => prev + 1);
      setCanGoNext(false);
      setRecordingSeconds(0);
      setError('');
      setLatestPresentationAnalysis(null);
      setActiveQuestionSessionId(null);
      return;
    }
    if (parentSessionId) {
      router.push(`/dashboard/session/${parentSessionId}`);
      return;
    }
    router.push('/dashboard');
  };

  const resetSession = () => {
    setStep(1);
    setTrack(null);
    setQuestionIndex(0);
    setResults([]);
    setParentSessionId(null);
    setCanGoNext(false);
    setRecordingSeconds(0);
    setError('');
    setLatestPresentationAnalysis(null);
    setActiveQuestionSessionId(null);
  };

  const retryPresentationAnalysis = async () => {
    if (!activeQuestionSessionId) {
      return;
    }

    setIsRetryingPresentation(true);
    setError('');

    try {
      const response = await apiClient.post(`/sessions/${activeQuestionSessionId}/presentation-analysis/retry`);
      const refreshedAnalysis: PresentationAnalysis | null =
        response.data?.data?.analysisResult?.presentationAnalysis || null;

      setLatestPresentationAnalysis(refreshedAnalysis);
      setResults((prev) =>
        prev.map((result) =>
          result.sessionId === activeQuestionSessionId
            ? { ...result, presentationAnalysis: refreshedAnalysis }
            : result
        )
      );
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to retry presentation analysis.');
    } finally {
      setIsRetryingPresentation(false);
    }
  };

  if (!token) return null;

  // Render Step 3 (Dedicated video interview UI)
  if (step === 3) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-[#0B0914] text-white w-full font-sans">
         <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(168,85,247,0.18),transparent_40%),radial-gradient(circle_at_80%_80%,rgba(34,211,238,0.12),transparent_45%)] pointer-events-none" />

         <div className="relative z-10 px-6 py-6 md:px-10 md:py-8">
            <div className="flex justify-between items-center mb-8">
               <button
                  onClick={() => router.push(VIDEO_BACK_SESSION_PATH)}
                  className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-all hover:scale-105"
               >
                  <ArrowLeft size={22} className="text-gray-300" />
               </button>

               <div className="rounded-full border border-white/10 bg-[#13111C]/90 px-5 py-2 text-xs md:text-sm uppercase tracking-[0.18em] text-purple-300">
                  Video Interview
               </div>

               <button className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-gray-400">
                  <Settings size={22} />
               </button>
            </div>

            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
               <section className="pt-6 px-1">
                  <div className="mb-4 flex items-center justify-between text-xl">
                    <span className="text-white/90 font-semibold">
                      {isPresentationTrack ? 'Free Presentation' : `Question ${questionIndex + 1} of ${questions.length}`}
                    </span>
                    <span className="text-white/70">
                      {isPresentationTrack ? 'One take' : `${Math.round(((questionIndex + 1) / Math.max(1, questions.length)) * 100)}%`}
                    </span>
                  </div>
                  <div className="h-[5px] w-full rounded-full bg-white/10 mb-7">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-400 to-indigo-400 transition-all duration-500"
                      style={{ width: `${isPresentationTrack ? 100 : ((questionIndex + 1) / Math.max(1, questions.length)) * 100}%` }}
                    />
                  </div>

                  <h2 className="text-5xl md:text-6xl font-semibold leading-tight text-white mb-6">
                    {currentQuestion}
                  </h2>

                  <div className="min-h-[64px] mb-4">
                    {isRecording ? (
                      <p className="text-gray-200 text-base font-medium tracking-wide">
                        Recording... <span className="font-mono ml-1 text-white">REC: {formatTime(recordingSeconds)}</span>
                      </p>
                    ) : isUploading ? (
                      <p className="text-purple-300 text-base font-medium animate-pulse tracking-wide">
                        Uploading & Analyzing...
                      </p>
                    ) : canGoNext ? (
                      <button
                        onClick={nextQuestion}
                        className="inline-flex items-center gap-2 rounded-full bg-white text-black px-7 py-3 font-bold hover:bg-gray-200 transition"
                      >
                        {questionIndex === questions.length - 1 ? 'View Final Dashboard' : 'Next Question'}
                        <ArrowRight className="h-5 w-5" />
                      </button>
                    ) : (
                      <p className="text-gray-400 text-lg">
                        {isPresentationTrack
                          ? 'Record your full presentation in one continuous take, then review the final analysis.'
                          : 'Record your answer, then continue to the next question.'}
                      </p>
                    )}
                  </div>

                  {error && (
                    <div className="max-w-xl rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                      {error}
                    </div>
                  )}

                  <p className="text-gray-300 text-xl mt-10 font-medium">
                    {isPresentationTrack
                      ? 'Tip: present your topic freely from introduction to conclusion without interruption.'
                      : 'Tip: keep eye contact with the camera and speak clearly.'}
                  </p>
               </section>

               <section className="rounded-3xl border border-white/15 bg-[linear-gradient(160deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] backdrop-blur-xl p-5 md:p-6">
                  <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black aspect-video">
                     <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                     {!streamRef.current && (
                        <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-400 bg-black/50">
                           Camera initializing...
                        </div>
                     )}
                  </div>

                  <div className="relative flex flex-col items-center justify-center mt-6 mb-4">
                     {isRecording && (
                        <>
                           <div className="absolute w-[130px] h-[130px] border border-purple-500/40 rounded-full animate-ping-slow pointer-events-none" />
                           <div className="absolute w-[170px] h-[170px] border border-purple-500/20 rounded-full animate-ping-slow pointer-events-none" style={{ animationDelay: '0.6s' }} />
                        </>
                     )}
                     <button
                        onClick={isRecording ? stopRecording : startRecording}
                        disabled={isUploading || canGoNext}
                        className={`w-28 h-28 rounded-full flex items-center justify-center relative transition-all duration-300 z-10 text-sm font-bold tracking-wide ${
                          isRecording
                            ? 'bg-transparent border-[5px] border-[#A855F7] shadow-[0_0_50px_rgba(168,85,247,0.7),inset_0_0_30px_rgba(168,85,247,0.4)]'
                            : 'bg-gradient-to-br from-purple-500 to-indigo-600 shadow-[0_0_30px_rgba(168,85,247,0.6)] hover:scale-105'
                        } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                     >
                        {isRecording ? (
                           <span>STOP</span>
                        ) : isUploading ? (
                           <Loader2 size={30} className="animate-spin text-white" />
                        ) : canGoNext ? (
                           <ArrowRight size={30} className="text-white" />
                        ) : (
                           <span>RECORD</span>
                        )}
                     </button>
                     {!isRecording && !isUploading && !canGoNext && (
                      <p className="mt-3 text-lg text-gray-300">Tap to Record</p>
                     )}
                  </div>

                  <div className="h-14 w-full flex items-center justify-center gap-[3px] overflow-hidden">
                     {[...Array(56)].map((_, i) => (
                        <div
                           key={i}
                           className={`w-[3px] rounded-full transition-all duration-100 ${
                             isRecording || isUploading || canGoNext
                               ? 'bg-gradient-to-t from-purple-600 via-purple-400 to-cyan-400 shadow-[0_0_8px_rgba(168,85,247,0.5)]'
                               : 'bg-gray-800'
                           } ${isRecording ? 'animate-wave' : ''}`}
                           style={{
                             height: isRecording
                               ? `${Math.max(10, Math.sin(i * 0.35) * 55 + Math.random() * 30)}%`
                               : (isUploading || canGoNext) ? '20%' : '10%',
                             animationDelay: `${i * 0.05}s`
                           }}
                        />
                     ))}
                  </div>
                  <p className="text-center text-gray-300 font-mono mt-3">REC: {formatTime(recordingSeconds)}</p>
               </section>
            </div>

            {(isUploading || isRetryingPresentation || latestPresentationAnalysis) && (
              <div className="max-w-7xl mx-auto mt-10">
                <PresentationAnalysisPanel
                  title="Presentation Analysis"
                  analysis={latestPresentationAnalysis}
                  isLoading={isUploading || isRetryingPresentation}
                  onRetry={
                    latestPresentationAnalysis?.status === 'failed' && activeQuestionSessionId
                      ? retryPresentationAnalysis
                      : undefined
                  }
                  retryLabel="Retry AI presentation analysis"
                />
              </div>
            )}
         </div>

         <style jsx global>{`
           @keyframes ping-slow {
             0% { transform: scale(1); opacity: 0.8; }
             100% { transform: scale(1.5); opacity: 0; }
           }
           .animate-ping-slow {
             animation: ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite;
           }
           @keyframes wave {
             0%, 100% { transform: scaleY(0.4); opacity: 0.7; }
             50% { transform: scaleY(1); opacity: 1; }
           }
           .animate-wave {
             animation: wave 1s ease-in-out infinite;
             transform-origin: center;
           }
         `}</style>
      </div>
    );
  }

  // Render Steps 1, 2, 4 with the unified Dark/Purple theme
  return (
    <div className="min-h-screen bg-[#0A0812] text-white font-sans relative overflow-hidden">
      {/* Background glow for non-recording steps */}
      <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] rounded-full bg-purple-600/10 blur-[150px] pointer-events-none" />

      <header className="bg-[#0B0914]/80 backdrop-blur-md border-b border-white/5 px-6 py-4 flex items-center justify-between relative z-20">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 no-underline hover:opacity-80 transition">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.5)]">
              <span className="text-sm font-bold text-white">PI</span>
            </div>
            <span className="text-lg font-bold text-white tracking-wide">Aura</span>
          </Link>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-400 font-medium hidden sm:block">Welcome, {user?.fullName || 'User'}</span>
          <button
            onClick={() => {
              logout();
              router.push('/');
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 text-gray-300 text-sm hover:bg-white/5 hover:text-white transition"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 z-10">
        <div className="rounded-[32px] border border-white/10 bg-[#13111C]/80 backdrop-blur-2xl shadow-[0_40px_100px_rgba(0,0,0,0.8)] p-8 md:p-12 animate-in fade-in slide-in-from-bottom-8 duration-500">
          
          {step === 1 && (
            <section className="space-y-8">
              <div className="text-center mb-10">
                <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Mode selection</h1>
                <p className="text-gray-400">Choose how you want to start this session.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <button
                  onClick={() => router.push(AUDIO_REDIRECT_PATH)}
                  className="rounded-3xl border border-white/5 bg-white/5 p-8 text-left hover:border-purple-500/50 hover:bg-purple-500/10 hover:-translate-y-1 transition-all duration-300 group"
                >
                  <div className="h-14 w-14 rounded-2xl bg-purple-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Mic className="h-7 w-7 text-purple-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">Audio Only</h2>
                  <p className="text-sm text-gray-400">Redirect to existing audio recording interface.</p>
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="rounded-3xl border border-white/5 bg-white/5 p-8 text-left hover:border-cyan-500/50 hover:bg-cyan-500/10 hover:-translate-y-1 transition-all duration-300 group"
                >
                  <div className="h-14 w-14 rounded-2xl bg-cyan-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Video className="h-7 w-7 text-cyan-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">Video Session</h2>
                  <p className="text-sm text-gray-400">Continue to the new interactive video and audio interview.</p>
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-8">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-white mb-3">Select Track</h1>
                <p className="text-gray-400">What are you preparing for today?</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <button
                  onClick={() => selectTrack('Interview')}
                  className="rounded-2xl border border-white/5 bg-white/5 px-6 py-8 hover:border-purple-500/50 hover:bg-purple-500/10 hover:-translate-y-1 transition-all flex flex-col items-center text-center gap-4 group"
                >
                  <div className="h-12 w-12 rounded-full bg-purple-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Briefcase className="h-6 w-6 text-purple-400" />
                  </div>
                  <span className="font-semibold text-white">Job Interview</span>
                </button>
                <button
                  onClick={() => selectTrack('Internship')}
                  className="rounded-2xl border border-white/5 bg-white/5 px-6 py-8 hover:border-cyan-500/50 hover:bg-cyan-500/10 hover:-translate-y-1 transition-all flex flex-col items-center text-center gap-4 group"
                >
                  <div className="h-12 w-12 rounded-full bg-cyan-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <GraduationCap className="h-6 w-6 text-cyan-400" />
                  </div>
                  <span className="font-semibold text-white">Internship</span>
                </button>
                <button
                  onClick={() => selectTrack('Oral Presentation')}
                  className="rounded-2xl border border-white/5 bg-white/5 px-6 py-8 hover:border-pink-500/50 hover:bg-pink-500/10 hover:-translate-y-1 transition-all flex flex-col items-center text-center gap-4 group"
                >
                  <div className="h-12 w-12 rounded-full bg-pink-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <BarChart3 className="h-6 w-6 text-pink-400" />
                  </div>
                  <span className="font-semibold text-white">Presentation</span>
                </button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="space-y-8 animate-in fade-in duration-500">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-white mb-2">Analysis Complete</h1>
                <p className="text-gray-400">Here is a summary of your session.</p>
              </div>

              <div className="rounded-3xl border border-purple-500/20 bg-purple-500/5 p-8 text-center flex flex-col items-center justify-center shadow-[inset_0_0_30px_rgba(168,85,247,0.1)]">
                <p className="text-sm font-semibold uppercase tracking-widest text-purple-400 mb-2">Average Posture Score</p>
                <div className="text-6xl font-bold text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">{averagePostureScore}<span className="text-2xl text-gray-500">/100</span></div>
              </div>

              <div className="space-y-5">
                {results.map((result, idx) => (
                  <article key={`${result.question}-${idx}`} className="rounded-2xl border border-white/5 bg-black/40 p-6 hover:border-white/10 transition-colors">
                    <p className="text-sm text-purple-400 font-medium mb-1">Question {idx + 1}</p>
                    <p className="text-lg font-semibold text-white mb-4">{result.question}</p>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                      <div className="bg-white/5 rounded-xl p-3">
                        <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Score</p>
                        <p className="text-lg font-semibold text-white">{result.postureScore}/100</p>
                      </div>
                      <div className="bg-white/5 rounded-xl p-3">
                        <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Posture</p>
                        <p className="text-lg font-semibold text-white">{result.dominantPosture}</p>
                      </div>
                      <div className="bg-white/5 rounded-xl p-3 sm:col-span-1 col-span-2">
                        <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Confidence</p>
                        <p className="text-lg font-semibold text-white">{result.confidence}%</p>
                      </div>
                    </div>
                    
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
                      <p className="text-sm text-blue-200"><span className="font-semibold text-blue-400">Feedback:</span> {result.feedback}</p>
                    </div>
                  </article>
                ))}
              </div>

              {uniqueRecommendations.length > 0 && (
                <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-6">
                  <h2 className="text-lg font-semibold text-cyan-400 mb-4 flex items-center gap-2">
                    <Sparkles size={18} />
                    AI Recommendations
                  </h2>
                  <ul className="space-y-2">
                    {uniqueRecommendations.map((item, i) => (
                      <li key={i} className="text-sm text-cyan-100/90 flex items-start gap-2">
                        <span className="text-cyan-500 mt-0.5">•</span> {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-4 pt-4 justify-center">
                <button
                  onClick={resetSession}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold px-6 py-3 transition-colors"
                >
                  <RotateCcw size={18} />
                  Practice Again
                </button>
                <button
                  onClick={() => {
                    router.refresh();
                    router.push('/dashboard');
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold px-8 py-3 hover:scale-105 transition-transform shadow-[0_0_20px_rgba(147,51,234,0.4)] no-underline"
                >
                  Go to Dashboard
                </button>
              </div>
            </section>
          )}

          {error && (
            <div className="mt-8 rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-4 text-sm font-medium text-red-200 flex items-center justify-center text-center">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
