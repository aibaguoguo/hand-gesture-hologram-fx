# Track data schema

The refined JSON root contains `width`, `height`, `fps`, `frameCount`, and `frames`.

Each frame contains:

- `frame`: zero-based source frame.
- `confidence`: 0–1 aggregate confidence.
- `leftLandmarks`, `rightLandmarks`: 21 `{x,y,z,visibility}` points or `null`.
- `leftIndex`, `leftThumb`, `rightIndex`, `rightThumb`: stable fingertip identities copied from landmarks 8 and 4.
- `quad`: the ordered points `[leftIndex,rightIndex,rightThumb,leftThumb]`.
- `depth`: mean thumb-to-index distance of both hands in pixels.
- `span`: mean distance between matching fingertips across hands.
- `signedArea`: signed shoelace area of the ordered quad.
- `state`: `hidden`, `line`, `open`, `cross`, `flip`, or `collapse`.
- `interpolated`: true when any required point came from gap repair.

Do not reinterpret `left` and `right` as current screen position after initial identity assignment. They are temporal track identities.

`cross` is a latched temporal state, not an instantaneous geometry label. Enter it after two consecutive crossing-evidence frames and keep it across low-confidence or interpolated frames. Exit only after three consecutive frames have matching finger direction, normalized absolute area of at least 0.75, confidence of at least 0.8, and no interpolation. Emit `flip` for one frame before the resolved `open` interval only when an opposite signed-area orientation persisted during the crossing.
