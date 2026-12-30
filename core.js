/* core.js — math engine, plotting and UI helpers for the Control Systems Lab.
   Polynomials are coefficient arrays in descending powers, exactly like MATLAB: [1 3 2] = s^2+3s+2. */
'use strict';

/* ---------- complex numbers ---------- */
const C = {
  n: (re, im = 0) => ({ re, im }),
  add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
  sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
  mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
  div: (a, b) => { const d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; },
  abs: a => Math.hypot(a.re, a.im),
  scale: (a, k) => ({ re: a.re * k, im: a.im * k }),
};

/* ---------- polynomials ---------- */
const P = {
  trim(p) {
    p = p.map(Number);
    const m = Math.max(1e-300, ...p.map(Math.abs));
    let i = 0;
    while (i < p.length - 1 && Math.abs(p[i]) <= 1e-12 * m) i++;
    return p.slice(i);
  },
  deg: p => P.trim(p).length - 1,
  add(a, b) {
    const n = Math.max(a.length, b.length), r = new Array(n).fill(0);
    a.forEach((v, i) => r[n - a.length + i] += v);
    b.forEach((v, i) => r[n - b.length + i] += v);
    return P.trim(r);
  },
  sub: (a, b) => P.add(a, b.map(v => -v)),
  mul(a, b) {
    const r = new Array(a.length + b.length - 1).fill(0);
    a.forEach((x, i) => b.forEach((y, j) => r[i + j] += x * y));
    return r;
  },
  scale: (a, k) => a.map(v => v * k),
  pow(a, n) { let r = [1]; for (let i = 0; i < n; i++) r = P.mul(r, a); return r; },
  deriv(p) { const n = p.length - 1; return n < 1 ? [0] : p.slice(0, -1).map((v, i) => v * (n - i)); },
  val(p, x) { return p.reduce((acc, c) => acc * x + c, 0); },
  valC(p, z) { let r = C.n(0); for (const c of p) r = C.add(C.mul(r, z), C.n(c)); return r; },
  /* polynomial with complex coefficients from roots */
  fromRootsC(rs) {
    let r = [C.n(1)];
    for (const z of rs) {
      const n = new Array(r.length + 1).fill(0).map(() => C.n(0));
      r.forEach((c, i) => { n[i] = C.add(n[i], c); n[i + 1] = C.sub(n[i + 1], C.mul(c, z)); });
      r = n;
    }
    return r;
  },
  /* long division: returns {q, r} */
  div(a, b) {
    a = P.trim(a); b = P.trim(b);
    if (a.length < b.length) return { q: [0], r: a };
    const q = new Array(a.length - b.length + 1).fill(0), r = a.slice();
    for (let i = 0; i < q.length; i++) {
      const f = r[i] / b[0]; q[i] = f;
      for (let j = 0; j < b.length; j++) r[i + j] -= f * b[j];
    }
    return { q, r: P.trim(r.slice(q.length).length ? r.slice(q.length) : [0]) };
  },
  roots(p) {
    p = P.trim(p);
    const n = p.length - 1;
    if (n < 1) return [];
    let z0 = 0; /* strip zero roots exactly */
    while (p.length > 1 && Math.abs(p[p.length - 1]) < 1e-14 * Math.max(...p.map(Math.abs))) { p = p.slice(0, -1); z0++; }
    const zeros = Array.from({ length: z0 }, () => C.n(0));
    const m = p.length - 1;
    if (m === 0) return zeros;
    const a = p.map(v => v / p[0]);
    if (m === 1) return zeros.concat([C.n(-a[1])]);
    if (m === 2) {
      const D = a[1] * a[1] - 4 * a[2];
      if (D >= 0) {
        const s = Math.sqrt(D), q = -0.5 * (a[1] + (a[1] >= 0 ? s : -s));
        const r1 = q, r2 = q !== 0 ? a[2] / q : 0;
        return zeros.concat([C.n(r1), C.n(r2)]).sort((x, y) => x.re - y.re);
      }
      return zeros.concat([C.n(-a[1] / 2, Math.sqrt(-D) / 2), C.n(-a[1] / 2, -Math.sqrt(-D) / 2)]);
    }
    /* Aberth–Ehrlich iteration */
    const R = 1 + Math.max(...a.slice(1).map(Math.abs));
    let z = Array.from({ length: m }, (_, k) => C.n(R * 0.7 * Math.cos(2 * Math.PI * k / m + 0.4), R * 0.7 * Math.sin(2 * Math.PI * k / m + 0.4)));
    const d = P.deriv(a);
    for (let it = 0; it < 800; it++) {
      let maxStep = 0;
      for (let i = 0; i < m; i++) {
        const pv = P.valC(a, z[i]), dv = P.valC(d, z[i]);
        if (C.abs(pv) === 0) continue;
        const ratio = C.div(pv, dv);
        let sum = C.n(0);
        for (let j = 0; j < m; j++) if (j !== i) {
          const diff = C.sub(z[i], z[j]);
          if (C.abs(diff) > 0) sum = C.add(sum, C.div(C.n(1), diff));
        }
        const w = C.div(ratio, C.sub(C.n(1), C.mul(ratio, sum)));
        z[i] = C.sub(z[i], w);
        maxStep = Math.max(maxStep, C.abs(w) / (1 + C.abs(z[i])));
      }
      if (maxStep < 1e-15) break;
    }
    z = z.map(r => {
      const tol = 1e-7 * (1 + Math.abs(r.re));
      return Math.abs(r.im) < tol ? C.n(r.re) : r;
    });
    /* enforce exact conjugate pairs */
    const out = [];
    const used = new Array(m).fill(false);
    for (let i = 0; i < m; i++) {
      if (used[i]) continue;
      used[i] = true;
      if (z[i].im === 0) { out.push(z[i]); continue; }
      let best = -1, bd = Infinity;
      for (let j = 0; j < m; j++) if (!used[j]) {
        const dd = Math.hypot(z[j].re - z[i].re, z[j].im + z[i].im);
        if (dd < bd) { bd = dd; best = j; }
      }
      if (best >= 0) {
        used[best] = true;
        const re = (z[i].re + z[best].re) / 2, im = Math.abs(z[i].im - z[best].im) / 2;
        out.push(C.n(re, im), C.n(re, -im));
      } else out.push(z[i]);
    }
    return zeros.concat(out).sort((x, y) => (x.re - y.re) || (y.im - x.im));
  },
  /* group nearly equal roots: [{p, m}] */
  cluster(rs) {
    const g = [];
    for (const r of rs) {
      const f = g.find(c => C.abs(C.sub(c.p, r)) < 2e-3 * (1 + C.abs(r)));
      if (f) { f.sum = C.add(f.sum, r); f.m++; f.p = C.scale(f.sum, 1 / f.m); }
      else g.push({ p: r, m: 1, sum: r });
    }
    return g.map(c => {
      let p = Math.abs(c.p.im) < 1e-7 * (1 + Math.abs(c.p.re)) ? C.n(c.p.re) : c.p;
      return { p, m: c.m };
    });
  },
  /* polish a root of multiplicity m (a simple root of the (m-1)th derivative) */
  polish(poly, p, m) {
    let d = poly; for (let i = 1; i < m; i++) d = P.deriv(d);
    const dd = P.deriv(d);
    for (let it = 0; it < 8; it++) {
      const f = P.valC(d, p), g = P.valC(dd, p);
      if (C.abs(g) < 1e-300) break;
      const step = C.div(f, g);
      p = C.sub(p, step);
      if (C.abs(step) < 1e-15 * (1 + C.abs(p))) break;
    }
    if (Math.abs(p.im) < 1e-9 * (1 + Math.abs(p.re))) p = C.n(p.re);
    return p;
  },
};

/* ---------- rational functions {n, d} ---------- */
const R = {
  make: (n, d = [1]) => R.norm({ n: P.trim(n), d: P.trim(d) }),
  norm(r) {
    let n = P.trim(r.n), d = P.trim(r.d);
    const k = d[0]; if (k !== 0 && k !== 1) { n = n.map(v => v / k); d = d.map(v => v / k); }
    return { n, d };
  },
  add: (a, b) => R.norm({ n: P.add(P.mul(a.n, b.d), P.mul(b.n, a.d)), d: P.mul(a.d, b.d) }),
  sub: (a, b) => R.add(a, { n: b.n.map(v => -v), d: b.d }),
  mul: (a, b) => R.norm({ n: P.mul(a.n, b.n), d: P.mul(a.d, b.d) }),
  div: (a, b) => R.norm({ n: P.mul(a.n, b.d), d: P.mul(a.d, b.n) }),
  pow(a, k) { let r = { n: [1], d: [1] }; for (let i = 0; i < k; i++) r = R.mul(r, a); return r; },
  /* G/(1 + sign*G*H): sign = +1 for negative feedback (MATLAB feedback default) */
  feedback(G, H = { n: [1], d: [1] }, sign = 1) {
    const n = P.mul(G.n, H.d);
    const d = P.add(P.mul(G.d, H.d), P.scale(P.mul(G.n, H.n), sign));
    return R.minreal(R.norm({ n, d }));
  },
  /* cancel common roots (MATLAB minreal) */
  minreal(r, tol = 1e-5) {
    r = R.norm(r);
    if (P.trim(r.n).length === 1 && r.n[0] === 0) return { n: [0], d: [1] };
    const zr = P.roots(r.n), pr = P.roots(r.d);
    const kz = P.trim(r.n)[0], kp = P.trim(r.d)[0];
    const usedP = new Array(pr.length).fill(false), keepZ = [];
    for (const z of zr) {
      let j = -1;
      for (let i = 0; i < pr.length; i++) if (!usedP[i] && C.abs(C.sub(pr[i], z)) < Math.sqrt(tol) * (1 + C.abs(z))) { j = i; break; }
      if (j >= 0) usedP[j] = true; else keepZ.push(z);
    }
    if (keepZ.length === zr.length) return r;
    const keepP = pr.filter((_, i) => !usedP[i]);
    const real = cs => cs.map(c => c.re);
    return R.norm({ n: P.scale(real(P.fromRootsC(keepZ)), kz), d: P.scale(real(P.fromRootsC(keepP)), kp) });
  },
  dcgain: r => { const n = P.trim(r.n), d = P.trim(r.d); return n[n.length - 1] / d[d.length - 1]; },
  proper: r => P.deg(r.n) <= P.deg(r.d),
};

/* ---------- expression parser: "10/(s*(s+2))", "(s+1)(s+3)", "2s^2+3s+1" ---------- */
function parseExpr(str, vars = {}) {
  const src = String(str).replace(/\s+/g, '').replace(/\*\*/g, '^');
  if (!src) throw new Error('Empty expression');
  let i = 0;
  const peek = () => src[i];
  const num = () => {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (!m) throw new Error('Number expected at "' + src.slice(i, i + 6) + '"');
    i += m[0].length; return parseFloat(m[0]);
  };
  const atomStart = c => c && (/[\d.(s]/.test(c) || /[a-zA-Z]/.test(c));
  function atom() {
    const c = peek();
    if (c === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('Missing )'); i++; return v; }
    if (c === 's') { i++; return { n: [1, 0], d: [1] }; }
    if (c && /[\d.]/.test(c)) return { n: [num()], d: [1] };
    const m = /^[a-zA-Z_]\w*/.exec(src.slice(i));
    if (m && m[0] in vars) { i += m[0].length; return { n: [vars[m[0]]], d: [1] }; }
    throw new Error('Unexpected "' + (c || 'end') + '"');
  }
  function power() {
    let b = atom();
    if (peek() === '^') {
      i++;
      const e = num();
      if (!Number.isInteger(e) || e < 0 || e > 20) throw new Error('Powers must be whole numbers 0–20');
      b = R.pow(b, e);
    }
    return b;
  }
  function factor() {
    if (peek() === '-') { i++; const f = factor(); return { n: f.n.map(v => -v), d: f.d }; }
    if (peek() === '+') { i++; return factor(); }
    return power();
  }
  function term() {
    let v = factor();
    for (;;) {
      const c = peek();
      if (c === '*') { i++; v = R.mul(v, factor()); }
      else if (c === '/') { i++; v = R.div(v, factor()); }
      else if (atomStart(c)) v = R.mul(v, power());
      else return v;
    }
  }
  function expr() {
    let v = term();
    for (;;) {
      const c = peek();
      if (c === '+') { i++; v = R.add(v, term()); }
      else if (c === '-') { i++; v = R.sub(v, term()); }
      else return v;
    }
  }
  const v = expr();
  if (i < src.length) throw new Error('Unexpected "' + src.slice(i, i + 6) + '"');
  return R.norm(v);
}
const parseTF = s => R.minreal(parseExpr(s));
/* numbers list "[1 2 3]" or "1, 2, 3" */
function parseVec(s) {
  const v = String(s).replace(/[\[\];]/g, ' ').split(/[\s,]+/).filter(Boolean).map(Number);
  if (!v.length || v.some(x => !isFinite(x))) throw new Error('Use numbers separated by spaces');
  return v;
}
/* matrix "0 1; -2 -3" */
function parseMat(s) {
  const rows = String(s).replace(/[\[\]]/g, '').split(/;|\n/).map(r => r.trim()).filter(Boolean)
    .map(r => r.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some(r => r.length !== rows[0].length || r.some(x => !isFinite(x)))) throw new Error('Rows must be the same length; separate rows with ;');
  return rows;
}

/* ---------- partial fractions (MATLAB residue) ---------- */
function solveC(A, b) {
  const n = A.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (C.abs(M[r][c]) > C.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c];
    if (C.abs(piv) < 1e-300) throw new Error('Singular system');
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = C.div(M[r][c], piv);
      for (let k = c; k <= n; k++) M[r][k] = C.sub(M[r][k], C.mul(f, M[c][k]));
    }
  }
  return M.map((r, i) => C.div(r[n], r[i]));
}
function residue(num, den) {
  num = P.trim(num); den = P.trim(den);
  const lead = den[0];
  let k = [];
  let rem = num;
  if (num.length >= den.length) { const dv = P.div(num, den); k = dv.q; rem = dv.r; }
  const n = den.length - 1;
  const groups = P.cluster(P.roots(den)).map(g => g.m > 1 ? { p: P.polish(den, g.p, g.m), m: g.m } : g);
  const terms = [];
  if (n === 0) return { terms, k, groups };
  const cols = [];
  for (const g of groups) for (let j = 1; j <= g.m; j++) {
    const rs = [];
    groups.forEach(h => { const pw = h === g ? h.m - j : h.m; for (let t = 0; t < pw; t++) rs.push(h.p); });
    const q = P.fromRootsC(rs);
    const col = new Array(n).fill(0).map(() => C.n(0));
    q.forEach((c, i) => { col[n - q.length + i] = c; });
    cols.push({ g, j, col });
  }
  const rhs = new Array(n).fill(0).map(() => C.n(0));
  const rr = rem.map(v => v / lead);
  rr.forEach((v, i) => { const idx = n - rr.length + i; if (idx >= 0) rhs[idx] = C.n(v); });
  const A = rhs.map((_, row) => cols.map(c => c.col[row]));
  const sol = solveC(A, rhs);
  cols.forEach((c, i) => {
    let r = sol[i];
    if (Math.abs(r.im) < 1e-9 * (1 + Math.abs(r.re))) r = C.n(r.re);
    if (Math.abs(r.re) < 1e-12 * (1 + Math.abs(r.im))) r = C.n(0, r.im);
    terms.push({ p: c.g.p, j: c.j, r });
  });
  return { terms, k, groups };
}

/* ---------- state space ---------- */
const M = {
  zeros: (r, c) => Array.from({ length: r }, () => new Array(c).fill(0)),
  eye: n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j))),
  mul(A, B) { return A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))); },
  add: (A, B) => A.map((r, i) => r.map((v, j) => v + B[i][j])),
  scale: (A, k) => A.map(r => r.map(v => v * k)),
  trace: A => A.reduce((s, r, i) => s + r[i], 0),
};
/* MATLAB tf2ss (controller canonical form) */
function tf2ss(num, den) {
  den = P.trim(den); num = P.trim(num);
  const a0 = den[0], a = den.map(v => v / a0), n = a.length - 1;
  if (num.length > den.length) throw new Error('Transfer function is improper (numerator degree is higher)');
  const b = new Array(n + 1 - num.length).fill(0).concat(num.map(v => v / a0));
  if (n === 0) return { A: [], B: [], C: [], D: [[b[0]]], n: 0 };
  const A = M.zeros(n, n);
  for (let j = 0; j < n; j++) A[0][j] = -a[j + 1];
  for (let i = 1; i < n; i++) A[i][i - 1] = 1;
  const B = M.zeros(n, 1); B[0][0] = 1;
  const Cm = [Array.from({ length: n }, (_, j) => b[j + 1] - b[0] * a[j + 1])];
  return { A, B, C: Cm, D: [[b[0]]], n };
}
/* ss2tf via Faddeev–LeVerrier; returns one TF per output (input column iu) */
function ss2tf(A, B, Cm, D, iu = 0) {
  const n = A.length;
  const a = [1];
  let N = M.eye(n);
  const Ns = [N];
  for (let k = 1; k <= n; k++) {
    const AN = M.mul(A, N);
    const ck = -M.trace(AN) / k;
    a.push(ck);
    N = M.add(AN, M.scale(M.eye(n), ck));
    if (k < n) Ns.push(N);
  }
  const bcol = B.map(r => [r[iu]]);
  return Cm.map((crow, io) => {
    const num = new Array(n + 1).fill(0);
    for (let k = 0; k < n; k++) num[k + 1] = M.mul([crow], M.mul(Ns[k], bcol))[0][0];
    const d = D[io] ? D[io][iu] || 0 : 0;
    for (let k = 0; k <= n; k++) num[k] += d * a[k];
    return R.minreal({ n: P.trim(num.map(v => Math.abs(v) < 1e-12 ? 0 : v)), d: a });
  });
}

/* ---------- simulation ---------- */
function rk4(f, x0, t0, t1, n, onStep) {
  const h = (t1 - t0) / n; let x = x0.slice();
  onStep(t0, x);
  for (let k = 0; k < n; k++) {
    const t = t0 + k * h;
    const k1 = f(t, x);
    const k2 = f(t + h / 2, x.map((v, i) => v + h / 2 * k1[i]));
    const k3 = f(t + h / 2, x.map((v, i) => v + h / 2 * k2[i]));
    const k4 = f(t + h, x.map((v, i) => v + h * k3[i]));
    x = x.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    onStep(t + h, x);
  }
  return x;
}
function fastestPole(den) {
  const rs = P.roots(den);
  return rs.reduce((m, r) => Math.max(m, C.abs(r)), 0);
}
/* simulate a transfer function: input 'step' | 'impulse' | 'ramp' | 'parabola' | function(t) */
function simTF(tf, input = 'step', tEnd = null, amp = 1) {
  tf = R.norm(tf);
  if (!tEnd) tEnd = autoTime(tf.d);
  const ss = tf2ss(tf.n, tf.d);
  const n = ss.n;
  const u = typeof input === 'function' ? input
    : input === 'step' ? () => amp : input === 'ramp' ? t => amp * t : input === 'parabola' ? t => amp * t * t / 2 : () => 0;
  const t = [], y = [];
  if (n === 0) {
    for (let k = 0; k <= 400; k++) { const tt = tEnd * k / 400; t.push(tt); y.push(ss.D[0][0] * (input === 'impulse' ? 0 : u(tt))); }
    return { t, y };
  }
  const wmax = fastestPole(tf.d);
  let steps = Math.ceil(tEnd / Math.min(tEnd / 1200, 0.25 / Math.max(wmax, 1e-9)));
  steps = Math.min(Math.max(steps, 600), 60000);
  const every = Math.max(1, Math.floor(steps / 1500));
  const x0 = input === 'impulse' ? ss.B.map(r => r[0] * amp) : new Array(n).fill(0);
  const f = (tt, x) => {
    const uu = input === 'impulse' ? 0 : u(tt);
    return ss.A.map((r, i) => r.reduce((s, v, j) => s + v * x[j], 0) + ss.B[i][0] * uu);
  };
  let k = 0;
  rk4(f, x0, 0, tEnd, steps, (tt, x) => {
    if (k++ % every) return;
    const uu = input === 'impulse' ? 0 : u(tt);
    t.push(tt); y.push(ss.C[0].reduce((s, v, j) => s + v * x[j], 0) + ss.D[0][0] * uu);
  });
  return { t, y };
}
function autoTime(den) {
  const rs = P.roots(den);
  if (!rs.length) return 5;
  let sig = Infinity, unstable = false;
  for (const r of rs) {
    if (r.re > -1e-9) { unstable = true; continue; }
    sig = Math.min(sig, -r.re);
  }
  let T = isFinite(sig) ? 5.5 / sig : 10;
  if (unstable) T = isFinite(sig) ? Math.min(T, 20) : 10;
  const wmax = Math.max(...rs.map(r => Math.abs(r.im)));
  if (wmax > 0) T = Math.max(T, Math.min(3 * 2 * Math.PI / wmax, 60));
  return niceCeil(Math.min(Math.max(T, 0.05), 5000));
}
function niceCeil(x) {
  const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}
/* MATLAB stepinfo (2% settling, 10–90% rise) */
function stepInfo(t, y, yf) {
  if (yf === undefined) yf = y[y.length - 1];
  const out = { final: yf, rise: NaN, peak: -Infinity, tpeak: NaN, os: 0, settle: NaN };
  if (!isFinite(yf) || Math.abs(yf) < 1e-12) return out;
  const sgn = Math.sign(yf);
  let t10 = NaN, t90 = NaN;
  for (let i = 0; i < y.length; i++) {
    const v = y[i] * sgn;
    if (isNaN(t10) && v >= 0.1 * Math.abs(yf)) t10 = interpT(t, y, i, 0.1 * yf);
    if (isNaN(t90) && v >= 0.9 * Math.abs(yf)) { t90 = interpT(t, y, i, 0.9 * yf); }
    if (v > out.peak) { out.peak = v; out.tpeak = t[i]; }
  }
  out.peak *= sgn;
  out.rise = t90 - t10;
  out.os = Math.max(0, (out.peak - yf) / yf * 100);
  let last = -1;
  for (let i = 0; i < y.length; i++) if (Math.abs(y[i] - yf) > 0.02 * Math.abs(yf)) last = i;
  out.settle = last < 0 ? 0 : last >= y.length - 1 ? NaN : t[last + 1];
  return out;
}
function interpT(t, y, i, level) {
  if (i === 0) return t[0];
  const y0 = y[i - 1], y1 = y[i];
  return y1 === y0 ? t[i] : t[i - 1] + (level - y0) / (y1 - y0) * (t[i] - t[i - 1]);
}
const isStable = den => P.roots(den).every(r => r.re < -1e-9);
/* one verdict used by every tool: stable / marginal (simple jω roots) / unstable (RHP or repeated jω roots) */
function stabilityVerdict(poly) {
  const groups = P.cluster(P.roots(poly)), onAxis = g => Math.abs(g.p.re) <= 1e-6 * Math.max(1, Math.abs(g.p.im));
  const rhp = groups.filter(g => !onAxis(g) && g.p.re > 0).reduce((a, g) => a + g.m, 0), jw = groups.filter(onAxis).reduce((a, g) => a + g.m, 0);
  const repeated = groups.some(g => onAxis(g) && g.m > 1);
  return { kind: rhp || repeated ? 'unstable' : jw ? 'marginal' : 'stable', rhp, jw, lhp: groups.reduce((a, g) => a + g.m, 0) - rhp - jw, repeated };
}
const verdictTag = v => v.kind === 'stable' ? '<span class="tag ok">Stable</span>' : v.kind === 'marginal' ? '<span class="tag mid">Marginally stable</span>' : '<span class="tag bad">Unstable</span>' + (v.repeated && !v.rhp ? ' <small>(repeated poles on the jω-axis)</small>' : '');

/* ---------- number & formula formatting ---------- */
/* plain form, e.g. 3.98e6: used for MATLAB code and TeX parsing */
function fmtRaw(x, sig = 4) {
  if (x === undefined || x === null || Number.isNaN(x)) return 'NaN';
  if (!isFinite(x)) return x > 0 ? 'Inf' : '-Inf';
  if (Math.abs(x) < 1e-12) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) return x.toExponential(sig - 1).replace(/\.?0+e/, 'e').replace('e+', 'e');
  return String(parseFloat(x.toPrecision(sig)));
}
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
/* display form: 3.98 × 10⁶, 10⁻⁵, −2.5 */
function fmt(x, sig = 4) {
  if (x === undefined || x === null || Number.isNaN(x)) return '—';
  if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
  const s = fmtRaw(x, sig);
  const m = /^(-?)([\d.]+)e(-?\d+)$/.exec(s);
  if (!m) return s.replace('-', '−');
  const exp = m[3].split('').map(ch => SUP[ch]).join('');
  return (m[1] ? '−' : '') + (m[2] === '1' ? '' : m[2] + ' × ') + '10' + exp;
}
const fmtM = (x, sig = 4) => fmtRaw(x, sig); /* MATLAB-safe */
function texNum(x, sig = 4) {
  const s = fmtRaw(x, sig);
  const m = /^(-?)([\d.]+)e(-?\d+)$/.exec(s);
  return m ? `${m[1]}${m[2] === '1' ? '' : m[2] + '\\times '}10^{${m[3]}}` : s;
}
function polyTex(p, v = 's', sig = 4) {
  p = P.trim(p);
  const n = p.length - 1;
  let out = '';
  p.forEach((c, i) => {
    if (Math.abs(c) < 1e-12 && p.length > 1) return;
    const e = n - i;
    const neg = c < 0, a = Math.abs(c);
    let cs = (a === 1 && e > 0) ? '' : texNum(a, sig);
    const vs = e === 0 ? '' : e === 1 ? v : `${v}^{${e}}`;
    out += (out ? (neg ? ' - ' : ' + ') : (neg ? '-' : '')) + cs + vs;
  });
  return out || '0';
}
function tfTex(tf, v = 's') {
  const d = P.trim(tf.d);
  if (d.length === 1 && d[0] === 1) return polyTex(tf.n, v);
  return `\\dfrac{${polyTex(tf.n, v)}}{${polyTex(tf.d, v)}}`;
}
const vecM = p => '[' + P.trim(p).map(v => fmtM(v, 6)).join(' ') + ']';
const matM = A => '[' + A.map(r => r.map(v => fmtM(v, 6)).join(' ')).join('; ') + ']';
function matTex(A) {
  if (!A.length) return '[\\,]';
  return '\\begin{bmatrix}' + A.map(r => r.map(v => texNum(v)).join(' & ')).join('\\\\') + '\\end{bmatrix}';
}
function cTex(z, sig = 4) {
  if (z.im === 0) return texNum(z.re, sig);
  const re = Math.abs(z.re) < 1e-12 ? '' : texNum(z.re, sig);
  const im = texNum(Math.abs(z.im), sig);
  return `${re}${z.im < 0 ? '-' : (re ? '+' : '')}j${im}`;
}
function cStr(z, sig = 4) {
  if (z.im === 0) return fmt(z.re, sig);
  const re = Math.abs(z.re) < 1e-12 ? '' : fmt(z.re, sig);
  return `${re} ${z.im < 0 ? '−' : '+'} j${fmt(Math.abs(z.im), sig)}`;
}
/* expression-string MATLAB form of a TF */
const tfM = tf => `tf(${vecM(tf.n)}, ${vecM(tf.d)})`;

/* inverse Laplace from residues → LaTeX time function */
const coefTex = c => Math.abs(c - 1) < 1e-9 ? '' : Math.abs(c + 1) < 1e-9 ? '-' : texNum(c);
const expTex = a => Math.abs(a) < 1e-12 ? '' : `e^{${coefTex(a)}t}`;
const wTex = w => `${coefTex(w)}t`;
function ilaplaceTex(tf) {
  const res = residue(tf.n, tf.d);
  const parts = [];
  if (res.k.length && !(res.k.length === 1 && Math.abs(res.k[0]) < 1e-12)) {
    const kk = P.trim(res.k);
    kk.forEach((c, i) => {
      const order = kk.length - 1 - i;
      if (Math.abs(c) < 1e-12) return;
      parts.push(`${coefTex(c)}${order ? `\\delta^{(${order})}(t)` : '\\delta(t)'}`);
    });
  }
  const big = Math.max(1e-300, ...res.terms.map(t => C.abs(t.r)));
  const done = new Set();
  for (const tm of res.terms) {
    const key = tm.p.re.toFixed(9) + ',' + Math.abs(tm.p.im).toFixed(9) + ',' + tm.j;
    if (tm.p.im < 0 || done.has(key)) continue;
    done.add(key);
    if (C.abs(tm.r) < 1e-6 * big) continue;
    const tp = tm.j > 1 ? (tm.j - 1 === 1 ? 't' : `t^{${tm.j - 1}}`) : '';
    const fac = tm.j > 2 ? factorial(tm.j - 1) : 1;
    const ex = expTex(tm.p.re);
    if (tm.p.im === 0) {
      const c = tm.r.re / fac;
      const body = tp + ex;
      parts.push(body ? `${coefTex(c)}${body}` : texNum(c));
    } else {
      const w = tm.p.im, A = 2 * tm.r.re / fac, B = -2 * tm.r.im / fac;
      const inner = [];
      if (Math.abs(A) > 1e-9 * big) inner.push({ c: A, f: `\\cos(${wTex(w)})` });
      if (Math.abs(B) > 1e-9 * big) inner.push({ c: B, f: `\\sin(${wTex(w)})` });
      if (!inner.length) continue;
      if (inner.length === 1 && !tp && !ex) { parts.push(`${coefTex(inner[0].c)}${inner[0].f}`); continue; }
      if (inner.length === 1) { parts.push(`${coefTex(inner[0].c)}${tp}${ex}${inner[0].f}`); continue; }
      const body = inner.map((q, i) => (i ? (q.c < 0 ? ' - ' : ' + ') : (q.c < 0 ? '-' : '')) + coefTex(Math.abs(q.c)) + q.f).join('');
      parts.push(`${tp}${ex}\\left(${body}\\right)`);
    }
  }
  if (!parts.length) return '0';
  return parts.map((s, i) => i === 0 ? s : (s.startsWith('-') ? '- ' + s.slice(1) : '+ ' + s)).join(' ');
}
const factorial = n => n <= 1 ? 1 : n * factorial(n - 1);

/* ---------- Routh table ---------- */
function routh(poly) {
  let p = P.trim(poly);
  const n = p.length - 1;
  const rows = [], notes = [];
  const cols = Math.ceil((n + 1) / 2);
  const r0 = [], r1 = [];
  for (let i = 0; i < cols; i++) { r0.push(p[2 * i] ?? 0); r1.push(p[2 * i + 1] ?? 0); }
  rows.push({ pow: n, v: r0, eps: [] });
  if (n >= 1) rows.push({ pow: n - 1, v: r1, eps: [] });
  const EPS = 1e-6;
  for (let k = 2; k <= n; k++) {
    const a = rows[k - 2].v, b = rows[k - 1];
    if (b.v.every(x => Math.abs(x) < 1e-10)) {
      /* entire row of zeros: replace it with the derivative of the auxiliary polynomial */
      const prev = rows[k - 2], pw = prev.pow;
      const auxPoly = P.trim(prev.v.flatMap((c, i) => i < prev.v.length - 1 ? [c, 0] : [c]).slice(0, pw + 1));
      const dp = P.deriv(auxPoly);
      const nv = []; for (let i = 0; i < cols; i++) nv.push(dp[2 * i] ?? 0);
      b.v = nv; b.aux = auxPoly;
      notes.push({ type: 'row', pow: b.pow, aux: auxPoly });
    }
    if (Math.abs(b.v[0]) < 1e-10) {
      b.v[0] = EPS; b.eps.push(0);
      notes.push({ type: 'eps', pow: b.pow });
    }
    const c = [];
    for (let i = 0; i < cols; i++) {
      const v = (b.v[0] * (a[i + 1] ?? 0) - a[0] * (b.v[i + 1] ?? 0)) / b.v[0];
      c.push(Math.abs(v) < 1e-12 ? 0 : v);
    }
    rows.push({ pow: n - k, v: c, eps: [] });
  }
  /* last row zero case */
  const last = rows[rows.length - 1];
  if (rows.length > 1 && Math.abs(last.v[0]) < 1e-10) { last.v[0] = EPS; last.eps.push(0); notes.push({ type: 'eps', pow: last.pow }); }
  const first = rows.map(r => r.v[0]);
  let changes = 0;
  for (let i = 1; i < first.length; i++) if (Math.sign(first[i]) !== Math.sign(first[i - 1]) && first[i] !== 0) changes++;
  return { rows, notes, changes, first };
}

/* stable K intervals for den + K*num, K in [0, Kmax] */
/* gains K > 0 for which den + K·num is stable. Stability can only change where a closed-loop root
   crosses the jω-axis, so find those gains exactly and test one point inside each gap. */
function stableKRange(num, den) {
  const st = K => isStable(P.add(den, P.scale(num, K)));
  const jw = p => { /* p(jω) = re(ω) + j·im(ω), as polynomials in ω (descending) */
    p = P.trim(p); const n = p.length - 1, re = new Array(n + 1).fill(0), im = new Array(n + 1).fill(0);
    p.forEach((a, i) => { const k = n - i; [() => re[i] += a, () => im[i] += a, () => re[i] -= a, () => im[i] -= a][k % 4](); });
    return { re, im };
  };
  const D = jw(den), N = jw(num);
  const cross = P.sub(P.mul(D.re, N.im), P.mul(D.im, N.re));
  const cands = [];
  const tryW = w => {
    const ev = (q, x) => q.reduce((acc, c) => acc * x + c, 0);
    const Nr = ev(N.re, w), Ni = ev(N.im, w), Dr = ev(D.re, w), Di = ev(D.im, w);
    const K = Math.abs(Nr) > Math.abs(Ni) ? -Dr / Nr : -Di / Ni;
    if (isFinite(K) && K > 1e-12) cands.push(K);
  };
  if (P.trim(cross).some(v => Math.abs(v) > 1e-14)) P.roots(cross).forEach(r => { if (Math.abs(r.im) < 1e-6 * Math.max(1, Math.abs(r.re)) && r.re >= -1e-9) tryW(Math.abs(r.re)); });
  tryW(0);
  /* a drop in degree (leading coefficient of den + K·num vanishing) can also change stability */
  const dn = P.trim(den), nn = P.trim(num);
  if (nn.length === dn.length) { const K = -dn[0] / nn[0]; if (K > 0) cands.push(K); }
  const ks = [0].concat([...new Set(cands.map(k => +k.toPrecision(12)))].sort((x, y) => x - y));
  const iv = [];
  for (let i = 0; i < ks.length; i++) {
    const lo = ks[i], hi = i + 1 < ks.length ? ks[i + 1] : Infinity;
    const mid = isFinite(hi) ? (lo + hi) / 2 : (lo > 0 ? lo * 2 + 1 : 1);
    if (st(mid)) { if (iv.length && iv[iv.length - 1][1] === lo) iv[iv.length - 1][1] = hi; else iv.push([lo, hi]); }
  }
  return iv;
}

/* ---------- SVG charts ---------- */
const PALETTE = ['#1565c0', '#00a6d6', '#e8453c', '#7b4fd6', '#f0a020', '#2e9e6a'];
function niceTicks(lo, hi, count = 6) {
  if (!isFinite(lo) || !isFinite(hi)) return [0, 1];
  if (hi - lo < 1e-12) { const d = Math.abs(lo) * 0.1 || 1; lo -= d; hi += d; }
  const step0 = (hi - lo) / count, e = Math.pow(10, Math.floor(Math.log10(step0))), f = step0 / e;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e;
  const ticks = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return ticks;
}
const charts = new Map();
const chartRO = new ResizeObserver(entries => entries.forEach(en => { const c = charts.get(en.target); if (c) drawChart(en.target, c); }));
function chart(el, cfg) {
  if (!el) return;
  charts.set(el, cfg);
  if (!el._obs) { chartRO.observe(el); el._obs = true; }
  drawChart(el, cfg);
}
function drawChart(el, cfg) {
  const W = Math.max(260, el.clientWidth || 600), H = cfg.height || Math.round(Math.min(380, Math.max(220, W * 0.55)));
  const pad = { l: 66, r: 14, t: 14, b: 44 };
  const S = (el._held || []).concat(cfg.series).filter(s => s && s.x && s.x.length);
  let xs = [], ys = [];
  S.forEach(s => { if (!s.ignoreY) for (let i = 0; i < s.x.length; i++) if (isFinite(s.y[i])) { xs.push(s.x[i]); ys.push(s.y[i]); } });
  (cfg.points || []).forEach(p => { xs.push(p.x); ys.push(p.y); });
  (cfg.hlines || []).forEach(h => ys.push(h.y));
  let x0 = cfg.xmin ?? Math.min(...xs), x1 = cfg.xmax ?? Math.max(...xs);
  let y0 = cfg.ymin ?? Math.min(...ys), y1 = cfg.ymax ?? Math.max(...ys);
  if (!xs.length) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  const clampAbs = 1e15;
  y0 = Math.max(y0, -clampAbs); y1 = Math.min(y1, clampAbs);
  if (cfg.zeroY !== false && cfg.ymin === undefined) { y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); }
  const yr = y1 - y0 || Math.abs(y1) || 1;
  if (cfg.ymin === undefined) y0 -= yr * 0.06;
  if (cfg.ymax === undefined) y1 += yr * 0.08;
  if (cfg.equal) {
    const w = W - pad.l - pad.r, h = H - pad.t - pad.b;
    const sx = (x1 - x0) / w, sy = (y1 - y0) / h, s = Math.max(sx, sy);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    x0 = cx - s * w / 2; x1 = cx + s * w / 2; y0 = cy - s * h / 2; y1 = cy + s * h / 2;
  }
  if (x1 - x0 < 1e-12) { x1 = x0 + 1; }
  const X = v => pad.l + (v - x0) / (x1 - x0) * (W - pad.l - pad.r);
  const Y = v => H - pad.b - (Math.max(-clampAbs, Math.min(clampAbs, v)) - y0) / (y1 - y0) * (H - pad.t - pad.b);
  const xt = niceTicks(x0, x1, Math.max(3, Math.floor(W / 90))), yt = niceTicks(y0, y1, 5);
  /* common power of ten for very large or very small axes */
  const axisPow = ts => { const m = Math.max(...ts.map(Math.abs)); if (!(m > 0)) return 0; const p = Math.floor(Math.log10(m)); return (p >= 5 || p <= -4) ? p : 0; };
  const px = axisPow(xt), py = axisPow(yt);
  const supP = p => String(p).split('').map(ch => SUP[ch]).join('');
  const tl = (v, p) => fmt(p ? v / Math.pow(10, p) : v, 3);
  const yl = (cfg.ylabel || '') + (py ? ` (×10${supP(py)})` : ''), xl = (cfg.xlabel || 'Time (s)') + (px ? ` (×10${supP(px)})` : '');
  let g = '';
  yt.forEach(v => { if (v >= y0 && v <= y1) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pad.l - 7}" y="${Y(v) + 4}" text-anchor="end" class="tk">${tl(v, py)}</text>`; });
  xt.forEach(v => { if (v >= x0 && v <= x1) g += `<line y1="${pad.t}" y2="${H - pad.b}" x1="${X(v)}" x2="${X(v)}" class="gl"/><text x="${X(v)}" y="${H - pad.b + 17}" text-anchor="middle" class="tk">${tl(v, px)}</text>`; });
  if (y0 < 0 && y1 > 0) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(0)}" y2="${Y(0)}" class="ax"/>`;
  if (x0 < 0 && x1 > 0) g += `<line y1="${pad.t}" y2="${H - pad.b}" x1="${X(0)}" x2="${X(0)}" class="ax"/>`;
  (cfg.hlines || []).forEach(h => { g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(h.y)}" y2="${Y(h.y)}" class="hl" ${h.color ? `style="stroke:${h.color}"` : ''}/>` + (h.label ? `<text x="${W - pad.r - 4}" y="${Y(h.y) - 5}" text-anchor="end" class="hlt">${esc(h.label)}</text>` : ''); });
  (cfg.vlines || []).forEach(h => { if (h.x >= x0 && h.x <= x1) g += `<line y1="${pad.t}" y2="${H - pad.b}" x1="${X(h.x)}" x2="${X(h.x)}" class="hl"/>` + (h.label ? `<text x="${X(h.x) + 4}" y="${pad.t + 12}" class="hlt">${esc(h.label)}</text>` : ''); });
  S.forEach((s, k) => {
    const col = s.color || PALETTE[k % PALETTE.length];
    if (s.scatter) {
      for (let i = 0; i < s.x.length; i++) g += `<circle cx="${X(s.x[i])}" cy="${Y(s.y[i])}" r="${s.r || 1.6}" fill="${col}"/>`;
      return;
    }
    let d = '', pen = false;
    for (let i = 0; i < s.x.length; i++) {
      const yv = s.y[i];
      if (!isFinite(yv) || Math.abs(yv) > clampAbs) { pen = false; continue; }
      d += (pen ? 'L' : 'M') + X(s.x[i]).toFixed(1) + ' ' + Y(yv).toFixed(1);
      pen = true;
    }
    g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${s.width || 2.2}" ${s.dash ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round"/>`;
  });
  (cfg.points || []).forEach(p => {
    const x = X(p.x), y = Y(p.y), col = p.color || 'var(--ink)';
    if (p.shape === 'x') g += `<path d="M${x - 6} ${y - 6}L${x + 6} ${y + 6}M${x - 6} ${y + 6}L${x + 6} ${y - 6}" stroke="${col}" stroke-width="2.4"/>`;
    else if (p.shape === 'o') g += `<circle cx="${x}" cy="${y}" r="6" fill="var(--panel)" stroke="${col}" stroke-width="2.2"/>`;
    else g += `<circle cx="${x}" cy="${y}" r="${p.r || 5}" fill="${col}"/>`;
    if (p.label) g += `<text x="${x + 8}" y="${y - 8}" class="hlt">${esc(p.label)}</text>`;
  });
  const legend = S.filter(s => s.name).map((s, k) => `<span><i style="background:${s.color || PALETTE[S.indexOf(s) % PALETTE.length]}"></i>${esc(s.name)}</span>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(cfg.ylabel || 'chart')}">${g}
    <text x="${(pad.l + W - pad.r) / 2}" y="${H - 6}" text-anchor="middle" class="al">${esc(xl)}</text>
    <text transform="translate(13 ${(pad.t + H - pad.b) / 2}) rotate(-90)" text-anchor="middle" class="al">${esc(yl)}</text></svg>` +
    (legend ? `<div class="legend">${legend}</div>` : '') + chartTools(el, cfg);
}

/* ---------- chart toolbar: hold a curve to compare, download as PNG ---------- */
const canHold = cfg => cfg.hold !== false && !cfg.xlabel && cfg.series.some(s => s && s.x && s.x.length && !s.dash && !s.scatter);
function chartTools(el, cfg) {
  const ic = { hold: '<path d="M6 3h12v18l-6-4-6 4z"/>', clear: '<path d="M6 6l12 12M18 6L6 18"/>', png: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>' };
  const b = (act, label, title) => `<button type="button" class="ctb" data-act="${act}" title="${title}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[act]}</svg>${label}</button>`;
  return `<div class="chart-tools">${canHold(cfg) ? b('hold', el._held && el._held.length ? 'Hold again' : 'Hold to compare', 'Keep the current curve on the chart, then change the values to compare') + (el._held && el._held.length ? b('clear', 'Clear held', 'Remove the held curve') : '') : ''}${b('png', 'PNG', 'Download this chart as a PNG image')}</div>`;
}
function holdCurve(el) {
  const cfg = charts.get(el); if (!cfg) return;
  let main = cfg.series.filter(s => s && s.x && s.x.length && !s.dash && !s.scatter);
  if (main.length > 2) { const w = Math.max(...main.map(s => s.width || 2.2)); main = main.filter(s => (s.width || 2.2) === w).slice(0, 2); }
  const greys = ['#8796ab', '#b3bfcf'];
  el._held = main.map((s, i) => ({ x: s.x.slice(), y: s.y.slice(), color: greys[i % 2], width: 2.2, dash: false, held: true, name: 'Held' + (s.name ? ': ' + s.name : '') }));
  drawChart(el, cfg);
}
function chartPNG(el) {
  const svg = el.querySelector('svg'); if (!svg) return;
  const W = +svg.getAttribute('width'), H = +svg.getAttribute('height');
  const clone = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
  const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style'];
  src.forEach((n, i) => { const cs = getComputedStyle(n); props.forEach(p => { const v = cs.getPropertyValue(p); if (v) dst[i].setAttribute(p, v); }); dst[i].removeAttribute('class'); dst[i].removeAttribute('style'); });
  const bg = getComputedStyle(el).backgroundColor, paper = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#ffffff';
  const legend = [...el.querySelectorAll('.legend span')].map(s => ({ c: getComputedStyle(s.querySelector('i')).backgroundColor, t: s.textContent }));
  const LH = legend.length ? 26 * Math.ceil(legend.length / Math.max(1, Math.floor(W / 170))) + 8 : 0, perRow = Math.max(1, Math.floor(W / 170));
  const font = getComputedStyle(el).fontFamily;
  let leg = '';
  legend.forEach((l, i) => { const x = 16 + (i % perRow) * 170, y = H + 18 + Math.floor(i / perRow) * 26; leg += `<rect x="${x}" y="${y - 9}" width="18" height="4" rx="2" fill="${l.c}"/><text x="${x + 24}" y="${y - 2}" font-size="13" font-family="${esc(font)}" fill="#33415c">${esc(l.t)}</text>`; });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('height', H + LH); clone.setAttribute('viewBox', `0 0 ${W} ${H + LH}`);
  clone.insertAdjacentHTML('afterbegin', `<rect width="${W}" height="${H + LH}" fill="${paper}"/>`);
  clone.insertAdjacentHTML('beforeend', leg);
  const data = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = new Image();
  img.onload = () => {
    const k = 2, cv = document.createElement('canvas'); cv.width = W * k; cv.height = (H + LH) * k;
    const g = cv.getContext('2d'); g.scale(k, k); g.drawImage(img, 0, 0);
    const box = el.closest('.chartbox'), h = box && box.querySelector('h3');
    const name = ((h ? h.textContent + ' ' : '') + (document.querySelector('.ph h1') || {}).textContent || 'chart').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'chart';
    cv.toBlob(bl => { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = name + '.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }, 'image/png');
  };
  img.src = data;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.chart-tools .ctb'); if (!b) return;
  const el = b.closest('.chart'); if (!el) return;
  if (b.dataset.act === 'hold') holdCurve(el);
  else if (b.dataset.act === 'clear') { el._held = []; drawChart(el, charts.get(el)); }
  else if (b.dataset.act === 'png') chartPNG(el);
});

/* ---------- after each page renders: reset button, clearer horizontal scrolling ---------- */
function enhancePage(main) {
  $$('.card.controls', main).forEach((card, i) => {
    if (card.querySelector('.reset-btn') || !card.querySelector('input, select')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'reset-btn'; btn.title = 'Put every value on this page back to its default';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>Reset to defaults';
    btn.addEventListener('click', () => { if (typeof route === 'function') route(); });
    card.appendChild(btn);
  });
  $$('.types', main).forEach(t => {
    const sc = t.querySelector('.types-in'); if (!sc || t.querySelector('.tsc')) return;
    const mk = dir => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tsc ' + dir; b.setAttribute('aria-label', dir === 'l' ? 'Scroll left' : 'Scroll right'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`; b.addEventListener('click', () => sc.scrollBy({ left: (dir === 'l' ? -1 : 1) * sc.clientWidth * 0.8, behavior: 'smooth' })); return b; };
    t.append(mk('l'), mk('r'));
    const upd = () => { t.classList.toggle('can-l', sc.scrollLeft > 4); t.classList.toggle('can-r', sc.scrollLeft + sc.clientWidth < sc.scrollWidth - 4); };
    sc.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 60); upd();
  });
  $$('.scroll', main).forEach(s => {
    if (s._hint) return; s._hint = true;
    const upd = () => s.classList.toggle('more-r', s.scrollLeft + s.clientWidth < s.scrollWidth - 4);
    s.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 300);
  });
}

/* ---------- DOM / UI helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function tex(el, s, display = true) {
  if (!el) return;
  el.dataset.r = s;
  if (window.katex) {
    try { katex.render(s, el, { displayMode: display, throwOnError: false }); return; } catch (e) { /* fall through */ }
  }
  el.textContent = s;
  el.dataset.tex = s; el.dataset.disp = display ? '1' : '';
}
/* slider + number box. o: {id,label,min,max,step,value,unit,log} */
function slider(o) {
  const v = o.value;
  const rv = o.log ? Math.log10(v) : v;
  const rmin = o.log ? Math.log10(o.min) : o.min, rmax = o.log ? Math.log10(o.max) : o.max;
  const rstep = o.log ? (rmax - rmin) / 200 : (o.step || (o.max - o.min) / 200);
  return `<div class="ctl" data-log="${o.log ? 1 : ''}">
    <label for="${o.id}">${o.label}${o.unit ? ` <small>${o.unit}</small>` : ''}</label>
    <div class="ctl-row"><input type="range" id="${o.id}-r" min="${rmin}" max="${rmax}" step="${rstep}" value="${rv}" aria-label="${esc(stripTags(o.label))}">
    <input type="number" id="${o.id}" value="${v}" step="any" inputmode="decimal"${o.min >= 0 ? ` data-min="${o.min > 0 ? 'pos' : 'nn'}" data-ok="${v}"` : ''}></div><p class="ctl-err" hidden></p></div>`;
}
const stripTags = s => String(s).replace(/<[^>]+>/g, '');
function select(o) {
  return `<div class="ctl"><label for="${o.id}">${o.label}</label><select id="${o.id}">${o.options.map(([v, t]) => `<option value="${v}" ${v === o.value ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
}
function textField(o) {
  return `<div class="ctl wide"><label for="${o.id}">${o.label}</label><input type="text" id="${o.id}" value="${esc(o.value)}" spellcheck="false" autocomplete="off" ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''}></div>`;
}
function seg(o) {
  return `<div class="ctl"><span class="lbl">${o.label}</span><div class="seg" role="radiogroup" id="${o.id}" data-value="${o.value}">${o.options.map(([v, t]) =>
    `<button type="button" role="radio" aria-checked="${v === o.value}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
}
/* wire inputs inside root: sliders mirror number boxes; call onChange (rAF-throttled) */
function wire(root, onChange) {
  let pending = false;
  const fire = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; onChange(); }); };
  $$('.ctl', root).forEach(ctl => {
    const rng = $('input[type=range]', ctl), box = $('input[type=number]', ctl);
    if (rng && box) {
      const lg = ctl.dataset.log === '1';
      rng.addEventListener('input', () => { const v = lg ? Math.pow(10, +rng.value) : +rng.value; box.value = +v.toPrecision(4); fire(); });
      box.addEventListener('input', () => { const v = +box.value; if (isFinite(v) && (!lg || v > 0)) rng.value = lg ? Math.log10(v) : v; fire(); });
    }
  });
  $$('select, input[type=text], input[type=checkbox]', root).forEach(e => e.addEventListener(e.type === 'text' ? 'input' : 'change', fire));
  $$('.seg', root).forEach(sg => sg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    sg.dataset.value = b.dataset.v;
    $$('button', sg).forEach(x => x.setAttribute('aria-checked', x === b));
    fire();
  }));
  return fire;
}
/* physical values typed into a box are checked: a value that must be positive (mass, stiffness, R, C…)
   or non-negative (damping) keeps the last valid value and shows a short message */
const num = (id, root = document) => {
  const e = root.querySelector('#' + id); let v = e ? parseFloat(e.value) : NaN;
  if (e && e.dataset.min) {
    const pos = e.dataset.min === 'pos', empty = e.value.trim() === '', bad = !isFinite(v) || (pos ? v <= 0 : v < 0);
    const msg = e.closest('.ctl') && e.closest('.ctl').querySelector('.ctl-err');
    if (bad) {
      e.setAttribute('aria-invalid', 'true');
      if (msg) { msg.hidden = false; msg.textContent = (empty || !isFinite(v) ? 'Enter a number' : pos ? 'Must be greater than 0' : 'Cannot be negative') + ' — using ' + fmt(+e.dataset.ok) + '.'; }
      return +e.dataset.ok;
    }
    e.removeAttribute('aria-invalid'); if (msg) msg.hidden = true;
    if (isFinite(v)) e.dataset.ok = v;
  }
  return v;
};
const sel = (id, root = document) => { const e = root.querySelector('#' + id); return e ? (e.dataset.value ?? e.value) : ''; };
const txt = (id, root = document) => { const e = root.querySelector('#' + id); return e ? e.value : ''; };
function setSlider(id, v, root = document) {
  const box = root.querySelector('#' + id), rng = root.querySelector('#' + id + '-r');
  if (box) box.value = v;
  if (rng) rng.value = box.closest('.ctl').dataset.log === '1' ? Math.log10(v) : v;
}

/* MATLAB code box with light syntax colouring */
function matlabHTML(code) {
  return esc(code).split('\n').map(line => {
    const ci = line.indexOf('%');
    let body = ci >= 0 ? line.slice(0, ci) : line, com = ci >= 0 ? line.slice(ci) : '';
    body = body.replace(/(&#39;[^&]*?&#39;)/g, '<span class="st">$1</span>')
      .replace(/\b(function|end|for|if|else|elseif|while|return|syms|figure|hold|on|off|grid)\b/g, '<span class="kw">$1</span>');
    return body + (com ? `<span class="cm">${com}</span>` : '');
  }).join('\n');
}
function matlabBox(id, title = 'Solve it in MATLAB') {
  return `<section class="mat" aria-label="MATLAB solution">
    <div class="mat-h"><span class="mat-logo" aria-hidden="true"></span><h3>${title}</h3><button type="button" class="copy" data-copy="${id}">Copy code</button></div>
    <pre><code id="${id}"></code></pre>
    <p class="mat-note">The code uses the values you set on this page. Paste it into MATLAB (Control System Toolbox) to get the same results.</p></section>`;
}
function setMatlab(id, code) { const el = document.getElementById(id); if (el) { el.innerHTML = matlabHTML(code); el.dataset.raw = code; } }
document.addEventListener('click', e => {
  const b = e.target.closest('.copy'); if (!b) return;
  const el = document.getElementById(b.dataset.copy); if (!el) return;
  const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => b.textContent = 'Copy code', 1600); };
  try { navigator.clipboard.writeText(el.dataset.raw || el.textContent).then(() => done(true), () => { selectText(el); done(false); }); }
  catch (err) { selectText(el); done(false); }
});
function selectText(el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }

/* metric tiles */
function metrics(items) {
  return items.map(([k, v, note]) => `<div class="met"><span>${k}</span><b${/^[a-z]/i.test(String(v)) && String(v).length > 8 && !String(v).startsWith('<') ? ' class="wordy"' : ''}>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`).join('');
}

/* animation player: drives draw(i) over a time series */
class Player {
  constructor(btn, draw, opts = {}) {
    this.btn = btn; this.draw = draw; this.t = []; this.i = 0; this.on = false; this.dur = opts.dur || 6; this.loop = opts.loop ?? true;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (btn) btn.addEventListener('click', () => this.on ? this.stop() : this.play());
    this.label();
    const rp = btn && btn.closest('.bar').querySelector('.replay');
    if (rp) rp.addEventListener('click', () => { if (this.t.length) this.play(true); });
    const sp = btn && btn.closest('.bar').querySelector('.speed');
    if (sp) {
      const r = sp.querySelector('input'), o = sp.querySelector('output');
      const show = () => { const v = Player.speed; o.textContent = (v < 1 ? v.toFixed(2).replace(/0$/, '') : v < 10 ? (+v.toFixed(1)).toString() : v.toFixed(0)) + '×'; };
      r.value = Math.log2(Player.speed); show();
      r.addEventListener('input', () => { let v = Math.pow(2, +r.value); if (Math.abs(r.value) < 0.08) { v = 1; } Player.speed = v; show(); if (this.on) this.play(); });
    }
  }
  get span() { return this.dur / (Player.speed || 1); }
  load(t) { this.t = t; this.i = 0; if (this.reduced) { this.draw(t.length - 1); this.label(); return; } this.play(true); }
  label() {
    if (!this.btn) return;
    if (this.btn.classList.contains('ib')) { this.btn.innerHTML = this.on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.7-6.8a1 1 0 0 0 0-1.7L9.5 4.3A1 1 0 0 0 8 5.2z"/></svg>'; this.btn.setAttribute('aria-label', this.on ? 'Pause' : 'Play'); this.btn.title = this.on ? 'Pause' : 'Play'; }
    else this.btn.textContent = this.on ? 'Pause' : 'Play';
  }
  play(restart) {
    if (!this.t.length) return;
    if (restart || this.i >= this.t.length - 1) this.i = 0;
    this.on = true; this.label();
    const T = this.t[this.t.length - 1] || 1;
    const t0 = performance.now() - (this.t[this.i] / T) * this.span * 1000;
    cancelAnimationFrame(this.raf);
    const step = now => {
      if (!this.on) return;
      if (!document.body.contains(this.btn)) { this.on = false; return; }
      const frac = (now - t0) / (this.span * 1000);
      if (frac >= 1) {
        this.i = this.t.length - 1; this.draw(this.i);
        if (this.loop) { setTimeout(() => this.on && this.play(true), 900); }
        else { this.on = false; this.label(); }
        return;
      }
      const target = frac * T;
      while (this.i < this.t.length - 1 && this.t[this.i + 1] <= target) this.i++;
      this.draw(this.i);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  stop() { this.on = false; cancelAnimationFrame(this.raf); this.label(); }
}
Player.speed = 1;

/* sample arrays at an index for animation */
const lerpIdx = (arr, i) => arr[Math.min(arr.length - 1, Math.max(0, i))];
/* SVG zig-zag spring between two x positions (horizontal) */
function springPath(x1, x2, y, coils = 8, amp = 9) {
  const L = x2 - x1, lead = Math.min(10, Math.abs(L) * 0.15);
  let d = `M${x1} ${y} L${x1 + lead} ${y}`;
  const body = L - 2 * lead;
  for (let i = 0; i < coils * 2; i++) d += ` L${x1 + lead + body * (i + 0.5) / (coils * 2)} ${y + (i % 2 ? amp : -amp)}`;
  return d + ` L${x2 - lead} ${y} L${x2} ${y}`;
}
function springPathV(x, y1, y2, coils = 7, amp = 9) {
  const L = y2 - y1, lead = Math.min(8, Math.abs(L) * 0.15);
  let d = `M${x} ${y1} L${x} ${y1 + lead}`;
  const body = L - 2 * lead;
  for (let i = 0; i < coils * 2; i++) d += ` L${x + (i % 2 ? amp : -amp)} ${y1 + lead + body * (i + 0.5) / (coils * 2)}`;
  return d + ` L${x} ${y2 - lead} L${x} ${y2}`;
}
/* horizontal damper: cylinder from x1, rod to x2 */
function damperSVG(x1, x2, y, w = 14) {
  const L = x2 - x1, cylEnd = x1 + L * 0.55, rodStart = x1 + L * 0.35;
  return `<path d="M${x1} ${y} L${x1 + L * 0.15} ${y} M${x1 + L * 0.15} ${y - w / 2} L${cylEnd} ${y - w / 2} M${x1 + L * 0.15} ${y + w / 2} L${cylEnd} ${y + w / 2} M${x1 + L * 0.15} ${y - w / 2} L${x1 + L * 0.15} ${y + w / 2} M${rodStart} ${y - w / 2 + 3} L${rodStart} ${y + w / 2 - 3} M${rodStart} ${y} L${x2} ${y}" class="mech"/>`;
}
function damperSVGV(x, y1, y2, w = 14) {
  const L = y2 - y1, cylEnd = y1 + L * 0.55, rodStart = y1 + L * 0.35;
  return `<path d="M${x} ${y1} L${x} ${y1 + L * 0.15} M${x - w / 2} ${y1 + L * 0.15} L${x - w / 2} ${cylEnd} M${x + w / 2} ${y1 + L * 0.15} L${x + w / 2} ${cylEnd} M${x - w / 2} ${y1 + L * 0.15} L${x + w / 2} ${y1 + L * 0.15} M${x - w / 2 + 3} ${rodStart} L${x + w / 2 - 3} ${rodStart} M${x} ${rodStart} L${x} ${y2}" class="mech"/>`;
}
function wallSVG(x, y1, y2, side = 'left') {
  let d = `M${x} ${y1} L${x} ${y2}`;
  for (let y = y1 + 4; y < y2; y += 9) d += side === 'left' ? ` M${x} ${y} L${x - 8} ${y + 8}` : ` M${x} ${y} L${x + 8} ${y + 8}`;
  return `<path d="${d}" class="mech thin"/>`;
}
function groundSVG(x1, x2, y) {
  let d = `M${x1} ${y} L${x2} ${y}`;
  for (let x = x1 + 4; x < x2; x += 10) d += ` M${x} ${y} L${x - 8} ${y + 8}`;
  return `<path d="${d}" class="mech thin"/>`;
}

/* render any formula placeholders that appear (metrics, notes, tables, intros) */
new MutationObserver(muts => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    const list = n.matches && n.matches('[data-tex]') ? [n] : [...n.querySelectorAll('[data-tex]')];
    for (const e of list) if (e.dataset.r !== e.dataset.tex) tex(e, e.dataset.tex, e.dataset.inline !== '1');
  }
}).observe(document.documentElement, { childList: true, subtree: true });
