import { ZONES } from "../data/zones.js";
import { finePointer, reducedMotion } from "./pointer.js";

// Background word changes depending on which vertical slice of the screen the cursor is in.
// Calm by design: the cursor has to rest in a zone for a moment before it switches,
// there's a minimum gap between switches, and words cross-fade slowly (no flicker).
const DWELL = 450; // ms the cursor must stay in a new zone
const MIN_GAP = 1200; // ms minimum between two changes

export function initZones() {
  const root = document.documentElement;
  const layers = [...document.querySelectorAll(".bg-word span")];
  const wrap = document.querySelector(".bg-word");
  const caption = document.getElementById("zone-caption");
  const index = document.getElementById("zone-index");
  const ticks = [...document.querySelectorAll(".zone-tick")];
  const coords = document.getElementById("coords");

  let current = 0;
  let front = 0; // which layer is visible
  let lastChange = 0;
  let pending = -1;
  let timer = 0;

  function setZone(i) {
    if (i === current) return;
    current = i;
    lastChange = performance.now();
    const z = ZONES[i];

    root.style.setProperty("--accent", z.color);
    const out = layers[front];
    front = 1 - front;
    const inn = layers[front];
    inn.textContent = z.word;
    out.classList.remove("is-in");
    inn.classList.add("is-in");

    caption.textContent = z.caption;
    index.textContent = `${String(i + 1).padStart(2, "0")}/${String(ZONES.length).padStart(2, "0")}`;
    ticks.forEach((t, j) => t.classList.toggle("is-active", j === i));
    dispatchEvent(new CustomEvent("accentchange", { detail: z.color }));
  }

  function request(i) {
    if (i === current) {
      pending = -1;
      clearTimeout(timer);
      return;
    }
    if (i === pending) return;
    pending = i;
    clearTimeout(timer);
    const wait = Math.max(DWELL, MIN_GAP - (performance.now() - lastChange));
    timer = setTimeout(() => {
      if (pending === i) setZone(i);
      pending = -1;
    }, wait);
  }

  if (finePointer) {
    addEventListener(
      "pointermove",
      (e) => {
        request(Math.min(ZONES.length - 1, Math.floor((e.clientX / innerWidth) * ZONES.length)));
        if (!reducedMotion) {
          const px = (0.5 - e.clientX / innerWidth) * 30;
          const py = (0.5 - e.clientY / innerHeight) * 18;
          wrap.style.translate = `${px}px ${py}px`;
        }
        if (coords) {
          const x = String(Math.round(e.clientX)).padStart(4, "0");
          const y = String(Math.round(e.clientY)).padStart(4, "0");
          coords.textContent = `X ${x} · Y ${y}`;
        }
      },
      { passive: true }
    );
  } else {
    // Phones/tablets: tap a tick to switch, and slowly auto-cycle otherwise
    ticks.forEach((t, j) => t.addEventListener("click", () => setZone(j)));
    if (!reducedMotion) setInterval(() => setZone((current + 1) % ZONES.length), 6000);
  }
}

// Live local clock in the HUD
export function initClock() {
  const el = document.getElementById("clock");
  if (!el) return;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Toronto",
  });
  const tick = () => (el.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 10_000);
}
