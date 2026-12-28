import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

const FACTOR_LABELS = {
  category: 'Category',
  keywords: 'Keywords',
  location: 'Location',
  quantity: 'Quantity',
  sharing_type: 'Sharing Type',
  budget: 'Budget',
};

export default function MatchScoreBadge({ match }) {
  const [expanded, setExpanded] = useState(false);
  if (!match) return null;

  const score = match.score ?? 0;
  const barColor =
    score >= 80
      ? 'bg-emerald-brand'
      : score >= 55
        ? 'bg-lime-brand'
        : 'bg-amber-400';

  return (
    <div className="rounded-xl border border-sage-border bg-canvas p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest">
          <Sparkles className="h-3.5 w-3.5 text-emerald-brand" />
          {score}% Match
        </span>
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-brand hover:underline"
        >
          Score Breakdown
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-sage">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted">{match.explanation}</p>

      {expanded && match.score_breakdown && (
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-sage-border pt-2.5 text-[11px] sm:grid-cols-3">
          {Object.entries(match.score_breakdown).map(([key, item]) => (
            <div key={key} className="rounded-lg bg-white px-2.5 py-1.5">
              <span className="text-muted">{FACTOR_LABELS[key] || key}</span>
              <p className="font-bold text-forest">
                {item.score} / {item.max}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
