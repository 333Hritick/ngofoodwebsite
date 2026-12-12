import { useEffect, useState } from 'react';
import { MessageSquareText, Star } from 'lucide-react';
import api from '../lib/api';

type Review = { id: number; recipient_type: string; recipient_name: string; author_name: string; author_role: string; rating: number; comment: string; created_at: string };
type Target = { type: string; name: string };
type FeedbackData = { reviews: Review[]; pending_targets: Target[]; ready: boolean };

export default function PickupFeedback({ pickupId }: { pickupId: number }) {
  const [data, setData] = useState<FeedbackData | null>(null);
  const [targetType, setTargetType] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const response = await api.get(`/pickups/${pickupId}/feedback/`);
      setData(response.data);
      setTargetType((current) => response.data.pending_targets?.some((target: Target) => target.type === current)
        ? current : response.data.pending_targets?.[0]?.type || '');
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not load delivery feedback.');
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [pickupId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rating || !targetType) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.post(`/pickups/${pickupId}/feedback/`, { recipient_type: targetType, rating, comment });
      setComment(''); setRating(0); setNotice('Thanks for sharing your feedback.');
      setData(null); setLoading(true); await load();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not submit your review.');
    } finally { setSaving(false); }
  };

  if (loading && !data) return <div className="mt-4 rounded-xl border bg-white p-4 text-sm text-slate-500">Loading delivery feedback…</div>;
  if (!data?.ready) return error ? <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null;
  return <section className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-5">
    <div className="flex items-start gap-3"><span className="rounded-xl bg-white p-2 text-indigo-700"><MessageSquareText size={19} /></span><div><h3 className="font-bold text-slate-900">Delivery feedback</h3><p className="mt-0.5 text-xs leading-5 text-slate-600">Share a rating with the people involved in this handoff.</p></div></div>
    {data.pending_targets.length > 0 && <form onSubmit={(e) => void submit(e)} className="mt-4 rounded-xl border border-indigo-100 bg-white p-4">
      <label className="block text-sm font-semibold text-slate-800" htmlFor={`feedback-target-${pickupId}`}>Who would you like to review?</label>
      <select id={`feedback-target-${pickupId}`} value={targetType} onChange={(e) => setTargetType(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
        {data.pending_targets.map((target) => <option key={target.type} value={target.type}>{target.name}</option>)}
      </select>
      <div className="mt-3 flex items-center gap-1" role="radiogroup" aria-label="Rating from one to five stars">
        {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} onClick={() => setRating(value)} className="rounded p-1 text-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400"><Star size={25} fill={rating >= value ? 'currentColor' : 'none'} /></button>)}
        <span className="ml-2 text-xs text-slate-500">{rating ? `${rating} out of 5` : 'Choose a rating'}</span>
      </div>
      <label className="sr-only" htmlFor={`feedback-comment-${pickupId}`}>Optional feedback</label>
      <textarea id={`feedback-comment-${pickupId}`} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="Add a note about the handoff (optional)" className="mt-3 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}{notice && <p role="status" className="mt-2 text-sm text-emerald-800">{notice}</p>}
      <button disabled={!rating || saving} className="mt-3 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Submitting…' : 'Submit review'}</button>
    </form>}
    {data.pending_targets.length === 0 && <p className="mt-3 rounded-xl bg-white px-4 py-3 text-sm text-emerald-800">You’ve submitted all your available reviews for this delivery.</p>}
    {notice && data.pending_targets.length === 0 && <p role="status" className="mt-2 text-sm text-emerald-800">{notice}</p>}
    {data.reviews.length > 0 && <div className="mt-4 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Reviews for this handoff</h4>{data.reviews.map((review) => <article key={review.id} className="rounded-xl border border-white bg-white p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-900">{review.author_name} <span className="font-normal text-slate-500">reviewed {review.recipient_name}</span></p><span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600"><Star size={15} fill="currentColor" />{review.rating}/5</span></div>{review.comment && <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-slate-700">{review.comment}</p>}<p className="mt-2 text-[11px] text-slate-400">{new Date(review.created_at).toLocaleString()}</p></article>)}</div>}
  </section>;
}
