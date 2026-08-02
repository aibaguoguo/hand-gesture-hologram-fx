# Layering contract

Use this fixed order from back to front:

1. Original source video, always full-frame.
2. Same-timecode effect plate, clipped by two tracked triangles.
3. Perspective-reactive border, shallow side faces, and localized glitch texture.
4. Foreground hand cutout sampled from the original source.
5. Optional debug skeleton and corner labels.

The source and plate must share pixel coordinates. A face entering the reveal must remain the same face at the same scale on both sides of the boundary. Only border geometry and decorative texture may deform with the quadrilateral.

For a normal quad, use triangles `(LI, RI, RT)` and `(LI, RT, LT)`. Preserve the same vertex identities during crossing. Derive inversion from signed area and hand finger direction, never from x sorting.
