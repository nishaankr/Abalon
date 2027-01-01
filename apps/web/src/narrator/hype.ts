import type { MomentId } from './lines';

/** How each game ends, spoken: optional suspense, the verdict, then the winners' epilogue. */
export function endingLines(
  winner: 'good' | 'evil',
  reason: string,
): { suspense: MomentId[]; verdict: MomentId[]; after: MomentId[] } {
  const epilogue: MomentId = winner === 'good' ? 'epilogue-good' : 'epilogue-evil';
  const after: MomentId[] = [epilogue];
  switch (reason) {
    case 'MERLIN_ASSASSINATED':
      return {
        suspense: ['assassin-strike'],
        verdict: ['evil-wins-merlin'],
        after,
      };
    case 'MERLIN_SURVIVED':
      return { suspense: ['assassin-strike'], verdict: ['good-wins'], after };
    case 'THREE_FAILS':
      return { suspense: [], verdict: ['evil-wins-quests'], after };
    case 'FIVE_REJECTIONS':
      return { suspense: [], verdict: ['evil-wins-rejections'], after };
    default:
      return { suspense: [], verdict: ['good-wins-quests'], after };
  }
}
