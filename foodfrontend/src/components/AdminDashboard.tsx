import { useEffect, useState } from "react";
import {
  Users,
  Heart,
  LogOut,
  Home,
  ClipboardList,
  UserPlus,
  Building2,
  Clock3,
  RefreshCw,
  AlertTriangle,
  History,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import DashboardInsights from "./DashboardInsights";
import AdminProfileChangeRequests from "./AdminProfileChangeRequests";

interface NGO {
  id: number;
  organization_name: string;
  email: string;
  registration_number: string;
  status: string;
  is_verified: boolean;
  ai_trust_score: number;
  ai_verified: boolean;
  ai_analysis: string;
  registration_certificate: string | null;
}

interface AdminDonation {
  id: number;
  title: string;
  status: string;
  expiry_time: string;
}

interface AdminPickup {
  id: number;
  donation?: { title?: string };
  status: string;
  claimed_at: string;
  donor_name?: string;
  ngo_name?: string;
}

interface AuditEvent {
  id: number;
  actor_email: string;
  action: string;
  target_type: string;
  target_label: string;
  details: string;
  created_at: string;
}

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    donors: 0,
    activeNgos: 0,
    donations: 0,
    availableDonations: 0,
    deliveredDonations: 0,
    pendingPickups: 0,
    volunteers: 0,
  });

  const [ngos, setNgos] = useState<NGO[]>([]);
  const [donations, setDonations] = useState<AdminDonation[]>([]);
  const [pickups, setPickups] = useState<AdminPickup[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [auditUnavailable, setAuditUnavailable] = useState(false);
  const [selectedNGO, setSelectedNGO] = useState<NGO | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [verifyingNGOId, setVerifyingNGOId] = useState<number | null>(null);
  const [aiVerificationError, setAIVerificationError] = useState("");

  const token = localStorage.getItem("adminToken");

  useEffect(() => {
    if (!token) {
      navigate("/admin-login");
      return;
    }

    const loadData = async () => {
      try {
        await fetchStats();
        await fetchNGOs();
        await Promise.all([fetchDonations(), fetchPickups(), fetchAuditEvents()]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [token]);

  const fetchStats = async () => {
    try {
      const res = await axios.get(
        "https://ngofoodwebsite.onrender.com/api/admin-api/stats/",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setStats({
        donors: res.data.total_donors || 0,
        activeNgos: res.data.active_ngos || 0,
        donations: res.data.total_donations || 0,
        availableDonations: res.data.available_donations || 0,
        deliveredDonations: res.data.delivered_donations || 0,
        pendingPickups: res.data.pending_pickups || 0,
        volunteers: res.data.pending_volunteers || 0,
      });
    } catch (err: any) {
      console.error(err.response?.data || err.message);
    }
  };

  const fetchNGOs = async () => {
    try {
      const res = await axios.get(
        "https://ngofoodwebsite.onrender.com/api/admin-api/ngos/",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setNgos(res.data || []);
    } catch (err: any) {
      console.error(err.response?.data || err.message);
    }
  };

  const fetchDonations = async () => {
    try {
      const res = await axios.get("https://ngofoodwebsite.onrender.com/api/admin-api/donations/", { headers: { Authorization: `Bearer ${token}` } });
      setDonations(res.data.results || res.data || []);
    } catch (err: any) { console.error(err.response?.data || err.message); }
  };

  const fetchPickups = async () => {
    try {
      const res = await axios.get("https://ngofoodwebsite.onrender.com/api/admin-api/pickups/", { headers: { Authorization: `Bearer ${token}` } });
      setPickups(res.data.results || res.data || []);
    } catch (err: any) { console.error(err.response?.data || err.message); }
  };

  const fetchAuditEvents = async () => {
    try {
      const res = await axios.get("https://ngofoodwebsite.onrender.com/api/admin-api/audit/", { headers: { Authorization: `Bearer ${token}` } });
      setAuditEvents(res.data.results || res.data || []);
      setAuditUnavailable(false);
    } catch (err: any) { setAuditUnavailable(true); console.error(err.response?.data || err.message); }
  };

  const refreshDashboard = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchNGOs(), fetchDonations(), fetchPickups(), fetchAuditEvents()]);
    setRefreshing(false);
  };

  const approveNGO = async (id: number) => {
    try {
      await axios.post(
        `https://ngofoodwebsite.onrender.com/api/admin-api/ngos/${id}/approve/`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      alert("NGO Approved Successfully ");
      await Promise.all([fetchNGOs(), fetchAuditEvents()]);
    } catch (err: any) {
      console.error(err.response?.data || err.message);
      alert("Approval failed ");
    }
  };

  const rejectNGO = async (id: number) => {
    try {
      await axios.post(
        `https://ngofoodwebsite.onrender.com/api/admin-api/ngos/${id}/reject/`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      alert("NGO Rejected ");
      await Promise.all([fetchNGOs(), fetchAuditEvents()]);
    } catch (err: any) {
      console.error(err.response?.data || err.message);
      alert("Reject failed ");
    }
  };

  const runNGOAIReview = async (ngo: NGO) => {
    setVerifyingNGOId(ngo.id);
    setAIVerificationError("");
    try {
      const response = await axios.post(
        "https://ngofoodwebsite.onrender.com/api/admin/ai-verify-ngo/",
        { ngo_id: ngo.id },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const result = response.data.ai_result;
      const updated = { ...ngo, ai_trust_score: result.confidence, ai_verified: result.is_realistic, ai_analysis: result.reason };
      setNgos((current) => current.map((item) => item.id === ngo.id ? updated : item));
      setSelectedNGO(updated);
    } catch (err: any) {
      const message = err.response?.data?.error || "AI screening failed. Check the backend OpenAI key, available credits, and logs.";
      setAIVerificationError(message);
    } finally {
      setVerifyingNGOId(null);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    navigate("/admin-login");
  };

  const filteredNGOs = ngos.filter((ngo) => ngo.status === filter);
  const now = Date.now();
  const soon = now + 24 * 60 * 60 * 1000;
  const expiredDonations = donations.filter((donation) => donation.status === "available" && new Date(donation.expiry_time).getTime() < now);
  const expiringDonations = donations.filter((donation) => {
    const expiry = new Date(donation.expiry_time).getTime();
    return donation.status === "available" && expiry >= now && expiry <= soon;
  });
  const stalledPickups = pickups.filter((pickup) => pickup.status === "claimed" && now - new Date(pickup.claimed_at).getTime() >= 24 * 60 * 60 * 1000);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-xl font-semibold">
        Loading Admin Dashboard...
      </div>
    );
  }

  return (
  <div className="min-h-screen bg-gray-100 lg:flex">
    
    {/* Mobile Header */}
    <div className="flex items-center justify-between bg-green-700 p-4 text-white lg:hidden">
      <h2 className="text-xl font-bold">Admin Panel</h2>

      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="rounded bg-green-800 px-3 py-2"
      >
        ☰
      </button>
    </div>

    {/* Sidebar */}
    <aside
      className={`
        fixed left-0 top-0 z-50 h-full w-64 transform bg-green-700 p-5 text-white transition-transform duration-300
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        lg:static lg:translate-x-0
      `}
    >
      <h2 className="mb-8 text-2xl font-bold">Admin Panel</h2>

      <nav className="space-y-4">
        <Link
          to="/admin-dashboard"
          className="flex items-center gap-2 rounded p-2 hover:bg-green-800"
        >
          <Home /> Dashboard
        </Link>

        <Link
          to="/admin-users"
          className="flex items-center gap-2 rounded p-2 hover:bg-green-800"
        >
          <Users /> Users
        </Link>

        <Link
          to="/admin-donations"
          className="flex items-center gap-2 rounded p-2 hover:bg-green-800"
        >
          <Heart /> Donations
        </Link>

        <Link
          to="/admin-pickups"
          className="flex items-center gap-2 rounded p-2 hover:bg-green-800"
        >
          <ClipboardList /> Pickups
        </Link>

        <Link
          to="/admin-volunteers"
          className="flex items-center gap-2 rounded p-2 hover:bg-green-800"
        >
          <UserPlus /> Volunteers
        </Link>
      </nav>

      <button
        onClick={handleLogout}
        className="mt-10 flex w-full items-center justify-center gap-2 rounded bg-red-500 px-4 py-2 hover:bg-red-600"
      >
        <LogOut /> Logout
      </button>
    </aside>

    {/* Main Content */}
    <main className="flex-1 p-4 sm:p-6">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[.16em] text-green-700">Platform operations</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-950 sm:text-3xl">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">{new Date().toLocaleDateString(undefined, { dateStyle: "medium" })}</div>
          <button type="button" onClick={refreshDashboard} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl bg-green-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-green-900 disabled:cursor-wait disabled:opacity-70"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />{refreshing ? "Refreshing" : "Refresh data"}</button>
        </div>
      </div>

      <DashboardInsights
        eyebrow="Operations intelligence"
        title="FoodShare at a glance"
        description="Monitor community participation, food donation flow, pickup demand, and organization reviews using the latest available platform totals."
        metrics={[
          { label: "Donors", value: stats.donors, note: "registered donor accounts", icon: Users, tone: "bg-green-100 text-green-800" },
          { label: "Active NGOs", value: stats.activeNgos, note: "approved organizations", icon: Building2, tone: "bg-blue-100 text-blue-800" },
          { label: "Food donations", value: stats.donations, note: "all recorded offers", icon: Heart, tone: "bg-rose-100 text-rose-700" },
          { label: "Pending pickups", value: stats.pendingPickups, note: "awaiting coordination", icon: Clock3, tone: "bg-amber-100 text-amber-800" },
          { label: "Volunteer requests", value: stats.volunteers, note: "awaiting review", icon: UserPlus, tone: "bg-violet-100 text-violet-800" },
        ]}
        reports={[
          { label: "Donation flow", title: "Donation status overview", description: "Current available, delivered, and in-progress donation counts.", values: [
            { label: "Available", value: stats.availableDonations, color: "#84cc16" },
            { label: "In progress", value: Math.max(0, stats.donations - stats.availableDonations - stats.deliveredDonations), color: "#2563eb" },
            { label: "Delivered", value: stats.deliveredDonations, color: "#16a34a" },
          ] },
          { label: "NGO reviews", title: "Organization review queue", description: "Registration requests grouped by review status.", values: [
            { label: "Pending review", value: ngos.filter((ngo) => ngo.status === "pending").length, color: "#f59e0b" },
            { label: "Approved", value: ngos.filter((ngo) => ngo.status === "approved").length, color: "#16a34a" },
            { label: "Rejected", value: ngos.filter((ngo) => ngo.status === "rejected").length, color: "#ef4444" },
          ] },
        ]}
      />

      <AdminProfileChangeRequests token={token} />

      <section className="mb-7 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm sm:p-6" aria-labelledby="attention-heading">
        <div className="mb-4 flex items-start justify-between gap-4"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-amber-800"><AlertTriangle size={15} />Operations watch</p><h2 id="attention-heading" className="mt-1 text-lg font-semibold text-slate-950">Items that may need attention</h2></div><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-900">{expiredDonations.length + expiringDonations.length + stalledPickups.length} alerts</span></div>
        <div className="grid gap-3 md:grid-cols-3">
          <Link to="/admin-donations" className="rounded-xl border border-rose-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md"><div className="text-sm font-semibold text-rose-800">Expired, still available</div><div className="mt-2 text-3xl font-semibold text-slate-950">{expiredDonations.length}</div><p className="mt-1 text-xs text-slate-500">Offers past their best-before time</p></Link>
          <Link to="/admin-donations" className="rounded-xl border border-amber-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md"><div className="text-sm font-semibold text-amber-800">Expiring within 24 hours</div><div className="mt-2 text-3xl font-semibold text-slate-950">{expiringDonations.length}</div><p className="mt-1 text-xs text-slate-500">Available food that needs timely pickup</p></Link>
          <Link to="/admin-pickups" className="rounded-xl border border-blue-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md"><div className="text-sm font-semibold text-blue-800">Potentially stalled pickups</div><div className="mt-2 text-3xl font-semibold text-slate-950">{stalledPickups.length}</div><p className="mt-1 text-xs text-slate-500">Claimed over 24 hours ago and not marked picked up</p></Link>
        </div>
        <p className="mt-3 text-xs text-slate-500">These are follow-up signals based on current status and timestamps, not confirmation that a handoff failed.</p>
      </section>

      {/* NGO Requests */}
      <div className="rounded-xl bg-white p-4 shadow sm:p-6">
        <h2 className="mb-4 text-xl font-bold">NGO Requests</h2>

        {/* Filters */}
        <div className="mb-5 flex flex-wrap gap-3">
          <button
            onClick={() => setFilter("pending")}
            className={`rounded px-4 py-2 font-medium ${
              filter === "pending"
                ? "bg-yellow-500 text-white"
                : "bg-gray-200 text-gray-700"
            }`}
          >
            Pending
          </button>

          <button
            onClick={() => setFilter("approved")}
            className={`rounded px-4 py-2 font-medium ${
              filter === "approved"
                ? "bg-green-600 text-white"
                : "bg-gray-200 text-gray-700"
            }`}
          >
            Approved
          </button>

          <button
            onClick={() => setFilter("rejected")}
            className={`rounded px-4 py-2 font-medium ${
              filter === "rejected"
                ? "bg-red-600 text-white"
                : "bg-gray-200 text-gray-700"
            }`}
          >
            Rejected
          </button>
        </div>

        {filteredNGOs.length === 0 ? (
          <p className="text-gray-500">No NGOs found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border border-gray-200">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border p-3">Organization</th>
                  <th className="border p-3">Email</th>
                  <th className="border p-3">Status</th>
                  <th className="border p-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredNGOs.map((ngo) => (
                  <tr key={ngo.id} className="text-center">
                    <td
                      className="cursor-pointer border p-3 text-blue-600 underline"
                      onClick={() => setSelectedNGO(ngo)}
                    >
                      {ngo.organization_name}
                    </td>

                    <td className="border p-3 break-all">
                      {ngo.email}
                    </td>

                    <td className="border p-3 capitalize">
                      {ngo.status}
                    </td>

                    <td className="border p-3">
                      {ngo.status === "pending" ? (
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            onClick={() => approveNGO(ngo.id)}
                            className="rounded bg-green-600 px-3 py-2 text-white hover:bg-green-700"
                          >
                            Approve
                          </button>

                          <button
                            onClick={() => rejectNGO(ngo.id)}
                            className="rounded bg-red-600 px-3 py-2 text-white hover:bg-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      ) : ngo.status === "approved" ? (
                        <span className="font-bold text-green-600">
                          Approved
                        </span>
                      ) : (
                        <span className="font-bold text-red-600">
                          Rejected
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="audit-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-green-700"><History size={15} />Governance</p><h2 id="audit-heading" className="mt-1 text-lg font-semibold text-slate-950">Admin activity history</h2></div><span className="text-xs text-slate-500">Latest {auditEvents.length} recorded actions</span></div>
        {auditUnavailable ? <div className="px-6 py-8 text-sm text-amber-800">Persistent audit history is unavailable. Deploy the backend update and apply its database migration to turn it on.</div> : auditEvents.length ? <div className="divide-y divide-slate-100">{auditEvents.slice(0, 8).map((event) => <div key={event.id} className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-[1fr_1.3fr_auto] sm:items-center sm:px-6"><div><p className="font-semibold capitalize text-slate-800">{event.action} {event.target_type}</p><p className="text-xs text-slate-500">{event.target_label || event.details}</p></div><p className="text-xs text-slate-500">{event.actor_email}</p><time className="text-xs text-slate-400">{new Date(event.created_at).toLocaleString()}</time></div>)}</div> : <div className="px-6 py-8 text-sm text-slate-500">No admin actions have been recorded yet. NGO and volunteer decisions, and CSV exports will appear here.</div>}
      </section>
    </main>

    {/* NGO Detail Modal */}
    {selectedNGO && (() => {
      const certificateUrl = selectedNGO.registration_certificate
        ? selectedNGO.registration_certificate.startsWith("http")
          ? selectedNGO.registration_certificate
          : selectedNGO.registration_certificate.startsWith("/media/")
          ? `https://ngofoodwebsite.onrender.com${selectedNGO.registration_certificate}`
          : selectedNGO.registration_certificate.startsWith("/ngo_docs/")
          ? `https://ngofoodwebsite.onrender.com/media${selectedNGO.registration_certificate}`
          : `https://ngofoodwebsite.onrender.com/media/${selectedNGO.registration_certificate}`
        : null;

      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative max-h-[90vh] w-[95%] max-w-3xl overflow-y-auto rounded-xl bg-white p-6">
            
            <button
              onClick={() => setSelectedNGO(null)}
              className="absolute right-3 top-3 text-xl"
            >
              ✕
            </button>

            <h2 className="mb-4 text-2xl font-bold">
              {selectedNGO.organization_name}
            </h2>

            <div className="space-y-2 break-words">
              <p>
                <strong>Email:</strong> {selectedNGO.email}
              </p>

              <p>
                <strong>Registration No:</strong>{" "}
                {selectedNGO.registration_number}
              </p>

              <p>
                <strong>Status:</strong> {selectedNGO.status}
              </p>

              <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">AI screening</p><p className="mt-1 text-lg font-bold text-slate-900">{selectedNGO.ai_trust_score}/100 plausibility score</p></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${selectedNGO.ai_verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{selectedNGO.ai_verified ? "Higher plausibility" : "Needs manual review"}</span>
                </div>
                <p className="mt-2 text-sm leading-5 text-slate-700">{selectedNGO.ai_analysis || "AI screening has not run yet. Use the button to review the organization name and registration number."}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">This is a preliminary AI signal based on the submitted organization name and registration number. It does not prove the NGO is genuine or replace document checks.</p>
                {aiVerificationError && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{aiVerificationError}</p>}
                <button type="button" onClick={() => void runNGOAIReview(selectedNGO)} disabled={verifyingNGOId === selectedNGO.id} className="mt-3 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60">{verifyingNGOId === selectedNGO.id ? "Screening…" : "Run AI screening again"}</button>
              </div>
            </div>

            <div className="mt-5">
              <strong>Registration Certificate:</strong>

              {selectedNGO.registration_certificate ? (
                /\.pdf(?:[?#]|$)/i.test(selectedNGO.registration_certificate) ? (
                  <a
                    href={certificateUrl || ""}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block text-blue-600 underline"
                  >
                    Open PDF Certificate
                  </a>
                ) : (
                  <a href={certificateUrl || ""} target="_blank" rel="noopener noreferrer" className="mt-4 block rounded-xl border bg-slate-50 p-2">
                    <img
                      src={certificateUrl || ""}
                      alt="NGO registration certificate. Select to open full size."
                      className="max-h-96 w-full rounded object-contain"
                    />
                    <span className="mt-2 block text-xs font-semibold text-blue-700">Open full-size document ↗</span>
                  </a>
                )
              ) : (
                <p className="mt-2 text-red-500">
                  No certificate uploaded
                </p>
              )}
            </div>
          </div>
        </div>
      );
    })()}
  </div>
)};
