import axios from "axios";
import { Mail, Phone, MapPin } from "lucide-react";
import { useState, ChangeEvent, FormEvent } from "react";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  // Handle input changes
  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle form submit
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setLoading(true);
    setSuccess("");
    setError("");

    try {
      const response = await axios.post("https://ngofoodwebsite.onrender.com/api/auth/contact-us/", formData);

      console.log(response.data);

      setSuccess("Message sent successfully!");

      // Reset form
      setFormData({
        name: "",
        email: "",
        message: "",
      });
    } catch (err: any) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="scroll-mt-24 bg-[#f8f8f2] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      {/* Heading */}
      <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }} className="mx-auto mb-12 max-w-2xl text-center">
        <motion.div variants={revealItem}>
          <p className="mb-3 text-sm font-bold uppercase tracking-[.18em] text-green-700">Let’s connect</p>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">Questions or ideas?</h2>
          <p className="mt-4 text-slate-600">Reach out about food offers, NGO partnerships, volunteering, or how the platform works.</p>
        </motion.div>
      </motion.div>

      <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }} className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
        {/* Left Side */}
        <motion.div variants={revealItem} className="space-y-6">
          <motion.div variants={revealContainer} className="space-y-6">
          <motion.div variants={revealItem} className="flex items-center gap-4">
            <div className="rounded-full bg-lime-100 p-3 text-green-800">
              <Phone />
            </div>
            <p className="text-gray-700">+91 98765 43210</p>
          </motion.div>

          <motion.div variants={revealItem} className="flex items-center gap-4">
            <div className="rounded-full bg-lime-100 p-3 text-green-800">
              <Mail />
            </div>
            <p className="text-gray-700">support@foodshare.org</p>
          </motion.div>

          <motion.div variants={revealItem} className="flex items-center gap-4">
            <div className="rounded-full bg-lime-100 p-3 text-green-800">
              <MapPin />
            </div>
            <p className="text-gray-700">Dehradun, India</p>
          </motion.div>

          <p className="text-gray-500 mt-6">
            Our team is available to assist you with donations, NGO
            partnerships, or any queries.
          </p>
          </motion.div>
        </motion.div>

        {/* Form */}
        <motion.form variants={revealItem}
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-9"
        >
          <input
            type="text"
            name="name"
            placeholder="Your Name"
            value={formData.name}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 p-3.5 focus:outline-none focus:ring-2 focus:ring-green-600"
            required
          />

          <input
            type="email"
            name="email"
            placeholder="Your Email"
            value={formData.email}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 p-3.5 focus:outline-none focus:ring-2 focus:ring-green-600"
            required
          />

          <textarea
            name="message"
            rows={4}
            placeholder="Your Message"
            value={formData.message}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 p-3.5 focus:outline-none focus:ring-2 focus:ring-green-600"
            required
          />

          {success && (
            <p className="text-green-600 text-sm font-medium">{success}</p>
          )}

          {error && (
            <p className="text-red-600 text-sm font-medium">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 rounded-lg font-semibold transition shadow-md text-white ${
              loading
                ? "cursor-not-allowed bg-green-300"
                : "bg-green-800 hover:bg-green-900"
            }`}
          >
            {loading ? "Sending..." : "Send Message"}
          </button>
        </motion.form>
      </motion.div>
    </section>
  );
}
