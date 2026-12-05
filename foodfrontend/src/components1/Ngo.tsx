import { ArrowUpRight, Building2, HeartHandshake, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { revealContainer, revealItem } from "./Reveal";

const paths = [
  { icon: Store, eyebrow: "For food donors", title: "Turn surplus into support.", text: "Restaurants, shops, event hosts, and households can post available food and let an NGO coordinate collection.", action: "Offer food", tone: "bg-[#eef5e6]" },
  { icon: Building2, eyebrow: "For NGOs", title: "Find food for your community.", text: "Create an organization account to browse food offers, claim pickups, and follow delivery progress.", action: "Join as an NGO", tone: "bg-[#f5eee2]" },
];

export default function NGOs() {
  return (
    <section id="who-we-serve" className="scroll-mt-24 bg-[#f8f8f2] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }} className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-end">
          <motion.div variants={revealItem}><p className="mb-3 text-sm font-bold uppercase tracking-[.18em] text-green-700">One shared table</p><h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">A community effort, made easier.</h2></motion.div>
          <motion.p variants={revealItem} className="max-w-2xl text-lg leading-8 text-slate-600">FoodShare gives donors and community organizations a shared place to coordinate surplus food. Choose the path that fits the work you do.</motion.p>
        </motion.div>
        <motion.div variants={revealContainer} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} className="mt-12 grid gap-5 md:grid-cols-2">
          {paths.map(({ icon: Icon, eyebrow, title, text, action, tone }) => <motion.article variants={revealItem} whileHover={{ y: -7, rotate: 0.2 }} key={eyebrow} className={`${tone} flex min-h-[300px] flex-col rounded-[2rem] p-7 sm:p-10`}>
            <div className="flex items-center justify-between"><span className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700">{eyebrow}</span><Icon size={25} className="text-green-800" /></div>
            <h3 className="mt-9 text-2xl font-semibold text-slate-950 sm:text-3xl">{title}</h3>
            <p className="mt-3 max-w-lg leading-7 text-slate-600">{text}</p>
            <Link to="/auth" className="mt-auto inline-flex w-fit items-center gap-2 pt-8 font-semibold text-green-900 hover:text-green-700">{action} <ArrowUpRight size={17} /></Link>
          </motion.article>)}
        </motion.div>
      </div>
    </section>
  );
}
