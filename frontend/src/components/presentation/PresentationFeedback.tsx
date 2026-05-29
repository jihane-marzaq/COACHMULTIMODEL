'use client';

import { AlertCircle, CheckCircle2, MessageSquareMore } from 'lucide-react';
import PresentationMarkdown from './PresentationMarkdown';
import type { PresentationAnalysis } from '@/lib/presentation-analysis';

interface PresentationFeedbackProps {
  analysis: PresentationAnalysis;
}

const DUPLICATE_SECTION_KEYWORDS = [
  'strength',
  'weakness',
  'improvement',
  'suggestion',
  'actionable',
  'improved version',
  'improved text',
  'enhanced version',
  'rewrite',
];

const isDuplicateSection = (title: string): boolean => {
  const normalizedTitle = title.toLowerCase();
  return DUPLICATE_SECTION_KEYWORDS.some((keyword) => normalizedTitle.includes(keyword));
};

const buildFallbackSections = (analysis: PresentationAnalysis) => {
  const sections = [];

  if (analysis.strengths.length > 0) {
    sections.push({ title: 'Strengths', body: analysis.strengths });
  }
  if (analysis.weaknesses.length > 0) {
    sections.push({ title: 'Weaknesses', body: analysis.weaknesses });
  }
  if (analysis.improvements.length > 0) {
    sections.push({ title: 'Suggested Improvements', body: analysis.improvements });
  }

  return sections;
};

export default function PresentationFeedback({ analysis }: PresentationFeedbackProps) {
  const sections = (
    analysis.feedbackSections.length > 0 ? analysis.feedbackSections : buildFallbackSections(analysis)
  ).filter((section) => !isDuplicateSection(section.title));

  if (analysis.status !== 'failed' && sections.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[28px] border border-white/10 bg-white/[0.035] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-cyan-400/10 p-3 text-cyan-300">
          <MessageSquareMore className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Detailed Feedback</p>
          <h3 className="text-xl font-semibold text-white">Formatted AI feedback</h3>
        </div>
      </div>

      {analysis.status === 'failed' && (
        <div className="mt-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
          <AlertCircle className="mr-2 inline h-4 w-4" />
          {analysis.errorMessage || 'Presentation feedback is temporarily unavailable.'}
        </div>
      )}

      {sections.length > 0 ? (
        <div className="mt-6">
          <PresentationMarkdown sections={sections} />
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-emerald-400/15 bg-emerald-400/8 px-4 py-3 text-sm text-emerald-100">
          <CheckCircle2 className="mr-2 inline h-4 w-4" />
          The AI returned a score but no structured markdown sections.
        </div>
      )}
    </section>
  );
}
