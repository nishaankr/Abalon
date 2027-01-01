import { create } from 'zustand';
import { playSound } from './medieval';
import { setMusic, type Mood } from './music';
import { load, save } from './storage';

/** Sound settings, and one named effect per game event (synthesised in medieval.ts). */
interface SoundPrefs {
  muted: boolean;
  voice: boolean;
  /** Background music on or off. */
  ambience: boolean;
  toggle(): void;
  toggleVoice(): void;
  toggleAmbience(): void;
}

export const useSound = create<SoundPrefs>((set, get) => ({
  muted: load('avalon.muted', false),
  voice: load('avalon.voice', true),
  ambience: load('avalon.ambience', true),
  toggle: () => {
    const muted = !get().muted;
    save('avalon.muted', muted);
    set({ muted });
    applyScore();
  },
  toggleVoice: () => {
    const voice = !get().voice;
    save('avalon.voice', voice);
    set({ voice });
  },
  toggleAmbience: () => {
    const ambience = !get().ambience;
    save('avalon.ambience', ambience);
    set({ ambience });
    applyScore();
  },
}));

let wanted: { mood: Mood; intensity: number } = { mood: 'off', intensity: 0 };
function applyScore() {
  const { muted, ambience } = useSound.getState();
  setMusic(muted || !ambience ? 'off' : wanted.mood, wanted.intensity);
}
/** Background music (darker as `intensity` → 1). Respects mute and the music toggle. */
export function score(mood: Mood, intensity = 0): void {
  wanted = { mood, intensity };
  applyScore();
}

/** Sound id for each game event. */
const EVENTS = {
  click: 'tap',
  select: 'select',
  back: 'back',
  error: 'error',
  reveal: 'reveal',
  hide: 'hide',
  card: 'page',
  approve: 'approved',
  reject: 'rejected',
  success: 'success',
  fail: 'fail',
  win: 'good-win',
  lose: 'evil-win',
  tick: 'tap',
  start: 'strum',
  night: 'night',
  dawn: 'dawn',
  pass: 'pass',
  lady: 'lady',
  assassin: 'assassin',
  drumroll: 'drumroll',
  spell: 'spell',
} as const;
type SfxName = keyof typeof EVENTS;

export const sfx = Object.fromEntries(
  (Object.keys(EVENTS) as SfxName[]).map((name) => [
    name,
    () => {
      if (!useSound.getState().muted) playSound(EVENTS[name]);
    },
  ]),
) as Record<SfxName, () => void>;

/** When the table announcer is speaking, components should not also play voice clips. */
let announcerActive = false;
export function setAnnouncerActive(v: boolean): void {
  announcerActive = v;
}

/**
 * Optional recorded clips (custom voice lines). Missing files are ignored silently.
 * See public/placeholder/README.txt for the slot names.
 */
export function playClip(name: string): void {
  if (useSound.getState().muted || !useSound.getState().voice || announcerActive) return;
  try {
    const a = new Audio(`${import.meta.env.BASE_URL}placeholder/audio/${name}.mp3`);
    a.addEventListener('error', () => undefined);
    void a.play().catch(() => undefined);
  } catch {
    /* ignore */
  }
}
