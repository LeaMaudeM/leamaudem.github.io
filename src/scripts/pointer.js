// Shared pointer state that every effect reads from.
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = matchMedia("(pointer: fine)").matches; // mouse / trackpad

export const pointer = {
  x: innerWidth / 2,
  y: innerHeight / 2,
  hasMoved: false,
  lastMove: 0,
};

addEventListener(
  "pointermove",
  (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.hasMoved = true;
    pointer.lastMove = performance.now();
  },
  { passive: true }
);
