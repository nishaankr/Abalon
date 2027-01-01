import type { Action, LegalAction } from '@avalon/engine';
import type { TerminalState } from '@avalon/protocol';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { LadyResult, QuestCardPicker, TargetPicker } from '../../game/Actions';
import { FlipCard } from '../../game/CharacterCard';
import { RoleKnowledge } from '../../game/RoleReveal';
import { useHistoryGuard, useWakeLock } from '../../lib/hooks';
import { PHASE_TITLE } from '../../lib/text';
import { Button } from '../../ui/Button';
import { Page } from '../../ui/Chrome';
import { Curtain } from '../../ui/Curtain';
import { screenTransition } from '../../ui/motion';
import { Blink, Panel, Title } from '../../ui/Panel';
import { Sprite } from '../../ui/RoleArt';
import { toast } from '../../ui/Toasts';
import { ConnectionBanner } from '../client/Banners';
import { call, connect, setTerminalSession, useNet } from '../client/net';

/** The one shared phone that is passed around for private moments (table mode). */
export function SecretPhone() {
  const { code } = useParams();
  const { terminal, terminalSession, notice } = useNet();

  useEffect(() => {
    // The pairing token arrives in the #fragment of the QR link; store it and hide it from the URL.
    const token = location.hash.slice(1);
    if (code && token) {
      setTerminalSession({ roomCode: code.toUpperCase(), terminalToken: token });
      history.replaceState(null, '', location.pathname);
    }
    connect('terminal');
  }, [code]);
  useWakeLock(!!terminalSession);
  useHistoryGuard(!!terminal?.handoff);

  if (!terminalSession) {
    return (
      <Page>
        <Title>Secret phone</Title>
        <Panel className="text-center text-2xl">
          {notice ?? 'Scan the pairing QR code on the laptop with this phone.'}
        </Panel>
      </Page>
    );
  }
  return (
    <Page
      right={
        <span className="font-title text-gold text-[0.75rem] uppercase">
          {terminalSession.roomCode}
        </span>
      }
    >
      <ConnectionBanner />
      {!terminal ? (
        <Panel className="text-center text-2xl">
          <Blink>Pairing with the laptop…</Blink>
        </Panel>
      ) : (
        <TerminalScreen t={terminal} />
      )}
    </Page>
  );
}

async function act(action: Action): Promise<void> {
  const r = await call('terminal:act', { action });
  if (!r.ok) toast(r.error.message);
}

const done = () => void call('terminal:done', {});

function TerminalScreen({ t }: { t: TerminalState }) {
  const h = t.handoff;
  if (t.status === 'lobby') {
    return (
      <div className="mt-10 flex flex-col items-center gap-4 text-center">
        <div className="animate-float">
          <Sprite role="merlin" size={96} />
        </div>
        <Title>Paired!</Title>
        <Panel className="text-2xl">
          This is the secret phone. Leave it in the middle of the table — the laptop will say who
          should pick it up.
        </Panel>
      </div>
    );
  }
  if (!h) return <Resting phase={t.phase} />;
  if (!h.unlocked) {
    return (
      <Curtain
        name={h.holderName ?? 'the Assassin'}
        avatarSeed={h.holderName ?? 'assassin?'}
        note={h.task === 'assassin' ? 'Assassin, reveal yourself and take the phone.' : undefined}
        onReady={() =>
          void call('terminal:unlock', {}).then((r) => !r.ok && toast(r.error.message))
        }
      />
    );
  }
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${h.task}-${h.holderId}`}
        {...screenTransition}
        className="flex flex-col gap-4"
      >
        <PrivateTask t={t} />
        <button
          type="button"
          onClick={done}
          className="text-dim mt-2 min-h-11 text-center text-lg underline"
        >
          Wrong person? Hide this
        </button>
      </motion.div>
    </AnimatePresence>
  );
}

function Resting({ phase }: { phase: TerminalState['phase'] }) {
  return (
    <div className="mt-16 flex flex-col items-center gap-6 text-center opacity-80">
      <motion.div
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ repeat: Infinity, duration: 3 }}
      >
        <Sprite role="oberon" size={72} />
      </motion.div>
      <p className="font-title text-dim text-[0.75rem] uppercase">
        {phase ? PHASE_TITLE[phase] : ''}
      </p>
      <p className="text-2xl">Place the phone face down.</p>
      <p className="text-dim text-xl">
        Watch the laptop — it will call for the phone when it is needed.
      </p>
    </div>
  );
}

function find<T extends LegalAction['type']>(
  legal: LegalAction[],
  type: T,
): Extract<LegalAction, { type: T }> | undefined {
  return legal.find((l): l is Extract<LegalAction, { type: T }> => l.type === type);
}

function PrivateTask({ t }: { t: TerminalState }) {
  const view = t.view!;
  const [seen, setSeen] = useState(false);
  switch (t.handoff!.task) {
    case 'night':
      return (
        <>
          <p className="text-center text-2xl">
            {seen ? 'This is who you are. Tell no one.' : 'Tap the card to turn it over.'}
          </p>
          <FlipCard role={view.you.role} onFlip={() => setSeen(true)} />
          {seen && <RoleKnowledge view={view} />}
          <Button size="lg" disabled={!seen} onClick={() => void act({ type: 'ACK_ROLE' })}>
            Hide it and pass the phone on
          </Button>
        </>
      );
    case 'quest': {
      const la = find(t.legal, 'PLAY_QUEST_CARD');
      return (
        <>
          <Title>Quest {view.round + 1}</Title>
          <p className="text-center text-2xl">
            Pick a card. Nobody will know which one you played.
          </p>
          <QuestCardPicker
            canFail={la?.canFail ?? false}
            onPlay={(success) => void act({ type: 'PLAY_QUEST_CARD', success })}
          />
        </>
      );
    }
    case 'lady': {
      const la = find(t.legal, 'LADY_EXAMINE');
      return (
        <>
          <Title>Lady of the Lake</Title>
          <p className="text-center text-2xl">
            Pick someone. You will see if they are good or evil.
          </p>
          <TargetPicker
            view={view}
            targets={la?.targets ?? []}
            verb="Examine"
            confirmText={(n) => `Examine ${n}? The Lady passes to them.`}
            onPick={(targetId) => void act({ type: 'LADY_EXAMINE', targetId })}
          />
        </>
      );
    }
    case 'lady-result': {
      const res = view.you.ladyResults.at(-1);
      return (
        <>
          <Title>The Lady reveals</Title>
          {res && <LadyResult view={view} targetId={res.targetId} side={res.result} />}
          <Button size="lg" onClick={done}>
            Hide it and pass the phone back
          </Button>
        </>
      );
    }
    case 'assassin': {
      const la = find(t.legal, 'ASSASSINATE');
      return (
        <>
          <Title>Assassin</Title>
          <p className="text-center text-2xl">
            Talk it over with your team, then pick who you think is Merlin.
          </p>
          <TargetPicker
            view={view}
            targets={la?.targets ?? []}
            verb="Strike"
            tone="evil"
            confirmText={(n) => `Strike ${n}? If they are Merlin, evil wins.`}
            onPick={(targetId) => void act({ type: 'ASSASSINATE', targetId })}
          />
        </>
      );
    }
    case 'vote':
      return <Panel className="text-center text-2xl">Votes are recorded on the laptop.</Panel>;
  }
}
