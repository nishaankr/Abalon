import { failsRequired, MAX_PLAYERS, MIN_PLAYERS, QUEST_SIZES, type Role } from '@avalon/engine';
import type { ReactNode } from 'react';
import { ROLE_INFO } from '../lib/text';
import { Page } from '../ui/Chrome';
import { Panel, Title } from '../ui/Panel';
import { Sprite } from '../ui/RoleArt';

/** What each role knows, must do, and a tip for doing it well. */
const ROLES: { role: Role; knows: string; job: string; tip: string }[] = [
  {
    role: 'merlin',
    knows: 'Who is evil, except Mordred.',
    job: 'Steer good towards safe teams without being noticed. If the Assassin names you at the end, good loses.',
    tip: 'Hint through your votes and questions. Be wrong about something small now and then.',
  },
  {
    role: 'percival',
    knows: 'Who Merlin is. If Morgana is playing, you see both and not which is which.',
    job: 'Work out the real Merlin, follow their lead and protect them.',
    tip: 'Act as if you know too much. If the Assassin picks you, Merlin is safe.',
  },
  {
    role: 'loyal',
    knows: 'Nothing but your own side.',
    job: 'Find the traitors from votes, teams and failed quests. Always play Success.',
    tip: 'Speak up. Confident guesses from you help to hide Merlin.',
  },
  {
    role: 'assassin',
    knows: 'The other evil players, except Oberon.',
    job: 'Help to fail three quests. If good wins three instead, you get one guess at Merlin.',
    tip: 'All game long, watch who is right too often, and who never seems surprised.',
  },
  {
    role: 'morgana',
    knows: 'The other evil players, except Oberon.',
    job: 'You look like Merlin to Percival. Win their trust and lead them astray.',
    tip: 'Behave like a careful Merlin: quiet hints, sensible votes.',
  },
  {
    role: 'mordred',
    knows: 'The other evil players, except Oberon.',
    job: 'Merlin cannot see you. Get trusted, get on teams and fail the quest that matters.',
    tip: 'You can play the perfect knight early. Merlin has no reason to warn anyone.',
  },
  {
    role: 'oberon',
    knows: 'Nothing. The other evil players do not know you either, but Merlin sees you.',
    job: 'Fail quests alone, and work out who your allies are.',
    tip: 'Two evil players on one team may both play Fail and give the game away. Watch for it.',
  },
  {
    role: 'minion',
    knows: 'The other evil players, except Oberon.',
    job: 'Get on teams, fail quests and throw suspicion on others.',
    tip: 'You may play Success. One early success can buy a lot of trust.',
  },
];

const COUNTS = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-2 pl-7 text-xl">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ol>
  );
}

/** The full guide. The short version stays on the Home screen. */
export function Guide() {
  return (
    <Page>
      <Title>The full guide</Title>

      <Panel title="How to win">
        <div className="flex flex-col gap-2 text-xl">
          <p>
            <span className="text-good">Good</span> wins if three quests succeed <em>and</em> the
            Assassin fails to name Merlin.
          </p>
          <p>
            <span className="text-evil">Evil</span> wins if three quests fail, if five teams in a
            row are rejected, or if the Assassin names Merlin.
          </p>
        </div>
      </Panel>

      <Panel title="A round, step by step">
        <Steps
          items={[
            'The leader picks a team. The board shows how many players must go. Leaders may pick themselves.',
            'Talk it over. Anyone may say anything, true or not. Just never show your role screen.',
            'Everyone shows a thumb at once, up or down. More than half must be up; a tie rejects the team.',
            'If rejected, the next player leads and picks again. The count goes back to zero once a team is approved.',
            'If approved, each team member secretly plays a card. Good must play Success. Evil may play either.',
            'The cards are shown together. One Fail sinks the quest. Nobody sees who played it.',
            'The next player becomes leader.',
          ]}
        />
      </Panel>

      <Title className="mt-2">The roles</Title>
      <p className="text-dim text-center text-xl">
        Every game here has Merlin and the Assassin unless you turn them off. The other named roles
        are optional. Everyone else is a Loyal Servant or a Minion.
      </p>
      {ROLES.map(({ role, knows, job, tip }) => {
        const { name, side } = ROLE_INFO[role];
        return (
          <Panel key={role} tone={side}>
            <div className="mb-2 flex items-center gap-3">
              <Sprite role={role} size={44} />
              <div>
                <h2 className="font-title text-gold text-sm uppercase">{name}</h2>
                <p className={`text-lg ${side === 'good' ? 'text-good' : 'text-evil'}`}>
                  {side === 'good' ? 'Good' : 'Evil'}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1 text-xl">
              <p>
                <span className="text-gold">Knows:</span> {knows}
              </p>
              <p>
                <span className="text-gold">Job:</span> {job}
              </p>
              <p>
                <span className="text-gold">Tip:</span> {tip}
              </p>
            </div>
          </Panel>
        );
      })}

      <Panel title="Lady of the Lake (optional)">
        <p className="text-xl">
          One player starts with her. After the 2nd, 3rd and 4th quests, the holder secretly learns
          whether one player is good or evil, then that player holds her next. The holder may tell
          the truth about what they saw, or lie. Nobody who has held her can be checked. Best with 7
          or more players.
        </p>
      </Panel>

      <Panel title="Team sizes">
        <table className="w-full text-center text-xl">
          <thead className="text-gold">
            <tr>
              <th className="text-left font-normal">Players</th>
              {[1, 2, 3, 4, 5].map((q) => (
                <th key={q} className="font-normal">
                  Q{q}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COUNTS.map((n) => (
              <tr key={n} className="border-line border-t">
                <td className="text-left">{n}</td>
                {(QUEST_SIZES[n] ?? []).map((size, q) => (
                  <td key={q}>
                    {size}
                    {failsRequired(n, q) === 2 && <span className="text-evil">*</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-dim mt-2 text-lg">
          <span className="text-evil">*</span> needs two Fail cards to fail.
        </p>
      </Panel>

      <Panel title="First game?">
        <p className="text-xl">
          Play with just Merlin and the Assassin. Add Percival and Morgana together next, then
          Mordred if good keeps winning, or Oberon if evil does.
        </p>
      </Panel>
    </Page>
  );
}
