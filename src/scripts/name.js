import { pointer, finePointer, reducedMotion } from "./pointer.js";

// Letters of the name (and the "Say hi." heading) swell (heavier + narrower + lifted) as the cursor gets close.
export function initName() {
  if (!finePointer || reducedMotion) return;

  const letters = [...document.querySelectorAll(".name .char, [data-proximity] .char")];
  const RADIUS = 260;
  let lastX = -1;
  let lastY = -1;

  function frame() {
    if (pointer.hasMoved && (pointer.x !== lastX || pointer.y !== lastY)) {
      lastX = pointer.x;
      lastY = pointer.y;

      // read all positions first, then write (avoids layout thrashing)
      const rects = letters.map((el) => el.getBoundingClientRect());
      rects.forEach((r, i) => {
        const d = Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2));
        let f = Math.max(0, 1 - d / RADIUS);
        f = f * f * (3 - 2 * f); // smoothstep
        const el = letters[i];
        el.style.fontVariationSettings = `"wght" ${Math.round(320 + f * 480)}, "wdth" ${Math.round(100 - f * 20)}, "opsz" 96`;
        el.style.translate = `0 ${(-f * 0.08).toFixed(3)}em`;
        el.style.color = f > 0.55 ? "var(--accent)" : "";
      });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
