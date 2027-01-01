import { rngFromUint32, type Rng } from '@avalon/engine';

/** Crypto-backed RNG for dealing roles in the browser (Pass & Play). */
export function cryptoRng(): Rng {
  const buf = new Uint32Array(1);
  return rngFromUint32(() => {
    crypto.getRandomValues(buf);
    return buf[0]!;
  });
}

export function newId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return 'pp_' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
