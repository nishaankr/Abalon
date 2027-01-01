/** Loudness samples per second. */
export const RATE = 25;

/** Loudness of a clip over time, 0..1, RATE samples per second. */
export function envelopeOf(samples: Float32Array, sampleRate: number): number[] {
  const n = Math.floor(sampleRate / RATE);
  const out: number[] = [];
  for (let i = 0; i + n <= samples.length; i += n) {
    let sum = 0;
    for (let j = i; j < i + n; j++) sum += (samples[j] ?? 0) ** 2;
    out.push(Math.sqrt(sum / n));
  }
  const loud = [...out].sort((a, b) => a - b)[Math.floor(out.length * 0.95)] || 1;
  return out.map((v) => Math.min(1, v / loud));
}

const VOICED = 0.1;

/** Mouth shape and characters typed, `t` seconds into a clip. Text waits during pauses. */
export function speechFrame(
  env: readonly number[],
  length: number,
  t: number,
): { mouth: number; chars: number } {
  const i = Math.floor(t * RATE);
  const v = env[i] ?? 0;
  let total = 0;
  let spoken = 0;
  env.forEach((x, k) => {
    if (x < VOICED) return;
    total++;
    if (k <= i + 4) spoken++; // the text leads the voice very slightly
  });
  return {
    mouth: v < VOICED ? 0 : v < 0.33 ? 1 : v < 0.66 ? 2 : 3,
    chars: total === 0 ? length : Math.ceil((length * spoken) / total),
  };
}
