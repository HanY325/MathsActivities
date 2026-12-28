/* Draws the diagrams, for the games and the handouts.
   diagramFor(question) reads the question's words and numbers and returns a picture (SVG text), or "" if none suits it.
   So a diagram always matches its question: change the numbers in the questions folder and the picture changes too.
   Pictures show only what the question tells you. Anything to be found is marked "?" (or with the question's own letter). */
"use strict";
const diagramFor = (() => {
  const PI = Math.PI, rad = (d) => d * PI / 180, deg = (r) => r * 180 / PI;
  const cos = (d) => Math.cos(rad(d)), sin = (d) => Math.sin(rad(d));
  const at = (p, d, r) => [p[0] + r * cos(d), p[1] + r * sin(d)];            // r away from p, in direction d
  const mid = (a, b, t = .5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dir = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mod = (x, m = 360) => ((x % m) + m) % m;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const centre = (ps) => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
  const num = (s) => { const m = /^(-?[\d.]+)(?:\/([\d.]+))?/.exec(String(s).replace("−", "-")); return m ? m[1] / (m[2] || 1) : NaN; };
  const f = (x) => Math.round(x * 10) / 10;
  const meet = (p, a, q, b) => {                                             // where two directed lines cross
    const [c, s, u, v] = [cos(a), sin(a), cos(b), sin(b)], k = c * v - s * u;
    const t = ((q[0] - p[0]) * v - (q[1] - p[1]) * u) / k;
    return [p[0] + t * c, p[1] + t * s];
  };
  const HI = "var(--dhi,#2f5dba)", FILL = "var(--dfill,#dfe8fa)";

  /* ---------- A picture. y goes up, as in maths ---------- */
  class Pic {
    constructor() { this.s = ""; this.top = ""; this.b = [1e9, 1e9, -1e9, -1e9]; this.words = []; this.ink = []; }
    see(x, y, w = 0, h = 0) { const b = this.b; b[0] = Math.min(b[0], x - w); b[1] = Math.min(b[1], -y - h); b[2] = Math.max(b[2], x + w); b[3] = Math.max(b[3], -y + h); }
    path(ps, o = {}) {
      ps.forEach((p) => this.see(...p));
      if (!/dgrid/.test(o.stroke) && o.stroke !== "none") for (let i = o.open ? 1 : 0; i < ps.length; i++) {
        const a = ps[(i || ps.length) - 1], b = ps[i], n = Math.ceil(dist(a, b) / 6) || 1;
        for (let j = 0; j <= n; j++) this.ink.push(mid(a, b, j / n));
      }
      this.s += `<path d="M${ps.map((p) => f(p[0]) + " " + f(-p[1])).join("L")}${o.open ? "" : "Z"}" fill="${o.open ? "none" : o.fill || FILL}" ${this.pen(o)}/>`;
      return this;
    }
    pen(o) { return `stroke="${o.hi ? HI : o.stroke || "currentColor"}" stroke-width="${o.w || (o.hi ? 3 : 2)}"${o.dash ? ' stroke-dasharray="6 5"' : ""} stroke-linejoin="round" stroke-linecap="round"`; }
    line(a, b, o = {}) { return this.path([a, b], { ...o, open: true }); }
    arrow(a, b, o = {}) { this.line(a, b, o); return this.head(b, dir(a, b), o); }
    head(p, d, o = {}) { const k = o.k || 9; return this.path([at(p, d + 155, k), p, at(p, d - 155, k)], { ...o, dash: 0, open: true }); }
    circle(c, r, o = {}) { this.see(c[0], c[1], r, r); this.s += `<circle cx="${f(c[0])}" cy="${f(-c[1])}" r="${f(r)}" fill="${o.fill || FILL}" ${this.pen(o)}/>`; return this; }
    ell(c, rx, ry, o = {}) { this.see(c[0], c[1], rx, ry); this.s += `<ellipse cx="${f(c[0])}" cy="${f(-c[1])}" rx="${f(rx)}" ry="${f(ry)}" fill="${o.fill || "none"}" ${this.pen(o)}/>`; return this; }
    dot(p, o = {}) { this.see(p[0], p[1], 4, 4); this.ink.push(p); this.top += `<circle cx="${f(p[0])}" cy="${f(-p[1])}" r="${o.r || 4}" fill="${o.fill || HI}"/>`; return this; }
    curve(c, r, a, b, o = {}) {                                              // arc from direction a round to b
      const n = Math.max(6, Math.ceil(Math.abs(b - a) / 5)), ps = [];
      for (let i = 0; i <= n; i++) ps.push([c[0] + (o.rx || r) * cos(a + (b - a) * i / n), c[1] + r * sin(a + (b - a) * i / n)]);
      return o.pie ? this.path([c, ...ps], o) : this.path(ps, { open: !o.shut, ...o });
    }
    /* Put a label at whichever of these places is clearest of other labels and lines (the first, if several are) */
    best(places, t, o = {}, from) {
      const z = o.z || 19, w = (String(t).replace(/[(),. °-]/g, "").length * .3 + String(t).replace(/[^(),. °-]/g, "").length * .19) * z, h = z * .5;
      const cost = (p) => this.words.reduce((s, b) => s + (Math.abs(b[0] - p[0]) < b[2] + w && Math.abs(b[1] - p[1]) < b[3] + h ? 100 : 0), 0) + this.ink.filter((q) => Math.abs(q[0] - p[0]) < w && Math.abs(q[1] - p[1]) < h).length + (from && this.crosses(from, p) ? 60 : 0);
      let win = places[0], low = Infinity;
      places.forEach((p) => { const c = cost(p); if (c < low) { low = c; win = p; } });
      return this.text(win, t, o);
    }
    crosses(a, b) { return this.ink.some((q) => { const L = dist(a, b), u = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L; return u > 0 && u < L && Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / L < 3.2; }); }
    round(p, dirs, t, gap = 7, o = {}) {                                     // label a point, trying these directions in turn
      const z = o.z || 19, w = String(t).length * z * .29, h = z * .5;
      return this.best([gap, gap + 5].flatMap((g) => dirs.map((d) => at(p, d, g + Math.abs(cos(d)) * w + Math.abs(sin(d)) * h))), t, o);
    }
    text(p, t, o = {}) {
      t = String(t);
      const z = o.z || 19, w = t.length * z * .29, un = t === "?";
      this.see(p[0], p[1], w + 2, z * .55); this.words.push([p[0], p[1], w * .95, z * .4]);
      const body = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/(^|[^A-Za-z])([a-zA-Z])(?![A-Za-z])/g, (m, a, b) => (/^[mABCDOPNM]$/.test(b) || a === "/" || (b === "s" && a === "(")) && !(o.it && b !== "m") ? m : a + `<tspan class="v">${b}</tspan>`);
      this.top += `<text x="${f(p[0])}" y="${f(-p[1] + z * .35)}" font-size="${z}"${un || o.bold ? ' font-weight="800"' : ""}${un || o.hi ? ` fill="${HI}"` : ""}>${body}</text>`;
      return this;
    }
    near(p, d, t, gap = 8, o = {}) {                                         // label just beyond p, in direction d
      if (t == null || t === "") return this;
      const z = o.z || 19, k = gap + Math.abs(cos(d)) * String(t).length * z * .29 + Math.abs(sin(d)) * z * .5;
      return this.text(at(p, d, k), t, o);
    }
    lead(p, q, t) { return this.arrow(p, q, { w: 1.4, k: 6 }).round(p, [dir(q, p), 0, 90], t, 4, { z: 18 }); }   // a label outside, with an arrow to where it belongs
    side(a, b, t, from, o) {                                                 // label the side ab, on the far side from a point
      if (t == null || t === "") return this;
      const m = mid(a, b); let d = dir(a, b) + 90;
      if (from && cos(d) * (from[0] - m[0]) + sin(d) * (from[1] - m[1]) > 0) d += 180;
      return this.near(m, d, t, 6, o);
    }
    ticks(a, b, n = 1) { const d = dir(a, b), m = mid(a, b); for (let i = 0; i < n; i++) { const p = at(m, d, (i - (n - 1) / 2) * 6); this.line(at(p, d + 90, 6), at(p, d - 90, 6)); } return this; }
    par(a, b, n = 1) { const d = dir(a, b), m = mid(a, b); for (let i = 0; i < n; i++) this.head(at(m, d, 4 + (i - (n - 1) / 2) * 7), d, { k: 8 }); return this; }
    angle(v, a, b, t, o = {}) {                                              // from direction a, anticlockwise to b
      let s = mod(b - a); if (!s) s = 360;
      if (o.square || (s === 90 && !t)) { const k = o.k || 13; this.path([at(v, a, k), at(at(v, a, k), b, k), at(v, b, k)], { open: true }); return this; }
      const r = o.r || (s < 30 ? 40 : s < 50 ? 32 : s > 180 ? 20 : 25), z = o.z || 18;
      this.curve(v, r, a, a + s, { hi: true, w: 2.4 });
      if (t == null || t === "") return this;
      const m = a + s / 2, w = String(t).length * z * .29, h = z * .5;
      let d = r + 5 + Math.abs(cos(m)) * w + Math.abs(sin(m)) * h;
      if (s < 150) {                                                         // far enough out to sit between the two lines
        const need = [a, a + s].map((e) => (Math.abs(sin(e)) * w + Math.abs(cos(e)) * h + 2) / sin(s / 2));
        d = clamp(Math.max(...need), d, Math.max(d, o.most || 96));
      }
      return this.best([0, 4, 8, 12, 16, 20, -4, -8].map((e) => at(v, m, d + e)), t, { z, ...o }, at(v, m, r + 4));
    }
    corner(v, p, q, t, o) {                                                  // the angle inside the corner p-v-q (null: leave it unmarked)
      if (t === null) return this;
      const a = dir(v, p), b = dir(v, q);
      return mod(b - a) <= 180 ? this.angle(v, a, b, t, o) : this.angle(v, b, a, t, o);
    }
    done(alt, least = 120) {
      (this.later || []).forEach(([q, t, z]) => {
        const w = String(t).length * z * .3 + 4, h = z * .42 + 3;
        if (!this.words.some((b) => Math.abs(b[0] - q[0]) < b[2] + w && Math.abs(b[1] - q[1]) < b[3] + h) && !this.ink.some((i) => Math.abs(i[0] - q[0]) < w - 3 && Math.abs(i[1] - q[1]) < h - 2)) this.text(q, t, { z });
      });
      const g = 5; let [x, y, X, Y] = this.b; x -= g; y -= g; X += g; Y += g;
      const w = Math.max(X - x, least && 190), h = Math.max(Y - y, least); x -= (w - X + x) / 2; y -= (h - Y + y) / 2;
      return `<svg class="diagram" role="img" aria-label="${alt || "Diagram"}" viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}" style="--w:${f(w)};--h:${f(h)}" text-anchor="middle">${this.s}${this.top}</svg>`;
    }
  }
  const pic = () => new Pic();
  function fit(ps, W = 210, H = 140) {                                       // scale points to fill a box
    const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
    const k = Math.min(W / (Math.max(...xs) - x || 1), H / (Math.max(...ys) - y || 1));
    return ps.map((p) => [(p[0] - x) * k, (p[1] - y) * k]);
  }

  /* ---------- Angles ---------- */
  const lin = (e) => { const m = /^(-?\d*)x\s*([+-]\s*\d+)?$/.exec(e.trim()); return m ? [m[1] === "" ? 1 : m[1] === "-" ? -1 : +m[1], m[2] ? +m[2].replace(/\s/g, "") : 0] : [0, num(e)]; };
  const solve = (es, total) => { const l = es.map(lin), x = (total - l.reduce((s, e) => s + e[1], 0)) / l.reduce((s, e) => s + e[0], 0); return l.map(([a, b]) => a * x + b); };
  const list = (s) => s.split(/\s*,\s*|\s+and\s+/).filter(Boolean);
  const degs = (es) => es.map((e) => (/x/.test(e) && /[+-]/.test(e) ? e : e));

  function fan(labels, sizes, round) {
    const p = pic(), O = [0, 0]; let a = 0;
    if (!round) p.line([-115, 0], [115, 0]);
    sizes.forEach((s, i) => { if (round || i) p.line(O, at(O, a, 95)); p.angle(O, a, a + s, labels[i], { r: 22 + (i % 2) * 8, most: 80 }); a += s; });
    return p.dot(O, { r: 3, fill: "currentColor" }).done("Angles " + (round ? "around a point" : "on a straight line"));
  }
  function cross(t, where, a, b) {
    const p = pic(), O = [0, 0], tilt = -t / 2 + (t > 90 ? 90 : 0);
    const u = tilt, v = tilt + t;
    [u, v].forEach((d) => p.line(at(O, d, 105), at(O, d + 180, 105)));
    p.angle(O, u, v, a);
    return (where === "next" ? p.angle(O, v, u + 180, b) : p.angle(O, u + 180, v + 180, b)).done("Two straight lines crossing");
  }
  function triangle(A, B, C) {                                               // A left, B right, C top
    return fit([[0, 0], [1, 0], meet([0, 0], A, [1, 0], 180 - B)], 215, 150);
  }
  function triAngles(sizes, labels, o = {}) {
    const order = [0, 1, 2].sort((i, j) => sizes[i] - sizes[j]);             // biggest angle at the top, so the base is the longest side
    const [i, j, k] = o.keep ? [0, 1, 2] : [order[0], order[1], order[2]];
    const T0 = triangle(sizes[i], sizes[j], sizes[k]), T = T0[1][0] < 95 ? T0.map((v) => [v[0] * 1.3, v[1] * 1.3]) : T0, p = pic().path(T), L = [labels[i], labels[j], labels[k]];
    T.forEach((v, n) => p.corner(v, T[(n + 1) % 3], T[(n + 2) % 3], L[n], T0[1][0] < 95 ? { most: 84, z: 15, r: 20 } : { most: 84 }));
    return [p, T];
  }
  const isosceles = (base, top, lb, lt) => { const [p, T] = triAngles([base, base, top], [lb[0], lb[1], lt], { keep: true }); return p.ticks(T[0], T[2]).ticks(T[1], T[2]).done("Isosceles triangle"); };
  function exterior(a, b, la, lb) {
    const c = 180 - a - b, T = triangle(a, c, b), p = pic();
    p.path(T).line(T[1], [T[1][0] + 75, 0]);
    p.corner(T[0], T[1], T[2], la).corner(T[2], T[0], T[1], lb).angle(T[1], 0, 180 - c, "?");
    return p.done("Triangle with one side extended");
  }
  function quad(sizes, labels) {
    let best, score = -1;
    const [A, B, , D] = sizes;
    for (let l = .3; l < 1.8; l += .05) {
      const P = [0, 0], Q = [1, 0], S = at(P, A, l), R = meet(S, A + 180 + D, Q, 180 - B);
      const ps = [P, Q, R, S], e = ps.map((q, i) => dist(q, ps[(i + 1) % 4]));
      if (R.some((x) => Math.abs(x) > 5) || sin(180 - B) * R[1] <= 0) continue;
      if (ps.some((q, i) => { const n = ps[(i + 1) % 4], m = ps[(i + 2) % 4]; return (n[0] - q[0]) * (m[1] - n[1]) - (n[1] - q[1]) * (m[0] - n[0]) <= 0; })) continue;
      const sc = Math.min(...e) / Math.max(...e); if (sc > score) { score = sc; best = ps; }
    }
    if (!best) return "";
    const T = fit(best, 235, 175), p = pic().path(T);
    T.forEach((v, i) => p.corner(v, T[(i + 1) % 4], T[(i + 3) % 4], labels[i], { z: 17, r: 20 }));
    return p.done("Quadrilateral");
  }
  function parallelogramAngles(t, where) {
    const s = 88, T = [[0, 0], [140, 0], [140 + s * cos(t), s * sin(t)], [s * cos(t), s * sin(t)]], p = pic().path(T);
    p.corner(T[0], T[1], T[3], t + "°");
    where === "opposite" ? p.corner(T[2], T[1], T[3], "?") : p.corner(T[1], T[0], T[2], "?");
    return p.par(T[0], T[1]).par(T[3], T[2]).par(T[0], T[3], 2).par(T[1], T[2], 2).done("Parallelogram");
  }
  function oneAngle(t) { const p = pic(), O = [0, 0]; return p.line(O, [100, 0]).line(O, at(O, t, 100)).angle(O, 0, t, t + "°").done("An angle"); }

  /* a and b are the labels: a sits above the lower parallel line, b goes where the name says */
  function parallels(t, kind, a, b, o = {}) {
    const p = pic(), h = Math.max(String(a || "").length, String(b || "").length) > 4 ? 112 : kind === "co-interior" && b ? 106 : 74, dx = h / Math.tan(rad(t)), P = [-dx / 2, 0], Q = [dx / 2, h], w = Math.max(112, Math.abs(dx) / 2 + 48);
    const mark = (s, tt) => (tt === null ? 0 : p.angle(...s, tt, { most: 70 }));
    p.line([-w, 0], [w, 0]).line([-w, h], [w, h]).line(at(P, t + 180, 44 / Math.max(.6, sin(t))), at(Q, t, 44 / Math.max(.6, sin(t))), { hi: o.hi });
    [0, h].forEach((y) => p.head([w - 22, y], 0, { k: 9 }));
    if (kind === "none") return p.done("A line crossing two parallel lines");
    mark([P, 0, t], a);
    if (kind === "corresponding") mark([Q, 0, t], b);
    if (kind === "alternate") mark([Q, 180, 180 + t], b);
    if (kind === "co-interior") mark([Q, 180 + t, 360], b);
    if (kind === "opposite") mark([P, 180, 180 + t], b);
    if (o.r) mark([Q, 180 + t, 360], o.r);
    return p.done("A line crossing two parallel lines");
  }
  const KIND = (s) => (/co-?interior/i.test(s) ? "co-interior" : /alternate/i.test(s) ? "alternate" : "corresponding");
  function between(a, b) {
    const h = 92, V = [0, h], L = [-h / Math.tan(rad(a)), 0], R = [h / Math.tan(rad(b)), 0], w = Math.max(110, -L[0] + 25, R[0] + 25), p = pic();
    p.path([V, L, R]).line([-w, h], [w, h]).line([-w, 0], [w, 0]);
    [0, h].forEach((y) => p.head([w - 8, y], 0, { k: 9 }));
    return p.angle(V, 180, 180 + a, a + "°").angle(V, 360 - b, 360, b + "°").angle(V, 180 + a, 360 - b, "?", { r: 20 }).done("Triangle between parallel lines");
  }

  /* ---------- Polygons ---------- */
  const SIDES = { triangle: 3, quadrilateral: 4, square: 4, pentagon: 5, hexagon: 6, heptagon: 7, octagon: 8, nonagon: 9, decagon: 10, dodecagon: 12 };
  const sides = (s) => +(/(\d+)-sided/.exec(s) || [])[1] || SIDES[(/(pentagon|hexagon|heptagon|octagon|nonagon|dodecagon|decagon)/.exec(s) || [])[1]];
  const regular = (n, r = 78, O = [0, 0]) => Array.from({ length: n }, (_, i) => at(O, -90 - 180 / n + i * 360 / n, r));
  function polygon(n, what) {
    if (n > 12) return what ? vertexOnly(180 - 360 / n, what === "in" ? "?" : "", what === "out" ? "?" : "") : "";
    const T = regular(n), p = pic();
    if (what === "all") T.forEach((v, i) => { const d = dir(v, T[(i + 1) % n]); p.line(T[(i + 1) % n], at(T[(i + 1) % n], d, 30), { w: 1.6 }); });
    if (what === "out") p.line(T[1], [T[1][0] + 58, T[1][1]], { dash: 1 });
    p.path(T);
    if (what === "all") T.forEach((v, i) => { const d = dir(T[(i + n - 1) % n], v); p.angle(v, d, dir(v, T[(i + 1) % n]), "", { r: 15 }); });
    if (what === "in") p.corner(T[0], T[1], T[n - 1], "?", { r: 20 });
    if (what === "out") p.angle(T[1], 0, 360 / n, "?", { r: 32, most: 60 });
    return p.done("Polygon with " + n + " sides");
  }
  function vertexOnly(inside, a, b) {                                        // two sides of a polygon that carries on
    const e = 180 - inside, V = [0, 0], L = [-88, 0], R = at(V, e, 88), p = pic();
    const l = at(L, 180 - e, 34), r = at(R, 2 * e, 34);
    p.path([l, L, V, R, r], { stroke: "none", fill: FILL }).line(L, V).line(V, R).line(L, l, { dash: 1 }).line(R, r, { dash: 1 });
    if (b) p.line(V, [80, 0], { dash: 1 }).angle(V, 0, e, b, { r: 48, most: 90 });
    if (a) p.angle(V, e, 180, a, { r: 20 });
    return p.done("Part of a regular polygon");
  }
  function polygonAngles(given) {
    const n = given.length + 1, all = [...given, (n - 2) * 180 - given.reduce((s, x) => s + x, 0)];
    let d = 0; const ds = all.map((_, i) => { const e = d; d += 180 - all[(i + 1) % n]; return e; });
    let xx = 0, xy = 0, yy = 0, X = 0, Y = 0;                                // side lengths as equal as they can be while still closing up
    ds.forEach((a) => { const c = cos(a), s = sin(a); xx += c * c; xy += c * s; yy += s * s; X += c; Y += s; });
    const k = xx * yy - xy * xy, u = (yy * X - xy * Y) / k, v = (xx * Y - xy * X) / k;
    const len = ds.map((a) => 1 - u * cos(a) - v * sin(a));
    if (len.some((l) => l < .15)) return "";
    let q = [0, 0]; const ps = ds.map((a, i) => { const o = q; q = at(q, a, len[i]); return o; });
    const T = fit(ps, 220, 185), p = pic().path(T);
    T.forEach((t, i) => p.corner(t, T[(i + 1) % n], T[(i + n - 1) % n], i < n - 1 ? all[i] + "°" : "?", { r: 15, z: 16 }));
    return p.done("Polygon with " + n + " sides");
  }

  /* ---------- Circle theorems ---------- */
  const O = [0, 0], R = 84;
  const name = (p, v, t, d) => p.near(v, d == null ? dir(O, v) : d, t, 6, { bold: true });
  function atCentre(c, lc, le) {
    const A = at(O, 270 - c / 2, R), B = at(O, 270 + c / 2, R), C = at(O, 78, R), p = pic().circle(O, R);
    p.path([A, C, B], { open: true }).path([A, O, B], { open: true }).dot(O, { r: 3, fill: "currentColor" });
    return p.corner(C, A, B, le, c < 75 ? { z: 15, r: 30 } : {}).angle(O, 270 - c / 2, 270 + c / 2, lc, { r: 17 }).round(O, c > 100 ? [90, 180, 0] : [180, 0, 90], "O", c < 75 ? 27 : 5).done("Angle at the centre and at the circumference");
  }
  function semicircleAngle(a, la, lb, lc) {
    const A = [-R, 0], B = [R, 0], C = at(O, 2 * a, R), p = pic().circle(O, R);
    p.path([A, B, C], { fill: "none" }).dot(O, { r: 3, fill: "currentColor" });
    return name(name(name(p, A, "A"), B, "B"), C, "C").corner(A, B, C, la).corner(B, A, C, lb).corner(C, A, B, lc).done("Triangle in a semicircle");
  }
  function segment(a, lc, ld) {
    const w = 2 * a, A = at(O, 270 - w / 2, R), B = at(O, 270 + w / 2, R), g = 360 - w, C = at(O, 270 + w / 2 + g * .68, R), D = at(O, 270 + w / 2 + g * .3, R), p = pic().circle(O, R);
    p.path([A, C, B], { open: true }).path([A, D, B], { open: true });
    [[A, "A"], [B, "B"], [C, "C"], [D, "D"]].forEach(([v, t]) => name(p, v, t));
    return p.corner(C, A, B, lc).corner(D, A, B, ld).done("Angles in the same segment");
  }
  function cyclic(a, b, L) {
    const lo = Math.max(0, 2 * a + 2 * b - 360), hi = Math.min(2 * a, 2 * b), y = (lo + hi) / 2, arcs = [360 - 2 * a - 2 * b + y, 2 * a - y, y];
    let t = 270 - arcs[0] / 2; const T = [at(O, t, R)]; arcs.forEach((s) => { t += s; T.push(at(O, t, R)); });
    const p = pic().circle(O, R).path(T, { fill: "none" });
    T.forEach((v, i) => { name(p, v, "ABCD"[i]); p.corner(v, T[(i + 1) % 4], T[(i + 3) % 4], L[i], { r: 15, z: 16 }); });
    return p.done("Cyclic quadrilateral");
  }
  function tangents(ang, L) {                                                // both tangents from P; ang is angle APB
    ang = Math.min(ang, 92);                                                  // any wider and the angle at P has no room for its label
    const r = L.a != null && ang > 78 ? 78 : L.a != null && ang > 55 ? 92 : ang > 60 ? 74 : 58, d = Math.min(r / sin(ang / 2), 190), c = 90 - ang / 2, A = at(O, c, r), B = at(O, -c, r), P = [d, 0], p = pic().circle(O, r);
    p.line(P, at(A, dir(P, A), 26)).line(P, at(B, dir(P, B), 26));
    if (L.o != null) p.path([A, O, B], { open: true }).dot(O, { r: 3, fill: "currentColor" }).near(O, 180, "O", 6, { bold: true });
    if (L.a != null) p.line(A, B);
    if (L.o) p.angle(O, -c, c, L.o, { r: 16 });
    if (L.p && L.a && ang > 78) p.corner(P, A, B, "", { r: 17 }).lead([d + 20, 40], [d - 9, 3], L.p);
    else if (L.p) p.corner(P, A, B, L.p, ang > 55 ? { r: 14, z: 17 } : {});
    if (L.a) { const y = A[1] - 31; p.corner(A, B, P, "", { r: 18 }).text([(A[0] + Math.sqrt(r * r - y * y)) / 2, y], L.a, { z: 17 }); }   // between the chord and the circle
    if (L.tick) p.ticks(P, A).ticks(P, B);
    return name(name(name(p, A, "A"), B, "B"), P, "P").done("Two tangents to a circle");
  }
  function tangentRadius(aop, lo, lp, la) {
    aop = clamp(aop, 38, 62); const r = aop > 55 ? 66 : 84, P0 = [r / cos(aop), 0], A = at(O, aop, r), p = pic().circle(O, r);
    p.path([O, A, P0], { fill: "none" }).line(A, at(A, dir(P0, A), 30)).dot(O, { r: 3, fill: "currentColor" });
    name(name(p.near(O, 200, "O", 6, { bold: true }), A, "A"), P0, "P");
    return p.corner(O, P0, A, lo, { r: 20, z: 16 }).corner(P0, A, O, lp, { r: 20, z: 17 }).corner(A, O, P0, la).done("Tangent and radius");
  }
  function alternate(t, cab, L) {
    const A = [0, -R], B = at(O, 270 + 2 * t, R), C = cab ? at(O, 270 + 2 * t + 2 * cab, R) : at(O, 270 + 2 * t + (360 - 2 * t) * .5, R), p = pic().circle(O, R);
    p.path([A, B, C], { fill: "none" }).line([-105, -R], [105, -R]);
    name(name(name(p, B, "B"), C, "C"), A, "A");
    p.angle(A, 0, t, "", { r: 34 }).text([76, -R + 12], t + "°", { z: 17 }).corner(C, A, B, L.c).corner(B, A, C, L.b);
    if (cab) p.angle(A, t, t + cab, cab + "°", { r: 26, z: 17 });
    return p.done("Tangent and chord");
  }

  /* ---------- Right-angled triangles and lengths ---------- */
  function right(w, h, L = {}) {                                             // angle x is bottom left: adjacent along the bottom, opposite up the side
    const r = clamp(h / w, .36, 1.5), W = Math.min(190, 135 / r), T = [[0, 0], [W, 0], [W, W * r]], g = centre(T), p = pic().path(T);
    p.angle(T[1], 90, 180, "", { square: 1 }).side(T[0], T[1], L.adj, g).side(T[1], T[2], L.opp, g).side(T[0], T[2], L.hyp, g);
    if (L.x) p.corner(T[0], T[1], T[2], L.x);
    return p.done("Right-angled triangle");
  }
  function ladder(run, up, L) {
    const r = clamp(up / run, .4, 2.1), H = Math.min(135, 170 * r), W = H / r, p = pic(), F = [-W, 0], T = [0, H];
    p.line([-W - 34, 0], [0, 0]).line([0, 0], [0, H + 26], { w: 3 });
    for (let y = 4; y < H + 26; y += 13) p.line([0, y], [9, y + 9], { w: 1.2 });
    p.line(F, T, { hi: true, w: 4 }).angle(O, 90, 180, "", { square: 1 }).side(F, T, L.hyp, O).side(F, O, L.adj, T);
    if (L.opp) p.near([10, H / 2], 0, L.opp, 6);
    if (L.x) p.corner(F, O, T, L.x);
    return p.done("Ladder against a wall");
  }
  function tower(L) {
    const T = right.bind(null), p = pic(), W = 165, H = clamp(W * Math.tan(rad(num(L.x))), 45, 145), A = [0, 0], B = [W, 0], C = [W, H];
    p.line([-12, 0], [W + 30, 0]).path([B, [W + 22, 0], [W + 22, H], C]).line(A, C, { dash: 1 });
    return p.corner(A, B, C, L.x).side(A, B, L.adj, C).near([W + 24, H / 2], 0, L.opp, 5).done("Tower");
  }
  function journey(up, across, lu, la, ld, from = "Start") {
    const [S, C, E] = fit([[0, 0], [0, up], [across, up]], 170, 130), p = pic();
    p.arrow(S, C).arrow(C, E).line(S, E, { dash: 1, hi: true }).dot(S).side(S, C, lu, E).side(C, E, la, S).side(S, E, ld, C);
    return p.near(S, -90, from, 8, { z: 16 }).angle(C, 270, 360, "", { square: 1 }).done("Journey north then east");
  }
  function rect(w, h, L) {
    const r = clamp(h / w, .4, 1.1), W = Math.min(190, 125 / r), H = W * r, T = [[0, 0], [W, 0], [W, H], [0, H]], c = centre(T), p = pic().path(T);
    if (L.diag) p.line(T[0], T[2], { hi: true }).side(T[0], T[2], L.diag, T[1]);
    T.forEach((v, i) => p.angle(v, i * 90, i * 90 + 90, "", { square: 1, k: 9 }));
    if (L.square) T.forEach((v, i) => p.ticks(v, T[(i + 1) % 4]));
    if (L.in) p.text(c, L.in);
    return p.side(T[0], T[1], L.w, c).side(T[1], T[2], L.h, c).done(L.square ? "Square" : "Rectangle");
  }
  function heightTriangle(L, lean = .32) {
    const W = 180, H = clamp(L.ratio ? W * L.ratio : 110, 70, 125), T = [[0, 0], [W, 0], [W * lean, H]], N = [W * lean, 0], p = pic().path(T);
    p.line(T[2], N, { dash: 1 }).angle(N, 0, 90, "", { square: 1, k: 10 }).near([N[0], H * .42], 0, L.h, 5).side(T[0], T[1], L.b, T[2]).side(T[1], T[2], L.s, T[0]);
    if (L.both) p.side(T[0], T[2], L.both, T[1]).ticks(T[0], T[2]).ticks(T[1], T[2]);
    if (L.in) p.text([W * .52, -0], "");
    return [p, T];
  }
  function slant(L) {
    const T = [[0, 0], [150, 0], [190, 90], [40, 90]], p = pic().path(T);
    return p.line(T[3], [40, 0], { dash: 1 }).angle([40, 0], 0, 90, "", { square: 1, k: 10 }).near([40, 45], 0, L.h, 5).side(T[0], T[1], L.b, T[3]).side(T[1], T[2], L.s, T[0]).done("Parallelogram");
  }
  function trapezium(a, b, L) {
    const big = Math.max(a, b), A = 190 * clamp(a / big, .45, 1), B = 190 * clamp(b / big, .45, 1), x = (B - A) * .35, T = [[0, 0], [B, 0], [x + A, 95], [x, 95]], c = centre(T), q = Math.max(0, x) + 26, p = pic().path(T);
    p.line([q, 0], [q, 95], { dash: 1 }).angle([q, 0], 0, 90, "", { square: 1, k: 10 }).near([q, 47], 0, L.h, 7).side(T[2], T[3], L.a, c).side(T[0], T[1], L.b, c);
    p.par(mid(T[0], T[1], .7), T[1]).par(mid(T[3], T[2], .7), T[2]);
    if (L.in) p.text([q + (B - q) * .62, 47], L.in, { z: 16 });
    return p.done("Trapezium");
  }
  function ell(W, H, w, h, u) {                                              // big rectangle with a corner cut out
    const k = Math.min(190 / W, 140 / H), a = W * k, b = H * k, c = clamp(w * k, 34, a - 34), d = clamp(h * k, 26, b - 26), p = pic();
    p.path([[0, 0], [a, 0], [a, b - d], [a - c, b - d], [a - c, b], [0, b]]).path([[a, b - d], [a, b], [a - c, b]], { open: true, dash: 1 });
    p.near([a / 2, 0], -90, W + u, 6).near([0, b / 2], 180, H + u, 6).near([a - c / 2, b], 90, w + u, 6).near([a, b - d / 2], 0, h + u, 6);
    return p.done("Rectangle with a corner cut out");
  }

  /* ---------- Circles ---------- */
  function round(L) {
    const r = 74, p = pic().circle(O, r, { fill: L.wheel ? "none" : FILL, w: L.wheel ? 7 : 2 });
    if (L.wheel) { p.circle(O, r - 9, { w: 1.4 }); p.line([-r - 30, -r - 3], [r + 40, -r - 3]); }
    if (L.d) p.line([-r, 0], [r, 0], { hi: true }).text([0, 14], L.d);
    if (L.r) p.line(O, [r, 0], { hi: true }).text([r / 2, 14], L.r);
    if (L.in) p.text([0, L.r ? -26 : 0], L.in);
    return p.dot(O, { r: 3.5, fill: "currentColor" }).done("Circle");
  }
  function slice(t, L, start) {
    const r = t > 200 && L.in ? 100 : t > 180 ? 76 : 105, a = start == null ? (t <= 180 ? 90 - t / 2 : 0) : start, p = pic();
    p.curve(O, r, a, a + t, { pie: 1 });
    if (L.arc) p.curve(O, r, a, a + t, { hi: true }).best([.5, .4, .6, .3, .7, .25, .15].map((u) => { const m = a + t * u; return at(O, m, r + 7 + Math.abs(cos(m)) * L.arc.length * 5.6 + Math.abs(sin(m)) * 9); }), L.arc);
    if (t % 180 && t !== 90 || L.t) { p.angle(O, a, a + t, L.t, { r: t > 180 ? 16 : 24 }); }
    else if (t === 90) p.angle(O, a, a + 90, "", { square: 1 });
    if (t === 180) p.dot(O, { r: 3, fill: "currentColor" });
    if (L.r) t === 180 ? p.near([r / 2, 0], -90, L.r, 6) : 360 - t < 85 ? p.near(at(O, a, r * .62), a + 90, L.r, 5, { z: 17 }) : p.near(at(O, a, r / 2), a - 90, L.r, 6);
    if (L.in && t < 50) p.near(at(O, 90, r), 90, "Area " + L.in, 6, { z: 17 }); else if (L.in) p.best((t > 200 ? [.62, .55, .7] : [.74, .68, .8]).flatMap((k) => (t > 200 ? [.25, .3, .2, .75, .7] : [.5, .7, .3, .8, .2]).map((u) => at(O, a + t * u, r * k))), L.in, { z: 17 });
    return p.done(t === 180 ? "Semicircle" : t === 90 ? "Quarter circle" : "Sector");
  }
  function ring(r, q, u) {
    const S = 80, s = clamp(S * r / q, 20, 62), p = pic().circle(O, S).circle(O, s, { fill: "var(--dbg,#fff)" }), e = at(O, 35, S);
    p.line(O, e).line(O, [-s, 0], { hi: true }).dot(O, { r: 3, fill: "currentColor" }).near(e, 35, q + u, 5);
    return p.arrow([-S - 14, -S * .72], [-s * .55, -2], { w: 1.4 }).near([-S - 14, -S * .72], 200, r + u, 3).done("Ring between two circles");
  }

  /* ---------- Solids ---------- */
  function box(l, w, h, L) {
    const m = Math.max(l, w, h), k = (x) => 60 + 0 * x + 65 * (x / m), a = L.cube ? 95 : k(l) * 1.1 - 10, c = L.cube ? 95 : k(h) * .95 - 14, d = (L.cube ? 95 : k(w)) * .48, g = [d * .85, d * .62];
    const F = [[0, 0], [a, 0], [a, c], [0, c]], Bk = F.map((q) => [q[0] + g[0], q[1] + g[1]]), p = pic();
    p.path(F).path([F[3], F[2], Bk[2], Bk[3]]).path([F[1], Bk[1], Bk[2], F[2]]);
    if (!L.fill) [F[0], Bk[1], Bk[3]].forEach((q) => p.line(Bk[0], q, { dash: 1, w: 1.3 }));
    if (L.diag) p.line(F[0], Bk[2], { hi: true });
    if (L.fill) p.text([a / 2, c / 2], L.fill, { z: 17 });
    p.near([a / 2, 0], -90, L.l, 6).near([0, c / 2], 180, L.h, 6).near(mid(F[1], Bk[1]), -40, L.w, 4);
    return p.done(L.cube ? "Cube" : "Cuboid");
  }
  function prism(face, L, name_ = "Prism") {                                 // face: the front, pushed back
    const g = [78, 38], B = face.map((q) => [q[0] + g[0], q[1] + g[1]]), n = face.length, p = pic(), c = centre(face);
    const lines = face.map((q, i) => { const e = [(i + n - 1) % n, i].map((j) => { const a = face[j], b = face[(j + 1) % n]; return (b[1] - a[1]) * g[0] - (b[0] - a[0]) * g[1] > 0; }); return e; });
    face.forEach((q, i) => { const j = (i + 1) % n; if (lines[i][1]) p.path([q, face[j], B[j], B[i]]); });
    face.forEach((q, i) => { const j = (i + 1) % n; if (!lines[i][1]) p.line(B[i], B[j], { dash: 1, w: 1.3 }); if (!lines[i][0] && !lines[i][1]) p.line(q, B[i], { dash: 1, w: 1.3 }); });
    p.path(face, { fill: L.shade ? "var(--dfill2,#bcd0f5)" : FILL });
    if (L.in) p.text(c, L.in, { z: 17 });
    if (L.len) { const i = lines.map((e, k) => [e, k]).filter(([e]) => e[1] || e[0]).sort((x, y) => face[y[1]][0] - face[y[1]][1] - face[x[1]][0] + face[x[1]][1])[0][1]; p.near(mid(face[i], B[i]), -50, L.len, 4); }
    return [p, face, name_];
  }
  function cylinder(L, o = {}) {
    const r = o.r || 56, e = 16, h = o.h || clamp(100 * (o.ratio || 1), 62, 118), p = pic();
    p.path([[-r, h], [-r, 0], ...Array.from({ length: 25 }, (_, i) => [r * cos(180 + i * 7.5), e * sin(180 + i * 7.5)]), [r, h]], { stroke: "none" });
    p.curve([0, 0], e, 180, 360, { rx: r }).curve([0, 0], e, 0, 180, { rx: r, dash: 1, w: 1.3 }).line([-r, 0], [-r, h]).line([r, 0], [r, h]);
    if (!o.open) p.ell([0, h], r, e, { fill: FILL });
    if (L.r) (o.open ? p.line([0, 0], [r, 0], { hi: true }).near([r / 2, -e], -90, L.r, 5, { z: 17 }) : p.line([0, h], [r, h], { hi: true }).near([r / 2, h + e], 80, L.r, 4));
    if (L.h) p.near([r, h / 2], 0, L.h, 7);
    if (L.in) p.text([0, h * .42], L.in, { z: 17 });
    return [p, r, e, h];
  }
  function cone(L, o = {}) {
    const r = o.r || 76, e = 17, h = o.h || 120, p = o.on || pic(), y = o.y || 0;
    p.path([[0, y + h], ...Array.from({ length: 25 }, (_, i) => [-r + 0 * i + r - r * cos(i * 7.5), y - (o.on ? 0 : e * sin(i * 7.5))])], { stroke: "none" });
    p.line([0, y + h], [-r, y]).line([0, y + h], [r, y]);
    if (!o.on) p.curve([0, y], e, 180, 360, { rx: r }).curve([0, y], e, 0, 180, { rx: r, dash: 1, w: 1.3 });
    if (L.h) p.line([0, y + h], [0, y], { dash: 1 }).near([0, y + h * (o.on ? .3 : .25)], 180, L.h, 4, { z: o.on ? 14 : 16 });
    if (L.r) p.line([0, y], [r, y], { hi: true }).near([r * .5, y - e], -90, L.r, 6);
    if (L.s) p.side([0, y + h], [r, y], L.s, [0, y]);
    return p;
  }
  function pyramid(L, n = 4) {
    const w = 108, h = 122, p = pic(), s = [30, 26], T = [[-w, 0], [w - 24, 0], [w + s[0] - 8, s[1] + 6], [-w + s[0] + 16, s[1] + 6]], V = [6, h + 14], c = centre(T);
    if (n !== 4) return solidPyramid(n);
    p.path([T[0], T[1], V]).path([T[1], T[2], V]).line(T[0], T[3], { dash: 1, w: 1.3 }).line(T[2], T[3], { dash: 1, w: 1.3 }).line(T[3], V, { dash: 1, w: 1.3 });
    if (L.h) p.line(V, [V[0], c[1]], { dash: 1, hi: true, w: 2 }).near([V[0], h * .4], 0, L.h, 4, { z: 16 });
    p.near(mid(T[0], T[1]), -90, L.b, 6).near(mid(T[1], T[2]), -45, L.b2, 4);
    return p.done("Pyramid");
  }
  function solidPyramid(n) {
    const T = Array.from({ length: n }, (_, i) => [80 * cos(-90 - 180 / n + i * 360 / n + 9), 24 * sin(-90 - 180 / n + i * 360 / n + 9)]), V = [4, 120], p = pic();
    const front = T.map((q, i) => { const r = T[(i + 1) % n]; return (r[0] - q[0]) * (V[1] - q[1]) - (r[1] - q[1]) * (V[0] - q[0]) > 0 && (q[1] + r[1]) / 2 < 6; });
    T.forEach((q, i) => { if (front[i]) p.path([q, T[(i + 1) % n], V]); });
    T.forEach((q, i) => { if (!front[i]) p.line(q, T[(i + 1) % n], { dash: 1, w: 1.3 }); if (!front[i] && !front[(i + n - 1) % n]) p.line(q, V, { dash: 1, w: 1.3 }); });
    return p.done("Pyramid");
  }
  function ball(L, half) {
    const r = 76, e = 20, p = pic();
    if (half) p.curve(O, r, 0, 180, { shut: 1, stroke: "none" }).curve(O, r, 0, 180).curve(O, e, 180, 360, { rx: r, shut: 1, stroke: "none" }).curve(O, e, 180, 360, { rx: r }).curve(O, e, 0, 180, { rx: r, dash: 1, w: 1.3 });
    else p.circle(O, r).curve(O, e, 180, 360, { rx: r, w: 1.3 }).curve(O, e, 0, 180, { rx: r, dash: 1, w: 1.3 });
    if (L.d) p.line([-r, 0], [r, 0], { hi: true }).text([0, half ? -e - 13 : 34], L.d);
    if (L.r) p.line(O, [r, 0], { hi: true }).text([r / 2, half ? -e - 11 : 32], L.r);
    if (L.in) p.text([0, -40], L.in, { z: 16 });
    return p.dot(O, { r: 3, fill: "currentColor" }).done(half ? "Hemisphere" : "Sphere");
  }
  const TRI = [[0, 0], [100, 0], [40, 80]];
  function triPrism(L) {
    const [p] = prism(TRI, L);
    if (L.h) p.line([40, 80], [40, 0], { dash: 1 }).near([40, 17], 0, L.h, 3, { z: 15 });
    return p.near([50, 0], -90, L.b, 6).done("Triangular prism");
  }

  /* ---------- Triangles with sides a, b, c opposite A, B, C ---------- */
  function abc(A, B, C, L) {
    const ang = { A, B, C }, [l, r, t] = { C: "ABC", A: "BCA", B: "CAB" }[["C", "A", "B"].reduce((m, k) => (ang[k] > ang[m] + .5 ? k : m))];   // longest side along the bottom
    const T = triangle(ang[l], ang[r], ang[t]), g = centre(T), p = pic().path(T), [P, Q, V] = T;
    p.near(P, 205, l, 5, { bold: 1 }).near(Q, -25, r, 5, { bold: 1 }).near(V, 90, t, 5, { bold: 1 });
    p.side(Q, V, L[l.toLowerCase()], g, { it: 1 }).side(P, V, L[r.toLowerCase()], g, { it: 1 }).side(P, Q, L[t.toLowerCase()], g, { it: 1 });
    const z = V[1] < 75 ? { z: 16, r: 18 } : { z: 16 }; return p.corner(P, Q, V, L[l] || null, z).corner(Q, P, V, L[r] || null, z).corner(V, P, Q, L[t] || null, z).done("Triangle ABC");
  }
  const cosAngle = (a, b, c) => deg(Math.acos(clamp((b * b + c * c - a * a) / (2 * b * c), -1, 1)));

  /* ---------- Coordinate grids ---------- */
  const nice = (span, n) => { const s = span / n, k = 10 ** Math.floor(Math.log10(s)); return [1, 2, 5, 10].map((x) => x * k).find((x) => x >= s - 1e-9); };
  function grid(points, o = {}) {
    const xs = [0, ...points.map((p) => p[0]), ...(o.xs || [])], ys = [0, ...points.map((p) => p[1]), ...(o.ys || [])];
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (!o.free) { const s = Math.max(x1 - x0, y1 - y0) + 2, a = (s - x1 + x0) / 2, b = (s - y1 + y0) / 2; x0 = Math.floor(x0 - a); x1 = Math.ceil(x1 + a); y0 = Math.floor(y0 - b); y1 = Math.ceil(y1 + b); }
    const W = o.free ? 190 : 150, H = (o.free ? 120 : W * (y1 - y0) / (x1 - x0)), X = (x) => (x - x0) * W / (x1 - x0), Y = (y) => (y - y0) * H / (y1 - y0);
    const sx = o.sx || nice(x1 - x0, 5), sy = o.sy || nice(y1 - y0, o.free ? 4 : 5), p = pic(), g = { w: .8, stroke: "var(--dgrid,#b9c3d6)" };
    const S = (a, step, z) => { const r = []; for (let v = Math.ceil(a / step - 1e-9) * step; v <= z + 1e-9; v += step) r.push(Math.round(v * 1e6) / 1e6); return r; };
    if (!o.plain) { S(x0, sx, x1).forEach((x) => p.line([X(x), 0], [X(x), H], g)); S(y0, sy, y1).forEach((y) => p.line([0, Y(y)], [W, Y(y)], g)); }
    p.arrow([0, Y(clamp(0, y0, y1))], [W + 9, Y(clamp(0, y0, y1))], { w: 1.7, k: 7 }).arrow([X(clamp(0, x0, x1)), 0], [X(clamp(0, x0, x1)), H + 9], { w: 1.7, k: 7 });
    if (!o.plain) {
      const every = (v, s, n) => Math.abs(Math.round(v / s) % n) < 1e-9, nx = (x1 - x0) / sx > 9 ? 2 : 1, ny = (y1 - y0) / sy > 9 ? 2 : 1;
      S(x0, sx, x1).forEach((x) => x && every(x, sx, nx) && (o.free || x < x1 - .01) && (p.later = p.later || []).push([[X(x), Y(clamp(0, y0, y1)) - 11], x, 14]));
      S(y0, sy, y1).forEach((y) => y && every(y, sy, ny) && (p.later = p.later || []).push([[X(clamp(0, x0, x1)) - 6 - String(y).length * 4.1, Y(y)], y, 14]));
    }
    const u = o.names || ["x", "y"];
    if (o.free) p.text([W / 2, -28], u[0], { z: 15 }).near([-4, H + 20], 0, u[1], 0, { z: 15 }); else p.near([W + 9, Y(clamp(0, y0, y1))], 0, u[0], 3, { z: 15 }).near([X(clamp(0, x0, x1)), H + 9], 90, u[1], 1, { z: 15 });
    const at_ = (q) => [X(q[0]), Y(q[1])];
    return { p, at: at_, W, H, x0, x1, y0, y1, point(q, t, d) {
      const v = at_(q), up = d == null ? (v[1] > H * .85 ? -90 : 90) : d; p.dot(v);
      if (t) p.round(v, [up, up + 20, up - 20, up + 45, up - 45, up + 90, up - 90, up + 180, up + 135, up - 135], t, 6, { z: 17 });
      return this;
    } };
  }
  const pt = (s) => s.split(",").map(num), show = (q) => `(${q[0]}, ${q[1]})`;

  /* ---------- Bearings ---------- */
  const north = (p, v, l = 72) => p.arrow(v, [v[0], v[1] + l], { w: 1.8 }).near([v[0], v[1] + l], 90, "N", 3, { z: 16, bold: 1 });
  function bearing(b, L = {}) {
    const small = Math.min(b, 360 - b) < 48, p = pic(), E = at(O, 90 - b, b < 20 ? 92 : small ? 128 : 95);
    north(p, O, small ? 112 : 72).arrow(O, E, { hi: true });
    if (L.cw && b < 20) p.angle(O, 90 - b, 90, "", { r: 62 }).lead([62, 34], at(O, 88 - b / 2, 54), L.cw);
    else if (L.cw) p.angle(O, 90 - b, 90, L.cw, { r: b > 180 ? 20 : 26 });
    if (L.ccw) p.angle(O, 90, 90 + 360 - b, L.ccw);
    if (L.along) p.side(O, E, L.along, at(O, b < 90 || b > 270 ? 90 : 180 - b, 40));
    return p.round(O, b < 180 ? [200, 235, 270] : !L.cw ? [-20, -55, 270] : b > 270 ? [0, -20, 20] : [155, 170, 140], L.from || "", L.cw && b > 270 ? 24 : 7, { bold: 1 }).near(E, 90 - b, L.to, 5, { bold: 1 }).done("Direction measured from north");
  }
  function back(b) {
    const B = at(O, 90 - b, 125), p = pic(); north(p, O, 58); north(p, B, 58);
    p.line(O, B, { hi: true }).dot(O).dot(B); const t = String(b).padStart(3, "0") + "°";
    b < 30 ? p.angle(O, 90 - b, 90, "", { r: 44 }).lead([52, 20], at(O, 88 - b / 2, 38), t) : p.angle(O, 90 - b, 90, t, { r: 20, z: 16 });
    p.angle(B, 270 - b, 90, "?", { r: 16 });
    return p.round(O, b < 180 ? [180, 200, 225, 270] : [0, -20, 20], "A", b < 180 ? 8 : 24, { bold: 1 }).round(B, b < 180 ? [0, 20, -25, -60] : [180, 160, 205, 240], "B", 22, { bold: 1 }).done("Bearing from A to B");
  }
  function turning(b, t, way) {
    const p = pic(), E = at(O, 90 - b, 88), n = way === "clockwise" ? b + t : b - t, F = at(E, 90 - n, 60);
    north(p, O, 60).arrow(O, E, { hi: true }).line(E, at(E, 90 - b, 56), { dash: 1 }).arrow(E, F, { hi: true }).angle(O, 90 - b, 90, String(b).padStart(3, "0") + "°", { r: 18, z: 16 });
    way === "clockwise" ? p.angle(E, 90 - n, 90 - b, t + "°", { r: 22, z: 16 }) : p.angle(E, 90 - b, 90 - n, t + "°", { r: 22, z: 16 });
    return p.done("Ship changing direction");
  }

  /* ---------- Named shapes ---------- */
  function flat(name_) {
    const p = pic(), n = sides(name_); let T, tick = [], par = [];
    if (n) { T = regular(n, 80); p.path(T); }
    else if (/semicircle/.test(name_)) return p.curve(O, 85, 0, 180, { shut: 1 }).done("Semicircle");
    else if (/circle/.test(name_)) return p.circle(O, 80).done("Circle");
    else {
      T = { "isosceles trapezium": [[0, 0], [180, 0], [140, 95], [40, 95]], rectangle: [[0, 0], [170, 0], [170, 95], [0, 95]], square: [[0, 0], [130, 0], [130, 130], [0, 130]], kite: [[70, 0], [140, 100], [70, 150], [0, 100]],
        parallelogram: [[0, 0], [135, 0], [180, 90], [45, 90]], rhombus: [[60, 0], [120, 80], [60, 160], [0, 80]], "isosceles triangle": [[0, 0], [110, 0], [55, 135]], "equilateral triangle": [[0, 0], [150, 0], [75, 130]], "scalene triangle": [[0, 0], [190, 0], [55, 110]] }[name_];
      if (!T) return "";
      p.path(T);
      const e = T.map((q, i) => [q, T[(i + 1) % T.length]]);
      ({ "isosceles trapezium": [0, 1, 0, 1], rectangle: [1, 2, 1, 2], square: [1, 1, 1, 1], kite: [1, 2, 2, 1], parallelogram: [1, 2, 1, 2], rhombus: [1, 1, 1, 1], "isosceles triangle": [0, 1, 1], "equilateral triangle": [1, 1, 1], "scalene triangle": [1, 2, 3] }[name_]).forEach((k, i) => k && p.ticks(...e[i], k));
      if (/rect|square/.test(name_)) T.forEach((v, i) => p.angle(v, i * 90, i * 90 + 90, "", { square: 1, k: 11 }));
    }
    return p.done(name_);
  }
  function solid(s) {
    if (/cuboid/.test(s)) return box(9, 6, 5, {});
    if (/cube/.test(s)) return box(1, 1, 1, { cube: 1 });
    if (/cylinder/.test(s)) return cylinder({})[0].done("Cylinder");
    if (/cone/.test(s)) return cone({}).done("Cone");
    if (/sphere/.test(s)) return ball({});
    if (/tetrahedron/.test(s)) return solidPyramid(3);
    if (/square-based pyramid/.test(s)) return pyramid({});
    const n = /triang/.test(s) ? 3 : /pentag/.test(s) ? 5 : /hexag/.test(s) ? 6 : /octag/.test(s) ? 8 : 0;
    if (!n) return "";
    return /pyramid/.test(s) ? solidPyramid(n) : prism(n === 3 ? TRI : regular(n, 56), {})[0].done(s);
  }
  function net(s) {
    const p = pic(), sq = (x, y, w, h) => p.path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    if (/6 squares/.test(s)) [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [1, 2]].forEach(([x, y]) => sq(x * 46, y * 46, 46, 46));
    else if (/1 square and 4/.test(s)) { sq(0, 0, 56, 56); [[[0, 0], [56, 0], [28, -48]], [[56, 0], [56, 56], [104, 28]], [[56, 56], [0, 56], [28, 104]], [[0, 56], [0, 0], [-48, 28]]].forEach((t) => p.path(t)); }
    else if (/2 circles/.test(s)) { sq(0, 0, 170, 62); p.circle([60, 89], 27).circle([60, -27], 27); }
    else { sq(0, 0, 52, 80); sq(52, 0, 52, 80); sq(104, 0, 52, 80); p.path([[52, 80], [104, 80], [78, 125]]).path([[52, 0], [104, 0], [78, -45]]); }
    return p.done("Net of a solid");
  }
  function partOfCircle(s) {
    const r = 78, p = pic(), h = { hi: true, w: 4.5 }, a = at(O, 30, r), b = at(O, 110, r);
    if (/two radii/.test(s)) return p.circle(O, r, { fill: "none" }).curve(O, r, 30, 110, { pie: 1, fill: "var(--dfill2,#bcd0f5)" }).dot(O, { fill: "currentColor" }).done("Part of a circle shaded");
    if (/chord and an arc/.test(s)) return p.circle(O, r, { fill: "none" }).curve(O, r, 20, 130, { shut: 1, fill: "var(--dfill2,#bcd0f5)" }).done("Part of a circle shaded");
    p.circle(O, r).dot(O, { fill: "currentColor" });
    if (/from the centre/.test(s)) p.line(O, a, h);
    else if (/touches/.test(s)) p.line([-95, r], [95, r], h);
    else if (/joining two points/.test(s)) p.line(at(O, 200, r), at(O, 330, r), h);
    else if (/part of the circumference/i.test(s)) p.curve(O, r, 30, 110, h);
    else p.line(at(O, 200, r), at(O, 20, r), h);
    return p.done("Circle with one part highlighted");
  }
  function pair(small, big, k, shape) {                                      // two similar shapes, side by side
    const p = pic(), s = clamp(1 / k, .42, .75), T = shape === "solid" ? null : [[0, 0], [104, 0], [34, 92]];
    if (!T) {
      const cube = (x, z, t) => { const g = z * .34, a = [x, 0], q = [x + z, 0], c = [x + z, z], d = [x, z], m = (v) => [v[0] + g, v[1] + g * .8]; p.path([a, q, c, d]).path([d, c, m(c), m(d)]).path([q, m(q), m(c), c]); p.near([x + z / 2, 0], -90, t, 6, { z: 15 }); };
      cube(0, 80 * s, small.in); cube(80 * s + 62, 80, big.in);
    } else [[s, 0, small], [1, 104 * s + 58, big]].forEach(([z, x, L]) => {
      const q = T.map((v) => [v[0] * z + x, v[1] * z]), c = centre(q);
      p.path(q).side(q[0], q[1], L.a, c, { z: 16 }).side(q[1], q[2], L.b, c, { z: 16 });
      if (L.in) p.near([q[0][0] + 52 * z, 0], -90, L.in, L.a ? 28 : 6, { z: 15 });
      if (!L.plain) { p.corner(q[0], q[1], q[2], "", { r: 13 }); p.corner(q[1], q[2], q[0], "", { r: 13 }); p.corner(q[1], q[2], q[0], "", { r: 17 }); }
    });
    return p.done("Two similar shapes");
  }
  function congruent(k) {
    const p = pic(), base = k === "RHS" ? [[0, 0], [84, 0], [0, 78]] : [[0, 0], [98, 0], [32, 80]];
    [0, 1].forEach((n) => {
      const q = base.map((v) => (n ? [240 - v[0], v[1]] : v)), S = (i, j, t) => p.ticks(q[i], q[j], t), G = (i, t = 1) => { for (let r = 0; r < t; r++) p.corner(q[i], q[(i + 1) % 3], q[(i + 2) % 3], "", { r: 14 + r * 4 }); };
      p.path(q);
      if (k === "SSS") { S(0, 1, 1); S(1, 2, 2); S(2, 0, 3); }
      if (k === "SAS") { S(0, 1, 1); S(0, 2, 2); G(0); }
      if (k === "ASA") { S(0, 1, 1); G(0); G(1, 2); }
      if (k === "AAA") { G(0); G(1, 2); G(2, 3); }
      if (k === "RHS") { p.angle(q[0], n ? 90 : 0, n ? 180 : 90, "", { square: 1 }); S(1, 2, 1); S(0, 2, 2); }
    });
    return p.done("Two triangles with matching parts marked");
  }

  /* ---------- Data ---------- */
  function bars(list_, o = {}) {                                             // [from, to, height, label inside, top label]
    const x0 = o.from != null ? o.from : 0, x1 = Math.max(...list_.map((b) => b[1])), m = Math.max(...list_.map((b) => b[2])), k = 185 / (x1 - x0), p = pic();
    list_.forEach(([a, b, h, t, l], i) => {
      const A = (a - x0) * k + 12, B = (b - x0) * k + 12, H = h / m * 100;
      p.path([[A, 0], [B, 0], [B, H], [A, H]]);
      if (o.shade != null) { const s = (o.shade - x0) * k + 12; p.path([[s, 0], [B, 0], [B, H], [s, H]], { fill: "var(--dfill2,#bcd0f5)" }); if (!o.quiet) p.near([s, 0], -90, o.shade, 5, { z: 15 }); }
      if (t) p.text([(A + B) / 2, H / 2], t, { z: 16 });
      if (l && !o.wide) p.line([0, H], [A, H], { dash: 1, w: 1.3 }).near([0, H], 180, l, 5, { z: 16 });
      if (o.wide) p.line([A, -9], [B, -9], { w: 1.4 }).near([(A + B) / 2, -9], -90, o.wide[i], 5, { z: 15 }).near([(A + B) / 2, H], 90, l, 4, { z: 15 });
      else if (!o.quiet) p.near([A, 0], -90, a, 5, { z: 15 }).near([B, 0], -90, b, 5, { z: 15 });
    });
    p.arrow(O, [212, 0], { w: 1.7, k: 7 }).arrow(O, [0, 118], { w: 1.7, k: 7 }).near([2, 128], 0, "Frequency density", -20, { z: 14 });
    return p.done("Histogram");
  }
  function boxPlot(v) {
    const p = pic(), five = v || [0, 26, 45, 70, 100], lo = five[0], k = 225 / (five[4] - lo), X = five.map((x) => (x - lo) * k), y = 30;
    p.path([[X[1], 0], [X[3], 0], [X[3], 2 * y], [X[1], 2 * y]]).line([X[2], 0], [X[2], 2 * y], { hi: true }).line([X[0], y], [X[1], y]).line([X[3], y], [X[4], y]);
    [0, 4].forEach((i) => p.line([X[i], 14], [X[i], 2 * y - 14]));
    if (v) { let last = [-99, -99]; X.forEach((x, i) => { const w = String(five[i]).length * 4.7 + 5, up = i % 2; if (x - w < last[up]) { p.near([x, up ? 2 * y : 0], up ? 90 : -90, five[i], 24, { z: 17 }); } else p.near([x, up ? 2 * y : 0], up ? 90 : -90, five[i], 6, { z: 17 }); last[up] = x + w; }); }
    return p.done("Box plot");
  }
  function scatter(kind) {
    const p = pic(), up = /rise/.test(kind) ? 1 : /fall/.test(kind) ? -1 : 0, loose = /spread/.test(kind), j = [.3, -.8, .6, -.2, .9, -.6, .1, -.9, .7, -.4, .5, -.1, .8, -.7];
    p.arrow(O, [200, 0], { k: 8 }).arrow(O, [0, 140], { k: 8 });
    j.forEach((e, i) => {
      const x = 16 + i * 12.6, y = up ? 66 + up * (x - 98) * .58 + e * (loose ? 34 : 7) : [70, 24, 112, 50, 96, 20, 78, 122, 40, 104, 62, 18, 90, 48][i];
      p.path([[x - 4, clamp(y, 8, 128) - 4], [x + 4, clamp(y, 8, 128) + 4]], { open: 1, hi: 1, w: 2.4 }).path([[x - 4, clamp(y, 8, 128) + 4], [x + 4, clamp(y, 8, 128) - 4]], { open: 1, hi: 1, w: 2.4 });
    });
    return p.done("Scatter graph");
  }
  function venn(a, both, b, out) {
    const p = pic(); p.path([[-112, -76], [112, -76], [112, 76], [-112, 76]], { fill: "none" }).circle([-33, 0], 56).circle([33, 0], 56, { fill: "none" }).circle([33, 0], 56, { fill: FILL.replace("--dfill,", "--dfill,") });
    p.s += `<circle cx="-33" cy="0" r="56" fill="none" ${p.pen({})}/>`;
    return p.text([-60, 0], a).text([0, 0], both).text([60, 0], b).text([96, -62], out).text([-88, 48], "A", { bold: 1 }).text([88, 48], "B", { bold: 1 }).done("Venn diagram");
  }
  function pie(t, name_, val = t + "°") {
    const r = 80, p = pic().circle(O, r, { fill: "none" }); p.curve(O, r, 90 - t, 90, { pie: 1, fill: "var(--dfill2,#bcd0f5)" });
    if (t >= 40) p.angle(O, 90 - t, 90, val, { r: 18, z: 17 });
    return p.near(at(O, 90 - t / 2, r), 90 - t / 2, t < 40 ? `${name_} (${val})` : name_, 6, { z: 17 }).done("Pie chart");
  }
  function pictogram(n, key, of) {
    const p = pic(), r = 15, whole = Math.floor(n), part = n - whole; let i = 0;
    const spot = () => { const q = [(i % 6) * 37, -Math.floor(i / 6) * 38]; i++; return q; };
    for (let k = 0; k < whole; k++) p.circle(spot(), r, { fill: "var(--dfill2,#bcd0f5)" });
    if (part) p.curve(spot(), r, 90, 90 + 360 * part, { pie: 1, fill: "var(--dfill2,#bcd0f5)" });
    const y = -Math.floor((i - 1) / 6) * 38 - 46;
    return p.text([24, y], "Key:", { z: 16 }).circle([62, y], r * .8, { fill: "var(--dfill2,#bcd0f5)" }).near([76, y], 0, "= " + key + " " + of, 4, { z: 16 }).done("Pictogram");
  }
  const TINTS = { red: "#cf3f38", blue: "#2f5dba", green: "#3a8a4d", yellow: "#e8b100", white: "#fff", black: "#222" };
  function bag(cs) {                                                         // counters mixed up, always in the same order for a question
    const all = []; cs.forEach(([n, c]) => { for (let i = 0; i < n; i++) all.push(c); });
    if (all.length > 28) return "";
    const seed = all.length * 7 + cs[0][0]; all.forEach((c, i) => { const j = (i * 11 + seed) % all.length; [all[i], all[j]] = [all[j], all[i]]; });
    const per = Math.max(4, Math.ceil(Math.sqrt(all.length * 1.7))), rows = Math.ceil(all.length / per), p = pic(), g = 26, W = per * g + 30, H = rows * 24 + 26, X = W / 2;
    p.path([[-X + 10, H], [-X, 12], [-X + 12, 0], [X - 12, 0], [X, 12], [X - 10, H]]).ell([0, H], X - 10, 8, { fill: "var(--dbg,#fff)" });
    all.forEach((c, i) => { const r = Math.floor(i / per), n = r === rows - 1 ? all.length - r * per : per; p.circle([(i % per - (n - 1) / 2) * g, 17 + r * 24], 10.5, { fill: TINTS[c], w: 1.2 }); });
    return p.done("Bag of coloured counters");
  }

  function numberLine(n, open, left) {
    const p = pic(), g = 34, w = { w: 1.8 };
    p.arrow(O, [-64, 0], w).arrow(O, [64, 0], w);
    for (let i = -1; i <= 1; i++) p.line([i * g, -5], [i * g, 5], w).text([i * g, -18], n + i, { z: 16 });
    p.arrow([0, 20], [left ? -58 : 58, 20], { hi: true });
    p.top += `<circle cx="0" cy="-20" r="6.5" fill="${open ? "var(--dbg,#fff)" : HI}" stroke="${HI}" stroke-width="3"/>`;
    return p.see(0, 20, 0, 9), p.done(`${open ? "Open" : "Closed"} circle at ${n}, arrow pointing ${left ? "left" : "right"}`, 0);
  }

  /* ---------- Which picture for which question ---------- */
  const D = "(-?\\d+(?:\\.\\d+)?)", U = "((?:mm|cm|km|m)\\b)", rules = [];
  const on = (re, fn) => rules.push([new RegExp(re.replace(/#/g, D).replace(/@/g, "(-?\\d+(?:\\.\\d+)? ?(?:mm|cm|km|m)?)"), "i"), fn]);
  const q = "?";

  // answers
  on("^an? (open|closed) circle at # with an arrow pointing (left|right)$", (m) => numberLine(+m[2], m[1] === "open", m[3] === "left"));
  // angles
  on("^(?:two|three|four|five) angles (on a straight line|around a point) are (.+?)(?: degrees)?\\. find", (m) => { const L = list(m[2]), r = /point/.test(m[1]); return fan(L, solve(L, r ? 360 : 180), r); });
  on("two straight lines cross\\. one angle is #°.*(next to|opposite)", (m) => cross(+m[1], /next/.test(m[2]) ? "next" : "opp", m[1] + "°", q));
  on("two angles in a triangle are #° and #°", (m) => triAngles([+m[1], +m[2], 180 - m[1] - m[2]], [m[1] + "°", m[2] + "°", q])[0].done("Triangle"));
  on("the angles (?:in|of) a triangle are (.+?)\\. find", (m) => { const L = list(m[1]); return triAngles(solve(L, 180), L)[0].done("Triangle"); });
  on("a triangle has angles #°, #° and #°", (m) => triAngles([+m[1], +m[2], +m[3]], [m[1] + "°", m[2] + "°", m[3] + "°"])[0].done("Triangle"));
  on("isosceles triangle has one angle of #° between", (m) => isosceles((180 - m[1]) / 2, +m[1], [q, null], m[1] + "°"));
  on("two equal angles in an isosceles triangle are #°", (m) => isosceles(+m[1], 180 - 2 * m[1], [m[1] + "°", m[1] + "°"], q));
  on("two interior angles of a triangle are #° and #°.*exterior", (m) => exterior(+m[1], +m[2], m[1] + "°", m[2] + "°"));
  on("three angles in a quadrilateral are #°, #° and #°", (m) => quad([+m[1], +m[2], +m[3], 360 - m[1] - m[2] - m[3]], [m[1] + "°", m[2] + "°", m[3] + "°", q]));
  on("one angle in a parallelogram is #°.*(adjacent|opposite)", (m) => parallelogramAngles(+m[1], m[2]));
  on("what type of angle is #°", (m) => oneAngle(+m[1]));
  on("size of each angle in an equilateral", () => flat("equilateral triangle"));
  // parallel lines
  on("crosses two parallel lines\\. an angle is #°.*angle (co-interior|corresponding|alternate)", (m) => parallels(+m[1], KIND(m[2]), m[1] + "°", q));
  on("^(corresponding|alternate|co-interior) angles in parallel lines are (.+?) and (.+?) degrees", (m) => { const k = KIND(m[1]), a = lin(m[2]), b = lin(m[3]), t = k === "co-interior" ? solve([m[2], m[3]], 180)[0] : a[0] * (b[1] - a[1]) / (a[0] - b[0]) + a[1]; return parallels(t, k, m[2], m[3]); });
  on("^(corresponding|alternate|co-interior) angles in parallel lines…", (m) => parallels(62, KIND(m[1]), "", ""));
  on("(f|z|c) shape in parallel lines", (m) => parallels(62, { f: "corresponding", z: "alternate", c: "co-interior" }[m[1].toLowerCase()], "", ""));
  on("line which crosses two parallel lines is called", () => parallels(62, "none", null, null, { hi: true }));
  on("angle p=#°\\. angle q is alternate to p", (m) => parallels(+m[1], "alternate", "p", "q", { r: "r" }));
  on("sits between two parallel lines.*are #° and #°", (m) => between(+m[1], +m[2]));
  on("two angles, (.+), are (?:both )?#°(?: and #°)?\\. what is the reason", (m) => parallels(+m[2], /opposite each other/.test(m[1]) ? "opposite" : /opposite sides/.test(m[1]) ? "alternate" : /same side/.test(m[1]) ? "co-interior" : "corresponding", m[2] + "°", (m[3] || m[2]) + "°"));
  // polygons
  on("sum of the interior angles of an? (.+?)\\?", (m) => polygon(sides(m[1])));
  on("one interior angle of a regular (.+?)\\.", (m) => polygon(sides(m[1]), "in"));
  on("one exterior angle of a regular (.+?)\\.", (m) => polygon(sides(m[1]), "out"));
  on("each exterior angle of a regular polygon is #°", (m) => vertexOnly(180 - m[1], "", m[1] + "°"));
  on("each interior angle of a regular polygon is #°", (m) => vertexOnly(+m[1], m[1] + "°", ""));
  on("an interior angle of a polygon is #°", (m) => vertexOnly(+m[1], m[1] + "°", q));
  on("angles of an? \\w+ are (#°.*)\\. find the missing", (m) => polygonAngles(list(m[1]).map(num)));
  on("exterior angles of an? (\\w+) add up to", (m) => polygon(sides(m[1]), "all"));
  on("how many triangles is an? (\\w+) split into", (m) => polygon(sides(m[1])));
  // circle theorems
  on("angle at the centre is #°", (m) => atCentre(+m[1], m[1] + "°", q));
  on("angle at the circumference is #°", (m) => atCentre(2 * m[1], q, m[1] + "°"));
  on("ab is a diameter.*angle (cab|cba|abc|bac)=#°\\. find angle (\\w+)", (m) => { const A = /^(cab|bac)$/i.test(m[1]), a = A ? +m[2] : 90 - m[2], t = m[2] + "°"; return semicircleAngle(a, A ? t : q, A ? q : t, null); });
  on("same segment\\. (\\w+)=#°", (m) => segment(+m[2], /acb/i.test(m[1]) ? m[2] + "°" : q, /acb/i.test(m[1]) ? q : m[2] + "°"));
  on("abcd is a cyclic.*angle (\\w)=#° and angle (\\w)=#°\\. find angle (\\w)", (m) => {
    const v = {}, L = [null, null, null, null], i = (s) => "ABCD".indexOf(s); v[m[1]] = +m[2]; v[m[3]] = +m[4]; L[i(m[1])] = m[2] + "°"; L[i(m[3])] = m[4] + "°"; L[i(m[5])] = q;
    const A = v.A || 180 - v.C, B = v.B || 180 - v.D; return A && B ? cyclic(A, B, L) : "";
  });
  on("pa is a tangent.*angle (aop|apo)=#°", (m) => (/aop/i.test(m[1]) ? tangentRadius(+m[2], m[2] + "°", q, null) : tangentRadius(90 - m[2], q, m[2] + "°", null)));
  on("tangents from p.*angle apb=#°\\. find angle (aob|pab)", (m) => tangents(+m[1], /aob/i.test(m[2]) ? { p: m[1] + "°", o: q } : { p: m[1] + "°", a: q }));
  on("tangent at a and chord ab is #°.*angle cab=#°", (m) => alternate(+m[1], +m[2], { b: q, c: null }));
  on("tangent at a and chord ab is #°", (m) => alternate(+m[1], 0, { c: q, b: null }));
  on("angle between a tangent and a radius is", () => tangentRadius(50, null, null, q));
  on("angle in a semicircle is", () => semicircleAngle(35, null, null, q));
  on("opposite angles in a cyclic", () => cyclic(100, 85, ["", "", "", ""]));
  on("angle at the centre is…", () => atCentre(110, "", ""));
  on("angles in the same segment are…", () => segment(48, "", ""));
  on("two tangents to a circle from the same point", () => tangents(56, {}));
  on("perpendicular from the centre to a chord", () => { const A = at(O, 215, R), B = at(O, 325, R), M = mid(A, B); return pic().circle(O, R).line(A, B).line(O, M, { hi: true }).angle(M, 0, 90, "", { square: 1, k: 10 }).dot(O, { r: 3, fill: "currentColor" }).done("Perpendicular from the centre to a chord"); });
  // Pythagoras
  on("shorter sides @ and @\\. find the hyp", (m) => right(num(m[2]), num(m[1]), { opp: m[1], adj: m[2], hyp: q }));
  on("has hypotenuse @ and one side @\\.", (m) => right(num(m[2]), Math.sqrt(num(m[1]) ** 2 - num(m[2]) ** 2), { hyp: m[1], adj: m[2], opp: q }));
  on("a @ ladder leans against a wall\\. its foot is @ from", (m) => ladder(num(m[2]), Math.sqrt(num(m[1]) ** 2 - num(m[2]) ** 2), { hyp: m[1], adj: m[2], opp: q }));
  on("ladder leans against a wall at #°", (m, s) => ladder(cos(m[1]), sin(m[1]), { hyp: /(?:a|an) ([\d.]+ m) ladder/i.exec(s)[1], x: m[1] + "°", opp: q }));
  on("a rectangle is @ by @\\. find the length of its diagonal", (m) => { const a = num(m[1]), b = num(m[2]); return rect(Math.max(a, b), Math.min(a, b), { w: a > b ? m[1] : m[2], h: a > b ? m[2] : m[1], diag: q }); });
  on("sails @ (?:due )?north,? (?:and )?then @ (?:due )?east", (m) => journey(num(m[1]), num(m[2]), m[1], m[2], q));
  on("b is @ north and @ east of a", (m) => { const [S, C, E] = fit([[0, 0], [0, num(m[1])], [num(m[2]), num(m[1])]], 170, 130), p = pic(); p.line(S, C).line(C, E).line(S, E, { hi: true }).side(S, C, m[1], E).side(C, E, m[2], S).near(S, -90, "A", 6, { bold: 1 }).near(E, 0, "B", 6, { bold: 1 }).near(C, 90, "N", 5, { z: 16, bold: 1 }).head(C, 90); return p.angle(S, dir(S, E), 90, q).angle(C, 270, 360, "", { square: 1 }).done("Bearing of B from A"); });
  on("a cuboid is @ by @ by @\\. find the length of its longest", (m) => box(num(m[1]), num(m[2]), num(m[3]), { l: m[1], w: m[2], h: m[3], diag: 1 }));
  on("isosceles triangle has base @ and equal sides @", (m) => { const b = num(m[1]), s = num(m[2]); return heightTriangle({ b: m[1], both: m[2], s: m[2], h: q, ratio: Math.sqrt(s * s - b * b / 4) / b }, .5)[0].done("Isosceles triangle"); });
  on("(?:distance between|gradient of the line through|which vector translates|average rate of change).*", (m, s) => {
    const P = [...s.matchAll(/\((-?[\d.]+), ?(-?[\d.]+)\)/g)].map((x) => [+x[1], +x[2]]); if (P.length !== 2) return "";
    const X = Math.abs(P[0][0] - P[1][0]), Y = Math.abs(P[0][1] - P[1][1]), g = grid(P, /average rate/.test(s) && Y > 2.5 * X ? { free: 1, sx: X < 9 ? 1 : 0 } : {}), [a, b] = P.map(g.at); /vector/.test(s) ? g.p.arrow(a, b, { hi: true }) : g.p.line(a, b, { hi: true });
    const up = P[0][1] <= P[1][1]; return g.point(P[0], show(P[0]), up ? -90 : 90).point(P[1], show(P[1]), up ? 90 : -90).p.done("Two points on a grid");
  });
  // trigonometry
  on("you know a #° angle and the (\\w+), and want the (\\w+)", (m) => { const L = { x: m[1] + "°" }, k = { opposite: "opp", adjacent: "adj", hypotenuse: "hyp" }; L[k[m[2]]] = "known"; L[k[m[3]]] = q; return right(cos(m[1]), sin(m[1]), L); });
  on("has a #° angle and hypotenuse @\\. find the side (opposite|adjacent)", (m) => right(cos(m[1]), sin(m[1]), { x: m[1] + "°", hyp: m[2], [m[3] === "opposite" ? "opp" : "adj"]: q }));
  on("has a #° angle\\. the adjacent side is @\\. find the opposite", (m) => right(cos(m[1]), sin(m[1]), { x: m[1] + "°", adj: m[2], opp: q }));
  on("has a #° angle\\. the side (adjacent|opposite) (?:to )?it is @\\. find the hyp", (m) => right(cos(m[1]), sin(m[1]), { x: m[1] + "°", [m[2] === "opposite" ? "opp" : "adj"]: m[3], hyp: q }));
  on("side opposite x is @ and the side adjacent is @", (m) => right(num(m[2]), num(m[1]), { x: "x", opp: m[1], adj: m[2] }));
  on("side opposite x is @ and the hypotenuse is @", (m) => right(Math.sqrt(num(m[2]) ** 2 - num(m[1]) ** 2), num(m[1]), { x: "x", opp: m[1], hyp: m[2] }));
  on("side adjacent to x is @ and the hypotenuse is @", (m) => right(num(m[1]), Math.sqrt(num(m[2]) ** 2 - num(m[1]) ** 2), { x: "x", adj: m[1], hyp: m[2] }));
  on("side opposite x is #, the adjacent side is # and the hypotenuse is #", (m) => right(+m[2], +m[1], { x: "x", opp: m[1], adj: m[2], hyp: m[3] }));
  on("from @ away on level ground, the angle of elevation.*is #°", (m) => tower({ adj: m[1], x: m[2] + "°", opp: q }));
  // bearings
  on("which direction is a bearing of #°", (m) => bearing(+m[1], { cw: m[1] + "°" }));
  on("bearing of (north|south|east|west|north-east|north-west|south-east|south-west)\\?", (m) => { const b = { north: 0, "north-east": 45, east: 90, "south-east": 135, south: 180, "south-west": 225, west: 270, "north-west": 315 }[m[1].toLowerCase()]; return b ? bearing(b, { cw: q }) : ""; });
  on("measured clockwise from north is #°", (m) => bearing(+m[1], { cw: m[1] + "°" }));
  on("bearing of b from a is #°\\. what is the bearing of a", (m) => back(+m[1]));
  on("b is #° anticlockwise from north at a", (m) => bearing(360 - m[1], { ccw: m[1] + "°", from: "A", to: "B" }));
  on("bearing of #°, then turns #° (clockwise|anticlockwise)", (m) => turning(+m[1], +m[2], m[3].toLowerCase()));
  on("a ship is @ from port on a bearing of #°", (m) => bearing(+m[2], { cw: m[2] + "°", along: m[1], from: "Port" }));
  // area and perimeter
  on("a rectangle is @ by @(?:\\. find its (?:perimeter|area)|, each to)", (m) => { const a = num(m[1]), b = num(m[2]), z = a >= b; return rect(Math.max(a, b), Math.min(a, b), { w: z ? m[1] : m[2], h: z ? m[2] : m[1] }); });
  on("rectangle has area (\\S+ \\S+) and length @\\. find its width", (m) => { const l = num(m[2]), w = num(m[1]) / l; return rect(l, w, { w: m[2], h: q, in: m[1] }); });
  on("triangle has base @, perpendicular height @ and a sloping side of @", (m) => heightTriangle({ b: m[1], h: m[2], s: m[3], ratio: num(m[2]) / num(m[1]) })[0].done("Triangle"));
  on("parallelogram has base @, perpendicular height @ and sloping side @", (m) => slant({ b: m[1], h: m[2], s: m[3] }));
  on("trapezium has parallel sides @ and @, and height @", (m) => trapezium(num(m[1]), num(m[2]), { a: m[1], b: m[2], h: m[3] }));
  on("trapezium has area (\\S+ \\S+) and parallel sides @ and @", (m) => trapezium(num(m[2]), num(m[3]), { a: m[2], b: m[3], h: q, in: m[1] }));
  on("area of a trapezium:.*a=#, *b=#, *h=#", (m) => trapezium(+m[1], +m[2], { a: "a", b: "b", h: "h" }));
  on("an? @ by @ rectangle is cut from the corner of an? @ by @ rectangle", (m) => { let [w, h, W, H] = [1, 2, 3, 4].map((i) => num(m[i])); if (W < H) [W, H, w, h] = [H, W, h, w]; return w < W && h < H ? ell(W, H, w, h, " cm") : h < W && w < H ? ell(W, H, h, w, " cm") : ""; });
  on("triangle has area (\\S+ \\S+) and base @\\. find its perp", (m) => { const [p, T] = heightTriangle({ b: m[2], h: q, ratio: 2 * num(m[1]) / num(m[2]) ** 2 }); return p.text([T[1][0] * .56, 18], m[1], { z: 15 }).done("Triangle"); });
  on("a square has area (\\S+ \\S+)\\.", (m) => rect(1, 1, { square: 1, in: m[1] }));
  on("(?:fence all round|carpet) an? @ by @ (garden|room)", (m) => { const a = num(m[1]), b = num(m[2]), z = a >= b; return rect(Math.max(a, b), Math.min(a, b), { w: z ? m[1] : m[2], h: z ? m[2] : m[1], in: m[3][0].toUpperCase() + m[3].slice(1) }); });
  on("rectangle has length (\\S+) and width (\\S+?)\\.", (m) => rect(1.8, 1, { w: m[1], h: m[2] }));
  on("a rectangle is # cm longer than it is wide\\. its perimeter is (\\S+ \\S+)\\.", (m) => { const w = (num(m[2]) / 2 - m[1]) / 2; return rect(w + +m[1], w, { h: "x", w: "x+" + m[1] }); });
  // circles
  on("a circle has (radius|diameter) @", (m) => round({ [m[1][0].toLowerCase()]: m[2] }));
  on("a circle has (circumference|area) (\\S+ \\S+)\\. find its (radius|diameter)", (m) => round({ [m[3][0].toLowerCase()]: q, ...(m[1].toLowerCase() === "area" ? { in: m[2] } : {}) }));
  on("wheel has diameter @", (m) => round({ d: m[1], wheel: 1 }));
  on("(?:area|perimeter) of a (semicircle|quarter circle) with radius @", (m) => slice(m[1] === "semicircle" ? 180 : 90, { r: m[2] }, 0));
  on("circle of radius @ is cut out of a circle of radius @", (m) => ring(num(m[1]), num(m[2]), " cm"));
  on("sector has radius @ and angle #°", (m) => slice(+m[2], { r: m[1], t: m[2] + "°" }));
  on("sector has radius @ and arc length (\\S+ \\S+)\\.", (m) => slice(clamp(num(m[2]) * 180 / num(m[1]), 20, 340), { r: m[1], arc: m[2], t: q }));
  on("sector has angle #° and area (\\S+ \\S+)\\.", (m) => slice(+m[1], { r: q, t: m[1] + "°", in: m[2] }));
  // solids
  on("(?:volume|surface area) of a cube with side @", (m) => box(1, 1, 1, { cube: 1, l: m[1] }));
  on("(?:volume|surface area) of a cuboid @ by @ by @", (m) => box(num(m[1]), num(m[2]), num(m[3]), { l: m[1], w: m[2], h: m[3] }));
  on("prism has cross-sectional area (\\S+ \\S+) and length @", (m) => prism([[0, 0], [95, 0], [95, 38], [68, 78], [0, 78]], { in: m[1], len: m[2], shade: 1 })[0].done("Prism"));
  on("triangular prism has a cross-section with base @ and height @\\. the prism is @ long", (m) => triPrism({ b: m[1], h: m[2], len: m[3] }));
  on("surface area of a cylinder with radius @ and height @|volume of a cylinder with radius @ and height @", (m) => { const r = m[1] || m[3], h = m[2] || m[4]; return cylinder({ r, h }, { ratio: num(h) / num(r) / 1.7 })[0].done("Cylinder"); });
  on("a cube has volume (\\S+ \\S+)\\.", (m) => box(1, 1, 1, { cube: 1, l: q, fill: m[1] }));
  on("a cylinder has volume (\\S+ \\S+) and radius @", (m) => cylinder({ r: m[2], h: q, in: m[1] })[0].done("Cylinder"));
  on("a cuboid has volume (\\S+ \\S+), length @ and width @", (m) => { const l = num(m[2]), w = num(m[3]); return box(l, w, num(m[1]) / l / w, { l: m[2], w: m[3], h: q, fill: m[1] }); });
  on("fit in an? @ by @ by @ box|a tank is @ by @ by @\\.", (m) => { const a = m.slice(1).filter(Boolean); return box(num(a[0]), num(a[1]), num(a[2]), { l: a[0], w: a[1], h: a[2] }); });
  on("pyramid has a square base of side @ and height @", (m) => pyramid({ b: m[1], b2: m[1], h: m[2] }));
  on("volume of a cone with radius @ and height @", (m) => cone({ r: m[1], h: m[2] }).done("Cone"));
  on("surface area of a cone with radius @ and slant height @", (m) => cone({ r: m[1], s: m[2] }).done("Cone"));
  on("a cone has radius @ and perpendicular height @", (m) => cone({ r: m[1], h: m[2], s: q }).done("Cone"));
  on("a cone has volume (\\S+ \\S+) and radius @", (m) => cone({ r: m[2], h: q }).done("Cone"));
  on("of a (?:solid )?(sphere|hemisphere) with (radius|diameter) @", (m) => ball({ [m[2][0]]: m[3] }, m[1] === "hemisphere"));
  on("a sphere has surface area", () => ball({ r: q }));
  on("a pyramid has base area (\\S+ \\S+) and volume", () => pyramid({ h: q }));
  on("a solid is a cylinder \\(radius @, height @\\) with a (hemisphere|cone).*?(?:height @\\)? on top|on top)", (m) => {
    const [p, r, , h] = cylinder({ r: m[1], h: m[2] }, { open: 1, h: m[3] === "cone" ? 66 : 78, r: m[3] === "cone" ? 72 : 56 });
    if (m[3] === "hemisphere") p.curve([0, h], r, 0, 180, { shut: 1, stroke: "none" }).curve([0, h], r, 0, 180); else cone({ h: m[4] }, { on: p, y: h, r, h: 88 });
    return p.curve([0, h], 14, 180, 360, { rx: r, w: 1.3 }).curve([0, h], 14, 0, 180, { rx: r, w: 1.3, dash: 1 }).done("Cylinder with a " + m[3] + " on top");
  });
  // sine and cosine rules
  on("in triangle abc, a=#°, b=#° and b=@", (m) => abc(+m[1], +m[2], 180 - m[1] - m[2], { A: m[1] + "°", B: m[2] + "°", b: m[3], a: "a" }));
  on("in triangle abc, a=#°, a=@ and b=@", (m) => { const B = deg(Math.asin(clamp(num(m[3]) * sin(m[1]) / num(m[2]), -1, 1))); return abc(+m[1], B, 180 - m[1] - B, { A: m[1] + "°", a: m[2], b: m[3], B: q }); });
  on("in triangle abc, b=@, c=@ and a=#°", (m) => { const b = num(m[1]), c = num(m[2]), a = Math.sqrt(b * b + c * c - 2 * b * c * cos(m[3])), B = cosAngle(b, a, c); return abc(+m[3], B, 180 - m[3] - B, { A: m[3] + "°", b: m[1], c: m[2], a: "a" }); });
  on("a triangle has sides a=@, b=@ and c=@", (m) => { const [a, b, c] = [1, 2, 3].map((i) => num(m[i])), A = cosAngle(a, b, c), B = cosAngle(b, a, c); return abc(A, B, 180 - A - B, { a: m[1], b: m[2], c: m[3], A: q }); });
  on("two sides of a triangle are @ and @, with an angle of #°", (m) => { const T = fit([[0, 0], [num(m[1]), 0], at(O, +m[3], num(m[2]))], 210, 135), g = centre(T), p = pic().path(T); p.side(T[0], T[1], m[1], g).side(T[0], T[2], m[2], g); if (m[3] <= 135) return p.corner(T[0], T[1], T[2], m[3] + "°").done("Triangle");
    const e = at(T[0], m[3] / 2, 9); return p.corner(T[0], T[1], T[2], "", { r: 15 }).lead([e[0] + 26, e[1] + 62], e, m[3] + "°").done("Triangle"); });
  // transformations
  on("^\\(#, ?#\\) is (translated by|reflected in|rotated|enlarged)(.*)", (m, s) => {
    const P = [+m[1], +m[2]], r = m[4]; let g, c, t;
    if (/reflected/i.test(m[3])) {
      if ((t = /line (x|y)=(-?\d+)/.exec(r))) { const v = +t[2], X = t[1] === "x"; g = grid([P, X ? [v, 0] : [0, v]], X ? { xs: [2 * v - P[0]] } : { ys: [2 * v - P[1]] }); const a = X ? [v, g.y0] : [g.x0, v], b = X ? [v, g.y1] : [g.x1, v]; g.p.line(g.at(a), g.at(b), { hi: true, dash: 1 }); X ? g.p.near(g.at([v, g.y0]), -90, t[0].slice(5), 8, { z: 15 }) : g.p.near(g.at([g.x0, v]), 180, t[0].slice(5), 6, { z: 15 }); }
      else { const e = Math.max(Math.abs(P[0]), Math.abs(P[1])); g = grid([P, [-e, -e], [e, e]]); const lo = Math.max(g.x0, g.y0), hi = Math.min(g.x1, g.y1); if (/y=x/.test(r)) g.p.line(g.at([lo, lo]), g.at([hi, hi]), { hi: true, dash: 1 }); else if (/y=-x/.test(r)) g.p.line(g.at([-hi, hi]), g.at([hi, -hi]), { hi: true, dash: 1 }); else if (/x-axis/.test(r)) g.p.line(g.at([g.x0, 0]), g.at([g.x1, 0]), { hi: true }); else g.p.line(g.at([0, g.y0]), g.at([0, g.y1]), { hi: true }); }
      return g.point(P, show(P)).p.done("Point and mirror line on a grid");
    }
    if (/translated/i.test(m[3])) { t = /\[(-?\d+);(-?\d+)\]/.exec(r); g = grid([P, [P[0] + +t[1], P[1] + +t[2]]]); return g.point(P, show(P)).p.done("Point on a grid"); }
    c = /\((-?\d+), ?(-?\d+)\)/.exec(r); if (!c) return ""; c = [+c[1], +c[2]];
    const e = Math.max(Math.abs(P[0] - c[0]), Math.abs(P[1] - c[1]));
    g = grid(/rotated/i.test(m[3]) ? [P, [c[0] - e, c[1] - e], [c[0] + e, c[1] + e]] : [P, c]);
    if (/enlarged/i.test(m[3])) g.p.line(g.at(c), g.at(P), { dash: 1 });
    g.p.dot(g.at(c), { fill: "currentColor" }); if (c[0] || c[1]) g.point(c, show(c), P[1] > c[1] ? -90 : 90);
    return g.point(P, show(P)).p.done("Point and centre on a grid");
  });
  on("a side of @ becomes @ after an enlargement", (m) => pair({ a: m[1] }, { a: m[2] }, num(m[2]) / num(m[1])));
  // similarity
  on("two similar triangles have matching sides @ and @\\. another side of the smaller triangle is @", (m) => pair({ a: m[1], b: m[3] }, { a: m[2], b: q }, num(m[2]) / num(m[1])));
  on("two similar shapes have matching sides @ and @", (m) => pair({ a: m[1] }, { a: m[2] }, num(m[2]) / num(m[1])));
  on("two similar shapes have length scale factor #\\. the (smaller|larger) has area (\\S+ \\S+)\\.", (m) => pair({ in: m[2] === "smaller" ? m[3] : q }, { in: m[2] === "smaller" ? q : m[3] }, +m[1]));
  on("two similar solids have length scale factor #\\. the (smaller|larger) has volume (\\S+ \\S+)\\.", (m) => pair({ in: m[2] === "smaller" ? m[3] : q }, { in: m[2] === "smaller" ? q : m[3] }, +m[1], "solid"));
  on("two similar shapes have areas (\\S+ \\S+) and (\\S+ \\S+)\\. a side of the smaller is @", (m) => pair({ a: m[3], in: m[1] }, { a: q, in: m[2] }, Math.sqrt(num(m[2]) / num(m[1]))));
  on("three sides of one triangle match", () => congruent("SSS"));
  on("two sides and the angle between them are equal", () => congruent("SAS"));
  on("two angles and the side between them are equal", () => congruent("ASA"));
  on("two right-angled triangles have equal hypotenuses", () => congruent("RHS"));
  // vectors
  on("a is \\(#, ?#\\) and b is \\(#, ?#\\)", (m) => { const A = [+m[1], +m[2]], B = [+m[3], +m[4]], g = grid([A, B]), up = A[1] <= B[1]; g.p.arrow(g.at(A), g.at(B), { hi: true }); return g.point(A, "A", up ? -90 : 90).point(B, "B", up ? 90 : -90).p.done("Points A and B on a grid"); });
  on("magnitude \\(length\\) of \\[#;#\\]", (m) => { const x = +m[1], y = +m[2], T = fit([[0, 0], [Math.abs(x), 0], [Math.abs(x), Math.abs(y)]], 175, 130).map((v) => [v[0] * Math.sign(x), v[1] * Math.sign(y)]), g = centre(T); return pic().line(T[0], T[1], { dash: 1 }).line(T[1], T[2], { dash: 1 }).arrow(T[0], T[2], { hi: true }).side(T[0], T[1], x, g).side(T[1], T[2], y, g).side(T[0], T[2], q, T[1]).done("Vector with its two parts"); });
  on("→oa=(\\S*a) and →ob=(\\S*b)(.*)", (m) => {
    const A = [150, -20], B = [55, 115], p = pic().line(A, B), r = m[3], k = /ap:pb=(\d+):(\d+)/i.exec(r), M = k ? mid(A, B, k[1] / (+k[1] + +k[2])) : /midpoint/.test(r) ? mid(A, B) : null;
    p.arrow(O, A).arrow(O, B).side(O, A, m[1], B, { it: 1, bold: 1 }).side(O, B, m[2], A, { it: 1, bold: 1 }).near(O, 200, "O", 5, { bold: 1 }).near(A, -10, "A", 6, { bold: 1 }).near(B, 90, "B", 6, { bold: 1 });
    if (M) p.dot(M).near(M, 40, k ? "P" : "M", 6, { bold: 1 }); if (M && /→o[mp]/i.test(r)) p.line(O, M, { dash: 1 }); if (M && !k) p.ticks(A, M).ticks(M, B);
    return p.done("Triangle OAB");
  });
  on("a and b are @ apart\\. how many points", (m) => pic().line(O, [170, 0]).dot(O).dot([170, 0]).near(O, 90, "A", 8, { bold: 1 }).near([170, 0], 90, "B", 8, { bold: 1 }).near([85, 0], -90, m[1], 8).done("Points A and B"));
  // properties of shapes
  on("(?:lines of symmetry does|order of rotational symmetry of) an? (?:regular )?([a-z ]+?)(?: have)?\\?", (m) => flat(m[1]));
  on("how many (?:edges|faces|vertices) does an? (.+?) have", (m) => solid(m[1]));
  on("(?:plan view|front elevation) of an? (\\w+)", (m) => solid(m[1]));
  on("which solid has a net of (.+?)\\?", (m) => net(m[1]));
  on("line from the centre to the circumference|line which touches a circle|line joining two points on the circ|region between two radii|region between a chord and an arc|what is part of the circumference|longest possible chord", (m, s) => partOfCircle(s));
  // graphs
  on("quadratic graph has roots x=# and x=#", (m) => {
    const a = Math.min(m[1], m[2]), b = Math.max(m[1], m[2]), p = pic(), X = (x) => (x - a) / (b - a) * 110, ps = []; for (let i = -6; i <= 26; i++) { const t = i / 20; ps.push([t * 110, t * (t - 1) * 190]); }
    const z = clamp(X(0), -52, 162), far = X(0) !== z;
    p.arrow([-62, 0], [178, 0], { w: 1.7, k: 7 }); if (!far) p.arrow([z, -58], [z, 92], { w: 1.7, k: 7 }).near([z, 92], 90, "y", 2, { z: 15 });
    return p.path(ps, { open: 1, hi: 1 }).dot(O).dot([110, 0]).near([178, 0], 0, "x", 3, { z: 15 }).near(O, 225, a, 7, { z: 17 }).near([110, 0], -45, b, 7, { z: 17 }).done("Quadratic graph");
  });
  on("circle, centre \\(0, ?0\\), with (radius|diameter) #|circle, centre \\(0, ?0\\), passes through \\(#, ?#\\)|centre \\(0, ?0\\)\\. what is the gradient of the (radius|tangent) (?:to|at) \\(#, ?#\\)|tangent to x²\\+y²=# at \\(#, ?#\\)", (m) => {
    const r = 66, p = pic(), P = m[3] != null ? [+m[3], +m[4]] : m[6] != null ? [+m[6], +m[7]] : m[9] != null ? [+m[9], +m[10]] : null, tan = m[5] === "tangent" || m[9] != null;
    p.circle(O, r).arrow([-95, 0], [95, 0], { w: 1.5, k: 7 }).arrow([0, -84], [0, 88], { w: 1.5, k: 7 }).near([95, 0], 0, "x", 3, { z: 15 }).near([0, 88], 90, "y", 2, { z: 15 });
    if (!P) return (m[1][0] === "r" ? p.line(O, at(O, 35, r), { hi: true }).near(at(O, 35, r * .55), 125, m[2], 4) : p.line(at(O, 215, r), at(O, 35, r), { hi: true }).near(at(O, 35, r * .5), 125, m[2], 4)).done("Circle, centre the origin");
    const d = dir(O, P), E = at(O, d, r); p.line(O, E, { hi: !tan }).dot(E); if (tan) p.line(at(E, d + 90, 62), at(E, d - 90, 62), { hi: true });
    return p.round(E, [d, d + 25, d - 25, d + 50, d - 50], show(P), 7, { z: 16 }).done("Circle, centre the origin");
  });
  on("on a distance–time graph, a line goes from \\(#, ?#\\) to \\(#, ?#\\)|velocity–time graph goes in a straight line from \\(#, ?#\\) to \\(#, ?#\\)", (m, s) => {
    const v = m[5] != null, k = v ? 5 : 1, A = [+m[k], +m[k + 1]], B = [+m[k + 2], +m[k + 3]], g = grid([A, B], { free: 1, sx: B[0] <= 12 ? 1 : 0, names: v ? ["Time (s)", "Velocity (m/s)"] : [`Time (${/minutes|mins/.test(s) ? "min" : /in s\b|seconds/.test(s) ? "s" : "hours"})`, `Distance (${/metres|and m\b/.test(s) ? "m" : "km"})`] });
    g.p.line(g.at(A), g.at(B), { hi: true }); return g.point(A).point(B).p.done(v ? "Velocity–time graph" : "Distance–time graph");
  });
  on("velocity–time graph is a trapezium with parallel sides # and # and height #", (m) => { const a = Math.min(m[1], m[2]), b = Math.max(m[1], m[2]), W = 190, w = clamp(W * a / b, 34, 150), x = (W - w) * .45, p = pic(); p.arrow(O, [W + 18, 0], { w: 1.7, k: 7 }).arrow(O, [0, 118], { w: 1.7, k: 7 }).path([O, [W, 0], [x + w, 88], [x, 88]]).near([W / 2, 0], -90, b, 5).near([x + w / 2, 88], 90, a, 4).line([x, 88], [0, 88], { dash: 1, w: 1.3 }).near([0, 88], 180, m[3], 5); return p.near([W + 18, 0], -90, "Time", 8, { z: 14 }).near([0, 118], 0, "Velocity", 6, { z: 14 }).done("Velocity–time graph"); });
  on("constant @/s for # s\\.|from rest to @/s in # s\\.", (m) => { const flat_ = m[1] != null, v = parseFloat(m[1] || m[3]), t = m[2] || m[4], p = pic(); p.path(flat_ ? [O, [170, 0], [170, 80], [0, 80]] : [O, [170, 0], [170, 90]]).arrow(O, [195, 0], { w: 1.7, k: 7 }).arrow(O, [0, 112], { w: 1.7, k: 7 }); if (!flat_) p.line([170, 90], [0, 90], { dash: 1, w: 1.3 }); return p.near([0, flat_ ? 80 : 90], 180, v, 5).near([170, 0], -90, t, 5).near([85, 0], -90, "Time (s)", 6, { z: 14 }).near([0, 112], 0, "Velocity (m/s)", 6, { z: 14 }).done("Velocity–time graph"); });
  on("a curve passes through (.*)trapeziums to estimate", (m, s) => { const P = [...s.matchAll(/\((-?[\d.]+), ?(-?[\d.]+)\)/g)].map((x) => [+x[1], +x[2]]), g = grid(P, { free: 1, sx: 1 }), V = P.map(g.at); g.p.path([[V[0][0], 0], ...V, [V[V.length - 1][0], 0]]); V.forEach((v) => g.p.line([v[0], 0], v, { dash: 1 })); g.p.path(V, { open: 1, hi: 1 }); P.forEach((a) => g.point(a, a[1])); return g.p.done("Trapeziums under a curve"); });
  // probability and statistics
  on("a bag has (.+?) (?:counters|balls|sweets|marbles)", (m) => bag([...m[1].matchAll(/(\d+) (red|blue|green|yellow|white|black)/g)].map((x) => [+x[1], x[2]])));
  on("venn diagram shows # in a only, # in b only, # in both and # in neither", (m) => venn(m[1], m[3], m[2], m[4]));
  on("in a pie chart, a sector of #° shows # (\\w+)", (m) => pie(+m[1], m[2]));
  on("pie chart shows # \\w+\\. the “(\\w+)” sector has an angle of #°", (m) => pie(+m[3], m[2][0].toUpperCase() + m[2].slice(1)));
  on("^(\\d+) out of (\\d+) people chose (\\w+)\\. what angle", (m) => pie(360 * m[1] / m[2], m[3][0].toUpperCase() + m[3].slice(1), "?"));
  on("one circle stands for # (\\w+)\\. how many \\w+ do ([\\d.]+)(?: ?(\\d)/(\\d))? circles", (m) => pictogram(+m[3] + (m[4] ? m[4] / m[5] : 0), m[1], m[2]));
  on("minimum #, lower quartile #, median #, upper quartile #, maximum #", (m) => boxPlot(m.slice(1).map(Number)));
  on("percentage of the data is|a box plot shows # people|length of the box in a box plot|line inside the box of", () => boxPlot());
  on("on a scatter graph, the (?:crosses|points|plotted points) (.*)\\. what type", (m) => scatter(m[1]));
  on("the class #<x≤# has frequency #\\. find", (m) => bars([[+m[1], +m[2], 1, "Freq. " + m[3], q]], { from: +m[1] }));
  on("bar covers #<x≤# and has frequency density #", (m) => bars([[+m[1], +m[2], 1, "Freq. ?", m[3]]], { from: +m[1] }));
  on("have widths # and #, and frequency densities # and #", (m) => bars([[0, +m[1], +m[3], "", m[3]], [+m[1], +m[1] + +m[2], +m[4], "", m[4]]], { wide: [m[1], m[2]] }));
  on("bar has frequency # and frequency density #", (m) => bars([[0, 1, 1, "Freq. " + m[1], ""]], { wide: [q] }).replace("</svg>", "</svg>"));
  on("the class #<x≤# has frequency #\\. estimate how many values are (greater|less|more|smaller) than #", (m) => bars([[+m[1], +m[2], 1, "", ""]], { from: +m[1], shade: +m[5] }));
  on("two bars have the same height, but one is twice as wide", () => bars([[0, 1, 1, "", ""], [1.4, 3.4, 1, "", ""]], { quiet: 1 }));

  /* The question as plain text, which is what the patterns above read */
  function plain(s) {
    return s.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/\\begin\{pmatrix\}(.*?)\\\\(.*?)\\end\{pmatrix\}/g, "[$1;$2]").replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
      .replace(/\\overrightarrow\{(\w+)\}/g, "→$1").replace(/\\(?:text|mathbf)\{([^{}]*)\}/g, "$1").replace(/\^\\circ/g, "°").replace(/\\le\b/g, "≤").replace(/\\lt\b/g, "<").replace(/\\pi\b/g, "π").replace(/\^2/g, "²").replace(/\^3/g, "³")
      .replace(/\\[() ,]/g, "").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/([<≤]) /g, "$1").replace(/\s+/g, " ").trim();
  }
  const cache = new Map();
  function diagramFor(question) {
    if (cache.has(question)) return cache.get(question);
    const s = plain(question); let out = "";
    for (const [re, fn] of rules) { const m = re.exec(s); if (m) { try { out = fn(m, s) || ""; } catch (e) { console.error(s, e); } if (/NaN|undefined|Infinity/.test(out)) { console.error("bad diagram", s); out = ""; } break; } }
    cache.set(question, out);
    return out;
  }
  diagramFor.plain = plain;
  return diagramFor;
})();
if (typeof module === "object") module.exports = diagramFor;
