'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  LogOut,
  Settings,
  Mic,
  Video,
  Briefcase,
  GraduationCap,
  BarChart3,
} from 'lucide-react';
import { useAuthStore } from '@/context/authStore';
import apiClient from '@/lib/api';
import PresentationAnalysisPanel from '@/components/presentation/PresentationAnalysisPanel';
import type { PresentationAnalysis } from '@/lib/presentation-analysis';

type SessionTrack = 'Interview' | 'Internship' | 'Oral Presentation';

const FREE_PRESENTATION_PROMPT = 'Please introduce and present your topic freely.';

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

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const NUM_BARS = 40;
const UPLOAD_TIMEOUT_MS = 300000;

interface UploadedSessionPayload {
  _id?: string;
  analysisResult?: {
    presentationAnalysis?: PresentationAnalysis;
  };
}

export default function AudioRecordPage() {
  const router = useRouter();
  const { token, user, logout } = useAuthStore();

  const [track, setTrack] = useState<SessionTrack | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [canGoNext, setCanGoNext] = useState(false);
  const [uploadedSessionId, setUploadedSessionId] = useState<string | null>(null);
  const [parentSessionId, setParentSessionId] = useState<string | null>(null);
  const [waveform, setWaveform] = useState<number[]>(new Array(NUM_BARS).fill(4));
  const [latestPresentationAnalysis, setLatestPresentationAnalysis] = useState<PresentationAnalysis | null>(null);
  const [isRetryingPresentation, setIsRetryingPresentation] = useState(false);
  const [showPresentationPanel, setShowPresentationPanel] = useState(false);

  const blobsRef = useRef<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const questions = useMemo(() => (track ? QUESTIONS_BY_TRACK[track] : []), [track]);
  const currentQuestion = questions[currentIndex] || '';
  const isPresentationTrack = track === 'Oral Presentation';
  const isLastQuestion = currentIndex === questions.length - 1;

  useEffect(() => {
    if (!token) router.push('/auth/login');
  }, [token, router]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timerRef.current && clearInterval(timerRef.current);
      animFrameRef.current && cancelAnimationFrame(animFrameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        void audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const stopWaveformAnimation = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const startWaveformAnimation = useCallback(() => {
    stopWaveformAnimation();
    const tick = () => {
      if (!analyserRef.current) return;
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(dataArray);
      const step = Math.floor(dataArray.length / NUM_BARS);
      const bars: number[] = [];
      for (let i = 0; i < NUM_BARS; i++) {
        const raw = dataArray[i * step] || 0;
        bars.push(Math.max(4, Math.round((raw / 255) * 96)));
      }
      setWaveform(bars);
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
  }, [stopWaveformAnimation]);

  const startRecording = async () => {
    setError('');
    setCanGoNext(false);
    setSeconds(0);
    blobsRef.current = [];
    setShowPresentationPanel(false);

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
    } catch {
      setError('Failed to access microphone. Please check permissions.');
      return;
    }

    // Audio context for waveform
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      analyserRef.current = analyser;
    } catch {
      // waveform won't work, but recording continues
    }

    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) blobsRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        await uploadAnswer();
      };

      startedAtRef.current = Date.now();
      recorder.start(250); // collect chunks every 250ms
      setIsRecording(true);

      timerRef.current = setInterval(() => setSeconds((p) => p + 1), 1000);
      startWaveformAnimation();
    } catch {
      setError('Failed to start recording.');
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    timerRef.current && clearInterval(timerRef.current);
    timerRef.current = null;
    stopWaveformAnimation();
    setWaveform(new Array(NUM_BARS).fill(4));
  };

  const uploadAnswer = async () => {
    if (!track || !currentQuestion || blobsRef.current.length === 0) {
      setError('No audio recorded.');
      return;
    }
    setIsUploading(true);
    setError('');
    setShowPresentationPanel(true);
    try {
      const mimeType = blobsRef.current[0]?.type || 'audio/webm';
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const audioBlob = new Blob(blobsRef.current, { type: mimeType });
      const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      const formData = new FormData();
      const recordingLabel = isPresentationTrack ? 'full-presentation' : `q${currentIndex + 1}`;
      const sessionTitle = isPresentationTrack ? `${track} - Full Presentation` : `${track} - Question ${currentIndex + 1}`;
      formData.append('media', audioBlob, `audio-${recordingLabel}-${Date.now()}.${ext}`);
      formData.append('title', sessionTitle);
      formData.append('description', currentQuestion);
      formData.append('mediaType', 'audio');
      formData.append('duration', String(duration));
      if (parentSessionId) {
        formData.append('parentSessionId', parentSessionId);
      }

      const response = await apiClient.post('/sessions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: UPLOAD_TIMEOUT_MS,
      });

      const sessionPayload: UploadedSessionPayload | undefined = response.data?.data;
      const sid =
        response.data?.sessionId ||
        response.data?._id ||
        response.data?.data?._id ||
        response.data?.data?.sessionId;

      if (sid) setUploadedSessionId(sid);
      setLatestPresentationAnalysis(sessionPayload?.analysisResult?.presentationAnalysis || null);
      setCanGoNext(true);
    } catch (err: any) {
      if (err.code === 'ECONNABORTED') {
        setError('Upload timed out. Please try again.');
      } else {
        setError(err.response?.data?.message || err.message || 'Failed to upload.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((p) => p + 1);
      setCanGoNext(false);
      setSeconds(0);
      setError('');
      setLatestPresentationAnalysis(null);
      setUploadedSessionId(null);
      setShowPresentationPanel(false);
      return;
    }
    router.refresh();
    router.push('/dashboard');
  };

  const selectTrack = async (t: SessionTrack) => {
    setTrack(t);
    setCurrentIndex(0);
    setCanGoNext(false);
    setSeconds(0);
    setError('');
    setLatestPresentationAnalysis(null);
    setUploadedSessionId(null);
    setShowPresentationPanel(false);
    
    try {
      const isPresentationSession = t === 'Oral Presentation';
      const response = await apiClient.post('/sessions/create-parent', {
        title: `${t} - Audio Session`,
        description: isPresentationSession
          ? 'Complete one full free-form audio presentation without interruptions.'
          : `Complete ${t} audio interview session with 5 questions`,
        mediaType: 'audio',
      });
      const parentId = response.data?.data?._id;
      if (parentId) {
        setParentSessionId(parentId);
        console.log('Parent session created:', parentId);
      }
    } catch (err: any) {
      console.error('Error creating parent session:', err);
      setError('Failed to create session. Please try again.');
      setTrack(null);
    }
  };

  const goBack = () => {
    if (!track) {
      router.push('/record');
    } else {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioContextRef.current?.close();
      setTrack(null);
      setCurrentIndex(0);
      setError('');
      setIsRecording(false);
      setParentSessionId(null);
      setLatestPresentationAnalysis(null);
      setUploadedSessionId(null);
      setShowPresentationPanel(false);
    }
  };

  const retryPresentationAnalysis = async () => {
    if (!uploadedSessionId) {
      return;
    }

    setIsRetryingPresentation(true);
    setError('');

    try {
      const response = await apiClient.post(`/sessions/${uploadedSessionId}/presentation-analysis/retry`);
      const analysis = response.data?.data?.analysisResult?.presentationAnalysis || null;
      setLatestPresentationAnalysis(analysis);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to retry presentation analysis.');
    } finally {
      setIsRetryingPresentation(false);
    }
  };

  if (!token) return null;

  /* ─── Track Selection ─── */
  if (track === null) {
    return (
      <div className="min-h-screen bg-[#0D0D1A] text-white font-sans">
        <header className="bg-[#0B0914]/80 backdrop-blur-md border-b border-white/5 px-6 py-4 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.5)]">
              <span className="text-sm font-bold text-white">PI</span>
            </div>
            <span className="text-lg font-bold tracking-wide">Aura</span>
          </Link>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400 hidden sm:block">Welcome, {user?.fullName || 'User'}</span>
            <button
              onClick={() => { logout(); router.push('/'); }}
              className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 text-gray-300 text-sm hover:bg-white/5 transition"
            >
              <LogOut size={16} /> Sign Out
            </button>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-12">
          <div className="rounded-[32px] border border-white/10 bg-[#13111C]/80 backdrop-blur-2xl shadow-[0_40px_100px_rgba(0,0,0,0.8)] p-8 md:p-12">
            <div className="text-center mb-10">
              <h1 className="text-3xl md:text-4xl font-bold mb-3">Audio Interview</h1>
              <p className="text-gray-400">Select a track to begin your audio interview preparation.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {([
                { track: 'Interview' as SessionTrack, label: 'Job Interview', Icon: Briefcase, color: 'purple' },
                { track: 'Internship' as SessionTrack, label: 'Internship', Icon: GraduationCap, color: 'cyan' },
                { track: 'Oral Presentation' as SessionTrack, label: 'Presentation', Icon: BarChart3, color: 'pink' },
              ] as const).map(({ track: t, label, Icon, color }) => (
                <button
                  key={t}
                  onClick={() => selectTrack(t)}
                  className={`rounded-2xl border border-white/5 bg-white/5 px-6 py-8 hover:border-${color}-500/50 hover:bg-${color}-500/10 hover:-translate-y-1 transition-all flex flex-col items-center text-center gap-4 group`}
                >
                  <div className={`h-12 w-12 rounded-full bg-${color}-500/20 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <Icon className={`h-6 w-6 text-${color}-400`} />
                  </div>
                  <span className="font-semibold">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ─── Recording View ─── */
  return (
    <div className="flex flex-col items-center justify-center min-h-screen relative overflow-hidden bg-[#0D0D1A] text-white w-full font-sans">
      {/* Ambient glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-purple-700/10 blur-[120px]" />
      </div>

      {/* Top Bar */}
      <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-center z-10">
        <button
          onClick={goBack}
          className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-all hover:scale-105"
        >
          <ArrowLeft size={22} className="text-gray-300" />
        </button>

        <button className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-gray-400">
          <Settings size={22} />
        </button>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center max-w-4xl text-center w-full px-4">
        <p className="text-gray-400 text-[15px] font-medium mb-6 tracking-widest uppercase">
          {isPresentationTrack ? 'Free Presentation' : `Question ${currentIndex + 1} of ${questions.length}`}
        </p>

        <h2 className="text-4xl md:text-5xl font-light leading-tight mb-16 text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.15)] max-w-3xl">
          {currentQuestion}
        </h2>

        {/* Record Button */}
        <div className="relative flex items-center justify-center mb-8">
          {isRecording && (
            <>
              <div className="absolute w-[220px] h-[220px] border border-purple-500/40 rounded-full animate-pulse-ring pointer-events-none" />
              <div className="absolute w-[280px] h-[280px] border border-purple-500/20 rounded-full animate-pulse-ring pointer-events-none" style={{ animationDelay: '0.6s' }} />
              <div className="absolute w-[340px] h-[340px] border border-purple-500/10 rounded-full animate-pulse-ring pointer-events-none" style={{ animationDelay: '1.2s' }} />
            </>
          )}
          <button
            id="record-btn"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isUploading || canGoNext}
            className={`w-36 h-36 rounded-full flex items-center justify-center relative transition-all duration-300 z-10 ${
              isRecording
                ? 'bg-transparent border-[6px] border-purple-500 shadow-[0_0_60px_rgba(168,85,247,0.8),inset_0_0_40px_rgba(168,85,247,0.4)]'
                : 'bg-gradient-to-br from-purple-500 to-indigo-600 shadow-[0_0_40px_rgba(168,85,247,0.6)] hover:scale-105 hover:shadow-[0_0_60px_rgba(168,85,247,0.8)]'
            } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isRecording ? (
              <div className="w-10 h-10 bg-white rounded-md shadow-[0_0_15px_rgba(255,255,255,0.9)]" />
            ) : isUploading ? (
              <Loader2 size={40} className="animate-spin text-white" />
            ) : canGoNext ? (
              <ArrowRight size={40} className="text-white" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,0.9)]" />
            )}
          </button>
        </div>

        {/* Timer / Status */}
        <div className="h-10 mb-6 flex items-center justify-center">
          {isRecording ? (
            <p className="text-gray-300 text-sm font-medium tracking-widest">
              Recording...{' '}
              <span className="font-mono text-white text-base">{formatTime(seconds)}</span>
            </p>
          ) : isUploading ? (
            <p className="text-purple-400 text-sm font-medium animate-pulse tracking-wide">
              Uploading &amp; Analyzing...
            </p>
          ) : canGoNext ? (
            <button
              id="next-question-btn"
              onClick={nextQuestion}
              className="inline-flex items-center gap-2 rounded-full bg-white text-black px-8 py-3 font-bold hover:bg-gray-100 transition-all shadow-[0_0_24px_rgba(255,255,255,0.4)] hover:scale-105"
            >
              {isLastQuestion ? 'View Results' : 'Next Question'}
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <p className="text-gray-600 text-sm">
              {isPresentationTrack ? 'Tap the button to record your full presentation in one take' : 'Tap the button to start recording'}
            </p>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100 max-w-md text-center">
            {error}
          </div>
        )}

        {/* Waveform */}
        <div className="h-28 w-full max-w-2xl flex items-center justify-center gap-[3px] overflow-hidden px-4">
          {waveform.map((h, i) => (
            <div
              key={i}
              className={`w-[4px] rounded-full transition-all duration-75 ${
                isRecording
                  ? 'bg-gradient-to-t from-purple-600 via-violet-400 to-cyan-400 shadow-[0_0_6px_rgba(168,85,247,0.6)]'
                  : isUploading || canGoNext
                    ? 'bg-gradient-to-t from-purple-600/60 to-cyan-400/60'
                    : 'bg-gray-800'
              }`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>

        <p className="text-gray-500 text-sm mt-8 font-medium">
          {isPresentationTrack
            ? 'Tip: present your topic freely from introduction to conclusion without stopping.'
            : 'Tip: Speak clearly and take your time.'}
        </p>

        {showPresentationPanel && (
          <div className="mt-10 w-full max-w-5xl text-left">
            <PresentationAnalysisPanel
              title="Presentation Analysis"
              analysis={latestPresentationAnalysis}
              isLoading={isUploading || isRetryingPresentation}
              onRetry={
                latestPresentationAnalysis?.status === 'failed' && uploadedSessionId
                  ? retryPresentationAnalysis
                  : undefined
              }
              retryLabel="Retry presentation insights"
            />
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes pulse-ring {
          0%   { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        .animate-pulse-ring {
          animation: pulse-ring 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
      `}</style>
    </div>
  );
}
