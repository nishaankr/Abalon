import type { AckResult, HostState, TerminalState, RoomCreated } from './dto';
import type { PayloadOf, PayloadSchemas } from './schemas';

/** Ack payload type per client event. */
export interface AckDataMap {
  'room:create': RoomCreated;
  'lobby:addPlayer': { playerId: string };
}
export type AckDataOf<E extends keyof PayloadSchemas> = E extends keyof AckDataMap
  ? AckDataMap[E]
  : null;

/** Typed map for socket.io-client: `io<ServerToClientEvents, ClientToServerEvents>()`. */
export type ClientToServerEvents = {
  [E in keyof PayloadSchemas]: (
    payload: PayloadOf<E>,
    ack: (res: AckResult<AckDataOf<E>>) => void,
  ) => void;
};

export interface ServerToClientEvents {
  'state:host': (state: HostState) => void;
  'room:closed': (notice: Record<string, never>) => void;
  'state:terminal': (state: TerminalState) => void;
}
