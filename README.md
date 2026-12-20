# KESTREL POST — a mail plane threading glowing target rings over a flooded mangrove delta at dawn

The dawn mail run: thread eight glowing rings over tidal channels, stilt
villages and fishing boats, drop mail pouches on the villages below, then
land on the lantern-lit sand-spit strip before the light goes flat.

## Play

Open `game/index.html` in a desktop browser — fully offline, no build step,
no assets, no library. Or serve this folder with any static server.

- **↑ / ↓ or W/S** — pitch (climb / descend; too slow and the wing stalls)
- **← / → or A/D** — bank to turn; dragging the mouse steers too
- **R / F** (or mouse wheel) — throttle
- **SPACE** — drop a mail pouch (bonus over a stilt village)
- **C** — chase / cockpit view, with lit gauges in the cockpit
- **M** — mute, **Enter** — fly the run again

Score comes from centred rings, pouch deliveries, a soft centred landing
and a fast time. Touch-and-go on the strip before the rings are done;
ditch in a channel or clip the mangroves and the run ends.

## Build

Plain canvas 2D with a small 3D projector (`game/src/render.js`), a
deterministic delta (`world.js`), an arcade flight model with stall and
landing grading (`flight.js`), HUD with compass tape and delta chart
(`hud.js`), and synthesised engine/chime/birdsong audio (`audio.js`).
`main.ts` hands the game in via the kit's vendored `buildDossier`.

MIT licensed. Original idea, art, sound and names.
