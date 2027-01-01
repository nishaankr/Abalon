import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { endingLines } from '../src/narrator/hype';
import { lineOf, MOMENTS, prologueFor, type MomentId } from '../src/narrator/lines';
import { envelopeOf, speechFrame } from '../src/narrator/speech';
import { CUES, drawVesper, LOOKS, moodAt, MOODS, type Look } from '../src/narrator/vesper';
import { allFiles, buildReadmeVoice, buildVoiceScript, nightLines } from './voice-script';

const root = new URL('../../../', import.meta.url);
const SCRIPT = new URL('docs/voice-script.md', root);
const README = new URL('apps/web/public/placeholder/README.txt', root);
const AUDIO = new URL('apps/web/public/placeholder/audio/', root);


describe('narrator lines', () => {
  it('every clip id is unique across moments and the night ritual', () => {
    const ids = allFiles().flatMap((f) => f.ids);
    expect(new Set(ids).size).toBe(ids.length);
    expect(nightLines()).toHaveLength(17);
  });

  it('no line contains a placeholder or player name slot', () => {
    for (const m of Object.keys(MOMENTS) as MomentId[])
      expect(lineOf(m).text).not.toMatch(/[{}<>$]/);
  });

  it('prologue includes Merlin only when Merlin is in the game', () => {
    expect(prologueFor(['merlin', 'assassin'])).toContain('prologue-merlin');
    expect(prologueFor([])).not.toContain('prologue-merlin');
  });
});

describe('endings', () => {
  it('each ending has a verdict and an epilogue for the winners', () => {
    for (const [w, r] of [
      ['evil', 'MERLIN_ASSASSINATED'],
      ['good', 'MERLIN_SURVIVED'],
      ['evil', 'THREE_FAILS'],
      ['evil', 'FIVE_REJECTIONS'],
      ['good', 'THREE_SUCCESSES'],
    ] as const) {
      const e = endingLines(w, r);
      expect(e.verdict.length).toBeGreaterThan(0);
      expect(e.after).toEqual([w === 'good' ? 'epilogue-good' : 'epilogue-evil']);
      expect(e.suspense.length > 0).toBe(r.startsWith('MERLIN'));
    }
  });
});

describe('Vesper', () => {
  const texts = new Map<string, string>([
    ...(Object.keys(MOMENTS) as MomentId[]).map((m) => [m, lineOf(m).text] as const),
    ...nightLines().map((l) => [l.id, l.text] as const),
  ]);

  it('has a mood for every line, and every mid-line cue matches the text in order', () => {
    expect(Object.keys(CUES).sort()).toEqual([...texts.keys()].sort());
    for (const [id, [, ...cues]] of Object.entries(CUES)) {
      let last = 0;
      for (const [phrase] of cues) {
        const at = texts.get(id)!.indexOf(phrase);
        expect(at, `${id}: ${phrase}`).toBeGreaterThan(last);
        last = at;
      }
    }
  });

  it('never hints at the result before the Assassin is revealed', () => {
    const text = texts.get('assassin-strike')!;
    for (let i = 0; i <= text.length; i++)
      expect(['whisper', 'surprised']).toContain(moodAt('assassin-strike', text, i));
  });

  it('draws every mood in every look, each one different', () => {
    const seen = new Set<string>();
    for (const look of Object.keys(LOOKS) as Look[])
      for (const mood of MOODS) {
        const px: string[] = [];
        const ctx = { fillStyle: '', clearRect: () => undefined, fillRect(x: number, y: number) { px.push(`${x},${y},${this.fillStyle}`); } };
        drawVesper(ctx, { m: 2, blink: false, f: 3, age: 20, mood, look, talking: true });
        seen.add(px.join());
      }
    expect(seen.size).toBe(MOODS.length * Object.keys(LOOKS).length);
  });

  it('types the text in time with the voice', () => {
    const loud = Array.from({ length: 1000 }, (_, i) => (i % 2 ? 0.5 : -0.5));
    const env = envelopeOf(Float32Array.from([...loud, ...new Array<number>(1000).fill(0), ...loud]), 1000);
    const chars = (t: number) => speechFrame(env, 100, t).chars;
    expect(speechFrame(env, 100, 0.5).mouth).toBe(3);
    expect(speechFrame(env, 100, 1.5).mouth).toBe(0);
    expect(chars(1.7)).toBe(chars(1.3)); // text waits through a pause
    expect(chars(3)).toBe(100);
  });
});

describe('recordings', () => {
  it('every line has a recorded clip, and no clip is misnamed', () => {
    const ids = allFiles().flatMap((f) => f.ids);
    const clips = readdirSync(AUDIO).filter((f) => f.endsWith('.mp3'));
    expect(clips.sort()).toEqual(ids.map((id) => `${id}.mp3`).sort());
    for (const f of clips) expect(statSync(new URL(f, AUDIO)).size, f).toBeGreaterThan(1000);
  });
});

describe('recording script', () => {
  it('docs/voice-script.md and the README slot list are up to date (run `pnpm voice-script`)', () => {
    const script = buildVoiceScript();
    const readme = readFileSync(README, 'utf8');
    const voice = readme.replace(/(>>> voice[^\n]*\n)[\s\S]*?(<<< voice)/, `$1${buildReadmeVoice()}\n$2`);
    if (process.env.UPDATE_VOICE_SCRIPT) {
      writeFileSync(SCRIPT, script);
      writeFileSync(README, voice);
    }
    expect(readFileSync(SCRIPT, 'utf8')).toBe(script);
    expect(readFileSync(README, 'utf8')).toBe(voice);
  });
});
