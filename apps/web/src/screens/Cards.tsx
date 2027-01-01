import type { Role } from '@avalon/engine';
import { CharacterCard, FlipCard } from '../game/CharacterCard';
import { Page } from '../ui/Chrome';
import { Title } from '../ui/Panel';

const ROLES: Role[] = ['merlin', 'percival', 'loyal', 'assassin', 'morgana', 'mordred', 'oberon', 'minion'];

/** Every character card, plus one face-down card to try the flip. */
export function Cards() {
  return (
    <Page wide>
      <Title>The characters</Title>
      <div className="flex flex-col items-center gap-2">
        <p className="text-dim text-xl">Tap to turn over</p>
        <FlipCard role="morgana" />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-x-8 gap-y-10">
        {ROLES.map((r) => (
          <CharacterCard key={r} role={r} />
        ))}
      </div>
    </Page>
  );
}
