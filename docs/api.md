# Avalon Helper: Backend API reference

This is everything the frontend talks to. There are two integration surfaces:

1. **One phone (Pass & Play)**: no network. The browser imports `@avalon/engine` and calls it directly (see [§3](#3-engine-api-pass--play)).
2. **Laptop + phone**: the laptop and the one shared phone talk to the host server over HTTP and Socket.io (see [§1](#1-http-endpoints) and [§2](#2-socketio-events)).

Types come from `@avalon/protocol` (DTOs, zod schemas, typed event maps) and `@avalon/engine` (views and actions). Import them; don't redefine them.

```ts
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@avalon/protocol';
const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(); // same origin
```

---

## 1. HTTP endpoints

All responses are JSON unless noted. Everything is same-origin; in dev, Vite on `:5173` proxies `/api` and `/socket.io` to the server on `:5170`.

| Method & path                    | Response                                           | Use                                                                                                   |
| -------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /api/health`                | `Health` `{ ok: true, version }`                   | Connection check / "server unreachable" banner                                                        |
| `GET /api/lan`                   | `LanInfo` `{ port, urls[] }`                       | Base URLs the phones should use, best first                                                           |
| `GET /api/qr.svg`                | `image/svg+xml`                                    | QR for the base URL (before a room exists)                                                            |
| `GET /api/rooms/:code`           | `RoomSummary` (404 with `exists:false` if missing) | Room summary                                                      |
| `GET /api/dev/rooms/:code/state` | `RoomSnapshot` without tokens                      | **Dev only** (`--dev`) and **loopback only** (403 from phones): dev panel. 404 in the shareable build |
| `GET /*`                         | SPA `index.html` (or static file)                  | Client routes: `/`, `/table`, `/secret/:code`, `/play`, …                                                         |

`RoomSummary`:

```ts
{
  exists: boolean;
  roomCode: string;
  status: 'lobby' | 'in-game' | null;
  playerCount: number;
}
```

---

## 2. Socket.io events

### 2.1 Conventions

- **Client → server**: every event is `emit(event, payload, ack)`. The ack always receives
  `AckResult<T> = { ok: true, data: T } | { ok: false, error: { code, message } }`.
  `error.message` is human-readable and safe to show.
- **Every payload is zod-validated** (`Payloads` in `@avalon/protocol`). Unknown or extra keys produce `BAD_PAYLOAD`.
- **Identity comes from the socket's session**, never from the payload. After `room:create` or `host:attach`, the socket _is_ the laptop. After `terminal:pair`, it _is_ the secret phone. A socket can only have one identity at a time.
- **Server → client**: after every change, the server pushes the **full state** for that socket (`state:host` or `state:terminal`). Replace the local state wholesale. Ignore a push whose revision is lower than the one you have.
- Room codes are 4 letters from `ABCDEFGHJKMNPQRSTUVWXYZ` (no I, L or O). Input is case-insensitive.

### 2.2 Client → server

| Event                | Payload                      | Ack `data`                                           | Who                         | Notes                                                                                                                        |
| -------------------- | ---------------------------- | ---------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `room:create`        | `{}`                         | `RoomCreated { roomCode, hostToken }`                | anyone                      | Caller becomes host. **Store `hostToken` in localStorage.**                                                                  |
| `host:attach`        | `{ roomCode, hostToken }`    | `null`                                               | host                        | Re-attach after reload, or add a second board screen                                                                         |
| `lobby:updateConfig` | `Partial<LobbyConfig>`       | `null`                                               | host                        | Lobby only. Roles are normalised (Merlin ⇔ Assassin)                                                                         |
| `lobby:reorderSeats` | `{ playerIds: string[] }`    | `null`                                               | host                        | A full permutation of the current players                                                                                    |
| `lobby:kick`         | `{ playerId }`               | `null`                                               | host                        | Lobby only                                                                             |
| `lobby:start`        | `{}`                         | `null`                                               | host                        | Deals roles. Fails with `INVALID_SETUP` if validation has errors                                                             |
| `host:advance`       | `{ from?: Phase }`           | `null`                                               | host                        | "Continue". Always send `from: currentPhase`                                                                                 |
| `host:endGame`       | `{}`                         | `null`                                               | host                        | Back to the lobby with the same players (after GAME_OVER, or to abort)                                                       |
| `host:closeRoom`     | `{}`                         | `null`                                               | host                        | Ends the room for everyone and deletes its snapshot                                                                          |

`LobbyConfig`:

```ts
{ roles: SpecialRole[];                 // 'merlin'|'percival'|'assassin'|'morgana'|'mordred'|'oberon'
  ladyOfTheLake: boolean;
  narrationMode: 'app' | 'classic';     // classic: phones show the role only; the narrator runs eyes/thumbs
  narrationPace: 'slow' | 'normal' | 'fast' }
```

New rooms default to `{ roles: ['merlin','assassin'], ladyOfTheLake: false, narrationMode: 'app', narrationPace: 'normal' }`.

### 2.2b Players, votes and the secret phone

| Event | Payload | Ack `data` | Who | Notes |
|---|---|---|---|---|
| `lobby:addPlayer` | `{ name }` | `{ playerId }` | host | Lobby only |
| `lobby:renamePlayer` | `{ playerId, name }` | `null` | host | Lobby only |
| `host:actAs` | `{ playerId, action }` | `null` | host | Only `PROPOSE_TEAM` (public) |
| `host:recordVotes` | `{ votes: { playerId, approve }[] }` | `null` | host | The whole table's thumbs at once: every player exactly once, all or nothing |
| `terminal:pair` | `{ roomCode, terminalToken }` | `null` | phone | Token from `HostState.table.pairUrl` (`/secret/CODE#token`) |
| `terminal:unlock` | `{}` | `null` | phone | "I am …" — the phone then receives the holder's private view |
| `terminal:act` | `{ action }` | `null` | phone | Only the action for the current task (ACK_ROLE / PLAY_QUEST_CARD / LADY_EXAMINE / ASSASSINATE) |
| `terminal:done` | `{}` | `null` | phone | Finish the Lady result, or hide ("not you?") |

Server push `state:terminal` → `TerminalState { status, phase, players, handoff{task, holderId|null, holderName|null, unlocked}, view (only while unlocked), legal }`. `HostState.table = { pairUrl, terminalConnected, handoff }`.

### 2.3 Server → client

| Event          | Payload                                             | Sent to                                      |
| -------------- | --------------------------------------------------- | -------------------------------------------- |
| `state:host`   | `HostState`                                         | each host/board socket                       |
| `room:closed`  | `{}`                                                | everyone in the room. Clear stored tokens    |

```ts
interface HostState {
  lobby: LobbyState;
  game: { view: PublicView; legal: LegalAction[]; nightScript: NarrationLine[] } | null;
  table: { pairUrl; terminalConnected: boolean; handoff: Handoff | null };
}
interface LobbyState {
  roomCode;
  revision: number;
  status: 'lobby' | 'in-game';
  players: { id; name; seat }[]; // seat order
  config: LobbyConfig;
  validation: { ok; errors: SetupIssue[]; warnings: SetupIssue[]; roles; deck: Role[] };
  canStart: boolean;
  hostConnected: boolean;
}
```

### 2.4 Game actions

Secret ones go through `terminal:act`; `TerminalState.legal` lists what the holder may send right now. Public ones come from the laptop. Build the controls from it.

| `LegalAction` descriptor                        | Send                                                      | Phase                                                                                |
| ----------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `{ type:'ACK_ROLE' }`                           | `{ type:'ACK_ROLE' }`                                     | NIGHT                                                                                |
| `{ type:'PROPOSE_TEAM', teamSize, candidates }` | `{ type:'PROPOSE_TEAM', playerIds }` (exactly `teamSize`) | TEAM_PROPOSAL (leader)                                                               |
| `{ type:'CAST_VOTE' }`                          | `{ type:'CAST_VOTE', approve }`                           | TEAM_VOTE (everyone, once). Sent together by `host:recordVotes`                                                           |
| `{ type:'PLAY_QUEST_CARD', canFail }`           | `{ type:'PLAY_QUEST_CARD', success }`                     | QUEST (team members). **Render the same buttons whether or not `canFail`**           |
| `{ type:'LADY_EXAMINE', targets }`              | `{ type:'LADY_EXAMINE', targetId }`                       | LADY_OF_THE_LAKE (holder)                                                            |
| `{ type:'ASSASSINATE', targets }`               | `{ type:'ASSASSINATE', targetId }`                        | ASSASSINATION (Assassin)                                                             |
| `{ type:'HOST_ADVANCE' }`                       | `{ type:'HOST_ADVANCE', from: phase }`                    | NIGHT (all acked), VOTE_RESULT, QUEST_RESULT. Also offered to the **current leader** |

### 2.5 Error codes

Protocol: `BAD_PAYLOAD`, `ROOM_NOT_FOUND`, `NOT_AUTHORIZED`, `NOT_IN_ROOM`, `NAME_TAKEN`, `ROOM_FULL`, `GAME_IN_PROGRESS`, `NO_GAME`, `INVALID_SEATS`, `INVALID_SETUP`, `NOT_UNLOCKED`, `ROOM_LIMIT` (50 rooms; idle rooms pruned after 24h), `INTERNAL`.
Rules (from the engine): `WRONG_PHASE`, `NOT_YOUR_TURN`, `INVALID_TEAM`, `ALREADY_VOTED`, `ALREADY_PLAYED`, `NOT_ON_TEAM`, `GOOD_CANNOT_FAIL`, `INVALID_TARGET`, `NOT_READY`, `STALE_ADVANCE` (harmless double tap: ignore it), `GAME_OVER`, `UNKNOWN_PLAYER`, `INVALID_CONFIG`.

### 2.6 Typical flows

- **Laptop:** `room:create`, store `{roomCode, hostToken}`, show a QR of `table.pairUrl`. Add players, then `lobby:start`. On reload, `host:attach`.
- **Secret phone:** opens `pairUrl`, sends `terminal:pair`, then `terminal:unlock` / `terminal:act` for each handoff.
- **Reconnect:** socket.io reconnects automatically. Listen for `connect` and re-send `host:attach` / `terminal:pair`.

---

## 3. Engine API (Pass & Play)

The engine is pure and synchronous. State is plain JSON, so `localStorage.setItem('game', JSON.stringify(state))` after every action is enough for autosave.

```ts
import {
  validateSetup,
  toggleRole,
  createGame,
  applyAction,
  legalActions,
  pendingActors,
  getPlayerView,
  getPublicView,
  buildNightScript,
  rngFromUint32,
  HOST_ID,
} from '@avalon/engine';

const rng = rngFromUint32(() => crypto.getRandomValues(new Uint32Array(1))[0]!);
const v = validateSetup({ players, roles, ladyOfTheLake }); // live setup validation
const r = createGame({ players, roles, ladyOfTheLake, narrationMode, houseRules: {} }, rng);
const next = applyAction(state, actorId, action); // Result<GameState>
legalActions(state, playerId | HOST_ID);
pendingActors(state);
getPlayerView(state, playerId);
getPublicView(state);
buildNightScript({ roles }, pace); // NarrationLine[] { id, text, pauseMs }
```

The Pass & Play UI acts as each player in turn behind the privacy curtain: it calls `applyAction(state, thatPlayerId, …)` and uses `HOST_ID` for "Continue".

### 3.1 Key view fields

`PublicView`: `phase, round (0–4), players[{id,name,seat}], leaderId, rejectCount, proposalNumber, quests[5]{size, failsRequired, status, team, successCount, failCount}, currentTeam, votesCast, voteReveal, questCardsPlayedCount (a count only: who has played is never shown), questReveal{cards, successCount, failCount, result}, nightAcks, lady{holderId, holderHistory, examinations[{examinerId,targetId,afterQuest}]}, setup{deck, goodCount, evilCount, ladyOfTheLake}, narrationMode, timeline[], gameOver{winner, reason, roles[], assassination, ladyResults[]}`.

`PlayerView` adds `you: { id, name, seat, role, side, knowledge: {playerId, appearsAs: 'evil'|'merlin-or-morgana'|'merlin'}[] | null, hasAckedRole, myVote, hasPlayedQuestCard, isLeader, isOnTeam, holdsLady, ladyResults[] }`.

### 3.2 Phases

`NIGHT → TEAM_PROPOSAL → TEAM_VOTE → VOTE_RESULT → (QUEST → QUEST_RESULT → [LADY_OF_THE_LAKE]) → … → ASSASSINATION → GAME_OVER`. Lobby and setup happen before `createGame` and are not engine phases.
