import type { PlayerView } from '@avalon/engine';
import { emptyKnowledge, knowledgeTitle } from '../lib/text';
import { Avatar } from '../ui/Avatar';
import { CharacterCard } from './CharacterCard';
import { nameOf } from './util';

/** The secret role card (render only inside HoldToReveal or a private phone screen). */
export function RoleReveal({ view, showCard = true }: { view: PlayerView; showCard?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {showCard && <CharacterCard role={view.you.role} />}
      <RoleKnowledge view={view} />
    </div>
  );
}

/** What this role learned at night (nothing in the classic, narrated night). */
export function RoleKnowledge({ view }: { view: PlayerView }) {
  const { role, knowledge } = view.you;
  if (knowledge === null)
    return <p className="text-dim text-xl">Remember your card. The narrator will guide you at night.</p>;
  if (knowledge.length === 0) return <p className="text-xl">{emptyKnowledge(role)}</p>;
  return (
    <div className="w-full">
      <p className="font-title text-gold mb-2 text-[0.7rem] uppercase">
        {knowledgeTitle(role, knowledge[0]?.appearsAs)}
      </p>
      <ul className="flex flex-col gap-1">
        {knowledge.map((k) => (
          <li
            key={k.playerId}
            className={`flex items-center gap-2 border-2 p-1 ${k.appearsAs === 'evil' ? 'border-evil' : 'border-good'}`}
          >
            <Avatar name={nameOf(view, k.playerId)} size={24} />
            <span className="text-2xl">{nameOf(view, k.playerId)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
