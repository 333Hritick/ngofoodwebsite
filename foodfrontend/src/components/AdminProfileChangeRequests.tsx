import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { BadgeCheck, Building2, Clock3, RefreshCw, XCircle } from 'lucide-react';

interface ProfileChangeRequest {
  id: number;
  email: string;
  organization_name: string;
  current_data: Record<string, string | null>;
  proposed_data: Record<string, string>;
  requested_at: string;
}

const API_ROOT = import.meta.env.VITE_API_BASE_URL || 'https://ngofoodwebsite.onrender.com/api';

export default function AdminProfileChangeRequests({ token }: { token: string | null }) {
  const [requests, setRequests] = useState<ProfileChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const loadRequests = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await axios.get(`${API_ROOT}/admin-api/profile-change-requests/`, { headers: { Authorization: `Bearer ${token}` } });
      setRequests(response.data.results || response.data || []);
    } catch (error: any) {
      setMessage(error.response?.data?.detail || 'Could not load profile change requests. Deploy the backend update and apply its migration.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void loadRequests(); }, [loadRequests]);

  const review = async (id: number, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    setMessage('');
    try {
      await axios.post(`${API_ROOT}/admin-api/profile-change-requests/${id}/review/`, { decision }, { headers: { Authorization: `Bearer ${token}` } });
      setRequests((current) => current.filter((item) => item.id !== id));
      setMessage(decision === 'approved' ? 'NGO profile update approved and applied.' : 'NGO profile update rejected.');
    } catch (error: any) {
      setMessage(error.response?.data?.error || 'Could not review this request. Refresh and try again.');
    } finally {
      setBusyId(null);
    }
  };

  return <section className="my-7 overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 bg-violet-50/70 px-5 py-4 sm:px-6">
      <div><p className="text-xs font-bold uppercase tracking-[.14em] text-violet-700">Governance queue</p><h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-slate-950"><Building2 size={19} />NGO profile changes <span className="rounded-full bg-violet-200 px-2 py-0.5 text-xs text-violet-900">{requests.length}</span></h2></div>
      <button type="button" onClick={() => void loadRequests()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm font-semibold text-violet-900 disabled:opacity-60"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Refresh</button>
    </header>
    {message && <p role="status" className="border-b border-slate-100 px-5 py-3 text-sm text-slate-700 sm:px-6">{message}</p>}
    {loading ? <p className="p-6 text-sm text-slate-500">Loading requests…</p> : requests.length === 0 ? <div className="p-8 text-center"><BadgeCheck className="mx-auto text-emerald-600" size={28} /><p className="mt-2 font-semibold text-slate-800">No profile changes waiting for review</p><p className="mt-1 text-sm text-slate-500">New NGO requests will appear here.</p></div> : <div className="divide-y divide-slate-100">{requests.map((request) => <article key={request.id} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-slate-950">{request.organization_name || request.email}</h3><p className="text-sm text-slate-500">{request.email}</p></div><span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"><Clock3 size={13} />Requested {new Date(request.requested_at).toLocaleDateString()}</span></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">{Object.entries(request.proposed_data).map(([key, value]) => <div key={key} className="rounded-xl border border-slate-200 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{key.replace(/_/g, ' ')}</p><p className="mt-2 break-words text-sm text-slate-500"><span className="font-semibold">Current:</span> {request.current_data[key] || 'Not set'}</p><p className="mt-1 break-words text-sm text-slate-900"><span className="font-semibold">Requested:</span> {value}</p></div>)}</div>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" disabled={busyId === request.id} onClick={() => void review(request.id, 'rejected')} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"><XCircle size={16} />Reject</button><button type="button" disabled={busyId === request.id} onClick={() => void review(request.id, 'approved')} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"><BadgeCheck size={16} />{busyId === request.id ? 'Saving…' : 'Approve changes'}</button></div>
    </article>)}</div>}
  </section>;
}
