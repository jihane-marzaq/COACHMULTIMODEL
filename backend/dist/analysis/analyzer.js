import { analyzeAudio } from './audioAnalysis';
import { analyzeVideo } from './videoAnalysis';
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
            feedback: audio.feedback
        };
    }
    // =========================
    // VIDEO
    // =========================
    const audio = await analyzeAudio(mediaPath, duration);
    const video = await analyzeVideo(mediaPath, duration);
    const videoScore = video.videoScore ?? 7;
    const postureScore = video.posture === 'excellent' ? 9 : 7;
    const overallScore = (audio.voiceScore + videoScore + postureScore) / 3;
    return {
        overallScore,
        voiceScore: audio.voiceScore,
        videoScore,
        speakingPace: audio.speakingPace,
        hesitations: audio.hesitationCount,
        eyeContact: video.eyeContact,
        confidence: audio.confidence,
        feedback: [...audio.feedback, ...video.feedback].slice(0, 5)
    };
};
//# sourceMappingURL=analyzer.js.map