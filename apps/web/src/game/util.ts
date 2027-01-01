import type { PlayerId, PublicView } from '@avalon/engine';

export const nameOf = (view: Pick<PublicView, 'players'>, id: PlayerId): string =>
  view.players.find((p) => p.id === id)?.name ?? '???';

export const namesOf = (view: Pick<PublicView, 'players'>, ids: readonly PlayerId[]): string =>
  ids.map((id) => nameOf(view, id)).join(', ');
