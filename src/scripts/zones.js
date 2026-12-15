import { ZONES } from "../data/zones.js";
import { finePointer, reducedMotion } from "./pointer.js";

// The giant background word changes depending on which vertical slice of the screen the cursor
// rests in. Changes are slow (the cursor must settle, and there's a long gap between changes),
// and each letter rolls vertically to the new one, like an odometer. No flicker.
const DWELL = 700; // ms the cursor must stay in a new zone
const MIN_GAP = 2500; // ms minimum between two changes
const ROLL = 1300; // ms each letter takes to roll
const STAGGER = 110; // ms delay between letters
const EASE = "cubic-bezier(0.65, 0, 0.25, 1)";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function initZones() {
  const root = document.documentElement;
  const wrap = document.querySelector(".bg-word");
  const wordEl = document.getElementById("bg-word");
  const measureEl = document.getElementById("bg-measure");
  const caption = document.getElementById("zone-caption");
  const index = document.getElementById("zone-index");
  const ticks = [...document.querySelectorAll(".zone-tick")];
  const coords = document.getElementById("coords");

  let current = 0;
  let lastChange = 0;
  let pending = -1;
  let timer = 0;
  let rollId = 0;

  const measure = (ch) => {
    if (!ch) return 0;
    measureEl.textContent = ch;
    return measureEl.getBoundingClientRect().width;
  };

  function reel(chars) {
    const r = document.createElement("span");
    r.className = "reel";
    const strip = document.createElement("span");
    strip.className = "strip";
    for (const c of chars) {
      const s = document.createElement("span");
      s.textContent = c || " ";
      strip.append(s);
    }
    r.append(strip);
    return r;
  }

  function renderStatic(word) {
    wordEl.replaceChildren(...[...word].map((c) => reel([c])));
  }

  function roll(from, to) {
    const id = ++rollId;
    if (reducedMotion) return renderStatic(to);

    const a = [...from];
    const b = [...to];
    const n = Math.max(a.length, b.length);
    const reels = [];

    for (let i = 0; i < n; i++) {
      const seq = [a[i] || ""];
      const extra = 2 + i; // later letters travel a bit further
      for (let k = 0; k < extra; k++) seq.push(ALPHABET[(Math.random() * ALPHABET.length) | 0]);
      seq.push(b[i] || "");
      const r = reel(seq);
      r.style.width = `${measure(a[i])}px`;
      reels.push({ r, seq, endW: measure(b[i]) });
    }

    wordEl.replaceChildren(...reels.map((x) => x.r));
    void wordEl.offsetWidth; // commit start state before animating

    reels.forEach(({ r, seq, endW }, i) => {
      const delay = i * STAGGER;
      const strip = r.firstChild;
      r.style.transition = `width ${ROLL}ms ${EASE} ${delay}ms`;
      strip.style.transition = `transform ${ROLL}ms ${EASE} ${delay}ms`;
      r.style.width = `${endW}px`;
      strip.style.transform = `translateY(${-(seq.length - 1)}em)`;
    });

    setTimeout(() => {
      if (id === rollId) renderStatic(to);
    }, ROLL + n * STAGGER + 80);
  }

  function setZone(i) {
    if (i === current) return;
    const prev = ZONES[current].word;
    current = i;
    lastChange = performance.now();
    const z = ZONES[i];

    root.style.setProperty("--accent", z.color);
    roll(prev, z.word);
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
          const px = (0.5 - e.clientX / innerWidth) * 24;
          const py = (0.5 - e.clientY / innerHeight) * 14;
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
    if (!reducedMotion) setInterval(() => setZone((current + 1) % ZONES.length), 7000);
  }
}

// Live local clock in the HUD
export function initClock() {
  const els = document.querySelectorAll("[data-clock]");
  if (!els.length) return;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Toronto",
  });
  const tick = () => els.forEach((el) => (el.textContent = fmt.format(new Date())));
  tick();
  setInterval(tick, 10_000);
}
