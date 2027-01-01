import { normalizeRoles } from './config';
import type { NarrationPace, SpecialRole } from './types';

export interface NarrationLine {
  /**
 * Stable id; also the bundled audio clip name: /placeholder/audio/<id>.mp3.
 * Each distinct wording has its own id (e.g. `evil-open` vs `evil-open-oberon`) so a
 * recorded voice line always matches its text.
 */
  id: string;
  text: string;
  /** Pause after the line, in milliseconds (already scaled by pace). */
  pauseMs: number;
}

const PACE: Record<NarrationPace, number> = { slow: 1.5, normal: 1, fast: 0.6 };
const SHORT = 2000;
const LOOK = 5000;

/** Builds the classic night script from the enabled roles. */
export function buildNightScript(
  config: { roles: readonly SpecialRole[] },
  pace: NarrationPace = 'normal',
): NarrationLine[] {
  const roles = new Set(normalizeRoles(config.roles));
  const merlin = roles.has('merlin');
  const percival = roles.has('percival');
  const morgana = roles.has('morgana');
  const mordred = roles.has('mordred');
  const oberon = roles.has('oberon');
  const k = PACE[pace];
  const lines: NarrationLine[] = [];
  const say = (id: string, text: string, pause: number) =>
    lines.push({ id, text, pauseMs: Math.round(pause * k) });

  say(
    'close-eyes',
    'Everyone… close your eyes. Make a fist, and hold your hand out before you.',
    SHORT,
  );
  say(
    oberon ? 'evil-open-oberon' : 'evil-open',
    oberon
      ? 'Minions of Mordred, all except Oberon… open your eyes. Look around the table, and know your fellow agents of evil.'
      : 'Minions of Mordred… open your eyes. Look around the table, and know your fellow agents of evil.',
    LOOK,
  );
  say('evil-close', 'Minions of Mordred… close your eyes. Keep your secrets close.', SHORT);

  if (merlin) {
    let who = 'Minions of Mordred…';
    const thumbsId = `evil-thumbs${oberon ? '-oberon' : ''}${mordred ? '-mordred' : ''}`;
    if (oberon && mordred) who = 'Minions of Mordred, including Oberon, but not Mordred himself…';
    else if (oberon) who = 'Minions of Mordred, including Oberon…';
    else if (mordred) who = 'Minions of Mordred, but not Mordred himself…';
    say(thumbsId, `${who} raise your thumb, so that Merlin may know you.`, SHORT);
    say('merlin-open', 'Merlin… open your eyes. Behold the agents of evil, and remember their faces.', LOOK);
    say(
      'merlin-close',
      'Merlin, close your eyes. Minions of Mordred, lower your thumbs, and close your hand back into a fist.',
      SHORT,
    );
  }

  if (percival) {
    say(
      morgana ? 'percival-thumbs-morgana' : 'percival-thumbs',
      morgana
        ? 'Merlin and Morgana… raise your thumbs, so that Percival may know you.'
        : 'Merlin… raise your thumb, so that Percival may know you.',
      SHORT,
    );
    say(
      morgana ? 'percival-open-morgana' : 'percival-open',
      morgana
        ? 'Percival… open your eyes. One of these is Merlin. The other is Morgana, wearing his face. Choose wisely whom you trust.'
        : 'Percival… open your eyes. The thumb you see is Merlin. Guard that secret with your life.',
      LOOK,
    );
    say(
      morgana ? 'percival-close-morgana' : 'percival-close',
      morgana
        ? 'Percival, close your eyes. Merlin and Morgana, lower your thumbs.'
        : 'Percival, close your eyes. Merlin, lower your thumb.',
      SHORT,
    );
  }

  say('all-open', 'Everyone, lower your hands… and open your eyes.', 0);
  return lines;
}
