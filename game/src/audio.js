// Synthesised sound for KESTREL POST: a puttering radial engine whose note
// follows the throttle, a soft chime through each ring, dawn birdsong
// chirps, and a thump on touchdown. No audio files, no network.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function wake() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }

  function tone(freq, dur, type = "sine", vol = 0.12, slideTo = null) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    wake,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    setEngine(throttle, speed, flying) {
      if (!ctx || !engine) return;
      engine.frequency.value = 52 + throttle * 74 + speed * 0.12;
      engineGain.gain.value = muted || !flying ? 0 : 0.028 + throttle * 0.03;
    },
    ring() { tone(880, 0.35, "sine", 0.14); setTimeout(() => tone(1318, 0.4, "sine", 0.12), 90); },
    pouch() { tone(520, 0.5, "triangle", 0.1, 190); },
    stall() { tone(196, 0.22, "square", 0.05); },
    thump(good) { tone(good ? 130 : 70, 0.5, "sine", 0.22, 42); if (good) setTimeout(() => tone(1046, 0.5, "sine", 0.1), 180); },
    bird() { tone(2400 + Math.random() * 900, 0.14, "sine", 0.025, 3100); },
  };
}
