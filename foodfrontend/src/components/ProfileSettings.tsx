import { useEffect, useState } from 'react';
import { BadgeCheck, Clock3, PencilLine, Save, UserRound, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';

interface EditableProfile {
  email: string;
  full_name: string;
  phone: string;
  address: string;
  organization_name: string;
}

interface NGODetails {
  registration_number?: string;
  verification_status?: string;
  is_verified?: boolean;
}

const emptyProfile: EditableProfile = { email: '', full_name: '', phone: '', address: '', organization_name: '' };

export default function ProfileSettings() {
  const { user, reloadUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<EditableProfile>(emptyProfile);
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [ngoDetails, setNgoDetails] = useState<NGODetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    api.get('/profile').then(({ data }) => {
      if (!active) return;
      setProfile({
        email: data.email || '',
        full_name: data.profile?.full_name || '',
        phone: data.profile?.phone || '',
        address: data.profile?.address || '',
        organization_name: data.profile?.organization_name || data.ngo_details?.organization_name || '',
      });
      setNgoDetails(data.ngo_details || null);
      setPending(data.pending_profile_change || null);
    }).catch((e) => {
      if (active) setError(e.response?.data?.error || 'Could not load your profile. Try again.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open]);

  const update = (key: keyof EditableProfile, value: string) => setProfile((current) => ({ ...current, [key]: value }));

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const { data, status } = await api.patch('/profile', profile);
      if (user?.role === 'ngo' || status === 202) {
        setPending(data.pending_profile_change || null);
        setNotice('Your changes were sent to the admin for review. Your current profile stays active until approval.');
      } else {
        await reloadUser();
        setNotice('Your profile has been updated.');
      }
      setEditing(false);
    } catch (e: any) {
      const response = e.response?.data;
      const firstError = response && typeof response === 'object'
        ? Object.values(response).flat().find((value) => typeof value === 'string')
        : null;
      setError(typeof firstError === 'string' ? firstError : 'Could not save your profile. Check the details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const pendingValues = pending?.proposed_data as Record<string, unknown> | undefined;

  return <>
    <button type="button" onClick={() => { setOpen(true); setEditing(false); setError(''); setNotice(''); }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
      <UserRound size={17} /> Profile
    </button>
    {open && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="profile-settings-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-6 py-5">
          <div><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">Account settings</p><h2 id="profile-settings-title" className="mt-1 text-2xl font-bold text-slate-950">Your profile</h2><p className="mt-1 text-sm text-slate-500">Review the contact details connected to your account.</p></div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close profile" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
        </header>
        <div className="space-y-5 p-6">
          {user?.role === 'ngo' && <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><Clock3 className="mt-0.5 shrink-0" size={19} /><div><p className="font-semibold">NGO profile changes require admin approval</p><p className="mt-1 text-amber-900">Your current details remain active until an admin approves the request.</p></div></div>}
          {pendingValues && user?.role === 'ngo' && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4"><p className="flex items-center gap-2 font-semibold text-blue-950"><Clock3 size={17} />Change request pending</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{Object.entries(pendingValues).map(([key, value]) => <div key={key}><dt className="capitalize text-blue-700">{key.replace(/_/g, ' ')}</dt><dd className="break-words font-medium text-blue-950">{String(value)}</dd></div>)}</dl></div>}
          {loading ? <div className="py-10 text-center text-sm text-slate-500">Loading profile…</div> : !editing ? <>
            <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">{user?.role === 'ngo' ? 'Organization account' : 'Donor account'}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{user?.role === 'ngo' ? profile.organization_name || 'Organization details' : profile.full_name || 'Donor profile'}</h3></div><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold capitalize text-emerald-800">{user?.role}</span></div>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{[
                ['Account email', profile.email],
                [user?.role === 'ngo' ? 'Contact person' : 'Full name', profile.full_name],
                ['Mobile number', profile.phone],
                ...(user?.role === 'ngo' ? [['Organization name', profile.organization_name] as [string, string]] : []),
                ['Address', profile.address],
              ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900">{value || 'Not provided'}</dd></div>)}</dl>
              {user?.role === 'ngo' && ngoDetails && <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">NGO registration number</p><p className="mt-1 text-sm font-medium text-slate-900">{ngoDetails.registration_number || 'Not provided'}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Verification status</p><p className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${ngoDetails.is_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{ngoDetails.is_verified ? 'Verified' : ngoDetails.verification_status || 'Pending review'}</p></div></div>}
            </section>
            {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><BadgeCheck size={18} />{notice}</p>}
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            <div className="flex justify-end border-t border-slate-100 pt-4"><button type="button" onClick={() => { setEditing(true); setNotice(''); setError(''); }} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800"><PencilLine size={17} />Edit profile</button></div>
          </> : <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Account email<input required type="email" autoComplete="email" value={profile.email} onChange={(e) => update('email', e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
              <label className="text-sm font-semibold text-slate-700">{user?.role === 'ngo' ? 'Contact person' : 'Full name'}<input required value={profile.full_name} onChange={(e) => update('full_name', e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
              <label className="text-sm font-semibold text-slate-700">Mobile number<input type="tel" autoComplete="tel" value={profile.phone} onChange={(e) => update('phone', e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
              {user?.role === 'ngo' && <label className="text-sm font-semibold text-slate-700">Organization name<input required value={profile.organization_name} onChange={(e) => update('organization_name', e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>}
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Address<textarea rows={3} value={profile.address} onChange={(e) => update('address', e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
            </div>
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><BadgeCheck size={18} />{notice}</p>}
            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4"><button type="button" onClick={() => { setEditing(false); setError(''); }} className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold text-slate-700">Cancel</button><button type="submit" disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"><Save size={17} />{saving ? 'Saving…' : user?.role === 'ngo' ? 'Submit for approval' : 'Save changes'}</button></div>
          </form>}
        </div>
      </section>
    </div>}
  </>;
}
