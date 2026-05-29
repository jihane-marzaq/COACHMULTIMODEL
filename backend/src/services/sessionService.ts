import Session, { type ISession } from '../models/Session';
import { performAnalysis } from '../analysis/analyzer';
import mongoose from 'mongoose';
import { analyzePresentationText } from './presentationAnalysisService';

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
  parentSessionId?: string,
  precomputedPostureAnalysis?: {
    postureScore: number;
    dominantPosture: string;
    confidence: number;
    feedback: string;
    framesAnalyzed: number;
    probabilities: {
      bonne_posture: number;
      epaules_levees: number;
      dos_voute: number;
      tete_baissee: number;
      bras_croises: number;
    };
  } | null
): Promise<ISession> => {
  ensureDatabaseReady();

  // Perform analysis
  const analysisResult = await performAnalysis({
    mediaType,
    mediaPath,
    duration,
    title,
    description,
    precomputedPostureAnalysis: mediaType === 'video' ? (precomputedPostureAnalysis ?? null) : undefined,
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
    
    // Only calculate and save if there are valid subsessions with score > 0
    const validSubs = subs.filter(s => {
      const a = s.analysisResult;
      const voice = a.voiceScore || 0;
      const presentation = a.presentationAnalysis?.status === 'completed' 
        ? a.presentationAnalysis.score 
        : voice;
      
      const score = s.mediaType === 'audio' 
        ? (voice + presentation) / 2
        : (voice + presentation + (a.postureAnalysis?.postureScore ? (a.postureAnalysis.postureScore / 10) : voice)) / 3;
      
      return score > 0;
    });

    if (validSubs.length > 0) {
      const totalScore = validSubs.reduce((sum, s) => {
        const a = s.analysisResult;
        const voice = a.voiceScore || 0;
        const presentation = a.presentationAnalysis?.status === 'completed' 
          ? a.presentationAnalysis.score 
          : voice;
        
        if (s.mediaType === 'audio') {
          return sum + (voice + presentation) / 2;
        } else {
          const posture = a.postureAnalysis?.postureScore ? (a.postureAnalysis.postureScore / 10) : voice;
          return sum + (voice + presentation + posture) / 3;
        }
      }, 0);
      const avgScore = totalScore / validSubs.length;

      session.analysisResult.overallScore = Number(avgScore.toFixed(2));
      session.status = 'completed';
      await session.save();
    } else {
      // If no valid subsessions, keep it in processing
      session.status = 'processing';
      session.analysisResult.overallScore = 0;
      await session.save();
    }
  } else if (session.isParent) {
    // If it's a parent but has no subsessions, keep it in processing status
    session.status = 'processing';
    await session.save();
  }

  return session as unknown as ISession;
};

export const retrySessionPresentationAnalysis = async (
  sessionId: string,
  userId: string
): Promise<ISession> => {
  ensureDatabaseReady();

  const session = await Session.findOne({ _id: sessionId, userId, isParent: false });

  if (!session) {
    throw new Error('Session not found');
  }

  const transcript = session.analysisResult?.transcript || '';
  if (!transcript.trim()) {
    throw new Error('Transcript not available for this session.');
  }

  const presentationAnalysis = await analyzePresentationText(transcript);
  session.analysisResult.presentationAnalysis = presentationAnalysis;

  // Recalculate overall score with the new presentation score
  const voiceScore = session.analysisResult.voiceScore || 0;
  const videoScore = session.analysisResult.videoScore;
  const presentationScore = presentationAnalysis.status === 'completed' ? presentationAnalysis.score : voiceScore;

  const scoresToAverage = [voiceScore, presentationScore];
  if (typeof videoScore === 'number') {
    scoresToAverage.push(videoScore);
  }

  const newOverallScore = Number((scoresToAverage.reduce((a, b) => a + b, 0) / scoresToAverage.length).toFixed(2));
  session.analysisResult.overallScore = newOverallScore;

  await session.save();

  return session as unknown as ISession;
};

export const getUserSessions = async (userId: string): Promise<ISession[]> => {
  ensureDatabaseReady();
  // Return all top-level sessions (both individual sessions and parent sessions)
  const sessions = await Session.find({ 
    userId, 
    parentSessionId: { $in: [null, undefined] } 
  }).sort({ createdAt: -1 });
  
  // Recalculate scores for sessions to ensure consistency
  const sessionsWithScores = await Promise.all(sessions.map(async (session) => {
    // If it's a parent session with subsessions, calculate average
    if (session.isParent && session.subSessions && session.subSessions.length > 0) {
      const subs = await Session.find({ _id: { $in: session.subSessions } });
      
      // Filter out subsessions that have 0 score or are invalid
      const validSubs = subs.filter(s => {
        const a = s.analysisResult;
        const voice = a.voiceScore || 0;
        const presentation = a.presentationAnalysis?.status === 'completed' 
          ? a.presentationAnalysis.score 
          : voice;
        
        const score = s.mediaType === 'audio' 
          ? (voice + presentation) / 2
          : (voice + presentation + (a.postureAnalysis?.postureScore ? (a.postureAnalysis.postureScore / 10) : voice)) / 3;
        
        return score > 0;
      });

      if (validSubs.length === 0) {
        session.analysisResult.overallScore = 0;
        return session;
      }

      const totalScore = validSubs.reduce((sum, s) => {
        const a = s.analysisResult;
        const voice = a.voiceScore || 0;
        const presentation = a.presentationAnalysis?.status === 'completed' 
          ? a.presentationAnalysis.score 
          : voice;
        
        if (s.mediaType === 'audio') {
          return sum + (voice + presentation) / 2;
        } else {
          const posture = a.postureAnalysis?.postureScore ? (a.postureAnalysis.postureScore / 10) : voice;
          return sum + (voice + presentation + posture) / 3;
        }
      }, 0);
      const avgScore = totalScore / validSubs.length;
      session.analysisResult.overallScore = Number(avgScore.toFixed(2));
    } else if (!session.isParent) {
      // For individual sessions, ensure the overallScore is up to date with the latest formula
      const a = session.analysisResult;
      const voice = a.voiceScore || 0;
      const presentation = a.presentationAnalysis?.status === 'completed' 
        ? a.presentationAnalysis.score 
        : voice;

      if (session.mediaType === 'audio') {
        session.analysisResult.overallScore = Number(((voice + presentation) / 2).toFixed(2));
      } else {
        const posture = a.postureAnalysis?.postureScore ? (a.postureAnalysis.postureScore / 10) : voice;
        session.analysisResult.overallScore = Number(((voice + presentation + posture) / 3).toFixed(2));
      }
      
      // Force the score to be at least the stored overallScore if that was higher
      if (session.analysisResult.overallScore === 0 && a.overallScore > 0) {
        session.analysisResult.overallScore = a.overallScore;
      }
    }
    return session;
  }));

  // Filter out sessions that have a score of 0 or are incomplete (failed status or empty parent)
  const filteredSessions = sessionsWithScores.filter(session => {
    const score = session.analysisResult.overallScore;
    const isCompleted = session.status === 'completed';
    const hasSubsessionsIfParent = !session.isParent || (session.subSessions && session.subSessions.length > 0);
    
    return score > 0 && isCompleted && hasSubsessionsIfParent;
  });

  return filteredSessions as unknown as ISession[];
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
