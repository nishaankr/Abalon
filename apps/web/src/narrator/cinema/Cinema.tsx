import { useEffect, useRef } from 'react';
import type { MomentId } from '../lines';
import { loadSheet } from './cast';
import { canvas, H, quantise, tint, W, type Ctx } from './engine';
import { SCENES } from './scenes';

const FRAME_MS = 1000 / 15;
const SHEET = `${import.meta.env.BASE_URL}placeholder/art/camelot.png`;

function paint(c: Ctx, id: MomentId, t: number, calm: boolean) {
  const scene = SCENES[id];
  if (!scene) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.fillStyle = '#04010b';
  c.fillRect(0, 0, W, H);
  c.save();
  scene.draw({ c, t, calm });
  c.restore();
  // scenes open in four hard steps, like an old cartridge fading its palette in
  if (t < 0.64) tint(c, '#04010b', 1 - Math.floor(t / 0.16) * 0.25, 'source-over');
  quantise(c);
}

/** Draws the later scenes once off screen, one at a time, so that none of them stutters in. */
async function rehearse(order: readonly MomentId[], calm: boolean, live: () => boolean) {
  const [, c] = canvas(W, H);
  for (const id of order.slice(1)) {
    await new Promise((r) => setTimeout(r, 700));
    if (!live()) return;
    paint(c, id, 3, calm);
  }
}

/** The moving picture above the dialogue box. One steady scene per part of the tale. */
export function Cinema({ order, idx }: { order: readonly MomentId[]; idx: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const id = order[idx]!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    let live = true;
    void loadSheet(SHEET)
      .catch(() => undefined)
      .then(() => rehearse(order, calm, () => live));
    return () => {
      live = false;
    };
  }, [order, calm]);

  useEffect(() => {
    const c = ref.current?.getContext('2d', { willReadFrequently: true });
    if (!c) return;
    c.imageSmoothingEnabled = false;
    let raf = 0;
    let last = -1;
    let born = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      born ||= now;
      const t = (now - born) / 1000;
      const frame = Math.floor((now - born) / FRAME_MS);
      if (frame === last) return;
      last = frame;
      paint(c, id, t, calm);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id, calm]);

  return (
    <div className="cinema">
      <canvas ref={ref} width={W} height={H} aria-hidden className="pixel" />
      <p key={id} className="cinema-title font-title">
        {SCENES[id]?.title}
      </p>
    </div>
  );
}
