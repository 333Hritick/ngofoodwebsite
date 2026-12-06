export interface FoodImageAssessment {
  status: "complete" | "unavailable";
  food_identified?: string;
  visual_quality?: "good" | "caution" | "poor" | "unclear";
  confidence?: number;
  observations?: string[];
  summary?: string;
  recommendation?: string;
  disclaimer?: string;
}

export default function FoodImageReview({ imageUrl, assessment, onRetry, retrying = false }: { imageUrl?: string | null; assessment?: FoodImageAssessment | null; onRetry?: () => void; retrying?: boolean }) {
  if (!imageUrl && !assessment) return null;
  const qualityStyle: Record<string, string> = {
    good: "bg-emerald-100 text-emerald-800",
    caution: "bg-amber-100 text-amber-900",
    poor: "bg-rose-100 text-rose-800",
    unclear: "bg-slate-100 text-slate-700",
  };

  return <div className="mt-4 space-y-3">
    {imageUrl && <img src={imageUrl} alt="Photo of donated food" loading="lazy" className="max-h-56 w-full rounded-xl border border-slate-100 object-cover" />}
    {assessment && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">AI visual check</span>
        {assessment.status === "complete" && assessment.visual_quality && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${qualityStyle[assessment.visual_quality] ?? qualityStyle.unclear}`}>{assessment.visual_quality}</span>}
      </div>
      {assessment.status === "complete" && typeof assessment.confidence === "number" && <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
          <span>AI review confidence</span>
          <span>{assessment.confidence}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="AI visual review confidence" aria-valuemin={0} aria-valuemax={100} aria-valuenow={assessment.confidence}>
          <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${assessment.confidence}%` }} />
        </div>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">This is the AI’s confidence in its visual review, not a food safety score.</p>
      </div>}
      {assessment.food_identified && <p className="mt-2 text-sm font-semibold text-slate-800">{assessment.food_identified}</p>}
      {assessment.summary && <p className="mt-1 text-sm leading-6 text-slate-600">{assessment.summary}</p>}
      {assessment.status === "unavailable" && onRetry && <button type="button" onClick={onRetry} disabled={retrying} className="mt-3 rounded-lg border border-green-700 px-3 py-2 text-xs font-semibold text-green-800 transition hover:bg-green-50 disabled:cursor-wait disabled:opacity-60">{retrying ? "Reviewing photo…" : "Run AI review again"}</button>}
      {assessment.status === "complete" && assessment.observations?.length ? <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-slate-600">{assessment.observations.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : null}
      {assessment.recommendation && <p className="mt-2 text-xs font-medium leading-5 text-slate-600">Suggestion: {assessment.recommendation}</p>}
      {assessment.disclaimer && <p className="mt-3 border-t border-slate-200 pt-2 text-[11px] leading-4 text-slate-500">{assessment.disclaimer}</p>}
    </div>}
  </div>;
}
