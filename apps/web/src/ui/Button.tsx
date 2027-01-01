import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { sfx } from '../lib/sfx';

type Variant = 'gold' | 'good' | 'evil' | 'ghost' | 'ok';

const VARIANTS: Record<Variant, string> = {
  gold: 'bg-gold text-night border-gold-deep',
  good: 'bg-good text-night border-good-deep',
  evil: 'bg-evil text-night border-evil-deep',
  ok: 'bg-ok text-night border-[#4a8762]',
  ghost: 'bg-ink-2 text-parch border-line',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
  /** Sound on press (default: click). Pass null for silence. */
  sound?: keyof typeof sfx | null;
}

export function Button({ variant = 'gold', size = 'md', className = '', children, sound = 'click', onClick, disabled, ...rest }: ButtonProps) {
  const sizes = { sm: 'min-h-11 px-3 py-2 text-[0.75rem]', md: 'min-h-12 px-4 py-3 text-xs', lg: 'px-5 py-4 text-sm' }[size];
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      onClick={(e) => {
        if (sound) sfx[sound]();
        onClick?.(e);
      }}
      className={[
        'font-title relative select-none border-2 uppercase transition-none',
        'shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)] active:translate-y-px active:shadow-none',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-y-0',
        VARIANTS[variant],
        sizes,
        className,
      ].join(' ')}
    >
      {children}
    </button>
  );
}
