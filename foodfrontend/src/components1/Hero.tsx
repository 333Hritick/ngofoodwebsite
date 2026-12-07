import {
  ArrowDown,
  ArrowRight,
  Camera,
  Check,
  HeartHandshake,
  Leaf,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const journey = ["Food offered", "NGO claimed", "Handoff verified", "Delivery shared"];

export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-[#f8f8f2]">
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <motion.div
          animate={{ x: [0, 22, 0], y: [0, -15, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-36 top-10 h-96 w-96 rounded-full bg-lime-200/45 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -18, 0], y: [0, 16, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -right-40 bottom-0 h-[28rem] w-[28rem] rounded-full bg-emerald-100/70 blur-3xl"
        />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-12 sm:px-8 sm:pt-16 md:pb-28 lg:grid-cols-[1.02fr_.98fr] lg:gap-12 lg:px-12 lg:py-20">
        <motion.div
          variants={revealContainer}
          initial="hidden"
          animate="visible"
          className="relative z-10 max-w-2xl"
        >
          <motion.div variants={revealItem} className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-green-200/80 bg-white/85 px-4 py-2 text-sm font-semibold text-green-900 shadow-sm shadow-green-950/5 backdrop-blur">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-500 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-700" />
            </span>
            Surplus food, moving with purpose
          </motion.div>

          <motion.h1 variants={revealItem} className="text-[3.25rem] font-semibold leading-[.98] tracking-[-.055em] text-slate-950 sm:text-7xl lg:text-[5.25rem]">
            Good food
            <span className="mt-2 block font-serif font-medium italic tracking-[-.04em] text-green-800">goes further.</span>
          </motion.h1>

          <motion.p variants={revealItem} className="mt-7 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
            FoodShare connects people with extra food to local NGOs—making it easier to offer, claim, and follow each handoff.
          </motion.p>

          <motion.div variants={revealItem} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/auth" className="group inline-flex items-center justify-center gap-2 rounded-full bg-green-900 px-7 py-4 font-semibold text-white shadow-lg shadow-green-950/15 transition hover:-translate-y-0.5 hover:bg-green-950 focus:outline-none focus:ring-4 focus:ring-green-900/20">
              Share surplus food <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/75 px-7 py-4 font-semibold text-slate-800 transition hover:border-green-700 hover:text-green-900">
              Explore the process <ArrowDown size={17} />
            </a>
          </motion.div>

          <motion.div variants={revealItem} className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-slate-200/80 pt-6 text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-2"><HeartHandshake size={17} className="text-green-800" /> Donors and NGOs</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-green-800" /> Verified handoffs</span>
            <span className="inline-flex items-center gap-2"><Camera size={17} className="text-green-800" /> Delivery photo proof</span>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, x: 24 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-[36rem] lg:mr-0"
        >
          <div aria-hidden="true" className="absolute -inset-4 rounded-[2.6rem] border border-green-900/10 sm:-inset-6" />
          <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.35 }} className="relative overflow-hidden rounded-[2rem] bg-green-100 shadow-2xl shadow-green-950/20 sm:rounded-[2.4rem]">
            <img src="/food.png" alt="Community volunteers preparing meals together in a food-service kitchen" className="h-[400px] w-full object-cover sm:h-[530px]" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/5 to-slate-950/10" />
            <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/30 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur sm:left-7 sm:top-7 sm:text-sm">
              <Sparkles size={15} className="text-green-800" /> Community care, connected
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white sm:p-9">
              <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-lime-200"><Leaf size={16} /> Less waste. More possibility.</div>
              <p className="max-w-md text-2xl font-medium leading-snug sm:text-3xl">A simple food offer can make someone’s day.</p>
            </div>
          </motion.div>

          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -bottom-10 left-3 right-3 rounded-2xl border border-white/80 bg-white/95 p-4 shadow-xl shadow-slate-900/10 backdrop-blur sm:-left-12 sm:right-10 sm:p-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.15em] text-green-800">The FoodShare journey</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 sm:text-base">From offer to delivery</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-green-900"><Check size={20} /></span>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {journey.map((step, index) => (
                <div key={step} className="min-w-0">
                  <div className="relative mb-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.65, delay: 0.9 + index * 0.16, ease: "easeOut" }}
                      className="absolute inset-0 origin-left rounded-full bg-green-700"
                    />
                  </div>
                  <p className="text-[9px] font-medium leading-3 text-slate-500 sm:text-[10px]">{step}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
