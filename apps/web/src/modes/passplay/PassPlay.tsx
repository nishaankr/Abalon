import {
  buildNightScript,
  getPlayerView,
  getPublicView,
  legalActions,
  MAX_PLAYERS,
  MIN_PLAYERS,
  validateSetup,
  type GameState,
  type PlayerId,
} from '@avalon/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Board } from '../../game/Board';
import {
  LadyResult,
  QuestCardPicker,
  QuestResult,
  TallyGrid,
  TargetPicker,
  TeamPicker,
  VoteButtons,
  VoteResult,
} from '../../game/Actions';
import { GameOverView, Timeline } from '../../game/GameOver';
import { RoleReveal } from '../../game/RoleReveal';
import { RoleSetup, SeatList } from '../../game/Setup';
import { nameOf } from '../../game/util';
import { useHistoryGuard, useWakeLock } from '../../lib/hooks';
import { newId } from '../../lib/rng';
import { score, sfx } from '../../lib/sfx';
import { PHASE_TITLE } from '../../lib/text';
import { Narrator } from '../../narrator/Narrator';
import { HearPrologue, Prologue, StoryToggle, useStory } from '../../narrator/Prologue';
import { Button } from '../../ui/Button';
import { Page } from '../../ui/Chrome';
import { Confirm } from '../../ui/Confirm';
import { Curtain } from '../../ui/Curtain';
import { HoldToReveal } from '../../ui/HoldToReveal';
import { screenTransition } from '../../ui/motion';
import { Panel, Title, Toggle } from '../../ui/Panel';
import { nextStep, type Step } from '@avalon/protocol';
import { usePassPlay } from './store';

export function PassPlay() {
  const game = usePassPlay((s) => s.game);
  return game ? <GameScreen game={game} /> : <SetupScreen />;
}

/* ───────────────────────── Setup ───────────────────────── */

function SetupScreen() {
  const { players, options, ui, setPlayers, setOptions, setVoteMode, start } = usePassPlay();
  const validation = validateSetup({
    players,
    roles: options.roles,
    ladyOfTheLake: options.ladyOfTheLake,
  });
  const rename = (id: string, name: string) =>
    setPlayers(players.map((p) => (p.id === id ? { ...p, name } : p)));

  return (
    <Page>
      <Title>One phone</Title>
      <Panel title={`Players (${players.length}/${MAX_PLAYERS}) · seat order`}>
        <SeatList
          items={players}
          onReorder={(ids) => setPlayers(ids.map((id) => players.find((p) => p.id === id)!))}
          render={(p) => (
            <>
              <input
                value={p.name}
                maxLength={20}
                placeholder="Name"
                onChange={(e) => rename(p.id, e.target.value)}
                className="bg-night border-line focus:border-gold min-w-0 flex-1 border-2 px-2 py-1 text-2xl outline-none"
              />
              <button
                type="button"
                aria-label={`Remove ${p.name || 'player'}`}
                disabled={players.length <= MIN_PLAYERS}
                onClick={() => {
                  sfx.back();
                  setPlayers(players.filter((x) => x.id !== p.id));
                }}
                className="text-evil min-h-11 min-w-11 text-2xl disabled:opacity-20"
              >
                ✕
              </button>
            </>
          )}
        />
        <div className="mt-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            disabled={players.length >= MAX_PLAYERS}
            onClick={() => setPlayers([...players, { id: newId(), name: '' }])}
          >
            + Add player
          </Button>
          <span className="text-dim ml-3 text-lg">Drag ⣿ to reorder</span>
        </div>
      </Panel>
      <RoleSetup value={options} validation={validation} onChange={setOptions} />
      <Panel title="Voting">
        <Toggle
          checked={ui.voteMode === 'private'}
          onChange={(v) => setVoteMode(v ? 'private' : 'tally')}
          label="Private pass-around voting"
          hint="Slower. Off: everyone shows thumbs and you tap only the no votes."
        />
      </Panel>
      <Panel title="The prologue">
        <StoryToggle />
        <div className="mt-3">
          <HearPrologue />
        </div>
      </Panel>
      <StartButton size="lg" disabled={!validation.ok} roles={options.roles} onStart={start}>
        ▶ Start game
      </StartButton>
    </Page>
  );
}

/** Starts a game, telling the prologue first when it is switched on. */
function StartButton({
  roles,
  onStart,
  children,
  ...rest
}: {
  roles: readonly string[];
  onStart: () => void;
  children: ReactNode;
  size?: 'lg';
  disabled?: boolean;
}) {
  const story = useStory((s) => s.on);
  const [telling, setTelling] = useState(false);
  return (
    <>
      <Button {...rest} sound="start" onClick={() => (story ? setTelling(true) : onStart())}>
        {children}
      </Button>
      {telling && (
        <Prologue
          roles={roles}
          onDone={() => {
            setTelling(false);
            score('off');
            onStart();
          }}
        />
      )}
    </>
  );
}

/* ───────────────────────── Game ───────────────────────── */

function GameScreen({ game }: { game: GameState }) {
  const store = usePassPlay();
  const [quitting, setQuitting] = useState(false);
  const navigate = useNavigate();
  useHistoryGuard();
  useWakeLock();

  const step = nextStep(game, store.ui);
  const unlocked = step.kind === 'private' && store.ui.handoff === step.holderId;
  const key =
    step.kind === 'private'
      ? `${step.task}-${step.holderId}-${unlocked}`
      : step.kind === 'narrator'
        ? 'narrator'
        : `${step.phase}-${game.round}-${game.proposalNumber}`;

  return (
    <Page
      right={
        <button
          type="button"
          onClick={() => setQuitting(true)}
          className="font-title text-dim text-[0.75rem] uppercase"
        >
          ✕ Quit
        </button>
      }
    >
      {step.kind === 'private' && !unlocked && (
        <Curtain
          name={step.named ? nameOf(getPublicView(game), step.holderId) : 'the Assassin'}
          avatarSeed={step.named ? nameOf(getPublicView(game), step.holderId) : 'assassin?'}
          note={curtainNote(step)}
          onReady={() => store.claim(step.holderId)}
        />
      )}
      <AnimatePresence mode="wait">
        <motion.div key={key} {...screenTransition} className="flex flex-col gap-4">
          {step.kind === 'private' ? (
            unlocked && <PrivateScreen game={game} step={step} />
          ) : step.kind === 'narrator' ? (
            <NarratorScreen game={game} />
          ) : (
            <PublicScreen game={game} />
          )}
        </motion.div>
      </AnimatePresence>
      {quitting && (
        <Confirm
          title="Quit game?"
          tone="evil"
          confirmLabel="Quit"
          onCancel={() => setQuitting(false)}
          onConfirm={() => {
            store.quit();
            setQuitting(false);
            navigate('/');
          }}
        >
          The current game will be lost.
        </Confirm>
      )}
    </Page>
  );
}

function curtainNote(step: Extract<Step, { kind: 'private' }>): string {
  switch (step.task) {
    case 'night':
      return 'Time to learn your secret role.';
    case 'vote':
      return 'Cast your secret vote.';
    case 'quest':
      return 'You are on the quest. Choose your card in secret.';
    case 'lady':
      return 'You hold the Lady of the Lake.';
    case 'lady-result':
      return 'See what the Lady revealed.';
    case 'assassin':
      return 'Good has won three quests. Assassin, reveal yourself and take the phone.';
  }
}

function PrivateScreen({
  game,
  step,
}: {
  game: GameState;
  step: Extract<Step, { kind: 'private' }>;
}) {
  const { act, release, setLadyReveal, ui } = usePassPlay();
  const me = step.holderId;
  const view = getPlayerView(game, me);
  const legal = legalActions(game, me);
  const [seen, setSeen] = useState(false);

  switch (step.task) {
    case 'night':
      return (
        <>
          <Title>{view.you.name}, your role</Title>
          <HoldToReveal onReveal={() => setSeen(true)}>
            {() => <RoleReveal view={view} />}
          </HoldToReveal>
          <Button
            size="lg"
            disabled={!seen}
            onClick={() => act(me, { type: 'ACK_ROLE' }) && release()}
          >
            Done → pass on
          </Button>
        </>
      );
    case 'vote':
      return (
        <>
          <Title>Secret vote</Title>
          <p className="text-center text-2xl">
            Team: {(view.currentTeam ?? []).map((id) => nameOf(view, id)).join(', ')}
          </p>
          <VoteButtons onVote={(approve) => act(me, { type: 'CAST_VOTE', approve }) && release()} />
        </>
      );
    case 'quest': {
      const la = legal.find((a) => a.type === 'PLAY_QUEST_CARD');
      return (
        <>
          <Title>Quest {game.round + 1}</Title>
          <p className="text-center text-2xl">
            Choose your card. No one will know who played what.
          </p>
          <QuestCardPicker
            canFail={la?.type === 'PLAY_QUEST_CARD' && la.canFail}
            onPlay={(success) => act(me, { type: 'PLAY_QUEST_CARD', success }) && release()}
          />
        </>
      );
    }
    case 'lady': {
      const la = legal.find((a) => a.type === 'LADY_EXAMINE');
      return (
        <>
          <Title>Lady of the Lake</Title>
          <p className="text-center text-2xl">
            Choose a player to examine. You will learn their loyalty.
          </p>
          <TargetPicker
            view={view}
            targets={la?.type === 'LADY_EXAMINE' ? la.targets : []}
            verb="Examine"
            confirmText={(n) => `Examine ${n}? The Lady passes to them.`}
            onPick={(targetId) => {
              if (act(me, { type: 'LADY_EXAMINE', targetId }))
                setLadyReveal({ examinerId: me, targetId });
            }}
          />
        </>
      );
    }
    case 'lady-result': {
      const target = ui.ladyReveal?.targetId;
      const res = view.you.ladyResults.find((r) => r.targetId === target);
      return (
        <>
          <Title>The Lady reveals</Title>
          {res && (
            <HoldToReveal onReveal={() => setSeen(true)}>
              {() => <LadyResult view={view} targetId={res.targetId} side={res.result} />}
            </HoldToReveal>
          )}
          <Button
            size="lg"
            disabled={!seen}
            onClick={() => {
              setLadyReveal(null);
              release();
            }}
          >
            Done → back to the table
          </Button>
        </>
      );
    }
    case 'assassin': {
      const la = legal.find((a) => a.type === 'ASSASSINATE');
      return (
        <>
          <Title>Assassin</Title>
          <p className="text-center text-2xl">
            Evil may discuss openly. Who is Merlin? Your choice is final.
          </p>
          <TargetPicker
            view={view}
            targets={la?.type === 'ASSASSINATE' ? la.targets : []}
            verb="Strike"
            tone="evil"
            confirmText={(n) => `Strike ${n}? If they are Merlin, Evil wins.`}
            onPick={(targetId) => act(me, { type: 'ASSASSINATE', targetId }) && release()}
          />
        </>
      );
    }
  }
}

function NarratorScreen({ game }: { game: GameState }) {
  const { options, setNarrated } = usePassPlay();
  return (
    <>
      <Title>Night falls</Title>
      <p className="text-dim text-center text-xl">
        Put the phone in the middle of the table. Everyone close your eyes.
      </p>
      <Narrator
        lines={buildNightScript(game.config, options.narrationPace)}
        autoFinish
        onDone={setNarrated}
      />
    </>
  );
}

function PublicScreen({ game }: { game: GameState }) {
  const { act, advance, quit, start } = usePassPlay();
  const view = getPublicView(game);
  const leader = view.leaderId;

  const body = (() => {
    switch (view.phase) {
      case 'NIGHT':
        return (
          <Panel className="text-center">
            <p className="mb-4 text-2xl">
              Everyone has seen their role. Open your eyes — the quest begins!
            </p>
            <Button size="lg" sound="start" onClick={advance}>
              Begin
            </Button>
          </Panel>
        );
      case 'TEAM_PROPOSAL': {
        const la = legalActions(game, leader).find((a) => a.type === 'PROPOSE_TEAM');
        return (
          <Panel title={`♛ ${nameOf(view, leader)} leads · proposal ${view.proposalNumber}/5`}>
            {la?.type === 'PROPOSE_TEAM' && (
              <TeamPicker
                view={view}
                teamSize={la.teamSize}
                candidates={la.candidates}
                onPropose={(playerIds) => act(leader, { type: 'PROPOSE_TEAM', playerIds })}
              />
            )}
          </Panel>
        );
      }
      case 'TEAM_VOTE':
        return (
          <Panel
            title={`Team: ${(view.currentTeam ?? []).map((id) => nameOf(view, id)).join(', ')}`}
          >
            <TallyGrid
              view={view}
              onSubmit={(votes) =>
                Object.entries(votes).forEach(([id, approve]) =>
                  act(id as PlayerId, { type: 'CAST_VOTE', approve }),
                )
              }
            />
          </Panel>
        );
      case 'VOTE_RESULT':
        return (
          <Panel>
            <VoteResult
              key={`${view.round}-${view.proposalNumber}`}
              view={view}
              advance={advance}
            />
          </Panel>
        );
      case 'QUEST_RESULT':
        return (
          <Panel>
            <QuestResult key={view.round} view={view} advance={advance} />
          </Panel>
        );
      case 'GAME_OVER':
        return (
          <>
            <GameOverView view={view} />
            <div className="grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={quit}>
                New setup
              </Button>
              <StartButton roles={game.config.roles} onStart={start}>
                Play again
              </StartButton>
            </div>
            <StoryToggle />
          </>
        );
      default:
        return <Panel className="text-center text-2xl">…</Panel>;
    }
  })();

  return (
    <>
      <p className="font-title text-dim text-center text-[0.75rem] uppercase">
        {PHASE_TITLE[view.phase]} · Quest {Math.min(view.round + 1, 5)}
      </p>
      {view.phase !== 'GAME_OVER' && <Board view={view} />}
      {body}
      {view.phase !== 'GAME_OVER' && <Timeline view={view} />}
    </>
  );
}
