import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSound } from '../lib/sfx';
import { LOOKS, type Look } from '../narrator/vesper';
import { useNarratorLook } from '../narrator/VesperBox';
import { Toggle } from './Panel';

/** One small menu for every sound setting. */
function SoundMenu() {
  const { muted, toggle, voice, toggleVoice, ambience, toggleAmbience } = useSound();
  const [open, setOpen] = useState(false);
  const { look, setLook } = useNarratorLook();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="font-title text-dim hover:text-gold min-h-11 px-2 text-[0.75rem] uppercase"
      >
        {muted ? '♪ Sound off' : '♪ Sound'}
      </button>
      {open && (
        <div className="px-box absolute top-11 right-0 z-50 w-64 p-3">
          <Toggle checked={!muted} onChange={toggle} label="All sound" />
          <Toggle checked={voice} onChange={toggleVoice} label="Narrator voice" disabled={muted} />
          <Toggle checked={ambience} onChange={toggleAmbience} label="Music" disabled={muted} />
          <label className="mt-2 flex items-center justify-between gap-2 text-xl">
            Narrator look
            <select
              value={look}
              onChange={(e) => setLook(e.target.value as Look)}
              className="bg-ink-2 border-line border-2 px-1"
            >
              {(Object.keys(LOOKS) as Look[]).map((l) => (
                <option key={l} value={l}>
                  {LOOKS[l]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

/** Page frame: starfield, top bar (home + sound), content column. */
export function Page({ children, wide = false, right }: { children: ReactNode; wide?: boolean; right?: ReactNode }) {
  return (
    <div className="relative min-h-full">
      <div className="stars" />
      <header className="relative z-20 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)]">
        <Link to="/" className="font-title text-gold text-[0.75rem] uppercase drop-shadow-[2px_2px_0_#000]">
          ♜ Abalon
        </Link>
        <div className="flex items-center gap-4">
          {right}
          <SoundMenu />
        </div>
      </header>
      <main className={`relative z-10 mx-auto flex w-full flex-col gap-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),24px)] ${wide ? 'max-w-6xl' : 'max-w-md'}`}>
        {children}
      </main>
    </div>
  );
}
