import mongoose from 'mongoose';

interface IAnalysisResult {
  overallScore: number;
  voiceScore: number;
  videoScore?: number;
  speakingPace: 'slow' | 'normal' | 'fast';
  hesitations: number;
  eyeContact?: 'poor' | 'average' | 'good' | 'excellent';
  confidence: number;
  feedback: string[];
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
  feedback: [String],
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
