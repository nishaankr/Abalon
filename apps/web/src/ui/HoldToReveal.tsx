import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../lib/sfx';
import { Blink } from './Panel';

/**
 * Secret content is rendered ONLY while the button is held, and hides on release.
 * Long-press context menus are suppressed so mobile browsers don't interrupt.
 */
export function HoldToReveal({
  children,
  label = 'Hold to reveal',
  onReveal,
  className = '',
}: {
  children: () => ReactNode;
  label?: string;
  onReveal?: () => void;
  className?: string;
}) {
  const [held, setHeld] = useState(false);
  const revealedOnce = useRef(false);

  useEffect(() => {
    if (!held) return;
    const up = () => setHeld(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', up);
    };
  }, [held]);

  const start = () => {
    setHeld(true);
    sfx.reveal();
    if (!revealedOnce.current) {
      revealedOnce.current = true;
      onReveal?.();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        start();
      }}
      onPointerUp={() => {
        if (held) sfx.hide();
        setHeld(false);
      }}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !held) start();
      }}
      onKeyUp={() => setHeld(false)}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
      className={`px-box relative min-h-72 cursor-pointer p-4 ${held ? 'border-gold' : ''} ${className}`}
    >
      {held ? (
        children()
      ) : (
        <div className="grid min-h-64 place-items-center text-center">
          <div>
            <div className="mb-4 grid grid-cols-3 gap-1 opacity-60">
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i} className="bg-line h-4 w-4" />
              ))}
            </div>
            <p className="font-title text-gold text-[0.8rem] uppercase">
              <Blink>▶</Blink> {label}
            </p>
            <p className="text-dim mt-2 text-lg">Only you should look. Release to hide.</p>
          </div>
        </div>
      )}
    </div>
  );
}
