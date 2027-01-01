import type { ReactNode } from 'react';

export function Panel({ children, className = '', title, tone }: { children: ReactNode; className?: string; title?: ReactNode; tone?: 'good' | 'evil' | 'gold' }) {
  const border = tone === 'good' ? 'border-good' : tone === 'evil' ? 'border-evil' : tone === 'gold' ? 'border-gold' : '';
  return (
    <section className={`px-box p-4 ${border} ${className}`}>
      {title && <h2 className="font-title text-gold mb-3 text-[0.8rem] uppercase">{title}</h2>}
      {children}
    </section>
  );
}

export function Title({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={`font-title text-gold text-center text-base uppercase drop-shadow-[2px_2px_0_#000] sm:text-xl ${className}`}>
      {children}
    </h1>
  );
}

export function Blink({ children }: { children: ReactNode }) {
  return <span className="animate-blink">{children}</span>;
}

export function Badge({ children, tone = 'dim' }: { children: ReactNode; tone?: 'dim' | 'gold' | 'good' | 'evil' | 'ok' }) {
  const t = { dim: 'bg-ink-2 text-dim', gold: 'bg-gold text-night', good: 'bg-good text-night', evil: 'bg-evil text-night', ok: 'bg-ok text-night' }[tone];
  return <span className={`font-title inline-block px-2 py-1 text-[0.7rem] uppercase ${t}`}>{children}</span>;
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange(v: boolean): void; label: ReactNode; hint?: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 py-1 text-left disabled:opacity-40"
      aria-pressed={checked}
    >
      <span className={`grid h-7 w-12 shrink-0 border-2 ${checked ? 'border-ok bg-ok/30' : 'border-line bg-night'}`}>
        <span className={`m-[2px] h-3 w-4 ${checked ? 'bg-ok justify-self-end' : 'bg-dim'}`} />
      </span>
      <span className="leading-none">
        <span className="block text-xl">{label}</span>
        {hint && <span className="text-dim block text-base">{hint}</span>}
      </span>
    </button>
  );
}
