import type { PublicView } from '@avalon/engine';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { playClip, sfx } from '../lib/sfx';
import { endingLines } from '../narrator/hype';
import { ROLE_INFO, WIN_TEXT } from '../lib/text';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { steps } from '../ui/motion';
import { Sprite } from '../ui/RoleArt';
import { nameOf, namesOf } from './util';

function Confetti({ color }: { color: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute h-2 w-2"
          style={{ left: `${(i * 37) % 100}%`, background: i % 3 ? color : '#f2e9d0' }}
          initial={{ y: -20 }}
          animate={{ y: '110vh' }}
          transition={{ duration: 2 + (i % 5) * 0.4, delay: (i % 7) * 0.15, ease: steps(16) }}
        />
      ))}
    </div>
  );
}

export function GameOverView({ view, showRoles = true }: { view: PublicView; showRoles?: boolean }) {
  const go = view.gameOver;
  const goKey = go ? `${go.winner}-${go.reason}` : '';
  useEffect(() => {
    if (!go) return;
    if (go.winner === 'good') sfx.win();
    else sfx.lose();
    playClip(endingLines(go.winner, go.reason).verdict[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goKey]);
  if (!go) return null;
  const good = go.winner === 'good';
  return (
    <div className="flex flex-col gap-4">
      <Confetti color={good ? '#3aa8ff' : '#ff4d5e'} />
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.4, ease: steps(4) }} className="text-center">
        <p className={`font-title text-2xl uppercase drop-shadow-[2px_2px_0_#000] ${good ? 'text-good' : 'text-evil'}`}>{good ? 'Good wins!' : 'Evil wins!'}</p>
        <p className="mt-2 text-2xl">{WIN_TEXT[go.reason]}</p>
        {go.assassination && (
          <p className="text-dim text-xl">
            {nameOf(view, go.assassination.assassinId)} targeted {nameOf(view, go.assassination.targetId)}.
          </p>
        )}
      </motion.div>
      {showRoles && (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {go.roles.map((r, i) => (
          <motion.div
            key={r.playerId}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.12, duration: 0.2, ease: steps(3) }}
            className={`flex items-center gap-3 border-2 p-2 ${r.side === 'evil' ? 'border-evil bg-evil/10' : 'border-good bg-good/10'}`}
          >
            <Avatar name={nameOf(view, r.playerId)} size={32} />
            <span className="min-w-0 flex-1 truncate text-2xl">{nameOf(view, r.playerId)}</span>
            <span className="text-dim text-lg">{ROLE_INFO[r.role].name}</span>
            <Sprite role={r.role} size={28} />
          </motion.div>
        ))}
      </div>
      )}
      <Timeline view={view} />
    </div>
  );
}

export function Timeline({ view }: { view: PublicView }) {
  if (view.timeline.length === 0) return null;
  return (
    <details className="px-box p-3">
      <summary className="font-title text-gold cursor-pointer text-[0.75rem] uppercase">Timeline ({view.timeline.length})</summary>
      <ol className="mt-3 flex flex-col gap-2 text-lg">
        {view.timeline.map((e, i) => {
          switch (e.type) {
            case 'PROPOSAL': {
              const yes = Object.entries(e.votes).filter(([, v]) => v).map(([id]) => id);
              const no = Object.entries(e.votes).filter(([, v]) => !v).map(([id]) => id);
              return (
                <li key={i} className={e.approved ? 'text-parch' : 'text-dim'}>
                  Q{e.round + 1}.{e.proposalNumber} ♛{nameOf(view, e.leaderId)} → [{namesOf(view, e.team)}] {e.approved ? '✓' : '✗'}
                  <span className="text-dim block pl-4 text-base">
                    <Icon name="up" size={14} /> {namesOf(view, yes) || '—'} · <Icon name="down" size={14} /> {namesOf(view, no) || '—'}
                  </span>
                </li>
              );
            }
            case 'QUEST':
              return (
                <li key={i} className={e.result === 'success' ? 'text-good' : 'text-evil'}>
                  Quest {e.round + 1}: {e.result.toUpperCase()} ({e.failCount} fail{e.failCount === 1 ? '' : 's'})
                </li>
              );
            case 'LADY':
              return (
                <li key={i} className="text-good">
                  ♀ {nameOf(view, e.examinerId)} examined {nameOf(view, e.targetId)}
                </li>
              );
            case 'ASSASSINATION':
              return (
                <li key={i} className="text-evil">
                  <Icon name="dagger" size={14} /> {nameOf(view, e.assassinId)} struck {nameOf(view, e.targetId)} — {e.hitMerlin ? 'it was Merlin!' : 'not Merlin'}
                </li>
              );
          }
        })}
      </ol>
    </details>
  );
}
