import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { useWakeLock } from '../lib/hooks';
import { score } from '../lib/sfx';
import { load, save } from '../lib/storage';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/Panel';
import { announceAndWait, stopAnnouncer, useAnnouncer } from './announcer';
import { Cinema } from './cinema/Cinema';
import { prologueFor, type MomentId } from './lines';
import { VesperBox } from './VesperBox';

const KEY = 'avalon.openingStory';
/** Whether the prologue plays before each game. On unless someone turns it off. */
export const useStory = create<{ on: boolean; setOn(on: boolean): void }>((set) => ({
  on: load(KEY, true),
  setOn: (on) => {
    save(KEY, on);
    set({ on });
  },
}));

export function StoryToggle() {
  const { on, setOn } = useStory();
  return (
    <Toggle
      checked={on}
      onChange={setOn}
      label="Play the prologue first"
      hint="About 90 seconds. You can skip it."
    />
  );
}

/** Plays the prologue right now, without starting a game. */
export function HearPrologue({ after = 'off' }: { after?: 'off' | 'lobby' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" className="w-full" onClick={() => setOpen(true)}>
        ✦ Hear the prologue
      </Button>
      {open && (
        <Prologue
          roles={['merlin']}
          onDone={() => {
            setOpen(false);
            score(after);
          }}
        />
      )}
    </>
  );
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One-minute dark tale of Camelot before the roles are dealt (skippable). */
export function Prologue({ roles, onDone }: { roles: readonly string[]; onDone: () => void }) {
  const [order] = useState(() => prologueFor(roles));
  const short = window.innerHeight < 500;
  useWakeLock();
  const [idx, setIdx] = useState(0);
  const caption = useAnnouncer((s) => s.caption);
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    stopAnnouncer();
    onDone();
  };
  useEffect(() => {
    let live = true;
    score('prologue');
    void (async () => {
      for (const [i, m] of order.entries()) {
        if (!live) return;
        setIdx(i);
        await announceAndWait(m, { replace: i === 0, delayMs: i === 0 ? 1500 : 900 });
      }
      if (!live) return;
      await wait(1200);
      if (live) finish();
    })();
    return () => {
      live = false;
      stopAnnouncer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A portal: screens that slide in would otherwise trap a full-screen overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 overflow-hidden bg-black sm:gap-3 md:landscape:py-[3vh]">
      <div className="flex w-full shrink-0 items-center justify-between px-3 landscape:absolute landscape:inset-x-0 landscape:top-2 landscape:z-10">
        <span className="text-dim text-xl" aria-label={`Part ${idx + 1} of ${order.length}`}>
          {idx + 1} / {order.length}
        </span>
        <Button variant="ghost" size="sm" sound="back" onClick={finish}>
          Skip ▶▶
        </Button>
      </div>
      <div className="cinema-room">
        <Cinema order={order} idx={idx} />
      </div>
      <div
        className={`w-[min(94vw,1000px)] shrink-0 ${short ? 'min-h-[9.5rem]' : 'min-h-[18rem] sm:min-h-[14rem]'}`}
      >
        {caption && order.includes(caption.id as MomentId) && (
          <VesperBox key={caption.id} id={caption.id} text={caption.text} compact={short} />
        )}
      </div>
    </div>,
    document.body,
  );
}
