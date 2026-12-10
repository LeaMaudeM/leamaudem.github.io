import { pointer, finePointer, reducedMotion } from "./pointer.js";

// A little plane that flies after the cursor. Planes can't hover, so when it reaches
// the cursor it banks into a holding pattern around it. Wingtips leave contrails.

const MAX_TURN = 0.065; // radians per frame (at 60 fps)
const MIN_SPEED = 3;
const MAX_SPEED = 11;
const TRAIL_LIFE = 1100; // ms
const SIZE = 1.7; // make the plane bigger or smaller here

export function initPlane(canvas, toggle) {
  if (!canvas || reducedMotion) {
    toggle?.setAttribute("hidden", "");
    return;
  }
  const ctx = canvas.getContext("2d");
  let accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#9db4ff";
  addEventListener("accentchange", (e) => (accent = e.detail));

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener("resize", resize);

  // takes off from the bottom-left corner
  const plane = { x: -40, y: innerHeight * 0.85, heading: -0.5, speed: 6, bank: 0 };
  const trails = [[], []]; // left & right wingtip
  let last = performance.now();

  function target(now) {
    const following = finePointer ? pointer.hasMoved : now - pointer.lastMove < 2500;
    if (following) return { x: pointer.x, y: pointer.y };
    // no cursor (phones, or before the mouse moves): cruise a lazy figure-eight
    const s = now * 0.00028;
    return { x: innerWidth * (0.5 + 0.34 * Math.sin(s)), y: innerHeight * (0.55 + 0.22 * Math.sin(s * 2)) };
  }

  function update(now) {
    const k = Math.min(3, (now - last) / 16.67); // frame-rate independent
    last = now;
    const t = target(now);
    const dx = t.x - plane.x;
    const dy = t.y - plane.y;
    const dist = Math.hypot(dx, dy);

    let diff = Math.atan2(dy, dx) - plane.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to [-π, π]
    const turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, diff * 0.09)) * k;
    plane.heading += turn;

    const wantSpeed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, dist * 0.045));
    plane.speed += (wantSpeed - plane.speed) * 0.05 * k;
    plane.x += Math.cos(plane.heading) * plane.speed * k;
    plane.y += Math.sin(plane.heading) * plane.speed * k;

    plane.bank += (turn / (MAX_TURN * k || 1) - plane.bank) * 0.1 * k;

    // wingtip positions → contrails
    const span = 13 * SIZE * (1 - Math.abs(plane.bank) * 0.35);
    const nx = -Math.sin(plane.heading);
    const ny = Math.cos(plane.heading);
    const bx = plane.x - Math.cos(plane.heading) * 6 * SIZE;
    const by = plane.y - Math.sin(plane.heading) * 6 * SIZE;
    trails[0].push({ x: bx + nx * span, y: by + ny * span, t: now });
    trails[1].push({ x: bx - nx * span, y: by - ny * span, t: now });
    for (const tr of trails) while (tr.length && now - tr[0].t > TRAIL_LIFE) tr.shift();
  }

  function drawTrails(now) {
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    for (const tr of trails) {
      for (let i = 1; i < tr.length; i++) {
        const age = (now - tr[i].t) / TRAIL_LIFE;
        ctx.globalAlpha = (1 - age) * 0.55;
        ctx.beginPath();
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
        ctx.lineTo(tr[i].x, tr[i].y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // top-down plane outline, nose pointing +x (upper half, mirrored for the lower half)
  const HALF = [
    [18, 0], [15, -1.8], [8, -2.6], [2, -3], [-5, -17], [-9.5, -17], [-5.5, -3],
    [-13, -2.2], [-17, -7.5], [-20, -7.5], [-18.5, -1.6], [-20.5, 0],
  ];
  const OUTLINE = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, y]) => [x, -y])];

  function drawPlane() {
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.rotate(plane.heading);
    ctx.scale(SIZE, SIZE * (1 - Math.abs(plane.bank) * 0.35)); // wings look shorter when banking

    ctx.beginPath();
    OUTLINE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.3 / SIZE;
    ctx.lineJoin = "round";
    ctx.stroke();

    // cockpit + engines
    ctx.beginPath();
    ctx.ellipse(11, 0, 3, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-1, -8, 3, 1.2, 0.08, 0, Math.PI * 2);
    ctx.ellipse(-1, 8, 3, 1.2, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function draw(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 6;
    drawTrails(now);
    drawPlane();
  }

  // on/off switch (remembered in this browser)
  let enabled = true;
  try {
    enabled = localStorage.getItem("plane") !== "off";
  } catch (e) {}
  let raf = 0;

  function loop(now) {
    update(now);
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function setEnabled(on) {
    enabled = on;
    toggle?.setAttribute("aria-pressed", String(on));
    if (toggle) toggle.querySelector("[data-state]").textContent = on ? "on" : "off";
    try {
      localStorage.setItem("plane", on ? "on" : "off");
    } catch (e) {}
    cancelAnimationFrame(raf);
    if (on) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      trails[0].length = trails[1].length = 0;
    }
  }

  toggle?.addEventListener("click", () => setEnabled(!enabled));
  setEnabled(enabled);
}
