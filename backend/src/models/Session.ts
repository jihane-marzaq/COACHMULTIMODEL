import mongoose from 'mongoose';

interface IAnalysisResult {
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
  presentationAnalysis?: {
    status: 'completed' | 'failed';
    errorMessage?: string;
    text: string;
    score: number;
    feedbackMarkdown: string;
    feedbackSections: {
      title: string;
      body: string[];
    }[];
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
  };
  postureAnalysis?: {
    postureScore: number;
    dominantPosture: string;
    confidence: number;
    feedback: string;
    framesAnalyzed: number;
    probabilities: {
      bonne_posture: number;
      epaules_levees: number;
      dos_voute: number;
      tete_baissee: number;
      bras_croises: number;
    };
  };
  segments?: { start: number; end: number; label: string }[];
}

export interface ISession {
  _id?: string;
  userId: string;
  title: string;
  description?: string;
  mediaType: 'audio' | 'video';
  mediaPath: string;
  mediaUrl?: string;
  duration: number;
  analysisResult: IAnalysisResult;
  status: 'processing' | 'completed' | 'failed';
  parentSessionId?: string;
  subSessions?: string[];
  isParent?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const feedbackSectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    body: [{ type: String }],
  },
  { _id: false }
);

const presentationAnalysisSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['completed', 'failed'],
      required: true,
    },
    errorMessage: {
      type: String,
    },
    text: {
      type: String,
      default: '',
    },
    score: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    feedbackMarkdown: {
      type: String,
      default: '',
    },
    feedbackSections: [feedbackSectionSchema],
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    improvements: [{ type: String }],
    improvedVersion: {
      type: String,
      default: '',
    },
    qualityLevel: {
      type: String,
      enum: ['Needs Work', 'Developing', 'Strong', 'Excellent'],
      default: 'Needs Work',
    },
    vocabularyRichness: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    repetitionScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    repeatedTerms: [{ type: String }],
    sentenceComplexity: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    connectorsUsage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  { _id: false }
);

const postureAnalysisSchema = new mongoose.Schema(
  {
    postureScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    dominantPosture: {
      type: String,
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    feedback: {
      type: String,
      default: '',
    },
    framesAnalyzed: {
      type: Number,
      default: 0,
    },
    probabilities: {
      bonne_posture: { type: Number, default: 0 },
      epaules_levees: { type: Number, default: 0 },
      dos_voute: { type: Number, default: 0 },
      tete_baissee: { type: Number, default: 0 },
      bras_croises: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const analysisResultSchema = new mongoose.Schema({
  overallScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10,
  },
  voiceScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10,
  },
  videoScore: {
    type: Number,
    min: 0,
    max: 10,
  },
  speakingPace: {
    type: String,
    enum: ['slow', 'normal', 'fast'],
    required: true,
  },
  hesitations: {
    type: Number,
    required: true,
    default: 0,
  },
  eyeContact: {
    type: String,
    enum: ['poor', 'average', 'good', 'excellent'],
  },
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
  },
  clarity: {
    type: Number,
    min: 0,
    max: 100,
  },
  feedback: [String],
  transcript: {
    type: String,
  },
  presentationAnalysis: {
    type: presentationAnalysisSchema,
  },
  postureAnalysis: {
    type: postureAnalysisSchema,
  },
  segments: [{
    start: Number,
    end: Number,
    label: String
  }]
}, { _id: false });

const sessionSchema = new mongoose.Schema<ISession>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    mediaType: {
      type: String,
      enum: ['audio', 'video'],
      required: true,
    },
    mediaPath: {
      type: String,
      required: true,
    },
    mediaUrl: {
      type: String,
    },
    duration: {
      type: Number,
      required: true,
      default: 0,
    },
    analysisResult: {
      type: analysisResultSchema,
      required: true,
    },
    status: {
      type: String,
      enum: ['processing', 'completed', 'failed'],
      default: 'completed',
    },
    parentSessionId: {
      type: String,
      default: null,
      index: true,
    },
    subSessions: [{
      type: String,
      default: [],
    }],
    isParent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model<ISession>('Session', sessionSchema);
