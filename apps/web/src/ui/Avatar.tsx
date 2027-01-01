/** Deterministic 5×5 mirrored pixel avatar generated from a name (no image assets). */
const COLORS = ['#ffcd4a', '#3aa8ff', '#3ee07a', '#ff9f2e', '#c77dff', '#ff6fb5', '#5ef1e6', '#f2e9d0'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function Avatar({ name, size = 40, dim = false }: { name: string; size?: number; dim?: boolean }) {
  const h = hash(name.trim().toLowerCase());
  const color = COLORS[h % COLORS.length]!;
  const cells: [number, number][] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if ((h >>> (y * 3 + x + 3)) & 1) {
        cells.push([x, y]);
        if (x < 2) cells.push([4 - x, y]);
      }
    }
  }
  return (
    <svg className={`pixel shrink-0 ${dim ? 'opacity-40 grayscale' : ''}`} width={size} height={size} viewBox="-1 -1 7 7" shapeRendering="crispEdges" aria-hidden>
      <rect x={-1} y={-1} width={7} height={7} fill="#262248" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />
      ))}
    </svg>
  );
}
