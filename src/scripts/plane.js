import { pointer, finePointer, reducedMotion } from "./pointer.js";

// A small plane that follows the cursor like a real plane: it always flies nose-first,
// turns around in smooth arcs (never backwards), slows down as it arrives, and parks a
// short distance from the cursor, already facing it. If the cursor comes to it, it just turns to look.

const SIZE = 0.95; // make the plane bigger or smaller here
const PARK_R = 80; // how far from the cursor it stops (px)
const MAX_SPEED = 520; // px per second
const ARRIVE = 3.2; // how quickly it slows down near its spot (higher = brakes later)
const MAX_TURN = 4.2; // fastest turn, radians per second
const TURN_GAIN = 6; // how eagerly it turns toward where it wants to go
const ACCEL = 5; // how quickly speed changes
const PARK_IN = 4; // px: fully parked below this distance from its spot
const PARK_OUT = 35; // px: fully "flying" above this distance
const SETTLE = 4; // gentle glide into the exact spot when parked
const TRAIL_LIFE = 900; // ms

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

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
  const plane = { x: -30, y: innerHeight * 0.8, heading: -0.4, speed: 0, bank: 0, fly: 1 };
  const trails = [[], []];
  let last = performance.now();

  // where the plane wants to be, and what it should look at
  function goal(now) {
    const following = finePointer ? pointer.hasMoved : now - pointer.lastMove < 2500;
    if (!following) {
      // no cursor (phones, or before the mouse moves): cruise along a slow, wide path
      const s = now * 0.00018;
      return { x: innerWidth * (0.5 + 0.32 * Math.sin(s)), y: innerHeight * (0.5 + 0.18 * Math.sin(s * 2)), look: null };
    }
    // the nearest point on a circle around the cursor, so it arrives already facing it
    const dx = plane.x - pointer.x;
    const dy = plane.y - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d <= PARK_R + 1) return { x: plane.x, y: plane.y, look: pointer }; // close enough: stay put
    return { x: pointer.x + (dx / d) * PARK_R, y: pointer.y + (dy / d) * PARK_R, look: pointer };
  }

  function update(now) {
    const dt = Math.min(0.05, (now - last) / 1000); // seconds, capped so tab-switches don't jump
    last = now;
    if (dt <= 0) return;
    const t = goal(now);

    const dx = t.x - plane.x;
    const dy = t.y - plane.y;
    const dist = Math.hypot(dx, dy);
    plane.fly = smoothstep(PARK_IN, PARK_OUT, dist); // 1 = flying to its spot, 0 = parked

    // where to point: toward its spot while flying, toward the cursor once parked (blended)
    let wx = (dx / (dist || 1)) * plane.fly;
    let wy = (dy / (dist || 1)) * plane.fly;
    if (t.look) {
      const lx = t.look.x - plane.x;
      const ly = t.look.y - plane.y;
      const ld = Math.hypot(lx, ly) || 1;
      wx += (lx / ld) * (1 - plane.fly);
      wy += (ly / ld) * (1 - plane.fly);
    }
    const diff = wrap(Math.atan2(wy, wx) - plane.heading);
    const turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, diff * TURN_GAIN)) * dt;
    plane.heading += turn;

    // always flies forward; slows down when arriving or when its spot is behind it (tighter turns)
    const toSpot = wrap(Math.atan2(dy, dx) - plane.heading);
    const facing = 0.35 + 0.65 * Math.pow((1 + Math.cos(toSpot)) / 2, 2);
    const want = Math.min(MAX_SPEED, dist * ARRIVE) * facing * plane.fly;
    plane.speed += (want - plane.speed) * (1 - Math.exp(-ACCEL * dt));
    plane.x += Math.cos(plane.heading) * plane.speed * dt;
    plane.y += Math.sin(plane.heading) * plane.speed * dt;

    // the last few pixels: glide gently into place
    const settle = (1 - plane.fly) * (1 - Math.exp(-SETTLE * dt));
    plane.x += dx * settle;
    plane.y += dy * settle;

    // wings tilt with the turn
    const bankTarget = Math.max(-1, Math.min(1, (turn / dt) / MAX_TURN));
    plane.bank += (bankTarget - plane.bank) * (1 - Math.exp(-5 * dt));

    // contrails fade in/out with speed
    const strength = smoothstep(60, 300, plane.speed);
    if (strength > 0.01) {
      const span = 13 * SIZE;
      const nx = -Math.sin(plane.heading);
      const ny = Math.cos(plane.heading);
      const bx = plane.x - Math.cos(plane.heading) * 6 * SIZE;
      const by = plane.y - Math.sin(plane.heading) * 6 * SIZE;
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
    const bob = Math.sin(now * 0.0015) * 1.5 * (1 - plane.fly); // only bobs when parked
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
