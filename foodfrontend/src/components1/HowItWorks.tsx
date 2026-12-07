import { ArrowRight, BadgeCheck, Camera, ClipboardList, HandHeart, KeyRound } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const steps = [
  { number: "01", icon: ClipboardList, title: "Post a food offer", text: "Add the food type, quantity, pickup location, and best-before time so an organization can act quickly.", tint: "bg-lime-100 text-green-900" },
  { number: "02", icon: HandHeart, title: "An NGO claims it", text: "Local organizations browse available offers and coordinate a collection with the donor.", tint: "bg-amber-100 text-amber-900" },
  { number: "03", icon: KeyRound, title: "Verify the handoff", text: "The donor shares a one-time pickup code in person. The NGO enters it to confirm collection.", tint: "bg-sky-100 text-sky-900" },
  { number: "04", icon: Camera, title: "Share delivery proof", text: "The NGO adds a delivery photo so the donor can see the completed handoff in their dashboard.", tint: "bg-emerald-100 text-emerald-900" },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 bg-white px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.35 }} className="mx-auto mb-14 max-w-3xl text-center">
          <motion.div variants={revealItem}>
            <p className="mb-3 text-sm font-bold uppercase tracking-[.18em] text-green-800">A clear path from surplus to support</p>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">Every handoff has a next step.</h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-600">Simple coordination helps donors and NGOs know what’s happening—from the first food offer to delivery confirmation.</p>
          </motion.div>
        </motion.div>

        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.18 }} className="relative grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div aria-hidden="true" className="absolute left-[12%] right-[12%] top-[3.6rem] hidden border-t border-dashed border-green-200 xl:block" />
          {steps.map(({ number, icon: Icon, title, text, tint }) => (
            <motion.article variants={revealItem} whileHover={{ y: -6 }} key={number} className="relative rounded-[1.75rem] border border-slate-200 bg-[#fbfcf8] p-6 transition-shadow hover:border-green-200 hover:shadow-xl hover:shadow-green-950/5 sm:p-7">
              <div className="mb-8 flex items-center justify-between">
                <span className="text-xs font-bold tracking-[.2em] text-slate-400">STEP {number}</span>
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tint}`}><Icon size={22} /></span>
              </div>
              <h3 className="text-xl font-semibold text-slate-950">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">{text}</p>
              <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-green-800"><BadgeCheck size={15} /> Part of one shared journey</div>
            </motion.article>
          ))}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }} className="mt-10 text-center">
          <Link to="/auth" className="group inline-flex items-center gap-2 font-semibold text-green-900 hover:text-green-700">Get started <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link>
        </motion.div>
      </div>
    </section>
  );
}
