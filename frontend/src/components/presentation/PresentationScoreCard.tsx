'use client';

import { BarChart3, Sparkles } from 'lucide-react';
import {
  getMetricTone,
  getPresentationStatusTone,
  normalizePresentationScore,
  type PresentationAnalysis,
} from '@/lib/presentation-analysis';

interface PresentationScoreCardProps {
  analysis: PresentationAnalysis;
  title?: string;
}

export default function PresentationScoreCard({
  analysis,
  title = 'Presentation Score',
}: PresentationScoreCardProps) {
  const score = normalizePresentationScore(analysis.score);
  const tone = getPresentationStatusTone(analysis.qualityLevel);
  const metrics = [
    { label: 'Vocabulary', value: analysis.vocabularyRichness },
    { label: 'Repetition', value: analysis.repetitionScore },
    { label: 'Complexity', value: analysis.sentenceComplexity },
    { label: 'Connectors', value: analysis.connectorsUsage },
  ];

  return (
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(160deg,rgba(19,17,28,0.92),rgba(13,13,26,0.88))] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{title}</p>
          <h3 className="mt-2 text-2xl font-semibold text-white">AI Presentation Analysis</h3>
        </div>

        <div className={`rounded-full border bg-gradient-to-r px-3 py-1.5 text-xs font-medium ${tone}`}>
          <Sparkles className="mr-1 inline h-3.5 w-3.5" />
          {analysis.qualityLevel}
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[220px,1fr]">
        <div className="rounded-[24px] border border-white/8 bg-white/[0.04] p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-cyan-400/10 p-3 text-cyan-300">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-400">Global score</p>
              <p className="text-4xl font-semibold tracking-tight text-white">{analysis.score.toFixed(2)}</p>
            </div>
          </div>

          <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/8">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-400 transition-all duration-1000"
              style={{ width: `${score}%` }}
            />
          </div>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-slate-500">{score}/100 normalized</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-[22px] border border-white/8 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-slate-300">{metric.label}</span>
                <span className="text-sm font-semibold text-white">{metric.value}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/8">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${getMetricTone(metric.value)} transition-all duration-1000`}
                  style={{ width: `${metric.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {analysis.repeatedTerms.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {analysis.repeatedTerms.map((term) => (
            <span
              key={term}
              className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-100"
            >
              {term}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
