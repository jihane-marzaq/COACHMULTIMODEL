type SpeakingPace = 'slow' | 'normal' | 'fast';
export declare const analyzeAudio: (mediaPath: string, duration: number) => Promise<{
    transcript: string;
    hesitations: number;
    voiceScore: number;
    speakingPace: SpeakingPace;
    hesitationCount: number;
    confidence: number;
    clarity: number;
    feedback: string[];
    analysisType: "ollama" | "fallback";
}>;
export {};
//# sourceMappingURL=audioAnalysis-ollama.d.ts.map