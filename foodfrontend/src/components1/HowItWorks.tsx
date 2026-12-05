import { ArrowRight, ClipboardList, HandHeart, PackageCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const steps = [
  { number: "01", icon: ClipboardList, title: "Post a food offer", text: "Donors share what food is available, how much there is, and when it should be collected." },
  { number: "02", icon: HandHeart, title: "An NGO claims it", text: "Community organizations can browse available offers and coordinate a pickup." },
  { number: "03", icon: PackageCheck, title: "Follow the handoff", text: "Pickup status updates help donors and NGOs stay in sync through delivery." },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 bg-white px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.35 }} className="mx-auto mb-14 max-w-2xl text-center">
          <motion.div variants={revealItem}>
            <p className="mb-3 text-sm font-bold uppercase tracking-[.18em] text-green-700">A practical way to help</p>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">Good food, moving with purpose.</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">A clear handoff brings food donors and local organizations together, from the first offer to the final update.</p>
          </motion.div>
        </motion.div>
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} className="grid gap-5 md:grid-cols-3">
          {steps.map(({ number, icon: Icon, title, text }) => <motion.article variants={revealItem} whileHover={{ y: -7 }} key={number} className="rounded-3xl border border-slate-200 bg-[#fbfcf8] p-7 transition-shadow hover:border-green-200 hover:shadow-xl hover:shadow-green-950/5 sm:p-9">
            <div className="mb-10 flex items-center justify-between"><span className="text-sm font-bold tracking-widest text-green-800">{number}</span><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-green-800"><Icon size={23} /></span></div>
            <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
            <p className="mt-3 leading-7 text-slate-600">{text}</p>
          </motion.article>)}
        </motion.div>
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.35 }} className="mt-9 text-center"><Link to="/auth" className="group inline-flex items-center gap-2 font-semibold text-green-800 hover:text-green-950">Get started <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link></motion.div>
      </div>
    </section>
  );
}
