import Session from '../models/Session';
import { performAnalysis } from '../analysis/analyzer';
import mongoose from 'mongoose';
const ensureDatabaseReady = () => {
    if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB is not connected. Start MongoDB and restart the backend.');
    }
};
export const createSession = async (userId, title, description, mediaType, mediaPath, duration) => {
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
export const getUserSessions = async (userId) => {
    ensureDatabaseReady();
    const sessions = await Session.find({ userId }).sort({ createdAt: -1 });
    return sessions;
};
export const getSessionById = async (sessionId, userId) => {
    ensureDatabaseReady();
    const session = await Session.findOne({ _id: sessionId, userId });
    if (!session) {
        throw new Error('Session not found');
    }
    return session;
};
export const deleteSession = async (sessionId, userId) => {
    ensureDatabaseReady();
    const session = await Session.findOneAndDelete({ _id: sessionId, userId }, { returnDocument: 'before' });
    if (!session) {
        throw new Error('Session not found');
    }
    return session;
};
export const getSessionStats = async (userId) => {
    ensureDatabaseReady();
    const sessions = await Session.find({ userId });
    const stats = {
        totalSessions: sessions.length,
        averageScore: sessions.length === 0 ? 0 :
            (sessions.reduce((sum, s) => sum + s.analysisResult.overallScore, 0) / sessions.length).toFixed(1),
        bestScore: sessions.length === 0 ? 0 :
            Math.max(...sessions.map(s => s.analysisResult.overallScore)),
        recentSessions: sessions.slice(0, 5),
    };
    return stats;
};
//# sourceMappingURL=sessionService.js.map