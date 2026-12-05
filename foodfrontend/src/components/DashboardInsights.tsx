import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, BarChart3 } from "lucide-react";

export interface InsightMetric {
  label: string;
  value: number;
  note: string;
  icon: LucideIcon;
  tone: string;
}

export interface InsightSlice {
  label: string;
  value: number;
  color: string;
}

export interface InsightReport {
  label: string;
  title: string;
  description: string;
  values: InsightSlice[];
}

interface DashboardInsightsProps {
  eyebrow: string;
  title: string;
  description: string;
  metrics: InsightMetric[];
  reports: InsightReport[];
}

export default function DashboardInsights({ eyebrow, title, description, metrics, reports }: DashboardInsightsProps) {
  const [activeReport, setActiveReport] = useState(0);
  const report = reports[activeReport];
  const maxValue = Math.max(...(report?.values.map((item) => item.value) ?? [0]), 1);
  const reportTotal = report?.values.reduce((total, item) => total + item.value, 0) ?? 0;

  return (
    <section className="mb-8 space-y-5" aria-label={`${title} overview`}>
      <div className="flex flex-col justify-between gap-4 rounded-[1.75rem] bg-slate-950 p-6 text-white shadow-xl shadow-slate-900/10 sm:p-8 lg:flex-row lg:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[.15em] text-lime-200"><span className="h-1.5 w-1.5 rounded-full bg-lime-300" />{eyebrow}</div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{description}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-300"><BarChart3 size={18} className="text-lime-300" /> Data from your current workspace</div>
      </div>

      <div className={`grid gap-4 sm:grid-cols-2 ${metrics.length > 4 ? "2xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        {metrics.map(({ label, value, note, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={19} /></span></div>
          <div className="mt-4 flex items-end justify-between gap-3"><strong className="text-3xl font-semibold tracking-tight text-slate-950">{value.toLocaleString()}</strong><span className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500"><ArrowUpRight size={13} />{note}</span></div>
        </article>)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-label="Interactive data breakdown">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div><p className="text-xs font-bold uppercase tracking-[.15em] text-green-700">Analytics</p><h3 className="mt-1 text-lg font-semibold text-slate-950">{report?.title}</h3><p className="mt-1 text-sm text-slate-500">{report?.description}</p></div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Choose analytics breakdown">
              {reports.map((item, index) => <button key={item.label} type="button" role="tab" aria-selected={activeReport === index} onClick={() => setActiveReport(index)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${activeReport === index ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{item.label}</button>)}
            </div>
          </div>
          {report?.values.length ? <div className="mt-7 space-y-5">
            {report.values.map((item) => <div key={item.label}>
              <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="flex items-center gap-2 font-medium text-slate-700"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</span><span className="font-semibold tabular-nums text-slate-900">{item.value.toLocaleString()}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.max(item.value > 0 ? 3 : 0, (item.value / maxValue) * 100)}%`, backgroundColor: item.color }} /></div>
            </div>)}
          </div> : <div className="mt-7 rounded-xl bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">No records are available for this breakdown yet.</div>}
        </section>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[.15em] text-green-700">At a glance</p>
          <h3 className="mt-1 text-lg font-semibold text-slate-950">{report?.label} mix</h3>
          <div className="my-7 flex items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center rounded-full" style={{ background: reportTotal ? `conic-gradient(${report?.values.map((item, index, values) => { const before = values.slice(0, index).reduce((sum, value) => sum + value.value, 0); const start = (before / reportTotal) * 100; const end = ((before + item.value) / reportTotal) * 100; return `${item.color} ${start}% ${end}%`; }).join(", ")})` : "conic-gradient(#e2e8f0 0% 100%)" }}>
              <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white text-center"><strong className="text-3xl font-semibold text-slate-950">{reportTotal.toLocaleString()}</strong><span className="mt-1 text-xs text-slate-500">records</span></div>
            </div>
          </div>
          <div className="space-y-2.5">
            {report?.values.map((item) => <div key={item.label} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 text-slate-600"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</span><span className="font-semibold text-slate-900">{reportTotal ? Math.round((item.value / reportTotal) * 100) : 0}%</span></div>)}
          </div>
        </aside>
      </div>
    </section>
  );
}
