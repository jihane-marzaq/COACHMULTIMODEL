import path from 'path';
import { analyzeAudio } from './audioAnalysis';
import { analyzeVideoPosture } from './videoAnalysis';
export const performAnalysis = async (input) => {
    const { mediaType, mediaPath, duration } = input;
    // =========================
    // AUDIO ONLY
    // =========================
    if (mediaType === 'audio') {
        const audio = await analyzeAudio(mediaPath, duration);
        return {
            overallScore: audio.voiceScore,
            voiceScore: audio.voiceScore,
            speakingPace: audio.speakingPace,
            hesitations: audio.hesitationCount,
            confidence: audio.confidence,
            feedback: audio.feedback,
        };
    }
    // =========================
    // VIDEO — appel FastAPI réel
    // =========================
    const audio = await analyzeAudio(mediaPath, duration);
    let postureAnalysis = undefined;
    let videoScore = 7;
    try {
        const fullVideoPath = path.join(process.cwd(), 'uploads', mediaPath);
        const posture = await analyzeVideoPosture(fullVideoPath);
        postureAnalysis = {
            postureScore: posture.avg_posture_score,
            dominantPosture: posture.dominant_label,
            confidence: Math.round(posture.avg_confidence * 100),
            feedback: posture.feedback,
            framesAnalyzed: posture.frames_analyzed,
            probabilities: posture.avg_probabilities,
        };
        videoScore = Math.round(posture.avg_posture_score / 10);
    }
    catch (err) {
        console.error('Posture analysis failed (using default):', err);
    }
    const overallScore = Math.round((audio.voiceScore + videoScore) / 2);
    return {
        overallScore,
        voiceScore: audio.voiceScore,
        videoScore,
        speakingPace: audio.speakingPace,
        hesitations: audio.hesitationCount,
        confidence: audio.confidence,
        feedback: [...audio.feedback, postureAnalysis?.feedback || ''].filter(Boolean).slice(0, 5),
        postureAnalysis,
    };
};
//# sourceMappingURL=analyzer.js.map