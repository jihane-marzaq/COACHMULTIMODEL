export interface VideoAnalysisResult {
    videoScore: number;
    eyeContact: 'poor' | 'average' | 'good' | 'excellent';
    posture: 'poor' | 'average' | 'good' | 'excellent';
    facialExpression: 'neutral' | 'positive' | 'negative';
    gestures: number;
    feedback: string[];
}
export declare const analyzeVideo: (videoPath: string, duration: number) => Promise<VideoAnalysisResult>;
//# sourceMappingURL=videoAnalysis.d.ts.map