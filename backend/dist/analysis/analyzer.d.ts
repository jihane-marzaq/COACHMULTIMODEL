import { PostureResult } from './videoAnalysis';
export interface AnalysisInput {
    mediaType: 'audio' | 'video';
    mediaPath: string;
    duration: number;
}
export interface AnalysisOutput {
    overallScore: number;
    voiceScore: number;
    videoScore?: number;
    speakingPace: 'slow' | 'normal' | 'fast';
    hesitations: number;
    eyeContact?: 'poor' | 'average' | 'good' | 'excellent';
    confidence: number;
    feedback: string[];
    postureAnalysis?: {
        postureScore: number;
        dominantPosture: string;
        confidence: number;
        feedback: string;
        framesAnalyzed: number;
        probabilities: PostureResult['avg_probabilities'];
    };
}
export declare const performAnalysis: (input: AnalysisInput) => Promise<AnalysisOutput>;
//# sourceMappingURL=analyzer.d.ts.map