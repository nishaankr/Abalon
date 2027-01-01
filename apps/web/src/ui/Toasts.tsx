import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { sfx } from '../lib/sfx';
import { steps } from './motion';

interface Toast {
  id: number;
  text: string;
  tone: 'error' | 'info';
}

interface ToastStore {
  toasts: Toast[];
  push(text: string, tone?: Toast['tone']): void;
}

let next = 1;
export const useToasts = create<ToastStore>((set) => ({
  toasts: [],
  push: (text, tone = 'error') => {
    const id = next++;
    if (tone === 'error') sfx.error();
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500);
  },
}));

export const toast = (text: string, tone?: Toast['tone']) => useToasts.getState().push(text, tone);

export function Toasts() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: steps(3) }}
            className={`px-box max-w-md px-4 py-2 text-xl ${t.tone === 'error' ? 'border-evil' : 'border-good'}`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
