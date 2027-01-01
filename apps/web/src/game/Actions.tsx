import type { PlayerId, PublicView } from '@avalon/engine';
import { voteApproves } from '@avalon/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { playClip, sfx } from '../lib/sfx';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { Confirm } from '../ui/Confirm';
import { steps } from '../ui/motion';
import { PlayerChip } from './Board';
import { nameOf } from './util';

/* ───────────── Team proposal ───────────── */

export function TeamPicker({
  view,
  teamSize,
  candidates,
  onPropose,
}: {
  view: PublicView;
  teamSize: number;
  candidates: PlayerId[];
  onPropose(ids: PlayerId[]): void;
}) {
  const [picked, setPicked] = useState<PlayerId[]>([]);
  const toggle = (id: PlayerId) => {
    setPicked((p) => {
      if (p.includes(id)) {
        sfx.back();
        return p.filter((x) => x !== id);
      }
      if (p.length >= teamSize) {
        sfx.error();
        return p;
      }
      sfx.select();
      return [...p, id];
    });
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-2xl">
        Pick <span className="text-gold">{teamSize}</span> players for the{' '}
        {['1st', '2nd', '3rd', '4th', '5th'][view.round]} quest
      </p>
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-3">
        {candidates.map((id) => (
          <PlayerChip
            key={id}
            view={view}
            id={id}
            selected={picked.includes(id)}
            onClick={() => toggle(id)}
            extra={picked.includes(id) ? <span className="text-gold">⚔</span> : null}
          />
        ))}
      </div>
      <Button
        className={picked.length === teamSize ? 'sticky bottom-2 z-10' : ''}
        size="lg"
        disabled={picked.length !== teamSize}
        sound="start"
        onClick={() => onPropose(picked)}
      >
        Propose team ({picked.length}/{teamSize})
      </Button>
    </div>
  );
}

/* ───────────── Voting ───────────── */

export function VoteButtons({ onVote }: { onVote(approve: boolean): void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button
        size="lg"
        variant="ok"
        sound="approve"
        className="aspect-[3/4]"
        onClick={() => onVote(true)}
      >
        <Icon name="up" size={56} className="mx-auto mb-3 block" />
        Approve
      </Button>
      <Button
        size="lg"
        variant="evil"
        sound="reject"
        className="aspect-[3/4]"
        onClick={() => onVote(false)}
      >
        <Icon name="down" size={56} className="mx-auto mb-3 block" />
        Reject
      </Button>
    </div>
  );
}

/**
 * Records a thumbs vote fast: everyone starts as a yes, so only the "no" votes are tapped,
 * then one button states the result and moves on.
 */
export function TallyGrid({
  view,
  onSubmit,
}: {
  view: PublicView;
  /** Resolves to false when the vote could not be saved, so it can be sent again. */
  onSubmit(votes: Record<PlayerId, boolean>): unknown;
}) {
  const [against, setAgainst] = useState<PlayerId[]>([]);
  const [sent, setSent] = useState(false);
  const no = against.length;
  const yes = view.players.length - no;
  const approved = voteApproves(yes, view.players.length);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-2xl">Thumbs out! Tap only who voted no.</p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {view.players.map((p) => {
          const down = against.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={down}
              aria-label={`${p.name} ${down ? 'rejects' : 'approves'}`}
              onClick={() => {
                sfx.select();
                setAgainst((a) => (down ? a.filter((x) => x !== p.id) : [...a, p.id]));
              }}
              className={`flex min-h-14 min-w-0 items-center gap-2 border-2 px-3 text-left ${down ? 'border-evil bg-evil/25' : 'border-line bg-ink'}`}
            >
              <span className="min-w-0 flex-1 truncate text-2xl">{p.name}</span>
              <Icon name={down ? 'down' : 'up'} size={24} />
            </button>
          );
        })}
      </div>
      <Button
        size="lg"
        className="sticky bottom-2 z-10"
        variant={approved ? 'ok' : 'evil'}
        sound={approved ? 'approve' : 'reject'}
        disabled={sent}
        onClick={() => {
          setSent(true);
          const votes = view.players.map((p) => [p.id, !against.includes(p.id)] as const);
          void Promise.resolve(onSubmit(Object.fromEntries(votes))).then((saved) => {
            if (saved === false) setSent(false);
          });
        }}
      >
        {approved ? 'Approved' : 'Rejected'} {yes}–{no} ▶
      </Button>
    </div>
  );
}

/**
 * Moves the game on by itself after `ms`, retrying until it does (the wifi may have dropped).
 * Harmless if someone already moved it on: stale advances are ignored.
 */
export function useAutoAdvance(ms: number, advance: () => void): void {
  const ref = useRef(advance);
  useEffect(() => {
    ref.current = advance;
  });
  useEffect(() => {
    let retry: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      ref.current();
      retry = setInterval(() => ref.current(), 4000);
    }, ms);
    return () => {
      clearTimeout(t);
      clearInterval(retry);
    };
  }, [ms]);
}

/** The vote's outcome, shown for a moment before play moves on by itself. Names nobody. */
export function VoteResult({ view, advance }: { view: PublicView; advance: () => void }) {
  useAutoAdvance(1300, advance);
  const rev = view.voteReveal;
  if (!rev) return null;
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <p className={`font-title text-lg uppercase ${rev.approved ? 'text-ok' : 'text-evil'}`}>
        Team {rev.approved ? 'approved' : 'rejected'} {rev.approveCount}–{rev.rejectCount}
      </p>
    </div>
  );
}

/** Quest cards, then play moves on by itself; the button skips the wait. */
export function QuestResult({
  view,
  advance,
  onRevealed,
}: {
  view: PublicView;
  advance: () => void;
  onRevealed?: () => void;
}) {
  useAutoAdvance(9000, advance);
  return (
    <>
      <QuestReveal view={view} onRevealed={onRevealed} />
      <Button size="lg" className="mt-4 w-full" onClick={advance}>
        Continue
      </Button>
    </>
  );
}

/* ───────────── Quest ───────────── */

/** Identical layout for every role: the Fail card looks the same but is inert for Good. */
export function QuestCardPicker({
  canFail,
  onPlay,
}: {
  canFail: boolean;
  onPlay(success: boolean): void;
}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const card = (success: boolean) => (
    <button
      type="button"
      onClick={() => {
        if (!success && !canFail) return; // inert, no feedback (over-the-shoulder safe)
        sfx.card();
        setChoice(success);
      }}
      className={`flex aspect-[3/4] flex-col items-center justify-center gap-3 border-2 ${choice === success ? 'border-gold bg-gold/20 -translate-y-2' : 'border-line bg-ink-2'}`}
    >
      <Icon name={success ? 'trophy' : 'skull'} size={64} />
      <span className="font-title text-xs uppercase">{success ? 'Success' : 'Fail'}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {card(true)}
        {card(false)}
      </div>
      <Button
        size="lg"
        disabled={choice === null}
        sound="select"
        onClick={() => choice !== null && onPlay(choice)}
      >
        Play card face down
      </Button>
    </div>
  );
}

/**
 * Turns the quest cards over; `onRevealed` fires as the result appears (table narration).
 * All cards turn at once, successes first, so a card's place can never seem to point at a player.
 */
function QuestReveal({ view, onRevealed }: { view: PublicView; onRevealed?: () => void }) {
  const rev = view.questReveal;
  const revKey = rev ? `${rev.questIndex}-${rev.successCount}-${rev.failCount}` : '';
  const cards = rev
    ? [
        ...Array<'success'>(rev.successCount).fill('success'),
        ...Array<'fail'>(rev.failCount).fill('fail'),
      ]
    : [];
  const [up, setUp] = useState(false);
  const revealedRef = useRef(onRevealed);
  useEffect(() => {
    revealedRef.current = onRevealed;
  });
  useEffect(() => {
    if (!rev) return;
    setUp(false);
    const turn = setTimeout(() => {
      setUp(true);
      sfx.card();
    }, 1200);
    const result = setTimeout(() => {
      if (rev.result === 'success') sfx.success();
      else sfx.fail();
      playClip(rev.result === 'success' ? 'quest-success' : 'quest-fail');
      revealedRef.current?.();
    }, 1600);
    return () => {
      clearTimeout(turn);
      clearTimeout(result);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revKey]);
  if (!rev) return null;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {cards.map((c, i) => {
          return (
            <motion.div
              key={i}
              animate={up ? { rotateY: [90, 0] } : {}}
              transition={{ duration: 0.25, ease: steps(3) }}
              className={`grid h-28 w-20 place-items-center border-2 ${!up ? 'border-line bg-ink-2' : c === 'success' ? 'border-good bg-good/20' : 'border-evil bg-evil/25'}`}
            >
              {!up ? (
                <span className="font-title text-dim text-xl">?</span>
              ) : (
                <Icon name={c === 'success' ? 'trophy' : 'skull'} size={44} />
              )}
            </motion.div>
          );
        })}
      </div>
      <AnimatePresence>
        {up && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3, ease: steps(3) }}
            className={`text-center ${rev.result === 'fail' ? 'animate-shake' : ''}`}
          >
            <p
              className={`font-title text-lg uppercase drop-shadow-[2px_2px_0_#000] ${rev.result === 'success' ? 'text-good' : 'text-evil'}`}
            >
              Quest {rev.result === 'success' ? 'succeeded!' : 'failed!'}
            </p>
            <p className="text-dim text-xl">
              {rev.failCount} fail card{rev.failCount === 1 ? '' : 's'}
              {view.quests[rev.questIndex]?.failsRequired === 2 ? ' (2 needed to fail)' : ''}
            </p>
            <p className="text-dim text-lg">Cards are grouped by result, not by player.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────── Targets (Lady / Assassin) ───────────── */

export function TargetPicker({
  view,
  targets,
  verb,
  tone = 'gold',
  onPick,
  confirmText,
}: {
  view: PublicView;
  targets: PlayerId[];
  verb: string;
  tone?: 'gold' | 'evil';
  onPick(id: PlayerId): void;
  confirmText(name: string): string;
}) {
  const [picked, setPicked] = useState<PlayerId | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {targets.map((id) => (
        <PlayerChip
          key={id}
          view={view}
          id={id}
          selected={picked === id}
          onClick={() => {
            sfx.select();
            setPicked(id);
          }}
        />
      ))}
      {picked && (
        <Confirm
          title={verb}
          tone={tone}
          confirmLabel={verb}
          onCancel={() => setPicked(null)}
          onConfirm={() => onPick(picked)}
        >
          {confirmText(nameOf(view, picked))}
        </Confirm>
      )}
    </div>
  );
}

export function LadyResult({
  view,
  targetId,
  side,
}: {
  view: PublicView;
  targetId: PlayerId;
  side: 'good' | 'evil';
}) {
  const evil = side === 'evil';
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Avatar name={nameOf(view, targetId)} size={72} />
      <p className="text-2xl">{nameOf(view, targetId)} is…</p>
      <p
        className={`font-title text-xl uppercase drop-shadow-[2px_2px_0_#000] ${evil ? 'text-evil' : 'text-good'}`}
      >
        {evil ? 'Evil' : 'Good'}
      </p>
      <p className="text-dim text-lg">You may tell the table anything — truth or lie.</p>
    </div>
  );
}
