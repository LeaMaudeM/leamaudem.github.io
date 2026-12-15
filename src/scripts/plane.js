import { pointer, finePointer, reducedMotion } from "./pointer.js";

// A small plane that glides after the cursor and settles beside it, nose pointing at it,
// with a slow gentle bob. Movement uses a critically damped spring ("smooth damp", like
// Unity's Vector3.SmoothDamp) so it never jerks, overshoots or stutters, at any frame rate.

const SIZE = 0.95; // make the plane bigger or smaller here
const OFFSET = { x: -46, y: 30 }; // where it parks relative to the cursor
const SMOOTH_TIME = 0.45; // seconds to (roughly) catch up; higher = lazier and smoother
const MAX_SPEED = 900; // px per second
const TURN_SMOOTH = 5; // how quickly the nose turns (per second)
const TRAIL_LIFE = 900; // ms

// Unity-style SmoothDamp for one axis. vel is { v } and is updated in place.
function smoothDamp(current, target, vel, smoothTime, dt) {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let change = current - target;
  const maxChange = MAX_SPEED * smoothTime;
  change = Math.max(-maxChange, Math.min(maxChange, change));
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * exp;
  return current - change + (change + temp) * exp;
}

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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

  // glides in from the bottom-left corner
  const plane = { x: -30, y: innerHeight * 0.8, heading: -0.4, bank: 0, cruise: 1 };
  const vx = { v: 0 };
  const vy = { v: 0 };
  const trails = [[], []];
  let last = performance.now();

  function target(now) {
    const following = finePointer ? pointer.hasMoved : now - pointer.lastMove < 2500;
    if (following) return { x: pointer.x + OFFSET.x, y: pointer.y + OFFSET.y, look: pointer };
    // no cursor (phones, or before the mouse moves): drift along a slow, wide path
    const s = now * 0.00018;
    return { x: innerWidth * (0.5 + 0.32 * Math.sin(s)), y: innerHeight * (0.5 + 0.18 * Math.sin(s * 2)), look: null };
  }

  function update(now) {
    const dt = Math.min(0.05, (now - last) / 1000); // seconds, capped so tab-switches don't jump
    last = now;
    if (dt <= 0) return;
    const t = target(now);

    plane.x = smoothDamp(plane.x, t.x, vx, SMOOTH_TIME, dt);
    plane.y = smoothDamp(plane.y, t.y, vy, SMOOTH_TIME, dt);
    const speed = Math.hypot(vx.v, vy.v); // px per second

    // "cruise" blends smoothly from 0 (parked, facing the cursor) to 1 (flying along its path)
    plane.cruise = t.look ? smoothstep(25, 160, speed) : 1;

    // blend the two directions as vectors (no sudden flips)
    let dx = 0;
    let dy = 0;
    if (speed > 0.01) {
      dx += (vx.v / speed) * plane.cruise;
      dy += (vy.v / speed) * plane.cruise;
    }
    if (t.look) {
      const lx = t.look.x - plane.x;
      const ly = t.look.y - plane.y;
      const ld = Math.hypot(lx, ly) || 1;
      dx += (lx / ld) * (1 - plane.cruise);
      dy += (ly / ld) * (1 - plane.cruise);
    }
    if (dx || dy) {
      let diff = Math.atan2(dy, dx) - plane.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const turn = diff * (1 - Math.exp(-TURN_SMOOTH * dt));
      plane.heading += turn;
      const bankTarget = Math.max(-1, Math.min(1, (turn / dt) * 0.5));
      plane.bank += (bankTarget - plane.bank) * (1 - Math.exp(-4 * dt));
    }

    // contrails fade in/out with speed instead of switching on/off
    const span = 13 * SIZE;
    const nx = -Math.sin(plane.heading);
    const ny = Math.cos(plane.heading);
    const bx = plane.x - Math.cos(plane.heading) * 6 * SIZE;
    const by = plane.y - Math.sin(plane.heading) * 6 * SIZE;
    const strength = smoothstep(60, 300, speed);
    if (strength > 0.01) {
      trails[0].push({ x: bx + nx * span, y: by + ny * span, t: now, s: strength });
      trails[1].push({ x: bx - nx * span, y: by - ny * span, t: now, s: strength });
    }
    for (const tr of trails) while (tr.length && now - tr[0].t > TRAIL_LIFE) tr.shift();
  }

  function drawTrails(now) {
    ctx.lineWidth = 1;
    ctx.lineCap = "round";
    for (const tr of trails) {
      for (let i = 1; i < tr.length; i++) {
        ctx.globalAlpha = (1 - (now - tr[i].t) / TRAIL_LIFE) * 0.4 * tr[i].s;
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

  function drawPlane(now) {
    const bob = Math.sin(now * 0.0015) * 1.5 * (1 - plane.cruise); // only bobs when parked
    ctx.save();
    ctx.translate(plane.x, plane.y + bob);
    ctx.rotate(plane.heading);
    ctx.scale(SIZE, SIZE * (1 - Math.abs(plane.bank) * 0.3)); // wings look shorter when banking

    ctx.beginPath();
    OUTLINE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.3 / SIZE;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(11, 0, 3, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 5;
    drawTrails(now);
    drawPlane(now);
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
