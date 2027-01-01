/** 8-bit feel: animations advance in discrete steps instead of smooth easing. */
export const steps =
  (n: number) =>
  (t: number): number =>
    Math.min(1, Math.ceil(t * n) / n);

export const screenTransition = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -16 },
  transition: { duration: 0.24, ease: steps(4) },
};
