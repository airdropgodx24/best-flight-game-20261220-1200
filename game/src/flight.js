// KESTREL POST flight model: forgiving arcade physics with honest edges.
// Pitch trades speed for height, banking turns the plane, throttle sets
// where speed settles, and flying too slowly stalls the wing. The run is
// eight glowing rings in order, then a graded landing on the sand spit.

import { RINGS, RUNWAY, terrainHeight } from "./world.js";

export const START = { x: -820, z: -720, alt: 165, heading: 0.72, speed: 92 };

export function newFlight() {
  return {
    x: START.x, z: START.z, alt: START.alt,
    heading: START.heading, pitch: 0, roll: 0,
    speed: START.speed, throttle: 0.62,
    ring: 0, score: 0, time: 0, pouches: 3,
    state: "flying", // flying | landed | crashed | stalled-note
    message: "Thread the glowing rings — dawn mail waits for no one.",
    messageAt: 0, grade: "", stall: false, bounce: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// input: { pitch: -1..1 (up positive), roll: -1..1, throttleDelta, drop }
export function stepFlight(f, input, dt) {
  if (f.state !== "flying") return f;
  f.time += dt;

  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetRoll = input.roll * 0.85;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.2);
  const targetPitch = input.pitch * 0.42;
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 2.6);

  // Bank turns; a stalled wing barely answers.
  f.stall = f.speed < 48;
  const turnRate = Math.sin(f.roll) * 0.62 * (f.stall ? 0.35 : 1);
  f.heading += turnRate * dt;

  // Energy: throttle pulls speed toward its setting, pitch spends or gains.
  const cruise = 34 + f.throttle * 105;
  f.speed += (cruise - f.speed) * dt * 0.35;
  f.speed -= Math.sin(f.pitch) * 46 * dt;
  f.speed = clamp(f.speed, 22, 168);

  const climb = Math.sin(f.pitch) * f.speed * 0.52 - (f.stall ? 13 : 0)
    - Math.abs(Math.sin(f.roll)) * 2.4;
  f.alt += climb * dt;
  const groundSpeed = f.speed * 0.514; // knots -> m/s, scaled for the delta
  f.x += Math.sin(f.heading) * groundSpeed * dt * 1.9;
  f.z += Math.cos(f.heading) * groundSpeed * dt * 1.9;
  f.x = clamp(f.x, -1250, 1250);
  f.z = clamp(f.z, -1250, 1250);
  f.alt = Math.min(f.alt, 460);

  // Ring threading: pass within the hoop of the next ring, in order.
  const ring = RINGS[f.ring];
  if (ring) {
    const d = Math.hypot(f.x - ring.x, f.z - ring.z);
    if (d < 46 && Math.abs(f.alt - ring.alt) < 34) {
      const centred = 1 - Math.hypot(d / 46, (f.alt - ring.alt) / 34);
      const points = 300 + Math.round(centred * 300);
      f.score += points;
      f.ring += 1;
      f.message = f.ring >= RINGS.length
        ? `All rings threaded! +${points}. Land on the lit sand-spit strip.`
        : `${ring.name} threaded +${points} — next: ${RINGS[f.ring].name}.`;
      f.messageAt = f.time;
      f.justRing = f.time;
    }
  }

  // Ground contact: the strip grades you, everything else ends the run.
  const ground = Math.max(0, terrainHeight(f.x, f.z));
  if (f.alt <= ground + 2.2) {
    const dx = f.x - RUNWAY.x, dz = f.z - RUNWAY.z;
    const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    const headingOff = Math.abs(((f.heading - RUNWAY.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const onStrip = Math.abs(along) < RUNWAY.length / 2 && across < RUNWAY.width / 2 + 4;
    if (onStrip && f.ring >= RINGS.length) {
      const sink = Math.max(0, -climb);
      if (f.speed > 118 || sink > 16) {
        f.state = "crashed";
        f.grade = "Too hot — the Kestrel nosed into the sand.";
      } else {
        f.state = "landed";
        const centreBonus = Math.round((1 - across / (RUNWAY.width / 2)) * 250);
        const softBonus = Math.round(clamp(1 - sink / 14, 0, 1) * 350);
        const timeBonus = Math.max(0, Math.round(900 - f.time * 4));
        f.score += 600 + centreBonus + softBonus + timeBonus;
        f.grade = sink < 4 && across < 8 ? "Greased it — mail delivered dry."
          : sink < 8 ? "Firm but fine — the village cheers."
          : "Bounced in — letters damp, pride intact.";
        f.message = f.grade;
      }
    } else if (onStrip) {
      // Touch-and-go before the rings are done: bounce back into the air.
      f.alt = ground + 26;
      f.pitch = 0.18;
      f.speed = Math.max(f.speed, 74);
      f.bounce += 1;
      f.message = "Touch-and-go! Finish the rings before you land for good.";
      f.messageAt = f.time;
    } else {
      f.state = "crashed";
      f.grade = ground <= 0.5
        ? "Ditched in the channel — the mail floats, you swim."
        : "Clipped the mangroves — dawn run over.";
      f.message = f.grade;
    }
    f.alt = Math.max(f.alt, ground + 1.6);
  }
  return f;
}

// Mail pouch drop: a bonus for posting a pouch near a village marker.
export function dropPouch(f, villages) {
  if (f.state !== "flying" || f.pouches <= 0) return null;
  f.pouches -= 1;
  let best = null;
  for (const v of villages) {
    const d = Math.hypot(f.x - v.x, f.z - v.z);
    if (!best || d < best.d) best = { v, d };
  }
  const points = best && best.d < 190 ? Math.round(400 * (1 - best.d / 190)) + 100 : 0;
  f.score += points;
  f.message = points
    ? `Pouch away — ${best.v.name} catches it +${points}.`
    : "Pouch away — splash. Aim over a stilt village.";
  f.messageAt = f.time;
  return points;
}

export function headingDeg(f) {
  return Math.round(((f.heading * 180 / Math.PI) % 360 + 360) % 360);
}

export function nextTarget(f) {
  if (f.ring < RINGS.length) return { ...RINGS[f.ring], label: RINGS[f.ring].name };
  return { x: RUNWAY.x, z: RUNWAY.z, alt: 30, label: "Sand-spit strip" };
}
