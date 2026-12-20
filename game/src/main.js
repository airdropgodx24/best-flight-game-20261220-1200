// KESTREL POST — a mail plane threading glowing target rings over a
// flooded mangrove delta at dawn. Entry point: wires the flight model,
// renderer, HUD, input and synthesised sound into one static game.
// ?shot=cover|cockpit|village|landing poses deterministic screenshot states.

import { newFlight, stepFlight, dropPouch } from "./flight.js";
import { VILLAGES, RINGS, RUNWAY } from "./world.js";
import { makeRenderer } from "./render.js";
import { drawHud } from "./hud.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";

const canvas = document.getElementById("game");
const status = document.getElementById("status");
const renderer = makeRenderer(canvas);
const audio = makeAudio();

let flight = newFlight();
let mode = "chase";
let started = false;
let lastRing = 0;
let stallBeepAt = 0;
let birdAt = 4;

const input = makeInput(canvas, {
  toggleCamera() { mode = mode === "chase" ? "cockpit" : "chase"; },
  restart() { flight = newFlight(); lastRing = 0; started = true; },
  drop() {
    const points = dropPouch(flight, VILLAGES);
    if (points !== null) audio.pouch();
  },
  toggleMute() { audio.toggleMute(); },
  wheelThrottle(delta) {
    flight.throttle = Math.max(0, Math.min(1, flight.throttle + delta));
  },
  wake() { started = true; audio.wake(); },
});

// Deterministic poses for the maker's screenshots: real game states,
// flown by the same code, frozen at a photogenic moment of the run.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  started = true;
  const pose = (patch) => Object.assign(flight, patch);
  if (shot === "cover") {
    // Banking toward Ring 2 over Tidewater Village, Ring 1 already threaded.
    pose({ x: -471, z: -362, alt: 118, heading: 0.66, roll: 0.38, pitch: 0.04,
      speed: 98, throttle: 0.68, ring: 1, score: 545, time: 38, pouches: 3 });
    flight.message = "Channel Mouth threaded +545 — next: Stilt Village.";
    flight.messageAt = 36;
  } else if (shot === "cockpit") {
    mode = "cockpit";
    pose({ x: 382, z: 364, alt: 136, heading: 0.61, roll: -0.16, pitch: 0.02,
      speed: 104, throttle: 0.72, ring: 6, score: 3210, time: 154, pouches: 2 });
    flight.message = "Oyster Flats threaded +520 — next: Lighthouse Reach.";
    flight.messageAt = 152;
  } else if (shot === "village") {
    // Low pass over Boat Market, pouch just away, next ring ahead.
    pose({ x: 3, z: -191, alt: 100, heading: 0.85, roll: -0.32, pitch: -0.04,
      speed: 88, throttle: 0.58, ring: 3, score: 1890, time: 96, pouches: 2 });
    flight.message = "Pouch away — Boat Market catches it +310.";
    flight.messageAt = 94.5;
  } else if (shot === "landing") {
    // Final approach: all rings done, lantern strip dead ahead.
    const back = 505;
    pose({
      x: RUNWAY.x - Math.sin(RUNWAY.heading) * back,
      z: RUNWAY.z - Math.cos(RUNWAY.heading) * back,
      alt: 112, heading: RUNWAY.heading, roll: 0.06, pitch: -0.10,
      speed: 76, throttle: 0.34, ring: RINGS.length, score: 5120, time: 238, pouches: 1,
    });
    flight.message = "All rings threaded! Land on the lit sand-spit strip.";
    flight.messageAt = 236;
  }
  lastRing = flight.ring;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (started && !shot) {
    const before = flight.state;
    stepFlight(flight, input.read(), dt);
    if (flight.ring > lastRing) { lastRing = flight.ring; audio.ring(); }
    if (flight.state !== before && flight.state !== "flying") {
      audio.thump(flight.state === "landed");
    }
    if (flight.stall && t - stallBeepAt > 0.9) { stallBeepAt = t; audio.stall(); }
    if (t > birdAt) { birdAt = t + 3 + Math.random() * 6; audio.bird(); }
    status.textContent = `${flight.message} Score ${flight.score}, ring ${flight.ring} of ${RINGS.length}.`;
  }
  audio.setEngine(flight.throttle, flight.speed, started && flight.state === "flying");
  renderer.draw(flight, mode, shot ? 12.4 : t);
  const { W, H } = renderer.size;
  drawHud(canvas.getContext("2d"), W, H, flight, mode, shot ? 12.4 : t, started);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
