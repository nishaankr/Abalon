import type { Appearance, Phase, Role, Side, SpecialRole, WinReason } from '@avalon/engine';

export const ROLE_INFO: Record<Role, { name: string; side: Side; blurb: string }> = {
  merlin: { name: 'Merlin', side: 'good', blurb: 'You know the agents of evil (except Mordred). Guide Good — but stay hidden from the Assassin.' },
  percival: { name: 'Percival', side: 'good', blurb: 'You see Merlin — but Morgana looks the same. Protect the real Merlin.' },
  loyal: { name: 'Loyal Servant', side: 'good', blurb: 'You know nothing but your own loyalty. Find the traitors and succeed three quests.' },
  assassin: { name: 'Assassin', side: 'evil', blurb: 'If Good wins three quests, you get one shot: name Merlin and steal the victory.' },
  morgana: { name: 'Morgana', side: 'evil', blurb: 'You appear as Merlin to Percival. Sow confusion.' },
  mordred: { name: 'Mordred', side: 'evil', blurb: 'Merlin cannot see you. Lead the forces of evil from the shadows.' },
  oberon: { name: 'Oberon', side: 'evil', blurb: 'You are evil, but alone: you do not know the others, and they do not know you.' },
  minion: { name: 'Minion of Mordred', side: 'evil', blurb: 'Fail quests without being caught. You know your fellow minions.' },
};

export const SPECIAL_ORDER: SpecialRole[] = ['merlin', 'assassin', 'percival', 'morgana', 'mordred', 'oberon'];

export function knowledgeTitle(role: Role, appears: Appearance | undefined): string {
  if (appears === 'merlin-or-morgana') return 'One of these is Merlin, the other Morgana:';
  if (appears === 'merlin') return 'This is Merlin:';
  if (role === 'merlin') return 'These players are evil:';
  return 'Your fellow agents of evil:';
}

export function emptyKnowledge(role: Role): string {
  switch (role) {
    case 'oberon':
      return 'You walk alone. You know no one, and no one knows you.';
    case 'loyal':
      return 'You know nothing more. Trust carefully.';
    case 'merlin':
      return 'No evil is visible to you.';
    default:
      return 'You see no one.';
  }
}

export const PHASE_TITLE: Record<Phase, string> = {
  NIGHT: 'Night falls',
  TEAM_PROPOSAL: 'Choose a team',
  TEAM_VOTE: 'Vote on the team',
  VOTE_RESULT: 'The votes are in',
  QUEST: 'On the quest',
  QUEST_RESULT: 'Quest result',
  LADY_OF_THE_LAKE: 'Lady of the Lake',
  ASSASSINATION: 'The Assassin strikes',
  GAME_OVER: 'Game over',
};

export const WIN_TEXT: Record<WinReason, string> = {
  THREE_FAILS: 'Three quests have failed.',
  FIVE_REJECTIONS: 'Five teams were rejected in a row.',
  MERLIN_ASSASSINATED: 'The Assassin found Merlin!',
  MERLIN_SURVIVED: 'The Assassin missed. Merlin is safe!',
  THREE_SUCCESSES: 'Three quests have succeeded.',
};

export const sideName = (s: Side) => (s === 'good' ? 'Good' : 'Evil');
export const ordinal = (i: number) => ['1st', '2nd', '3rd', '4th', '5th'][i] ?? `${i + 1}th`;
