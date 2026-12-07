import { BadgeCheck, Camera, Check, CircleDot, ClipboardList, KeyRound, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const journey = [
  { icon: ClipboardList, label: "Offer posted", detail: "Food and pickup details shared", color: "text-lime-200", done: true },
  { icon: BadgeCheck, label: "NGO claims", detail: "A local organization takes it on", color: "text-sky-200", done: true },
  { icon: KeyRound, label: "Pickup verified", detail: "Donor code confirms handoff", color: "text-amber-200", done: true },
  { icon: Camera, label: "Delivery documented", detail: "Photo shared with the donor", color: "text-emerald-200", done: false },
];

const signals = [
  { icon: ShieldCheck, title: "Donor-controlled code", text: "Only the donor sees the pickup code in their account." },
  { icon: Camera, title: "A visible delivery record", text: "The NGO can attach a photo when marking delivery complete." },
  { icon: CircleDot, title: "Status with context", text: "Each step makes it easier to understand where an offer stands." },
];

export default function Stats() {
  return (
    <section id="impact" className="relative isolate scroll-mt-24 overflow-hidden bg-[#0b2118] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_8%,rgba(132,204,22,0.2),transparent_34%),linear-gradient(135deg,rgba(16,45,32,0.96),rgba(7,25,18,1))]" />
      <div aria-hidden="true" className="absolute -right-32 top-1/3 -z-10 h-96 w-96 rounded-full border border-lime-200/10" />

      <div className="mx-auto max-w-7xl">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.12 }} className="grid gap-12 lg:grid-cols-[.82fr_1.18fr] lg:items-center lg:gap-16">
          <motion.div variants={revealItem}>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-lime-200/25 bg-lime-200/10 px-4 py-2 text-xs font-bold uppercase tracking-[.16em] text-lime-200"><ShieldCheck size={15} /> Transparency by design</p>
            <h2 className="max-w-xl text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">A clear handoff builds trust.</h2>
            <p className="mt-6 max-w-lg text-base leading-8 text-green-50/75 sm:text-lg">FoodShare makes the coordination steps visible: the offer, the claim, the verified pickup, and the delivery update.</p>
            <div className="mt-8 flex items-center gap-3 text-sm font-medium text-green-50/70"><span className="h-px w-10 bg-lime-300" /> Clear details at every step</div>
          </motion.div>

          <motion.div variants={revealItem} className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-[#153526] p-5 shadow-2xl shadow-black/25 sm:p-8">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-lime-300 via-emerald-300 to-sky-300" />
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div><p className="text-[11px] font-bold uppercase tracking-[.17em] text-lime-200">The shared journey</p><h3 className="mt-1 text-xl font-semibold text-white sm:text-2xl">From food offer to delivery</h3></div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0e2a1e] px-3 py-1.5 text-xs font-semibold text-green-100/80"><span className="h-2 w-2 rounded-full bg-lime-300" /> Status trail</span>
            </div>

            <div className="relative mt-6 space-y-1">
              <div aria-hidden="true" className="absolute bottom-9 left-[1.15rem] top-5 w-px bg-gradient-to-b from-lime-300/70 via-sky-300/60 to-white/10" />
              {journey.map(({ icon: Icon, label, detail, color, done }, index) => (
                <motion.div key={label} initial={{ opacity: 0, x: 12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.1 }} className="relative flex items-center gap-4 rounded-2xl px-2 py-3 transition-colors hover:bg-white/[.04] sm:gap-5 sm:px-3">
                  <span className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${done ? "border-lime-200/40 bg-[#204a35]" : "border-white/20 bg-[#1a3b2b]"} ${color}`}><Icon size={17} /></span>
                  <div className="min-w-0 flex-1"><p className="font-semibold text-white">{label}</p><p className="mt-0.5 text-xs text-green-50/60 sm:text-sm">{detail}</p></div>
                  {done ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime-300 text-green-950"><Check size={14} strokeWidth={3} /></span> : <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-green-50/50">Next</span>}
                </motion.div>
              ))}
            </div>

            <p className="mt-4 rounded-xl border border-lime-100/10 bg-[#0e2a1e] px-4 py-3 text-xs leading-5 text-green-50/65">A photo can document a delivery, but it is not a food-safety certification.</p>
          </motion.div>
        </motion.div>

        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.12 }} className="mt-8 grid gap-3 md:grid-cols-3">
          {signals.map(({ icon: Icon, title, text }) => (
            <motion.article variants={revealItem} whileHover={{ y: -4 }} key={title} className="flex gap-4 rounded-2xl border border-white/10 bg-[#112c20] p-5 transition-colors hover:border-lime-200/30 sm:p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-200/15 bg-lime-200/10 text-lime-200"><Icon size={19} /></span>
              <div><h3 className="font-semibold text-white">{title}</h3><p className="mt-1 text-sm leading-6 text-green-50/65">{text}</p></div>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
