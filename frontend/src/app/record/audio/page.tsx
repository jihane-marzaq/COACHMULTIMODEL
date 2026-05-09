'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Mic, Square, Trash2, Upload } from 'lucide-react';
import { useAuthStore } from '@/context/authStore';
import apiClient from '@/lib/api';

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function AudioRecordPage() {
  const router = useRouter();
  const { token, user, logout } = useAuthStore();

  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [playbackUrl, setPlaybackUrl] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!token) router.push('/auth/login');

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [token, router]);

  const startRecording = async () => {
    setError('');
    setPlaybackUrl('');
    setRecordedSeconds(0);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = 'audio/webm;codecs=opus';
      const recorder = MediaRecorder.isTypeSupported(mimeType)
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      startedAtRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setPlaybackUrl(url);
        setRecordedSeconds(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 500);
    } catch {
      setError('Impossible d acceder au microphone.');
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

  const clearRecording = () => {
    setPlaybackUrl('');
    setRecordedSeconds(0);
    chunksRef.current = [];
  };

  const uploadAudio = async () => {
    if (!chunksRef.current.length) return;
    setIsUploading(true);
    setError('');
    try {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const formData = new FormData();
      formData.append('media', blob, `audio-${Date.now()}.webm`);
      formData.append('title', 'Audio Interview');
      formData.append('description', 'Recorded from audio mode');
      formData.append('mediaType', 'audio');
      formData.append('duration', String(recordedSeconds));

      const response = await apiClient.post('/sessions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      });

      router.push(`/dashboard/session/${response.data.data._id}`);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Upload audio impossible.');
    } finally {
      setIsUploading(false);
    }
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

      <main className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="pointer-events-none absolute inset-0 bg-[#050407]/70 -z-10" />
        <div className="rounded-3xl border border-amber-500/25 bg-gradient-to-b from-[#111016] via-[#050407] to-[#050407] shadow-[0_40px_120px_rgba(0,0,0,0.9)] p-6 md:p-8 space-y-6">
          <h1 className="text-2xl md:text-3xl font-semibold text-amber-200">Audio Recording</h1>

          <div className="rounded-2xl border border-amber-500/25 bg-black/60 p-6 flex items-center justify-between">
            <span className="text-amber-100/80">Recorded</span>
            <span className="text-2xl font-semibold text-amber-100">{formatTime(recordedSeconds)}</span>
          </div>

          {!playbackUrl && (
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold ${
                isRecording
                  ? 'bg-gradient-to-r from-red-500 to-red-600 text-white'
                  : 'bg-gradient-to-r from-amber-400 to-amber-500 text-black'
              }`}
            >
              {isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isRecording ? 'Stop Recording' : 'Start Recording'}
            </button>
          )}

          {playbackUrl && (
            <div className="space-y-4">
              <audio controls src={playbackUrl} className="w-full" />
              <div className="flex gap-3">
                <button
                  onClick={uploadAudio}
                  disabled={isUploading}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-black font-semibold px-5 py-2.5 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  {isUploading ? 'Uploading...' : 'Upload Audio'}
                </button>
                <button
                  onClick={clearRecording}
                  disabled={isUploading}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-amber-400/60 bg-black/60 text-amber-100 font-semibold px-5 py-2.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
