import React from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../contexts/ToastContext";

export default function AdminVolunteerPanel() {
  const navigate = useNavigate();
  const { notify } = useToast();

  const [volunteers, setVolunteers] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [removingId, setRemovingId] = React.useState<number | null>(null);
  const [pageError, setPageError] = React.useState("");
  const apiBase = import.meta.env.VITE_API_BASE_URL || "https://ngofoodwebsite.onrender.com/api";

  const fetchVolunteers = async () => {
    try {
      const response = await fetch(
        `${apiBase}/admin-api/volunteers/`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
        }
      );

      console.log("Status:", response.status);

      const data = await response.json();
      console.log("Volunteer API Response:", data);

      setVolunteers(data);
    } catch (error) {
      console.error("Failed to fetch volunteers", error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchVolunteers();
  }, []);

  const updateStatus = async (
    id: number,
    status: "approved" | "rejected" | "pending"
  ) => {
    try {
      const response = await fetch(
        `${apiBase}/admin-api/volunteers/${id}/status/`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
          body: JSON.stringify({ volunteer_status: status }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update volunteer status");
      }

      setVolunteers((prev) =>
        prev.map((volunteer) =>
          volunteer.id === id
            ? { ...volunteer, volunteer_status: status }
            : volunteer
        )
      );
      notify(`Volunteer request marked ${status}.`, "success");
    } catch (error) {
      console.error("Failed to update volunteer status", error);
      notify("Failed to update volunteer status.", "error");
    }
  };

  const removeVolunteer = async (volunteer: any) => {
    if (!window.confirm(`Remove ${volunteer.name || volunteer.email} from the volunteer roster? They will lose volunteer sign-in access, and any active assignment will be released to the NGO.`)) return;
    setRemovingId(volunteer.id);
    setPageError("");
    try {
      const response = await fetch(`${apiBase}/admin-api/volunteers/${volunteer.id}/`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("adminToken")}` },
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not remove volunteer.");
      setVolunteers((current) => current.filter((entry) => entry.id !== volunteer.id));
      notify("Volunteer removed from the active roster.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not remove volunteer.";
      setPageError(message);
      notify(message, "error");
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 text-lg font-semibold text-gray-700">
        Loading volunteers...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <button
              onClick={() => navigate("/admin-dashboard")}
              className="mb-4 rounded-xl bg-gray-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-900"
            >
              ← Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-gray-900">
              Volunteer Requests
            </h1>

            <p className="mt-1 text-gray-600">
              Approve, reject, or keep volunteer applications pending.
            </p>
          </div>
        </div>

        {pageError && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{pageError}</p>}
        {volunteers.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-gray-700">
              No volunteer requests found
            </h2>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {volunteers.map((volunteer) => (
              <div
                key={volunteer.id}
                className="rounded-3xl bg-white p-6 shadow-md transition hover:shadow-xl"
              >
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">
                    {volunteer.name}
                  </h2>

                  <span
                    className={`rounded-full px-3 py-1 text-sm font-medium ${
                      volunteer.volunteer_status === "approved"
                        ? "bg-green-100 text-green-700"
                        : volunteer.volunteer_status === "rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-yellow-100 text-yellow-700"
                    }`}
                  >
                    {volunteer.volunteer_status}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-gray-700">
                  <p>
                    <span className="font-semibold">Email:</span>{" "}
                    {volunteer.email}
                  </p>

                  <p>
                    <span className="font-semibold">Phone:</span>{" "}
                    {volunteer.phone}
                  </p>

                  <p>
                    <span className="font-semibold">City:</span>{" "}
                    {volunteer.city}
                  </p>

                  <p>
                    <span className="font-semibold">Availability:</span>{" "}
                    {volunteer.availability}
                  </p>
                </div>

                {volunteer.id_proof && (
                  <div className="mt-4">
                    {/\.pdf(?:[?#]|$)/i.test(volunteer.id_proof) ? <a href={volunteer.id_proof} target="_blank" rel="noreferrer" className="inline-flex rounded-xl bg-blue-100 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-200">Open ID proof PDF ↗</a> : <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2"><a href={volunteer.id_proof} target="_blank" rel="noreferrer" className="block"><img src={volunteer.id_proof} alt={`${volunteer.name || 'Volunteer'} ID proof`} className="max-h-56 w-full rounded-xl object-contain" /></a><a href={volunteer.id_proof} target="_blank" rel="noreferrer" className="mt-2 inline-flex px-2 py-1 text-sm font-semibold text-blue-700">Open full-size proof ↗</a></div>}
                  </div>
                )}
                {!volunteer.id_proof && <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">No ID proof file is available. Ask the volunteer to upload it again.</p>}

                <div className="mt-6 grid grid-cols-3 gap-3">
                  <button
                    onClick={() => updateStatus(volunteer.id, "approved")}
                    className="rounded-2xl bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700"
                  >
                    Approve
                  </button>

                  <button
                    onClick={() => updateStatus(volunteer.id, "rejected")}
                    className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Reject
                  </button>

                  <button
                    onClick={() => updateStatus(volunteer.id, "pending")}
                    className="rounded-2xl bg-yellow-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-yellow-600"
                  >
                    Pending
                  </button>
                </div>

                <button disabled={removingId === volunteer.id} onClick={() => void removeVolunteer(volunteer)} className="mt-4 w-full rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60">{removingId === volunteer.id ? "Removing…" : "Remove from volunteer roster"}</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
