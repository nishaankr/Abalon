import { motion } from 'motion/react';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { steps } from './motion';
import { Blink } from './Panel';

/** Privacy curtain: shown on every hand-off in Pass & Play. */
export function Curtain({ name, note, onReady, avatarSeed }: { name: string; note?: string; onReady(): void; avatarSeed?: string }) {
  return (
    <motion.div
      initial={{ clipPath: 'inset(0 0 100% 0)' }}
      animate={{ clipPath: 'inset(0 0 0% 0)' }}
      transition={{ duration: 0.4, ease: steps(8) }}
      className="bg-night fixed inset-0 z-40 grid place-items-center p-6"
    >
      <div className="stars" />
      <div className="relative z-10 flex max-w-sm flex-col items-center gap-6 text-center">
        <p className="font-title text-dim text-[0.75rem] uppercase">Pass the phone to</p>
        <div className="animate-float">
          <Avatar name={avatarSeed ?? name} size={96} />
        </div>
        <p className="font-title text-gold text-lg uppercase drop-shadow-[2px_2px_0_#000]">{name}</p>
        {note && <p className="text-dim text-xl">{note}</p>}
        <Button size="lg" sound="select" onClick={onReady}>
          I am {name.length > 14 ? 'here' : name}
        </Button>
        <p className="text-dim text-lg">
          <Blink>_</Blink> Everyone else, look away
        </p>
      </div>
    </motion.div>
  );
}
