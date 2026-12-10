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
/* formwork boards that follow the real outline of a footing made of several boxes: one board per straight face,
   and the boards meet at every corner (butt joint) instead of stopping short or crossing.
   skip: boxes of whatever the footing runs into (another footing, a curve), where there is no face to shutter */
export function outlineBoards(boxes, skip, y0, y1, t = .05) {
  const uniq = a => [...new Set(a.map(v => round(v, 4)))].sort((p, q) => p - q), e = .004;
  const xs = uniq(boxes.flatMap(b => [b[0], b[1]])), zs = uniq(boxes.flatMap(b => [b[2], b[3]]));
  const inAny = (L, x, z) => L.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3]), solid = (x, z) => inAny(boxes, x, z);
  const out = [];
  const scan = (us, vs, at) => {                       // faces that run along u, at each v line
    vs.forEach(v => {
      let r = null; const end = () => { if (r) out.push(r); r = null; };
      for (let i = 0; i < us.length - 1; i++) {
        const um = (us[i] + us[i + 1]) / 2, a = solid(...at(um, v - e)), b = solid(...at(um, v + e));
        let n = a && !b ? 1 : b && !a ? -1 : 0;
        if (n && inAny(skip, ...at(um, v + n * e))) n = 0;
        if (r && r.n === n && n) r.b = us[i + 1]; else { end(); if (n) r = { a: us[i], b: us[i + 1], v, n, at }; }
      }
      end();
    });
  };
  scan(xs, zs, (u, v) => [u, v]); const nx = out.length; scan(zs, xs, (u, v) => [v, u]);
  return out.map((r, k) => {
    const alongX = k < nx; let { a, b } = r;
    [[a, -1], [b, 1]].forEach(([u, d]) => {
      const inn = solid(...r.at(u + d * e, r.v - r.n * e)), outr = solid(...r.at(u + d * e, r.v + r.n * e));
      const cut = inAny(skip, ...r.at(u + d * e, r.v - r.n * e)) || inAny(skip, ...r.at(u + d * e, r.v + r.n * e));   // the face stops against another footing: no corner there
      const convex = !inn && !outr && !cut, concave = outr;
      const move = alongX ? (convex ? t : 0) : (concave ? -t : 0);       // boards along x run through the corner, boards along z butt into them
      if (d < 0) a -= move; else b += move;
    });
    const v0 = r.n > 0 ? r.v : r.v - t, v1 = v0 + t;
    return { box: alongX ? [round(a, 4), round(b, 4), round(v0, 4), round(v1, 4)] : [round(v0, 4), round(v1, 4), round(a, 4), round(b, 4)], y0, y1 };
  });
}
