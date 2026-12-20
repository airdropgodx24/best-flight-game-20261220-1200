// KESTREL POST HUD: title and mission up top, big lit ALT / SPD / HDG
// instruments along the bottom, a compass tape, a delta chart with the
// route, and a pointer to the next ring. Readable at contact-sheet size.

import { RINGS, RUNWAY } from "./world.js";
import { headingDeg, nextTarget } from "./flight.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = "rgba(14,32,38,0.72)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, W, H, f, mode, t, started) {
  const s = clamp(H / 800, 0.72, 1.25);
  ctx.textAlign = "left";

  // Title + mission banner.
  panel(ctx, 18 * s, 16 * s, 428 * s, 86 * s);
  ctx.fillStyle = "#ffd977";
  ctx.font = `900 ${30 * s}px system-ui, sans-serif`;
  ctx.fillText("KESTREL POST", 36 * s, 52 * s);
  ctx.fillStyle = "#f3ead6";
  ctx.font = `600 ${16.5 * s}px system-ui, sans-serif`;
  const target = nextTarget(f);
  const mission = f.state === "landed" ? "Mail delivered — dawn run complete."
    : f.state === "crashed" ? "Run over — press Enter to fly again."
    : f.ring < RINGS.length
      ? `Ring ${f.ring + 1}/${RINGS.length}: ${target.label} · pouches ${f.pouches}`
      : "All rings threaded — land on the sand-spit strip.";
  ctx.fillText(mission, 36 * s, 82 * s);

  // Score / time / rings, top right.
  panel(ctx, W - 298 * s, 16 * s, 280 * s, 86 * s);
  ctx.fillStyle = "#ffd977";
  ctx.font = `900 ${30 * s}px system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(String(f.score).padStart(5, "0"), W - 36 * s, 52 * s);
  ctx.fillStyle = "#f3ead6";
  ctx.font = `600 ${16.5 * s}px system-ui, sans-serif`;
  const mm = String(Math.floor(f.time / 60)).padStart(2, "0");
  const ss = String(Math.floor(f.time % 60)).padStart(2, "0");
  ctx.fillText(`TIME ${mm}:${ss}   RINGS ${f.ring}/${RINGS.length}`, W - 36 * s, 82 * s);
  ctx.textAlign = "left";

  // Compass tape across the top centre.
  const hdg = headingDeg(f);
  const tapeW = 340 * s, tapeX = W / 2 - tapeW / 2, tapeY = 112 * s;
  panel(ctx, tapeX, tapeY, tapeW, 44 * s, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX, tapeY, tapeW, 44 * s, 10); ctx.clip();
  ctx.font = `700 ${17 * s}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.1 * s;
    ctx.fillStyle = names[deg] ? "#ffd977" : "rgba(243,234,214,0.75)";
    ctx.fillText(names[deg] || String(deg), x, tapeY + 29 * s);
  }
  ctx.restore();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8 * s, tapeY + 44 * s);
  ctx.lineTo(W / 2 + 8 * s, tapeY + 44 * s);
  ctx.lineTo(W / 2, tapeY + 56 * s);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = "left";

  // Delta chart, right side: channels, route, plane, strip.
  const mapS = 196 * s, mapX = W - mapS - 18 * s, mapY = 118 * s;
  panel(ctx, mapX, mapY, mapS, mapS, 12);
  const toMap = (x, z) => [
    mapX + ((x + 1150) / 2300) * mapS,
    mapY + mapS - ((z + 1150) / 2300) * mapS,
  ];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mapX, mapY, mapS, mapS, 12); ctx.clip();
  ctx.fillStyle = "#17505c";
  ctx.fillRect(mapX, mapY, mapS, mapS);
  ctx.fillStyle = "#2e6b46";
  const blobs = [[-620, -520, 300], [-300, -260, 260], [40, -380, 300], [300, -140, 270],
    [-80, 60, 260], [240, 190, 290], [-420, 180, 300], [60, 470, 270], [430, 470, 250],
    [-220, 700, 320], [250, 760, 290], [760, 300, 270], [-760, 60, 270]];
  for (const [bx, bz, br] of blobs) {
    const [mx, my] = toMap(bx, bz);
    ctx.beginPath(); ctx.ellipse(mx, my, br / 2300 * mapS, br / 2300 * mapS * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Route line through the rings to the strip.
  ctx.strokeStyle = "rgba(255,217,119,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  let [rx, ry] = toMap(-820, -720);
  ctx.moveTo(rx, ry);
  for (const ring of RINGS) { [rx, ry] = toMap(ring.x, ring.z); ctx.lineTo(rx, ry); }
  [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.lineTo(rx, ry);
  ctx.stroke();
  ctx.setLineDash([]);
  RINGS.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.fillStyle = i < f.ring ? "#6ee69a" : i === f.ring ? "#ffc44d" : "#f3ead6";
    ctx.beginPath(); ctx.arc(mx, my, i === f.ring ? 6 * s : 4 * s, 0, Math.PI * 2); ctx.fill();
  });
  const [sx2, sy2] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.save();
  ctx.translate(sx2, sy2);
  ctx.rotate(-RUNWAY.heading);
  ctx.fillStyle = "#ffe9b0";
  ctx.fillRect(-3 * s, -16 * s, 6 * s, 32 * s);
  ctx.restore();
  const [px, py] = toMap(f.x, f.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.heading);
  ctx.fillStyle = "#ff6a4d";
  ctx.beginPath();
  ctx.moveTo(0, -10 * s); ctx.lineTo(7 * s, 8 * s); ctx.lineTo(0, 4 * s); ctx.lineTo(-7 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = "#ffd977";
  ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
  ctx.fillText("DELTA CHART", mapX + 12 * s, mapY + 20 * s);

  // Next-target pointer near the centre: bearing arrow + distance.
  if (f.state === "flying") {
    const bearing = Math.atan2(target.x - f.x, target.z - f.z);
    let rel = bearing - f.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const dist = Math.round(Math.hypot(target.x - f.x, target.z - f.z));
    const cx = W / 2, cy = H * 0.285;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rel);
    ctx.fillStyle = "#ffc44d";
    ctx.beginPath();
    ctx.moveTo(0, -20 * s); ctx.lineTo(11 * s, 10 * s); ctx.lineTo(0, 3 * s); ctx.lineTo(-11 * s, 10 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(14,32,38,0.66)";
    ctx.font = `700 ${15 * s}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    const label = `${dist} m`;
    const w = ctx.measureText(label).width + 18 * s;
    ctx.beginPath(); ctx.roundRect(cx + 26 * s, cy - 13 * s, w, 26 * s, 8); ctx.fill();
    ctx.fillStyle = "#ffe9b0";
    ctx.fillText(label, cx + 26 * s + w / 2, cy + 5 * s);
    ctx.textAlign = "left";
  }

  // Event message ribbon.
  if (f.message && f.time - f.messageAt < 5 && f.state === "flying") {
    ctx.font = `700 ${19 * s}px system-ui, sans-serif`;
    const w = ctx.measureText(f.message).width + 36 * s;
    panel(ctx, W / 2 - w / 2, H * 0.215, w, 40 * s, 10);
    ctx.fillStyle = "#fff3d0";
    ctx.textAlign = "center";
    ctx.fillText(f.message, W / 2, H * 0.215 + 27 * s);
    ctx.textAlign = "left";
  }

  // Stall warning.
  if (f.stall && f.state === "flying" && Math.sin(t * 9) > -0.2) {
    ctx.fillStyle = "rgba(160,30,20,0.88)";
    const w = 330 * s;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.40, w, 46 * s, 10); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `900 ${24 * s}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("! STALL — NOSE DOWN", W / 2, H * 0.40 + 32 * s);
    ctx.textAlign = "left";
  }

  // Bottom instrument strip (chase view; cockpit has its own lit gauges).
  const stripY = H - 104 * s;
  if (mode !== "cockpit") {
  panel(ctx, 18 * s, stripY, 560 * s, 86 * s);
  const instrument = (x, label, value, unit) => {
    ctx.fillStyle = "#ffb84d";
    ctx.font = `700 ${15 * s}px system-ui, sans-serif`;
    ctx.fillText(label, x, stripY + 28 * s);
    ctx.fillStyle = "#fff6da";
    ctx.font = `900 ${38 * s}px system-ui, sans-serif`;
    ctx.fillText(value, x, stripY + 68 * s);
    const w = ctx.measureText(value).width;
    ctx.fillStyle = "#f3ead6";
    ctx.font = `600 ${15 * s}px system-ui, sans-serif`;
    ctx.fillText(unit, x + w + 6 * s, stripY + 68 * s);
  };
  instrument(38 * s, "ALTITUDE", String(Math.round(f.alt * 3.28)), "ft");
  instrument(222 * s, "SPEED", String(Math.round(f.speed)), "kt");
  instrument(382 * s, "HEADING", `${String(hdg).padStart(3, "0")}°`, "");
  // Throttle bar.
  ctx.fillStyle = "#ffb84d";
  ctx.font = `700 ${15 * s}px system-ui, sans-serif`;
  ctx.fillText("THROTTLE", 472 * s, stripY + 28 * s);
  ctx.fillStyle = "rgba(255,246,218,0.25)";
  ctx.beginPath(); ctx.roundRect(472 * s, stripY + 40 * s, 84 * s, 16 * s, 6); ctx.fill();
  ctx.fillStyle = "#ffc44d";
  ctx.beginPath(); ctx.roundRect(472 * s, stripY + 40 * s, 84 * s * f.throttle, 16 * s, 6); ctx.fill();
  ctx.fillStyle = "#fff6da";
  ctx.font = `800 ${17 * s}px system-ui, sans-serif`;
  ctx.fillText(`${Math.round(f.throttle * 100)}%`, 472 * s, stripY + 78 * s);

  // Controls card, bottom right.
  panel(ctx, W - 372 * s, stripY, 354 * s, 86 * s);
  ctx.fillStyle = "#f3ead6";
  ctx.font = `600 ${15 * s}px system-ui, sans-serif`;
  ctx.fillText("W/S pitch · A/D bank · R/F throttle", W - 352 * s, stripY + 32 * s);
  ctx.fillText("SPACE pouch · C cockpit · drag steers", W - 352 * s, stripY + 58 * s);
  }

  // Start / end overlays.
  if (!started && f.state === "flying") {
    ctx.fillStyle = "rgba(10,26,32,0.45)";
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 360 * s, H * 0.34, 720 * s, 220 * s, 16);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd977";
    ctx.font = `900 ${40 * s}px system-ui, sans-serif`;
    ctx.fillText("KESTREL POST", W / 2, H * 0.34 + 58 * s);
    ctx.fillStyle = "#f3ead6";
    ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
    ctx.fillText("Thread 8 glowing rings over the flooded mangrove delta,", W / 2, H * 0.34 + 98 * s);
    ctx.fillText("drop mail pouches on the stilt villages, then land on the lit strip.", W / 2, H * 0.34 + 126 * s);
    ctx.fillStyle = "#ffb84d";
    ctx.font = `800 ${21 * s}px system-ui, sans-serif`;
    ctx.fillText("Press any key or drag to take off", W / 2, H * 0.34 + 172 * s);
    ctx.textAlign = "left";
  }
  if (f.state !== "flying") {
    panel(ctx, W / 2 - 340 * s, H * 0.36, 680 * s, 210 * s, 16);
    ctx.textAlign = "center";
    ctx.fillStyle = f.state === "landed" ? "#6ee69a" : "#ff8a70";
    ctx.font = `900 ${38 * s}px system-ui, sans-serif`;
    ctx.fillText(f.state === "landed" ? "MAIL DELIVERED" : "DAWN RUN OVER", W / 2, H * 0.36 + 58 * s);
    ctx.fillStyle = "#f3ead6";
    ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
    ctx.fillText(f.grade, W / 2, H * 0.36 + 98 * s);
    ctx.fillStyle = "#ffd977";
    ctx.font = `900 ${30 * s}px system-ui, sans-serif`;
    ctx.fillText(`SCORE ${f.score} · RINGS ${f.ring}/${RINGS.length} · ${mm}:${ss}`, W / 2, H * 0.36 + 144 * s);
    ctx.fillStyle = "#ffb84d";
    ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
    ctx.fillText("Press Enter to fly the dawn run again", W / 2, H * 0.36 + 182 * s);
    ctx.textAlign = "left";
  }
}
