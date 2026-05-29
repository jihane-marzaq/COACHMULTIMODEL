import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import FormData from 'form-data';

const execAsync = promisify(exec);

type SpeakingPace = 'slow' | 'normal' | 'fast';

interface AudioAnalysisResult {
  voiceScore: number;
  speakingPace: SpeakingPace;
  hesitationCount: number;
  confidence: number;
  clarity: number;
  feedback: string[];
  segments?: { start: number; end: number; label: string }[];
  analysisType: 'ollama' | 'fallback';
}

interface AnalyzeAudioOptions {
  keepFullTranscript?: boolean;
}

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_MODEL = process.env.GROQ_AUDIO_MODEL || 'llama-3.1-8b-instant';

const WHISPER_CLI =
  process.env.WHISPER_CLI ||
  'C:\\Users\\lenovo\\Desktop\\ensa\\mini_proj2\\whisper.cpp\\build\\bin\\whisper-cli.exe';

const WHISPER_MODEL =
  process.env.WHISPER_MODEL ||
  'C:\\Users\\lenovo\\Desktop\\ensa\\mini_proj2\\whisper.cpp\\models\\ggml-small.bin';

const WHISPER_LANG = (process.env.WHISPER_LANG || 'auto').toLowerCase();

const FFMPEG_PATH = process.env.FFMPEG_PATH || 'C:\\ffmpeg\\bin\\ffmpeg.exe';

const readNumberEnv = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

const OLLAMA_TIMEOUT_MS = readNumberEnv('OLLAMA_TIMEOUT_MS', 3500);
const OLLAMA_HEALTH_TIMEOUT_MS = readNumberEnv('OLLAMA_HEALTH_TIMEOUT_MS', 1200);
const OLLAMA_HEALTH_TTL_MS = readNumberEnv('OLLAMA_HEALTH_TTL_MS', 10000);
const WHISPER_TIMEOUT_MS = readNumberEnv('WHISPER_TIMEOUT_MS', 45000);
const FFMPEG_TIMEOUT_MS = readNumberEnv('FFMPEG_TIMEOUT_MS', 20000);
const OLLAMA_NUM_THREAD = readNumberEnv('OLLAMA_NUM_THREAD', 2);
const OLLAMA_NUM_PREDICT = readNumberEnv('OLLAMA_AUDIO_NUM_PREDICT', 120);
const MAX_TRANSCRIPT_WORDS = readNumberEnv('MAX_AUDIO_TRANSCRIPT_WORDS', 160);
const MAX_TRANSCRIPT_CHARS = readNumberEnv('MAX_AUDIO_TRANSCRIPT_CHARS', 900);
const TERMINAL_TYPEWRITER_DELAY_MS = readNumberEnv('TERMINAL_TYPEWRITER_DELAY_MS', 2);
const TERMINAL_TRANSCRIPT_PREVIEW_CHARS = readNumberEnv('TERMINAL_TRANSCRIPT_PREVIEW_CHARS', 260);
const TERMINAL_SHOWCASE_ENABLED = (process.env.TERMINAL_SHOWCASE_ENABLED ?? 'true') !== 'false';

let ollamaHealthCache = {
  checkedAt: 0,
  available: false,
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const normalizeWhitespace = (value: string): string =>
  value.replace(/\s+/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();

const countWords = (value: string): number =>
  normalizeWhitespace(value)
    .split(' ')
    .filter(Boolean).length;

const toAbsoluteMediaPath = (mediaPath: string): string =>
  path.isAbsolute(mediaPath) ? mediaPath : path.join(process.cwd(), 'uploads', mediaPath);

const shouldConvertToWav = (extension: string): boolean =>
  ['.webm', '.mp4', '.mkv', '.m4a', '.mov'].includes(extension);

const isFileAvailable = (filePath: string): boolean => {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const typewriterWrite = async (text: string): Promise<void> => {
  for (const char of text) {
    process.stdout.write(char);
    if (TERMINAL_TYPEWRITER_DELAY_MS > 0) {
      await sleep(TERMINAL_TYPEWRITER_DELAY_MS);
    }
  }
};

const renderTranscriptShowcase = async (transcript: string): Promise<void> => {
  if (!TERMINAL_SHOWCASE_ENABLED || !transcript) {
    return;
  }

  const preview =
    transcript.length > TERMINAL_TRANSCRIPT_PREVIEW_CHARS
      ? `${transcript.slice(0, TERMINAL_TRANSCRIPT_PREVIEW_CHARS).trim()}...`
      : transcript;

  process.stdout.write('\n');
  console.log('================ IA LOCALE ================');
  console.log('🎙️ TRANSCRIPTION EN TEMPS REEL:');
  await typewriterWrite(preview);
  process.stdout.write('\n');
  console.log(`\n[audio] Transcript words: ${countWords(transcript)}`);
  console.log('🧠 ANALYSE EN COURS...');
};

async function convertToWav(inputPath: string): Promise<string> {
  const outputPath = inputPath.replace(/\.[^/.]+$/, '.wav');

  if (isFileAvailable(outputPath)) {
    fs.unlinkSync(outputPath);
  }

  const cmd = `"${FFMPEG_PATH}" -y -i "${inputPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${outputPath}"`;
  await execAsync(cmd, { timeout: FFMPEG_TIMEOUT_MS });

  return outputPath;
}

const cleanupWhisperOutput = (stdout: string): string =>
  normalizeWhitespace(
    stdout
      .split('\n')
      .filter((line) => {
        const trimmed = line.trim();
        return (
          trimmed.length > 0 &&
          !trimmed.startsWith('whisper_') &&
          !trimmed.startsWith('whisper_init') &&
          !trimmed.startsWith('main:') &&
          !trimmed.startsWith('system_info') &&
          !trimmed.startsWith('encode:') &&
          !trimmed.startsWith('decode:')
        );
      })
      .map((line) => line.replace(/\[[^\]]+\]/g, ' ').trim())
      .join(' ')
  );

const limitTranscript = (transcript: string, keepFullTranscript = false): string => {
  const normalized = normalizeWhitespace(transcript);
  if (!normalized) {
    return '';
  }

  if (keepFullTranscript) {
    return normalized;
  }

  const limitedWords = normalized.split(' ').filter(Boolean).slice(0, MAX_TRANSCRIPT_WORDS).join(' ');
  const limitedChars = limitedWords.slice(0, MAX_TRANSCRIPT_CHARS).trim();
  return normalizeWhitespace(limitedChars);
};

interface TranscribeResult {
  text: string;
  segments: { start: number; end: number; text: string }[];
}

async function transcribe(mediaPath: string): Promise<TranscribeResult> {
  const absolutePath = toAbsoluteMediaPath(mediaPath);

  if (!isFileAvailable(absolutePath)) {
    console.warn(`[audio] Fichier introuvable: ${absolutePath}`);
    return { text: '', segments: [] };
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      console.warn('[audio] GROQ_API_KEY manquant pour la transcription');
      return { text: '', segments: [] };
    }

    const form = new FormData();
    form.append('model', 'whisper-large-v3');
    form.append('file', fs.createReadStream(absolutePath));
    form.append('response_format', 'verbose_json');

    const response = await axios.post(GROQ_STT_URL, form, {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: WHISPER_TIMEOUT_MS,
    });

    const text: string = response.data?.text || '';
    const segments = response.data?.segments || [];
    return { text, segments };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[audio] Echec transcription Groq Whisper:', message);
    return { text: '', segments: [] };
  }
}

const buildAudioAnalysisPrompt = (
  transcript: string,
  segments: { start: number; end: number; text: string }[],
  duration: number
): string => {
  const safeTranscript = transcript.replace(/"/g, '\\"');
  const wordCount = countWords(transcript);
  const roundedDuration = Math.max(0, Math.round(duration));

  const formattedTranscript = segments.length > 0
    ? segments.map((s) => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s] ${s.text}`).join('\n')
    : `Transcript: "${safeTranscript}"`;

  return [
    'You are an interview voice coach.',
    'The transcript can be in any language, but you MUST ALWAYS write all feedback in English.',
    'Analyze the transcript and return only one valid JSON object.',
    'No markdown. No explanations. No extra keys.',
    'Use low scores when the answer is too short, vague, or hesitant.',
    `DurationSeconds: ${roundedDuration}`,
    `WordCount: ${wordCount}`,
    '--- TRANSCRIPT WITH TIMESTAMPS ---',
    formattedTranscript,
    '----------------------------------',
    'JSON schema:',
    '{"voiceScore":0,"speakingPace":"normal","hesitationCount":0,"confidence":0,"clarity":0,"feedback":["","",""],"segments":[{"start":0,"end":5,"label":"strong_answer"}]}',
    'Rules:',
    '- voiceScore: number from 0 to 10',
    '- speakingPace: slow or normal or fast',
    '- hesitationCount: integer from 0 to 12',
    '- confidence: integer from 0 to 100',
    '- clarity: integer from 0 to 100',
    '- feedback: exactly 3 strings',
    '- segments: array of objects representing labeled portions of the audio. Provide accurate start and end timestamps in seconds based on the transcript.',
    '- segment labels MUST be exactly one of: "too_many_fillers", "strong_answer", "good_example", "needs_improvement".',
    'Labeling Rules:',
    '- too_many_fillers: si le segment contient des mots parasites répétés comme "euh", "donc", "genre", "ben"',
    '- strong_answer: si la réponse est directe, claire et structurée sans hésitation',
    '- good_example: si le locuteur donne un exemple concret avec "par exemple", "comme", "dans mon cas"',
    '- needs_improvement: si la réponse est vague, incomplète ou hors sujet'
  ].join('\n');
};

const safeParseJsonObject = (raw: string): Record<string, unknown> | null => {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const candidates = [cleaned];
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');

  if (start !== -1 && end !== -1 && end > start) {
    candidates.unshift(cleaned.slice(start, end + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      continue;
    }
  }

  return null;
};

const normalizePace = (value: unknown): SpeakingPace => {
  if (value === 'slow' || value === 'normal' || value === 'fast') {
    return value;
  }

  return 'normal';
};

const toFiniteNumber = (value: unknown, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const buildFallbackFeedback = (wordCount: number, hesitationCount: number, speakingPace: SpeakingPace): string[] => {
  const feedback: string[] = [];

  if (wordCount < 12) {
    feedback.push('Developpe davantage ta reponse en 3 points clairs.');
  }

  if (hesitationCount > 2) {
    feedback.push('Supprime les fillers et fais une pause courte avant chaque idee.');
  }

  if (speakingPace === 'fast') {
    feedback.push('Ralentis legerement pour gagner en clarte.');
  }

  if (speakingPace === 'slow') {
    feedback.push('Garde plus de rythme pour paraitre plus dynamique.');
  }

  if (feedback.length === 0) {
    feedback.push('Ajoute un exemple concret pour rendre ta reponse plus credible.');
  }

  feedback.push('Utilise la structure situation action resultat.');
  feedback.push('Termine par une phrase de synthese concise.');

  return feedback.slice(0, 3);
};

const buildHeuristicAnalysis = (
  transcript: string,
  duration: number,
  keepFullTranscript = false
): AudioAnalysisResult => {
  const limitedTranscript = limitTranscript(transcript, keepFullTranscript);
  const wordCount = countWords(limitedTranscript);
  const hesitationMatches =
    limitedTranscript.match(/\b(uh|um|er|euh|hum|like|well|you know|en fait|genre|donc)\b/gi) || [];
  const hesitationCount = Math.min(12, hesitationMatches.length);
  const wordsPerMinute = duration > 0 ? Math.round((wordCount / duration) * 60) : 0;

  let speakingPace: SpeakingPace = 'normal';
  if (wordsPerMinute > 0) {
    speakingPace = wordsPerMinute < 90 ? 'slow' : wordsPerMinute > 165 ? 'fast' : 'normal';
  } else if (wordCount > 0 && wordCount < 20) {
    speakingPace = 'slow';
  }

  const brevityPenalty = wordCount < 10 ? 25 : wordCount < 25 ? 15 : wordCount < 50 ? 8 : 0;
  const hesitationPenalty = hesitationCount * 4;
  const confidence = clamp(Math.round(78 - brevityPenalty - hesitationPenalty), 20, 92);
  const clarity = clamp(Math.round(80 - Math.floor(brevityPenalty * 0.9) - hesitationCount * 3), 25, 94);
  const baseScore = clamp((confidence + clarity) / 20, 1.5, 9.2);
  const voiceScore = Number(baseScore.toFixed(1));

  return {
    voiceScore,
    speakingPace,
    hesitationCount,
    confidence,
    clarity,
    feedback: buildFallbackFeedback(wordCount, hesitationCount, speakingPace),
    analysisType: 'fallback',
  };
};

const normalizeAnalysis = (
  data: Record<string, unknown>,
  transcript: string,
  duration: number
): AudioAnalysisResult => {
  const heuristic = buildHeuristicAnalysis(transcript, duration);
  const feedback = Array.isArray(data.feedback)
    ? data.feedback
        .map((item) => normalizeWhitespace(String(item)))
        .filter(Boolean)
        .slice(0, 3)
    : heuristic.feedback;

  return {
    voiceScore: Number(clamp(toFiniteNumber(data.voiceScore, heuristic.voiceScore), 0, 10).toFixed(1)),
    speakingPace: normalizePace(data.speakingPace),
    hesitationCount: Math.round(clamp(toFiniteNumber(data.hesitationCount, heuristic.hesitationCount), 0, 12)),
    confidence: Math.round(clamp(toFiniteNumber(data.confidence, heuristic.confidence), 0, 100)),
    clarity: Math.round(clamp(toFiniteNumber(data.clarity, heuristic.clarity), 0, 100)),
    feedback: feedback.length === 3 ? feedback : heuristic.feedback,
    segments: Array.isArray(data.segments) ? (data.segments as any) : [],
    analysisType: 'ollama',
  };
};

async function analyzeWithOllama(
  transcript: string,
  segments: { start: number; end: number; text: string }[],
  duration: number,
  keepFullTranscript = false
): Promise<AudioAnalysisResult> {
  const limitedTranscript = limitTranscript(transcript, keepFullTranscript);

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      throw new Error('GROQ_API_KEY is not configured');
    }

    const response = await axios.post(
      GROQ_CHAT_URL,
      {
        model: GROQ_MODEL,
        messages: [
          {
            role: 'system',
            content:
              'Tu es un coach vocal d\'entretien. Tu analyses la façon de parler du candidat et tu renvoies UNIQUEMENT un JSON valide qui respecte strictement le schéma fourni. Pas de texte hors JSON.',
          },
          {
            role: 'user',
            content: buildAudioAnalysisPrompt(limitedTranscript, segments, duration),
          },
        ],
        temperature: 0,
        max_tokens: 800,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    const raw = response.data.choices?.[0]?.message?.content?.trim() || '';
    const parsed = safeParseJsonObject(raw);

    if (!parsed) {
      throw new Error('JSON Groq invalide');
    }

    return normalizeAnalysis(parsed, limitedTranscript, duration);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[audio] Groq analysis failed: ${message}`);
  }
}

export const analyzeAudio = async (
  mediaPath: string,
  duration: number,
  options: AnalyzeAudioOptions = {}
) => {
  const { text: rawTranscript, segments: rawSegments } = await transcribe(mediaPath);
  const transcript = limitTranscript(rawTranscript, options.keepFullTranscript);

  if (transcript) {
    await renderTranscriptShowcase(transcript);
  }

  if (!transcript) {
    throw new Error('[audio] Empty transcript from Groq Whisper. Analysis aborted.');
  }

  const analysis = await analyzeWithOllama(
    transcript,
    rawSegments,
    duration,
    options.keepFullTranscript
  );

  return {
    ...analysis,
    transcript,
    hesitations: analysis.hesitationCount,
  };
};
