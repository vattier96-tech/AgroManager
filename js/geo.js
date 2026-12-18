const R = 6378137;

export function splitField(geometry, bearingDeg, targetHa) {
  const ring = geometry.coordinates[0].slice(0, -1);
  const lat0 = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const lon0 = ring.reduce((a, p) => a + p[0], 0) / ring.length;
  const kx = Math.PI / 180 * R * Math.cos(lat0 * Math.PI / 180), ky = Math.PI / 180 * R;
  const toM = p => [(p[0] - lon0) * kx, (p[1] - lat0) * ky];
  const toLL = p => [p[0] / kx + lon0, p[1] / ky + lat0];
  const pts = ring.map(toM);
  const th = bearingDeg * Math.PI / 180, d = [Math.sin(th), Math.cos(th)];
  const proj = p => p[0] * d[0] + p[1] * d[1];
  const ps = pts.map(proj), lo = Math.min(...ps), hi = Math.max(...ps);
  const area = poly => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const clip = (poly, t, low) => {
    const out = [], inside = p => low ? proj(p) <= t : proj(p) >= t;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) { const k = (t - proj(a)) / (proj(b) - proj(a)); out.push([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]); }
    }
    return out;
  };
  const total = area(pts), target = targetHa * 10000;
  if (!(target > 0)) throw new Error('Nieprawidłowa powierzchnia');
  if (target >= total * 0.999) throw new Error(`Żądane ${targetHa} ha ≥ powierzchnia pola (${(total / 10000).toFixed(2)} ha)`);
  let a = lo, b = hi;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (area(clip(pts, m, true)) < target) a = m; else b = m; }
  const t = (a + b) / 2, part = clip(pts, t, true), rest = clip(pts, t, false);
  if (part.length < 3 || rest.length < 3) throw new Error('Nie udało się podzielić pola');
  const gj = poly => ({ type: 'Polygon', coordinates: [[...poly.map(toLL), toLL(poly[0])]] });
  return {
    part: { geometry: gj(part), area: +(area(part) / 10000).toFixed(2) },
    rest: { geometry: gj(rest), area: +(area(rest) / 10000).toFixed(2) }
  };
}
