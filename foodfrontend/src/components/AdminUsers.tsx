import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ArrowLeft, Building2, Download, Search, ShieldCheck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { downloadCsv, isWithinDateRange, recordAdminAction } from "./adminDataTools";

interface AdminUserRecord {
  id: number;
  email: string;
  role: "donor" | "ngo" | "admin" | string;
  full_name: string;
  phone: string;
  organization_name: string;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

const ADMIN_API = "https://ngofoodwebsite.onrender.com/api/admin-api";

export default function AdminUsers() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("all");
  const [accountStatus, setAccountStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await axios.get(`${ADMIN_API}/users/`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("adminToken")}` },
        });
        setUsers(response.data.results || response.data || []);
      } catch (fetchError) {
        console.error("Failed to load admin user records", fetchError);
        setError("Could not load user records. Try refreshing the page.");
      } finally {
        setLoading(false);
      }
    };
    void fetchUsers();
  }, []);

  const filtered = useMemo(() => users.filter((user) => {
    const matchesRole = role === "all" || user.role === role;
    const matchesStatus = accountStatus === "all" || (accountStatus === "active" ? user.is_active : !user.is_active);
    const matchesDate = isWithinDateRange(user.date_joined, from, to);
    const text = `${user.full_name} ${user.email} ${user.organization_name} ${user.phone}`.toLowerCase();
    return matchesRole && matchesStatus && matchesDate && text.includes(query.trim().toLowerCase());
  }), [users, role, accountStatus, from, to, query]);

  const donorCount = users.filter((user) => user.role === "donor").length;
  const ngoCount = users.filter((user) => user.role === "ngo").length;
  const activeCount = users.filter((user) => user.is_active).length;

  const exportFiltered = async () => {
    downloadCsv("foodshare-users.csv", ["ID", "Name", "Email", "Role", "Organization", "Phone", "Account status", "Joined", "Last login"], filtered.map((user) => [user.id, user.full_name, user.email, user.role, user.organization_name, user.phone, user.is_active ? "Active" : "Inactive", user.date_joined, user.last_login || "Never"]));
    const token = localStorage.getItem("adminToken");
    if (token) {
      try { await recordAdminAction(token, { action: "exported", target_type: "users", target_label: `${filtered.length} user records`, details: "Exported filtered user records as CSV" }); }
      catch (exportError) { console.error("Could not record CSV export in audit history", exportError); }
    }
  };

  const inputClass = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";
  if (loading) return <div className="min-h-screen bg-slate-50 p-8 text-slate-600">Loading user records…</div>;

  return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link to="/admin-dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-green-800"><ArrowLeft size={16} />Admin dashboard</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-[.15em] text-green-700">Operations / directory</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">User records</h1><p className="mt-2 text-slate-500">Review account details, organization affiliation, and recent access.</p></div>
        <button onClick={exportFiltered} disabled={!filtered.length} className="inline-flex items-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-50"><Download size={17} />Export {filtered.length} rows</button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Summary icon={Users} label="All accounts" value={users.length} tone="bg-green-100 text-green-800" />
        <Summary icon={Building2} label="Donor / NGO accounts" value={`${donorCount} / ${ngoCount}`} tone="bg-blue-100 text-blue-800" />
        <Summary icon={ShieldCheck} label="Active accounts" value={activeCount} tone="bg-emerald-100 text-emerald-800" />
      </div>

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto] xl:items-end">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Search
          <span className="relative mt-1.5 block"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email, NGO, phone" className={`${inputClass} w-full pl-9`} /></span>
        </label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Role<select value={role} onChange={(e) => setRole(e.target.value)} className={`${inputClass} mt-1.5 w-full`}><option value="all">All roles</option><option value="donor">Donor</option><option value="ngo">NGO</option><option value="admin">Admin</option></select></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account<select value={accountStatus} onChange={(e) => setAccountStatus(e.target.value)} className={`${inputClass} mt-1.5 w-full`}><option value="all">All accounts</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Joined from<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Joined to<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputClass} mt-1.5 w-full`} /></label>
        <button onClick={() => { setRole("all"); setAccountStatus("all"); setFrom(""); setTo(""); setQuery(""); }} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Clear</button>
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-slate-500"><span>{filtered.length} of {users.length} user records</span><span>Filtered by account creation date</span></div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? <div className="p-8 text-center text-rose-700">{error}</div> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["User", "Role", "Organization", "Phone", "Account", "Joined", "Last login"].map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-4 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{filtered.map((user) => <tr key={user.id} className="transition hover:bg-slate-50/80">
            <td className="px-5 py-4"><div className="font-semibold text-slate-900">{user.full_name || "Name not provided"}</div><div className="text-xs text-slate-500">{user.email}</div><div className="mt-1 text-[11px] text-slate-400">ID {user.id}</div></td>
            <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase ${user.role === "ngo" ? "bg-blue-100 text-blue-800" : user.role === "admin" ? "bg-violet-100 text-violet-800" : "bg-green-100 text-green-800"}`}>{user.role}</span></td>
            <td className="px-5 py-4 text-slate-600">{user.organization_name || "—"}</td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{user.phone || "—"}</td>
            <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${user.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{user.is_active ? "Active" : "Inactive"}</span></td>
            <td className="whitespace-nowrap px-5 py-4 text-slate-600">{user.date_joined ? new Date(user.date_joined).toLocaleDateString() : "—"}</td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{user.last_login ? new Date(user.last_login).toLocaleString() : "Never"}</td>
          </tr>)}</tbody>
        </table>{!filtered.length && <div className="p-10 text-center"><Users size={28} className="mx-auto mb-3 text-slate-300" /><p className="font-semibold text-slate-700">No users match these filters</p><p className="mt-1 text-sm text-slate-500">Adjust your search or clear the filters.</p></div>}</div>}
      </div>
      <p className="mt-3 text-xs text-slate-400">User records are read-only in this view. Account changes should be made through approved admin workflows.</p>
    </div>
  </main>;
}

function Summary({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number | string; tone: string }) {
  return <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span><div><p className="text-sm text-slate-500">{label}</p><p className="mt-0.5 text-2xl font-semibold text-slate-950">{value}</p></div></div>;
}
