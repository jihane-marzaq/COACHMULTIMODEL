export interface PostureResult {
    frames_analyzed: number;
    dominant_posture: string;
    dominant_label: string;
    avg_posture_score: number;
    avg_confidence: number;
    avg_probabilities: {
        bonne_posture: number;
        epaules_levees: number;
        dos_voute: number;
        tete_baissee: number;
        bras_croises: number;
    };
    feedback: string;
}
export declare const analyzeVideoPosture: (videoPath: string) => Promise<PostureResult>;
//# sourceMappingURL=videoAnalysis.d.ts.map