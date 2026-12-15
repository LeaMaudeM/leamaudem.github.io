import { pointer, reducedMotion } from "./pointer.js";

// Calm space backdrop: a slowly drifting, gently twinkling starfield with a bit of depth,
// the edge of a planet in the corner, and a satellite on a slow orbit around it.

const BG = "#0b0e1a";
const ORBIT_PERIOD = 80_000; // ms for one satellite revolution

// accepts "#9db4ff" or "rgb(157, 180, 255)"
const toRgb = (c) => {
  const m = c.match(/\d+(\.\d+)?/g);
  if (c.startsWith("rgb") && m) return m.slice(0, 3).map(Number);
  const n = parseInt(c.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export function initSpace(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  // accent colour fades smoothly toward the current zone colour
  let target = toRgb(getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#9db4ff");
  const cur = [...target];
  const rgba = (_, a) => `rgba(${cur[0] | 0}, ${cur[1] | 0}, ${cur[2] | 0}, ${a})`;
  let accent = null; // placeholder for rgba(accent, a) calls
  let w = 0;
  let h = 0;
  let stars = [];
  let px = 0; // smoothed parallax
  let py = 0;

  function build() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((w * h) / 6500);
    stars = Array.from({ length: count }, () => {
      const depth = [0.25, 0.55, 1][(Math.random() * 3) | 0];
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.3 + Math.pow(Math.random(), 3) * 1.3 * depth + 0.2 * depth,
        a: 0.25 + Math.random() * 0.55,
        depth,
        tw: 0.0003 + Math.random() * 0.0009, // slow twinkle
        ph: Math.random() * Math.PI * 2,
      };
    });
  }

  function orbitPoint(t, cx, cy, rx, ry, rot) {
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    return {
      x: cx + x * Math.cos(rot) - y * Math.sin(rot),
      y: cy + x * Math.sin(rot) + y * Math.cos(rot),
    };
  }

  function drawOrbit(from, to, cx, cy, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, from, to);
    ctx.strokeStyle = rgba(accent, 0.32);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawSatellite(p, angle) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.strokeStyle = rgba(accent, 0.9);
    ctx.fillStyle = rgba(accent, 0.9);
    ctx.lineWidth = 1;
    ctx.fillRect(-2.5, -2.5, 5, 5); // body
    ctx.strokeRect(-14, -2, 9, 4); // solar panels
    ctx.strokeRect(5, -2, 9, 4);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-2.5, 0);
    ctx.moveTo(2.5, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.restore();
  }

  function draw(now) {
    for (let i = 0; i < 3; i++) cur[i] += (target[i] - cur[i]) * (reducedMotion ? 1 : 0.03);
    if (!reducedMotion) {
      const tx = (pointer.x / w - 0.5) * -16;
      const ty = (pointer.y / h - 0.5) * -10;
      px += (tx - px) * 0.03;
      py += (ty - py) * 0.03;
    }
    ctx.clearRect(0, 0, w, h);

    // stars
    for (const s of stars) {
      if (!reducedMotion) {
        s.x -= 0.012 * s.depth; // very slow drift
        if (s.x < -2) s.x = w + 2;
      }
      const tw = reducedMotion ? 1 : 0.8 + 0.2 * Math.sin(now * s.tw + s.ph);
      ctx.fillStyle = `rgba(228, 234, 255, ${s.a * tw})`;
      ctx.beginPath();
      ctx.arc(s.x + px * s.depth, s.y + py * s.depth, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // planet in the bottom-right corner + orbit
    const R = Math.min(h * 0.62, w * 0.6);
    const cx = w * 0.8 + px * 0.35;
    const cy = h + R * 0.18 + py * 0.35;
    const rx = R * 1.75;
    const ry = R * 0.42;
    const rot = 0.3; // tilt: the left side of the orbit rises into the sky
    const t = ((now / ORBIT_PERIOD) * Math.PI * 2 + 3.7) % (Math.PI * 2);
    const sat = orbitPoint(t, cx, cy, rx, ry, rot);
    const ahead = orbitPoint(t + 0.01, cx, cy, rx, ry, rot);
    const satAngle = Math.atan2(ahead.y - sat.y, ahead.x - sat.x) + Math.PI / 2;
    const behind = t > Math.PI; // upper half of the ellipse = far side

    drawOrbit(Math.PI, Math.PI * 2, cx, cy, rx, ry, rot);
    if (behind) drawSatellite(sat, satAngle);

    // planet body hides the stars and the far side of the orbit
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = BG;
    ctx.fill();
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.75, R * 0.05, cx, cy, R);
    g.addColorStop(0, rgba(accent, 0.24));
    g.addColorStop(0.55, rgba(accent, 0.04));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fill();
    // atmosphere rim
    ctx.save();
    ctx.shadowColor = rgba(accent, 1);
    ctx.shadowBlur = 24;
    ctx.strokeStyle = rgba(accent, 0.65);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    drawOrbit(0, Math.PI, cx, cy, rx, ry, rot);
    if (!behind) drawSatellite(sat, satAngle);
  }

  build();
  addEventListener("resize", () => {
    build();
    if (reducedMotion) draw(0);
  });
  addEventListener("accentchange", (e) => {
    target = toRgb(e.detail);
    if (reducedMotion) draw(0);
  });

  if (reducedMotion) {
    draw(0);
  } else {
    const loop = (now) => {
      draw(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
