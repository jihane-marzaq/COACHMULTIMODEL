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
  duration: number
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
  });

  await session.save();
  return session;
};

export const getUserSessions = async (userId: string): Promise<ISession[]> => {
  ensureDatabaseReady();
  const sessions = await Session.find({ userId }).sort({ createdAt: -1 });
  return sessions;
};

export const getSessionById = async (sessionId: string, userId: string): Promise<ISession> => {
  ensureDatabaseReady();
  const session = await Session.findOne({ _id: sessionId, userId });
  if (!session) {
    throw new Error('Session not found');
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
  const sessions = await Session.find({ userId });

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
