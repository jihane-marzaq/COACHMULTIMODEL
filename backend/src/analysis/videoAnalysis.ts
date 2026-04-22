// Simulated Video Analysis
// This module simulates AI-powered video analysis
// Ready to be replaced with actual AI/ML models

export interface VideoAnalysisResult {
  videoScore: number;
  eyeContact: 'poor' | 'average' | 'good' | 'excellent';
  posture: 'poor' | 'average' | 'good' | 'excellent';
  facialExpression: 'neutral' | 'positive' | 'negative';
  gestures: number;
  feedback: string[];
}

export const analyzeVideo = async (videoPath: string, duration: number): Promise<VideoAnalysisResult> => {
  // Simulate processing delay 
  await new Promise(resolve => setTimeout(resolve, 800));

  // Simulate random but realistic results
  const videoScore = Math.floor(Math.random() * 3) + 6; // 6-9
  
  const eyeContactRandom = Math.random();
  let eyeContact: 'poor' | 'average' | 'good' | 'excellent';
  if (eyeContactRandom < 0.15) eyeContact = 'poor';
  else if (eyeContactRandom < 0.35) eyeContact = 'average';
  else if (eyeContactRandom < 0.70) eyeContact = 'good';
  else eyeContact = 'excellent';

  const postureRandom = Math.random();
  let posture: 'poor' | 'average' | 'good' | 'excellent';
  if (postureRandom < 0.10) posture = 'poor';
  else if (postureRandom < 0.30) posture = 'average';
  else if (postureRandom < 0.70) posture = 'good';
  else posture = 'excellent';

  const expressions = ['neutral', 'positive', 'negative'] as const;
  const facialExpression = expressions[Math.floor(Math.random() * expressions.length)];

  const gestures = Math.floor(Math.random() * 15) + 2; // 2-17

  const feedback: string[] = [];

  // Generate contextual feedback
  if (eyeContact === 'poor') {
    feedback.push('Try to maintain better eye contact with the camera. It shows confidence and engagement.');
  } else if (eyeContact === 'excellent') {
    feedback.push('Excellent eye contact! You appear confident and engaged.');
  } else if (eyeContact === 'good') {
    feedback.push('Good eye contact. Try to maintain it more consistently throughout the interview.');
  }

  if (posture === 'poor') {
    feedback.push('Your posture needs improvement. Sit up straight and lean slightly forward to show interest.');
  } else if (posture === 'excellent') {
    feedback.push('Excellent posture! You appear professional and confident.');
  }

  if (gestures > 12) {
    feedback.push('You use many hand gestures. While this shows energy, try to be more controlled.');
  } else if (gestures < 3) {
    feedback.push('Consider using more hand gestures to emphasize key points and show enthusiasm.');
  } else {
    feedback.push('Good use of hand gestures to emphasize your points.');
  }

  if (facialExpression === 'positive') {
    feedback.push('Great facial expressions! You appear friendly and engaged.');
  } else if (facialExpression === 'neutral') {
    feedback.push('Try to show more emotion and positive facial expressions.');
  }

  return {
    videoScore,
    eyeContact,
    posture,
    facialExpression,
    gestures,
    feedback,
  };
};
