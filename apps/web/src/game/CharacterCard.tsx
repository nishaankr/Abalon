import type { Role } from '@avalon/engine';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ROLE_INFO } from '../lib/text';
import { sfx } from '../lib/sfx';
import { portraitSvg, ROLE_THEME } from './portraits';

/**
 * A collectible-style character card: ornate gold frame, painted pixel portrait,
 * title plate, foil shine and drifting embers. Real art dropped at
 * /placeholder/role-<role>.png replaces the painted portrait automatically.
 */

const portraitCache = new Map<Role, Promise<HTMLImageElement>>();
function loadPortrait(role: Role): Promise<HTMLImageElement> {
  let p = portraitCache.get(role);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSvg(role))}`;
    });
    portraitCache.set(role, p);
  }
  return p;
}

function Portrait({ role }: { role: Role }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [custom, setCustom] = useState<'try' | 'ok' | 'none'>('try');
  useEffect(() => {
    if (custom !== 'none') return;
    let live = true;
    void loadPortrait(role).then((img) => {
      const c = canvas.current;
      const ctx = c?.getContext('2d');
      if (!live || !c || !ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
    });
    return () => {
      live = false;
    };
  }, [role, custom]);
  return (
    <>
      {custom !== 'none' && (
        <img
          src={`${import.meta.env.BASE_URL}placeholder/role-${role}.png`}
          alt=""
          onLoad={() => setCustom('ok')}
          onError={() => setCustom('none')}
          className={`cc-img ${custom === 'ok' ? '' : 'hidden'}`}
        />
      )}
      {custom === 'none' && <canvas ref={canvas} width={96} height={128} className="cc-img" />}
    </>
  );
}

const EMBERS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 53) % 100}%`,
  delay: `${(i % 7) * 0.55}s`,
  dur: `${3 + (i % 4) * 0.7}s`,
  size: i % 3 === 0 ? 3 : 2,
}));

export function CharacterCard({ role, className = '' }: { role: Role; className?: string }) {
  const info = ROLE_INFO[role];
  const theme = ROLE_THEME[role];
  const evil = info.side === 'evil';
  const style = { '--cc-accent': theme.accent, '--cc-deep': theme.deep } as CSSProperties;
  return (
    <div className={`cc ${evil ? 'cc-evil' : 'cc-good'} ${className}`} style={style}>
      <div className="cc-frame">
        <div className="cc-art">
          <Portrait role={role} />
          <div className="cc-vignette" />
          <div className="cc-embers" aria-hidden>
            {EMBERS.map((e, i) => (
              <span
                key={i}
                style={{
                  left: e.left,
                  animationDelay: e.delay,
                  animationDuration: e.dur,
                  width: e.size,
                  height: e.size,
                }}
              />
            ))}
          </div>
          <div className="cc-shine" aria-hidden />
          <span className="cc-side">{evil ? 'Evil' : 'Good'}</span>
        </div>
        <div className="cc-plate">
          <h2 className="cc-name">{info.name}</h2>
          <p className="cc-epithet">{theme.epithet}</p>
          <div className="cc-rule" />
          <p className="cc-text">{info.blurb}</p>
        </div>
      </div>
      <span className="cc-gem" aria-hidden />
    </div>
  );
}

/** The card back (face down). */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <div className={`cc cc-back ${className}`}>
      <div className="cc-frame">
        <div className="cc-backface">
          <span className="cc-back-sigil">♜</span>
          <span className="cc-back-title">Abalon</span>
        </div>
      </div>
      <span className="cc-gem" aria-hidden />
    </div>
  );
}

/** Face-down card that flips over to the character when tapped. */
export function FlipCard({ role, onFlip }: { role: Role; onFlip?: () => void }) {
  const [up, setUp] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        if (up) return;
        setUp(true);
        sfx.reveal();
        onFlip?.();
      }}
      className="cc-flip mx-auto block"
      aria-label={up ? ROLE_INFO[role].name : 'Turn over your card'}
    >
      <motion.div
        className="cc-flip-inner"
        initial={false}
        animate={{ rotateY: up ? 180 : 0 }}
        transition={{ duration: 0.7, ease: [0.3, 1.4, 0.5, 1] }}
      >
        <div className="cc-face">
          <CardBack />
        </div>
        <div className="cc-face cc-face-front">
          {up && <CharacterCard role={role} className="cc-revealed" />}
        </div>
      </motion.div>
    </button>
  );
}
