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

  // 4. Spotlight that follows the cursor inside cards
  document.querySelectorAll("[data-spotlight]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
}
