import mongoose from 'mongoose';
interface IAnalysisResult {
    overallScore: number;
    voiceScore: number;
    videoScore?: number;
    speakingPace: 'slow' | 'normal' | 'fast';
    hesitations: number;
    eyeContact?: 'poor' | 'average' | 'good' | 'excellent';
    confidence: number;
    feedback: string[];
}
export interface ISession {
    _id?: string;
    userId: string;
    title: string;
    description?: string;
    mediaType: 'audio' | 'video';
    mediaPath: string;
    mediaUrl?: string;
    duration: number;
    analysisResult: IAnalysisResult;
    status: 'processing' | 'completed' | 'failed';
    createdAt?: Date;
    updatedAt?: Date;
}
declare const _default: mongoose.Model<ISession, {}, {}, {}, mongoose.Document<unknown, {}, ISession> & ISession & Required<{
    _id: string;
}>, any>;
export default _default;
//# sourceMappingURL=Session.d.ts.map