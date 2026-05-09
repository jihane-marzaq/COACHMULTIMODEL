'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuthStore } from '@/context/authStore';
import apiClient, { extractData, getMediaUrl } from '@/lib/api';
import { ArrowLeft, Trash2 } from 'lucide-react';
import Link from 'next/link';

interface AnalysisResult {
  overallScore: number;
  voiceScore: number;
  videoScore?: number;
  speakingPace: string;
  hesitations: number;
  eyeContact?: string;
  confidence: number;
  feedback: string[];
}

interface Session {
  _id: string;
  title: string;
  description: string;
  mediaType: string;
  mediaUrl: string;
  duration: number;
  analysisResult: AnalysisResult;
  createdAt: string;
}

export default function SessionDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const { token } = useAuthStore();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const sessionId = params.sessionId as string;

  useEffect(() => {
    if (!token) {
      router.push('/auth/login');
      return;
    }

    const fetchSession = async () => {
      try {
        const response = await apiClient.get(`/sessions/${sessionId}`);
        setSession(extractData(response.data));
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load session');
      } finally {
        setIsLoading(false);
      }
    };

    fetchSession();
  }, [token, router, sessionId]);

  const handleDelete = async () => {
    if (!window.confirm('Êtes-vous sûr?')) return;

    try {
      await apiClient.delete(`/sessions/${sessionId}`);
      router.push('/dashboard');
    } catch (err) {
      setError('Failed to delete session');
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600';
    if (score >= 6) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 8) return 'bg-green-100';
    if (score >= 6) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  if (!token) return null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">Session not found</div>
      </div>
    );
  }

  const analysis = session.analysisResult;
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-gray-500 hover:text-gray-700">
              <ArrowLeft size={24} />
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">{session.title}</h1>
          </div>
          <button
            onClick={handleDelete}
            className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition"
          >
            <Trash2 size={20} />
            Supprimer
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Session Info */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <p className="text-sm text-gray-600">Type</p>
              <p className="text-lg font-semibold text-gray-900">
                {session.mediaType === 'video' ? '🎥 Vidéo' : '🎤 Audio'}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Durée</p>
              <p className="text-lg font-semibold text-gray-900">{formatTime(session.duration)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Date</p>
              <p className="text-lg font-semibold text-gray-900">
                {new Date(session.createdAt).toLocaleDateString('fr-FR')}
              </p>
            </div>
          </div>

          {session.description && (
            <div>
              <p className="text-sm text-gray-600">Description</p>
              <p className="text-gray-900">{session.description}</p>
            </div>
          )}
        </div>

        {/* Media Player */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Enregistrement</h2>
          {session.mediaType === 'video' ? (
            <video controls className="w-full rounded-lg">
              <source src={getMediaUrl(session.mediaUrl)} />
            </video>
          ) : (
            <audio controls className="w-full">
              <source src={getMediaUrl(session.mediaUrl)} />
            </audio>
          )}
        </div>

        {/* Analysis Results */}
        <div className="space-y-8">
          {/* Overall Score */}
          <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg shadow p-8 text-white">
            <h2 className="text-lg font-semibold mb-4">Score Global</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="text-6xl font-bold mb-2">{analysis.overallScore}/10</div>
                <p className="text-blue-100">Performance Globale</p>
              </div>
              <div className="text-center">
                <div className="text-6xl font-bold mb-2">{analysis.voiceScore}/10</div>
                <p className="text-blue-100">Qualité Vocale</p>
              </div>
              {analysis.videoScore !== undefined && (
                <div className="text-center">
                  <div className="text-6xl font-bold mb-2">{analysis.videoScore}/10</div>
                  <p className="text-blue-100">Présence Vidéo</p>
                </div>
              )}
            </div>
          </div>

          {/* Detailed Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Analyse Vocale</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-700">Rythme de parole</span>
                  <span className="font-semibold capitalize text-gray-900">{analysis.speakingPace}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-700">Hésitations</span>
                  <span className="font-semibold text-gray-900">{analysis.hesitations}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-700">Confiance</span>
                  <span className="font-semibold text-gray-900">{analysis.confidence}%</span>
                </div>
              </div>
            </div>

            {analysis.eyeContact && (
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Analyse Vidéo</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="text-gray-700">Contact Oculaire</span>
                    <span className="font-semibold capitalize text-gray-900">{analysis.eyeContact}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Feedback */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">💡 Recommandations</h3>
            <div className="space-y-3">
              {analysis.feedback.map((item, index) => (
                <div key={index} className="flex gap-3 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                  <span className="text-blue-600 font-semibold mt-1">→</span>
                  <p className="text-gray-700">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
