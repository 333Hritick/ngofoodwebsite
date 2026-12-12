import { useState } from "react";
import api from "../lib/api";
import Navbar from "./Navbar";
import { useToast } from "../contexts/ToastContext";

export default function VolunteerJoin() {
  const [city, setCity] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [availability, setAvailability] = useState("");
  const [idProof, setIdProof] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const { notify } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("name", name);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("city", city);
      formData.append("availability", availability);
      formData.append("password", password);

if (idProof) {
  formData.append("id_proof", idProof);
}


      await api.post("/volunteer/register/", formData);
      setSubmitted(true);
      notify("Volunteer application submitted. You can sign in after admin approval.", "success");

      setName("");
      setEmail("");
      setPhone(""); 
      setCity("");
      setAvailability("");
      setPassword("");
      setIdProof(null);
    } catch (err) {
      console.error("Volunteer registration failed", err);
      const message = (err as any)?.response?.data?.error || "Failed to send volunteer request.";
      setError(message);
      notify(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-lime-50">
      <Navbar />
      <div className="mx-auto max-w-md px-4 py-10">
      {submitted ? <section className="rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800">✓</div>
        <h1 className="text-2xl font-bold text-slate-900">Application submitted</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">An administrator will review your details. Once approved, sign in with the email and password you registered.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row"><a href="/" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Return home</a><a href="/auth" className="flex-1 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800">Go to sign in</a></div>
      </section> : <div className="rounded-2xl bg-white p-6 shadow-lg sm:p-8">
      <h1 className="mb-6 text-center text-2xl font-bold">
        Join as Volunteer
      </h1>
      <p className="-mt-3 mb-5 text-center text-sm text-slate-600">Create an account for admin review. Your volunteer dashboard opens after approval.</p>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <form onSubmit={handleSubmit} className="space-y-4">
 <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded border p-3 focus:border-green-500 focus:outline-none"
          required
        />

         <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded border p-3 focus:border-green-500 focus:outline-none"
          required
        />

        <input type="password" autoComplete="new-password" minLength={8} placeholder="Create password (at least 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded border p-3 focus:border-green-500 focus:outline-none" required />

        <input
          type="text"
          placeholder="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full rounded border p-3 focus:border-green-500 focus:outline-none"
          required
        />





        <input
          type="text"
          placeholder="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full rounded border p-3 focus:border-green-500 focus:outline-none"
          required
        />

        <input
          type="text"
          placeholder="Availability (e.g. Weekends, Evening)"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="w-full rounded border p-3 focus:border-green-500 focus:outline-none"
          required
        />

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Upload ID Proof
          </label>

          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf"
            onChange={(e) => setIdProof(e.target.files?.[0] || null)}
            className="w-full rounded border p-2"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-green-600 px-4 py-3 text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Submitting..." : "Submit Request"}
        </button>
      </form>
      </div>}
      </div>
    </div>
  );
}
