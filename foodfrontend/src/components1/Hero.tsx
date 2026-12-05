import { ArrowDown, ArrowRight, HeartHandshake, Leaf, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-[#f8f8f2]">
      <motion.div aria-hidden="true" animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.58, 0.35] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }} className="absolute -left-32 top-16 -z-10 h-80 w-80 rounded-full bg-lime-200/40 blur-3xl" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 md:py-20 lg:grid-cols-[1.02fr_.98fr] lg:gap-16 lg:px-12">
        <motion.div variants={revealContainer} initial="hidden" animate="visible" className="max-w-2xl">
          <motion.div variants={revealItem} className="mb-7 inline-flex items-center gap-2 rounded-full border border-green-200 bg-white/80 px-4 py-2 text-sm font-semibold text-green-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            Good food deserves a good destination
          </motion.div>
          <motion.h1 variants={revealItem} className="text-5xl font-semibold leading-[1.06] tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
            Share more food.
            <span className="mt-2 block font-serif italic font-medium text-green-700">Waste a little less.</span>
          </motion.h1>
          <motion.p variants={revealItem} className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
            FoodShare helps food donors connect with NGOs so surplus food can be offered, collected, and tracked on its way to people who need it.
          </motion.p>
          <motion.div variants={revealItem} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/auth" className="group inline-flex items-center justify-center gap-2 rounded-full bg-green-800 px-7 py-4 font-semibold text-white shadow-lg shadow-green-900/15 transition hover:-translate-y-0.5 hover:bg-green-900">
              Share food <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-7 py-4 font-semibold text-slate-800 transition hover:border-green-700 hover:text-green-800">
              See how it works <ArrowDown size={17} />
            </a>
          </motion.div>
          <motion.div variants={revealItem} className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-2"><HeartHandshake size={17} className="text-green-700" /> For donors and NGOs</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-green-700" /> Pickup status tracking</span>
          </motion.div>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.96, x: 22 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }} className="relative mx-auto w-full max-w-xl lg:mr-0">
          <motion.div aria-hidden="true" animate={{ rotate: 360 }} transition={{ duration: 45, repeat: Infinity, ease: "linear" }} className="absolute -right-4 -top-5 h-24 w-24 rounded-full border border-green-200 sm:-right-8 sm:-top-8 sm:h-36 sm:w-36" />
          <motion.div whileHover={{ y: -5 }} transition={{ duration: 0.35 }} className="relative overflow-hidden rounded-[2rem] bg-green-100 shadow-2xl shadow-green-950/15">
            <motion.img initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 1.4, ease: "easeOut" }} src="/child.JPG" alt="A child receiving a meal through community food support" className="h-[400px] w-full object-cover sm:h-[520px]" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
              <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-green-100"><Leaf size={16} /> A simple connection, a meaningful meal</div>
              <p className="max-w-md text-2xl font-medium leading-snug sm:text-3xl">Make surplus food useful to someone nearby.</p>
            </div>
          </motion.div>
          <motion.div animate={{ y: [0, -7, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }} className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl sm:-left-8 sm:p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime-100 text-green-800"><HeartHandshake size={22} /></span>
            <div><p className="font-semibold text-slate-900">From offer to pickup</p><p className="text-sm text-slate-500">One connected journey</p></div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
