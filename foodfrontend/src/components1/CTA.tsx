import { ArrowRight, HeartHandshake } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

export default function CTA() {
  return (
    <section className="bg-white px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
      <motion.div initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }} className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-lime-100 px-7 py-14 text-center sm:px-12 sm:py-20">
        <motion.div aria-hidden="true" animate={{ rotate: 360 }} transition={{ duration: 55, repeat: Infinity, ease: "linear" }} className="absolute -right-14 -top-20 h-64 w-64 rounded-full border-[35px] border-white/40" />
        <motion.div aria-hidden="true" animate={{ rotate: -360 }} transition={{ duration: 70, repeat: Infinity, ease: "linear" }} className="absolute -bottom-28 -left-16 h-72 w-72 rounded-full border-[40px] border-white/35" />
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true }} className="relative mx-auto max-w-2xl">
          <motion.span variants={revealItem} className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-800 text-white"><HeartHandshake size={26} /></motion.span>
          <motion.h2 variants={revealItem} className="mt-6 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">There’s a place for you in this chain.</motion.h2>
          <motion.p variants={revealItem} className="mx-auto mt-4 max-w-xl leading-7 text-slate-600">Offer food, organize a pickup, or volunteer your time. Start by creating an account and choosing how you’d like to help.</motion.p>
          <motion.div variants={revealItem} className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/auth" className="group inline-flex items-center justify-center gap-2 rounded-full bg-green-800 px-7 py-4 font-semibold text-white transition hover:bg-green-900">Join FoodShare <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link to="/volunteer-Register" className="inline-flex items-center justify-center rounded-full border border-green-900/20 bg-white/70 px-7 py-4 font-semibold text-green-950 transition hover:bg-white">Volunteer with us</Link>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
