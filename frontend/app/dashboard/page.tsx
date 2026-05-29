'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Plus, Home, Calendar, Mic, BarChart2, MessageSquare, Star, Settings, MoreVertical, Play, Activity, ArrowRight, X } from 'lucide-react';
import { useAuthStore } from '@/context/authStore';

interface Session {
  _id: string;
  mediaType: 'audio' | 'video';
  duration: number;
  createdAt: string;
  title?: string;
  analysisResult: {
    overallScore: number;
    voiceScore: number;
    videoScore?: number;
    postureAnalysis?: {
      postureScore: number;
    };
    presentationAnalysis?: {
      status: string;
      score: number;
    };
    confidence: number;
    clarity?: number;
  };
}

type GroupedItem = 
  | { type: 'session'; data: Session }
  | { type: 'group'; id: string; title: string; mediaType: 'audio' | 'video'; createdAt: string; overallScore: number; sessions: Session[] };

const normalizeScoreTo100 = (score?: number): number => {
  if (typeof score !== 'number' || !Number.isFinite(score)) return 0;
  return score <= 10 ? Math.round(score * 10) : Math.round(score);
};

const calculateOverallScore = (s: any): number => {
  const a = s.analysisResult;
  if (!a) return 0;

  // If the backend already provided a valid overallScore, use it (normalized to 100)
  if (typeof a.overallScore === 'number' && a.overallScore > 0) {
    return normalizeScoreTo100(a.overallScore);
  }

  // Fallback calculation if overallScore is 0 or missing
  const voice = normalizeScoreTo100(a.voiceScore);
  const presentation = a.presentationAnalysis?.status === 'completed' 
    ? Math.round(a.presentationAnalysis.score * 10) 
    : voice;

  if (s.mediaType === 'audio') {
    return (voice + presentation) / 2;
  } else {
    const posture = a.postureAnalysis?.postureScore ? Math.round(a.postureAnalysis.postureScore) : voice;
    return (voice + presentation + posture) / 3;
  }
};

export default function DashboardPage() {
  const { user, token } = useAuthStore();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [stats, setStats] = useState({
    totalSessions: 0,
    averageScore: 0,
    bestScore: 0,
  });
  const [loading, setLoading] = useState(true);
  const [animated, setAnimated] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Helper to toggle a group's expanded state
  const toggleGroup = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = async (e: React.MouseEvent, item: GroupedItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete ' + (item.type === 'group' ? 'this session group?' : 'this session?'))) return;
    
    try {
      if (item.type === 'group') {
        await Promise.all(item.sessions.map(s => api.delete(`/sessions/${s._id}`)));
        setSessions(prev => prev.filter(s => !item.sessions.some(gs => gs._id === s._id)));
      } else {
        await api.delete(`/sessions/${item.data._id}`);
        setSessions(prev => prev.filter(s => s._id !== item.data._id));
      }
    } catch (err) {
      console.error('Failed to delete', err);
    }
  };

  useEffect(() => {
    if (!token) return;

    const fetchData = async () => {
      try {
        const [sessionsRes, statsRes] = await Promise.all([
          api.get('/sessions'),
          api.get('/sessions/stats'),
        ]);
        setSessions(sessionsRes.data.data || []);
        setStats({
          totalSessions: statsRes.data.data?.totalSessions || 0,
          averageScore: normalizeScoreTo100(statsRes.data.data?.averageScore || 0),
          bestScore: normalizeScoreTo100(statsRes.data.data?.bestScore || 0),
        });
      } catch (err) {
        console.error('Failed to fetch data', err);
      } finally {
        setLoading(false);
        // Trigger animations shortly after load
        setTimeout(() => setAnimated(true), 100);
      }
    };

    fetchData();
  }, [token]);

  // Group contiguous sessions that belong to the same "track"
  const groupedItems: GroupedItem[] = React.useMemo(() => {
    const items: GroupedItem[] = [];
    let currentGroup: Session[] = [];
    let currentBaseTitle = '';

    const getBaseTitle = (title?: string) => {
      if (!title) return '';
      const match = title.match(/^(.*) - Question \d+$/);
      return match ? match[1] : title;
    };

    sessions.forEach((session) => {
      const title = session.title || '';
      const isQuestion = title.includes('- Question');
      const baseTitle = getBaseTitle(title);

      if (isQuestion) {
        if (currentGroup.length > 0 && currentBaseTitle === baseTitle) {
          currentGroup.push(session);
        } else {
          if (currentGroup.length > 0) {
            items.push({
              type: 'group',
              id: `group-${currentGroup[0]._id}`,
              title: currentBaseTitle + ' Practice Session',
              mediaType: currentGroup[0].mediaType,
              createdAt: currentGroup[currentGroup.length - 1].createdAt,
              sessions: [...currentGroup],
              overallScore: currentGroup.reduce((acc, s) => acc + calculateOverallScore(s), 0) / currentGroup.length
            });
          }
          currentGroup = [session];
          currentBaseTitle = baseTitle;
        }
      } else {
        if (currentGroup.length > 0) {
          items.push({
            type: 'group',
            id: `group-${currentGroup[0]._id}`,
            title: currentBaseTitle + ' Practice Session',
            mediaType: currentGroup[0].mediaType,
            createdAt: currentGroup[currentGroup.length - 1].createdAt,
            sessions: [...currentGroup],
            overallScore: currentGroup.reduce((acc, s) => acc + calculateOverallScore(s), 0) / currentGroup.length
          });
          currentGroup = [];
          currentBaseTitle = '';
        }
        items.push({ type: 'session', data: session });
      }
    });

    if (currentGroup.length > 0) {
      items.push({
        type: 'group',
        id: `group-${currentGroup[0]._id}`,
        title: currentBaseTitle + ' Practice Session',
        mediaType: currentGroup[0].mediaType,
        createdAt: currentGroup[currentGroup.length - 1].createdAt,
        sessions: [...currentGroup],
        overallScore: currentGroup.reduce((acc, s) => acc + calculateOverallScore(s), 0) / currentGroup.length
      });
    }

    return items;
  }, [sessions]);

  if (!token) return null;

  return (
    <div className="flex h-screen bg-[#0A0812] text-white font-sans overflow-hidden">
      
      {/* Sidebar */}
      <aside className="w-[90px] border-r border-white/5 flex flex-col items-center py-8 bg-[#0B0914] z-20 flex-shrink-0">
        <div className="mb-12 hover:scale-110 transition-transform duration-300">
          <svg width="34" height="34" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="6" y="6" width="12" height="12" rx="3" fill="#A855F7" className="animate-pulse"/>
            <rect x="14" y="14" width="12" height="12" rx="3" fill="#8B5CF6"/>
            <rect x="6" y="14" width="8" height="8" rx="2" fill="#D8B4FE"/>
          </svg>
        </div>
        
        <nav className="flex flex-col gap-10 flex-1 w-full items-center mt-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1D1735] flex items-center justify-center text-purple-400 border border-purple-500/30 shadow-[0_0_25px_rgba(168,85,247,0.2)] cursor-pointer hover:scale-110 transition-transform">
            <Home size={26} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <Calendar size={24} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <Mic size={24} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <BarChart2 size={24} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <MessageSquare size={24} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <Star size={24} />
          </div>
          <div className="text-gray-500 hover:text-white hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] transition-all cursor-pointer">
            <Settings size={24} />
          </div>
        </nav>

        <div className="mt-auto mb-4 hover:scale-110 transition-transform">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 flex items-center justify-center p-[3px] cursor-pointer shadow-[0_0_20px_rgba(168,85,247,0.4)]">
            <div className="w-full h-full rounded-full bg-[#13111C] flex items-center justify-center text-lg font-bold text-white">
              {user?.fullName?.charAt(0) || 'U'}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative p-10 lg:px-16">
        {/* Subtle background glows */}
        <div className="absolute top-[-10%] right-[-5%] w-[800px] h-[800px] rounded-full bg-purple-600/10 blur-[150px] pointer-events-none animate-pulse-slow" />
        <div className="absolute bottom-[20%] left-[10%] w-[600px] h-[600px] rounded-full bg-cyan-600/10 blur-[150px] pointer-events-none animate-pulse-slow-delayed" />

        {/* Header */}
        <header className="flex justify-between items-center mb-12 relative z-10 animate-fade-in">
          <div>
            <h1 className="text-5xl font-bold mb-3 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">Dashboard</h1>
            <p className="text-gray-400 text-lg">Welcome back, <span className="text-white font-medium">{user?.fullName || 'User'}</span> 👋</p>
          </div>
          <Link href="/record" className="group flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-lg hover:from-purple-500 hover:to-indigo-500 transition-all shadow-[0_0_30px_rgba(168,85,247,0.4)] hover:shadow-[0_0_40px_rgba(168,85,247,0.6)] hover:-translate-y-1">
            <Plus size={24} className="group-hover:rotate-90 transition-transform duration-300" />
            New Session
          </Link>
        </header>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 relative z-10">
          {/* Total Sessions */}
          <div className="card-hover bg-[#13111C]/80 backdrop-blur-xl border border-white/5 hover:border-purple-500/30 rounded-3xl p-8 flex flex-col justify-between h-[180px] group transition-all duration-300">
            <span className="text-base font-semibold text-gray-400 uppercase tracking-wider group-hover:text-purple-400 transition-colors">Total Sessions</span>
            <div className="flex justify-between items-end">
              <div>
                <div className="text-7xl font-light leading-none mb-3 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                  {stats.totalSessions || 24}
                </div>
                <div className="text-sm text-gray-500 font-medium">
                  <span className="text-[#10b981] bg-[#10b981]/10 px-2 py-1 rounded-md mr-2">↑ 20%</span> from last month
                </div>
              </div>
              <div className="w-32 h-16">
                 <svg viewBox="0 0 100 40" className="w-full h-full overflow-visible">
                    <path 
                      d="M0,35 L15,25 L30,30 L45,15 L60,20 L80,5 L100,10" 
                      fill="none" 
                      stroke="url(#line-grad)" 
                      strokeWidth="3.5" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"
                      className="animate-draw-line"
                      style={{ strokeDasharray: 200, strokeDashoffset: animated ? 0 : 200 }}
                    />
                    <path 
                      d="M0,35 L15,25 L30,30 L45,15 L60,20 L80,5 L100,10 L100,40 L0,40 Z" 
                      fill="url(#line-fill)" 
                      className="animate-fade-in"
                      style={{ opacity: animated ? 1 : 0 }}
                    />
                    <defs>
                      <linearGradient id="line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#A855F7" />
                        <stop offset="100%" stopColor="#D8B4FE" />
                      </linearGradient>
                      <linearGradient id="line-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#A855F7" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                 </svg>
              </div>
            </div>
          </div>

          {/* Average Score */}
          <div className="card-hover bg-[#13111C]/80 backdrop-blur-xl border border-white/5 hover:border-cyan-500/30 rounded-3xl p-8 flex flex-col justify-between h-[180px] group transition-all duration-300">
            <span className="text-base font-semibold text-gray-400 uppercase tracking-wider group-hover:text-cyan-400 transition-colors">Average Score</span>
            <div className="flex justify-between items-end">
              <div>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-7xl font-light leading-none text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">{Math.round(stats.averageScore) || 82}</span>
                  <span className="text-xl text-gray-500 font-medium">/100</span>
                </div>
                <div className="text-sm text-gray-500 font-medium">
                  <span className="text-[#10b981] bg-[#10b981]/10 px-2 py-1 rounded-md mr-2">↑ 12%</span> from last month
                </div>
              </div>
              <div className="w-[72px] h-[72px] relative flex-shrink-0 group-hover:scale-110 transition-transform duration-500">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  <defs>
                    <linearGradient id="circle-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#A855F7" />
                      <stop offset="100%" stopColor="#06B6D4" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
                  <circle 
                    cx="50" cy="50" r="42" 
                    fill="none" 
                    stroke="url(#circle-grad)" 
                    strokeWidth="10" 
                    strokeLinecap="round" 
                    strokeDasharray="263.89" 
                    className="transition-all duration-1500 ease-out"
                    style={{ strokeDashoffset: animated ? 263.89 * (1 - (stats.averageScore || 82)/100) : 263.89 }} 
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Current Streak */}
          <div className="card-hover bg-[#13111C]/80 backdrop-blur-xl border border-white/5 hover:border-pink-500/30 rounded-3xl p-8 flex flex-col justify-between h-[180px] group transition-all duration-300">
            <span className="text-base font-semibold text-gray-400 uppercase tracking-wider group-hover:text-pink-400 transition-colors">Current Streak</span>
            <div className="flex justify-between items-end">
              <div>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-7xl font-light leading-none text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">7</span>
                  <span className="text-xl text-gray-500 font-medium">days</span>
                </div>
                <div className="text-sm text-gray-300 font-medium bg-gradient-to-r from-orange-500/20 to-pink-500/20 px-3 py-1.5 rounded-lg inline-flex items-center gap-2">
                  <span className="animate-bounce">🔥</span> Keep it up!
                </div>
              </div>
              <div className="w-28 h-16 flex items-end justify-between gap-[4px]">
                {[30, 45, 25, 60, 40, 75, 50, 85, 55, 90, 70, 100].map((h, i) => (
                  <div 
                    key={i} 
                    className="w-[4px] rounded-t-md bg-gradient-to-t from-purple-900/60 to-pink-500 transition-all duration-1000 ease-out origin-bottom" 
                    style={{ 
                      height: animated ? `${h}%` : '0%',
                      transitionDelay: `${i * 50}ms`
                    }} 
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="relative z-10 max-w-6xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-semibold text-white">Recent Sessions</h2>
            <Link href="#" className="text-purple-400 text-base hover:text-purple-300 font-semibold tracking-wide hover:underline underline-offset-4 transition-all">View all &rarr;</Link>
          </div>

          <div className="flex flex-col gap-5">
            {loading ? (
               <div className="text-center text-gray-400 py-12 text-lg animate-pulse">Loading amazing sessions...</div>
            ) : sessions.length === 0 ? (
               <div className="bg-[#13111C]/60 backdrop-blur-md border border-white/5 rounded-3xl p-16 flex flex-col items-center justify-center gap-6">
                  <div className="w-20 h-20 bg-purple-500/10 rounded-full flex items-center justify-center text-purple-400 mb-2">
                    <Activity size={40} />
                  </div>
                  <p className="text-gray-300 text-xl font-medium">No sessions yet. Let's change that!</p>
                  <Link href="/record" className="px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 text-white font-bold hover:shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:-translate-y-1 transition-all text-lg">
                    Start your first practice
                  </Link>
               </div>
            ) : (
              groupedItems.map((item, index) => {
                if (item.type === 'group') {
                  const isHigh = item.overallScore >= 80;
                  const isExpanded = expandedGroups.has(item.id);
                  return (
                    <div key={item.id} className="block group animate-slide-up" style={{ animationDelay: `${0.3 + index * 0.1}s`, animationFillMode: 'both' }}>
                      <div 
                        onClick={(e) => toggleGroup(e, item.id)}
                        className={`bg-[#13111C]/80 backdrop-blur-md border border-white/5 group-hover:border-purple-500/40 transition-all duration-300 rounded-2xl p-5 flex items-center gap-8 cursor-pointer ${isExpanded ? 'rounded-b-none border-b-0' : 'group-hover:-translate-y-1 group-hover:shadow-[0_10px_40px_-10px_rgba(168,85,247,0.3)]'}`}
                      >
                        <div className="w-[180px] h-[100px] rounded-xl overflow-hidden flex-shrink-0 relative border border-white/10 flex items-center justify-center bg-[#09080E]">
                          <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/60 to-purple-900/60 flex items-center justify-center overflow-hidden">
                             <div className="w-16 h-16 border border-purple-400/60 rounded-lg relative flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.5)]">
                                <Activity size={24} className="text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]" />
                             </div>
                             <div className="absolute top-2 right-3 flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded-md">
                                <span className="text-[10px] text-purple-400 font-bold">{item.sessions.length} Qs</span>
                             </div>
                          </div>
                        </div>

                        <div className="flex-1">
                          <h3 className="font-bold text-xl mb-2 text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-cyan-400 transition-all duration-300">
                             {item.title}
                          </h3>
                          <div className="text-sm text-gray-400 flex items-center gap-3 font-medium">
                            <span className="bg-white/5 px-3 py-1 rounded-md">{new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-600"></span>
                            <span className="text-gray-300 uppercase tracking-wider text-xs">Grouped Sessions</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="flex items-center">
                            <div className="w-[60px] h-[60px] relative flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                               <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full transform -rotate-90">
                                 <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                                 <circle 
                                   cx="50" cy="50" r="44" 
                                   fill="none" 
                                   stroke={isHigh ? 'url(#circle-grad)' : '#A855F7'} 
                                   strokeWidth="8" 
                                   strokeLinecap="round" 
                                   strokeDasharray="276.46" 
                                   className="transition-all duration-1000 ease-out delay-300"
                                   style={{ strokeDashoffset: animated ? 276.46 * (1 - item.overallScore/100) : 276.46 }} 
                                 />
                               </svg>
                               <span className="text-2xl font-bold text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">{Math.round(item.overallScore)}</span>
                            </div>
                            <span className="text-sm font-medium text-gray-500 ml-2">/100</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button 
                              onClick={(e) => handleDelete(e, item)}
                              className="p-3 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
                              title="Delete Group"
                            >
                               <X size={20} />
                            </button>
                            <button 
                              onClick={(e) => toggleGroup(e, item.id)}
                              className="p-3 text-gray-500 hover:text-white hover:bg-white/10 rounded-xl transition-all"
                            >
                               <span className="text-2xl font-light leading-none">{isExpanded ? '−' : '+'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Expanded sessions list */}
                      {isExpanded && (
                        <div className="bg-[#13111C]/40 border border-white/5 border-t-0 rounded-b-2xl p-4 flex flex-col gap-3 pt-2">
                          {item.sessions.slice().reverse().map((session, sIdx) => (
                            <Link href={`/dashboard/session/${session._id}`} key={session._id} className="block group/item">
                              <div className="bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl p-4 flex items-center gap-6 transition-colors">
                                <div className="w-[80px] h-[45px] rounded-lg overflow-hidden flex-shrink-0 relative bg-black/50 border border-white/10 flex items-center justify-center">
                                  {session.mediaType === 'video' ? <Play size={16} className="text-cyan-400" /> : <Mic size={16} className="text-purple-400" />}
                                </div>
                                <div className="flex-1">
                                  <h4 className="font-semibold text-gray-200 group-hover/item:text-white transition-colors">{session.title}</h4>
                                  <div className="text-xs text-gray-500 flex gap-2">
                                    <span>{new Date(session.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-bold text-lg text-white mr-2">{Math.round(calculateOverallScore(session))}</span>
                                  <button 
                                    onClick={(e) => handleDelete(e, { type: 'session', data: session })}
                                    className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                    title="Delete Session"
                                  >
                                    <X size={16} />
                                  </button>
                                  <ArrowRight size={16} className="text-gray-500 group-hover/item:text-purple-400 transition-colors group-hover/item:translate-x-1" />
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                const session = item.data;
                const sessionScore = Math.round(calculateOverallScore(session));
                const isHigh = sessionScore >= 80;
                
                return (
                  <Link href={`/dashboard/session/${session._id}`} key={session._id} className="block group animate-slide-up" style={{ animationDelay: `${0.3 + index * 0.1}s`, animationFillMode: 'both' }}>
                    <div className="bg-[#13111C]/80 backdrop-blur-md border border-white/5 group-hover:border-purple-500/40 group-hover:shadow-[0_10px_40px_-10px_rgba(168,85,247,0.3)] transition-all duration-300 rounded-2xl p-5 flex items-center gap-8 cursor-pointer group-hover:-translate-y-1">
                      
                      {/* Thumbnail - COMPLETELY REVAMPED AND ANIMATED */}
                      <div className="w-[180px] h-[100px] rounded-xl overflow-hidden flex-shrink-0 relative border border-white/10 flex items-center justify-center bg-[#09080E]">
                        {session.mediaType === 'video' ? (
                          <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/60 to-purple-900/60 flex items-center justify-center overflow-hidden">
                             {/* Animated grid background */}
                             <div className="absolute inset-0 opacity-40 bg-[linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:15px_15px] animate-pan-bg"></div>
                             
                             {/* AI face tracking box */}
                             <div className="w-16 h-16 border border-cyan-400/60 rounded-lg relative flex items-center justify-center animate-pulse-slow shadow-[0_0_15px_rgba(6,182,212,0.5)]">
                                <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-cyan-300"></div>
                                <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-cyan-300"></div>
                                <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-cyan-300"></div>
                                <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-cyan-300"></div>
                                <Play size={24} className="text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] ml-1 group-hover:scale-125 transition-transform duration-300" />
                             </div>
                             
                             {/* Recording dot */}
                             <div className="absolute top-2 right-3 flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded-md">
                                <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,1)] animate-ping-slow"></div>
                                <span className="text-[9px] text-red-400 uppercase tracking-widest font-bold">REC</span>
                             </div>
                          </div>
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-gray-900 to-black flex flex-col items-center justify-center p-3">
                             {/* Audio Waveform Animé */}
                             <div className="flex items-center gap-[4px] h-12 justify-center w-full">
                               {[...Array(24)].map((_, i) => (
                                 <div 
                                   key={i} 
                                   className="w-[3px] bg-gradient-to-t from-purple-600 via-fuchsia-500 to-cyan-400 rounded-full animate-wave shadow-[0_0_8px_rgba(168,85,247,0.6)]" 
                                   style={{ 
                                     animationDelay: `${i * 0.05}s`,
                                     height: `${Math.max(20, Math.sin(i) * 100)}%` 
                                   }} 
                                 />
                               ))}
                             </div>
                             <div className="absolute top-2 right-2">
                               <Mic size={14} className="text-purple-400/60" />
                             </div>
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1">
                        <h3 className="font-bold text-xl mb-2 text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-cyan-400 transition-all duration-300">
                           {session.title || (session.mediaType === 'video' ? 'Video Interview Practice' : 'Audio Interview Practice')}
                        </h3>
                        <div className="text-sm text-gray-400 flex items-center gap-3 font-medium">
                          <span className="bg-white/5 px-3 py-1 rounded-md">{new Date(session.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-600"></span>
                          <span className="text-gray-300 uppercase tracking-wider text-xs">{session.mediaType === 'video' ? 'Video' : 'Audio'}</span>
                        </div>
                      </div>

                      {/* Score */}
                      <div className="flex items-center gap-6">
                        <div className="flex items-center">
                          <div className="w-[60px] h-[60px] relative flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                             <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full transform -rotate-90">
                               <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                               <circle 
                                 cx="50" cy="50" r="44" 
                                 fill="none" 
                                 stroke={isHigh ? 'url(#circle-grad)' : '#A855F7'} 
                                 strokeWidth="8" 
                                 strokeLinecap="round" 
                                 strokeDasharray="276.46" 
                                 className="transition-all duration-1000 ease-out delay-300"
                                style={{ strokeDashoffset: animated ? 276.46 * (1 - sessionScore / 100) : 276.46 }} 
                               />
                             </svg>
                             <span className="text-2xl font-bold text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">{sessionScore}</span>
                          </div>
                          <span className="text-sm font-medium text-gray-500 ml-2">/100</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button 
                            onClick={(e) => handleDelete(e, { type: 'session', data: session })}
                            className="p-3 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
                            title="Delete Session"
                          >
                             <X size={20} />
                          </button>
                          <button className="p-3 text-gray-500 hover:text-white hover:bg-white/10 rounded-xl transition-all">
                             <MoreVertical size={24} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </main>

      <style jsx global>{`
        @keyframes draw-line {
          to { stroke-dashoffset: 0; }
        }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.05); }
        }
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); opacity: 0.5; }
          50% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes pan-bg {
          0% { background-position: 0 0; }
          100% { background-position: 30px 30px; }
        }
        @keyframes ping-slow {
          0% { transform: scale(1); opacity: 1; }
          75%, 100% { transform: scale(2); opacity: 0; }
        }
        
        .animate-draw-line {
          transition: stroke-dashoffset 2s ease-in-out;
        }
        .animate-fade-in {
          animation: fade-in 0.8s ease-out forwards;
        }
        .animate-slide-up {
          animation: slide-up 0.8s ease-out forwards;
          opacity: 0;
        }
        .animate-pulse-slow {
          animation: pulse-slow 4s ease-in-out infinite;
        }
        .animate-pulse-slow-delayed {
          animation: pulse-slow 4s ease-in-out infinite;
          animation-delay: 2s;
        }
        .animate-wave {
          animation: wave 1.2s ease-in-out infinite;
          transform-origin: bottom;
        }
        .animate-pan-bg {
          animation: pan-bg 4s linear infinite;
        }
        .animate-ping-slow {
          animation: ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .card-hover:hover {
          transform: translateY(-8px);
          box-shadow: 0 20px 40px -15px rgba(168, 85, 247, 0.3);
        }
      `}</style>
    </div>
  );
}
