import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { motion, useScroll, useSpring } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";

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
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-[#f8f8f2]/95 backdrop-blur-xl">
      <motion.div aria-hidden="true" style={{ scaleX: progress, transformOrigin: "0% 50%" }} className="absolute inset-x-0 top-0 z-10 h-[3px] bg-lime-500" />
      <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-12">
        <Link to="/" onClick={closeMenu} className="flex items-center gap-3" aria-label="FoodShare home">
          <img src="/logo.webp" alt="" className="h-10 w-10 rounded-full object-cover" />
          <span className="text-xl font-bold tracking-tight text-slate-900">Food<span className="text-green-700">Share</span></span>
        </Link>
        <div className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#how-it-works" className="transition hover:text-green-800">How it works</a>
          <a href="#who-we-serve" className="transition hover:text-green-800">For communities</a>
          <a href="#impact" className="transition hover:text-green-800">Our approach</a>
          <Link to="/volunteer-Register" className="transition hover:text-green-800">Volunteer</Link>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          {user ? <>
            <Link to="/dashboard" className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white">Dashboard</Link>
            <button onClick={handleLogout} className="rounded-full bg-green-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-900">Sign out</button>
          </> : <>
            <Link to="/admin-login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white">Admin</Link>
            <Link to="/auth" className="inline-flex items-center gap-2 rounded-full bg-green-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-900">Sign in <ArrowRight size={15} /></Link>
          </>}
        </div>
        <button type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="rounded-full p-2 text-slate-800 hover:bg-white md:hidden">
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </nav>
      {menuOpen && <div className="border-t border-slate-200 bg-[#f8f8f2] px-5 pb-5 pt-3 md:hidden">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 text-sm font-medium text-slate-700">
          <a href="#how-it-works" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">How it works</a>
          <a href="#who-we-serve" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">For communities</a>
          <a href="#impact" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">Our approach</a>
          <Link to="/volunteer-Register" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">Volunteer</Link>
          {user ? <>
            <Link to="/dashboard" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">Dashboard</Link>
            <button onClick={handleLogout} className="rounded-xl px-3 py-3 text-left font-semibold text-red-700 hover:bg-white">Sign out</button>
          </> : <>
            <Link to="/admin-login" onClick={closeMenu} className="rounded-xl px-3 py-3 hover:bg-white">Admin</Link>
            <Link to="/auth" onClick={closeMenu} className="mt-2 rounded-xl bg-green-800 px-4 py-3 text-center font-semibold text-white">Sign in</Link>
          </>}
        </div>
      </div>}
    </header>
  );
}
