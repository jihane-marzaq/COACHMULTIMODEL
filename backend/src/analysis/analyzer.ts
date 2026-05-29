import path from 'path';
import { analyzeAudio } from './audioAnalysis';
import { analyzeVideoPosture, PostureResult } from './videoAnalysis';
import { analyzePresentationText, PresentationAnalysis } from '../services/presentationAnalysisService';

export interface AnalysisInput {
  mediaType: 'audio' | 'video';
  mediaPath: string;
  duration: number;
  title?: string;
  description?: string;
  precomputedPostureAnalysis?: {
    postureScore: number;
    dominantPosture: string;
    confidence: number;
    feedback: string;
    framesAnalyzed: number;
    probabilities: PostureResult['avg_probabilities'];
  } | null;
}

export interface AnalysisOutput {
  overallScore: number;
  voiceScore: number;
  videoScore?: number;
  speakingPace: 'slow' | 'normal' | 'fast';
  hesitations: number;
  eyeContact?: 'poor' | 'average' | 'good' | 'excellent';
  confidence: number;
  clarity?: number;
  feedback: string[];
  transcript?: string;
  presentationAnalysis?: PresentationAnalysis;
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
  const { mediaType, mediaPath, duration, title, description, precomputedPostureAnalysis } = input;
  const sessionContext = `${title || ''} ${description || ''}`.toLowerCase();
  const keepFullTranscript = sessionContext.includes('oral presentation');

  // =========================
  // AUDIO ONLY
  // =========================
  if (mediaType === 'audio') {
    const audio = await analyzeAudio(mediaPath, duration, { keepFullTranscript });
    const presentationAnalysis = await analyzePresentationText(audio.transcript);

    // Calculate overall score: average of voice score and presentation score
    const presentationScore = presentationAnalysis.status === 'completed' ? presentationAnalysis.score : audio.voiceScore;
    const overallScore = Number(((audio.voiceScore + presentationScore) / 2).toFixed(2));

    return {
      overallScore,
      voiceScore: audio.voiceScore,
      speakingPace: audio.speakingPace,
      hesitations: audio.hesitationCount,
      confidence: audio.confidence,
      clarity: audio.clarity,
      feedback: audio.feedback,
      transcript: audio.transcript,
      presentationAnalysis,
      segments: audio.segments,
    };
  }

  // =========================
  // VIDEO — appel FastAPI réel
  // =========================
  const audio = await analyzeAudio(mediaPath, duration, { keepFullTranscript });
  const presentationAnalysis = await analyzePresentationText(audio.transcript);

  let postureAnalysis = precomputedPostureAnalysis ?? undefined;
  let videoScore: number | undefined = undefined;

  if (!postureAnalysis) {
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
    } catch (err) {
      console.error('Posture analysis failed (no fallback score):', err);
    }
  }
  if (postureAnalysis) {
    videoScore = Math.round(postureAnalysis.postureScore / 10);
  }

  // Calculate overall score: average of voice, presentation, and video (if available)
  const presentationScore = presentationAnalysis.status === 'completed' ? presentationAnalysis.score : audio.voiceScore;
  const scoresToAverage = [audio.voiceScore, presentationScore];
  
  if (typeof videoScore === 'number') {
    scoresToAverage.push(videoScore);
  }

  const overallScore = Number((scoresToAverage.reduce((a, b) => a + b, 0) / scoresToAverage.length).toFixed(2));

  return {
    overallScore,
    voiceScore: audio.voiceScore,
    ...(typeof videoScore === 'number' ? { videoScore } : {}),
    speakingPace: audio.speakingPace,
    hesitations: audio.hesitationCount,
    confidence: audio.confidence,
    clarity: audio.clarity,
    feedback: [...audio.feedback, postureAnalysis?.feedback || ''].filter(Boolean).slice(0, 5),
    transcript: audio.transcript,
    presentationAnalysis,
    postureAnalysis,
    segments: audio.segments,
  };
};
