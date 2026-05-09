import FormData from 'form-data';
import fs from 'fs';
import fetch from 'node-fetch';

const FASTAPI_URL = process.env.FASTAPI_URL || 'https://repossess-putdown-desecrate.ngrok-free.dev';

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

export const analyzeVideoPosture = async (videoPath: string): Promise<PostureResult> => {
  const form = new FormData();
  form.append('file', fs.createReadStream(videoPath), {
    filename: 'recording.webm',
    contentType: 'video/webm',
  });

  const response = await fetch(`${FASTAPI_URL}/predict/video`, {
    method: 'POST',
    body: form as any,
    headers: {
      ...form.getHeaders(),
      'ngrok-skip-browser-warning': 'true',
    },
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`FastAPI error ${response.status}: ${err}`);
  }

  return response.json() as Promise<PostureResult>;
};