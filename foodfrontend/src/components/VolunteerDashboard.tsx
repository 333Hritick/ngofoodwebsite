import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import ProfileSettings from './ProfileSettings';
import PickupFeedback from './PickupFeedback';
import { useToast } from '../contexts/ToastContext';

type AssignmentState = 'pending' | 'accepted' | 'declined' | 'en_route' | 'arrived' | 'collected' | 'completed';
interface Donation {
  id: number; title: string; description: string; status: string; food_image?: string | null;
  pickup_address?: string; donor_name?: string; donor_phone?: string; donor_email?: string;
  pickup_window_start?: string | null; pickup_window_end?: string | null;
}
interface Assignment {
  id: number; donation: Donation; ngo_name: string; delivery_photo?: string | null;
  volunteer_assignment_status: AssignmentState; claimed_at: string;
}

const nextAction: Partial<Record<AssignmentState, { value: string; label: string }>> = {
  pending: { value: 'accepted', label: 'Accept assignment' },
  accepted: { value: 'en_route', label: 'Start route' },
  en_route: { value: 'arrived', label: 'I have arrived' },
};

export default function VolunteerDashboard() {
  const { user, signOut } = useAuth();
  const { notify } = useToast();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAssignments = useCallback(async () => {
    try {
      const response = await api.get('/volunteer/assignments/');
      setAssignments(response.data);
    } catch (e: any) {
      setError(e.response?.data?.detail || e.response?.data?.error || 'Could not load your assignments.');
    }
  }, []);
  useEffect(() => { void loadAssignments(); }, [loadAssignments]);

  const updateStage = async (assignment: Assignment, stage: string) => {
    setBusy(assignment.id); setError(''); setNotice('');
    try {
      await api.post(`/volunteer/assignments/${assignment.id}/status/`, { status: stage });
      setNotice(stage === 'declined' ? 'The NGO has been notified that you declined.' : 'Pickup progress updated.');
      notify(stage === 'declined' ? 'Assignment declined and the NGO was notified.' : 'Pickup progress updated.', 'success');
      await loadAssignments();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not update this assignment.');
      notify(e.response?.data?.error || 'Could not update this assignment.', 'error');
    } finally { setBusy(null); }
  };

  const submitPickupCode = async (assignment: Assignment) => {
    setBusy(assignment.id); setError(''); setNotice('');
    try {
      await api.post('/pickups/verify-otp/', { donation_id: assignment.donation.id, otp: codes[assignment.id] });
      setCodes((current) => ({ ...current, [assignment.id]: '' }));
      setNotice('Pickup confirmed. Keep the food safe while transporting it to the NGO.');
      notify('Pickup code verified. The food is now marked picked up.', 'success');
      await loadAssignments();
    } catch (e: any) {
      setError(e.response?.data?.error || 'The pickup code could not be verified.');
      notify(e.response?.data?.error || 'The pickup code could not be verified.', 'error');
    } finally { setBusy(null); }
  };

  const reportMissedPickup = async (assignment: Assignment) => {
    const reason = window.prompt('Why was the donor unavailable or the food not ready? Please enter at least 10 characters.');
    if (!reason) return;
    setBusy(assignment.id); setError('');
    try {
      await api.post(`/pickups/${assignment.id}/resolve/`, { outcome: 'no_show', reason });
      setNotice('Missed pickup reported. The NGO and donor can see the update.');
      notify('Missed pickup reported.', 'info');
      await loadAssignments();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not report this missed pickup.');
      notify(e.response?.data?.error || 'Could not report this missed pickup.', 'error');
    } finally { setBusy(null); }
  };

  const active = assignments.filter((a) => ['claimed', 'picked_up'].includes(a.donation.status) && !['declined', 'released', 'missed', 'cancelled', 'expired'].includes(a.volunteer_assignment_status));
  const history = assignments.filter((a) => a.donation.status === 'delivered' || ['declined', 'released', 'missed', 'cancelled', 'expired'].includes(a.volunteer_assignment_status));

  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
      <div><p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-700">Food Share · Volunteer</p><h1 className="text-xl font-bold">Welcome, {user?.profile?.full_name || user?.email}</h1></div>
      <div className="flex items-center gap-2"><ProfileSettings /><button onClick={() => void signOut()} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-slate-50">Sign out</button></div>
    </div></header>
    <div className="mx-auto max-w-6xl px-4 py-8">
      <section className="mb-7 rounded-3xl bg-gradient-to-br from-emerald-800 to-teal-700 p-6 text-white shadow-lg sm:p-9">
        <p className="text-sm font-semibold text-emerald-100">Your volunteer dispatch desk</p><h2 className="mt-2 max-w-2xl text-3xl font-bold">Every pickup has a clear handoff.</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50">Accept an NGO assignment, update your route, then confirm collection using the donor’s one-time code. The NGO confirms final delivery.</p>
        <div className="mt-6 flex flex-wrap gap-3 text-sm"><span className="rounded-full bg-white/15 px-4 py-2">{active.length} active</span><span className="rounded-full bg-white/15 px-4 py-2">{history.length} completed / closed</span></div>
      </section>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      <h2 className="mb-4 text-xl font-bold">Current assignments</h2>
      {active.length === 0 ? <div className="mb-9 rounded-2xl border border-dashed bg-white p-9 text-center"><p className="font-semibold">No active assignments</p><p className="mt-1 text-sm text-slate-500">When an NGO assigns a pickup to you, it will appear here.</p></div> : <div className="mb-10 grid gap-5 lg:grid-cols-2">
        {active.map((a) => { const action = nextAction[a.volunteer_assignment_status]; return <article key={a.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
          {a.donation.food_image && <img src={a.donation.food_image} alt={`Donated ${a.donation.title}`} className="h-48 w-full object-cover" />}
          <div className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Pickup #{a.id}</p><h3 className="mt-1 text-xl font-bold">{a.donation.title}</h3></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-800">{a.volunteer_assignment_status.replace('_', ' ')}</span></div>
            <p className="mt-2 text-sm text-slate-600">{a.donation.description}</p><div className="mt-4 space-y-1 rounded-xl bg-slate-50 p-3 text-sm"><p><strong>Pickup:</strong> {a.donation.pickup_address || 'Address not provided'}</p>{a.donation.pickup_window_start && a.donation.pickup_window_end && <p><strong>Pickup window:</strong> {new Date(a.donation.pickup_window_start).toLocaleString()} – {new Date(a.donation.pickup_window_end).toLocaleTimeString()}</p>}<p><strong>Donor:</strong> {a.donation.donor_name || 'Donor'}</p>{a.donation.donor_phone && <p><strong>Phone:</strong> <a className="text-emerald-800 underline" href={`tel:${a.donation.donor_phone}`}>{a.donation.donor_phone}</a></p>}<p><strong>Deliver to:</strong> {a.ngo_name}</p></div>
            {action && <div className="mt-4 flex flex-wrap gap-2"><button disabled={busy === a.id} onClick={() => void updateStage(a, action.value)} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{busy === a.id ? 'Updating…' : action.label}</button>{a.volunteer_assignment_status === 'pending' && <button disabled={busy === a.id} onClick={() => void updateStage(a, 'declined')} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Decline</button>}</div>}
            {a.volunteer_assignment_status === 'arrived' && <form onSubmit={(e) => { e.preventDefault(); void submitPickupCode(a); }} className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4"><label htmlFor={`otp-${a.id}`} className="block text-sm font-bold text-amber-950">Enter donor’s pickup code</label><p className="mt-1 text-xs text-amber-900">Ask the donor to read the code to you in person. This confirms collection.</p><div className="mt-3 flex gap-2"><input id={`otp-${a.id}`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={codes[a.id] || ''} onChange={(e) => setCodes((current) => ({ ...current, [a.id]: e.target.value.replace(/\D/g, '').slice(0, 6) }))} className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 tracking-[.3em]" placeholder="000000" /><button disabled={busy === a.id} className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Verify</button></div></form>}
            {a.volunteer_assignment_status === 'collected' && <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm font-medium text-blue-900">Collection confirmed by donor code. Transport the food to the NGO; the NGO will record final receipt.</p>}
            {a.donation.status === 'claimed' && ['en_route', 'arrived'].includes(a.volunteer_assignment_status) && a.donation.pickup_window_end && Date.now() >= new Date(a.donation.pickup_window_end).getTime() && <button disabled={busy === a.id} onClick={() => void reportMissedPickup(a)} className="mt-4 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Report missed pickup</button>}
          </div></article>; })}
      </div>}
      <h2 className="mb-4 text-xl font-bold">Assignment history</h2>
      {history.length === 0 ? <p className="rounded-xl bg-white p-5 text-sm text-slate-500">Completed and closed assignments will be kept here.</p> : <div className="space-y-3">{history.map((a) => { const label = a.donation.status === 'delivered' ? 'Delivered' : a.volunteer_assignment_status.replace('_', ' '); return <article key={a.id} className="rounded-xl border bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold">{a.donation.title}</p><p className="text-sm text-slate-500">{a.ngo_name} · {new Date(a.claimed_at).toLocaleDateString()}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${a.donation.status === 'delivered' ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-700'} capitalize`}>{label}</span></div>{a.donation.status === 'delivered' && <PickupFeedback pickupId={a.id} />}</article>; })}</div>}
    </div>
  </main>;
}
