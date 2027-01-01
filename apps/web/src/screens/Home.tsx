import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router';
import { usePassPlay } from '../modes/passplay/store';
import { ONE_PHONE_ONLY } from '../lib/build';
import { HearPrologue } from '../narrator/Prologue';
import { Button } from '../ui/Button';
import { Page } from '../ui/Chrome';
import { steps } from '../ui/motion';
import { Sprite } from '../ui/RoleArt';

export function Home() {
  const navigate = useNavigate();
  const hasGame = usePassPlay((s) => s.game !== null);
  return (
    <Page>
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: steps(6) }}
        className="mt-6 flex flex-col items-center gap-4 text-center"
      >
        <Sprite role="percival" size={64} />
        <h1 className="font-title text-gold text-3xl uppercase drop-shadow-[2px_2px_0_#000] sm:text-4xl">
          Abalon
        </h1>
        <p className="text-dim text-xl">Knights, traitors and one secret phone.</p>
      </motion.div>
      <div className="mt-4 flex flex-col gap-2">
        {!ONE_PHONE_ONLY && (
          <>
            <Button
              size="lg"
              sound="spell"
              onClick={() => navigate('/table', { state: { open: true } })}
            >
              ▶ Laptop + phone
            </Button>
            <p className="text-dim mb-3 text-center text-lg">
              The laptop narrates and shows the board. One phone is passed around for secrets.
            </p>
          </>
        )}
        <Button
          size="lg"
          variant={ONE_PHONE_ONLY ? 'gold' : 'ghost'}
          onClick={() => navigate('/play')}
        >
          {hasGame ? '↻ Resume one-phone game' : '▶ One phone only'}
        </Button>
        <p className="text-dim text-center text-lg">No laptop. One phone does everything.</p>
        <div className="mt-3">
          <HearPrologue />
        </div>
      </div>
      <details className="px-box mt-2 p-3">
        <summary className="font-title text-gold cursor-pointer text-[0.75rem] uppercase">
          How to play
        </summary>
        <div className="mt-3 flex flex-col gap-2 text-xl">
          <p>
            Everyone secretly gets a side: <span className="text-good">good</span> or{' '}
            <span className="text-evil">evil</span>. Good wins by succeeding 3 quests. Evil wins by
            failing 3 quests, or by finding Merlin at the end.
          </p>
          <p>
            Each round a leader picks a team and everyone votes with a thumb. The team then plays
            secret Success or Fail cards on the phone. Only evil can fail.
          </p>
          <Link to="/guide" className="text-gold py-2 underline">
            Read the full guide: every role and what to do ▶
          </Link>
        </div>
      </details>
      <p className="text-dim text-center text-lg">
        <Link to="/sounds" className="underline">
          Music and sounds
        </Link>{' '}
        ·{' '}
        <Link to="/cards" className="underline">
          The characters
        </Link>{' '}
        · works offline
      </p>
    </Page>
  );
}
