import Session, { type ISession } from '../models/Session';
import { performAnalysis } from '../analysis/analyzer';
import mongoose from 'mongoose';

interface StatsResponse {
  totalSessions: number;
  averageScore: string | number;
  bestScore: number;
  recentSessions: ISession[];
}

const ensureDatabaseReady = () => {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('MongoDB is not connected. Start MongoDB and restart the backend.');
  }
};

export const createSession = async (
  userId: string,
  title: string,
  description: string,
  mediaType: 'audio' | 'video',
  mediaPath: string,
  duration: number,
  parentSessionId?: string
): Promise<ISession> => {
  ensureDatabaseReady();

  // Perform analysis
  const analysisResult = await performAnalysis({
    mediaType,
    mediaPath,
    duration,
  });

  const session = new Session({
    userId,
    title,
    description,
    mediaType,
    mediaPath,
    mediaUrl: `/uploads/${mediaPath.split('/').pop()}`,
    duration,
    analysisResult,
    status: 'completed',
    parentSessionId: parentSessionId || null,
    subSessions: [],
    isParent: false,
  });

  await session.save();
  return session;
};

export const createParentSession = async (
  userId: string,
  title: string,
  description: string,
  mediaType: 'audio' | 'video'
): Promise<ISession> => {
  ensureDatabaseReady();

  // Create a dummy analysis result for parent session
  const analysisResult = {
    overallScore: 0,
    voiceScore: 0,
    speakingPace: 'normal' as const,
    hesitations: 0,
    confidence: 0,
    feedback: [],
  };

  const session = new Session({
    userId,
    title,
    description,
    mediaType,
    mediaPath: 'none',
    duration: 0,
    analysisResult,
    status: 'processing',
    parentSessionId: null,
    subSessions: [],
    isParent: true,
  });

  await session.save();
  return session;
};

export const addSubSession = async (
  parentSessionId: string,
  subSessionId: string,
  userId: string
): Promise<ISession | null> => {
  ensureDatabaseReady();

  const session = await Session.findOneAndUpdate(
    { _id: parentSessionId, userId, isParent: true },
    { $push: { subSessions: subSessionId } },
    { new: true }
  );

  if (!session) {
    throw new Error('Parent session not found');
  }

  // Recalculate parent overall score
  if (session.subSessions && session.subSessions.length > 0) {
    const subs = await Session.find({ _id: { $in: session.subSessions } });
    if (subs.length > 0) {
      const totalScore = subs.reduce((sum, s) => sum + (s.analysisResult?.overallScore || 0), 0);
      const avgScore = totalScore / subs.length;

      session.analysisResult.overallScore = avgScore;
      session.status = 'completed';
      await session.save();
    }
  }

  return session as unknown as ISession;
};

export const getUserSessions = async (userId: string): Promise<ISession[]> => {
  ensureDatabaseReady();
  // Return only parent sessions
  const sessions = await Session.find({ userId, isParent: true }).sort({ createdAt: -1 });
  return sessions;
};

export const getSessionById = async (sessionId: string, userId: string): Promise<any> => {
  ensureDatabaseReady();
  const session = await Session.findOne({ _id: sessionId, userId });
  if (!session) {
    throw new Error('Session not found');
  }

  // If this is a parent session, load all subsessions
  if (session.isParent && session.subSessions && session.subSessions.length > 0) {
    const subSessions = await Session.find({
      _id: { $in: session.subSessions },
      userId,
      isParent: false,
    }).sort({ createdAt: 1 });

    return {
      ...session.toObject(),
      subSessions: subSessions,
    };
  }

  return session;
};

export const deleteSession = async (sessionId: string, userId: string): Promise<ISession | null> => {
  ensureDatabaseReady();
  const session = await Session.findOneAndDelete({ _id: sessionId, userId }, { returnDocument: 'before' });
  if (!session) {
    throw new Error('Session not found');
  }
  return session as unknown as ISession;
};

export const getSessionStats = async (userId: string): Promise<StatsResponse> => {
  ensureDatabaseReady();
  // Count only parent sessions for stats
  const sessions = await Session.find({ userId, isParent: true });

  const stats: StatsResponse = {
    totalSessions: sessions.length,
    averageScore: sessions.length === 0 ? 0 : 
      (sessions.reduce((sum, s) => sum + s.analysisResult.overallScore, 0) / sessions.length).toFixed(1),
    bestScore: sessions.length === 0 ? 0 : 
      Math.max(...sessions.map(s => s.analysisResult.overallScore)),
    recentSessions: sessions.slice(0, 5),
  };

  return stats;
};
