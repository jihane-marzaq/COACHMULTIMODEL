'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/authStore';
import apiClient, { extractData } from '@/lib/api';
import { LogOut, Plus, BarChart3 } from 'lucide-react';
import Link from 'next/link';
import InterviewCoachChat from '@/components/InterviewCoachChat';

interface Session {
  _id: string;
  title: string;
  mediaType: string;
  analysisResult: {
    overallScore: number;
  };
  createdAt: string;
}

interface Stats {
  totalSessions: number;
  averageScore: string;
  bestScore: number;
  recentSessions: Session[];
}

export default function Dashboard() {
  const router = useRouter();
  const { user, token, logout } = useAuthStore();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      router.push('/auth/login');
      return;
    }

    const fetchStats = async () => {
      try {
        const response = await apiClient.get('/sessions/stats');
        setStats(extractData(response.data));
      } catch (err: any) {
        setError('Failed to load stats');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [token, router]);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  if (!token) return null;

  return (
    <div
      className="min-h-screen text-amber-50 bg-cover bg-center"
      style={{ backgroundImage: "url('/background-gold.png')" }}
    >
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
          <span className="text-sm text-amber-100/80">Welcome, {user?.fullName}</span>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-amber-400/60 text-amber-100 text-sm hover:bg-amber-400/10 transition"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="pointer-events-none absolute inset-0 bg-black/60 -z-10" />

        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl md:text-3xl font-semibold text-amber-200">
            Your Interview Sessions
          </h2>
          <Link
            href="/record"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-black font-semibold text-sm shadow-[0_0_25px_rgba(250,204,21,0.7)] hover:from-amber-300 hover:to-amber-400 no-underline"
          >
            <Plus size={18} />
            New Recording
          </Link>
        </div>

        {isLoading && (
          <div className="text-center text-amber-100/80">Loading...</div>
        )}

        {!isLoading && error && (
          <div className="mb-6 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        )}

        {!isLoading && stats && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
              <div className="rounded-2xl border border-amber-500/25 bg-black/70 px-5 py-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs uppercase tracking-[0.2em] text-amber-200/70">
                    Total Sessions
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
                    🎙️
                  </span>
                </div>
                <span className="text-3xl font-semibold text-amber-100">{stats.totalSessions}</span>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-black/70 px-5 py-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs uppercase tracking-[0.2em] text-amber-200/70">
                    Average Score
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
                    ⭐
                  </span>
                </div>
                <span className="text-3xl font-semibold text-amber-100">
                  {stats.averageScore}/10
                </span>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-black/70 px-5 py-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs uppercase tracking-[0.2em] text-amber-200/70">
                    Best Score
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
                    👑
                  </span>
                </div>
                <span className="text-3xl font-semibold text-amber-100">
                  {stats.bestScore}/10
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-amber-500/25 bg-black/80 px-5 py-4">
              <h2 className="text-lg font-semibold text-amber-100 mb-4">
                Recent Sessions
              </h2>

              {stats.recentSessions.length === 0 ? (
                <p className="text-amber-100/70 text-sm text-center py-6">
                  No sessions yet.{' '}
                  <Link href="/record" className="text-amber-300 font-semibold underline">
                    Create your first one!
                  </Link>
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-amber-500/30 text-amber-200/80">
                        <th className="px-3 py-2 font-semibold">Title</th>
                        <th className="px-3 py-2 font-semibold">Type</th>
                        <th className="px-3 py-2 font-semibold">Score</th>
                        <th className="px-3 py-2 font-semibold">Date</th>
                        <th className="px-3 py-2 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentSessions.map((session) => (
                        <tr
                          key={session._id}
                          className="border-b border-amber-500/10 hover:bg-amber-500/5"
                        >
                          <td className="px-3 py-2 text-amber-50">{session.title}</td>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-black/70 px-3 py-1 text-xs text-amber-100">
                              {session.mediaType === 'video' ? 'Video' : 'Audio'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-amber-100 font-semibold">
                            {session.analysisResult.overallScore}/10
                          </td>
                          <td className="px-3 py-2 text-amber-100/70">
                            {new Date(session.createdAt).toLocaleDateString('fr-FR')}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Link
                              href={`/dashboard/session/${session._id}`}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-400/60 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-400/10 no-underline"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
      <InterviewCoachChat />
    </div>
  );
}
