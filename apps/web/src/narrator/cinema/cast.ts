import {
  BLOOD,
  BLUE,
  GOLD,
  NIGHT,
  once,
  PALE,
  ROCK,
  sculpt,
  SKIN,
  STEEL,
  STONE,
  VIOLET,
  type Ctx,
  type Ramp,
} from './engine';

/* ───────────── The knights of the wall (from the picture sheet) ───────────── */
let sheet: HTMLImageElement | null = null;
export async function loadSheet(url: string): Promise<void> {
  if (sheet) return;
  const img = new Image();
  img.src = url;
  await img.decode();
  sheet = img;
}
/** The wall with the castle behind it, 256×152, see-through sky. */
export const wall = () => once('wall', 256, 152, (c) => sheet && c.drawImage(sheet, 0, 0));

export type KnightId = 0 | 1 | 2;
interface KnightArt {
  sx: number;
  w: number;
  h: number;
  /** Where the figure stands on the wall picture. */
  at: readonly [number, number];
  /** Left end of each eye, two pixels wide. */
  eyes: readonly (readonly [number, number])[];
  /** Mouth corner to corner. */
  mouth: readonly [number, number, number];
}
export const KNIGHTS: readonly KnightArt[] = [
  {
    sx: 0,
    w: 45,
    h: 60,
    at: [52, 69],
    eyes: [
      [20, 10],
      [25, 10],
    ],
    mouth: [22, 27, 15],
  },
  {
    sx: 46,
    w: 49,
    h: 64,
    at: [103, 65],
    eyes: [
      [22, 10],
      [28, 10],
    ],
    mouth: [24, 28, 15],
  },
  {
    sx: 96,
    w: 42,
    h: 60,
    at: [161, 69],
    eyes: [
      [18, 10],
      [23, 10],
    ],
    mouth: [21, 24, 15],
  },
];
export type Look = 'true' | 'shadow';
export function knight(id: KnightId, look: Look = 'true'): HTMLCanvasElement {
  const k = KNIGHTS[id]!;
  return once(`knight${id}${look}`, k.w, k.h, (c) => {
    if (!sheet) return;
    c.drawImage(sheet, k.sx, 152, k.w, k.h, 0, 0, k.w, k.h);
    if (look === 'true') return;
    const img = c.getImageData(0, 0, k.w, k.h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) d.set([4, 1, 11], i);
    c.putImageData(img, 0, 0);
  });
}

/* ───────────── Mordred ───────────── */
const HAIR: Ramp = ['#04010b', '#0b0817', '#19162d', '#281b31', '#3b2b45', '#56506a'];
const ASH: Ramp = ['#2b0b1a', '#462c3a', '#7a3554', '#847f92', '#b3aeb2', '#dcd6cc', '#f7f2e4'];
/** In profile, leaning in. The jaw is a separate piece so that he can whisper. */
export const mordred = () =>
  sculpt('mordred', 176, 136, (s) => {
    const L = { light: [0.8, -0.5] as const };
    // cloak, rising behind the head in a ragged collar
    s.part([0, 136, 0, 78, 14, 62, 26, 66, 40, 78, 70, 92, 104, 100, 124, 112, 130, 136], BLOOD, {
      ...L,
      folds: [0.28, 0.32, -0.12],
      bias: -0.1,
    });
    s.part([8, 88, 2, 50, 16, 62, 20, 42, 30, 62, 38, 50, 46, 76, 60, 92, 40, 100], BLOOD, {
      ...L,
      folds: [0.2, 0.5, 0.05],
      bias: -0.18,
    });
    // spiked shoulder armour
    s.part([48, 112, 58, 90, 84, 86, 108, 96, 118, 116, 92, 122, 64, 122], STEEL, {
      ...L,
      bias: -0.18,
      gain: 1.2,
    });
    s.part([62, 92, 58, 72, 74, 88], STEEL, { ...L, hard: true });
    s.part([82, 88, 86, 70, 95, 92], STEEL, { ...L, hard: true });
    s.part([101, 95, 112, 82, 111, 102], STEEL, { ...L, hard: true });
    s.line([56, 104, 76, 98, 98, 102, 115, 113], '#a9794e').line(
      [57, 105, 76, 99, 98, 103, 114, 114],
      '#462c3a',
    );
    s.line([52, 114, 74, 109, 98, 113, 110, 120], '#a9794e');
    // hair falling behind the neck
    s.part(
      [46, 30, 36, 46, 32, 70, 26, 96, 40, 90, 46, 102, 56, 88, 66, 96, 72, 76, 76, 50, 66, 30],
      HAIR,
      { ...L, folds: [0.3, 0.75, 0.12], gain: 0.7 },
    );
    // neck
    s.part([60, 66, 60, 94, 82, 98, 84, 86, 80, 74], ASH, { ...L, bias: -0.42 });
    s.line([72, 84, 76, 97], '#56506a');
    // skull, hooked nose, upper lip
    s.part(
      [
        58, 34, 54, 52, 57, 66, 66, 76, 80, 79, 90, 77, 94, 75, 93, 71, 95, 69, 101, 68, 102, 65,
        98, 60, 94, 54, 92, 50, 95, 45, 94, 34, 80, 27, 66, 28,
      ],
      ASH,
      { ...L, gain: 0.9, bias: -0.1, rough: 0.05 },
    );
    // cheekbone over a sunken cheek
    s.part([66, 64, 74, 62, 82, 66, 86, 73, 80, 77, 71, 74], ['#462c3a', '#56506a', '#847f92'], {
      ...L,
    });
    s.line([68, 62, 76, 59, 84, 62, 88, 67], '#dcd6cc');
    // eye socket, and a brow like a blade
    s.part([79, 48, 93, 48, 92, 55, 86, 57, 79, 55], ['#14060f', '#2b0b1a', '#462c3a'], { ...L });
    s.part([74, 44, 84, 44, 96, 48, 96, 50, 84, 48, 76, 47], HAIR, { ...L, bias: -0.2 });
    s.line([95, 58, 98, 62, 101, 65], '#f7f2e4')
      .line([95, 69, 100, 69], '#2b0b1a')
      .line([90, 66, 92, 69], '#7a3554');
    s.line([79, 57, 84, 59], '#56506a');
    // a scar from the brow to the cheek
    s.line([84, 38, 86, 46], '#a04a52').line([86, 57, 88, 65], '#a04a52');
    s.line([86, 73, 95, 73], '#281b31').line([87, 76, 94, 76], '#7f1d2d');
    // ear and hair over it
    s.part([63, 52, 68, 49, 71, 54, 68, 62, 64, 60], ASH, { ...L, bias: -0.15 });
    s.part(
      [
        56, 26, 50, 44, 52, 66, 58, 84, 62, 72, 61, 58, 68, 50, 74, 42, 84, 38, 96, 36, 94, 28, 78,
        22, 64, 20,
      ],
      HAIR,
      { ...L, folds: [0.3, 0.5, 0.35], gain: 0.8 },
    );
    s.line([74, 42, 78, 50, 77, 58], '#19162d').line([62, 60, 65, 74, 62, 86], '#3b2b45');
    // black crown with cruel, uneven points
    s.part(
      [
        50, 34, 48, 14, 56, 25, 58, 4, 67, 21, 74, 0, 80, 20, 90, 5, 91, 22, 100, 14, 98, 36, 74,
        30,
      ],
      ['#07040f', '#141325', '#281b31', '#4f4a64', '#847f92'],
      { ...L, hard: true, gain: 1.1 },
    );
    s.line([50, 33, 74, 29, 98, 35], '#a9794e').line([50, 31, 74, 27, 98, 33], '#4e3749');
    for (const [x, y] of [
      [74, 24],
      [86, 26],
      [60, 26],
    ] as const)
      s.rect(x - 1, y - 1, 3, 3, '#7f1d2d')
        .dot(x, y, '#ff3b30')
        .dot(x + 1, y - 1, '#ff8a6a');
    s.outline();
    s.rim(1, 0, '#9557cf');
  });
export const mordredJaw = () =>
  sculpt('mordredJaw', 44, 24, (s) => {
    // drawn at (62, 74) on the figure
    s.part(
      [-4, -12, 4, -8, 14, 0, 24, 3, 31, 3, 32, 6, 29, 8, 31, 12, 28, 17, 20, 15, 8, 8, -2, -2],
      ASH,
      { light: [0.95, 0.1], bias: -0.16 },
    );
    s.line([25, 3, 31, 3], '#7f1d2d')
      .line([26, 4, 31, 4], '#a04a52')
      .line([25, 8, 29, 8], '#56506a');
    // pointed beard
    s.part([18, 12, 24, 13, 31, 10, 33, 14, 34, 23, 27, 19], HAIR, {
      light: [0.8, -0.5],
      gain: 0.8,
    });
  });
/** Long fingers; `grip` 0..2 tightens them. */
export const claw = (grip: number) =>
  sculpt(`claw${grip}`, 60, 30, (s) => {
    const L = { light: [0.2, -1] as const };
    s.part([0, 2, 18, 0, 34, 6, 34, 16, 18, 16, 0, 20], BLOOD, { ...L, folds: [0.25, 0.5, 0.1] });
    s.part([28, 5, 42, 5, 48, 10, 42, 16, 30, 15], ASH, { ...L });
    for (let i = 0; i < 4; i++) {
      const x = 34 + i * 5;
      s.part(
        [
          x,
          9,
          x + 5,
          8,
          x + 7 - grip,
          17,
          x + 4 - grip,
          25 - grip,
          x + 2 - grip,
          24 - grip,
          x + 3 - grip,
          17,
        ],
        ASH,
        { ...L, bias: -0.05 },
      );
      s.dot(x + 4, 13, '#f7f2e4').line(
        [x + 3 - grip, 24 - grip, x + 2 - grip * 2, 27 - grip],
        '#19162d',
      );
    }
    s.rect(40, 8, 3, 2, '#dcb266').dot(41, 7, '#ff3b30');
    s.outline();
  });

/* ───────────── The first knight to listen, helm closed ───────────── */
export const helm = () =>
  sculpt('helm', 130, 120, (s) => {
    const R = STEEL;
    const L = { light: [-0.8, -0.5] as const };
    // plume
    s.part([62, 12, 76, 2, 98, 4, 112, 18, 118, 44, 112, 66, 106, 44, 94, 26, 78, 18], BLUE, {
      ...L,
      folds: [0.35, 0.5, -0.4],
    });
    // shoulders and chest
    s.part([4, 120, 8, 96, 26, 84, 54, 80, 92, 82, 118, 92, 128, 120], R, { ...L, bias: -0.08 });
    s.part([2, 112, 6, 90, 20, 78, 40, 80, 46, 94, 34, 110, 14, 116], R, { ...L, gain: 1.2 });
    s.line([8, 98, 24, 90, 42, 92], '#04010b').line([8, 106, 22, 99, 40, 101], '#04010b');
    s.line([8, 97, 24, 89, 42, 91], '#eec967');
    // gorget
    s.part([38, 74, 40, 88, 62, 94, 86, 88, 90, 72], R, { ...L, bias: -0.15 });
    s.line([40, 84, 62, 90, 86, 84], '#a9794e');
    // skull of the helm
    s.part([36, 46, 38, 26, 52, 12, 70, 10, 88, 20, 96, 42, 94, 66, 82, 80, 58, 82, 42, 74], R, {
      ...L,
      gain: 1.15,
      rough: 0.05,
    });
    s.line([54, 12, 72, 10, 90, 24, 97, 46], '#fbe08f');
    // visor, pointed like a beak
    s.part([22, 50, 32, 40, 52, 36, 66, 40, 72, 56, 66, 72, 46, 78, 32, 70], R, {
      ...L,
      hard: true,
      bias: 0.05,
      gain: 1.1,
    });
    s.line([22, 50, 32, 40, 52, 36, 66, 40], '#fbe08f');
    s.line([66, 40, 72, 56, 66, 72, 46, 78], '#141325');
    // eye slit and breaths
    s.rect(30, 47, 32, 4, '#04010b').line([30, 51, 61, 51], '#93b4c4');
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) s.rect(36 + i * 5, 58 + j * 5, 2, 2, '#04010b');
    // hinge
    s.part([66, 50, 72, 46, 78, 51, 73, 57, 67, 56], GOLD, { ...L });
    s.outline();
  });

/* ───────────── Merlin ───────────── */
export const merlin = () =>
  sculpt('merlin', 150, 150, (s) => {
    const L = { light: [-0.8, -0.45] as const };
    const robe = { ...L, folds: [0.3, 0.42, 0.03] as const, bias: -0.1 };
    s.part([22, 150, 26, 112, 40, 92, 58, 84, 92, 84, 110, 92, 124, 112, 128, 150], BLUE, robe);
    // sleeves
    s.part([20, 150, 22, 116, 36, 96, 48, 100, 50, 122, 44, 150], BLUE, {
      ...L,
      folds: [0.25, 0.5, 0.2],
    });
    s.part([130, 150, 128, 114, 114, 96, 102, 100, 100, 122, 106, 150], BLUE, {
      ...L,
      folds: [0.25, 0.5, -0.2],
      bias: -0.12,
    });
    s.line([46, 92, 50, 120, 46, 149], '#a9794e').line([104, 92, 100, 120, 104, 149], '#6e463b');
    // long hair
    s.part([50, 56, 44, 76, 42, 104, 52, 98, 58, 72], PALE, {
      ...L,
      folds: [0.3, 0.8, 0.1],
      bias: -0.15,
    });
    s.part([100, 56, 106, 76, 108, 104, 98, 98, 92, 72], PALE, {
      ...L,
      folds: [0.3, 0.8, 0.1],
      bias: -0.35,
    });
    // face
    s.part([56, 48, 55, 62, 60, 74, 75, 82, 90, 74, 95, 62, 94, 48], SKIN, {
      ...L,
      bias: 0.02,
      rough: 0.04,
    });
    s.part([57, 54, 66, 53, 72, 57, 69, 63, 60, 62], ['#281b31', '#462c3a', '#6e463b'], L);
    s.part([93, 54, 84, 53, 78, 57, 81, 63, 90, 62], ['#281b31', '#462c3a', '#56383e'], L);
    // wrinkles
    s.line([58, 66, 63, 67, 66, 70], '#a9794e').line([92, 66, 87, 67, 84, 70], '#6e463b');
    s.line([66, 48, 75, 47, 84, 48], '#a9794e').line([64, 50, 74, 50, 86, 50], '#a9794e');
    // beard, then moustache, then nose on top
    s.part(
      [
        55, 66, 52, 82, 50, 104, 56, 124, 66, 140, 76, 149, 84, 138, 94, 122, 100, 102, 98, 82, 95,
        66, 86, 76, 75, 74, 64, 76,
      ],
      PALE,
      { ...L, folds: [0.24, 0.62, 0.06], gain: 0.85, bias: 0.04 },
    );
    s.line([70, 92, 68, 112, 72, 132], '#847f92')
      .line([80, 90, 84, 112, 78, 136], '#56506a')
      .line([62, 86, 59, 104, 64, 120], '#b3aeb2');
    s.part(
      [75, 70, 64, 70, 54, 78, 50, 88, 62, 82, 72, 78, 78, 78, 88, 82, 100, 88, 96, 78, 86, 70],
      PALE,
      { light: [-0.3, -1], folds: [0.15, 0.7, 0.5], bias: 0.1 },
    );
    s.line([71, 79, 79, 79], '#462c3a');
    s.part([72, 54, 78, 54, 81, 68, 78, 73, 72, 73, 69, 68], SKIN, { ...L, bias: 0.08 });
    s.dot(71, 72, '#462c3a').dot(79, 72, '#462c3a');
    // heavy brows
    s.part([54, 52, 60, 48, 70, 51, 74, 56, 66, 55, 58, 56, 52, 59], PALE, {
      light: [0, -1],
      bias: 0.12,
    });
    s.part([96, 52, 90, 48, 80, 51, 76, 56, 84, 55, 92, 56, 98, 59], PALE, { light: [0, -1] });
    // hat, bent by the years
    s.part(
      [
        54, 42, 58, 24, 66, 10, 80, 2, 98, 2, 110, 12, 114, 24, 104, 17, 94, 18, 95, 28, 97, 42, 76,
        46,
      ],
      BLUE,
      { ...L, folds: [0.16, 0.25, 0.5], gain: 1.1 },
    );
    s.part([34, 50, 44, 40, 60, 37, 90, 37, 106, 40, 116, 50, 100, 48, 75, 45, 50, 48], BLUE, {
      light: [0, -1],
      bias: 0.05,
    });
    s.line([54, 37, 66, 39, 84, 39, 96, 37], '#eec967').line(
      [54, 38, 66, 40, 84, 40, 96, 38],
      '#a9794e',
    );
    const star = (x: number, y: number) =>
      s
        .dot(x, y, '#fff6d2')
        .dot(x - 1, y, '#eec967')
        .dot(x + 1, y, '#eec967')
        .dot(x, y - 1, '#eec967')
        .dot(x, y + 1, '#eec967');
    star(68, 27);
    star(84, 14);
    star(83, 30);
    star(102, 9);
    star(32, 126);
    star(40, 108);
    star(116, 122);
    star(110, 140);
    star(36, 142);
    s.part([82, 19, 89, 20, 91, 26, 86, 25], GOLD, { ...L, bias: 0.2 });
    s.outline();
  });
export const staff = () =>
  sculpt('staff', 34, 150, (s) => {
    const L = { light: [-1, -0.2] as const };
    s.part([15, 30, 13, 60, 15, 100, 14, 150, 20, 150, 20, 100, 19, 60, 21, 32], STONE, {
      ...L,
      folds: [0.25, 0.4, 0.3],
      bias: 0.05,
    });
    // roots clutching the orb
    s.part([14, 34, 5, 26, 3, 14, 8, 4, 7, 14, 10, 23, 18, 30], STONE, { ...L, bias: 0.1 });
    s.part([20, 34, 29, 26, 31, 14, 26, 4, 27, 14, 24, 23, 16, 30], STONE, L);
    s.outline();
    s.part([17, 7, 24, 12, 24, 20, 17, 25, 10, 20, 10, 12], BLUE, { ...L, bias: 0.25 });
    s.rect(13, 11, 3, 2, '#dff4fb');
  });
export const fist = () =>
  sculpt('fist', 30, 30, (s) => {
    const skin = SKIN;
    s.part([2, 30, 4, 18, 12, 14, 24, 16, 28, 30], BLUE, {
      folds: [0.2, 0.5, 0.2],
    });
    s.part([6, 18, 5, 6, 12, 2, 22, 3, 25, 10, 22, 19, 12, 20], skin, {});
    s.line([8, 7, 23, 7], skin[1]!).line([8, 11, 24, 11], skin[1]!).line([8, 15, 23, 15], skin[1]!);
    s.outline();
  });

/* ───────────── Morgana, as the crystal shows her ───────────── */
export const morgana = () =>
  sculpt('morgana', 80, 84, (s) => {
    const L = { light: [-0.7, -0.6] as const };
    const HAIR2: Ramp = ['#04010b', '#150d26', '#26173f', '#412562', '#653a94'];
    s.part([10, 84, 8, 50, 14, 26, 26, 10, 42, 6, 58, 12, 68, 28, 72, 52, 72, 84], HAIR2, {
      ...L,
      folds: [0.35, 0.5, 0.06],
    });
    s.part([12, 84, 20, 74, 34, 70, 50, 70, 62, 74, 70, 84], VIOLET, {
      ...L,
      bias: -0.15,
      folds: [0.2, 0.6, 0],
    });
    s.part([35, 56, 34, 74, 41, 80, 48, 74, 47, 56], ['#412562', '#56506a', '#847f92', '#b3aeb2'], {
      ...L,
      bias: -0.1,
    });
    s.part([25, 30, 25, 46, 30, 57, 38, 64, 44, 64, 51, 57, 56, 46, 55, 28, 40, 20], PALE, {
      ...L,
      gain: 0.6,
      bias: 0.16,
      rough: 0.03,
    });
    s.line([34, 62, 41, 66, 48, 62], '#56506a');
    // hair parted over the brow
    s.part([40, 14, 28, 18, 22, 32, 22, 54, 27, 40, 32, 28, 41, 22], HAIR2, {
      ...L,
      folds: [0.3, 0.6, 0.3],
    });
    s.part([40, 14, 53, 18, 59, 32, 59, 54, 54, 40, 49, 28, 41, 22], HAIR2, {
      ...L,
      folds: [0.3, 0.6, 0.3],
    });
    // long eyes, painted lids
    s.line([29, 38, 32, 36, 37, 38], '#412562').line([44, 38, 49, 36, 52, 38], '#412562');
    s.rect(31, 38, 5, 2, '#f7f2e4')
      .rect(45, 38, 5, 2, '#f7f2e4')
      .rect(33, 38, 2, 2, '#9557cf')
      .rect(47, 38, 2, 2, '#9557cf');
    s.line([28, 34, 32, 32, 37, 34], '#150d26')
      .line([44, 34, 49, 32, 53, 34], '#150d26')
      .line([28, 39, 26, 37], '#150d26')
      .line([52, 39, 54, 37], '#150d26');
    s.line([42, 40, 42, 47, 44, 49], '#847f92')
      .line([39, 50, 42, 51, 44, 50], '#56506a')
      .line([29, 50, 33, 57], '#b3aeb2')
      .line([53, 48, 49, 57], '#56506a');
    s.line([36, 55, 39, 54, 41, 55, 43, 54, 46, 55], '#7f1d2d')
      .line([37, 56, 41, 57, 45, 56], '#b32f35')
      .line([46, 55, 48, 53], '#7f1d2d');
    // crescent crown
    s.line([24, 27, 32, 22, 41, 20, 49, 22, 57, 27], '#eec967');
    s.part([33, 6, 31, 14, 36, 20, 45, 20, 50, 14, 48, 6, 46, 13, 41, 16, 35, 13], GOLD, {
      ...L,
      bias: 0.15,
    });
    s.rect(40, 18, 2, 3, '#c77dff');
    s.outline();
  });

/* ───────────── Hooded players ───────────── */
const CLOAKS: readonly Ramp[] = [
  ['#07040f', '#172046', '#22366b', '#335795', '#4f86c4'],
  ['#07040f', '#2b0b1a', '#4f1224', '#7f1d2d', '#b32f35'],
  ['#07040f', '#26173f', '#412562', '#653a94', '#9557cf'],
  ['#07040f', '#462c3a', '#6e463b', '#a9794e', '#cb9b54'],
  ['#07040f', '#281b31', '#3b2b45', '#4f4a64', '#847f92'],
  ['#07040f', '#281b31', '#5c3937', '#875b40', '#be9668'],
];
/** `side` is where the candle is, seen from this player: -1 left, 1 right. */
export const hooded = (i: number, side: -1 | 1) =>
  sculpt(`hood${i}${side}`, 64, 92, (s) => {
    const ramp = CLOAKS[i % CLOAKS.length]!;
    const L = { light: [side * 0.8, 0.45] as const };
    s.part([2, 92, 4, 66, 16, 52, 32, 48, 48, 52, 60, 66, 62, 92], ramp, {
      ...L,
      folds: [0.28, 0.45, 0.05],
      bias: -0.08,
    });
    s.part([12, 54, 11, 30, 18, 12, 31, 2, 46, 11, 53, 30, 52, 54, 42, 62, 32, 65, 22, 62], ramp, {
      ...L,
      folds: [0.18, 0.3, 0.35],
    });
    s.part(
      [19, 46, 19, 30, 25, 18, 32, 14, 40, 18, 45, 30, 45, 46, 39, 55, 32, 58, 25, 55],
      NIGHT,
      { ...L, bias: -0.3 },
    );
    // clasp
    s.part([28, 60, 32, 57, 36, 60, 35, 66, 29, 66], GOLD, L);
    // the candle catches nose, cheek and chin, barely
    s.line([32 + side * 2, 40, 32 + side * 3, 45, 32 + side, 46], '#462c3a');
    s.line([32 + side * 9, 42, 32 + side * 8, 49, 32 + side * 4, 54], '#56383e');
    s.outline();
  });

/* ───────────── Small things ───────────── */
const KEY = {
  k: '#04010b',
  d: '#19162d',
  m: '#32223c',
  l: '#56506a',
  r: '#ff3b30',
  y: '#eec967',
  b: '#6e463b',
  p: '#a04a52',
};
const RAVEN = [
  '.....kkk....',
  '....kdddk...',
  '....kdrdkyy.',
  '....kddddk..',
  '...kddmdk...',
  '..kdmmddk...',
  '.kdmmdddk...',
  'kdmddddk....',
  'kddkddk.....',
  '.kk.y.y.....',
];
const RAT = [
  '..........kk..',
  '.........kblk.',
  '...kkkkkkbbbk.',
  '..kbbbbbbbbrbk',
  '.kbbbbbbbbbbk.',
  'pkbbkbbbkbbk..',
  'p.kk.kkk.kk...',
  '.ppp..........',
];
export const raven = (red: boolean) =>
  sculpt(`raven${red}`, 12, 10, (s) =>
    s.stamp(0, 0, RAVEN, { ...KEY, r: red ? '#ff3b30' : '#eec967' }),
  );
export const rat = (red: boolean) =>
  sculpt(`rat${red}`, 14, 8, (s) => s.stamp(0, 0, RAT, { ...KEY, r: red ? '#ff3b30' : '#04010b' }));
export const goblet = () =>
  sculpt('goblet', 11, 14, (s) => {
    s.part([1, 1, 10, 1, 9, 7, 6, 9, 5, 9, 2, 7], GOLD, { hard: true, bias: 0.1 });
    s.rect(5, 9, 1, 3, '#a9794e').rect(3, 12, 5, 1, '#eec967').rect(2, 2, 7, 1, '#7f1d2d');
    s.outline();
  });
export const dagger = () =>
  sculpt('dagger', 96, 24, (s) => {
    s.part([2, 12, 16, 8, 62, 7, 62, 17, 16, 15], STEEL, {
      hard: true,
      light: [0, -1],
      bias: 0.12,
    });
    s.line([6, 12, 60, 12], '#4f4a64').line([3, 11, 16, 8, 61, 7], '#f7f2e4');
    s.part([61, 1, 65, 0, 67, 12, 65, 23, 61, 22, 63, 12], GOLD, { hard: true, light: [0, -1] });
    s.part([66, 9, 88, 9, 88, 15, 66, 15], BLOOD, {
      hard: true,
      light: [0, -1],
      folds: [0.4, 1.2, 1],
    });
    s.part([86, 7, 93, 9, 93, 15, 86, 17], GOLD, { light: [0, -1] });
    s.outline();
  });
export const shield = () =>
  sculpt('shield', 40, 46, (s) => {
    s.part([2, 4, 20, 1, 38, 4, 37, 24, 31, 36, 20, 45, 9, 36, 3, 24], STONE, {
      hard: true,
      gain: 1.2,
      bias: 0.05,
    });
    s.part([6, 8, 20, 5, 34, 8, 33, 23, 28, 33, 20, 40, 12, 33, 7, 23], ROCK, {
      hard: true,
      gain: 0.8,
      bias: 0.05,
    });
    const ink = '#a9794e';
    s.rect(19, 10, 3, 24, ink).rect(14, 27, 13, 2, ink).rect(18, 34, 5, 2, ink).dot(20, 9, ink);
    s.rect(6, 6, 2, 2, ink).rect(33, 6, 2, 2, ink).rect(20, 42, 2, 2, ink);
    s.outline();
  });
/** A mirrored copy, so one figure can sit on either side. */
export function flip(key: string, src: HTMLCanvasElement): HTMLCanvasElement {
  return once(`flip${key}`, src.width, src.height, (c: Ctx) => {
    c.translate(src.width, 0);
    c.scale(-1, 1);
    c.drawImage(src, 0, 0);
  });
}
