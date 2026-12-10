import { pointer, finePointer } from "./pointer.js";

// Custom cursor (dot + lagging ring) and magnetic buttons.
export function initCursor() {
  if (!finePointer) return;

  const root = document.documentElement;
  const dot = document.querySelector(".cursor-dot");
  const ring = document.querySelector(".cursor-ring");
  root.classList.add("has-custom-cursor");

  let rx = pointer.x;
  let ry = pointer.y;

  function frame() {
    rx += (pointer.x - rx) * 0.18;
    ry += (pointer.y - ry) * 0.18;
    dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Grow the ring over anything clickable
  document.addEventListener("pointerover", (e) => {
    const hit = e.target.closest("a, button, [data-hover]");
    root.classList.toggle("cursor-hover", !!hit);
  });
  addEventListener("pointerdown", () => root.classList.add("cursor-down"));
  addEventListener("pointerup", () => root.classList.remove("cursor-down"));

  // Hide when the mouse leaves the window
  document.addEventListener("mouseout", (e) => {
    if (!e.relatedTarget) root.classList.add("cursor-away");
  });
  document.addEventListener("mouseover", () => root.classList.remove("cursor-away"));

  // Magnetic elements: they lean toward the cursor
  document.querySelectorAll("[data-magnetic]").forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.35;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const mx = e.clientX - (r.left + r.width / 2);
      const my = e.clientY - (r.top + r.height / 2);
      el.style.translate = `${mx * strength}px ${my * strength}px`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.translate = "";
    });
  });
}
