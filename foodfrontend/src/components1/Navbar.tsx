import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, HeartHandshake, LockKeyhole, Menu, X } from "lucide-react";
import { motion, useScroll, useSpring } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";

const links = [
  { href: "/#about", label: "Why share" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#who-we-serve", label: "Communities" },
  { href: "/#impact", label: "Transparency" },
  { href: "/#contact", label: "Contact" },
];

export default function Navbar() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 28, restDelta: 0.001 });
  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    await signOut();
    closeMenu();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 shadow-sm shadow-slate-900/[.03] backdrop-blur-xl">
      <motion.div aria-hidden="true" style={{ scaleX: progress, transformOrigin: "0% 50%" }} className="absolute inset-x-0 bottom-0 z-10 h-[2px] bg-gradient-to-r from-lime-500 via-green-700 to-emerald-500" />
      <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
        <Link to="/" onClick={closeMenu} className="group flex shrink-0 items-center gap-2.5" aria-label="FoodShare home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-900 text-lime-200 shadow-md shadow-green-950/15 transition group-hover:-rotate-3 group-hover:scale-105"><HeartHandshake size={22} /></span>
          <span className="text-xl font-extrabold tracking-tight text-slate-950">Food<span className="text-green-800">Share</span><span className="ml-2 hidden align-middle text-[9px] font-bold uppercase tracking-[.16em] text-slate-400 sm:inline">Community food network</span></span>
        </Link>

        <div className="hidden items-center gap-5 text-[13px] font-semibold text-slate-600 lg:flex xl:gap-7">
          {links.map(({ href, label }) => <a key={href} href={href} className="whitespace-nowrap transition hover:text-green-900">{label}</a>)}
          <Link to="/volunteer-Register" className="whitespace-nowrap transition hover:text-green-900">Volunteer</Link>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {user ? <>
            <Link to="/dashboard" className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-green-300 hover:bg-green-50">Dashboard</Link>
            <button onClick={handleLogout} className="rounded-full bg-green-900 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-green-950/10 transition hover:-translate-y-0.5 hover:bg-green-950">Sign out</button>
          </> : <>
            <Link to="/admin-login" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><LockKeyhole size={13} /> Admin</Link>
            <Link to="/auth" className="group inline-flex items-center gap-2 rounded-full bg-green-900 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-green-950/15 transition hover:-translate-y-0.5 hover:bg-green-950">Join FoodShare <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" /></Link>
          </>}
        </div>

        <button type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(!menuOpen)} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-800 shadow-sm transition hover:border-green-300 hover:bg-green-50 md:hidden">
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </nav>

      {menuOpen && <div id="mobile-navigation" className="border-t border-slate-200 bg-white px-5 pb-5 pt-3 shadow-xl shadow-slate-900/5 md:hidden">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 text-sm font-semibold text-slate-700">
          {links.map(({ href, label }) => <a key={href} href={href} onClick={closeMenu} className="rounded-xl px-3 py-3 transition hover:bg-green-50 hover:text-green-900">{label}</a>)}
          <Link to="/volunteer-Register" onClick={closeMenu} className="rounded-xl px-3 py-3 transition hover:bg-green-50 hover:text-green-900">Volunteer</Link>
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {user ? <>
              <Link to="/dashboard" onClick={closeMenu} className="rounded-xl border border-slate-200 px-4 py-3 text-center">Dashboard</Link>
              <button onClick={handleLogout} className="rounded-xl px-4 py-3 text-center font-bold text-rose-700 hover:bg-rose-50">Sign out</button>
            </> : <>
              <Link to="/auth" onClick={closeMenu} className="rounded-xl bg-green-900 px-4 py-3.5 text-center font-bold text-white">Join or sign in</Link>
              <Link to="/admin-login" onClick={closeMenu} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-slate-600 hover:bg-slate-50"><LockKeyhole size={14} /> Admin login</Link>
            </>}
          </div>
        </div>
      </div>}
    </header>
  );
}
