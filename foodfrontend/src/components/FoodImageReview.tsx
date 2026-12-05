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

export default function FoodImageReview({ imageUrl, assessment }: { imageUrl?: string | null; assessment?: FoodImageAssessment | null }) {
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
      {assessment.food_identified && <p className="mt-2 text-sm font-semibold text-slate-800">{assessment.food_identified}</p>}
      {assessment.summary && <p className="mt-1 text-sm leading-6 text-slate-600">{assessment.summary}</p>}
      {assessment.status === "complete" && assessment.observations?.length ? <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-slate-600">{assessment.observations.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : null}
      {assessment.recommendation && <p className="mt-2 text-xs font-medium leading-5 text-slate-600">Suggestion: {assessment.recommendation}</p>}
      {assessment.disclaimer && <p className="mt-3 border-t border-slate-200 pt-2 text-[11px] leading-4 text-slate-500">{assessment.disclaimer}</p>}
    </div>}
  </div>;
}
