import { ArrowRight, Boxes, HandHeart, Leaf, MapPin, PackageOpen, Recycle } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const reasons = [
  { icon: Leaf, title: "Keep usable food in use", text: "Share surplus while it is still suitable to offer, instead of letting it go unnoticed." },
  { icon: MapPin, title: "Support nearby organizations", text: "Local NGOs can find offers, review the details, and coordinate a collection." },
  { icon: HandHeart, title: "Make the handoff visible", text: "Pickup codes and delivery photos give donors and NGOs a clearer record of each step." },
];

export default function About() {
  return (
    <section id="about" className="scroll-mt-24 overflow-hidden bg-[#f3f0e6] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-16">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
          <motion.p variants={revealItem} className="mb-3 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[.18em] text-green-800"><Recycle size={16} /> Why share food?</motion.p>
          <motion.h2 variants={revealItem} className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-5xl">Good food has more to give than the bin.</motion.h2>
          <motion.p variants={revealItem} className="mt-5 max-w-xl text-lg leading-8 text-slate-600">FoodShare helps turn surplus into a coordinated local offer. A donor posts what is available; an NGO can decide whether it fits a community need and arrange the handoff.</motion.p>

          <motion.div variants={revealContainer} className="mt-9 space-y-5">
            {reasons.map(({ icon: Icon, title, text }) => (
              <motion.div variants={revealItem} key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-green-900 shadow-sm"><Icon size={20} /></span>
                <div><h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{text}</p></div>
              </motion.div>
            ))}
          </motion.div>

          <motion.div variants={revealItem} className="mt-9">
            <Link to="/auth" className="group inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-3.5 font-semibold text-white transition hover:bg-green-950">Be part of the chain <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link>
          </motion.div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.65 }} className="relative">
          <div aria-hidden="true" className="absolute -inset-4 rotate-2 rounded-[2.5rem] bg-lime-200/70 sm:-inset-5" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#102b20] p-6 shadow-2xl shadow-green-950/20 sm:p-9">
            <div aria-hidden="true" className="absolute -right-12 -top-16 h-56 w-56 rounded-full border-[28px] border-lime-200/[.07]" />
            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-lime-100/20 bg-lime-100/10 px-3.5 py-2 text-xs font-semibold text-lime-100"><PackageOpen size={15} /> A better route for surplus</div>
              <h3 className="mt-6 max-w-md text-2xl font-semibold leading-tight text-white sm:text-3xl">One local connection can create a new option.</h3>
              <p className="mt-3 max-w-lg text-sm leading-6 text-green-50/65">When good food is visible to a nearby organization, people have a chance to coordinate before it goes unused.</p>

              <div className="relative mt-9 grid grid-cols-3 gap-2 sm:gap-4">
                <div aria-hidden="true" className="absolute left-[17%] right-[17%] top-7 border-t border-dashed border-lime-200/45" />
                {[
                  { icon: Boxes, label: "Offer surplus", sub: "Share details" },
                  { icon: MapPin, label: "Find a fit", sub: "Local NGO" },
                  { icon: HandHeart, label: "Coordinate", sub: "Plan a handoff" },
                ].map(({ icon: Icon, label, sub }, index) => (
                  <motion.div key={label} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.12 }} className="relative rounded-2xl border border-white/10 bg-[#17392a] p-3 sm:p-5">
                    <span className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border ${index === 2 ? "border-lime-200/25 bg-lime-300 text-green-950" : "border-white/10 bg-[#214632] text-lime-200"}`}><Icon size={21} /></span>
                    <p className="mt-4 text-xs font-bold text-white sm:text-sm">{label}</p>
                    <p className="mt-1 text-[10px] text-green-50/55 sm:text-xs">{sub}</p>
                  </motion.div>
                ))}
              </div>

              <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-[#0c241a] p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-300/10 text-emerald-200"><Leaf size={18} /></span>
                <p className="text-xs leading-5 text-green-50/70">Sharing suitable surplus can support community meals and make better use of food, time, and local relationships.</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
