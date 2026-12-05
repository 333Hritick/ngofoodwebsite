import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { AlertTriangle, ArrowLeft, Clock3, Download, PackageCheck, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { downloadCsv, isWithinDateRange, recordAdminAction } from "./adminDataTools";

interface Pickup {
  id: number;
  donation: { id: number; title: string; expiry_time?: string };
  donor_name: string;
  ngo_name: string;
  status: string;
  claimed_at: string;
}

const ADMIN_API = "https://ngofoodwebsite.onrender.com/api/admin-api";
const STALLED_AFTER_HOURS = 24;

export default function AdminPickups() {
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const fetchPickups = async () => {
      try {
        const res = await axios.get(`${ADMIN_API}/pickups/`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("adminToken")}` },
        });
        setPickups(res.data.results || res.data || []);
      } catch (fetchError) {
        console.error("Error fetching pickups", fetchError);
        setError("Could not load pickups. Try refreshing the page.");
      } finally {
        setLoading(false);
      }
    };
    void fetchPickups();
  }, []);

  const filtered = useMemo(() => pickups.filter((pickup) => {
    const matchesStatus = status === "all" || pickup.status === status;
    const matchesDate = isWithinDateRange(pickup.claimed_at, from, to);
    const text = `${pickup.donation?.title ?? ""} ${pickup.donor_name ?? ""} ${pickup.ngo_name ?? ""}`.toLowerCase();
    return matchesStatus && matchesDate && text.includes(query.trim().toLowerCase());
  }), [pickups, status, from, to, query]);

  const isStalled = (pickup: Pickup) => pickup.status === "claimed" && Date.now() - new Date(pickup.claimed_at).getTime() >= STALLED_AFTER_HOURS * 60 * 60 * 1000;
  const stalledPickups = filtered.filter(isStalled);

  const exportFiltered = async () => {
    downloadCsv("foodshare-pickups.csv", ["Pickup ID", "Donation", "Donor", "NGO", "Status", "Claimed at", "Stalled"], filtered.map((p) => [p.id, p.donation?.title, p.donor_name, p.ngo_name, p.status, p.claimed_at, isStalled(p) ? "Yes" : "No"]));
    const token = localStorage.getItem("adminToken");
    if (token) {
      try { await recordAdminAction(token, { action: "exported", target_type: "pickups", target_label: `${filtered.length} pickup records`, details: "Exported filtered pickup records as CSV" }); }
      catch (exportError) { console.error("Could not record CSV export in audit history", exportError); }
    }
  };

  const inputClass = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";
  if (loading) return <div className="min-h-screen bg-slate-50 p-8 text-slate-600">Loading pickup records…</div>;

  return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link to="/admin-dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-green-800"><ArrowLeft size={16} />Admin dashboard</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-[.15em] text-green-700">Operations / logistics</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Pickup monitoring</h1><p className="mt-2 text-slate-500">Track handoffs and identify claims that may need follow-up.</p></div>
        <button onClick={exportFiltered} disabled={!filtered.length} className="inline-flex items-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-50"><Download size={17} />Export {filtered.length} rows</button>
      </div>

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_auto] xl:items-end">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Search
          <span className="relative mt-1.5 block"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Food, donor, NGO" className={`${inputClass} w-full pl-9`} /></span>
        </label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status<select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} mt-1.5 w-full`}><option value="all">All statuses</option><option value="claimed">Claimed</option><option value="picked_up">Picked up</option><option value="delivered">Delivered</option></select></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Claimed from<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Claimed to<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <button onClick={() => { setStatus("all"); setFrom(""); setTo(""); setQuery(""); }} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Clear</button>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-sm font-medium text-slate-500"><PackageCheck size={17} className="text-green-700" />Matching pickups</div><p className="mt-3 text-3xl font-semibold text-slate-950">{filtered.length}</p></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-center gap-2 text-sm font-medium text-amber-800"><AlertTriangle size={17} />Potentially stalled</div><p className="mt-3 text-3xl font-semibold text-amber-950">{stalledPickups.length}</p><p className="mt-1 text-xs text-amber-800">Claimed over {STALLED_AFTER_HOURS} hours ago, still awaiting pickup</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-sm font-medium text-slate-500"><Clock3 size={17} className="text-blue-700" />Awaiting collection</div><p className="mt-3 text-3xl font-semibold text-slate-950">{filtered.filter((p) => p.status === "claimed").length}</p></div>
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-slate-500"><span>{filtered.length} of {pickups.length} pickups</span><span>Filtered by claim date</span></div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? <div className="p-8 text-center text-rose-700">{error}</div> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Food offer", "Donor", "NGO", "Status", "Claimed", "Attention"].map((heading) => <th key={heading} className="px-5 py-4 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{filtered.map((pickup) => <tr key={pickup.id} className="transition hover:bg-slate-50/80">
            <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">{pickup.donation?.title || `Pickup #${pickup.id}`}</td><td className="px-5 py-4 text-slate-600">{pickup.donor_name || "—"}</td><td className="px-5 py-4 text-slate-600">{pickup.ngo_name || "—"}</td><td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{pickup.status?.replace(/_/g, " ") || "Unknown"}</span></td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{pickup.claimed_at ? new Date(pickup.claimed_at).toLocaleString() : "—"}</td><td className="px-5 py-4">{isStalled(pickup) ? <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900"><AlertTriangle size={13} />Follow up</span> : <span className="text-slate-400">—</span>}</td>
          </tr>)}</tbody>
        </table>{!filtered.length && <div className="p-10 text-center text-sm text-slate-500">No pickups match these filters.</div>}</div>}
      </div>
      <p className="mt-3 text-xs text-slate-400">“Potentially stalled” is a follow-up signal based on pickup status and claim time, not confirmation that the pickup failed.</p>
    </div>
  </main>;
}
