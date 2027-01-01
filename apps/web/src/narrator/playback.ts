import { create } from 'zustand';
import { useSound } from '../lib/sfx';
import { clipUrl, voiceAudio } from '../lib/voiceAudio';
import { envelopeOf } from './speech';

/**
 * Playback chain for one narration line (PLAN §8):
 *   1. bundled/custom clip /placeholder/audio/<id>.mp3
 *   2. offline speechSynthesis voice (localService === true)
 *   3. on-screen text only (caller shows the text; we just wait a reading time)
 * Every step resolves when the line has finished (or was cancelled via the signal).
 */
export type Channel = 'clip' | 'voice' | 'text';

/** The line being delivered right now, so the portrait and typed text can follow it. */
export interface Speech {
  id: string;
  text: string;
  channel: Channel;
  startedAt: number;
  audio?: HTMLAudioElement;
  env?: number[];
}
export const useSpeech = create<{ speech: Speech | null }>(() => ({ speech: null }));

const envCache = new Map<string, Promise<number[] | undefined>>();
/** Loudness of a clip over time, measured on this device (so replaced clips stay in sync). */
function clipEnvelope(id: string): Promise<number[] | undefined> {
  let p = envCache.get(id);
  if (!p) {
    p = fetch(clipUrl(id))
      .then((r) => r.arrayBuffer())
      .then((b) => new OfflineAudioContext(1, 1, 24000).decodeAudioData(b))
      .then((b) => envelopeOf(b.getChannelData(0), b.sampleRate))
      .catch(() => undefined);
    envCache.set(id, p);
  }
  return p;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      resolve();
    }, { once: true });
  });

const clipCache = new Map<string, Promise<boolean>>();
/** Whether a recorded clip exists for this id (cached; missing files are fine). */
export function hasClip(id: string): Promise<boolean> {
  let p = clipCache.get(id);
  if (!p) {
    p = fetch(clipUrl(id), { method: 'HEAD' })
      .then((r) => r.ok && (r.headers.get('content-type') ?? '').includes('audio'))
      .catch(() => false);
    clipCache.set(id, p);
  }
  return p;
}

function playClipLine(
  id: string,
  signal: AbortSignal,
  onAudio: (a: HTMLAudioElement) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(true);
    const audio = voiceAudio();
    // The element is shared, so stop listening as soon as this line is over.
    const listening = new AbortController();
    const finish = (ok: boolean) => {
      if (listening.signal.aborted) return;
      listening.abort();
      audio.pause();
      resolve(ok);
    };
    audio.src = clipUrl(id);
    onAudio(audio);
    const opts = { signal: listening.signal };
    audio.addEventListener('ended', () => finish(true), opts);
    audio.addEventListener('error', () => finish(false), opts);
    signal.addEventListener('abort', () => finish(true), opts);
    audio.play().catch(() => finish(false));
  });
}

let cachedVoice: SpeechSynthesisVoice | null | undefined;
async function offlineVoice(): Promise<SpeechSynthesisVoice | null> {
  if (cachedVoice !== undefined) return cachedVoice;
  if (!('speechSynthesis' in window)) return (cachedVoice = null);
  let voices = speechSynthesis.getVoices();
  if (voices.length === 0) {
    await new Promise<void>((r) => {
      const t = setTimeout(r, 800);
      speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); r(); }, { once: true });
    });
    voices = speechSynthesis.getVoices();
  }
  const local = voices.filter((v) => v.localService);
  cachedVoice = local.find((v) => v.lang.startsWith('en-GB')) ?? local.find((v) => v.lang.startsWith('en')) ?? local[0] ?? null;
  return cachedVoice;
}

/**
 * Speaks with the offline device voice. Chrome has a long-standing bug where long
 * utterances stall and `onend` never fires, so we keep the engine alive with periodic
 * pause/resume and resolve on a safety timeout based on the text length.
 */
function speak(text: string, voice: SpeechSynthesisVoice, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.rate = 0.9;
    u.pitch = 0.8;
    let settled = false;
    const words = text.split(/\s+/).length;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearInterval(keepAlive);
      clearTimeout(safety);
      resolve(ok);
    };
    const keepAlive = setInterval(() => {
      if (speechSynthesis.speaking) {
        speechSynthesis.pause();
        speechSynthesis.resume();
      }
    }, 10_000);
    const safety = setTimeout(() => {
      speechSynthesis.cancel();
      finish(true);
    }, 4000 + words * 700);
    u.onend = () => finish(true);
    u.onerror = () => finish(false);
    signal.addEventListener(
      'abort',
      () => {
        speechSynthesis.cancel();
        finish(true);
      },
      { once: true },
    );
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}

export async function playLine(line: { id: string; text: string }, signal: AbortSignal, onChannel: (c: Channel) => void): Promise<void> {
  let mine: Speech | null = null;
  const begin = (channel: Channel, audio?: HTMLAudioElement) => {
    const s: Speech = { id: line.id, text: line.text, channel, startedAt: performance.now(), audio };
    mine = s;
    useSpeech.setState({ speech: s });
    onChannel(channel);
    if (channel === 'clip') void clipEnvelope(line.id).then((env) => { s.env = env; });
  };
  try {
    await deliver(line, signal, begin);
  } finally {
    // A newer line may already have taken over.
    if (useSpeech.getState().speech === mine) useSpeech.setState({ speech: null });
  }
}

async function deliver(line: { id: string; text: string }, signal: AbortSignal, begin: (c: Channel, audio?: HTMLAudioElement) => void): Promise<void> {
  const { muted, voice } = useSound.getState();
  if (!muted && voice) {
    if (await hasClip(line.id)) {
      if (await playClipLine(line.id, signal, (a) => begin('clip', a))) return;
    }
    if (signal.aborted) return;
    const voice = await offlineVoice();
    if (voice && !signal.aborted) {
      begin('voice');
      if (await speak(line.text, voice, signal)) return;
    }
  }
  if (signal.aborted) return;
  begin('text');
  await sleep(Math.max(2500, line.text.split(' ').length * 380), signal);
}

export { sleep };
