import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { useSound } from '../lib/sfx';
import { load, save } from '../lib/storage';
import { useSpeech } from './playback';
import { speechFrame } from './speech';
import { drawVesper, LOOKS, moodAt, type Look, type Mood } from './vesper';

const savedLook = load<Look>('avalon.narratorLook', 'moon');
export const useNarratorLook = create<{ look: Look; setLook(l: Look): void }>((set) => ({
  look: savedLook in LOOKS ? savedLook : 'moon',
  setLook: (look) => {
    save('avalon.narratorLook', look);
    set({ look });
  },
}));

const FRAME_MS = 83;
const CHARS_PER_SECOND = 24;
const BABBLE = [1, 3, 2, 0, 2, 1, 3, 1];

/** Retro dialogue box: Vesper's talking portrait beside text typed in time with the voice. */
export function VesperBox({
  id,
  text,
  sub,
  onSkip,
  compact = false,
}: {
  /** Smaller portrait and text, for a side column. */
  compact?: boolean;
  id: string;
  text: string;
  sub?: string;
  onSkip?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chars, setChars] = useState(0);
  const look = useNarratorLook((s) => s.look);
  const lookRef = useRef(look);
  useEffect(() => {
    lookRef.current = look;
  }, [look]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const born = performance.now();
    let heard = false;
    let mood: Mood | null = null;
    let since = 0;
    let last = -1;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const q = Math.floor(now / FRAME_MS);
      if (q === last) return;
      last = q;
      const f = Math.floor(q / 1.5);

      const typed = (from: number) =>
        Math.min(text.length, Math.ceil(((now - from) / 1000) * CHARS_PER_SECOND));
      const babble = (n: number) => (n < text.length ? BABBLE[q % BABBLE.length]! : 0);
      const speech = useSpeech.getState().speech;
      let n: number;
      let m: number;
      if (speech?.id === id) {
        heard = true;
        if (speech.audio && speech.env) {
          const s = speechFrame(speech.env, text.length, speech.audio.currentTime);
          n = s.chars;
          m = s.mouth;
        } else {
          n = typed(speech.startedAt);
          // The offline voice has no loudness to follow, so keep talking until it ends.
          m = speech.channel === 'voice' ? BABBLE[q % BABBLE.length]! : babble(n);
        }
      } else if (heard) {
        n = text.length;
        m = 0;
      } else {
        // Voice off: type at reading speed. Voice on: give the clip a moment to start.
        const { muted, voice } = useSound.getState();
        const wait = !muted && voice ? 1200 : 0;
        n = Math.max(0, typed(born + wait));
        m = n > 0 ? babble(n) : 0;
      }
      setChars(n);
      const next = moodAt(id, text, n);
      if (next !== mood) {
        mood = next;
        since = f;
      }
      drawVesper(ctx, {
        m,
        blink: q % 46 < 2,
        f: still ? 0 : f,
        age: still ? 99 : f - since,
        mood: next,
        look: lookRef.current,
        talking: m > 0 && !still,
      });
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [id, text]);

  return (
    <div className="px-box border-gold relative flex w-full items-start gap-3 p-3 text-left sm:gap-5 sm:p-4">
      <canvas
        ref={canvas}
        width={64}
        height={64}
        aria-hidden
        className={`pixel bg-ink border-line h-24 w-24 shrink-0 border-2 ${compact ? '' : 'sm:h-36 sm:w-36'}`}
      />
      <div className="min-w-0 flex-1 pb-5">
        <p className="font-title mb-2 text-[0.75rem] text-[#c77dff] uppercase sm:text-xs">Vesper</p>
        <p className="sr-only">{text}</p>
        {/* The untyped rest is laid out invisibly so the box never changes size. */}
        <p className={`text-xl leading-tight ${compact ? '' : 'sm:text-2xl'}`} aria-hidden>
          {text.slice(0, chars)}
          <span className="invisible">{text.slice(chars)}</span>
        </p>
        {sub && <p className="text-gold mt-1 text-xl">{sub}</p>}
      </div>
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="font-title text-dim hover:text-gold absolute right-4 bottom-3 text-[0.7rem] uppercase"
        >
          Skip ▶▶
        </button>
      )}
    </div>
  );
}
