import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { steps } from './motion';

/** In-app confirmation dialog (pixel style). */
export function Confirm({ title, children, confirmLabel = 'Confirm', tone = 'gold', onConfirm, onCancel }: {
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  tone?: 'gold' | 'evil';
  onConfirm(): void;
  onCancel(): void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6">
      <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ duration: 0.2, ease: steps(3) }} className="px-box border-gold w-full max-w-sm p-5 text-center">
        <h2 className="font-title text-gold mb-3 text-xs uppercase">{title}</h2>
        {children && <div className="mb-4 text-xl">{children}</div>}
        <div className="flex justify-center gap-3">
          <Button variant="ghost" sound="back" onClick={onCancel}>
            Back
          </Button>
          <Button variant={tone} sound="select" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
