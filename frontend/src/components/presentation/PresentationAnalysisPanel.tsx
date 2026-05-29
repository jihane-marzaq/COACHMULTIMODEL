'use client';

import { Loader2, RefreshCcw } from 'lucide-react';
import PresentationFeedback from './PresentationFeedback';
import PresentationImprovements from './PresentationImprovements';
import PresentationScoreCard from './PresentationScoreCard';
import ImprovedPresentationCard from './ImprovedPresentationCard';
import { getProgressiveAnimationDelay, type PresentationAnalysis } from '@/lib/presentation-analysis';

interface PresentationAnalysisPanelProps {
  analysis?: PresentationAnalysis | null;
  isLoading?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  title?: string;
}

function PresentationSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-[28px] border border-white/8 bg-white/[0.03] p-6">
        <div className="h-4 w-28 animate-pulse rounded-full bg-white/10" />
        <div className="mt-4 h-10 w-44 animate-pulse rounded-2xl bg-white/10" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-[22px] bg-white/[0.05]" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-48 animate-pulse rounded-[28px] bg-white/[0.04]" />
        <div className="h-48 animate-pulse rounded-[28px] bg-white/[0.04]" />
      </div>
      <div className="h-56 animate-pulse rounded-[28px] bg-white/[0.04]" />
    </div>
  );
}

export default function PresentationAnalysisPanel({
  analysis,
  isLoading = false,
  onRetry,
  retryLabel = 'Retry analysis',
  title = 'Presentation Analysis',
}: PresentationAnalysisPanelProps) {
  if (isLoading) {
    return (
      <section className="rounded-[32px] border border-white/10 bg-[linear-gradient(160deg,rgba(19,17,28,0.9),rgba(10,8,18,0.9))] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div className="mb-5 flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-slate-400">{title}</p>
            <h2 className="text-xl font-semibold text-white">Analyzing your presentation...</h2>
          </div>
        </div>
        <PresentationSkeleton />
      </section>
    );
  }

  if (!analysis) {
    return null;
  }

  return (
    <section className="rounded-[32px] border border-white/10 bg-[linear-gradient(160deg,rgba(19,17,28,0.9),rgba(10,8,18,0.9))] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">{title}</p>
          <h2 className="text-2xl font-semibold text-white">Premium presentation insights</h2>
        </div>

        {analysis.status === 'failed' && onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/15"
          >
            <RefreshCcw className="h-4 w-4" />
            {retryLabel}
          </button>
        )}
      </div>

      <div className="space-y-4">
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={getProgressiveAnimationDelay(0)}>
          <PresentationScoreCard analysis={analysis} title={title} />
        </div>
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={getProgressiveAnimationDelay(1)}>
          <ImprovedPresentationCard improvedVersion={analysis.improvedVersion} />
        </div>
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={getProgressiveAnimationDelay(2)}>
          <PresentationFeedback analysis={analysis} />
        </div>
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={getProgressiveAnimationDelay(3)}>
          <PresentationImprovements analysis={analysis} />
        </div>
      </div>
    </section>
  );
}
