import type { NarrationLine } from '@avalon/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { Blink } from '../ui/Panel';
import { playLine, sleep, type Channel } from './playback';
import { VesperBox } from './VesperBox';

/** Narrator screen: current line, progress, pause/replay/skip. Calls onDone after the last line. */
export function Narrator({
  lines,
  onDone,
  autoStart = false,
  autoFinish = false,
}: {
  lines: NarrationLine[];
  onDone(): void;
  autoStart?: boolean;
  /** Carry straight on after the last line instead of waiting for a tap. */
  autoFinish?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoStart);
  const [channel, setChannel] = useState<Channel>('text');
  const [countdown, setCountdown] = useState(0);
  const [nonce, setNonce] = useState(0); // bump to restart the current line
  const ctrl = useRef<AbortController | null>(null);
  const done = index >= lines.length;

  const stop = useCallback(() => {
    ctrl.current?.abort();
    ctrl.current = null;
  }, []);

  useEffect(() => {
    if (!playing || done) return;
    const c = new AbortController();
    ctrl.current = c;
    const line = lines[index]!;
    void (async () => {
      setCountdown(0);
      await playLine(line, c.signal, setChannel);
      // Pause after the line, with a visible countdown.
      let left = line.pauseMs;
      while (left > 0 && !c.signal.aborted) {
        setCountdown(Math.ceil(left / 1000));
        await sleep(Math.min(250, left), c.signal);
        left -= 250;
      }
      if (!c.signal.aborted) setIndex((i) => i + 1);
    })();
    return () => c.abort();
  }, [playing, index, done, lines, nonce]);

  useEffect(() => () => stop(), [stop]);

  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  });
  useEffect(() => {
    if (done && autoFinish) finish.current();
  }, [done, autoFinish]);

  const line = lines[Math.min(index, lines.length - 1)];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1">
        {lines.map((l, i) => (
          <span key={l.id} className={`h-2 flex-1 ${i < index ? 'bg-gold' : i === index ? 'bg-gold/50' : 'bg-line'}`} />
        ))}
      </div>
      {done ? (
        <div className="px-box border-gold grid min-h-56 place-items-center p-6 text-center">
          <p className="font-title text-gold text-sm uppercase">The night is over</p>
        </div>
      ) : (
        <VesperBox key={`${line!.id}-${nonce}`} id={line!.id} text={line!.text} />
      )}
      <p className="text-dim text-center text-lg">
        {done ? '' : !playing ? 'Paused' : countdown > 0 ? `Next in ${countdown}…` : channel === 'clip' ? '♪ playing voice line' : channel === 'voice' ? '♪ speaking' : <Blink>reading…</Blink>}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {done ? (
          <>
            <Button variant="ghost" onClick={() => { setIndex(0); setPlaying(true); }}>Replay all</Button>
            <Button size="lg" sound="start" onClick={onDone}>Continue</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={() => { stop(); setNonce((n) => n + 1); setPlaying(true); }}>⟲ Replay</Button>
            <Button size="sm" onClick={() => { if (playing) stop(); setPlaying((p) => !p); }}>{playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button variant="ghost" size="sm" onClick={() => { stop(); setIndex((i) => i + 1); }}>Skip ▶▶</Button>
          </>
        )}
      </div>
    </div>
  );
}
