---
name: hand-gesture-hologram-fx
description: Track two hands frame by frame and build a spatially aligned hologram reveal whose four corners stay attached to the thumb and index fingertips, including line-to-volume opening, crossed-hand inversion, foreground hand occlusion, and alignment QC. Use for MP4/MOV gesture footage where a window, portal, hologram, or replacement look must reveal the same-timecode source image without stretching a different clip into the hand shape.
---

# Hand Gesture Hologram FX

Create the effect as a tracked reveal of an aligned plate, not as a texture warped into a rectangle.

## Workflow

1. Inspect the source and references. Identify the line, opening, crossing, flip, and collapse phases. Confirm resolution, frame rate, duration, and intended four fingertip identities.
2. Create a same-source effect plate. Keep the source framing, timecode, person, background, and geometry unchanged. Add only hologram treatment such as cyan-magenta grading, scan lines, glow, chromatic aberration, and restrained glitch.
3. Run `scripts/track-hands.mjs` on the source. Provide a MediaPipe `hand_landmarker.task` at `public/hand_landmarker.task` in the current Remotion project. The script writes both 21-point skeletons for every frame.
4. Run `scripts/refine-track.mjs`. It maintains fingertip identity from temporal proximity, interpolates short gaps, smooths points, predicts through brief occlusion, and emits `hidden`, `line`, `open`, `cross`, `flip`, or `collapse`. Its hysteresis classifier latches `cross` through ambiguous or low-confidence frames and releases it only after a stable resolved pose.
5. Copy `assets/remotion-template/GestureHologramLayer.tsx` into the Remotion project and connect the source, aligned plate, and refined track. Reveal the plate with two triangles. Never scale or perspective-warp the source subject into the quadrilateral.
6. Put a hand-foreground mask above the effect so the fingers visibly grip the border. Keep the unmodified source as the bottom layer.
7. Run `scripts/verify-alignment.mjs`, render its requested frames, and inspect every state transition at full resolution.

## Command contract

All scripts accept the common flags `--input`, `--output`, `--start-frame`, `--end-frame`, `--width`, `--height`, and `--fps`. Omitted numeric values are inferred when possible.

```bash
node scripts/track-hands.mjs --input input.mp4 --output raw-track.json --width 1280 --height 720 --fps 30
node scripts/refine-track.mjs --input raw-track.json --output refined-track.json --start-frame 0 --end-frame 341 --width 1280 --height 720 --fps 30
node scripts/verify-alignment.mjs --input refined-track.json --output qc --width 1280 --height 720 --fps 30
```

## Composition rules

- Stack source, aligned effect plate, dynamic reveal, border and sides, then hand foreground.
- Keep source and plate at identical resolution, duration, frame rate, crop, and frame index.
- Bind corners permanently as left index, right index, right thumb, left thumb. Do not re-sort corners by x coordinate after tracking starts.
- When fingertip depth is near zero, show a connecting line. Fade volume in as depth opens.
- Use two triangles during `cross` and `flip` so a self-intersecting quadrilateral cannot fill unpredictably.
- Keep `cross` latched after entry. Never return to `open` from a single-frame direction change; require three high-confidence, non-interpolated resolved frames.
- Flip border direction, visible side faces, and local glitch treatment together with the tracked orientation.
- Preserve the source outside the reveal pixel-for-pixel.

Read `references/track-schema.md` before changing track data, `references/layering.md` before composing, and `references/quality-checklist.md` before delivery.

## Failure modes

- A floating fixed rectangle means the corners are not driven by fingertips.
- A second head or sliding background means another clip was warped into the reveal instead of using a same-timecode plate.
- Corner swaps at crossing mean identity was recomputed from left/right screen position.
- Effect over the palms means the hand foreground mask is missing or too narrow.
- A disappearing or solid bow-tie fill means the crossed shape was not split into two triangles.
- A brief return to a normal rectangle during a crossing means the state classifier lacks hysteresis or released before the resolved pose was stable.
- Jitter usually comes from low-confidence single-frame detections; interpolate only short gaps and smooth without adding noticeable lag.

## Acceptance

Require approximately 10 px or less fingertip-to-corner error on key frames. Inspect line, open, head overlap, pre-cross, exact cross, post-flip, and collapse. Confirm no black frames, corner jumps, layer inversion, duplicate subject, or visual change outside the reveal.
