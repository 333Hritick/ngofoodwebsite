import { Clock3, MapPinned, PackageCheck, Route } from "lucide-react";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const features = [
  { icon: MapPinned, title: "Clear food details", text: "Share the quantity, type, pickup address, and best-before time with the people coordinating collection." },
  { icon: Clock3, title: "Timely coordination", text: "Food offers include pickup timing, helping organizations focus on what is available now." },
  { icon: Route, title: "Pickup progress", text: "Keep donors and organizations informed as a pickup moves from claimed to collected and delivered." },
  { icon: PackageCheck, title: "Role-based workspace", text: "Donors manage their offers, NGOs browse and claim food, and admins oversee platform activity." },
];

export default function Stats() {
  return (
    <section id="impact" className="scroll-mt-24 bg-green-950 px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <motion.div variants={revealItem}><p className="mb-3 text-sm font-bold uppercase tracking-[.18em] text-lime-300">Designed for the handoff</p><h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Make each food offer easier to act on.</h2><p className="mt-5 max-w-lg leading-8 text-green-100/80">Useful details and shared status updates help people coordinate the next step with more confidence.</p></motion.div>
          <motion.div variants={revealContainer} className="grid gap-3 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, text }) => <motion.article variants={revealItem} whileHover={{ y: -5, backgroundColor: "rgba(255,255,255,0.1)" }} key={title} className="rounded-2xl border border-white/10 bg-white/[.06] p-6"><Icon size={22} className="text-lime-300" /><h3 className="mt-5 font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-green-100/75">{text}</p></motion.article>)}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
