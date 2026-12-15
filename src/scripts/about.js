import { reducedMotion } from "./pointer.js";

// About section: fade things in as they scroll into view, light up the statement
// word by word with scroll, a soft spotlight on cards, and tidy up the fixed header/HUD.
export function initAbout() {
  const root = document.documentElement;

  // 1. Reveal on scroll
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // 2. Statement words light up one by one as you scroll through it
  const statement = document.querySelector(".statement");
  const words = statement ? [...statement.querySelectorAll(".w")] : [];

  // 3. Header gets a backdrop once you scroll; HUD fades out over the About section
  const about = document.getElementById("about");

  function onScroll() {
    const vh = innerHeight;
    root.classList.toggle("is-scrolled", scrollY > 40);
    if (about) root.classList.toggle("in-about", about.getBoundingClientRect().top < vh * 0.6);

    if (words.length) {
      if (reducedMotion) {
        words.forEach((w) => w.classList.add("lit"));
        return;
      }
      const r = statement.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.45)));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("lit", i < lit));
    }
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // 4. Tabs (Overview / Skills / Hackathons): click, arrow keys, and #links like /#skills
  initTabs();

  // 5. Spotlight that follows the cursor inside cards
  document.querySelectorAll("[data-spotlight]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
}

function initTabs() {
  const list = document.querySelector('.tabs[role="tablist"]');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const indicator = list.querySelector(".tab-indicator");

  function moveIndicator(tab) {
    indicator.style.setProperty("--x", `${tab.offsetLeft}px`);
    indicator.style.setProperty("--w", `${tab.offsetWidth}px`);
  }

  function select(tab, { focus = false, animate = true } = {}) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (!panel) continue;
      if (on && panel.hidden) {
        panel.hidden = false;
        if (animate) {
          panel.classList.remove("is-entering");
          void panel.offsetWidth; // restart the animation
          panel.classList.add("is-entering");
        }
      } else if (!on) {
        panel.hidden = true;
      }
    }
    moveIndicator(tab);
    if (focus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (e) => {
      let next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === "Home") next = tabs[0];
      if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) {
        e.preventDefault();
        select(next, { focus: true });
      }
    });
  });

  // links like leamaudem.github.io/#skills open that tab
  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    const tab = tabs.find((t) => t.getAttribute("aria-controls") === id);
    if (tab) {
      select(tab, { animate: false });
      document.getElementById("about")?.scrollIntoView();
    }
  }
  addEventListener("hashchange", fromHash);

  select(tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0], { animate: false });
  fromHash();
  addEventListener("resize", () => moveIndicator(tabs.find((t) => t.tabIndex === 0)));
  document.fonts?.ready.then(() => moveIndicator(tabs.find((t) => t.tabIndex === 0)));
}
