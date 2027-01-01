/**
 * The one audio element every recorded line plays through. Phones (iPhones above all) only
 * let an element make sound later, on its own, if it was first started by a tap. So the first
 * tap anywhere plays a moment of silence on it, and after that the narrator can always speak.
 */
const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

let element: HTMLAudioElement | null = null;

export function voiceAudio(): HTMLAudioElement {
  element ??= new Audio();
  return element;
}

export const clipUrl = (id: string) => `${import.meta.env.BASE_URL}placeholder/audio/${id}.mp3`;

function unlock(): void {
  const a = voiceAudio();
  if (a.src) return; // already speaking
  a.src = SILENCE;
  a.play().catch(() => undefined);
}

if (typeof document !== 'undefined')
  document.addEventListener('click', unlock, { once: true, capture: true });
