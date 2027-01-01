import { Blink } from '../../ui/Panel';
import { useNet } from './net';

export function ConnectionBanner() {
  const status = useNet((s) => s.status);
  if (status === 'online') return null;
  return (
    <div className="px-box border-warn text-warn sticky top-2 z-30 p-2 text-center text-xl">
      <Blink>●</Blink>{' '}
      {status === 'connecting' ? 'Connecting to the host…' : 'Connection lost — reconnecting…'}
    </div>
  );
}
