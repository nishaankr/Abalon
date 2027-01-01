import {
  applyAction,
  createGame,
  HOST_ID,
  type Action,
  type GameState,
  type PlayerId,
} from '@avalon/engine';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SetupOptions } from '../../game/Setup';
import { cryptoRng, newId } from '../../lib/rng';
import { toast } from '../../ui/Toasts';
import type { FlowUi, VoteMode } from '@avalon/protocol';

export interface SeatDraft {
  id: string;
  name: string;
}

interface PassPlayState {
  players: SeatDraft[];
  options: SetupOptions;
  game: GameState | null;
  ui: FlowUi;

  setPlayers(players: SeatDraft[]): void;
  setOptions(patch: Partial<SetupOptions>): void;
  setVoteMode(mode: VoteMode): void;
  start(): boolean;
  /** Applies an engine action; shows a toast and returns false on a rule error. */
  act(actor: PlayerId, action: Action): boolean;
  advance(): void;
  claim(holderId: PlayerId): void;
  release(): void;
  setNarrated(): void;
  setLadyReveal(r: FlowUi['ladyReveal']): void;
  quit(): void;
}

const freshUi = (voteMode: VoteMode): FlowUi => ({
  handoff: null,
  narrated: false,
  ladyReveal: null,
  voteMode,
});

export const usePassPlay = create<PassPlayState>()(
  persist(
    (set, get) => ({
      players: Array.from({ length: 5 }, () => ({ id: newId(), name: '' })),
      options: {
        roles: ['merlin', 'assassin'],
        ladyOfTheLake: false,
        narrationMode: 'app',
        narrationPace: 'normal',
      },
      game: null,
      ui: freshUi('tally'),

      setPlayers: (players) => set({ players }),
      setOptions: (patch) => set((s) => ({ options: { ...s.options, ...patch } })),
      setVoteMode: (voteMode) => set((s) => ({ ui: { ...s.ui, voteMode } })),

      start: () => {
        const { players, options, ui } = get();
        const r = createGame(
          {
            players: players.map((p) => ({ id: p.id, name: p.name.trim() })),
            roles: options.roles,
            ladyOfTheLake: options.ladyOfTheLake,
            narrationMode: options.narrationMode,
            houseRules: {},
          },
          cryptoRng(),
        );
        if (!r.ok) {
          toast(r.error.message);
          return false;
        }
        set({ game: r.value, ui: freshUi(ui.voteMode) });
        return true;
      },

      act: (actor, action) => {
        const game = get().game;
        if (!game) return false;
        const r = applyAction(game, actor, action);
        if (!r.ok) {
          if (r.error.code !== 'STALE_ADVANCE') toast(r.error.message);
          return false;
        }
        set({ game: r.value });
        return true;
      },

      advance: () => {
        const game = get().game;
        if (game) get().act(HOST_ID, { type: 'HOST_ADVANCE', from: game.phase });
      },

      claim: (holderId) => set((s) => ({ ui: { ...s.ui, handoff: holderId } })),
      release: () => set((s) => ({ ui: { ...s.ui, handoff: null } })),
      setNarrated: () => set((s) => ({ ui: { ...s.ui, narrated: true } })),
      setLadyReveal: (ladyReveal) => set((s) => ({ ui: { ...s.ui, ladyReveal } })),
      quit: () => set((s) => ({ game: null, ui: freshUi(s.ui.voteMode) })),
    }),
    {
      name: 'avalon.passplay',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Never resume with the phone "unlocked" for someone: always re-show the curtain.
      partialize: (s) => ({
        players: s.players,
        options: s.options,
        game: s.game,
        ui: { ...s.ui, handoff: null },
      }),
    },
  ),
);
