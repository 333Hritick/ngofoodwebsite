import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ArrowLeft, Download, Heart, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { downloadCsv, isWithinDateRange, recordAdminAction } from "./adminDataTools";

interface Donation {
  id: number;
  donor_name?: string;
  donor_email?: string;
  title: string;
  food_type: string;
  quantity: string;
  status: string;
  created_at: string;
  expiry_time: string;
}

const ADMIN_API = "https://ngofoodwebsite.onrender.com/api/admin-api";

export default function AdminDonations() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const fetchDonations = async () => {
      try {
        const res = await axios.get(`${ADMIN_API}/donations/`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("adminToken")}` },
        });
        setDonations(res.data.results || res.data || []);
      } catch (fetchError) {
        console.error("Error fetching donations", fetchError);
        setError("Could not load donations. Try refreshing the page.");
      } finally {
        setLoading(false);
      }
    };
    void fetchDonations();
  }, []);

  const filtered = useMemo(() => donations.filter((donation) => {
    const matchesStatus = status === "all" || donation.status === status;
    const matchesDate = isWithinDateRange(donation.created_at, from, to);
    const searchText = `${donation.title} ${donation.donor_name ?? ""} ${donation.donor_email ?? ""}`.toLowerCase();
    return matchesStatus && matchesDate && searchText.includes(query.trim().toLowerCase());
  }), [donations, status, from, to, query]);

  const exportFiltered = async () => {
    downloadCsv("foodshare-donations.csv", ["ID", "Food", "Donor", "Donor email", "Food type", "Quantity", "Status", "Created", "Best before"], filtered.map((d) => [d.id, d.title, d.donor_name, d.donor_email, d.food_type, d.quantity, d.status, d.created_at, d.expiry_time]));
    const token = localStorage.getItem("adminToken");
    if (token) {
      try { await recordAdminAction(token, { action: "exported", target_type: "donations", target_label: `${filtered.length} donation records`, details: "Exported filtered donation records as CSV" }); }
      catch (exportError) { console.error("Could not record CSV export in audit history", exportError); }
    }
  };

  const inputClass = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";
  if (loading) return <div className="min-h-screen bg-slate-50 p-8 text-slate-600">Loading donation records…</div>;

  return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link to="/admin-dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-green-800"><ArrowLeft size={16} />Admin dashboard</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-[.15em] text-green-700">Operations / reports</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Donation records</h1><p className="mt-2 text-slate-500">Filter donation activity and export the matching records.</p></div>
        <button onClick={exportFiltered} disabled={!filtered.length} className="inline-flex items-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-50"><Download size={17} />Export {filtered.length} rows</button>
      </div>

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_auto] xl:items-end">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Search
          <span className="relative mt-1.5 block"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Food, donor, email" className={`${inputClass} w-full pl-9`} /></span>
        </label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status<select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} mt-1.5 w-full`}><option value="all">All statuses</option><option value="available">Available</option><option value="claimed">Claimed</option><option value="picked_up">Picked up</option><option value="delivered">Delivered</option></select></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Created from<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Created to<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <button onClick={() => { setStatus("all"); setFrom(""); setTo(""); setQuery(""); }} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Clear</button>
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-slate-500"><span>{filtered.length} of {donations.length} donations</span><span>Filtered by creation date</span></div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? <div className="p-8 text-center text-rose-700">{error}</div> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Food", "Donor", "Food type", "Quantity", "Status", "Created", "Best before"].map((heading) => <th key={heading} className="px-5 py-4 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{filtered.map((donation) => <tr key={donation.id} className="transition hover:bg-slate-50/80">
            <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">{donation.title}</td><td className="px-5 py-4"><div className="font-medium text-slate-700">{donation.donor_name || "—"}</div><div className="text-xs text-slate-400">{donation.donor_email || ""}</div></td><td className="whitespace-nowrap px-5 py-4 capitalize text-slate-600">{donation.food_type?.replace(/_/g, " ") || "—"}</td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{donation.quantity || "—"}</td><td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{donation.status?.replace(/_/g, " ") || "Unknown"}</span></td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{donation.created_at ? new Date(donation.created_at).toLocaleDateString() : "—"}</td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{donation.expiry_time ? new Date(donation.expiry_time).toLocaleString() : "—"}</td>
          </tr>)}</tbody>
        </table>{!filtered.length && <div className="p-10 text-center"><Heart size={28} className="mx-auto mb-3 text-slate-300" /><p className="font-semibold text-slate-700">No donations match these filters</p><p className="mt-1 text-sm text-slate-500">Change the date range or clear the search.</p></div>}</div>}
      </div>
    </div>
  </main>;
}
