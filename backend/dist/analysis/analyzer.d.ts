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
}
export declare const performAnalysis: (input: AnalysisInput) => Promise<AnalysisOutput>;
//# sourceMappingURL=analyzer.d.ts.map