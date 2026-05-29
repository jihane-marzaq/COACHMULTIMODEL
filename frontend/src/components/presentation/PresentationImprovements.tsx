'use client';

import { ArrowUpRight, ShieldAlert, Sparkles } from 'lucide-react';
import type { PresentationAnalysis } from '@/lib/presentation-analysis';

interface PresentationImprovementsProps {
  analysis: PresentationAnalysis;
}

const renderList = (items: string[], emptyLabel: string, accentClass: string) => {
  if (items.length === 0) {
    return <p className="text-sm text-slate-400">{emptyLabel}</p>;
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div
          key={item}
          className={`rounded-2xl border px-4 py-3 text-sm ${accentClass}`}
        >
          {item}
        </div>
      ))}
    </div>
  );
};

export default function PresentationImprovements({ analysis }: PresentationImprovementsProps) {
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-[28px] border border-emerald-400/12 bg-emerald-400/[0.05] p-6 backdrop-blur-xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-2xl bg-emerald-400/12 p-3 text-emerald-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-emerald-200/70">Strengths</p>
            <h3 className="text-xl font-semibold text-white">What already works</h3>
          </div>
        </div>
        {renderList(
          analysis.strengths,
          'No strengths section was returned by the model.',
          'border-emerald-400/15 bg-emerald-400/8 text-emerald-50'
        )}
      </div>

      <div className="rounded-[28px] border border-amber-400/12 bg-amber-400/[0.05] p-6 backdrop-blur-xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-2xl bg-amber-400/12 p-3 text-amber-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-amber-200/70">Weaknesses</p>
            <h3 className="text-xl font-semibold text-white">Main friction points</h3>
          </div>
        </div>
        {renderList(
          analysis.weaknesses,
          'No explicit weaknesses section was detected.',
          'border-amber-400/15 bg-amber-400/8 text-amber-50'
        )}
      </div>

      <div className="rounded-[28px] border border-cyan-400/12 bg-cyan-400/[0.05] p-6 backdrop-blur-xl lg:col-span-2">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-400/12 p-3 text-cyan-300">
            <ArrowUpRight className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-cyan-200/70">Improvements</p>
            <h3 className="text-xl font-semibold text-white">Suggested next actions</h3>
          </div>
        </div>
        {renderList(
          analysis.improvements,
          'No concrete improvement bullets were returned.',
          'border-cyan-400/15 bg-cyan-400/8 text-cyan-50'
        )}
      </div>
    </section>
  );
}
