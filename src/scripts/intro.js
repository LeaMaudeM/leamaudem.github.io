import { reducedMotion } from "./pointer.js";

// Welcome screen: greetings cycle while a counter runs to 100, then the curtain lifts.
// Plays once per browser session.
export function runIntro() {
  return new Promise((resolve) => {
    const root = document.documentElement;
    const intro = document.getElementById("intro");

    let seen = root.classList.contains("skip-intro");
    try {
      sessionStorage.setItem("intro-seen", "1");
    } catch (e) {}

    if (!intro || seen || reducedMotion) {
      intro?.remove();
      root.classList.add("is-ready");
      resolve();
      return;
    }

    const hello = document.getElementById("intro-hello");
    const count = document.getElementById("intro-count");
    const words = ["Bonjour", "Hello", "Salut", "Hey there"];
    const duration = 2400;
    const start = performance.now();

    function frame(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      count.textContent = String(Math.round(eased * 100)).padStart(3, "0");
      hello.textContent = words[Math.min(words.length - 1, Math.floor(p * words.length))];

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        intro.classList.add("is-leaving");
        root.classList.add("is-ready");
        setTimeout(() => {
          intro.remove();
          resolve();
        }, 900);
      }
    }
    requestAnimationFrame(frame);
  });
}
