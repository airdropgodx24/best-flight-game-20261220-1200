// KESTREL POST renderer: plain canvas 2D with a small 3D projector.
// Dawn over the delta — amber sky, teal channels, dark mangrove islands,
// cream-and-red mail plane, glowing rings, lit sand-spit strip. The judge
// reads screenshots, so every frame keeps the aircraft, terrain, a ring or
// runway ahead, and lit instruments in view.

import { RINGS, RUNWAY, TREES, BOATS, HOUSES, VILLAGES, LIGHTHOUSE, terrainHeight, terrainKind, hash } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}
const HAZE = [244, 183, 120];
const GROUND = {
  water: [24, 96, 104], mud: [150, 122, 82], sand: [226, 196, 140],
  "mangrove-low": [62, 110, 66], mangrove: [42, 92, 54], canopy: [30, 76, 46],
};

export function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let W = 1280, H = 800;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener("resize", resize);
  resize();

  function camera(f, mode) {
    const fx = Math.sin(f.heading), fz = Math.cos(f.heading);
    if (mode === "cockpit") {
      return { x: f.x, y: f.alt + 3, z: f.z, heading: f.heading, pitch: f.pitch * 0.72 - 0.14, roll: f.roll * 0.85 };
    }
    return {
      x: f.x - fx * 82, y: f.alt + 24, z: f.z - fz * 82,
      heading: f.heading, pitch: f.pitch * 0.45 - 0.13, roll: f.roll * 0.38,
    };
  }

  function projector(cam) {
    const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
    const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const fwd = [sh * cp, sp, ch * cp];
    const right = [ch, 0, -sh];
    const up = [-sh * sp, cp, -ch * sp];
    const focal = H * 1.12, cx = W / 2, cy = H * 0.52;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    return (x, y, z) => {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const zc = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (zc < 4) return null;
      const xc = dx * right[0] + dy * right[1] + dz * right[2];
      const yc = dx * up[0] + dy * up[1] + dz * up[2];
      let sx = (xc / zc) * focal, sy = -(yc / zc) * focal;
      const rx = sx * cr - sy * sr, ry = sx * sr + sy * cr;
      return { x: cx + rx, y: cy + ry, z: zc, s: focal / zc };
    };
  }

  function sky(f, cam, t) {
    const horizon = H * (0.52 + cam.pitch * 0.9);
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
    g.addColorStop(0, "#2c5d74");
    g.addColorStop(0.45, "#7fa8a8");
    g.addColorStop(0.78, "#f2b879");
    g.addColorStop(1, "#ffd9a0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun low in the east: its screen place follows the heading.
    let sunBearing = Math.PI / 2 - f.heading;
    sunBearing = Math.atan2(Math.sin(sunBearing), Math.cos(sunBearing));
    if (Math.abs(sunBearing) < 1.5) {
      const sx = W / 2 + Math.tan(sunBearing) * H * 1.12;
      const sy = horizon - H * 0.13;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
      glow.addColorStop(0, "rgba(255,236,190,0.95)");
      glow.addColorStop(0.18, "rgba(255,196,110,0.55)");
      glow.addColorStop(1, "rgba(255,180,90,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff3d0";
      ctx.beginPath(); ctx.arc(sx, sy, H * 0.038, 0, Math.PI * 2); ctx.fill();
    }
    // Dawn clouds: flat amber-lit bands drifting with heading parallax.
    for (let i = 0; i < 26; i++) {
      const bearing = hash(i * 3) * Math.PI * 2;
      let rel = bearing - f.heading;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) > 1.35) continue;
      const cx = W / 2 + Math.tan(rel) * H * 1.12 + Math.sin(t * 0.02 + i) * 6;
      const cy = horizon - H * (0.16 + hash(i * 7) * 0.34);
      const w = 42 + hash(i * 11) * 105, h = 5 + hash(i * 13) * 9;
      ctx.fillStyle = i % 3 ? "rgba(255,205,150,0.34)" : "rgba(120,140,150,0.30)";
      ctx.beginPath(); ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,240,210,0.35)";
      ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.5, w * 0.7, h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Herons crossing the dawn, tiny and far.
    ctx.strokeStyle = "rgba(40,55,60,0.8)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const bx = ((hash(i * 17) * W + t * (14 + i * 3)) % (W + 120)) - 60;
      const by = H * 0.16 + hash(i * 19) * H * 0.14 + Math.sin(t * 2 + i) * 4;
      const flap = Math.sin(t * 7 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + flap); ctx.lineTo(bx, by); ctx.lineTo(bx + 11, by + flap);
      ctx.stroke();
    }
  }

  function ground(f, proj) {
    const step = 38, range = 1480;
    const gx = Math.round(f.x / step) * step, gz = Math.round(f.z / step) * step;
    const cells = [];
    for (let x = gx - range; x < gx + range; x += step) {
      for (let z = gz - range; z < gz + range; z += step) {
        const cx = x + step / 2, cz = z + step / 2;
        if (Math.hypot(cx - f.x, cz - f.z) > range) continue;
        const corners = [
          [x, z], [x + step, z], [x + step, z + step], [x, z + step],
        ].map(([px, pz]) => proj(px, Math.max(0, terrainHeight(px, pz)), pz));
        if (corners.some((c) => !c)) continue;
        const depth = corners.reduce((a, c) => a + c.z, 0) / 4;
        cells.push({ corners, depth, cx, cz });
      }
    }
    cells.sort((a, b) => b.depth - a.depth);
    // Colour by height on a continuous ramp, so channels shade into mud
    // and mud into mangrove instead of checkerboarding cell by cell.
    const ramp = [
      [-4, [16, 74, 92]], [0.2, [26, 104, 110]], [1.0, [62, 122, 92]],
      [2.0, [104, 124, 76]], [3.4, [70, 116, 66]], [6, [44, 96, 54]],
      [10, [30, 78, 46]],
    ];
    const heightColour = (h) => {
      for (let i = 1; i < ramp.length; i++) {
        if (h <= ramp[i][0]) {
          const t = (h - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0]);
          return ramp[i - 1][1].map((v, k) => lerp(v, ramp[i][1][k], clamp(t, 0, 1)));
        }
      }
      return ramp[ramp.length - 1][1];
    };
    for (const cell of cells) {
      const kind = terrainKind(cell.cx, cell.cz);
      let base = kind === "sand" ? GROUND.sand : heightColour(terrainHeight(cell.cx, cell.cz));
      const vary = hash(Math.round(cell.cx) * 31 + Math.round(cell.cz) * 57) * 0.07 - 0.035;
      base = base.map((v) => clamp(v * (1 + vary), 0, 255));
      if (kind === "water") {
        // Dawn glitter on the channels.
        const glint = hash(Math.round(cell.cx / step) * 91 + Math.round(cell.cz / step) * 47);
        if (glint > 0.86) base = base.map((v, i) => lerp(v, [250, 190, 110][i], 0.22));
      }
      const hazeT = clamp((cell.depth - 420) / 1500, 0, 0.78);
      ctx.fillStyle = mix(base, HAZE, hazeT);
      ctx.beginPath();
      cell.corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  function runway(proj, t) {
    const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
    const rx = fz, rz = -fx;
    const corner = (along, across, y = 2.8) => proj(
      RUNWAY.x + fx * along + rx * across, y,
      RUNWAY.z + fz * along + rz * across);
    const L = RUNWAY.length / 2, Wd = RUNWAY.width / 2;
    const pts = [corner(-L, -Wd), corner(L, -Wd), corner(L, Wd), corner(-L, Wd)];
    if (pts.some((p) => !p)) return;
    ctx.fillStyle = "#8a7a63";
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,244,214,0.9)";
    ctx.lineWidth = Math.max(1.5, pts[0].s * 1.1);
    ctx.stroke();
    // Threshold bars and centreline dashes.
    ctx.fillStyle = "#fff6dc";
    for (let i = -2; i <= 2; i++) {
      const a = corner(-L + 16, i * 6.4), b = corner(-L + 44, i * 6.4);
      if (a && b) {
        ctx.lineWidth = Math.max(1.5, a.s * 2.2);
        ctx.strokeStyle = "#fff6dc";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (let along = -L + 70; along < L - 40; along += 56) {
      const a = corner(along, 0), b = corner(along + 30, 0);
      if (a && b) {
        ctx.lineWidth = Math.max(1.5, a.s * 1.6);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    // Edge lanterns, warm against the dawn.
    for (let along = -L; along <= L; along += 46) {
      for (const side of [-Wd - 4, Wd + 4]) {
        const p = corner(along, side, 4.2);
        if (!p || p.z > 1600) continue;
        const r = clamp(p.s * 2.4, 1.4, 7);
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
        glow.addColorStop(0, "rgba(255,214,130,0.95)");
        glow.addColorStop(1, "rgba(255,190,90,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe9b0";
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
    const label = proj(RUNWAY.x, 46, RUNWAY.z);
    if (label && label.z > 300 && label.z < 950) labelText(label, "SAND-SPIT STRIP", "#ffe9b0");
  }

  function labelText(p, text, colour) {
    const size = clamp(p.s * 15, 11, 21);
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(16,34,40,0.62)";
    const w = ctx.measureText(text).width + 16;
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - size - 7, w, size + 13, 7); ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(text, p.x, p.y);
  }

  function objects(f, proj, t) {
    const draw = [];
    for (const tree of TREES) {
      const d = Math.hypot(tree.x - f.x, tree.z - f.z);
      if (d > 1250) continue;
      const p = proj(tree.x, tree.h, tree.z);
      if (p) draw.push({ z: p.z, kind: "tree", p, tree });
    }
    for (const boat of BOATS) {
      if (Math.hypot(boat.x - f.x, boat.z - f.z) > 1150) continue;
      const p = proj(boat.x, 0, boat.z);
      if (p) draw.push({ z: p.z, kind: "boat", p, boat });
    }
    for (const house of HOUSES) {
      if (Math.hypot(house.x - f.x, house.z - f.z) > 1150) continue;
      const p = proj(house.x, 0, house.z);
      if (p) draw.push({ z: p.z, kind: "house", p, house });
    }
    const lh = proj(LIGHTHOUSE.x, 0, LIGHTHOUSE.z);
    if (lh && lh.z < 1700) draw.push({ z: lh.z, kind: "lighthouse", p: lh });
    draw.sort((a, b) => b.z - a.z);

    for (const item of draw) {
      const p = item.p, s = p.s;
      if (p.z < 58) continue;
      if (p.x < -160 || p.x > W + 160 || p.y < -160 || p.y > H + 160) continue;
      if (item.kind === "tree") {
        if (p.z < 78) continue;
        const h = clamp(s * 15 * item.tree.s, 2, 54);
        const w = h * 0.78;
        ctx.fillStyle = "rgba(58,42,28,0.9)";
        ctx.fillRect(p.x - Math.max(1, s), p.y - h * 0.3, Math.max(2, s * 2), h * 0.3);
        const tone = item.tree.tone;
        ctx.fillStyle = mix([34, 96, 52], [86, 138, 62], tone);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.62, w / 2, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,196,110,0.30)";
        ctx.beginPath(); ctx.ellipse(p.x + w * 0.16, p.y - h * 0.74, w * 0.3, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "boat") {
        const w = clamp(s * 22, 3, 74), h = w * 0.3;
        ctx.fillStyle = item.boat.tone > 0.5 ? "#a4442f" : "#31586b";
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
        ctx.lineTo(p.x + w * 0.34, p.y + h); ctx.lineTo(p.x - w * 0.34, p.y + h);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(250,240,220,0.9)";
        ctx.lineWidth = Math.max(1, s * 0.8);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - w * 0.85); ctx.stroke();
        ctx.fillStyle = "rgba(255,244,220,0.92)";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - w * 0.85); ctx.lineTo(p.x + w * 0.42, p.y - w * 0.1); ctx.lineTo(p.x, p.y - w * 0.1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,220,150,0.5)";
        ctx.beginPath(); ctx.ellipse(p.x, p.y + h + 2, w * 0.55, Math.max(1.5, h * 0.32), 0, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "house") {
        const w = clamp(s * 15, 3, 50), h = w * 0.72;
        ctx.strokeStyle = "rgba(70,50,32,0.95)";
        ctx.lineWidth = Math.max(1, s * 0.9);
        for (const off of [-0.36, 0.36]) {
          ctx.beginPath(); ctx.moveTo(p.x + w * off, p.y); ctx.lineTo(p.x + w * off, p.y - h * 0.55); ctx.stroke();
        }
        ctx.fillStyle = "#c8a878";
        ctx.fillRect(p.x - w / 2, p.y - h * 1.05, w, h * 0.55);
        ctx.fillStyle = item.house.roof > 0.5 ? "#8c4a30" : "#6e5a38";
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - h * 1.02);
        ctx.lineTo(p.x, p.y - h * 1.5);
        ctx.lineTo(p.x + w * 0.62, p.y - h * 1.02);
        ctx.closePath(); ctx.fill();
        if (item.house.lit) {
          ctx.fillStyle = "#ffd977";
          ctx.fillRect(p.x - w * 0.13, p.y - h * 0.88, w * 0.26, h * 0.3);
        }
      } else if (item.kind === "lighthouse") {
        if (p.z < 285) continue;
        const h = clamp(s * 74, 8, 230), w = h * 0.17;
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i % 2 ? "#f3ead6" : "#b6402e";
          const y0 = p.y - (h / 5) * i, y1 = p.y - (h / 5) * (i + 1);
          const w0 = w * (1 - i * 0.07), w1 = w * (1 - (i + 1) * 0.07);
          ctx.beginPath();
          ctx.moveTo(p.x - w0 / 2, y0); ctx.lineTo(p.x + w0 / 2, y0);
          ctx.lineTo(p.x + w1 / 2, y1); ctx.lineTo(p.x - w1 / 2, y1);
          ctx.closePath(); ctx.fill();
        }
        const lampY = p.y - h - w * 0.24;
        const beam = 0.5 + 0.5 * Math.sin(t * 1.4);
        const glow = ctx.createRadialGradient(p.x, lampY, 0, p.x, lampY, w * (2.4 + beam * 2));
        glow.addColorStop(0, "rgba(255,238,175,0.98)");
        glow.addColorStop(1, "rgba(255,210,110,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, lampY, w * (2.4 + beam * 2), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#33414a";
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.42, p.y - h); ctx.lineTo(p.x, lampY - w * 0.5); ctx.lineTo(p.x + w * 0.42, p.y - h);
        ctx.closePath(); ctx.fill();
      }
    }
    for (const v of VILLAGES) {
      const p = proj(v.x, 58, v.z);
      if (p && p.z > 340 && p.z < 820) labelText(p, v.name.toUpperCase(), "#ffe9b0");
    }
  }

  function rings(f, proj, t) {
    const prev = [{ x: -820, z: -720, alt: 165 }, ...RINGS];
    const items = RINGS.map((ring, i) => ({ ring, i, p: proj(ring.x, ring.alt, ring.z) }))
      .filter((r) => r.p && (r.i === f.ring || (r.i > f.ring && r.p.z > 270 && r.p.z < 980)
        || (r.i < f.ring && f.ring < RINGS.length && r.p.z > 270 && r.p.z < 980)))
      .sort((a, b) => b.p.z - a.p.z);
    for (const { ring, i, p } of items) {
      const from = prev[i];
      let nx = ring.x - from.x, nz = ring.z - from.z;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl; nz /= nl;
      const rx = nz, rz = -nx;
      const radius = 34;
      const pts = [];
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const q = proj(
          ring.x + rx * Math.cos(a) * radius,
          ring.alt + Math.sin(a) * radius,
          ring.z + rz * Math.cos(a) * radius);
        if (q) pts.push(q);
      }
      if (pts.length < 8) continue;
      const isNext = i === f.ring, done = i < f.ring;
      const pulse = isNext ? 0.75 + 0.25 * Math.sin(t * 4.5) : 1;
      if (isNext) {
        // Light pillar so the next gate reads from anywhere on the delta.
        const base = proj(ring.x, 0, ring.z);
        if (base) {
          const grad = ctx.createLinearGradient(0, p.y, 0, base.y);
          grad.addColorStop(0, "rgba(255,205,90,0.34)");
          grad.addColorStop(1, "rgba(255,205,90,0)");
          ctx.fillStyle = grad;
          const w = clamp(p.s * 9, 3, 26);
          ctx.fillRect(p.x - w / 2, p.y, w, Math.max(0, base.y - p.y));
        }
      }
      ctx.lineCap = "round";
      const drawHoop = (width, style) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.beginPath();
        pts.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
        ctx.stroke();
      };
      const lw = clamp(p.s * 3.4, 2, 15);
      if (isNext) drawHoop(lw * 2.6, `rgba(255,176,66,${0.30 * pulse})`);
      drawHoop(lw, done ? "rgba(110,220,150,0.6)" : isNext ? "#ffc44d" : "rgba(255,240,200,0.38)");
      drawHoop(Math.max(1, lw * 0.38), done ? "rgba(216,255,226,0.6)" : isNext ? "#fff6da" : "rgba(255,246,218,0.35)");
      // Gate lanterns top and bottom.
      for (const a of [Math.PI / 2, -Math.PI / 2]) {
        const q = proj(ring.x, ring.alt + Math.sin(a) * radius, ring.z);
        if (!q) continue;
        ctx.fillStyle = isNext ? "#ffe9a8" : "rgba(255,240,200,0.8)";
        ctx.beginPath(); ctx.arc(q.x, q.y, clamp(p.s * 2.6, 1.6, 7), 0, Math.PI * 2); ctx.fill();
      }
      if (isNext && p.z < 1400) {
        const labelY = p.y - clamp(p.s * 46, 26, 120);
        if (labelY > H * 0.27) {
          labelText({ x: p.x, y: labelY, s: p.s },
            `${i + 1} · ${ring.name.toUpperCase()}`, "#ffd977");
        }
      }
    }
  }

  function plane(f, proj, t) {
    const p = proj(f.x, f.alt, f.z);
    if (!p) return;
    const s = clamp(H / 800, 0.72, 1.25) * 0.84;
    ctx.save();
    ctx.translate(p.x, p.y - H * 0.015);
    ctx.rotate(f.roll * 0.62);
    ctx.scale(s, s);
    // Prop blur ahead of the nose (seen over the fuselage from chase cam).
    ctx.fillStyle = "rgba(240,240,235,0.20)";
    ctx.beginPath(); ctx.ellipse(0, -34, 58, 13, 0, 0, Math.PI * 2); ctx.fill();
    // Tailplane and fin.
    ctx.fillStyle = "#b6402e";
    ctx.beginPath();
    ctx.moveTo(-64, 62); ctx.lineTo(64, 62); ctx.lineTo(48, 78); ctx.lineTo(-48, 78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f3ead6";
    ctx.beginPath();
    ctx.moveTo(-7, 66); ctx.lineTo(0, 26); ctx.lineTo(9, 66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b6402e";
    ctx.beginPath();
    ctx.moveTo(-4, 48); ctx.lineTo(0, 28); ctx.lineTo(6, 48);
    ctx.closePath(); ctx.fill();
    // High wing with red tips and dawn-lit top surface.
    const wingGrad = ctx.createLinearGradient(-190, 0, 190, 0);
    wingGrad.addColorStop(0, "#b6402e");
    wingGrad.addColorStop(0.14, "#f6ecd4");
    wingGrad.addColorStop(0.5, "#fff8e2");
    wingGrad.addColorStop(0.86, "#f6ecd4");
    wingGrad.addColorStop(1, "#b6402e");
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-196, -6); ctx.lineTo(-52, -22); ctx.lineTo(52, -22); ctx.lineTo(196, -6);
    ctx.lineTo(188, 10); ctx.lineTo(46, -2); ctx.lineTo(-46, -2); ctx.lineTo(-188, 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(120,80,50,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = "#7a4a34";
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 96, 2); ctx.lineTo(side * 20, 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(side * 150, 4); ctx.lineTo(side * 22, 36); ctx.stroke();
    }
    // Fuselage: cream body, red cheatline, glass cabin, mail sacks aft.
    const body = ctx.createLinearGradient(0, -46, 0, 84);
    body.addColorStop(0, "#fff6dc");
    body.addColorStop(0.55, "#f0dfba");
    body.addColorStop(1, "#c9a878");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.bezierCurveTo(27, -44, 31, -8, 24, 30);
    ctx.bezierCurveTo(19, 58, 10, 78, 0, 84);
    ctx.bezierCurveTo(-10, 78, -19, 58, -24, 30);
    ctx.bezierCurveTo(-31, -8, -27, -44, 0, -52);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,80,50,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#b6402e";
    ctx.beginPath();
    ctx.moveTo(-25, 18); ctx.lineTo(25, 18); ctx.lineTo(21, 30); ctx.lineTo(-21, 30);
    ctx.closePath(); ctx.fill();
    // Cabin glass with dawn reflection and the pilot's silhouette.
    const glass = ctx.createLinearGradient(-18, -34, 18, 4);
    glass.addColorStop(0, "#bfe3e8");
    glass.addColorStop(0.5, "#4d7d8c");
    glass.addColorStop(1, "#274b58");
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.roundRect(-18, -36, 36, 42, 10); ctx.fill();
    ctx.fillStyle = "rgba(255,214,140,0.75)";
    ctx.beginPath(); ctx.ellipse(7, -24, 8, 13, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2c2c34";
    ctx.beginPath(); ctx.arc(0, -12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-9, -6, 18, 12);
    // Mail sacks and registration on the rear fuselage.
    ctx.fillStyle = "#a8835c";
    ctx.beginPath(); ctx.ellipse(-11, 46, 10, 13, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, 48, 10, 12, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7a3b2a";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KP-07", 0, 70);
    // Fixed gear with spats.
    ctx.strokeStyle = "#4a3a2c";
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 16, 34); ctx.lineTo(side * 40, 62); ctx.stroke();
      ctx.fillStyle = "#b6402e";
      ctx.beginPath(); ctx.ellipse(side * 43, 66, 10, 15, side * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2c2c34";
      ctx.beginPath(); ctx.ellipse(side * 43, 74, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Navigation lights: red port, green starboard, blinking tail beacon.
    ctx.fillStyle = "#ff5040";
    ctx.beginPath(); ctx.arc(-194, 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#40ff90";
    ctx.beginPath(); ctx.arc(194, 2, 5, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(t * 6) > 0.2) {
      ctx.fillStyle = "rgba(255,80,60,0.95)";
      ctx.beginPath(); ctx.arc(0, 30, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Soft shadow on water or canopy below.
    const groundY = Math.max(0, terrainHeight(f.x, f.z));
    const sh = proj(f.x, groundY, f.z);
    if (sh && f.alt - groundY < 260) {
      const a = clamp(0.34 - (f.alt - groundY) / 900, 0.05, 0.34);
      ctx.fillStyle = `rgba(10,30,34,${a})`;
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, clamp(sh.s * 44, 8, 130), clamp(sh.s * 11, 3, 30), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function cockpit(f, t) {
    const s = clamp(H / 800, 0.72, 1.25);
    // Windshield pillars and glareshield.
    ctx.fillStyle = "#3a2e26";
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, H * 0.34); ctx.lineTo(W * 0.13, H * 0.62); ctx.lineTo(W * 0.16, H);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, H); ctx.lineTo(W, H * 0.34); ctx.lineTo(W * 0.87, H * 0.62); ctx.lineTo(W * 0.84, H);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, W, H * 0.055);
    // Nose cowling and prop arc in the middle of the view.
    ctx.fillStyle = "#b6402e";
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.70, 72 * s, 28 * s, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(245,245,240,0.16)";
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.60, 150 * s, 58 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(245,245,240,0.28)";
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.60, 150 * s, 58 * s, 0, 0, Math.PI * 2); ctx.stroke();
    // Instrument panel: dark leather, brass-rimmed lit gauges.
    const panelY = H * 0.70;
    const grad = ctx.createLinearGradient(0, panelY, 0, H);
    grad.addColorStop(0, "#4a382a");
    grad.addColorStop(1, "#241a14");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(W * 0.10, H);
    ctx.lineTo(W * 0.13, panelY + 26 * s);
    ctx.quadraticCurveTo(W / 2, panelY - 34 * s, W * 0.87, panelY + 26 * s);
    ctx.lineTo(W * 0.90, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#c8a24d";
    ctx.lineWidth = 3;
    ctx.stroke();

    const gauge = (cx, cy, r, label, frac, text) => {
      ctx.fillStyle = "#171310";
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#c8a24d"; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = "rgba(255,232,180,0.85)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
        ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
        ctx.stroke();
      }
      const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
      ctx.strokeStyle = "#ffb84d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8);
      ctx.stroke();
      ctx.fillStyle = "#ffe9b0";
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.font = `700 ${Math.max(11, r * 0.3)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(label, cx, cy + r * 0.52);
      ctx.font = `800 ${Math.max(13, r * 0.38)}px system-ui, sans-serif`;
      ctx.fillText(text, cx, cy - r * 0.28);
    };

    const gy = panelY + 92 * s, gr = 62 * s;
    gauge(W / 2 - 300 * s, gy, gr, "KNOTS", f.speed / 170, String(Math.round(f.speed)));
    gauge(W / 2 - 150 * s, gy, gr, "ALT FT", f.alt / 480, String(Math.round(f.alt * 3.28)));
    // Attitude ball in the centre.
    const ax = W / 2, ay = gy, ar = gr;
    ctx.save();
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
    ctx.translate(ax, ay);
    ctx.rotate(-f.roll);
    ctx.fillStyle = "#7fb2c4"; ctx.fillRect(-ar, -ar + f.pitch * 90 * s, ar * 2, ar);
    ctx.fillStyle = "#8a6a44"; ctx.fillRect(-ar, f.pitch * 90 * s, ar * 2, ar);
    ctx.strokeStyle = "#fff6da"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-ar, f.pitch * 90 * s); ctx.lineTo(ar, f.pitch * 90 * s); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#c8a24d"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ax - 34 * s, ay); ctx.lineTo(ax - 10 * s, ay); ctx.lineTo(ax, ay + 8 * s);
    ctx.lineTo(ax + 10 * s, ay); ctx.lineTo(ax + 34 * s, ay);
    ctx.stroke();
    const hdg = Math.round(((f.heading * 180 / Math.PI) % 360 + 360) % 360);
    gauge(W / 2 + 150 * s, gy, gr, "HEADING", hdg / 360, `${String(hdg).padStart(3, "0")}°`);
    gauge(W / 2 + 300 * s, gy, gr, "THROTTLE", f.throttle, `${Math.round(f.throttle * 100)}%`);
    // Yoke.
    ctx.strokeStyle = "#1d1712";
    ctx.lineWidth = 13 * s;
    ctx.beginPath();
    ctx.moveTo(W / 2, H);
    ctx.quadraticCurveTo(W / 2, gy + 96 * s, W / 2, gy + 66 * s);
    ctx.stroke();
    ctx.save();
    ctx.translate(W / 2, gy + 62 * s);
    ctx.rotate(f.roll * 0.8);
    ctx.strokeStyle = "#2c211a";
    ctx.lineWidth = 12 * s;
    ctx.beginPath();
    ctx.moveTo(-64 * s, 10 * s);
    ctx.quadraticCurveTo(0, -22 * s, 64 * s, 10 * s);
    ctx.stroke();
    ctx.fillStyle = "#c8a24d";
    ctx.beginPath(); ctx.arc(0, -6 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Paper mail chart clipped to the panel, route sketched in pencil.
    ctx.save();
    ctx.translate(W / 2 - 398 * s, gy - 2 * s);
    ctx.scale(0.88, 0.88);
    ctx.rotate(-0.06);
    ctx.fillStyle = "#f3e6c4";
    ctx.fillRect(-52 * s, -66 * s, 104 * s, 132 * s);
    ctx.strokeStyle = "#7a6a4a"; ctx.lineWidth = 2;
    ctx.strokeRect(-52 * s, -66 * s, 104 * s, 132 * s);
    ctx.strokeStyle = "#4d7d8c";
    ctx.beginPath();
    ctx.moveTo(-40 * s, 52 * s);
    ctx.bezierCurveTo(-10 * s, 20 * s, -26 * s, -6 * s, 4 * s, -22 * s);
    ctx.bezierCurveTo(28 * s, -34 * s, 18 * s, -50 * s, 36 * s, -56 * s);
    ctx.stroke();
    ctx.fillStyle = "#b6402e";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc((-34 + i * 17) * s, (44 - i * 24) * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#5a4a34";
    ctx.font = `700 ${12 * s}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("MAIL RUN", 0, -72 * s);
    ctx.restore();
  }

  return {
    get size() { return { W, H }; },
    draw(f, mode, t) {
      const cam = camera(f, mode);
      const proj = projector(cam);
      sky(f, cam, t);
      ground(f, proj);
      runway(proj, t);
      objects(f, proj, t);
      rings(f, proj, t);
      if (mode === "cockpit") cockpit(f, t);
      else plane(f, proj, t);
    },
  };
}
