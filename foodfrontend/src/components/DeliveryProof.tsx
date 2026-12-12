import { CheckCircle2, ExternalLink } from 'lucide-react';

export default function DeliveryProof({ imageUrl, completedAt, audience = 'donor' }: {
  imageUrl: string;
  completedAt?: string;
  audience?: 'donor' | 'ngo';
}) {
  return <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
    <div className="flex items-center gap-3 bg-emerald-50 px-4 py-3 sm:px-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><CheckCircle2 size={20} /></span>
      <div className="min-w-0 flex-1"><h3 className="font-bold text-emerald-950">Delivery confirmed</h3><p className="text-xs text-emerald-800">{completedAt ? `Completed ${new Date(completedAt).toLocaleString()}` : 'Photo shared as proof of handoff'}</p></div>
      <span className="hidden rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 sm:inline">Verified handoff</span>
    </div>
    <a href={imageUrl} target="_blank" rel="noreferrer" className="group relative block bg-slate-950" aria-label="Open delivery confirmation photo in a new tab">
      <img src={imageUrl} alt="Photo confirming successful food delivery" loading="lazy" className="max-h-[26rem] min-h-48 w-full object-contain transition-opacity group-hover:opacity-90" />
      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-2 text-xs font-semibold text-white"><ExternalLink size={14} />View photo</span>
    </a>
    <p className="px-4 py-3 text-xs text-slate-600 sm:px-5">{audience === 'donor' ? 'The NGO shared this photo to confirm your donation reached its destination.' : 'This delivery photo is saved with the pickup record for transparency.'}</p>
  </section>;
}
