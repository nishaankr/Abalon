/**
 * The laptop game-master's voice (table mode): the single source of truth for every
 * spoken line. The recording script (docs/voice-script.md) is generated from this file.
 *
 * One line per moment; its clip is /placeholder/audio/<id>.mp3. If it is not recorded the
 * device voice reads it. Lines never contain player names, so a recording always fits;
 * names are shown as captions.
 */

export type Energy = 1 | 2 | 3 | 4 | 5;

export interface Moment {
  section: SectionId;
  /** 1 = hushed whisper … 5 = full performance. */
  energy: Energy;
  /** Acting note for the voice actor. */
  direction: string;
  /** When the line plays (for the script). */
  when: string;
  line: string;
}

export const SECTIONS = {
  prologue: {
    title: 'The prologue',
    tone: 'Dark, grim and slow: an old storyteller by a dying fire, telling a tale he wishes were not true. Plays once at the start of a game (about a minute) over brooding music. Lots of space between sentences; let the silences do the work. Start quiet and draw them in, grow heavier through the middle, end on a cold, almost amused whisper.',
  },
  opening: {
    title: 'Opening the hall',
    tone: 'A warm, slightly mischievous host welcoming guests in from the cold. Inviting, unhurried, with a twinkle in the eye.',
  },
  night: {
    title: 'Night falls',
    tone: 'The lights go down. Softer, slower, more intimate. This leads straight into the night ritual.',
  },
  day: {
    title: 'Dawn',
    tone: 'A royal herald announcing to the court: bright, confident, projecting to the back of the hall.',
  },
  vote: {
    title: 'The vote',
    tone: 'Quick and rhythmic. These play during play, so keep them short and punchy.',
  },
  quest: {
    title: 'The quest',
    tone: 'Short and punchy. Success is a real cheer; failure is a grim accusation.',
  },
  lady: {
    title: 'The Lady of the Lake',
    tone: 'Mystical and breathy: something ancient rising out of still water.',
  },
  finale: {
    title: 'The finale',
    tone: 'Go all out — this is the climax of the evening. Each ending has its own reason, so play the story of how it was won or lost. Winners should feel the weight of every word: slow down, let each sentence land. Epilogues are spoken over silence before the ending music starts.',
  },
} as const;

export type SectionId = keyof typeof SECTIONS;

export const MOMENTS = {
  /* ───────────── Prologue (played in order; ~1 minute total) ───────────── */
  'prologue-1': {
    section: 'prologue',
    energy: 2,
    when: 'Prologue, part 1 of 6 — after "Begin", before roles are dealt.',
    direction:
      'Hook them. Start almost conversational, then slow right down for "even the maps have forgotten it". The last sentence is proud, with tragedy underneath — they do not know what is coming.',
    line: 'Listen… Long, long ago, in a land so far away that even the maps have forgotten it, there stood a kingdom called Camelot. Its banners were gold… and its people believed the darkness could never reach them.',
  },
  'prologue-2': {
    section: 'prologue',
    energy: 3,
    when: 'Prologue, part 2.',
    direction:
      '"They were wrong." is cold and flat — a full stop. Then quieter and creepier on the whispers; "rot" is ugly. "One knight… then another… then another" counts slowly, each one heavier.',
    line: 'They were wrong. Beneath the hills, Mordred, the betrayer, began to whisper… and his whispers spread like rot. One knight… then another… then another.',
  },
  'prologue-3': {
    section: 'prologue',
    energy: 3,
    when: 'Prologue, part 3.',
    direction:
      'Three short beats — "Same armour. Same oaths. Same smiles." — each more sinister than the last. Lean into the mic for "And you… will not know them."',
    line: 'Now his servants sit at the Round Table itself. Same armour. Same oaths. Same smiles. And you… will not know them.',
  },
  'prologue-merlin': {
    section: 'prologue',
    energy: 2,
    when: 'Prologue, part 4 — only when Merlin is in the game.',
    direction:
      'Reverent for Merlin, then a warning. "A dagger will find him in the dark" is quiet and deadly.',
    line: 'Only Merlin, last of the old wizards, has seen the truth. But if the traitors ever learn his name… a dagger will find him in the dark.',
  },
  'prologue-4': {
    section: 'prologue',
    energy: 4,
    when: 'Prologue, part 5.',
    direction:
      'The stakes. "Three victories" lifts with hope; pause; "Three failures…" drops low, and "it burns" is almost spat.',
    line: 'Five quests stand between Camelot and ruin. Three victories, and the kingdom endures. Three failures… and it burns.',
  },
  'prologue-5': {
    section: 'prologue',
    energy: 2,
    when: 'Prologue, part 6 (last).',
    direction:
      'Turn to the players directly. Slow and intimate. "Perhaps… it is you" with a cold little smile. Then a firm, ceremonial "Let the game begin."',
    line: 'So look around this table. Look at your friends. One of them is lying to you. Perhaps… it is you. Let the game begin.',
  },

  /* ───────────── Opening the hall ───────────── */
  'mc-welcome': {
    section: 'opening',
    energy: 3,
    when: 'When the laptop opens a new table.',
    direction: 'Friendly host opening the doors. Smile on "Welcome".',
    line: 'Welcome, travellers, to the great hall of Avalon. Come in from the cold. Tell me your names, take your seats around the table… then pair the secret phone, and we shall begin.',
  },
  'mc-deal': {
    section: 'opening',
    energy: 3,
    when: 'Roles are dealt; the phone starts its first trip around the table.',
    direction:
      'Mysterious and ceremonial. Slow down on "and tell no one" / "keep your face still".',
    line: 'The roles have been dealt, and fate has chosen for each of you. The secret phone will now travel around the table. When it reaches you, look upon your role… and tell no one.',
  },
  'mc-pass-phone': {
    section: 'opening',
    energy: 2,
    when: 'Every time the phone moves to the next person (plays MANY times a game).',
    direction:
      'Light, quick and neutral — a gentle nudge, not drama. The name appears on screen, so never say one.',
    line: 'Pass the secret phone.',
  },

  /* ───────────── Night ───────────── */
  'mc-night': {
    section: 'night',
    energy: 2,
    when: 'Everyone has seen their role; the night ritual starts right after.',
    direction:
      'The shift from day to night. Let your voice drop and slow down through the sentence. End close and soft on "listen only to my voice".',
    line: 'Night falls upon Avalon. The candles gutter, and the shadows grow long. Place the phone face down in the centre of the table… and listen only to my voice.',
  },

  /* ───────────── Day ───────────── */
  'mc-dawn': {
    section: 'day',
    energy: 4,
    when: 'After the night ritual, once per game.',
    direction: 'Bright and rising: the sun comes up. Short and confident.',
    line: 'Dawn breaks over Camelot. Let the quests begin.',
  },

  /* ───────────── Vote ───────────── */
  'mc-vote-call': {
    section: 'vote',
    energy: 4,
    when: 'Every vote. Players show thumbs up or down on the last word. Plays every round, so keep it brisk.',
    direction: 'A quick, even countdown, about one second per number, then a punchy command. Everyone moves on "thumbs".',
    line: 'Three. Two. One. Show your thumbs!',
  },
  'mc-last-chance': {
    section: 'vote',
    energy: 4,
    when: 'Four teams in a row were rejected: one more and evil wins.',
    direction: 'An ominous warning. Low and serious, with a pause after "Beware…".',
    line: 'Beware… if this team is rejected, evil shall triumph.',
  },

  /* ───────────── Quest ───────────── */
  'mc-quest-go': {
    section: 'quest',
    energy: 3,
    when: 'A team was approved; the phone goes to each team member to play a card.',
    direction: 'An adventurous send-off, then a clear instruction. Brisk.',
    line: 'The team rides out. Pass the secret phone to each knight on the quest.',
  },
  'quest-success': {
    section: 'quest',
    energy: 5,
    when: 'The quest succeeds.',
    direction: 'Joyful and triumphant: a real cheer on the first sentence.',
    line: 'The quest has succeeded! Camelot breathes a little easier tonight.',
  },
  'quest-fail': {
    section: 'quest',
    energy: 4,
    when: 'The quest fails.',
    direction: 'Grim. The second sentence is slow and accusing, almost a growl.',
    line: 'The quest has failed. There is treachery among you.',
  },


  /* ───────────── Lady of the Lake ───────────── */
  'mc-lady': {
    section: 'lady',
    energy: 3,
    when: 'After quests 2, 3 and 4 when the Lady of the Lake is in play.',
    direction: 'Wonder and hush on the first sentence; a plain instruction on the second.',
    line: 'The Lady of the Lake rises from the waters. Pass the secret phone to her keeper.',
  },

  /* ───────────── Finale ───────────── */
  'assassin-choose': {
    section: 'finale',
    energy: 5,
    when: 'Good has won three quests; the Assassin gets one shot at Merlin.',
    direction:
      'Build in three steps: proud and triumphant, turning dark ("but too soon"), then a menacing summons.',
    line: 'Three quests have been won for Camelot. The loyal knights rejoice… but too soon. Evil has one last hope. Assassin… reveal yourself. Take the secret phone, and find Merlin.',
  },
  'assassin-strike': {
    section: 'finale',
    energy: 4,
    when: 'The Assassin has chosen — said BEFORE anyone learns if it was Merlin.',
    direction:
      'Pure suspense. Slow, whispered, trailing off — the answer comes after a pause and a drum hit. Do NOT hint at the result.',
    line: 'The Assassin has chosen. The blade is drawn… it falls…',
  },
  'good-wins': {
    section: 'finale',
    energy: 5,
    when: 'The Assassin missed Merlin: good wins.',
    direction: 'Two beats. "The blade strikes… the wrong heart." is a held breath; then relief bursts into joy on "Merlin lives!" and builds to a big, warm victory speech.',
    line: 'The blade strikes… the wrong heart. Merlin lives! The traitors are unmasked, the kingdom is saved, and the forces of good have triumphed!',
  },
  'good-wins-quests': {
    section: 'finale',
    energy: 5,
    when: 'Good wins three quests in a game without Merlin.',
    direction: 'Jubilant, admiring.',
    line: 'Three quests completed, and no betrayal could stop them. The forces of good have triumphed!',
  },
  'evil-wins-merlin': {
    section: 'finale',
    energy: 5,
    when: 'The Assassin found Merlin: evil wins.',
    direction: 'Two beats. "It was Merlin." lands like a stone, then a tragic, slow fall for Camelot; the last two sentences turn into a villain’s triumph — low, slow and satisfied.',
    line: 'It was Merlin. The wizard falls… and with him, the last hope of Camelot. The traitors have stolen victory from the jaws of defeat. Evil has triumphed!',
  },
  'evil-wins-quests': {
    section: 'finale',
    energy: 5,
    when: 'Evil wins by failing three quests.',
    direction: 'Grand and menacing; the kingdom burning.',
    line: 'Three quests have failed. The walls of Camelot crack, the banners burn… and darkness has triumphed.',
  },
  'evil-wins-rejections': {
    section: 'finale',
    energy: 5,
    when: 'Evil wins because five teams in a row were rejected.',
    direction: 'Mocking disappointment — they defeated themselves.',
    line: 'Five teams refused. The council has torn itself apart in doubt and suspicion… and in the chaos, evil has triumphed.',
  },
  'epilogue-good': {
    section: 'finale',
    energy: 4,
    when: 'After a good win — spoken over silence, before the victory music.',
    direction:
      'The weight of victory. Slow, proud, a hand on the shoulder. Let "Well fought" breathe.',
    line: 'Loyal servants of Arthur, rise. Tonight the bards will sing your names, and the kingdom will remember what you did here. Well fought… knights of the Round Table.',
  },
  'epilogue-evil': {
    section: 'finale',
    energy: 4,
    when: 'After an evil win — spoken over silence, before the dark music.',
    direction: 'Seductive and cold. A slow, sinister congratulation, with a final cruel smile.',
    line: 'Minions of Mordred, step out of the shadows. You lied to their faces, and they believed you. Camelot is yours. Enjoy your crown… while it lasts.',
  },


} as const satisfies Record<string, Moment>;

export type MomentId = keyof typeof MOMENTS;

/** The spoken line of a moment (its clip id is the moment id). */
export function lineOf(m: MomentId): { id: string; text: string } {
  return { id: m, text: MOMENTS[m].line };
}

/** Prologue moments to play, in order, for the roles in this game. */
export function prologueFor(roles: readonly string[]): MomentId[] {
  const out: MomentId[] = ['prologue-1', 'prologue-2', 'prologue-3'];
  if (roles.includes('merlin')) out.push('prologue-merlin');
  out.push('prologue-4', 'prologue-5');
  return out;
}
