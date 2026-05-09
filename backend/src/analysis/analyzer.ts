import path from 'path';
import { analyzeAudio } from './audioAnalysis';
import { analyzeVideoPosture, PostureResult } from './videoAnalysis';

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
  segments?: { start: number; end: number; label: string }[];
}

export const performAnalysis = async (
  input: AnalysisInput
): Promise<AnalysisOutput> => {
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
      segments: audio.segments,
    };
  }

  // =========================
  // VIDEO — appel FastAPI réel
  // =========================
  const audio = await analyzeAudio(mediaPath, duration);

  let postureAnalysis = undefined;
  let videoScore: number | undefined = undefined;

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
  } catch (err) {
    console.error('Posture analysis failed (no fallback score):', err);
  }

  const overallScore = typeof videoScore === 'number'
    ? Math.round((audio.voiceScore + videoScore) / 2)
    : Math.round(audio.voiceScore);

  return {
    overallScore,
    voiceScore: audio.voiceScore,
    ...(typeof videoScore === 'number' ? { videoScore } : {}),
    speakingPace: audio.speakingPace,
    hesitations: audio.hesitationCount,
    confidence: audio.confidence,
    feedback: [...audio.feedback, postureAnalysis?.feedback || ''].filter(Boolean).slice(0, 5),
    postureAnalysis,
  };
};
