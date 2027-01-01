import type { PublicView, Role } from '@avalon/engine';
import type { HostState } from '@avalon/protocol';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { QuestResult, TallyGrid, TeamPicker, VoteResult } from '../../game/Actions';
import { Board, PlayerChip } from '../../game/Board';
import { GameOverView, Timeline } from '../../game/GameOver';
import { Issues, RoleSetup, SeatList } from '../../game/Setup';
import { ROLE_INFO } from '../../lib/text';
import { nameOf } from '../../game/util';
import { useWakeLock } from '../../lib/hooks';
import { gameIntensity, musicFor } from '../../lib/music';
import { load, save } from '../../lib/storage';
import { score, setAnnouncerActive, sfx } from '../../lib/sfx';
import { PHASE_TITLE } from '../../lib/text';
import { announce, announceAndWait, stopAnnouncer, useAnnouncer } from '../../narrator/announcer';
import { endingLines } from '../../narrator/hype';
import { prologueFor, type MomentId } from '../../narrator/lines';
import { Narrator } from '../../narrator/Narrator';
import { VesperBox } from '../../narrator/VesperBox';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Page } from '../../ui/Chrome';
import { Confirm } from '../../ui/Confirm';
import { steps } from '../../ui/motion';
import { Icon } from '../../ui/Icon';
import { Badge, Blink, Panel, Title, Toggle } from '../../ui/Panel';
import { Sprite } from '../../ui/RoleArt';
import { toast } from '../../ui/Toasts';
import { ConnectionBanner } from '../client/Banners';
import { call, connect, setTableSession, useNet } from '../client/net';

async function run<E extends Parameters<typeof call>[0]>(
  event: E,
  payload: Parameters<typeof call<E>>[1],
): Promise<boolean> {
  const r = await call(event, payload);
  if (!r.ok && r.error.code !== 'STALE_ADVANCE') toast(r.error.message);
  return r.ok;
}

/** Laptop = game master: board, animations, narration, sounds, public inputs. */
export function Table() {
  const { tableSession, host } = useNet();
  useEffect(() => {
    connect('table');
    setAnnouncerActive(true);
    return () => {
      setAnnouncerActive(false);
      stopAnnouncer();
      score('off');
    };
  }, []);
  useWakeLock();

  return (
    <Page wide>
      <ConnectionBanner />
      {!tableSession ? (
        <CreateTable />
      ) : !host ? (
        <Panel className="text-center text-2xl">
          <Blink>Opening the great hall…</Blink>
        </Panel>
      ) : host.game ? (
        <TableGame state={host} />
      ) : (
        <TableLobby state={host} />
      )}
    </Page>
  );
}

/** The narrator's own place on the page, so he never covers a control. Dims when he is done. */
function NarratorPanel() {
  const { caption, speaking } = useAnnouncer();
  if (!caption) return null;
  return (
    <div className={speaking ? '' : 'opacity-50'}>
      <VesperBox
        key={caption.id}
        compact
        id={caption.id}
        text={caption.text}
        sub={caption.sub}
        onSkip={speaking ? stopAnnouncer : undefined}
      />
    </div>
  );
}

function CreateTable() {
  const notice = useNet((s) => s.notice);
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { open?: boolean } | null };
  const opening = useRef(false);
  const open = async () => {
    if (opening.current) return;
    opening.current = true;
    connect('table'); // this can run before the parent's effect has connected
    const r = await call('room:create', {});
    opening.current = false;
    if (!r.ok) return toast(r.error.message);
    useNet.setState({ notice: null });
    setTableSession(r.data);
    announce('mc-welcome', { replace: true });
  };
  // "Start a game" on the home screen goes straight to the lobby.
  useEffect(() => {
    if (!state?.open) return;
    void navigate('/table', { replace: true, state: null });
    void open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => score('lobby'), []);
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 text-center">
      <Title>The round table</Title>
      {notice && (
        <Panel tone="evil" className="text-xl">
          {notice}
        </Panel>
      )}
      <Panel className="text-2xl">
        This laptop is the game master: it shows the board, plays the music and narrates. One{' '}
        <span className="text-gold">secret phone</span> is passed around for private moments.
      </Panel>
      <Button size="lg" sound="spell" onClick={() => void open()}>
        ▶ Open the great hall
      </Button>
    </div>
  );
}

/* ───────────────────────── Lobby ───────────────────────── */

function PairPanel({ state }: { state: HostState }) {
  const table = state.table!;
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    void QRCode.toDataURL(table.pairUrl, { margin: 1, scale: 8 }).then(setQr);
  }, [table.pairUrl]);
  return (
    <Panel
      tone={table.terminalConnected ? 'good' : 'gold'}
      title="2 · Pair the secret phone"
      className="text-center"
    >
      {table.terminalConnected ? (
        <div className="py-4">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ ease: steps(3) }}
            className="text-ok font-title text-sm uppercase"
          >
            ✓ Phone paired
          </motion.div>
          <p className="text-dim mt-2 text-xl">
            Keep it in the middle of the table. It will tell you who should hold it.
          </p>
        </div>
      ) : (
        <>
          <p className="text-xl">Scan with the phone you will pass around.</p>
          {qr && (
            <img
              src={qr}
              alt="Pairing QR code"
              className="mx-auto my-3 w-56 bg-white p-2"
              style={{ imageRendering: 'pixelated' }}
            />
          )}
          <p className="text-dim text-lg">
            {table.pairUrl.startsWith('https:')
              ? 'Any wifi or mobile data works.'
              : 'Same wifi or hotspot. No internet needed.'}
          </p>
        </>
      )}
    </Panel>
  );
}

function TableLobby({ state }: { state: HostState }) {
  const { lobby } = state;
  const [name, setName] = useState('');
  const [closing, setClosing] = useState(false);
  const [wantPrologue, setWantPrologue] = useState(() => load('avalon.prologue', true));
  const [prologue, setPrologue] = useState(false);
  useEffect(() => score('lobby'), []);
  const start = () =>
    void run('lobby:updateConfig', { narrationMode: 'classic' }).then(
      (ok) => ok && run('lobby:start', {}),
    );
  const add = async () => {
    if (!name.trim()) return;
    if (await run('lobby:addPlayer', { name })) {
      sfx.select();
      setName('');
    }
  };
  const paired = !!state.table.terminalConnected;
  const count = lobby.players.length;
  const firstError = lobby.validation.errors[0]?.message;
  const blocker =
    count < 5
      ? `Add at least 5 players (${count} so far).`
      : !paired
        ? 'Pair the secret phone first.'
        : !lobby.canStart
          ? (firstError ?? 'Check the roles.')
          : null;
  const roleNames = [
    ...lobby.config.roles.map((r) => ROLE_INFO[r].name),
    ...(lobby.config.ladyOfTheLake ? ['Lady of the Lake'] : []),
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <Panel title={`1 · Who is playing? (${count}/10)`}>
          <form
            className="mb-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <input
              id="player-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Type a name, press Enter"
              className="bg-night border-line focus:border-gold min-w-0 flex-1 border-2 px-3 py-2 text-3xl outline-none"
            />
            <Button type="submit" disabled={!name.trim() || count >= 10}>
              + Add
            </Button>
          </form>
          {count === 0 ? (
            <p className="text-dim text-2xl">Add everyone in the order you sit around the table.</p>
          ) : (
            <>
              <SeatList
                items={lobby.players}
                onReorder={(playerIds) => void run('lobby:reorderSeats', { playerIds })}
                render={(p) => (
                  <>
                    <span className="min-w-0 flex-1 truncate text-2xl">{p.name}</span>
                    <button
                      type="button"
                      onClick={() => void run('lobby:kick', { playerId: p.id })}
                      className="text-evil min-h-11 min-w-11 text-2xl"
                      aria-label={`Remove ${p.name}`}
                    >
                      ✕
                    </button>
                  </>
                )}
              />
              <p className="text-dim mt-2 text-lg">Drag ⣿ to match your seating order.</p>
            </>
          )}
        </Panel>
        <details className="px-box p-4">
          <summary className="cursor-pointer">
            <span className="font-title text-gold text-[0.8rem] uppercase">Roles</span>{' '}
            <span className="text-xl">
              {roleNames.join(', ') || 'Only loyal servants and minions'}
            </span>{' '}
            <span className="text-dim text-lg">· change</span>
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <RoleSetup
              bare
              value={lobby.config}
              validation={lobby.validation}
              onChange={(patch) => void run('lobby:updateConfig', patch)}
            />
            <Toggle
              checked={wantPrologue}
              onChange={() => {
                save('avalon.prologue', !wantPrologue);
                setWantPrologue(!wantPrologue);
              }}
              label="Play the opening story"
              hint="A one-minute tale before the roles are dealt"
            />
          </div>
        </details>
        {count >= 5 && <Issues validation={lobby.validation} />}
        {!prologue && <NarratorPanel />}
      </div>
      <div className="flex flex-col gap-4">
        <PairPanel state={state} />
        <Panel title="3 · Begin">
          <Button
            size="lg"
            sound="spell"
            className="w-full"
            disabled={!!blocker}
            onClick={() => (wantPrologue ? setPrologue(true) : start())}
          >
            ▶ Begin the game
          </Button>
          <p className="text-dim mt-2 text-center text-xl">
            {blocker ?? 'The laptop narrates. Everyone listen in.'}
          </p>
        </Panel>
        <button
          type="button"
          onClick={() => setClosing(true)}
          className="text-dim text-center text-lg underline"
        >
          Close the hall
        </button>
      </div>
      {prologue && (
        <Prologue
          order={prologueFor(lobby.config.roles)}
          onDone={() => {
            setPrologue(false);
            start();
          }}
        />
      )}
      {closing && (
        <Confirm
          title="Close the hall?"
          tone="evil"
          confirmLabel="Close"
          onCancel={() => setClosing(false)}
          onConfirm={() =>
            void run('host:closeRoom', {}).then(() => {
              setTableSession(null);
              setClosing(false);
            })
          }
        >
          The secret phone will be unpaired.
        </Confirm>
      )}
    </div>
  );
}

/* ───────────────────────── Game ───────────────────────── */

/** Reacts to moments of the game with voice, sound and music. */
function useDirector(state: HostState) {
  const view = state.game!.view;
  const handoff = state.table.handoff ?? null;
  const prev = useRef<{
    phase: string;
    key: string;
    holder: string | null;
    task: string | null;
  } | null>(null);

  useEffect(() => {
    const p = prev.current;
    const key = `${view.phase}-${view.round}-${view.proposalNumber}`;
    const holder = handoff ? `${handoff.task}-${handoff.holderId ?? 'hidden'}` : null;
    prev.current = { phase: view.phase, key, holder, task: handoff?.task ?? null };
    const phaseChanged = !p || p.key !== key;
    const leader = nameOf(view, view.leaderId);
    // The finale controls its own music (silence → speeches → anthem or lament).
    if (view.phase !== 'GAME_OVER') score(musicFor(view), gameIntensity(view));

    switch (view.phase) {
      case 'NIGHT':
        if (handoff?.task === 'night') {
          if (!p || p.phase !== 'NIGHT') {
            sfx.night();
            announce('mc-deal', {
              replace: true,
              sub: `First: ${nameOf(view, handoff.holderId ?? '')}`,
            });
          } else if (p.holder !== holder && !handoff.unlocked) {
            sfx.pass();
            announce('mc-pass-phone', {
              replace: true,
              sub: `to ${nameOf(view, handoff.holderId ?? '')}`,
            });
          }
        } else if (!handoff && p?.holder) {
          announce('mc-night', { replace: true });
        }
        break;
      case 'TEAM_PROPOSAL':
        if (!phaseChanged) break;
        if (p?.phase === 'NIGHT') {
          sfx.dawn();
          announce('mc-dawn', { replace: true });
        } else stopAnnouncer();
        // Only the rule-critical warning plays during play; everything else is on screen.
        if (view.rejectCount === 4) announce('mc-last-chance', { sub: `Leader: ${leader}` });
        break;
      case 'TEAM_VOTE':
        if (!phaseChanged) break;
        sfx.drumroll();
        announce('mc-vote-call', { replace: true });
        break;
      case 'QUEST':
        if (handoff && p?.holder !== holder && !handoff.unlocked) {
          sfx.pass();
          if (p?.phase !== 'QUEST')
            announce('mc-quest-go', {
              replace: true,
              sub: `First: ${nameOf(view, handoff.holderId ?? '')}`,
            });
          else
            announce('mc-pass-phone', {
              replace: true,
              sub: `to ${nameOf(view, handoff.holderId ?? '')}`,
            });
        }
        break;
      case 'QUEST_RESULT':
        // QuestReveal announces the result as the last card turns.
        break;
      case 'LADY_OF_THE_LAKE':
        if (!phaseChanged) break;
        sfx.lady();
        announce('mc-lady', {
          replace: true,
          sub: `Keeper: ${nameOf(view, view.lady?.holderId ?? '')}`,
        });
        break;
      case 'ASSASSINATION':
        if (!phaseChanged) break;
        sfx.assassin();
        announce('assassin-choose', { replace: true, delayMs: 800 });
        break;
    }
  }, [view, handoff]);
}

function TableGame({ state }: { state: HostState }) {
  const game = state.game!;
  const view = game.view;
  const handoff = state.table.handoff ?? null;
  const [ending, setEnding] = useState(false);
  const speaking = useAnnouncer((s) => s.speaking);
  useDirector(state);
  const stageKey = handoff
    ? `h-${handoff.task}-${handoff.holderId}-${handoff.unlocked}`
    : `${view.phase}-${view.round}-${view.proposalNumber}`;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <p className="font-title text-gold text-sm uppercase drop-shadow-[2px_2px_0_#000]">
          {PHASE_TITLE[view.phase]} · Quest {Math.min(view.round + 1, 5)}
        </p>
        <Badge tone={state.table.terminalConnected ? 'ok' : 'evil'}>
          {state.table.terminalConnected ? 'Secret phone ✓' : 'Secret phone offline'}
        </Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {view.phase !== 'GAME_OVER' && <Board view={view} big />}
          <AnimatePresence mode="wait">
            <motion.div
              key={stageKey}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.3, ease: steps(4) }}
            >
              <Stage state={state} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex flex-col gap-4">
          {/* The night ritual shows the narrator on the main stage instead. */}
          {(view.phase !== 'NIGHT' || handoff || speaking) && <NarratorPanel />}
          <Panel title="The table">
            <div className="flex flex-col gap-2">
              {view.players.map((p) => (
                <PlayerChip
                  key={p.id}
                  view={view}
                  id={p.id}
                  selected={handoff?.holderId === p.id}
                />
              ))}
            </div>
          </Panel>
          {view.phase !== 'GAME_OVER' && <Timeline view={view} />}
          <Button variant="ghost" size="sm" sound="back" onClick={() => setEnding(true)}>
            {view.phase === 'GAME_OVER' ? 'Back to the lobby' : 'End game'}
          </Button>
        </div>
      </div>
      {ending && (
        <Confirm
          title={view.phase === 'GAME_OVER' ? 'Back to the lobby?' : 'End this game?'}
          tone="evil"
          confirmLabel="Yes"
          onCancel={() => setEnding(false)}
          onConfirm={() => void run('host:endGame', {}).then(() => setEnding(false))}
        >
          The knights stay seated for the next game.
        </Confirm>
      )}
    </div>
  );
}

/** "Pass the secret phone to …" — big animated hand-off screen. */
function Handoff({
  view,
  task,
  holderId,
  unlocked,
}: {
  view: PublicView;
  task: string;
  holderId: string | null;
  unlocked: boolean;
}) {
  const name = holderId ? nameOf(view, holderId) : 'the Assassin';
  const evil = task === 'assassin';
  const what: Record<string, string> = {
    night: 'to learn their secret role',
    quest: 'to play a quest card in secret',
    lady: 'to examine a knight with the Lady of the Lake',
    'lady-result': 'to read what the Lady revealed',
    assassin: 'to strike at Merlin',
    vote: 'to vote in secret',
  };
  return (
    <Panel tone={evil ? 'evil' : 'gold'} className="py-10 text-center">
      {unlocked ? (
        <>
          <div className="animate-float mx-auto w-fit">
            {holderId ? <Avatar name={name} size={96} /> : <Sprite role="assassin" size={96} />}
          </div>
          <p className="mt-4 text-4xl">
            <span className={evil ? 'text-evil' : 'text-gold'}>{name}</span> is looking at the
            secret phone…
          </p>
          <p className="text-dim mt-2 text-2xl">
            <Blink>⏳</Blink> Everyone else, eyes on the board.
          </p>
        </>
      ) : (
        <>
          <p className="font-title text-dim text-xs uppercase">Pass the secret phone to</p>
          <motion.div
            animate={{ rotate: [-3, 3, -3] }}
            transition={{ repeat: Infinity, duration: 3, ease: steps(6) }}
            className="mx-auto my-4 w-fit"
          >
            {holderId ? <Avatar name={name} size={128} /> : <Sprite role="assassin" size={128} />}
          </motion.div>
          <p
            className={`font-title text-3xl uppercase drop-shadow-[2px_2px_0_#000] ${evil ? 'text-evil' : 'text-gold'}`}
          >
            {name}
          </p>
          <p className="mt-3 text-3xl">{what[task]}</p>
        </>
      )}
    </Panel>
  );
}

function Stage({ state }: { state: HostState }) {
  const game = state.game!;
  const view = game.view;
  const handoff = state.table.handoff ?? null;
  const speaking = useAnnouncer((s) => s.speaking);
  const advance = () => void run('host:advance', { from: view.phase });
  if (handoff) return <Handoff view={view} {...handoff} />;

  switch (view.phase) {
    case 'NIGHT':
      return (
        <Panel tone="good">
          {speaking ? (
            <p className="py-10 text-center text-4xl">
              <Blink>☾</Blink> Close your eyes…
            </p>
          ) : (
            // The script ends with "Everyone, open your eyes" — then the day starts by itself.
            <Narrator lines={game.nightScript} autoStart autoFinish onDone={advance} />
          )}
        </Panel>
      );
    case 'TEAM_PROPOSAL': {
      const size = view.quests[view.round]?.size ?? 0;
      return (
        <Panel title={`♛ ${nameOf(view, view.leaderId)} leads · proposal ${view.proposalNumber}/5`}>
          <TeamPicker
            view={view}
            teamSize={size}
            candidates={view.players.map((p) => p.id)}
            onPropose={(playerIds) =>
              void run('host:actAs', {
                playerId: view.leaderId,
                action: { type: 'PROPOSE_TEAM', playerIds },
              })
            }
          />
        </Panel>
      );
    }
    case 'TEAM_VOTE':
      return (
        <Panel title={`Vote: ${(view.currentTeam ?? []).map((id) => nameOf(view, id)).join(', ')}`}>
          <TallyGrid
            view={view}
            onSubmit={(votes) =>
              run('host:recordVotes', {
                votes: Object.entries(votes).map(([playerId, approve]) => ({ playerId, approve })),
              })
            }
          />
        </Panel>
      );
    case 'VOTE_RESULT':
      return (
        <Panel>
          <VoteResult key={`${view.round}-${view.proposalNumber}`} view={view} advance={advance} />
        </Panel>
      );
    case 'QUEST_RESULT':
      return (
        <Panel>
          <QuestResult
            key={view.round}
            view={view}
            advance={advance}
            onRevealed={() =>
              announce(view.questReveal?.result === 'success' ? 'quest-success' : 'quest-fail', {
                replace: true,
              })
            }
          />
        </Panel>
      );
    case 'GAME_OVER':
      return (
        <>
          <Finale
            view={view}
            actions={
              <Button
                size="lg"
                sound="spell"
                className="mt-4 w-full"
                onClick={() =>
                  void run('host:endGame', {}).then((ok) => ok && run('lobby:start', {}))
                }
              >
                ↻ Play again (same knights)
              </Button>
            }
          />
        </>
      );
    default:
      return (
        <Panel className="text-center text-3xl">
          <Blink>…</Blink>
        </Panel>
      );
  }
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The ending: suspense → verdict → epilogue → unmasking, then the anthem or the lament. */
function Finale({ view, actions }: { view: PublicView; actions: ReactNode }) {
  const go = view.gameOver!;
  const plan = endingLines(go.winner, go.reason);
  const [shown, setShown] = useState(plan.suspense.length === 0);
  const [roles, setRoles] = useState(false);
  useEffect(() => {
    let live = true;
    score('off');
    void (async () => {
      const say = async (m: MomentId, first: boolean, delayMs = 0) => {
        if (live) await announceAndWait(m, { replace: first, delayMs });
      };
      if (plan.suspense.length > 0) {
        sfx.drumroll();
        for (const [i, m] of plan.suspense.entries()) await say(m, i === 0, i === 0 ? 900 : 0);
        if (!live) return;
        await wait(1400);
        if (!live) return;
        setShown(true);
      }
      for (const [i, m] of plan.verdict.entries())
        await say(m, i === 0 && plan.suspense.length === 0, i === 0 ? 900 : 300);
      if (live) setRoles(true);
      for (const m of plan.after) await say(m, false, 500);
      if (live) score(go.winner === 'good' ? 'victory' : 'defeat');
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!shown) {
    return (
      <Panel tone="evil" className="py-12 text-center">
        <motion.div
          animate={{ y: [0, 0, 60], rotate: [0, -20, 35], opacity: [1, 1, 0.6] }}
          transition={{ duration: 3.5, times: [0, 0.7, 1], ease: steps(8) }}
          className="mx-auto w-fit"
        >
          <Icon name="dagger" size={128} />
        </motion.div>
        <p className="font-title text-evil mt-6 text-xl uppercase drop-shadow-[2px_2px_0_#000]">
          <Blink>The blade falls…</Blink>
        </p>
      </Panel>
    );
  }
  return (
    <>
      <GameOverView view={view} showRoles={roles} />
      {actions}
    </>
  );
}

const SCENES: Record<
  string,
  { title: string; sprites: Role[]; tone: string; icons?: ('trophy' | 'skull')[] }
> = {
  'prologue-1': { title: 'Long ago…', sprites: ['loyal', 'percival', 'loyal'], tone: 'text-gold' },
  'prologue-2': { title: 'The whispers', sprites: ['mordred'], tone: 'text-evil' },
  'prologue-3': {
    title: 'Masks',
    sprites: ['loyal', 'minion', 'loyal', 'minion'],
    tone: 'text-dim',
  },
  'prologue-merlin': { title: 'The last wizard', sprites: ['merlin'], tone: 'text-good' },
  'prologue-4': {
    title: 'Five quests',
    sprites: [],
    tone: 'text-gold',
    icons: ['trophy', 'skull', 'trophy', 'skull', 'trophy'],
  },
  'prologue-5': { title: 'Trust no one', sprites: ['assassin'], tone: 'text-evil' },
};

/** One-minute dark tale of Camelot before the roles are dealt (skippable). */
function Prologue({ order, onDone }: { order: MomentId[]; onDone: () => void }) {
  const [idx, setIdx] = useState(0);
  const caption = useAnnouncer((s) => s.caption);
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    stopAnnouncer();
    onDone();
  };
  useEffect(() => {
    let live = true;
    score('prologue');
    void (async () => {
      for (const [i, m] of order.entries()) {
        if (!live) return;
        setIdx(i);
        await announceAndWait(m, { replace: i === 0, delayMs: i === 0 ? 1500 : 900 });
      }
      if (!live) return;
      await wait(1200);
      if (live) finish();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const scene = SCENES[order[idx] ?? ''] ?? SCENES['prologue-1']!;
  return (
    <div className="bg-night fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 p-6 text-center">
      <div className="stars pointer-events-none absolute inset-0 opacity-60" />
      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.8, ease: steps(6) }}
          className="relative flex flex-col items-center gap-6"
        >
          <p className={`font-title text-2xl uppercase drop-shadow-[2px_2px_0_#000] ${scene.tone}`}>
            {scene.title}
          </p>
          <div className="flex items-end gap-6">
            {scene.sprites.map((r, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.6 + i * 0.5, duration: 0.6, ease: steps(4) }}
                className="animate-float"
              >
                <Sprite role={r} size={scene.sprites.length === 1 ? 160 : 96} />
              </motion.div>
            ))}
            {scene.icons?.map((n, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.6, duration: 0.4, ease: steps(3) }}
              >
                <Icon name={n} size={72} />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="relative min-h-52 w-[min(92vw,960px)]">
        {caption && order.includes(caption.id as MomentId) && (
          <VesperBox key={caption.id} id={caption.id} text={caption.text} />
        )}
      </div>
      <div className="relative flex items-center gap-4">
        <span className="text-dim text-xl">
          {idx + 1} / {order.length}
        </span>
        <Button variant="ghost" size="sm" sound="back" onClick={finish}>
          Skip ▶▶
        </Button>
      </div>
    </div>
  );
}
