import { buildNightScript, type SpecialRole } from '@avalon/engine';
import { MOMENTS, SECTIONS, type MomentId, type SectionId } from '../src/narrator/lines';

/**
 * Generates the voice actor's recording script (docs/voice-script.md) and the slot list
 * in public/placeholder/README.txt from the code, so the script can never drift from
 * what the game actually says. Run `pnpm voice-script` after changing any line.
 */

const ENERGY = ['', '①', '②', '③', '④', '⑤'] as const;

/** Every distinct night-ritual line, in script order. */
export function nightLines(): { id: string; text: string }[] {
  const specials: SpecialRole[] = ['merlin', 'percival', 'morgana', 'mordred', 'oberon'];
  const seen = new Map<string, string>();
  for (let mask = 0; mask < 1 << specials.length; mask++) {
    const roles = specials.filter((_, i) => mask & (1 << i));
    for (const l of buildNightScript({ roles })) if (!seen.has(l.id)) seen.set(l.id, l.text);
  }
  const order = [
    'close-eyes',
    'evil-open',
    'evil-open-oberon',
    'evil-close',
    'evil-thumbs',
    'evil-thumbs-oberon',
    'evil-thumbs-mordred',
    'evil-thumbs-oberon-mordred',
    'merlin-open',
    'merlin-close',
    'percival-thumbs',
    'percival-thumbs-morgana',
    'percival-open',
    'percival-open-morgana',
    'percival-close',
    'percival-close-morgana',
    'all-open',
  ];
  const ids = [
    ...order.filter((id) => seen.has(id)),
    ...[...seen.keys()].filter((id) => !order.includes(id)),
  ];
  return ids.map((id) => ({ id, text: seen.get(id)! }));
}

const NIGHT_NOTES: Record<string, { energy: number; note: string }> = {
  'close-eyes': { energy: 2, note: 'Calm, steady. This sets the slow pace for the whole ritual.' },
  'evil-open': {
    energy: 1,
    note: 'A conspiratorial whisper — you are letting the villains in on a secret.',
  },
  'evil-open-oberon': {
    energy: 1,
    note: 'As above. Lean clearly on "all except Oberon" — Oberon must not open.',
  },
  'evil-close': { energy: 1, note: 'Soft, with a tiny smile on "keep your secrets close".' },
  'evil-thumbs': { energy: 1, note: 'Hushed and precise.' },
  'evil-thumbs-oberon': { energy: 1, note: 'Clear on "including Oberon".' },
  'evil-thumbs-mordred': { energy: 1, note: 'Clear on "but not Mordred himself".' },
  'evil-thumbs-oberon-mordred': {
    energy: 1,
    note: 'The longest night line. Take it slowly — both exceptions matter.',
  },
  'merlin-open': {
    energy: 2,
    note: 'Reverent. Merlin is the wise one; "remember their faces" is a weighty charge.',
  },
  'merlin-close': { energy: 1, note: 'Two instructions — a small pause between them.' },
  'percival-thumbs': { energy: 1, note: 'Hushed and precise.' },
  'percival-thumbs-morgana': { energy: 1, note: 'Clear on "and Morgana".' },
  'percival-open': { energy: 2, note: 'Protective, confiding.' },
  'percival-open-morgana': {
    energy: 2,
    note: 'A riddle. Slow, a little ominous on "wearing his face".',
  },
  'percival-close': { energy: 1, note: 'Two instructions — a small pause between them.' },
  'percival-close-morgana': { energy: 1, note: 'Two instructions — a small pause between them.' },
  'all-open': { energy: 3, note: 'The ritual ends. Lift back to a normal, warmer voice.' },
};

const momentsIn = (s: SectionId) =>
  (Object.keys(MOMENTS) as MomentId[]).filter((m) => MOMENTS[m].section === s);

const esc = (t: string) => t.replace(/\|/g, '\\|');

export function allFiles(): { section: string; ids: string[] }[] {
  const out: { section: string; ids: string[] }[] = [];
  for (const s of Object.keys(SECTIONS) as SectionId[]) {
    out.push({
      section: SECTIONS[s].title,
      ids: momentsIn(s),
    });
    if (s === 'night')
      out.push({ section: 'The night ritual', ids: nightLines().map((l) => l.id) });
  }
  return out;
}

export function buildVoiceScript(): string {
  const files = allFiles();
  const total = files.reduce((n, f) => n + f.ids.length, 0);
  const L: string[] = [];
  L.push(
    '# Voice of Avalon — recording script',
    '',
    '<!-- Generated from apps/web/src/narrator/lines.ts and packages/engine/src/narration.ts. Do not edit by hand: run `pnpm voice-script`. -->',
    '',
    `Thank you for voicing the narrator! You are the voice of the game: a laptop plays your recordings to run a game of *Avalon* — a hidden-role game of loyal knights and secret traitors in King Arthur’s court — for a table of friends. There are **${total} short files**.`,
    '',
    '## The character',
    '',
    '**An old storyteller of Camelot** — a court bard who has seen too much, speaking to knights gathered around a fire. He loves this game, he loves the drama, and he knows more than he lets on.',
    '',
    '- **Voice:** mid-to-low, warm, unhurried, a little gravel. Your natural accent is fine; no fake British needed.',
    '- **Range:** from a hushed whisper (the night) to a full-chested roar (the finale). The contrast is what makes it fun.',
    '- **Not:** a cartoon wizard, a movie-trailer voice, or a robot. Play it straight and let the words do the work.',
    '- **One character throughout.** The energy changes line by line; the person never does.',
    '',
    '## How to read this script',
    '',
    '- **Energy:** ① hushed whisper · ② soft · ③ normal storytelling · ④ projected · ⑤ full performance.',
    '- **…** (ellipsis) = a deliberate pause, roughly one beat. Take your time; pauses are where the tension lives.',
    '- **Never add words** like player names — names appear on screen, and every line has to fit every game.',
    '',
    '## How to record',
    '',
    '- **One file per line**, named exactly as shown (e.g. `mc-welcome.mp3`). MP3 preferred (WAV fine — we will convert). Mono, 44.1 or 48 kHz.',
    '- **Room:** quiet and soft (a wardrobe full of clothes is perfect). Mic or phone a hand’s width from your mouth, slightly off to the side.',
    '- **Silence:** about half a second before and after each line — we trim it.',
    '- **Takes:** 2–3 takes per line; send the best (or all, labelled `-take2`).',
    '- **Sessions:** record the prologue and the whole night section in one sitting each, so voice and mic distance stay identical. Do the loud finale lines last — they tire the voice.',
    '',
    '---',
    '',
  );

  let n = 0;
  for (const s of Object.keys(SECTIONS) as SectionId[]) {
    const sec = SECTIONS[s];
    n++;
    L.push(`## ${n}. ${sec.title}`, '', `*${sec.tone}*`, '');
    for (const m of momentsIn(s)) {
      const d = MOMENTS[m];
      L.push(
        `### \`${m}\` · Energy ${ENERGY[d.energy]}`,
        '',
        `**When:** ${d.when}  `,
        `**Direction:** ${d.direction}`,
        '',
      );
      L.push('| File | Line |', '|---|---|');
      L.push(`| \`${m}.mp3\` | ${esc(d.line)} |`);
      L.push('');
    }
    if (s === 'night') {
      L.push(
        '### The night ritual',
        '',
        '*Hushed and slow, like a priest leading a candlelit ritual. Everyone at the table has their eyes closed and is listening only to you. Speak close to the mic, soft but crystal clear. Say role names — **Merlin, Percival, Morgana, Mordred, Oberon** — slowly and distinctly: players must not miss them. Keep the same calm rhythm on every line; they play back to back. Only some of these play in any one game (the app picks the right versions for the roles in play), which is why some are near-duplicates.*',
        '',
        '| File | Line | Energy | Direction |',
        '|---|---|---|---|',
      );
      for (const l of nightLines()) {
        const note = NIGHT_NOTES[l.id] ?? { energy: 1, note: '' };
        L.push(`| \`${l.id}.mp3\` | ${esc(l.text)} | ${ENERGY[note.energy]} | ${esc(note.note)} |`);
      }
      L.push('');
    }
  }

  L.push('---', '', '## Checklist', '');
  for (const f of files)
    L.push(`**${f.section}** (${f.ids.length}): ${f.ids.map((id) => `☐ ${id}`).join(' · ')}`, '');
  L.push(
    `**Total: ${total} files.** Send them back in one folder; they go into \`apps/web/public/placeholder/audio/\` and the game picks them up automatically.`,
    '',
  );
  return L.join('\n');
}

export function buildReadmeVoice(): string {
  const L: string[] = [
    'Voice lines: audio/<id>.mp3 — one file per exact wording. Missing files fall back to the',
    "device's offline voice, then on-screen text. Full script with acting notes: docs/voice-script.md",
  ];
  for (const f of allFiles()) {
    L.push(`  ${f.section}:`);
    for (let i = 0; i < f.ids.length; i += 4) L.push(`    ${f.ids.slice(i, i + 4).join('  ')}`);
  }
  return L.join('\n');
}
