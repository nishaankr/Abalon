import type {
  AckDataOf,
  AckResult,
  ClientToServerEvents,
  HostState,
  PayloadOf,
  PayloadSchemas,
  RoomCreated,
  ServerToClientEvents,
  TerminalState,
} from '@avalon/protocol';
import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import { load, save } from '../../lib/storage';

type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
/** table = the laptop, terminal = the shared secret phone. */
export type Role = 'table' | 'terminal';

export interface TerminalSession {
  roomCode: string;
  terminalToken: string;
}

const TABLE_KEY = 'avalon.tableSession';
const TERMINAL_KEY = 'avalon.terminalSession';

interface NetState {
  status: 'connecting' | 'online' | 'offline';
  role: Role | null;
  host: HostState | null;
  tableSession: RoomCreated | null;
  terminalSession: TerminalSession | null;
  terminal: TerminalState | null;
  /** Shown when the room closed. */
  notice: string | null;
}

export const useNet = create<NetState>(() => ({
  status: 'connecting',
  role: null,
  host: null,
  tableSession: load<RoomCreated | null>(TABLE_KEY, null),
  terminalSession: load<TerminalSession | null>(TERMINAL_KEY, null),
  terminal: null,
  notice: null,
}));

let socket: AppSocket | null = null;

function newer<T extends { lobby: { revision: number; roomCode: string } }>(
  prev: T | null,
  next: T,
): boolean {
  return (
    !prev ||
    next.lobby.revision >= prev.lobby.revision ||
    next.lobby.roomCode !== prev.lobby.roomCode
  );
}

export function setTableSession(tableSession: RoomCreated | null): void {
  save(TABLE_KEY, tableSession);
  useNet.setState({ tableSession, host: tableSession ? useNet.getState().host : null });
}

export function setTerminalSession(terminalSession: TerminalSession | null): void {
  save(TERMINAL_KEY, terminalSession);
  useNet.setState({
    terminalSession,
    terminal: terminalSession ? useNet.getState().terminal : null,
  });
}

/** Re-establish identity after (re)connecting. */
async function resume(): Promise<void> {
  const { role, tableSession, terminalSession } = useNet.getState();
  if (role === 'table' && tableSession) {
    const r = await call('host:attach', {
      roomCode: tableSession.roomCode,
      hostToken: tableSession.hostToken,
    });
    if (!r.ok && (r.error.code === 'ROOM_NOT_FOUND' || r.error.code === 'NOT_AUTHORIZED'))
      setTableSession(null);
  } else if (role === 'terminal' && terminalSession) {
    const r = await call('terminal:pair', terminalSession);
    if (!r.ok) {
      setTerminalSession(null);
      useNet.setState({ notice: r.error.message });
    }
  }
}

export function connect(role: Role): AppSocket {
  // Switching roles on the same tab: drop the previous room's pushes.
  if (useNet.getState().role !== role) useNet.setState({ host: null, terminal: null });
  useNet.setState({ role });
  if (socket) {
    if (socket.connected) void resume();
    return socket;
  }
  const s: AppSocket = io({ transports: ['websocket', 'polling'], reconnectionDelayMax: 2000 });
  socket = s;
  s.on('connect', () => {
    useNet.setState({ status: 'online' });
    void resume();
  });
  s.on('disconnect', () => useNet.setState({ status: 'offline' }));
  s.io.on('reconnect_attempt', () => useNet.setState({ status: 'connecting' }));
  s.on('state:host', (h) => {
    if (newer(useNet.getState().host, h)) useNet.setState({ host: h });
  });
  s.on('state:terminal', (t) => {
    const prev = useNet.getState().terminal;
    if (!prev || t.revision >= prev.revision || t.roomCode !== prev.roomCode)
      useNet.setState({ terminal: t });
  });
  s.on('room:closed', () => {
    if (useNet.getState().role === 'table') setTableSession(null);
    else setTerminalSession(null);
    useNet.setState({ host: null, notice: 'The host closed the room.' });
  });
  // Phones lock: when we come back to the foreground, make sure we are connected.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !s.connected) s.connect();
  });
  return s;
}

/** Emit with ack + timeout. Never throws. */
export function call<E extends keyof PayloadSchemas>(
  event: E,
  payload: PayloadOf<E>,
): Promise<AckResult<AckDataOf<E>>> {
  return new Promise((resolve) => {
    const s = socket;
    if (!s)
      return resolve({
        ok: false,
        error: { code: 'INTERNAL', message: 'Not connected to the host.' },
      });
    const timer = setTimeout(
      () =>
        resolve({
          ok: false,
          error: { code: 'INTERNAL', message: 'The host did not answer. Check your connection.' },
        }),
      8000,
    );
    const emit = s.emit as unknown as (
      e: string,
      p: unknown,
      ack: (r: AckResult<AckDataOf<E>>) => void,
    ) => void;
    emit.call(s, event, payload, (r) => {
      clearTimeout(timer);
      resolve(r);
    });
  });
}
