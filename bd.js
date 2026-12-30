/* ---------- Block diagrams for every System Lab type and every prototype ----------
   Two builders: bdLine (one main path with feedback rows, optional disturbance inputs)
   and bdCoupled (two coupled rows, for two-degree-of-freedom systems). */

const BDK = { y: 48, L: 30, bh: 54, r: 13, row: 72 };

function bdRender(W, H, svg, labels) {
  const lab = labels.map(l => `<span class="bdx ${l.c || ''}" style="left:${l.x}px;top:${l.y}px" data-tex="${esc(l.t)}" data-inline="1"></span>`).join('');
  return `<div class="bdw"><div class="bdc" style="width:${W}px;height:${H}px"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
    <defs><marker id="bdah" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" class="bdah"/></marker></defs>${svg}</svg>${lab}</div></div>`;
}
const bdW = (pts, arrow = true) => `<path d="M${pts.map(p => p.join(' ')).join('L')}" class="bdln" ${arrow ? 'marker-end="url(#bdah)"' : ''}/>`;
const bdBox = (cx, cy, w, h = BDK.bh) => `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="6" class="bdbox2"/>`;
const bdSum = (cx, cy) => { const r = BDK.r, d = r * 0.7; return `<circle cx="${cx}" cy="${cy}" r="${r}" class="bdsum2"/><path d="M${cx - d} ${cy - d}L${cx + d} ${cy + d}M${cx - d} ${cy + d}L${cx + d} ${cy - d}" class="bdx2"/>`; };
const bdDot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.4" class="bddot"/>`;

/* items: {sum:'id', left:'+'} | {b:'tex', w} | {n:'id', t:'signal tex', out:'branch label'}
   fbs: {from:'nodeId', to:'sumId', b?:'tex', w?, s:'−'}   tops: {to:'sumId', t:'label', s:'+'} */
function bdLine(spec) {
  /* lay out twice: if a feedback block is wider than the room between its tap and its summing point, push the tap right */
  let extra = {};
  for (let pass = 0; pass < 4; pass++) {
    const r = bdLineOnce(spec, extra);
    if (!r.need) return r.html;
    extra = r.need;
  }
  return bdLineOnce(spec, extra).html;
}
function bdLineOnce({ inp, out, items, fbs = [], tops = [] }, extra) {
  const y = BDK.y + (tops.length ? 58 : 0) + (items.some(i => i.out) ? 40 : 0);
  let svg = '', labels = [], x = 10, prevExit = 10;
  const pos = {};
  labels.push({ x: 12, y: y - 20, t: inp, c: 'l' });
  items.forEach((it, k) => {
    const gap = k === 0 ? Math.max(62, 30 + inp.replace(/\\[a-z]+|[{}_^\\ ]/g, '').length * 9.5) : BDK.L;
    if (it.sum) {
      const cx = x + gap + BDK.r; svg += bdW([[prevExit, y], [cx - BDK.r, y]]) + bdSum(cx, y);
      labels.push({ x: cx - BDK.r - 10, y: y - 14, t: it.left || '+', c: 'sg' });
      pos[it.sum] = cx; x = cx + BDK.r; prevExit = x;
    } else if (it.b) {
      const w = it.w || 80, left = x + gap, cx = left + w / 2;
      svg += bdW([[prevExit, y], [left, y]]) + bdBox(cx, y, w);
      labels.push({ x: cx, y, t: it.b, c: 'b' });
      x = left + w; prevExit = x;
    } else if (it.n) {
      const nx = x + 22 + (extra[it.n] || 0); svg += bdW([[prevExit, y], [nx, y]], false);
      if (it.t) labels.push({ x: nx - (extra[it.n] || 0) / 2, y: y - 18, t: it.t, c: 's' });
      if (it.out) { svg += bdDot(nx, y) + bdW([[nx, y], [nx, y - 40]]); labels.push({ x: nx, y: y - 52, t: it.out, c: 's' }); }
      pos[it.n] = nx; x = nx; prevExit = nx;
    }
  });
  const need = {}; let short = false;
  fbs.forEach(f => { if (f.b) { const room = pos[f.from] - pos[f.to] - 64, w = f.w || 80; if (room < w) { need[f.from] = Math.max(need[f.from] || 0, (extra[f.from] || 0) + w - room); short = true; } } });
  if (short) { for (const k in extra) need[k] = Math.max(need[k] || 0, extra[k]); return { need }; }
  const end = x + BDK.L + 46;
  svg += bdW([[prevExit, y], [end, y]]);
  labels.push({ x: end, y: y - 18, t: out, c: 'r' });
  /* several feedback paths into the same summing point are first added in their own small summing
     junction, so each signal reaches a junction on its own line */
  const groups = {};
  fbs.forEach((f, j) => (groups[f.to] = groups[f.to] || []).push(j));
  const mr = 10;
  fbs.forEach((f, j) => {
    const fy = y + BDK.row * (j + 1), fx = pos[f.from], sx = pos[f.to], grp = groups[f.to], multi = grp.length > 1;
    const my = y + BDK.row * (grp[0] + 1); /* row of the small junction */
    const endPts = !multi ? [[sx, fy], [sx, y + BDK.r]] : j === grp[0] ? [[sx + mr, fy]] : [[sx, fy], [sx, my + mr]];
    svg += bdDot(fx, y);
    if (f.b) {
      const w = f.w || 80, cx = (fx + sx) / 2;
      svg += bdW([[fx, y], [fx, fy], [cx + w / 2, fy]]) + bdBox(cx, fy, w) + bdW([[cx - w / 2, fy]].concat(endPts));
      labels.push({ x: cx, y: fy, t: f.b, c: 'b' });
    } else svg += bdW([[fx, y], [fx, fy]].concat(endPts));
    if (!multi) labels.push({ x: sx - 12, y: y + BDK.r + 12, t: f.s || '-', c: 'sg' });
    else labels.push(j === grp[0] ? { x: sx + mr + 8, y: my - 10, t: '+', c: 'sg' } : { x: sx - mr - 8, y: my + mr + 10, t: '+', c: 'sg' });
  });
  Object.entries(groups).forEach(([to, grp]) => {
    if (grp.length < 2) return;
    const sx = pos[to], my = y + BDK.row * (grp[0] + 1), d = mr * 0.7;
    svg += `<circle cx="${sx}" cy="${my}" r="${mr}" class="bdsum2"/><path d="M${sx - d} ${my - d}L${sx + d} ${my + d}M${sx - d} ${my + d}L${sx + d} ${my - d}" class="bdx2"/>`;
    svg += bdW([[sx, my - mr], [sx, y + BDK.r]]);
    labels.push({ x: sx - 12, y: y + BDK.r + 12, t: fbs[grp[0]].s || '-', c: 'sg' });
  });
  tops.forEach(t => {
    const sx = pos[t.to], ty = y - 58;
    svg += bdW([[sx, ty], [sx, y - BDK.r]]);
    labels.push({ x: sx, y: ty - 12, t: t.t, c: 's' });
    labels.push({ x: sx + 13, y: y - BDK.r - 12, t: t.s || '+', c: 'sg' });
  });
  const H = y + BDK.row * fbs.length + (fbs.length ? 36 : 30);
  return { html: bdRender(end + 24, H, svg, labels) };
}

/* two coupled rows. row 1 carries the input; c21 couples x1 into row 2, c12 couples x2 back into row 1 */
function bdCoupled({ inp, inB, inBw = 90, g1, g2, gw = 190, c21, c12, cw = 92, out1, out2 }) {
  const y1 = 50, y2 = 230, ox = inB ? inBw + 72 : 0;
  const s = 110 + ox, gx = s + 40 + gw / 2, t1 = gx + gw / 2 + 50, t2 = t1 + 30, end = t2 + 70;
  let svg = '', L = [];
  L.push({ x: 12, y: y1 - 20, t: inp, c: 'l' });
  if (inB) { const bx = 72 + inBw / 2; svg += bdW([[10, y1], [bx - inBw / 2, y1]]) + bdBox(bx, y1, inBw) + bdW([[bx + inBw / 2, y1], [s - BDK.r, y1]]); L.push({ x: bx, y: y1, t: inB, c: 'b' }); }
  else svg += bdW([[10, y1], [s - BDK.r, y1]]);
  svg += bdSum(s, y1) + bdW([[s + BDK.r, y1], [gx - gw / 2, y1]]) + bdBox(gx, y1, gw) + bdW([[gx + gw / 2, y1], [end, y1]]);
  svg += bdSum(s, y2) + bdW([[s + BDK.r, y2], [gx - gw / 2, y2]]) + bdBox(gx, y2, gw) + bdW([[gx + gw / 2, y2], [end, y2]]);
  L.push({ x: gx, y: y1, t: g1, c: 'b' }, { x: gx, y: y2, t: g2, c: 'b' });
  L.push({ x: end, y: y1 - 18, t: out1, c: 'r' }, { x: end, y: y2 - 18, t: out2, c: 'r' });
  L.push({ x: s - BDK.r - 10, y: y1 - 14, t: '+', c: 'sg' });
  /* x1 -> c21 -> sum 2 (top) */
  const cy1 = 130, cx = gx;
  svg += bdDot(t1, y1) + bdW([[t1, y1], [t1, cy1], [cx + cw / 2, cy1]]) + bdBox(cx, cy1, cw) + bdW([[cx - cw / 2, cy1], [s, cy1], [s, y2 - BDK.r]]);
  L.push({ x: cx, y: cy1, t: c21, c: 'b' }, { x: s + 13, y: y2 - BDK.r - 12, t: '+', c: 'sg' });
  /* x2 -> c12 -> sum 1 (bottom) */
  const cy2 = 310, lx = s - 50;
  svg += bdDot(t2, y2) + bdW([[t2, y2], [t2, cy2], [cx + cw / 2, cy2]]) + bdBox(cx, cy2, cw) + bdW([[cx - cw / 2, cy2], [lx, cy2], [lx, y1 + 40], [s, y1 + 40], [s, y1 + BDK.r]]);
  L.push({ x: cx, y: cy2, t: c12, c: 'b' }, { x: s - 13, y: y1 + BDK.r + 12, t: '+', c: 'sg' });
  return bdRender(end + 24, 344, svg, L);
}

const bdF = (n, d) => `\\dfrac{${n}}{${d}}`;
const bdS = (x, d = 4) => fmtRaw(+(+x).toPrecision(d));

/* each entry: (v, m) => { d: diagram html, note: caption, tool?: {G1, H1} } */
const BD = {
  'lab-mechanical-msd': v => ({ d: bdLine({ inp: 'F(s)', out: 'X(s)', items: [{ sum: 1 }, { b: bdF(1, 'm'), w: 56 }, { n: 'a', t: 's^2X' }, { b: bdF(1, 's'), w: 52 }, { n: 'v', t: 'sX' }, { b: bdF(1, 's'), w: 52 }, { n: 'x' }], fbs: [{ from: 'v', to: 1, b: 'b', w: 56 }, { from: 'x', to: 1, b: 'k', w: 56 }] }),
    note: 'Newton’s law as a loop: the net force divided by m is the acceleration; two integrators give velocity and position, which feed back through the damper b and the spring k.', tool: { G1: `1/(${bdS(v.m)}*s^2)`, H1: `${bdS(v.b)}*s+${bdS(v.k)}` } }),
  'lab-mechanical-vertical': v => ({ d: bdLine({ inp: 'F(s)', out: 'Y(s)', items: [{ sum: 1 }, { b: bdF(1, 'm'), w: 56 }, { n: 'a', t: 's^2Y' }, { b: bdF(1, 's'), w: 52 }, { n: 'v', t: 'sY' }, { b: bdF(1, 's'), w: 52 }, { n: 'x' }], fbs: [{ from: 'v', to: 1, b: 'b', w: 56 }, { from: 'x', to: 1, b: 'k', w: 56 }] }),
    note: 'Measured from equilibrium, gravity drops out, so the diagram is the same as the horizontal mass–spring–damper.', tool: { G1: `1/(${bdS(v.m)}*s^2)`, H1: `${bdS(v.b)}*s+${bdS(v.k)}` } }),
  'lab-mechanical-base': v => ({ d: bdLine({ inp: 'U(s)', out: 'X(s)', items: [{ sum: 1 }, { n: 'e', t: 'U - X' }, { b: 'bs + k', w: 86 }, { n: 'f', t: 'F' }, { b: bdF(1, 'ms^2'), w: 70 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'Only the stretch U − X of the spring and damper pushes the mass: a unity-feedback loop with the mount bs + k in the forward path.', tool: { G1: `(${bdS(v.b)}*s+${bdS(v.k)})/(${bdS(v.m)}*s^2)`, H1: '1' } }),
  'lab-mechanical-series': v => ({ d: bdLine({ inp: 'Y_i(s)', out: 'Y_o(s)', items: [{ sum: 1 }, { b: 'k', w: 50 }, { n: 'f', t: 'F' }, { b: bdF(1, 'bs'), w: 60 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'The spring force k(Yᵢ − Y₀) drives the damper, whose velocity is F/b: one integrator in a unity loop gives a first-order lag.', tool: { G1: `${bdS(v.k)}/(${bdS(v.b)}*s)`, H1: '1' } }),
  'lab-mechanical-twomass': () => ({ d: bdCoupled({ inp: 'U(s)', g1: bdF(1, 'm_1s^2 + bs + k_1 + k_2'), g2: bdF(1, 'm_2s^2 + bs + k_2 + k_3'), c21: 'bs + k_2', c12: 'bs + k_2', out1: 'X_1(s)', out2: 'X_2(s)' }),
    note: 'Each mass is its own second-order block; the coupling spring k₂ and damper b pass the motion of each mass to the other.' }),
  'lab-mechanical-vert2': () => ({ d: bdCoupled({ inp: 'F(s)', g1: bdF(1, 'm_1s^2 + b_2s + k_1 + k_2'), g2: bdF(1, 'm_2s^2 + b_2s + k_2'), c21: 'b_2s + k_2', c12: 'b_2s + k_2', out1: 'Y_1(s)', out2: 'Y_2(s)' }),
    note: 'Two coupled second-order blocks; the spring k₂ and damper b₂ between the masses form the coupling.' }),
  'lab-mechanical-quarter': () => ({ d: bdCoupled({ inp: 'X_r(s)', inB: 'B_2s + K_2', inBw: 96, g1: bdF(1, 'M_2s^2 + (B_1 + B_2)s + K_1 + K_2'), gw: 230, g2: bdF(1, 'M_1s^2 + B_1s + K_1'), c21: 'B_1s + K_1', c12: 'B_1s + K_1', cw: 100, out1: 'X_2(s)', out2: 'X_1(s)' }),
    note: 'The road pushes the wheel through the tyre (B₂s + K₂); the wheel pushes the body through the suspension (B₁s + K₁), and the body pushes back.' }),
  'lab-mechanical-rotor': v => ({ d: bdLine({ inp: 'T(s)', out: '\\Theta(s)', items: [{ sum: 1 }, { b: bdF(1, 'J'), w: 56 }, { n: 'a', t: 's^2\\Theta' }, { b: bdF(1, 's'), w: 52 }, { n: 'w', t: '\\Omega' }, { b: bdF(1, 's'), w: 52 }, { n: 'x' }], fbs: [{ from: 'w', to: 1, b: 'B', w: 56 }, { from: 'x', to: 1, b: 'K', w: 56 }] }),
    note: 'The rotational twin of the mass–spring–damper loop: torque over inertia, two integrators, feedback through friction B and the torsional spring K.', tool: { G1: `1/(${bdS(v.J)}*s^2)`, H1: `${bdS(v.B)}*s+${bdS(v.K)}` } }),
  'lab-mechanical-rot2': () => ({ d: bdCoupled({ inp: 'T(s)', g1: bdF(1, 'J_2s^2 + B_2s + K_2'), g2: bdF(1, 'J_1s^2 + (B_1 + B_2)s + K_1 + K_2'), gw: 230, c21: 'B_2s + K_2', c12: 'B_2s + K_2', out1: '\\Theta_2(s)', out2: '\\Theta_1(s)' }),
    note: 'The torque acts on J₂; the shaft K₂, B₂ couples the two discs.' }),
  'lab-mechanical-gear': v => ({ d: bdLine({ inp: 'T_m(s)', out: v.out === 'w' ? '\\Omega_0(s)' : '\\Theta_0(s)', items: [{ b: 'n', w: 46 }, { sum: 1 }, { b: bdF(1, 'J_{eq}'), w: 64 }, { b: bdF(1, 's'), w: 52 }, { n: 'w', t: v.out === 'w' ? '' : '\\Omega_0' }].concat(v.out === 'w' ? [] : [{ b: bdF(1, 's'), w: 52 }, { n: 'x' }]), fbs: [{ from: 'w', to: 1, b: 'B_{eq}', w: 64 }] }),
    note: 'The gearbox multiplies the motor torque by n; everything is referred to the output shaft with $J_{eq} = I_o + n^2I_m$ and $B_{eq} = C_o + n^2C_m$.' }),
  /* electrical */
  'lab-electrical-rlc': v => ({ d: bdLine({ inp: 'V(s)', out: 'V_C(s)', items: [{ sum: 1 }, { n: 'e', t: 'V_L + V_R' }, { b: bdF(1, 'Ls + R'), w: 84 }, { n: 'i', t: 'I(s)' }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'Kirchhoff’s voltage law as a loop: what is left of V after the capacitor drives the current through L and R, and the current charges C.', tool: { G1: `1/((${bdS(v.L)}*s+${bdS(v.R)})*${bdS(v.C)}*s)`, H1: '1' } }),
  'lab-electrical-rc': v => ({ d: bdLine({ inp: 'V(s)', out: 'V_C(s)', items: [{ sum: 1 }, { b: bdF(1, 'R'), w: 54 }, { n: 'i', t: 'I(s)' }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'The resistor voltage V − V_C sets the current, and the current charges the capacitor: one integrator in a unity loop.', tool: { G1: `1/(${bdS(v.R)}*${bdS(v.C)}*s)`, H1: '1' } }),
  'lab-electrical-cr': () => ({ d: bdLine({ inp: 'V(s)', out: 'V_C(s)', items: [{ sum: 1 }, { n: 'r', t: '', out: 'V_R(s)' }, { b: bdF(1, 'R'), w: 54 }, { n: 'i', t: 'I(s)' }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'The same loop as the RC filter, but the output is taken right after the summing point: $V_R = V - V_C$, so steady inputs are blocked.' }),
  'lab-electrical-rl': v => ({ d: bdLine({ inp: 'V(s)', out: 'V_R(s)', items: [{ sum: 1 }, { b: bdF(1, 'Ls'), w: 58 }, { n: 'i', t: 'I(s)' }, { b: 'R', w: 46 }, { n: 'x' }], fbs: [{ from: 'i', to: 1, b: 'R', w: 46 }] }),
    note: 'The inductor integrates the voltage left after the resistor drop RI, which feeds back.', tool: { G1: `1/(${bdS(v.L)}*s)`, H1: `${bdS(v.R)}` } }),
  'lab-electrical-ladder': () => ({ d: bdLine({ inp: 'V_i(s)', out: 'V_2(s)', items: [{ sum: 1 }, { b: bdF(1, 'R_1'), w: 54 }, { n: 'i1', t: 'I_1' }, { sum: 2 }, { b: bdF(1, 'C_1s'), w: 58 }, { n: 'v1', t: 'V_1' }, { sum: 3 }, { b: bdF(1, 'R_2'), w: 54 }, { n: 'i2', t: 'I_2' }, { b: bdF(1, 'C_2s'), w: 58 }, { n: 'v2' }], fbs: [{ from: 'v1', to: 1 }, { from: 'i2', to: 2 }, { from: 'v2', to: 3 }] }),
    note: 'Each node voltage pushes current into the next stage, and each stage pulls back on the one before it: this loading is why the result is not just the product of two RC filters.' }),
  'lab-electrical-lead': v => ({ d: bdLine({ inp: 'E_i(s)', out: 'E_o(s)', items: [{ sum: 1 }, { b: bdF('R_1Cs + 1', 'R_1'), w: 96 }, { n: 'i', t: 'I(s)' }, { b: 'R_2', w: 50 }, { n: 'x' }], fbs: [{ from: 'x', to: 1 }] }),
    note: 'The voltage across R₁ ∥ C drives the current through R₂; the parallel capacitor lets fast changes through, which gives the phase lead.', tool: { G1: `${bdS(v.R2)}*(${bdS(v.R1)}*${bdS(v.C)}*s+1)/${bdS(v.R1)}`, H1: '1' } }),
  'lab-electrical-probB': (v, m) => ({ d: bdLine({ inp: 'V_i(s)', out: 'V_{C2}(s)', items: [{ b: tfTex(m.outs[0].tf), w: Math.min(360, 40 + tfTex(m.outs[0].tf).length * 4.2) }] }),
    note: 'A third-order network, shown here as one block with your values.' }),
  /* liquid level */
  'lab-liquid-single': v => ({ d: bdLine({ inp: 'Q_i(s)', out: 'H(s)', items: [{ sum: 1 }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'h' }], fbs: [{ from: 'h', to: 1, b: bdF(1, 'R'), w: 54 }] }),
    note: 'The tank integrates inflow minus outflow; the outflow H/R grows with the level, so the level settles where they balance.', tool: { G1: `1/(${bdS(v.C)}*s)`, H1: `1/${bdS(v.R)}` } }),
  'lab-liquid-noninter': () => ({ d: bdLine({ inp: 'Q(s)', out: 'H_2(s)', items: [{ sum: 1 }, { b: bdF(1, 'C_1s'), w: 60 }, { n: 'h1', t: 'H_1' }, { b: bdF(1, 'R_1'), w: 54 }, { n: 'q1', t: 'Q_1' }, { sum: 2 }, { b: bdF(1, 'C_2s'), w: 60 }, { n: 'h2' }], fbs: [{ from: 'q1', to: 1 }, { from: 'h2', to: 2, b: bdF(1, 'R_2'), w: 54 }] }),
    note: 'Tank 2 never feeds back into tank 1: the two loops are simply in series.' }),
  'lab-liquid-inter': () => ({ d: bdLine({ inp: 'Q(s)', out: 'H_2(s)', items: [{ sum: 1 }, { b: bdF(1, 'C_1s'), w: 60 }, { n: 'h1', t: 'H_1' }, { sum: 2 }, { b: bdF(1, 'R_1'), w: 54 }, { n: 'q1', t: 'Q_1' }, { sum: 3 }, { b: bdF(1, 'C_2s'), w: 60 }, { n: 'h2' }], fbs: [{ from: 'q1', to: 1 }, { from: 'h2', to: 2 }, { from: 'h2', to: 3, b: bdF(1, 'R_2'), w: 54 }] }),
    note: 'The flow Q₁ depends on the level difference H₁ − H₂, so tank 2 feeds back into tank 1: the loops interlock.' }),
  'lab-liquid-pump': () => ({ d: bdLine({ inp: 'H_p(s)', out: 'H(s)', items: [{ sum: 1 }, { b: bdF(1, 'R_1'), w: 54 }, { n: 'q', t: 'Q' }, { sum: 2 }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'h' }], fbs: [{ from: 'h', to: 1 }, { from: 'h', to: 2, b: bdF(1, 'R_2'), w: 54 }] }),
    note: 'The pump head minus the tank level drives flow through the inlet valve; the outlet valve drains H/R₂.' }),
  'lab-liquid-pctrl': () => ({ d: bdLine({ inp: 'R(s) = 0', out: 'H_2(s)', items: [{ sum: 1 }, { b: 'K_p', w: 52 }, { n: 'q', t: 'Q' }, { b: bdF(1, 'R_1C_1s + 1'), w: 100 }, { n: 'q1', t: 'Q_1' }, { sum: 2 }, { b: bdF('R_2', 'R_2C_2s + 1'), w: 100 }, { n: 'h' }], fbs: [{ from: 'h', to: 1 }], tops: [{ to: 2, t: 'Q_d(s)' }] }),
    note: 'The level sensor feeds H₂ back; the controller changes the inflow to fight the disturbance $Q_d$.' }),
  'lab-liquid-ictrl': () => ({ d: bdLine({ inp: 'R(s) = 0', out: 'H(s)', items: [{ sum: 1 }, { b: bdF('K', 's'), w: 52 }, { n: 'q', t: 'Q_i' }, { sum: 2 }, { b: bdF('R', 'RCs + 1'), w: 92 }, { n: 'h' }], fbs: [{ from: 'h', to: 1 }], tops: [{ to: 2, t: 'Q_d(s)' }] }),
    note: 'The integral controller keeps adding inflow while any level error remains, so a constant disturbance leaves no offset.' }),
  /* hydraulic */
  'lab-hydraulic-integral': () => ({ d: bdLine({ inp: 'X(s)', out: 'Y(s)', items: [{ b: 'K_1', w: 50 }, { n: 'q', t: 'Q' }, { b: bdF(1, 'A\\rho s'), w: 70 }, { n: 'y' }] }),
    note: 'Valve flow K₁x fills the cylinder: the piston position is the integral of the valve opening.' }),
  'lab-hydraulic-prop': () => ({ d: bdLine({ inp: 'E(s)', out: 'Y(s)', items: [{ b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y' }], fbs: [{ from: 'y', to: 1, b: bdF('a', 'a + b'), w: 70 }] }),
    note: 'The floating lever subtracts the piston motion from the input: with a large K the output becomes $Y \\approx \\dfrac{b}{a}E$.' }),
  'lab-hydraulic-dashpot': () => ({ d: bdLine({ inp: 'Y(s)', out: 'Z(s)', items: [{ b: 's', w: 46 }, { sum: 1 }, { b: bdF(1, 's'), w: 52 }, { n: 'z' }], fbs: [{ from: 'z', to: 1, b: bdF(1, 'T'), w: 52 }] }),
    note: 'The oil flow through the restriction is proportional to the spring force kz, giving $\\dfrac{Z}{Y} = \\dfrac{Ts}{Ts + 1}$ with $T = \\dfrac{RA^2\\rho}{k}$.' }),
  'lab-hydraulic-pi': () => ({ d: bdLine({ inp: 'E(s)', out: 'Y(s)', items: [{ b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y' }], fbs: [{ from: 'y', to: 1, b: `${bdF('a', 'a + b')}\\,${bdF('Ts', 'Ts + 1')}`, w: 130 }] }),
    note: 'The dashpot lets the feedback fade away, so a steady error keeps the piston moving: $\\dfrac{Y}{E} \\approx \\dfrac{b}{a}\\left(1 + \\dfrac{1}{Ts}\\right)$.' }),
  'lab-hydraulic-pd': () => ({ d: bdLine({ inp: 'E(s)', out: 'Y(s)', items: [{ b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y' }], fbs: [{ from: 'y', to: 1, b: `${bdF('a', 'a + b')}\\,${bdF(1, 'Ts + 1')}`, w: 130 }] }),
    note: 'The feedback arrives late, so a changing error produces an extra output: $\\dfrac{Y}{E} \\approx \\dfrac{b}{a}(1 + Ts)$.' }),
  'lab-hydraulic-pid': () => ({ d: bdLine({ inp: 'E(s)', out: 'Y(s)', items: [{ b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y' }], fbs: [{ from: 'y', to: 1, b: `${bdF('a', 'a + b')}\\,${bdF('T_2s', '(T_1s + 1)(T_2s + 1)')}`, w: 200 }] }),
    note: 'Two dashpot–spring links in the feedback: for large K, $\\dfrac{Y}{E} \\approx \\dfrac{b}{a}\\cdot\\dfrac{(T_1s + 1)(T_2s + 1)}{T_2s}$, a PID controller.' }),
  'lab-hydraulic-speed': () => ({ d: bdLine({ inp: 'E(s)', out: 'Y(s)', items: [{ b: bdF('a_2', 'a_1 + a_2'), w: 78 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y' }], fbs: [{ from: 'y', to: 1, b: `${bdF('a_1', 'a_1 + a_2')}\\,${bdF('bs', 'bs + k')}`, w: 140 }] }),
    note: 'The dashpot b and spring k in the feedback link give PI action, so the speed returns exactly to its set value.' }),
  'lab-hydraulic-elevator': () => ({ d: bdLine({ inp: '\\Theta(s)', out: '\\Phi(s)', items: [{ b: 'l', w: 42 }, { b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: bdF('K', 's'), w: 54 }, { n: 'y', t: 'Y' }, { b: bdF(1, 'r'), w: 50 }, { n: 'p' }], fbs: [{ from: 'y', to: 1, b: bdF('a', 'a + b'), w: 70 }] }),
    note: 'The pilot’s lever angle becomes a valve opening through the floating lever; the piston feeds its position back and moves the elevator through the arm r.' }),
  /* pneumatic */
  'lab-pneumatic-tank': v => ({ d: bdLine({ inp: 'P_i(s)', out: 'P_o(s)', items: [{ sum: 1 }, { b: bdF(1, 'R'), w: 54 }, { n: 'q', t: 'Q' }, { b: bdF(1, 'Cs'), w: 58 }, { n: 'p' }], fbs: [{ from: 'p', to: 1 }] }),
    note: 'The pressure difference drives air through the restriction, and the flow raises the vessel pressure: the pneumatic RC circuit.', tool: { G1: `1/(${bdS(v.R)}*${bdS(v.C)}*s)`, H1: '1' } }),
  'lab-pneumatic-flapper': () => ({ d: bdLine({ inp: 'X(s)', out: 'P_b(s)', items: [{ b: '-K_b', w: 60 }, { n: 'p' }] }),
    note: 'About the working point the nozzle–flapper is a pure gain: a small gap change gives a large back-pressure change.' }),
};
const pneuFb = fb => `\\dfrac{a}{a + b}\\,\\dfrac{A}{k_s}${fb ? '\\,' + fb : ''}`;
[['p', '', 70, 'With no restriction the bellows feeds back at once: $\\dfrac{P_c}{E} \\approx \\dfrac{bk_s}{aA}$, a proportional controller.'],
 ['pd', '\\dfrac{1}{RCs + 1}', 150, 'The restriction delays the feedback, adding derivative action.'],
 ['pi', '\\dfrac{RCs}{RCs + 1}', 150, 'The second bellows slowly cancels the feedback, adding integral action.'],
 ['pid', '\\left(\\dfrac{1}{R_1Cs + 1} - \\dfrac{1}{R_2Cs + 1}\\right)', 240, 'The fast and slow bellows together give derivative and integral action.']].forEach(([id, fb, w, note]) => {
  BD['lab-pneumatic-' + id] = () => ({ d: bdLine({ inp: 'E(s)', out: 'P_c(s)', items: [{ b: bdF('b', 'a + b'), w: 70 }, { sum: 1 }, { n: 'x', t: 'X' }, { b: 'K', w: 48 }, { n: 'p' }], fbs: [{ from: 'p', to: 1, b: pneuFb(fb), w: w + 40 }] }), note: 'The lever turns the error into a flapper motion; the nozzle–flapper and relay amplify it by K; the bellows turns $P_c$ back into a displacement. ' + note });
});
/* prototypes */
const loopP = (o) => bdLine({ inp: o.r, out: o.c, items: [{ sum: 1 }, { n: 'e', t: 'E' }, { b: o.gc, w: o.gcw || 90 }, { n: 'u', t: o.u }].concat(o.d ? [{ sum: 2 }] : []).concat(o.pre || []).concat([{ b: o.gp, w: o.gpw || 110 }, { n: 'c' }]), fbs: [{ from: 'c', to: 1, b: o.h, w: o.hw || 70 }], tops: o.d ? [{ to: 2, t: o.d, s: o.ds || '+' }] : [] });
Object.assign(BD, {
  'proto-suspension': () => ({ d: loopP({ r: 'R(s) = 0', c: 'X_1(s)', gc: 'G_c(s)', u: 'U', d: 'X_r(s)\\ \\text{road}', gp: '\\text{quarter car}', gpw: 130, h: '\\text{sensor}', hw: 90 }), note: 'Simplified loop: the controller sees the body displacement and commands the actuator force U; the road enters the same quarter-car plant as a disturbance. $G_c(s) = K_p + \\dfrac{K_i}{s} + K_ds$.' }),
  'proto-ballbeam': () => ({ d: bdLine({ inp: 'R(s)', out: 'X(s)', items: [{ sum: 1 }, { b: 'G_c(s)', w: 80 }, { n: 'u', t: '\\theta_{ref}' }, { b: bdF(1, '\\tau s + 1'), w: 76 }, { n: 't', t: '\\theta' }, { b: bdF('5g', '7s^2'), w: 64 }, { n: 'x' }], fbs: [{ from: 'x', to: 1, b: '\\text{sensor}', w: 90 }] }), note: 'The servo turns the beam with a lag τ; for small angles the ball accelerates as $\\dfrac{5g}{7}\\theta$, a double integrator that is unstable without feedback.' }),
  'proto-water': () => ({ d: loopP({ r: 'H_{ref}(s)', c: 'H(s)', gc: 'G_c(s)', u: 'Q_{in}', d: 'Q_{demand}(s)', ds: '-', gp: bdF('R', 'RCs + 1'), gpw: 92, h: '\\text{level sensor}', hw: 120 }), note: 'The controller sets the pump flow from the level error; the household demand drains the tank as a disturbance.' }),
  'proto-hvac': () => ({ d: loopP({ r: 'T_{set}(s)', c: 'T(s)', gc: 'G_c(s)', u: 'P', d: '\\text{heat loss}', ds: '-', gp: bdF('R', 'RCs + 1'), gpw: 92, h: '\\text{thermostat}', hw: 110 }), note: 'The thermostat compares the room temperature with the set point and the controller sets the heater power; heat lost to outside is the disturbance.' }),
  'proto-antenna': () => ({ d: bdLine({ inp: '\\theta_i(s)', out: '\\theta_o(s)', items: [{ b: 'K_{pot}', w: 60 }, { sum: 1 }, { b: 'K', w: 44 }, { b: bdF('K_1', 's + a'), w: 66 }, { b: bdF('K_m', 's(s + a_m)'), w: 88 }, { b: 'K_g', w: 50 }, { n: 'o' }], fbs: [{ from: 'o', to: 1, b: 'K_{pot}', w: 60 }] }), note: 'Potentiometers turn both angles into voltages; the preamplifier K, power amplifier and motor with its load turn the error into motion through the gears.' }),
  'proto-governor': () => ({ d: bdLine({ inp: 'T_L(s)', out: '\\Omega(s)', items: [{ sum: 1, left: '-' }, { b: bdF(1, 'Js + B'), w: 78 }, { n: 'w' }], fbs: [{ from: 'w', to: 1, b: bdF('K_tK_vk_g', 'ms^2 + cs + k'), w: 130 }] }), note: 'A load torque slows the engine; the flyballs sense the speed and, through the linkage and steam valve, add torque back.' }),
  'proto-gearbox': () => ({ d: loopP({ r: '\\theta_{ref}(s)', c: '\\theta_o(s)', gc: 'G_c(s)', u: 'T_m', gp: bdF('n', 'J_{eq}s^2 + B_{eq}s'), gpw: 120, h: '\\text{encoder}', hw: 90 }), note: 'The encoder measures the output angle; the PID sets the motor torque (limited by the motor), which drives the load through the gearbox.' }),
});

function bdCard(key, v, m) {
  const f = BD[key]; if (!f) return '';
  let r; try { r = f(v || {}, m || {}); } catch (e) { return ''; }
  const btn = r.tool ? `<button type="button" class="btn ghost bdopen" data-g1="${esc(r.tool.G1)}" data-h1="${esc(r.tool.H1)}">Open in Block diagram tool →</button>` : '';
  return `<div class="eq bdcard"><h3>Block diagram</h3>${r.d}<p>${r.note.replace(/\$([^$]+)\$/g, (_, t) => itx(t))}</p>${btn}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.bdopen'); if (!b) return;
  window.BD_PRESET = { G1: b.dataset.g1, H1: b.dataset.h1 };
  location.hash = 'tool-block';
});
