import axios, { AxiosError } from 'axios';

const PRESENTATION_API_URL =
  process.env.PRESENTATION_API_URL || 'https://marzaq-coach-ai-api.hf.space/predict';
const PRESENTATION_TIMEOUT_MS = Number(process.env.PRESENTATION_TIMEOUT_MS || 25000);
const PRESENTATION_MAX_RETRIES = Number(process.env.PRESENTATION_MAX_RETRIES || 2);

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'to', 'of', 'in', 'on', 'for', 'with', 'is', 'are', 'was',
  'were', 'be', 'been', 'being', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'our',
  'their', 'this', 'that', 'these', 'those', 'am', 'as', 'at', 'by', 'from', 'if', 'then', 'so',
  'because', 'about', 'into', 'through', 'very', 'really', 'just', 'also', 'can', 'could', 'would',
  'should', 'have', 'has', 'had', 'do', 'does', 'did', 'me', 'him', 'her', 'them', 'us', 'what',
  'which', 'who', 'whom', 'when', 'where', 'why', 'how',
]);

const CONNECTORS = [
  'first', 'firstly', 'second', 'secondly', 'third', 'thirdly', 'then', 'next', 'finally',
  'moreover', 'furthermore', 'therefore', 'however', 'in addition', 'for example', 'for instance',
  'because', 'although', 'meanwhile', 'consequently', 'overall', 'to conclude', 'in conclusion',
];

export interface PresentationFeedbackSection {
  title: string;
  body: string[];
}

export interface PresentationAnalysis {
  status: 'completed' | 'failed';
  errorMessage?: string;
  text: string;
  score: number;
  feedbackMarkdown: string;
  feedbackSections: PresentationFeedbackSection[];
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  improvedVersion: string;
  qualityLevel: 'Needs Work' | 'Developing' | 'Strong' | 'Excellent';
  vocabularyRichness: number;
  repetitionScore: number;
  repeatedTerms: string[];
  sentenceComplexity: number;
  connectorsUsage: number;
}

interface PresentationApiResponse {
  text?: unknown;
  score?: unknown;
  feedback?: unknown;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const normalizeWhitespace = (value: string): string =>
  value.replace(/\r/g, '').replace(/\t/g, ' ').replace(/[ ]{2,}/g, ' ').trim();

const splitIntoBullets = (value: string): string[] =>
  value
    .split(/\n|(?:^|\s)[-*•]\s+/)
    .map((item) => item.replace(/^[-*•]\s+/, '').trim())
    .filter(Boolean);

const inferQualityLevel = (score: number): PresentationAnalysis['qualityLevel'] => {
  if (score >= 8.5) return 'Excellent';
  if (score >= 7) return 'Strong';
  if (score >= 5.5) return 'Developing';
  return 'Needs Work';
};

const normalizeScore = (value: unknown): number => {
  const score = Number(value);
  if (!Number.isFinite(score)) {
    return 0;
  }
  return Number(clamp(score, 0, 10).toFixed(2));
};

const normalizeText = (value: unknown, fallback = ''): string => {
  if (typeof value !== 'string') {
    return fallback;
  }
  return normalizeWhitespace(value);
};

const parseMarkdownSections = (markdown: string): PresentationFeedbackSection[] => {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return [];
  }

  const sections: PresentationFeedbackSection[] = [];
  let current: PresentationFeedbackSection | null = null;

  const pushCurrent = () => {
    if (current && current.body.length > 0) {
      sections.push({
        title: current.title,
        body: current.body,
      });
    }
  };

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6}\s+|(?:\*\*|__)?)([^:]+?)(?:\*\*|__)?\s*:?\s*$/);

    if (headingMatch && line.length <= 80) {
      pushCurrent();
      current = {
        title: headingMatch[2].trim(),
        body: [],
      };
      continue;
    }

    if (!current) {
      current = {
        title: 'Overview',
        body: [],
      };
    }

    current.body.push(line.replace(/^[-*•]\s+/, '').trim());
  }

  pushCurrent();
  return sections;
};

const matchSection = (
  sections: PresentationFeedbackSection[],
  keywords: string[]
): PresentationFeedbackSection | undefined => {
  return sections.find((section) => {
    const title = section.title.toLowerCase();
    return keywords.some((keyword) => title.includes(keyword));
  });
};

const extractImprovedVersion = (sections: PresentationFeedbackSection[], feedbackMarkdown: string): string => {
  const section = matchSection(sections, ['improved', 'enhanced', 'better version', 'rewrite', 'version']);
  if (section) {
    return section.body.join('\n');
  }

  const codeBlockMatch = feedbackMarkdown.match(/```(?:\w+)?\n([\s\S]+?)```/);
  if (codeBlockMatch) {
    return normalizeWhitespace(codeBlockMatch[1]);
  }

  return '';
};

const computeVocabularyRichness = (text: string): number => {
  const words = text.toLowerCase().match(/[a-zA-Z']+/g) || [];
  if (words.length === 0) return 0;
  const unique = new Set(words);
  return Math.round(clamp((unique.size / words.length) * 100 * 1.35, 10, 100));
};

const computeRepetition = (text: string): { repetitionScore: number; repeatedTerms: string[] } => {
  const words = text.toLowerCase().match(/[a-zA-Z']+/g) || [];
  const counts = new Map<string, number>();

  for (const word of words) {
    if (word.length < 4 || STOP_WORDS.has(word)) {
      continue;
    }
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  const repeatedTerms = Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word, count]) => `${word} (${count}x)`);

  const penalty = Array.from(counts.values()).reduce((sum, count) => sum + Math.max(0, count - 1), 0) * 6;
  return {
    repetitionScore: clamp(100 - penalty, 30, 100),
    repeatedTerms,
  };
};

const computeSentenceComplexity = (text: string): number => {
  const sentences = text.split(/[.!?]+/).map((item) => item.trim()).filter(Boolean);
  if (sentences.length === 0) return 0;

  const averageWords = sentences.reduce((sum, sentence) => {
    const count = (sentence.match(/[a-zA-Z']+/g) || []).length;
    return sum + count;
  }, 0) / sentences.length;

  return Math.round(clamp((averageWords / 22) * 100, 20, 100));
};

const computeConnectorsUsage = (text: string): number => {
  const lower = text.toLowerCase();
  const matches = CONNECTORS.reduce((count, connector) => {
    const regex = new RegExp(`\\b${connector.replace(/\s+/g, '\\s+')}\\b`, 'g');
    return count + (lower.match(regex)?.length || 0);
  }, 0);

  return Math.round(clamp(matches * 18, 0, 100));
};

const buildFallbackAnalysis = (text: string, errorMessage: string): PresentationAnalysis => {
  const trimmedText = normalizeWhitespace(text);
  const { repetitionScore, repeatedTerms } = computeRepetition(trimmedText);

  return {
    status: 'failed',
    errorMessage,
    text: trimmedText,
    score: 0,
    feedbackMarkdown: '',
    feedbackSections: [],
    strengths: [],
    weaknesses: ['Presentation analysis service is currently unavailable.'],
    improvements: ['Retry the analysis once the network connection is stable.'],
    improvedVersion: '',
    qualityLevel: 'Needs Work',
    vocabularyRichness: computeVocabularyRichness(trimmedText),
    repetitionScore,
    repeatedTerms,
    sentenceComplexity: computeSentenceComplexity(trimmedText),
    connectorsUsage: computeConnectorsUsage(trimmedText),
  };
};

const normalizeApiResponse = (payload: unknown, originalText: string): PresentationApiResponse => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid presentation API response format.');
  }

  const response = payload as PresentationApiResponse;
  return {
    text: normalizeText(response.text, originalText),
    score: normalizeScore(response.score),
    feedback: normalizeText(response.feedback),
  };
};

const toPresentationAnalysis = (response: PresentationApiResponse, originalText: string): PresentationAnalysis => {
  const feedbackMarkdown = normalizeText(response.feedback);
  const text = normalizeText(response.text, originalText);
  const feedbackSections = parseMarkdownSections(feedbackMarkdown);

  const strengthsSection = matchSection(feedbackSections, ['strength', 'strong point', 'forces']);
  const weaknessesSection = matchSection(feedbackSections, ['weakness', 'area to improve', 'limitation']);
  const improvementsSection = matchSection(feedbackSections, ['improvement', 'recommendation', 'suggestion', 'action']);

  const { repetitionScore, repeatedTerms } = computeRepetition(text);
  const score = normalizeScore(response.score);

  return {
    status: 'completed',
    text,
    score,
    feedbackMarkdown,
    feedbackSections,
    strengths: strengthsSection ? splitIntoBullets(strengthsSection.body.join('\n')) : [],
    weaknesses: weaknessesSection ? splitIntoBullets(weaknessesSection.body.join('\n')) : [],
    improvements: improvementsSection ? splitIntoBullets(improvementsSection.body.join('\n')) : [],
    improvedVersion: extractImprovedVersion(feedbackSections, feedbackMarkdown),
    qualityLevel: inferQualityLevel(score),
    vocabularyRichness: computeVocabularyRichness(text),
    repetitionScore,
    repeatedTerms,
    sentenceComplexity: computeSentenceComplexity(text),
    connectorsUsage: computeConnectorsUsage(text),
  };
};

const shouldRetry = (error: unknown): boolean => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    return error.code === 'ECONNABORTED' || !status || status >= 500;
  }

  return false;
};

const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return 'Presentation analysis timed out.';
    }

    const dataMessage =
      typeof error.response?.data === 'object' && error.response?.data && 'message' in error.response.data
        ? String((error.response.data as { message?: unknown }).message || '')
        : '';

    return dataMessage || error.message || 'Presentation analysis request failed.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Unknown presentation analysis error.';
};

const wait = async (ms: number): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, ms));
};

export const analyzePresentationText = async (text: string): Promise<PresentationAnalysis> => {
  const trimmedText = normalizeWhitespace(text);

  if (!trimmedText) {
    return buildFallbackAnalysis(trimmedText, 'Presentation analysis skipped because the transcript is empty.');
  }

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= PRESENTATION_MAX_RETRIES; attempt += 1) {
    try {
      const response = await axios.post(
        PRESENTATION_API_URL,
        { text: trimmedText },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          timeout: PRESENTATION_TIMEOUT_MS,
        }
      );

      const normalized = normalizeApiResponse(response.data, trimmedText);
      return toPresentationAnalysis(normalized, trimmedText);
    } catch (error) {
      lastError = error;

      if (!(error instanceof AxiosError) && error instanceof Error && error.message.includes('Invalid presentation API response')) {
        break;
      }

      if (attempt < PRESENTATION_MAX_RETRIES && shouldRetry(error)) {
        await wait(500 * (attempt + 1));
        continue;
      }

      break;
    }
  }

  return buildFallbackAnalysis(trimmedText, getErrorMessage(lastError));
};
