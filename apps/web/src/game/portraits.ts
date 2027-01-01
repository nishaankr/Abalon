import type { Role } from '@avalon/engine';

/**
 * Painted role portraits for the character cards: small vector scenes (96×128) that are
 * rasterised onto a low-resolution canvas and scaled up with pixelated rendering, so they
 * read as rich pixel-art splash paintings. Original art (no licensed characters).
 */

export interface RoleTheme {
  /** Frame/glow accent. */
  accent: string;
  /** Deep background tone for the card. */
  deep: string;
  epithet: string;
}

export const ROLE_THEME: Record<Role, RoleTheme> = {
  merlin: { accent: '#7fd4ff', deep: '#0b1440', epithet: 'The Last Wizard' },
  percival: { accent: '#ffd36b', deep: '#0e2a3a', epithet: 'The Faithful Knight' },
  loyal: { accent: '#ffb35c', deep: '#2a1830', epithet: 'Sworn Knight of Camelot' },
  assassin: { accent: '#ff3b4e', deep: '#1a0508', epithet: 'The Blade in the Dark' },
  morgana: { accent: '#c77dff', deep: '#1a0a2e', epithet: 'The Fay Enchantress' },
  mordred: { accent: '#ff5a3c', deep: '#0b100c', epithet: 'The Usurper Prince' },
  oberon: { accent: '#9cffc8', deep: '#0b1a16', epithet: 'The Lone Shadow' },
  minion: { accent: '#ff7a59', deep: '#1c0d08', epithet: 'Servant of Mordred' },
};

const stars = (n: number, seed: number, h = 70, color = '#ffffff') => {
  let x = seed;
  const next = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  return Array.from({ length: n }, () => {
    const s = next() > 0.8 ? 2 : 1;
    return `<rect x="${Math.floor(next() * 96)}" y="${Math.floor(next() * h)}" width="${s}" height="${s}" fill="${color}" opacity="${(0.4 + next() * 0.6).toFixed(2)}"/>`;
  }).join('');
};

const sky = (id: string, stops: [number, string][]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const glow = (id: string, cx: number, cy: number, r: number, color: string, a = 0.85) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

const SCENES: Record<Role, string> = {
  merlin: `
<defs>${sky('s', [
    [0, '#05081f'],
    [0.55, '#16337e'],
    [1, '#2f6fc4'],
  ])}${glow('g', 0.74, 0.27, 0.32, '#bff0ff')}${glow('h', 0.5, 0.42, 0.45, '#3a7fd0', 0.5)}</defs>
<rect width="96" height="128" fill="url(#s)"/>${stars(30, 7, 60)}
<circle cx="18" cy="18" r="9" fill="#f2e9d0"/><circle cx="22" cy="15" r="8" fill="#0a1238"/>
<rect width="96" height="128" fill="url(#h)"/>
<path d="M0 100 L8 100 L8 78 L14 72 L20 78 L20 100 L80 100 L80 82 L86 76 L92 82 L92 100 L96 100 L96 128 L0 128Z" fill="#081030"/>
<rect width="96" height="128" fill="url(#g)"/>
<path d="M71 36 L68 124" stroke="#5a3a1e" stroke-width="3"/>
<path d="M71 24 L76 32 L71 42 L66 32Z" fill="#dff8ff"/><path d="M71 24 L76 32 L71 32Z" fill="#7fd4ff"/>
<path d="M48 40 C37 44 31 64 29 84 L22 124 L74 124 L67 84 C65 64 59 44 48 40Z" fill="#1d4fb0"/>
<path d="M48 40 C55 44 61 64 63 84 L70 124 L74 124 L67 84 C65 64 59 44 48 40Z" fill="#143a85"/>
<path d="M30 70 Q24 86 26 96 L33 94 Q33 82 37 72Z" fill="#1a46a0"/>
<path d="M62 62 Q68 68 69 70 L65 76 Q60 70 58 68Z" fill="#1a46a0"/><circle cx="68" cy="72" r="3" fill="#f0b48a"/>
<path d="M28 92 L34 92 L34 98 L28 98Z" fill="#f0b48a"/>
<rect x="34" y="88" width="28" height="3" fill="#ffcd4a"/>
<ellipse cx="48" cy="52" rx="7" ry="7" fill="#f0b48a"/>
<path d="M40 54 Q48 92 56 54 Q52 60 48 60 Q44 60 40 54Z" fill="#f4f4f4"/><path d="M48 60 Q50 80 48 88 Q46 80 48 60Z" fill="#d6d6e0"/>
<rect x="44" y="50" width="2" height="2" fill="#0f0d1e"/><rect x="50" y="50" width="2" height="2" fill="#0f0d1e"/>
<path d="M42 49 L46 48 M50 48 L54 49" stroke="#ececec" stroke-width="1.5"/>
<path d="M48 4 L32 46 L64 46Z" fill="#1d4fb0"/><path d="M48 4 L64 46 L56 46Z" fill="#143a85"/>
<ellipse cx="48" cy="46" rx="20" ry="4" fill="#163f92"/>
<rect x="45" y="20" width="2" height="2" fill="#ffcd4a"/><rect x="51" y="32" width="2" height="2" fill="#ffcd4a"/><rect x="41" y="36" width="2" height="2" fill="#ffcd4a"/>`,

  percival: `
<defs>${sky('s', [
    [0, '#0e2a3a'],
    [0.6, '#3d7a8c'],
    [1, '#f0c46a'],
  ])}${glow('g', 0.5, 0.85, 0.55, '#ffd36b', 0.7)}</defs>
<rect width="96" height="128" fill="url(#s)"/>${stars(10, 3, 40)}
<rect width="96" height="128" fill="url(#g)"/>
<path d="M0 104 L0 84 L6 84 L6 80 L10 80 L10 84 L16 84 L16 70 L22 64 L28 70 L28 104Z M68 104 L68 70 L74 64 L80 70 L80 84 L86 84 L86 80 L90 80 L90 84 L96 84 L96 104Z" fill="#12303a"/>
<rect y="104" width="96" height="24" fill="#0d2229"/>
<path d="M76 30 L76 124" stroke="#4a3a28" stroke-width="2"/><path d="M77 30 L92 36 L77 44Z" fill="#3aa8ff"/>
<path d="M30 62 L66 62 L70 124 L26 124Z" fill="#8f9bb0"/><path d="M48 62 L66 62 L70 124 L48 124Z" fill="#6c7890"/>
<path d="M34 62 L62 62 L60 76 L36 76Z" fill="#3aa8ff"/>
<rect x="30" y="58" width="36" height="6" fill="#c7d0de"/>
<path d="M38 26 Q48 18 58 26 L60 52 L36 52Z" fill="#c7d0de"/><path d="M48 22 Q56 22 58 26 L60 52 L48 52Z" fill="#9aa6ba"/>
<rect x="38" y="38" width="20" height="3" fill="#0f0d1e"/><rect x="47" y="32" width="2" height="16" fill="#0f0d1e"/>
<path d="M48 22 Q52 6 64 4 Q58 12 56 20 Q62 14 70 14 Q60 20 54 24Z" fill="#ff4d5e"/>
<path d="M14 66 L40 66 L40 92 Q27 108 14 92Z" fill="#1d5fa8"/><path d="M16 68 L38 68 L38 91 Q27 104 16 91Z" fill="#3aa8ff"/>
<rect x="25" y="70" width="4" height="26" fill="#ffcd4a"/><rect x="18" y="78" width="18" height="4" fill="#ffcd4a"/>
<path d="M14 66 L40 66 L40 92 Q27 108 14 92Z" fill="none" stroke="#ffcd4a" stroke-width="2"/>`,

  loyal: `
<defs>${sky('s', [
    [0, '#2a1830'],
    [0.5, '#a3405a'],
    [0.85, '#ffb35c'],
    [1, '#ffe2a0'],
  ])}${glow('g', 0.5, 0.2, 0.3, '#fff2c0', 0.9)}</defs>
<rect width="96" height="128" fill="url(#s)"/>
<circle cx="48" cy="96" r="22" fill="#ffd98a" opacity=".8"/>
<path d="M0 98 Q24 86 48 96 Q72 86 96 98 L96 128 L0 128Z" fill="#2a1424"/>
<path d="M0 108 Q30 98 60 108 Q80 102 96 106 L96 128 L0 128Z" fill="#1a0c18"/>
<rect width="96" height="128" fill="url(#g)"/>
<path d="M53 4 L56 4 L56 40 L53 40Z" fill="#f2f2f2"/><path d="M54.5 0 L57 4 L52 4Z" fill="#f2f2f2"/><rect x="47" y="40" width="15" height="3" fill="#ffcd4a"/><rect x="53" y="43" width="3" height="8" fill="#6b4423"/>
<path d="M60 48 L66 52 L60 62 L54 54Z" fill="#a9b4c6"/>
<path d="M28 60 Q20 90 18 124 L78 124 Q76 90 68 60Z" fill="#a3203a"/>
<path d="M34 60 L62 60 L64 124 L32 124Z" fill="#8f9bb0"/><path d="M48 60 L62 60 L64 124 L48 124Z" fill="#6c7890"/>
<rect x="32" y="84" width="32" height="4" fill="#5a3a1e"/><rect x="46" y="84" width="4" height="4" fill="#ffcd4a"/>
<path d="M34 60 Q28 64 26 74 L32 76 Q34 68 38 64Z" fill="#c7d0de"/>
<path d="M38 30 Q48 22 58 30 L59 56 L37 56Z" fill="#c7d0de"/><path d="M48 26 Q56 26 58 30 L59 56 L48 56Z" fill="#9aa6ba"/>
<rect x="40" y="40" width="16" height="3" fill="#0f0d1e"/>
<rect x="46" y="22" width="4" height="8" fill="#ffcd4a"/>`,

  assassin: `
<defs>${sky('s', [
    [0, '#0a0204'],
    [0.6, '#3a0a12'],
    [1, '#6a1420'],
  ])}${glow('g', 0.5, 0.3, 0.3, '#ff3b4e', 0.75)}</defs>
<rect width="96" height="128" fill="url(#s)"/>${stars(12, 11, 50, '#ffb0b8')}
<circle cx="48" cy="36" r="24" fill="#c21d33"/><circle cx="48" cy="36" r="24" fill="url(#g)"/>
<path d="M0 92 L14 80 L26 92 L26 86 L40 74 L58 90 L70 78 L84 88 L96 80 L96 128 L0 128Z" fill="#12040a"/>
<path d="M48 44 C34 46 28 62 26 80 L18 124 L78 124 L70 80 C68 62 62 46 48 44Z" fill="#1c0a10"/>
<path d="M48 44 C56 46 62 62 64 80 L72 124 L78 124 L70 80 C68 62 62 46 48 44Z" fill="#0c0306"/>
<path d="M36 62 Q48 54 60 62 L58 66 Q48 60 38 66Z" fill="#a3203a"/>
<path d="M36 50 Q48 36 60 50 L60 64 Q48 70 36 64Z" fill="#0a0204"/>
<rect x="41" y="54" width="5" height="2" fill="#ff3b4e"/><rect x="51" y="54" width="5" height="2" fill="#ff3b4e"/>
<rect x="40" y="53" width="7" height="4" fill="#ff3b4e" opacity=".35"/><rect x="50" y="53" width="7" height="4" fill="#ff3b4e" opacity=".35"/>
<path d="M14 86 L30 78 L32 82 L18 90Z" fill="#e8e8f0"/><path d="M28 77 L34 86" stroke="#ffcd4a" stroke-width="2"/>
<path d="M82 86 L66 78 L64 82 L78 90Z" fill="#e8e8f0"/><path d="M68 77 L62 86" stroke="#ffcd4a" stroke-width="2"/>
<rect x="20" y="88" width="2" height="4" fill="#ff3b4e"/><rect x="76" y="90" width="2" height="5" fill="#ff3b4e"/>`,

  morgana: `
<defs>${sky('s', [
    [0, '#0d0420'],
    [0.55, '#3a1466'],
    [1, '#7b3fc4'],
  ])}${glow('g', 0.28, 0.72, 0.22, '#e0a8ff', 0.7)}${glow('m', 0.78, 0.16, 0.18, '#f2d8ff', 0.9)}</defs>
<rect width="96" height="128" fill="url(#s)"/>${stars(24, 5, 60, '#f0dcff')}
<rect width="96" height="128" fill="url(#m)"/><circle cx="75" cy="20" r="7" fill="#efe0ff"/><circle cx="78" cy="18" r="6" fill="#2a0e4c"/>
<path d="M48 54 L4 34 L10 46 L2 50 L12 58 L4 66 L16 70 L10 80 L24 80 L30 90 L40 72Z" fill="#160828"/>
<path d="M48 54 L92 34 L86 46 L94 50 L84 58 L92 66 L80 70 L86 80 L72 80 L66 90 L56 72Z" fill="#160828"/>
<path d="M48 54 L10 40 L18 52 L12 60 L26 66 L22 76 L38 72Z" fill="#2c1250"/>
<path d="M48 54 L86 40 L78 52 L84 60 L70 66 L74 76 L58 72Z" fill="#2c1250"/>
<path d="M40 30 Q26 50 28 80 L22 124 L74 124 L68 80 Q70 50 56 30Z" fill="#2a0e4c"/>
<path d="M48 64 L66 64 L72 124 L50 124Z" fill="#1c0836"/>
<path d="M36 62 Q48 70 60 62 L64 124 L32 124Z" fill="#5a1f9a"/><path d="M48 66 L60 62 L64 124 L48 124Z" fill="#46167a"/>
<ellipse cx="48" cy="44" rx="7" ry="9" fill="#e8c8d8"/>
<rect x="43" y="43" width="3" height="2" fill="#c77dff"/><rect x="50" y="43" width="3" height="2" fill="#c77dff"/>
<rect x="46" y="50" width="4" height="1" fill="#8a2a5a"/>
<path d="M38 36 L42 26 L46 34 L48 22 L50 34 L54 26 L58 36Z" fill="#c9a0ff"/><rect x="47" y="30" width="2" height="2" fill="#ffffff"/>
<path d="M30 72 Q24 80 24 90 L30 90 Q32 82 36 76Z" fill="#46167a"/>
<rect width="96" height="128" fill="url(#g)"/>
<circle cx="27" cy="92" r="6" fill="#f2d8ff"/><circle cx="27" cy="92" r="3" fill="#ffffff"/>
<path d="M27 84 Q31 78 27 72 M22 86 Q18 80 21 75" stroke="#c77dff" stroke-width="1.5" fill="none"/>`,

  mordred: `
<defs>${sky('s', [
    [0, '#050806'],
    [0.6, '#16241c'],
    [1, '#2a1a10'],
  ])}${glow('g', 0.5, 0.3, 0.18, '#ff5a3c', 0.45)}</defs>
<rect width="96" height="128" fill="url(#s)"/>
<path d="M70 0 L64 18 L70 18 L60 40 L74 16 L68 16 L76 0Z" fill="#e8f0ff" opacity=".85"/>
<path d="M0 100 L10 88 L18 96 L30 82 L44 96 L58 84 L72 96 L84 86 L96 96 L96 128 L0 128Z" fill="#070a08"/>
<path d="M14 40 L14 110" stroke="#2a2a2a" stroke-width="2"/><path d="M15 40 L30 44 L26 52 L30 60 L15 62Z" fill="#5a1010"/><circle cx="21" cy="50" r="3" fill="#d8d0c0"/>
<path d="M24 58 Q16 92 14 124 L82 124 Q80 92 72 58Z" fill="#3a0c0c"/><path d="M60 58 Q80 92 82 124 L70 124 Z" fill="#240606"/>
<path d="M32 58 L64 58 L68 124 L28 124Z" fill="#2c3036"/><path d="M48 58 L64 58 L68 124 L48 124Z" fill="#1c1f24"/>
<path d="M30 56 L40 50 L56 50 L66 56 L62 64 L34 64Z" fill="#3c424a"/>
<path d="M36 28 Q48 18 60 28 L62 54 L34 54Z" fill="#2c3036"/><path d="M48 22 Q58 24 60 28 L62 54 L48 54Z" fill="#1c1f24"/>
<path d="M34 30 L30 14 L38 26Z M62 30 L66 14 L58 26Z" fill="#3c424a"/>
<path d="M38 26 L40 18 L44 24 L48 14 L52 24 L56 18 L58 26Z" fill="#c98a1b"/>
<rect x="38" y="38" width="20" height="4" fill="#050806"/>
<rect x="40" y="39" width="5" height="2" fill="#ff5a3c"/><rect x="51" y="39" width="5" height="2" fill="#ff5a3c"/>
<rect width="96" height="128" fill="url(#g)"/>
<path d="M47 70 L49 70 L50 118 L46 118Z" fill="#9aa6ba"/><rect x="40" y="66" width="16" height="4" fill="#c98a1b"/><rect x="46" y="58" width="4" height="8" fill="#3a2a1a"/>`,

  oberon: `
<defs>${sky('s', [
    [0, '#050c0a'],
    [0.6, '#12302a'],
    [1, '#2a4a40'],
  ])}${glow('g', 0.5, 0.42, 0.3, '#9cffc8', 0.55)}</defs>
<rect width="96" height="128" fill="url(#s)"/>
<path d="M4 128 L4 40 L8 40 L8 128Z M86 128 L86 30 L91 30 L91 128Z M18 128 L18 60 L21 60 L21 128Z M74 128 L74 54 L77 54 L77 128Z" fill="#081410"/>
<path d="M8 50 L0 42 M8 60 L16 52 M86 44 L96 36 M86 56 L78 48" stroke="#081410" stroke-width="2"/>
<rect y="96" width="96" height="32" fill="#9cffc8" opacity=".08"/><rect y="104" width="96" height="24" fill="#cfeee0" opacity=".08"/>
<path d="M36 34 L30 16 L26 20 M30 16 L32 8 M30 16 L22 12 M60 34 L66 16 L70 20 M66 16 L64 8 M66 16 L74 12" stroke="#1e3a32" stroke-width="2.5" fill="none"/>
<path d="M48 30 C32 34 28 60 30 80 Q26 104 20 124 L76 124 Q70 104 66 80 C68 60 64 34 48 30Z" fill="#0c1a16"/>
<path d="M30 90 Q20 96 14 92 M66 92 Q76 100 84 94 M36 110 Q26 116 18 112 M60 112 Q70 118 80 114" stroke="#0c1a16" stroke-width="3" fill="none"/>
<ellipse cx="48" cy="48" rx="9" ry="11" fill="#050c0a"/>
<rect x="42" y="46" width="4" height="2" fill="#9cffc8"/><rect x="50" y="46" width="4" height="2" fill="#9cffc8"/>
<rect width="96" height="128" fill="url(#g)"/>
<rect x="20" y="70" width="2" height="2" fill="#9cffc8"/><rect x="72" y="64" width="2" height="2" fill="#9cffc8"/><rect x="62" y="100" width="1" height="1" fill="#9cffc8"/><rect x="30" y="104" width="1" height="1" fill="#9cffc8"/>`,

  minion: `
<defs>${sky('s', [
    [0, '#0c0504'],
    [0.6, '#3a1408'],
    [1, '#7a2a10'],
  ])}${glow('g', 0.5, 1, 0.6, '#ff7a59', 0.6)}</defs>
<rect width="96" height="128" fill="url(#s)"/>
<rect width="96" height="128" fill="url(#g)"/>
<path d="M0 128 L0 96 L4 90 L8 96 L10 84 L14 96 L18 90 L22 96 L22 128Z M74 128 L74 96 L78 88 L82 96 L86 86 L90 96 L96 90 L96 128Z" fill="#160806"/>
<path d="M12 84 L12 40 M88 82 L88 44" stroke="#160806" stroke-width="2"/><path d="M10 40 L12 32 L14 40Z M86 44 L88 36 L90 44Z" fill="#160806"/>
<path d="M68 24 L68 124" stroke="#4a2e18" stroke-width="3"/><path d="M68 10 L73 24 L63 24Z" fill="#c8ccd8"/>
<path d="M28 60 L68 60 L72 124 L24 124Z" fill="#3a2418"/><path d="M48 60 L68 60 L72 124 L48 124Z" fill="#26160e"/>
<path d="M30 60 L66 60 L62 84 L34 84Z" fill="#4a4e58"/><path d="M48 60 L66 60 L62 84 L48 84Z" fill="#34373e"/>
<path d="M34 56 L26 52 L30 64Z M62 56 L70 52 L66 64Z" fill="#5a5e68"/>
<path d="M38 30 Q48 22 58 30 L58 52 Q48 58 38 52Z" fill="#e8e0d0"/>
<rect x="40" y="36" width="6" height="6" fill="#120806"/><rect x="50" y="36" width="6" height="6" fill="#120806"/>
<rect x="42" y="38" width="2" height="2" fill="#ff7a59"/><rect x="52" y="38" width="2" height="2" fill="#ff7a59"/>
<rect x="47" y="44" width="2" height="3" fill="#120806"/>
<path d="M41 50 L43 48 L45 50 L47 48 L49 50 L51 48 L53 50 L55 48" stroke="#120806" stroke-width="1" fill="none"/>
<path d="M36 30 Q48 18 60 30 L60 26 Q48 14 36 26Z" fill="#4a4e58"/>
<path d="M64 66 L70 70 L68 76 L62 72Z" fill="#e8e0d0"/>`,
};

/** Full SVG markup for a role's portrait scene. */
export function portraitSvg(role: Role): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="128" viewBox="0 0 96 128">${SCENES[role]}</svg>`;
}
