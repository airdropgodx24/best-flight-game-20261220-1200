// Keyboard + mouse input for KESTREL POST.
// Arrows / WASD pitch and bank, R/F (or Shift/Ctrl) work the throttle,
// SPACE drops a mail pouch, C swaps chase/cockpit, Enter restarts.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const drag = { on: false, x: 0, y: 0, dx: 0, dy: 0 };

  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (k === "c" && !e.repeat) hooks.toggleCamera();
    if (k === "enter" && !e.repeat) hooks.restart();
    if (k === " " && !e.repeat) hooks.drop();
    if (k === "m" && !e.repeat) hooks.toggleMute();
    keys.add(k);
    hooks.wake();
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener("pointerdown", (e) => {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.dx = 0; drag.dy = 0;
    canvas.setPointerCapture(e.pointerId);
    hooks.wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag.on) return;
    drag.dx = (e.clientX - drag.x) / 130;
    drag.dy = (e.clientY - drag.y) / 130;
  });
  const release = () => { drag.on = false; drag.dx = 0; drag.dy = 0; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    hooks.wheelThrottle(e.deltaY < 0 ? 0.06 : -0.06);
    hooks.wake();
  }, { passive: false });

  const clamp = (v) => Math.max(-1, Math.min(1, v));
  return {
    read() {
      let pitch = 0, roll = 0, throttleDelta = 0;
      if (keys.has("arrowup") || keys.has("w")) pitch += 1;
      if (keys.has("arrowdown") || keys.has("s")) pitch -= 1;
      if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
      if (keys.has("arrowright") || keys.has("d")) roll += 1;
      if (keys.has("r") || keys.has("shift")) throttleDelta += 1;
      if (keys.has("f") || keys.has("control")) throttleDelta -= 1;
      if (drag.on) { roll += drag.dx; pitch -= drag.dy; }
      return { pitch: clamp(pitch), roll: clamp(roll), throttleDelta };
    },
  };
}
