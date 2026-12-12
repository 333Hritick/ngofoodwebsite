import { useState } from 'react';
import api from '../lib/api';

function localDateTimeValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function ReschedulePickupWindow({ donationId, expiryTime, onSaved }: {
  donationId: number; expiryTime: string; onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const min = localDateTimeValue(new Date());
  const expiry = localDateTimeValue(new Date(expiryTime));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await api.post(`/donations/${donationId}/reschedule-window/`, {
        pickup_window_start: new Date(start).toISOString(),
        pickup_window_end: new Date(end).toISOString(),
      });
      setOpen(false); onSaved();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not update the pickup window.');
    } finally { setSaving(false); }
  };

  return <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
    <p className="text-sm font-semibold text-amber-950">This pickup was released or missed.</p>
    <p className="mt-1 text-xs leading-5 text-amber-900">If the food is still available and safe to donate, confirm it and choose a new pickup window before another NGO claims it.</p>
    {!open ? <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900">Confirm and reschedule</button> : <form onSubmit={(e) => void submit(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-amber-950">New pickup start<input required type="datetime-local" min={min} max={expiry} value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 block w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-amber-950">New pickup end<input required type="datetime-local" min={start || min} max={expiry} value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 block w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm" /></label>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save new window'}</button><button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-950">Cancel</button></div>
    </form>}
  </div>;
}
