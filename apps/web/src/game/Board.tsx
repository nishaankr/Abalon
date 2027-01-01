import type { PlayerId, PublicView } from '@avalon/engine';
import { motion } from 'motion/react';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { steps } from '../ui/motion';
import { nameOf } from './util';

export function QuestTrack({ view, big = false }: { view: PublicView; big?: boolean }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {view.quests.map((q) => {
        const current = q.index === view.round && view.phase !== 'GAME_OVER';
        const bg = q.status === 'success' ? 'bg-good border-good-deep text-night' : q.status === 'fail' ? 'bg-evil border-evil-deep text-night' : current ? 'bg-ink-2 border-gold text-gold' : 'bg-ink border-line text-dim';
        return (
          <motion.div
            key={q.index}
            layout
            animate={q.status !== 'pending' ? { scale: [1.25, 1] } : {}}
            transition={{ duration: 0.3, ease: steps(3) }}
            className={`relative flex aspect-square flex-col items-center justify-center border-2 ${bg}`}
          >
            {q.status === 'pending' ? (
              <span className={`font-title ${big ? 'text-xl' : 'text-sm'}`}>{q.size}</span>
            ) : (
              <Icon name={q.status === 'success' ? 'trophy' : 'skull'} size={big ? 44 : 28} />
            )}
            {q.failsRequired === 2 && (
              <span aria-label="needs 2 fails" className="font-title absolute bottom-0.5 text-[0.7rem] whitespace-nowrap">
                {big ? '2 FAILS' : '2✗'}
              </span>
            )}
            {current && <span className="absolute -top-3 text-base">▼</span>}
          </motion.div>
        );
      })}
    </div>
  );
}

export function RejectTrack({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-title text-dim text-[0.7rem] uppercase">Rejects</span>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={`grid h-6 w-6 place-items-center border-2 text-base ${i <= count ? 'bg-evil border-evil-deep text-night' : i === 5 ? 'border-evil text-evil' : 'border-line text-dim'}`}
        >
          {i === 5 && i > count ? '☠' : i}
        </span>
      ))}
    </div>
  );
}

export function PlayerChip({
  view,
  id,
  selected,
  onClick,
  connected,
  extra,
  size = 'md',
}: {
  view: PublicView;
  id: PlayerId;
  selected?: boolean;
  onClick?: () => void;
  connected?: boolean;
  extra?: React.ReactNode;
  size?: 'sm' | 'md';
}) {
  const name = nameOf(view, id);
  const leader = view.leaderId === id;
  const lady = view.lady?.holderId === id;
  const onTeam = view.currentTeam?.includes(id);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`flex w-full items-center gap-2 border-2 p-2 text-left ${selected ? 'border-gold bg-gold/15' : onTeam ? 'border-good/70 bg-ink-2' : 'border-line bg-ink'}`}
    >
      <Avatar name={name} size={size === 'sm' ? 24 : 32} dim={connected === false} />
      <span className={`min-w-0 flex-1 truncate ${size === 'sm' ? 'text-lg' : 'text-2xl'}`}>{name}</span>
      {leader && <span title="Leader" className="text-gold">♛</span>}
      {lady && <span title="Lady of the Lake" className="text-good">♀</span>}
      {onTeam && <span title="On the team" className="text-good">⛨</span>}
      {connected === false && <span className="text-evil text-base">offline</span>}
      {extra}
    </Tag>
  );
}

/** Compact status board: quests, rejects, leader and Lady. */
export function Board({ view, big = false }: { view: PublicView; big?: boolean }) {
  return (
    <div className="px-box flex flex-col gap-3 p-3">
      <QuestTrack view={view} big={big} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RejectTrack count={view.rejectCount} />
        <span className="text-dim text-lg">
          ♛ <span className="text-gold">{nameOf(view, view.leaderId)}</span>
          {view.lady && (
            <>
              {' '}· ♀ <span className="text-good">{nameOf(view, view.lady.holderId)}</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
