# Quality checklist

- Verify exact source/plate resolution, FPS, frame count, crop, and timecode.
- Review line, first opening, maximum opening, head overlap, pre-cross, exact crossing, post-flip, and collapse frames.
- Overlay four labels and measure each fingertip-to-corner error; target <=10 px on reviewed frames.
- Difference-test the region outside the reveal against the source; target zero change apart from codec tolerance.
- Confirm face, silhouette, and background lines continue through the reveal boundary.
- Confirm no corner swap, one-frame spike, bow-tie fill, missing polygon, or front/back reversal.
- Confirm every cross interval stays continuous until three stable resolved frames; reject any one-frame or low-confidence return to `open` inside the crossing motion.
- Inspect the generated `crossIntervals`, `stateTransitions`, and `unstableCrossExitFrames` fields. Require an empty `unstableCrossExitFrames` list.
- Confirm the hand foreground covers border portions that should pass behind fingers.
- Watch the complete output at speed and then inspect the crossing frame by frame.
