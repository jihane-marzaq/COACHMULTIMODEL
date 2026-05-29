'use client';

import { FilePenLine } from 'lucide-react';

interface ImprovedPresentationCardProps {
  improvedVersion: string;
}

export default function ImprovedPresentationCard({ improvedVersion }: ImprovedPresentationCardProps) {
  return (
    <section className="rounded-[28px] border border-fuchsia-400/12 bg-[linear-gradient(160deg,rgba(168,85,247,0.08),rgba(6,182,212,0.04))] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-2xl bg-fuchsia-400/12 p-3 text-fuchsia-300">
          <FilePenLine className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-fuchsia-200/70">Improved Version</p>
          <h3 className="text-xl font-semibold text-white">Refined presentation text</h3>
        </div>
      </div>

      {improvedVersion ? (
        <div className="rounded-[24px] border border-white/10 bg-black/20 p-5 text-sm leading-7 text-slate-100/90">
          {improvedVersion}
        </div>
      ) : (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5 text-sm text-slate-400">
          The API did not provide an improved version for this answer.
        </div>
      )}
    </section>
  );
}
