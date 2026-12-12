import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; kind: ToastKind };
type ToastContextValue = { notify: (message: string, kind?: ToastKind) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, kind }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 5000);
  }, []);
  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id));

  return <ToastContext.Provider value={{ notify }}>
    {children}
    <div aria-live="polite" aria-relevant="additions" className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">
      <AnimatePresence initial={false}>{items.map((item) => {
        const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? AlertCircle : Info;
        const color = item.kind === 'success' ? 'border-emerald-200 bg-white text-emerald-950' : item.kind === 'error' ? 'border-rose-200 bg-white text-rose-950' : 'border-blue-200 bg-white text-blue-950';
        return <motion.div key={item.id} role={item.kind === 'error' ? 'alert' : 'status'} initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-xl ${color}`}>
          <Icon size={20} className="mt-0.5 shrink-0" />
          <p className="flex-1 text-sm font-medium leading-5">{item.message}</p>
          <button type="button" onClick={() => dismiss(item.id)} aria-label="Dismiss notification" className="rounded-lg p-1 opacity-60 hover:bg-slate-100 hover:opacity-100"><X size={16} /></button>
        </motion.div>;
      })}</AnimatePresence>
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
