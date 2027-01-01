/** Socket.io event names. Client → server events all take (payload, ack). */
export const C2S = {
  /** Create a room; the caller becomes host. */
  ROOM_CREATE: 'room:create',
  /** Re-attach a host device (or a second board screen) using the host token. */
  HOST_ATTACH: 'host:attach',
  /** Host: change roles / Lady / narration settings (lobby only). */
  LOBBY_UPDATE_CONFIG: 'lobby:updateConfig',
  /** Host: set seat order (lobby only). */
  LOBBY_REORDER_SEATS: 'lobby:reorderSeats',
  /** Host: remove a player from the lobby. */
  LOBBY_KICK: 'lobby:kick',
  /** Host: deal roles and start. */
  LOBBY_START: 'lobby:start',
  /** Host: "continue" on reveal screens. */
  HOST_ADVANCE: 'host:advance',
  /** Host: abandon/finish the game and return everyone to the lobby. */
  HOST_END_GAME: 'host:endGame',
  /** Host: close the room for good (deletes its snapshot). */
  HOST_CLOSE_ROOM: 'host:closeRoom',

  // ── Table mode: laptop = game master, one shared "secret phone" passed around ──
  /** Host (table mode): add a player by name (no device of their own). */
  LOBBY_ADD_PLAYER: 'lobby:addPlayer',
  /** Host: rename a player in the lobby. */
  LOBBY_RENAME_PLAYER: 'lobby:renamePlayer',
  /** Host: take a PUBLIC action for a player (propose a team). */
  HOST_ACT_AS: 'host:actAs',
  /** Host: record the whole table's thumbs vote at once (all or nothing). */
  HOST_RECORD_VOTES: 'host:recordVotes',
  /** Secret phone: pair (or re-pair after reconnect) with the token from the laptop's QR. */
  TERMINAL_PAIR: 'terminal:pair',
  /** Secret phone: "I am <name>" behind the privacy curtain. */
  TERMINAL_UNLOCK: 'terminal:unlock',
  /** Secret phone: the current holder's private action. */
  TERMINAL_ACT: 'terminal:act',
  /** Secret phone: finish a private screen (e.g. after reading the Lady's result) or hide it. */
  TERMINAL_DONE: 'terminal:done',
} as const;

/** Server → client pushes. */
export const S2C = {
  /** Full state for a host/board socket (lobby + public game view). Sent on every change. */
  HOST_STATE: 'state:host',
  /** The room was closed by the host. */
  ROOM_CLOSED: 'room:closed',
  /** State for the shared secret phone (table mode). */
  TERMINAL_STATE: 'state:terminal',
} as const;

export type C2SEvent = (typeof C2S)[keyof typeof C2S];
export type S2CEvent = (typeof S2C)[keyof typeof S2C];
