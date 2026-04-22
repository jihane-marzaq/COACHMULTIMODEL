export interface AudioAnalysisResult {
    transcription: string;
    analysis: string;
    source: 'cloud';
}
export declare const analyzeAudio: (audioFilePath: string) => Promise<AudioAnalysisResult>;
//# sourceMappingURL=audioService.d.ts.map