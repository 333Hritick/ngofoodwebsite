import { HeartHandshake, Mail, Phone } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-slate-950 px-5 pb-8 pt-14 text-slate-300 sm:px-8 lg:px-12">
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_.8fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-3 text-xl font-bold tracking-tight text-white"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-800"><HeartHandshake size={21} /></span>FoodShare</Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">Connecting food donors and community organizations to help surplus food reach people.</p>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Explore</h3>
          <ul className="space-y-3 text-sm">
            <li><a href="#how-it-works" className="hover:text-lime-300">How it works</a></li>
            <li><a href="#who-we-serve" className="hover:text-lime-300">For communities</a></li>
            <li><a href="#impact" className="hover:text-lime-300">Our approach</a></li>
            <li><Link to="/volunteer-Register" className="hover:text-lime-300">Volunteer</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Get in touch</h3>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3"><Mail size={16} className="text-lime-300" /><a href="mailto:hritickumar3138@gmail.com" className="hover:text-lime-300">hritickumar3138@gmail.com</a></li>
            <li className="flex items-center gap-3"><Phone size={16} className="text-lime-300" /><a href="tel:+919876543210" className="hover:text-lime-300">+91 98765 43210</a></li>
            <li><Link to="/auth" className="inline-flex items-center gap-2 pt-2 font-semibold text-lime-300 hover:text-white">Join FoodShare <span aria-hidden="true">→</span></Link></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-6 text-xs text-slate-500">© {new Date().getFullYear()} FoodShare. Connecting good food with community care.</div>
    </footer>
  );
}
