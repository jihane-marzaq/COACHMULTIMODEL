'use client';

interface PresentationMarkdownProps {
  sections: {
    title: string;
    body: string[];
  }[];
}

const isListLine = (line: string): boolean => /^[-*•]\s+/.test(line);

export default function PresentationMarkdown({ sections }: PresentationMarkdownProps) {
  if (!sections.length) {
    return null;
  }

  return (
    <div className="space-y-5">
      {sections.map((section) => {
        const listItems = section.body.filter((line) => isListLine(line) || line.length < 140);
        const paragraphs = section.body.filter((line) => !isListLine(line));

        return (
          <section key={`${section.title}-${section.body.join('|')}`} className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-200/80">
              {section.title}
            </h4>

            {paragraphs.map((line) => (
              <p key={line} className="text-sm leading-7 text-slate-200/90">
                {line}
              </p>
            ))}

            {listItems.length > 0 && (
              <div className="space-y-2">
                {listItems.map((line) => (
                  <div
                    key={line}
                    className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-sm text-slate-100/90"
                  >
                    {line.replace(/^[-*•]\s+/, '')}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
