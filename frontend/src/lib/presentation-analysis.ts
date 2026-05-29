'use client';

import type { CSSProperties } from 'react';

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

export const normalizePresentationScore = (score?: number): number => {
  const parsed = Number(score);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(100, Math.round((parsed / 10) * 100)));
};

export const getPresentationStatusTone = (qualityLevel?: PresentationAnalysis['qualityLevel']): string => {
  switch (qualityLevel) {
    case 'Excellent':
      return 'from-emerald-400/30 to-cyan-400/20 text-emerald-200 border-emerald-400/25';
    case 'Strong':
      return 'from-cyan-400/30 to-indigo-400/20 text-cyan-100 border-cyan-400/25';
    case 'Developing':
      return 'from-amber-400/25 to-orange-400/20 text-amber-100 border-amber-400/25';
    default:
      return 'from-rose-400/20 to-red-400/15 text-rose-100 border-rose-400/25';
  }
};

export const getMetricTone = (value: number): string => {
  if (value >= 80) return 'from-emerald-400 to-cyan-400';
  if (value >= 60) return 'from-cyan-400 to-indigo-400';
  if (value >= 40) return 'from-amber-400 to-orange-400';
  return 'from-rose-400 to-red-400';
};

export const getProgressiveAnimationDelay = (index: number): CSSProperties => ({
  animationDelay: `${index * 140}ms`,
});
