'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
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
} from 'lucide-react';
import { useAuthStore } from '@/context/authStore';
import apiClient, { extractData } from '@/lib/api';

type FlowStep = 1 | 2 | 3 | 4;
type SessionTrack = 'Interview' | 'Internship' | 'Oral Presentation';

interface PostureResult {
  question: string;
  postureScore: number;
  dominantPosture: string;
  confidence: number;
  feedback: string;
}

interface UploadPayload {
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
  };
}

const AUDIO_REDIRECT_PATH = '/record/audio';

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
    'Please introduce your topic.',
    'What is the main problem your work addresses?',
    'What methodology did you use?',
    'What are your key results?',
    'What are the limitations and future perspectives?',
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
  const [results, setResults] = useState<PostureResult[]>([]);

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
  const progressPercent = questions.length > 0 ? ((questionIndex + 1) / questions.length) * 100 : 0;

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
      formData.append('media', blob, `interview-q${questionIndex + 1}-${Date.now()}.webm`);
      formData.append('title', `${track} - Question ${questionIndex + 1}`);
      formData.append('description', currentQuestion);
      formData.append('mediaType', 'video');
      formData.append('duration', String(duration));

      const response = await apiClient.post('/sessions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });

      const payload = extractData<UploadPayload>(response.data);
      const posture =
        response.data?.postureAnalysis ??
        payload?.postureAnalysis ??
        payload?.analysisResult?.postureAnalysis;

      const nextResult: PostureResult = {
        question: currentQuestion,
        postureScore: clamp(Number(posture?.postureScore ?? 0), 0, 100),
        dominantPosture: String(posture?.dominantPosture ?? 'Unknown'),
        confidence: clamp(Number(posture?.confidence ?? 0), 0, 100),
        feedback: normalizeFeedback(posture?.feedback),
      };

      setResults((prev) => [...prev, nextResult]);
      setCanGoNext(true);
    } catch (err: any) {
      if (err.code === 'ECONNABORTED') {
        setError('Upload timed out while analysis is running. Please retry this question.');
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

  const selectTrack = (nextTrack: SessionTrack) => {
    setTrack(nextTrack);
    setQuestionIndex(0);
    setResults([]);
    setCanGoNext(false);
    setRecordingSeconds(0);
    setError('');
    setStep(3);
  };

  const nextQuestion = () => {
    if (questionIndex < questions.length - 1) {
      setQuestionIndex((prev) => prev + 1);
      setCanGoNext(false);
      setRecordingSeconds(0);
      setError('');
      return;
    }
    setStep(4);
  };

  const resetSession = () => {
    setStep(1);
    setTrack(null);
    setQuestionIndex(0);
    setResults([]);
    setCanGoNext(false);
    setRecordingSeconds(0);
    setError('');
  };

  if (!token) return null;

  return (
    <div className="min-h-screen text-amber-50 bg-cover bg-center" style={{ backgroundImage: "url('/background-gold.png')" }}>
      <header className="bg-black/80 border-b border-amber-500/25 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 no-underline">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.7)]">
              <span className="text-sm font-bold text-black">PI</span>
            </div>
            <span className="text-lg font-semibold text-amber-100">PrepInterview</span>
          </Link>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-amber-100/80">Welcome, {user?.fullName || 'User'}</span>
          <button
            onClick={() => {
              logout();
              router.push('/');
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-amber-400/60 text-amber-100 text-sm hover:bg-amber-400/10 transition"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="pointer-events-none absolute inset-0 bg-[#050407]/70 -z-10" />

        <div className="rounded-3xl border border-amber-500/25 bg-gradient-to-b from-[#111016] via-[#050407] to-[#050407] shadow-[0_40px_120px_rgba(0,0,0,0.9)] p-6 md:p-8">
          {step === 1 && (
            <section className="space-y-6">
              <h1 className="text-2xl md:text-3xl font-semibold text-amber-200">Step 1 - Mode selection</h1>
              <p className="text-amber-100/75">Choose how you want to start this session.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <button
                  onClick={() => router.push(AUDIO_REDIRECT_PATH)}
                  className="rounded-3xl border border-amber-500/30 bg-black/60 p-8 text-left hover:border-amber-300/60 transition"
                >
                  <Mic className="h-10 w-10 text-amber-300 mb-4" />
                  <h2 className="text-xl font-semibold text-amber-100">Audio</h2>
                  <p className="text-sm text-amber-100/70 mt-2">Redirect to existing audio recording.</p>
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="rounded-3xl border border-amber-500/30 bg-black/60 p-8 text-left hover:border-amber-300/60 transition"
                >
                  <Video className="h-10 w-10 text-amber-300 mb-4" />
                  <h2 className="text-xl font-semibold text-amber-100">Video</h2>
                  <p className="text-sm text-amber-100/70 mt-2">Continue to interview onboarding.</p>
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-6">
              <h1 className="text-2xl md:text-3xl font-semibold text-amber-200">Step 2 - Chat onboarding</h1>
              <div className="rounded-3xl border border-amber-500/30 bg-black/70 p-5 flex items-start gap-3">
                <MessageCircle className="h-5 w-5 text-amber-300 mt-0.5" />
                <p className="text-amber-50">How can I help you today?</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => selectTrack('Interview')}
                  className="rounded-2xl border border-amber-500/30 bg-black/60 px-4 py-5 hover:border-amber-300/60 transition flex items-center justify-center gap-2"
                >
                  <Briefcase className="h-5 w-5 text-amber-300" />
                  Interview
                </button>
                <button
                  onClick={() => selectTrack('Internship')}
                  className="rounded-2xl border border-amber-500/30 bg-black/60 px-4 py-5 hover:border-amber-300/60 transition flex items-center justify-center gap-2"
                >
                  <GraduationCap className="h-5 w-5 text-amber-300" />
                  Internship
                </button>
                <button
                  onClick={() => selectTrack('Oral Presentation')}
                  className="rounded-2xl border border-amber-500/30 bg-black/60 px-4 py-5 hover:border-amber-300/60 transition flex items-center justify-center gap-2"
                >
                  <BarChart3 className="h-5 w-5 text-amber-300" />
                  Oral Presentation
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-6">
              <h1 className="text-2xl md:text-3xl font-semibold text-amber-200">Step 3 - Q&amp;A session</h1>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm text-amber-100/80">
                  <span>Progress</span>
                  <span>
                    Question {questionIndex + 1}/5
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/60 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-amber-400 to-amber-500" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>

              <div className="rounded-3xl border border-amber-500/30 bg-black/70 p-5 flex items-start gap-3">
                <MessageCircle className="h-5 w-5 text-amber-300 mt-0.5" />
                <p className="text-amber-50">{currentQuestion}</p>
              </div>

              <div className="rounded-3xl border border-amber-500/25 bg-black/60 overflow-hidden">
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-[300px] md:h-[380px] object-cover" />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!isRecording && !canGoNext && !isUploading && (
                  <button
                    onClick={startRecording}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-black font-semibold px-5 py-2.5 shadow-[0_0_30px_rgba(250,204,21,0.7)]"
                  >
                    <Play className="h-4 w-4" />
                    Start Recording
                  </button>
                )}

                {isRecording && (
                  <button
                    onClick={stopRecording}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-red-500 to-red-600 text-white font-semibold px-5 py-2.5 shadow-[0_0_30px_rgba(239,68,68,0.7)]"
                  >
                    <Square className="h-4 w-4" />
                    Stop Recording
                  </button>
                )}

                {isUploading && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/50 px-4 py-2 text-amber-100">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading and analyzing answer...
                  </div>
                )}

                {canGoNext && !isUploading && (
                  <button
                    onClick={nextQuestion}
                    className="inline-flex items-center gap-2 rounded-full border border-amber-400/60 bg-black/70 px-5 py-2.5 text-amber-100 font-semibold hover:bg-amber-500/10 transition"
                  >
                    {questionIndex === 4 ? 'View Final Dashboard' : 'Next Question'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

                <span className="text-sm text-amber-100/80">Recorded: {formatTime(recordingSeconds)}</span>
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="space-y-6">
              <h1 className="text-2xl md:text-3xl font-semibold text-amber-200">Step 4 - Final Dashboard</h1>

              <div className="rounded-3xl border border-amber-500/30 bg-black/70 p-5">
                <p className="text-sm uppercase tracking-[0.2em] text-amber-200/70">Global average posture score</p>
                <p className="text-4xl font-semibold text-amber-100 mt-2">{averagePostureScore}/100</p>
              </div>

              <div className="space-y-4">
                {results.map((result, idx) => (
                  <article key={`${result.question}-${idx}`} className="rounded-3xl border border-amber-500/25 bg-black/65 p-5 space-y-2">
                    <p className="text-sm text-amber-200/70">Question {idx + 1}</p>
                    <p className="text-amber-50">{result.question}</p>
                    <p className="text-sm text-amber-100/80">Posture Score: {result.postureScore}/100</p>
                    <p className="text-sm text-amber-100/80">Dominant Posture: {result.dominantPosture}</p>
                    <p className="text-sm text-amber-100/80">Confidence: {result.confidence}%</p>
                    <p className="text-sm text-amber-100/90">Feedback: {result.feedback}</p>
                  </article>
                ))}
              </div>

              <div className="rounded-3xl border border-amber-500/25 bg-black/70 p-5">
                <h2 className="text-lg font-semibold text-amber-100 mb-3">Unique AI recommendations</h2>
                {uniqueRecommendations.length === 0 && (
                  <p className="text-sm text-amber-100/70">No recommendation extracted from this run.</p>
                )}
                {uniqueRecommendations.map((item) => (
                  <p key={item} className="text-sm text-amber-100/90 mb-2">
                    - {item}
                  </p>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={resetSession}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-black font-semibold px-5 py-2.5"
                >
                  <RotateCcw className="h-4 w-4" />
                  New Session
                </button>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full border border-amber-400/60 bg-black/70 px-5 py-2.5 text-amber-100 font-semibold hover:bg-amber-500/10 transition no-underline"
                >
                  Go to Dashboard
                </Link>
              </div>
            </section>
          )}

          {error && (
            <div className="mt-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
