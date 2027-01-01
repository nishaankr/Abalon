import type { Role } from '@avalon/engine';
import { useState } from 'react';

/**
 * Pixel sprites per role. Real art dropped at /placeholder/role-<role>.png replaces
 * the sprite automatically (no code change).
 */
const PALETTE: Record<string, string> = {
  b: '#3aa8ff', B: '#1d5fa8', g: '#ffcd4a', G: '#c98a1b', r: '#ff4d5e', R: '#a3203a',
  w: '#f2e9d0', k: '#0f0d1e', s: '#f0b48a', d: '#4b4590', p: '#c77dff', P: '#7b3fc4',
};

const SPRITES: Record<Role, string[]> = {
  merlin: ['.....g......', '....BBb.....', '...BBbbb....', '...BbgbB....', '..BBbbbbB...', '..BbbbbbbB..', '.BBbbgbbbbB.', 'gggggggggggg', '...ssssss...', '...skssks...', '...wwwwww...', '....wwww....'],
  percival: ['.gggggggggg.', '.gbbbbbbbbg.', '.gbbbwwbbbg.', '.gbbbwwbbbg.', '.gbwwwwwwbg.', '.gbwwwwwwbg.', '.gbbbwwbbbg.', '.gbbbwwbbbg.', '..gbbbbbbg..', '...gbbbbg...', '....gbbg....', '.....gg.....'],
  loyal: ['.....ww.....', '....wwww....', '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....', '..gggggggg..', '..G..GG..G..', '.....GG.....', '....gggg....', '.....gg.....'],
  assassin: ['..........ww', '.........www', '........www.', '.......www..', '......www...', '.....www....', '..r.www.....', '...kkk......', '..kkkr......', '.kk...r.....', 'kk..........', '......r.....'],
  morgana: ['....PPPP....', '..PPpp......', '.PPpp.......', '.Ppp......p.', 'PPp.........', 'Ppp.........', 'Ppp.....p...', 'PPp.........', '.Ppp........', '.PPpp.....p.', '..PPpp......', '....PPPP....'],
  mordred: ['............', '.g...g...g..', '.gg.ggg.gg..', '.ggggggggg..', '.grgggggrg..', '.ggggrgggg..', '.ggggggggg..', '.GGGGGGGGG..', '............', '..rRrRrRr...', '...RrRrR....', '............'],
  oberon: ['...dddddd...', '..dddddddd..', '.dddkkkkddd.', '.ddkkkkkkdd.', '.dkkrkkrkkd.', '.dkkkkkkkkd.', '.ddkkkkkkdd.', '.dddkkkkddd.', 'dddddddddddd', 'dd.dddddd.dd', 'd..dddddd..d', '...dd..dd...'],
  minion: ['...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', '.wwkkwwkkww.', '.wwkkwwkkww.', '.wwwwkkwwww.', '..wwwwwwww..', '...wkwkwkw..', '...wwwwww...', '............', '..r......r..', '...r....r...'],
};

export function Sprite({ role, size = 96 }: { role: Role; size?: number }) {
  const rows = SPRITES[role];
  const w = rows[0]!.length;
  return (
    <svg className="pixel" width={size} height={(size * rows.length) / w} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) => (PALETTE[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PALETTE[ch]} /> : null)),
      )}
    </svg>
  );
}

export function RoleArt({ role, size = 128 }: { role: Role; size?: number }) {
  const [img, setImg] = useState<'loading' | 'ok' | 'missing'>('loading');
  return (
    <div className="grid place-items-center" style={{ width: size, height: size }}>
      {img !== 'ok' && <Sprite role={role} size={size * 0.85} />}
      {img !== 'missing' && (
        <img
          src={`${import.meta.env.BASE_URL}placeholder/role-${role}.png`}
          alt=""
          width={size}
          height={size}
          className={img === 'ok' ? 'block h-full w-full object-contain' : 'hidden'}
          onLoad={() => setImg('ok')}
          onError={() => setImg('missing')}
        />
      )}
    </div>
  );
}
