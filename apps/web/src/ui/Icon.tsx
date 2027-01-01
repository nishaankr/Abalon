/** Pixel icons (replace emoji so everything stays 8-bit). */
const C: Record<string, string> = { g: '#ffcd4a', G: '#c98a1b', o: '#3ee07a', O: '#1c8a47', r: '#ff4d5e', R: '#a3203a', w: '#f2e9d0', k: '#0f0d1e', b: '#3aa8ff' };

const ICONS = {
  up: ['.....kk...', '....kwwk..', '....kwwk..', '...kwwwk..', 'kkkkwwwkkk', 'kwwkwwwwwk', 'kwwkwwwwwk', 'kwwkwwwwk.', 'kwwkwwwwk.', 'kkkkkkkkk.'],
  down: ['kkkkkkkkk.', 'kwwkwwwwk.', 'kwwkwwwwk.', 'kwwkwwwwwk', 'kwwkwwwwwk', 'kkkkwwwkkk', '...kwwwk..', '....kwwk..', '....kwwk..', '.....kk...'],
  trophy: ['gggggggggg', 'g.gggggg.g', 'g.gggggg.g', '.gggggggg.', '..gggggg..', '...gggg...', '....gg....', '....gg....', '...GGGG...', '..GGGGGG..'],
  skull: ['..wwwwww..', '.wwwwwwww.', 'wwwwwwwwww', 'wwkkwwkkww', 'wwkkwwkkww', 'wwwwkkwwww', '.wwwwwwww.', '..wkwkwk..', '..wwwwww..', '..........'],
  check: ['..........', '.........b', '........bb', '.......bb.', 'b.....bb..', 'bb...bb...', '.bb.bb....', '..bbb.....', '...b......', '..........'],
  cross: ['..........', '.rr....rr.', '..rr..rr..', '...rrrr...', '....rr....', '...rrrr...', '..rr..rr..', '.rr....rr.', '..........', '..........'],
  dagger: ['........ww', '.......www', '......www.', '.....www..', '....www...', '.r.www....', '..kkk.....', '.kkkr.....', 'kk...r....', 'k.........'],
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, className = '' }: { name: IconName; size?: number; className?: string }) {
  const rows = ICONS[name];
  return (
    <svg className={`pixel inline-block shrink-0 align-middle ${className}`} width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((row, y) => [...row].map((ch, x) => (C[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={C[ch]} /> : null)))}
    </svg>
  );
}
