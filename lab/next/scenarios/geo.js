/* Geometry helpers for scenario files (plan coordinates in metres: x right, z down the drawing). */
export const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
/* walk along a straight edge from a to b: point at distance s, offset o to the left-hand normal */
export function along(a, b, s, o = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  return [round(a[0] + ux * s - uz * o), round(a[1] + uz * s + ux * o)];
}
/* a hedge run of length len starting s along edge a→b, set o metres inside */
export const run = (a, b, s, len, o) => [along(a, b, s, o), along(a, b, s + len, o)];
/* trench / wall boxes for every edge of a rectilinear outline.
   inside: offset from the external face to the centre line (½ wall), w: box width */
export function edgeBoxes(poly, inset, w, y0, y1) {
  const n = poly.length, out = [];
  const area = poly.reduce((s, [x, z], i) => { const [x2, z2] = poly[(i + 1) % n]; return s + x * z2 - x2 * z; }, 0);
  const sgn = area > 0 ? 1 : -1;                         // interior side of each edge
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sgn, nz = ux * sgn;
    const cx = (a[0] + b[0]) / 2 + nx * inset, cz = (a[1] + b[1]) / 2 + nz * inset;
    const hx = Math.abs(ux) * L / 2 + Math.abs(nx) * w / 2, hz = Math.abs(uz) * L / 2 + Math.abs(nz) * w / 2;
    out.push({ L: round(L), box: [round(cx - hx), round(cx + hx), round(cz - hz), round(cz + hz)], y0, y1 });
  }
  return out;
}
/* two thin side boards along the long sides of a box (formwork) */
export function sides(box, y0, y1, t = .05) {
  const [x0, x1, z0, z1] = box;
  return (x1 - x0) >= (z1 - z0)
    ? [{ box: [x0, x1, z0 - t, z0], y0, y1 }, { box: [x0, x1, z1, z1 + t], y0, y1 }]
    : [{ box: [x0 - t, x0, z0, z1], y0, y1 }, { box: [x1, x1 + t, z0, z1], y0, y1 }];
}
export const withY = (parts, y0, y1) => parts.map(p => Object.assign({}, p, { y0, y1 }));
