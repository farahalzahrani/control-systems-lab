/* lab.js — System Lab: five families of physical systems, each with several types drawn like the course slides.
   Also holds the shared page-layout helpers used by tools.js and protos.js. */
'use strict';
window.PAGES = window.PAGES || [];

/* ---------- shared layout ---------- */
function pageHTML(o) {
  return `<div class="ph"><div class="kicker">${o.kicker}</div><h1>${o.title}</h1><p>${o.intro}</p></div>
  ${o.before || ''}
  <div class="work">
    <div class="card controls">${o.controls}</div>
    <div class="visual">${o.visual}</div>
  </div>
  <div class="eqs" id="eqs"></div>
  ${matlabBox('mcode')}`;
}
const stageHTML = (id, vb = '0 0 600 260', label = 'Animation of the system') =>
  `<div class="stage"><svg class="anim" id="${id}" viewBox="${vb}" role="img" aria-label="${label}"></svg>
   <div class="bar"><div class="ctrlbar"><button type="button" class="ib play" id="${id}-play" aria-label="Pause"></button><button type="button" class="ib replay" id="${id}-replay" aria-label="Replay from the start" title="Replay"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4.6h4.6"/></svg></button><span class="sep"></span><label class="speed" title="Animation speed"><svg class="tor" viewBox="0 0 28 18" aria-hidden="true"><path d="M5 12 Q6 3 14 3 Q22 3 23 12 Z"/><path d="M9 6.5 L14 4.5 L19 6.5 M9 6.5 L9 12 M19 6.5 L19 12 M14 4.5 L14 12 M6 9 L22 9" class="sh"/><ellipse cx="25" cy="10.5" rx="2.6" ry="2.1"/><rect x="7" y="12" width="3" height="4" rx="1.2"/><rect x="17.5" y="12" width="3" height="4" rx="1.2"/><path d="M5 11.5 L1.5 13 L5 13 Z"/></svg><input type="range" min="-2" max="2" step="0.05" value="0" aria-label="Animation speed"><svg class="tor" viewBox="0 0 28 18" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="5"/><circle cx="21" cy="8.5" r="3.6"/><path d="M20.5 6 Q19 0.5 17.5 1 Q16.8 2 19.3 6.5 Z"/><path d="M22.5 5.8 Q23.5 0.3 25 0.8 Q25.6 2 23.8 6.4 Z"/><circle cx="4" cy="10.5" r="2.2"/><path d="M15 15.5 L20 16.5 L19 17.6 L14 17 Z"/><path d="M6 15 L9 17.5 L5 17.6 Z"/></svg><output>1×</output></label></div><span class="t" id="${id}-t"></span></div></div>`;
const chartHTML = (id, title) => `<div class="chartbox"><h3>${title}</h3><div class="chart" id="${id}"></div></div>`;
const eqCard = (title, texs, note = '') => `<div class="eq"><h3>${title}</h3>${[].concat(texs).filter(Boolean).map(t => `<div class="m" data-tex="${esc(t)}"></div>`).join('')}${note ? `<p>${note}</p>` : ''}</div>`;
const itx = s => `<span data-tex="${esc(s)}" data-inline="1"></span>`; /* inline formula inside prose */
function renderTex(root) { $$('[data-tex]', root).forEach(e => tex(e, e.dataset.tex, e.dataset.inline !== '1')); }
function setEqs(html) { const e = $('#eqs'); if (e) { e.innerHTML = html + (typeof learnHTML === 'function' ? learnHTML(LEARN_KEY) : ''); renderTex(e); } }
const inputSeg = (v = 'step', opts = [['step', 'Step'], ['impulse', 'Impulse'], ['ramp', 'Ramp']]) => seg({ id: 'inp', label: 'Input signal', value: v, options: opts });
const showModes = (root, mode) => $$('[data-modes]', root).forEach(e => { e.style.display = e.dataset.modes.split(' ').includes(mode) ? '' : 'none'; });
const grp = (modes, html) => `<div data-modes="${modes}" style="display:contents">${html}</div>`;
function secondOrderInfo(den) {
  const d = P.trim(den);
  if (d.length !== 3) return '';
  const wn = Math.sqrt(d[2] / d[0]), z = d[1] / (2 * Math.sqrt(d[0] * d[2]));
  if (!isFinite(wn) || !isFinite(z)) return '';
  const kind = z < 1e-9 ? 'undamped' : z < 1 - 1e-9 ? 'underdamped' : Math.abs(z - 1) <= 1e-9 ? 'critically damped' : 'overdamped';
  return { wn, z, kind };
}
function poleList(den) { return P.roots(den).map(r => cTex(r)).join(',\\; ') || '\\text{none}'; }
function matInput(inp, sys, amp, tEnd) {
  const a = amp === 1 ? '' : fmtM(amp) + '*';
  const t = `t = 0:${fmtM(tEnd / 1000, 3)}:${fmtM(tEnd, 4)};`;
  if (inp === 'impulse') return `${t}\nimpulse(${a}${sys}, t); grid on`;
  if (inp === 'ramp') return `${t}\nu = ${a}t;            % ramp input\nlsim(${sys}, u, t); grid on`;
  return `${t}\nstep(${a}${sys}, t); grid on\nS = stepinfo(${a}${sys})   % rise, peak, overshoot, settling`;
}
function stepMets(sim, tf, inp, amp, unit = '') {
  if (inp !== 'step') return '';
  const st = isStable(tf.d);
  const yf = st ? R.dcgain(tf) * amp : NaN;
  const si = st ? stepInfo(sim.t, sim.y, yf) : null;
  return metrics([
    ['Final value', st ? fmt(yf) + unit : 'none', st ? '' : 'not stable'],
    ['Rise time', si && isFinite(si.rise) ? fmt(si.rise, 3) + ' s' : '—'],
    ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'],
    ['Settling (2%)', si && isFinite(si.settle) ? fmt(si.settle, 3) + ' s' : '—'],
  ]);
}
/* TF written as a stacked fraction with its name: \dfrac{X(s)}{F(s)} = \dfrac{num}{den} */
const tfEq = (outName, inName, tf, symbolic) => `\\dfrac{${outName}(s)}{${inName}(s)} = ${symbolic ? symbolic + ' = ' : ''}${tfTex(tf)}`;
const ssCard = (A, B, C, states, uName = 'u') => eqCard('State-space model', `\\dot{\\mathbf x} = ${matTex(A)}\\mathbf x + ${matTex(B)}${uName},\\qquad \\mathbf y = ${matTex(C)}\\mathbf x`, states);

/* ---------- drawing kit (textbook-style line drawings) ---------- */
const DK = {
  ln: (d, cls = 'ln') => `<path d="${d}" class="${cls}"/>`,
  line: (x1, y1, x2, y2, cls = 'ln') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`,
  text: (x, y, s, cls = 'tx', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`,
  wallL(x, y1, y2) { let d = `M${x} ${y1}V${y2}`; for (let y = y1 + 2; y < y2; y += 8) d += `M${x} ${y}l-8 8`; return DK.ln(d, 'ln hatch'); },
  wallR(x, y1, y2) { let d = `M${x} ${y1}V${y2}`; for (let y = y1 + 2; y < y2; y += 8) d += `M${x} ${y}l8 8`; return DK.ln(d, 'ln hatch'); },
  floor(x1, x2, y) { let d = `M${x1} ${y}H${x2}`; for (let x = x1 + 6; x < x2; x += 8) d += `M${x} ${y}l-8 8`; return DK.ln(d, 'ln hatch'); },
  ceil(x1, x2, y) { let d = `M${x1} ${y}H${x2}`; for (let x = x1 + 2; x < x2; x += 8) d += `M${x} ${y}l8 -8`; return DK.ln(d, 'ln hatch'); },
  spring(x1, y1, x2, y2, coils = 6, amp = 8) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    const lead = Math.min(10, L * 0.15), body = L - 2 * lead;
    let d = `M${x1} ${y1}L${x1 + ux * lead} ${y1 + uy * lead}`;
    for (let i = 0; i < coils * 2; i++) { const s = lead + body * (i + 0.5) / (coils * 2), a = i % 2 ? amp : -amp; d += `L${x1 + ux * s + nx * a} ${y1 + uy * s + ny * a}`; }
    d += `L${x2 - ux * lead} ${y2 - uy * lead}L${x2} ${y2}`;
    return DK.ln(d);
  },
  /* dashpot: cylinder fixed to end 1, rod fixed to end 2; rest = drawn length when the system is at rest */
  damper(x1, y1, x2, y2, rest, w = 16) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    const cyl0 = 0.18 * rest, cyl1 = 0.72 * rest, rod = 0.52 * rest, pist = Math.max(cyl0 + 4, Math.min(cyl1 - 3, L - rod));
    const P = (s, n) => `${x1 + ux * s + nx * n} ${y1 + uy * s + ny * n}`;
    const h = w / 2;
    return DK.ln(`M${P(0, 0)}L${P(cyl0, 0)}M${P(cyl0, -h)}L${P(cyl0, h)}M${P(cyl0, -h)}L${P(cyl1, -h)}M${P(cyl0, h)}L${P(cyl1, h)}`) +
      DK.ln(`M${P(pist, -h + 3)}L${P(pist, h - 3)}M${P(pist, 0)}L${P(L, 0)}`, 'ln mv');
  },
  mass(x, y, w, h, label, wheels = false) {
    let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="ms"/>` + DK.text(x + w / 2, y + h / 2 + 6, label, 'tx ital');
    if (wheels) g += `<circle cx="${x + w * 0.25}" cy="${y + h + 7}" r="7" class="ln wh"/><circle cx="${x + w * 0.75}" cy="${y + h + 7}" r="7" class="ln wh"/>`;
    return g;
  },
  arrow(x1, y1, x2, y2, label = '', lx, ly, cls = 'ar') {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const hx = x2 - ux * 9, hy = y2 - uy * 9;
    return `<path d="M${x1} ${y1}L${x2} ${y2}M${hx - uy * 5} ${hy + ux * 5}L${x2} ${y2}L${hx + uy * 5} ${hy - ux * 5}" class="${cls}"/>` + (label ? DK.text(lx ?? x2 + 6, ly ?? y2 + 4, label, cls === 'ar' ? 'tx acc' : 'tx', lx === undefined ? 'start' : 'middle') : '');
  },
  /* displacement marker: a tick on the body and an arrow showing the positive direction */
  dispH(x, y, label) { return DK.line(x, y, x, y - 18, 'lnt') + DK.arrow(x, y - 13, x + 24, y - 13, '', 0, 0, 'lnt arr') + DK.text(x + 29, y - 9, label, 'tx ital', 'start'); },
  dispV(x, y, label, up = false) { return DK.line(x, y, x + 18, y, 'lnt') + DK.arrow(x + 13, y, x + 13, y + (up ? -24 : 24), '', 0, 0, 'lnt arr') + DK.text(x + 22, y + (up ? -12 : 18), label, 'tx ital', 'start'); },
  valve(x, y, s = 9, hot = false) { return `<path d="M${x - s} ${y - s * 0.7}L${x + s} ${y + s * 0.7}L${x + s} ${y - s * 0.7}L${x - s} ${y + s * 0.7}Z" class="ln vl${hot ? ' hot' : ''}"/>`; },
  tank(x, top, w, h, frac, label) {
    const bot = top + h, lv = bot - h * Math.max(0, Math.min(1, frac));
    return `<rect x="${x}" y="${lv}" width="${w}" height="${bot - lv}" class="water"/>` + DK.ln(`M${x} ${top}V${bot}H${x + w}V${top}`, 'ln tk') +
      `<path d="M${x + 4} ${lv}h${w - 8}" class="lnt wl"/>` + (label ? DK.text(x + w / 2, top - 8, label, 'txs') : '');
  },
  gear(cx, cy, r, teeth, ang, cls) {
    let d = '';
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = ang + i * Math.PI / teeth, a1 = ang + (i + 1) * Math.PI / teeth, rr = i % 2 ? r : r + 6;
      d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a0)).toFixed(1) + ' ' + (cy + rr * Math.sin(a0)).toFixed(1) + 'L' + (cx + rr * Math.cos(a1)).toFixed(1) + ' ' + (cy + rr * Math.sin(a1)).toFixed(1);
    }
    return `<path d="${d}Z" class="${cls}"/><circle cx="${cx}" cy="${cy}" r="${Math.max(3, r * 0.18)}" class="ln wh"/><line x1="${cx}" y1="${cy}" x2="${cx + r * 0.8 * Math.cos(ang)}" y2="${cy + r * 0.8 * Math.sin(ang)}" class="ln mark"/>`;
  },
  /* rotating inertia drawn as in the slides: a tall block on a shaft, with a dot that turns with it */
  disk(x, cy, w, h, ang, label) {
    const yy = cy - (h / 2 - 8) * Math.sin(ang), front = Math.cos(ang) >= 0;
    return `<rect x="${x}" y="${cy - h / 2}" width="${w}" height="${h}" rx="3" class="ms"/><circle cx="${x + w / 2}" cy="${yy}" r="5" class="dot${front ? '' : ' back'}"/>` + DK.text(x + w / 2, cy - h / 2 - 8, label, 'tx ital');
  },
  dial(cx, cy, r, ang, label) { /* end view of a disc: the spoke turns by the angle, the dashed tick is θ = 0 */
    const a = -Math.PI / 2 + ang, ex = cx + r * Math.cos(a), ey = cy + r * Math.sin(a);
    const big = Math.abs(ang) > Math.PI ? 1 : 0, sw = ang >= 0 ? 1 : 0, ar = r * 0.62;
    const ax = cx + ar * Math.cos(a), ay = cy + ar * Math.sin(a);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" class="ms"/>` +
      `<line x1="${cx}" y1="${cy - r - 6}" x2="${cx}" y2="${cy - r + 8}" class="lnt" stroke-dasharray="3 2"/>` +
      (Math.abs(ang) > 0.02 ? `<path d="M${cx} ${cy - ar} A${ar} ${ar} 0 ${big} ${sw} ${ax} ${ay}" fill="none" stroke="var(--accent,#1e63c4)" stroke-width="2.2" opacity=".55"/>` : '') +
      `<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="var(--accent,#1e63c4)" stroke-width="3.2" stroke-linecap="round"/>` +
      `<circle cx="${ex}" cy="${ey}" r="4.5" fill="var(--accent,#1e63c4)"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="var(--ink,#13203b)"/>` +
      (label ? DK.text(cx + r + 10, cy + 5, label, 'txs', 'start') : '');
  },
  torsion(x1, x2, y, ang) { /* torsion spring/shaft that twists */
    let d = `M${x1} ${y}`; const n = 10;
    for (let i = 1; i <= n; i++) d += `L${x1 + (x2 - x1) * i / n} ${y + (i % 2 ? 7 : -7) * Math.cos(ang * i / n)}`;
    return DK.ln(d);
  },
};
const zigH = (x1, x2, y, c = 6, a = 8) => DK.spring(x1, y, x2, y, c, a);

/* ---------- generic engine for a family of systems ---------- */
function labFamily(def) {
  PAGES.push({
    id: def.id, sec: 'lab', group: 'Systems', title: def.title, icon: def.icon, types: def.types,
    render(main, typeId) {
      const type = def.types.find(t => t.id === typeId) || def.types[0];
      LEARN_KEY = `${def.id}-${type.id}`;
      const dv = Object.fromEntries((type.params || []).filter(p => p.id).map(p => [p.id, p.value]));
      const thumbs = def.types.map(t => {
        const pv = Object.fromEntries((t.params || []).filter(p => p.id).map(p => [p.id, p.value]));
        const z = new Array(8).fill(0);
        let svg = '';
        try { svg = t.draw({ n: z, y: z, u: 0, un: 0, t: 0, P: pv, thumb: true }); } catch (e) { svg = ''; }
        return `<a class="tcard" href="#${def.id}-${t.id}" ${t.id === type.id ? 'aria-current="true"' : ''}><svg viewBox="${t.vb || '0 0 600 260'}" aria-hidden="true">${svg}</svg><b>${t.name}</b></a>`;
      }).join('');
      main.innerHTML = pageHTML({
        kicker: `System Lab · ${def.title}`, title: type.title || type.name, intro: type.intro,
        before: `<nav class="types" aria-label="${def.title} system types"><div class="types-in">${thumbs}</div></nav>`,
        controls: `<h3>Parameters</h3>${(type.params || []).map(p => p.kind === 'select' ? select(p) : p.kind === 'seg' ? seg(p) : p.kind === 'html' ? p.html : slider(p)).join('')}
          ${type.inputs === false ? '' : inputSeg(type.inputDefault || 'step', type.inputs)}
          ${type.amp ? slider({ id: 'amp', label: type.amp.label, unit: type.amp.unit, min: type.amp.min, max: type.amp.max, value: type.amp.value, log: type.amp.log !== false }) : ''}
          ${type.hint ? `<p class="hint full">${type.hint}</p>` : ''}`,
        visual: stageHTML('anim', type.vb || '0 0 600 260', type.name) + chartHTML('ch', type.chartTitle || 'Response') + '<div class="mets" id="mets"></div>',
      });
      renderTex($('.ph', main)); renderTex($('.controls', main));
      const cur = $('.tcard[aria-current]', main); if (cur) { const tl = cur.parentElement; tl.scrollLeft = cur.offsetLeft - tl.clientWidth / 2 + cur.clientWidth / 2; }
      const player = new Player($('#anim-play'), i => draw(i));
      let D = null;
      const update = () => {
        const v = {};
        (type.params || []).forEach(p => { if (!p.id) return; v[p.id] = p.kind === 'select' || p.kind === 'seg' ? sel(p.id) : num(p.id); if (!(p.kind === 'select' || p.kind === 'seg') && !isFinite(v[p.id])) v[p.id] = p.value; });
        if (type.modes) showModes(main, v[type.modes]);
        const inp = type.inputs === false ? 'step' : sel('inp');
        const amp = type.amp ? num('amp') : 1;
        const m = type.model(v, inp, amp);
        const outs = m.outs;
        const slow = outs.filter(o => o.tf && P.deg(o.tf.d) > 0).map(o => o.tf.d);
        const tEnd = m.tEnd || (slow.length ? Math.max(...slow.map(autoTime)) : 5);
        const sims = outs.map(o => o.sim ? o.sim(tEnd, inp, amp) : simTF(o.tf, inp, tEnd, amp));
        const t = sims[0].t;
        const uFn = m.uFn || (tt => inp === 'step' ? amp : inp === 'ramp' ? amp * tt : 0);
        const uArr = t.map(uFn);
        const series = sims.map((s, k) => ({ x: s.t, y: s.y, name: outs[k].name, color: outs[k].color }));
        if (m.showInput !== false && inp !== 'impulse') series.push({ x: t, y: uArr, name: m.inName || 'input', dash: true, color: '#7aa6d8', ignoreY: m.ignoreInputY });
        chart($('#ch'), { series, ylabel: m.ylabel || 'Output', xlabel: m.xlabel });
        $('#mets').innerHTML = m.mets !== undefined ? m.mets : stepMets(sims[0], outs[0].tf, inp, amp, m.unit || '');
        setEqs(m.eqs);
        setMatlab('mcode', m.mat + (m.matInput === false ? '' : '\n% Response to the input you chose\n' + matInput(inp, m.matSys || 'G', amp, tEnd) + (m.matExtra || '')));
        const share = type.share !== false;
        const allMax = Math.max(1e-12, ...sims.flatMap(s => s.y.map(Math.abs)), ...(type.shareInput === true ? uArr.map(Math.abs) : []));
        const maxes = sims.map(s => share ? allMax : Math.max(1e-12, ...s.y.map(Math.abs)));
        const uMax = share && type.shareInput === true ? allMax : Math.max(1e-12, ...uArr.map(Math.abs));
        D = { sims, uArr, maxes, uMax, v, m, t };
        $('.stage .ctrlbar').style.display = m.static ? 'none' : '';
        if (m.static) { player.stop(); draw(0); $('#anim-t').textContent = ''; } else player.load(t);
      };
      function draw(i) {
        if (!D) return; const svg = $('#anim'); if (!svg) return;
        const y = D.sims.map(s => s.y[Math.min(i, s.y.length - 1)]);
        const s = { y, n: y.map((val, k) => val / D.maxes[k]), u: D.uArr[i], un: D.uArr[i] / D.uMax, t: D.t[i], P: D.v, i, m: D.m, extra: D.m.extra };
        svg.innerHTML = type.draw(s);
        $('#anim-t').textContent = 't = ' + fmt(D.t[i], 3) + ' s';
      }
      wire(main, update); update();
    },
  });
}
const P_ = (id, label, unit, min, max, value, log = false, step) => ({ id, label, unit, min, max, value, log, step });

/* ================= MECHANICAL ================= */
function msdModel(v, outName = 'X', inName = 'F') {
  const tf = R.make([1], [v.m, v.b, v.k]);
  const so = secondOrderInfo(tf.d);
  return { tf, so, note: so ? `${itx(`\\omega_n = \\sqrt{\\dfrac{k}{m}} = ${texNum(so.wn)}\\ \\text{rad/s}`)}, ${itx(`\\zeta = \\dfrac{b}{2\\sqrt{mk}} = ${texNum(so.z)}`)}: ${so.kind}.` : '' };
}
const MECH = [
  {
    id: 'msd', name: 'Mass–spring–damper system', ref: 'Examples 1, 2', vb: '0 0 600 230',
    intro: 'A mass on frictionless wheels, held by a spring and a damper to a fixed wall, pushed by a force f(t). Newton’s law gives a second-order equation, and its Laplace transform the transfer function ' + itx('\\dfrac{X(s)}{F(s)}') + '.',
    params: [P_('m', 'Mass m', 'kg', 0.1, 100, 10, true), P_('b', 'Damping b', 'N·s/m', 0, 500, 25), P_('k', 'Stiffness k', 'N/m', 1, 5000, 1000, true)],
    amp: { label: 'Force size', unit: 'N', min: 0.01, max: 1000, value: 10 },
    hint: 'Set b = 0 for an undamped oscillator; raise b until the overshoot disappears (critical damping).',
    model(v) {
      const { tf, note } = msdModel(v);
      return {
        outs: [{ name: 'x(t)', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'f(t) (N)', ignoreInputY: true,
        eqs: eqCard('Equation of motion', [`m\\ddot{x} + b\\dot{x} + kx = f(t)`, `${texNum(v.m)}\\,\\ddot{x} + ${texNum(v.b)}\\,\\dot{x} + ${texNum(v.k)}\\,x = f(t)`]) +
          eqCard('Transfer function', tfEq('X', 'F', tf, '\\dfrac{1}{ms^2 + bs + k}'), note) +
          ssCard([[0, 1], [-v.k / v.m, -v.b / v.m]], [[0], [1 / v.m]], [[1, 0]], 'States: x₁ = x (position), x₂ = velocity.', 'f'),
        mat: `% Mass-spring-damper
m = ${fmtM(v.m)}; b = ${fmtM(v.b)}; k = ${fmtM(v.k)};
G = tf(1, [m b k])          % X(s)/F(s)
A = [0 1; -k/m -b/m]; B = [0; 1/m]; C = [1 0]; D = 0;
sys = ss(A, B, C, D);
[wn, zeta] = damp(G)
`,
      };
    },
    draw(s) {
      const x = s.n[0] * 60, mx = 330 + x, y = 120;
      let g = DK.floor(40, 580, 184) + DK.wallL(60, 50, 184);
      g += zigH(60, mx, y - 26, 7) + DK.damper(60, y + 22, mx, y + 22, 270);
      g += DK.mass(mx, y - 54, 110, 104, 'M', true);
      g += DK.text(195, y - 42, 'K', 'tx ital') + DK.text(195, y + 50, 'f<tspan font-size="11" dy="3">v</tspan>', 'tx ital');
      g += DK.arrow(mx + 110, y, mx + 165, y, 'f(t)');
      g += DK.dispH(mx + 55, y - 54, 'x(t)');
      if (!s.thumb) g += DK.text(20, 28, `x = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'vertical', name: 'Vertical mass–spring–damper', ref: 'Example 7', vb: '0 0 600 280',
    intro: 'The same three elements hung vertically: spring from the ceiling, damper to the floor, force f pulling the mass down. Measuring y from the static equilibrium position removes gravity from the equation, so the transfer function is the same as the horizontal case.',
    params: [P_('m', 'Mass m', 'kg', 0.1, 100, 10, true), P_('b', 'Damping b', 'N·s/m', 0, 500, 25), P_('k', 'Stiffness k', 'N/m', 1, 5000, 1000, true)],
    amp: { label: 'Force size', unit: 'N', min: 0.01, max: 1000, value: 10 },
    model(v) {
      const { tf, note } = msdModel(v);
      return {
        outs: [{ name: 'y(t)', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'f(t) (N)', ignoreInputY: true,
        eqs: eqCard('Newton’s law (positive down)', [`\\textstyle\\sum F = m\\ddot{y}:\\quad -b\\dot{y} - ky + f = m\\ddot{y}`, `${texNum(v.m)}\\,\\ddot{y} + ${texNum(v.b)}\\,\\dot{y} + ${texNum(v.k)}\\,y = f`]) +
          eqCard('Transfer function', tfEq('Y', 'F', tf, '\\dfrac{1}{ms^2 + bs + k}'), note + ' Second-order transfer function.') +
          ssCard([[0, 1], [-v.k / v.m, -v.b / v.m]], [[0], [1 / v.m]], [[1, 0]], 'States: x₁ = y, x₂ = velocity.', 'f'),
        mat: `% Vertical mass-spring-damper
m = ${fmtM(v.m)}; k = ${fmtM(v.k)}; b = ${fmtM(v.b)};
G = tf(1, [m b k])           % Y(s)/F(s)
A = [0 1; -k/m -b/m]; B = [0; 1/m]; C = [1 0]; D = 0;
sys = ss(A, B, C, D);
`,
      };
    },
    draw(s) {
      const y = s.n[0] * 45, my = 115 + y, x = 300;
      let g = DK.ceil(220, 380, 30) + DK.floor(220, 380, 262);
      g += DK.spring(x - 25, 30, x - 25, my, 6, 9) + DK.damper(x - 25, 262, x - 25, my + 70, 147);
      g += `<rect x="${x - 60}" y="${my}" width="120" height="70" class="ms"/>` + DK.text(x, my + 41, 'm', 'tx ital');
      g += DK.text(x - 50, 80, 'k', 'tx ital') + DK.text(x - 50, my + 120, 'b', 'tx ital');
      g += DK.arrow(x + 80, my + 10, x + 80, my + 60, 'f', x + 92, my + 40);
      g += DK.dispV(x + 60, my + 70, 'y');
      if (!s.thumb) g += DK.text(20, 28, `y = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'base', shareInput: true, name: 'Base-excited mass–spring–damper', ref: 'Examples 2, 8', vb: '0 0 600 230',
    intro: 'Here the input is a displacement, not a force: the left support (a massless cart) is moved by u(t), and the spring and damper drag the mass after it. The transfer function has a zero: ' + itx('\\dfrac{X(s)}{U(s)} = \\dfrac{bs + k}{ms^2 + bs + k}') + '.',
    params: [P_('m', 'Mass m', 'kg', 0.1, 100, 10, true), P_('b', 'Damping b', 'N·s/m', 0, 500, 30), P_('k', 'Stiffness k', 'N/m', 1, 5000, 1500, true)],
    amp: { label: 'Support movement', unit: 'm', min: 0.001, max: 1, value: 0.1 },
    model(v) {
      const tf = R.make([v.b, v.k], [v.m, v.b, v.k]);
      return {
        outs: [{ name: 'x(t) mass', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'u(t) support',
        eqs: eqCard('Equation of motion', [`b(\\dot{u} - \\dot{x}) + k(u - x) = m\\ddot{x}`, `m\\ddot{x} + b\\dot{x} + kx = b\\dot{u} + ku`]) +
          eqCard('Transfer function', tfEq('X', 'U', tf, '\\dfrac{bs + k}{ms^2 + bs + k}'), 'The numerator bs + k is a zero at s = −k/b: the damper passes sudden support motion straight to the mass.') +
          ssCard([[0, 1], [-v.k / v.m, -v.b / v.m]], [[0], [1]], [[v.k / v.m, v.b / v.m]], 'Controller canonical form of the transfer function, as in the slides.'),
        mat: `% Mass on a moving support
m = ${fmtM(v.m)}; b = ${fmtM(v.b)}; k = ${fmtM(v.k)};
G = tf([b k], [m b k])       % X(s)/U(s)
A = [0 1; -k/m -b/m]; B = [0; 1]; C = [k/m b/m]; D = 0;
sys = ss(A, B, C, D);
`,
      };
    },
    draw(s) {
      const x = s.n[0] * 60, u = s.un * 60, mx = 340 + x, bx = 110 + u, y = 120;
      let g = DK.floor(30, 580, 184);
      g += `<rect x="${bx - 50}" y="60" width="50" height="110" class="ms light"/><circle cx="${bx - 37}" cy="177" r="7" class="ln wh"/><circle cx="${bx - 13}" cy="177" r="7" class="ln wh"/>`;
      g += DK.dispH(bx - 25, 60, 'u(t)');
      g += zigH(bx, mx, y - 26, 7) + DK.damper(bx, y + 22, mx, y + 22, 230);
      g += DK.mass(mx, y - 54, 110, 104, 'm', true) + DK.dispH(mx + 55, y - 54, 'x(t)');
      g += DK.text((bx + mx) / 2, y - 42, 'k', 'tx ital') + DK.text((bx + mx) / 2, y + 50, 'b', 'tx ital');
      if (!s.thumb) g += DK.text(20, 28, `u = ${fmt(s.u, 3)} m   x = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'series', shareInput: true, name: 'Maxwell model (spring–damper in series)', ref: 'Example 6', vb: '0 0 600 280',
    intro: 'A massless point A joins a spring (top) and a damper (bottom). The top is moved by yᵢ; with no mass the forces must balance at every instant, so the output y₀ follows with a first-order lag of time constant ' + itx('\\tau = \\dfrac{b}{k}') + '.',
    params: [P_('b', 'Damping b', 'N·s/m', 0.1, 200, 20, true), P_('k', 'Stiffness k', 'N/m', 1, 2000, 100, true)],
    amp: { label: 'Input movement yᵢ', unit: 'm', min: 0.001, max: 1, value: 0.1 },
    model(v) {
      const tf = R.make([v.k], [v.b, v.k]);
      return {
        outs: [{ name: 'y₀(t) point A', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'yᵢ(t) top',
        eqs: eqCard('Force balance at A (m = 0)', [`\\textstyle\\sum F = m\\ddot{y} = 0:\\quad k(y_i - y_o) - b\\dot{y}_o = 0`, `b\\dot{y}_o + ky_o = ky_i`]) +
          eqCard('Transfer function', tfEq('Y_o', 'Y_i', tf, '\\dfrac{k}{bs + k}'), `First-order: time constant ${itx(`\\tau = \\dfrac{b}{k} = ${texNum(v.b / v.k)}\\ \\text{s}`)}.`),
        mat: `% Spring and damper in series
b = ${fmtM(v.b)}; k = ${fmtM(v.k)};
G = tf(k, [b k])             % Yo(s)/Yi(s)
tau = b/k                    % time constant
`,
      };
    },
    draw(s) {
      const yi = s.un * 40, yo = s.n[0] * 40, x = 300, top = 40 + yi, A = 140 + yo;
      let g = DK.floor(240, 360, 262);
      g += `<circle cx="${x}" cy="${top}" r="5" class="dot"/>` + DK.arrow(x + 40, top - 10, x + 40, top + 22, 'yᵢ', x + 54, top + 10, 'lnt arr');
      g += DK.spring(x, top, x, A, 6, 9) + DK.damper(x, 262, x, A, 122);
      g += `<circle cx="${x}" cy="${A}" r="5" class="dot"/>` + DK.text(x - 18, A + 5, 'A', 'tx ital');
      g += DK.arrow(x + 40, A - 6, x + 40, A + 26, 'y₀', x + 54, A + 14, 'lnt arr');
      g += DK.text(x - 26, (top + A) / 2 + 4, 'k', 'tx ital') + DK.text(x - 26, A + 72, 'b', 'tx ital');
      if (!s.thumb) g += DK.text(20, 28, `yᵢ = ${fmt(s.u, 3)} m   y₀ = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'twomass', name: 'Two-DOF translational system', ref: 'Example 3', vb: '0 0 600 230',
    intro: 'Two masses on wheels between two walls: k₁ ties m₁ to the left wall, k₂ and the damper b couple the masses, k₃ ties m₂ to the right wall. The force u acts on m₁. Each mass gives one equation, and solving the pair gives ' + itx('\\dfrac{X_1(s)}{U(s)}') + ' and ' + itx('\\dfrac{X_2(s)}{U(s)}') + ' with the same denominator.',
    params: [P_('m1', 'Mass m₁', 'kg', 0.1, 50, 2, true), P_('m2', 'Mass m₂', 'kg', 0.1, 50, 1, true), P_('k1', 'Spring k₁', 'N/m', 1, 2000, 100, true), P_('k2', 'Spring k₂', 'N/m', 1, 2000, 50, true), P_('k3', 'Spring k₃', 'N/m', 1, 2000, 80, true), P_('b', 'Damper b', 'N·s/m', 0, 100, 4)],
    amp: { label: 'Force size', unit: 'N', min: 0.01, max: 100, value: 1 },
    model(v) {
      const a11 = [v.m1, v.b, v.k1 + v.k2], a22 = [v.m2, v.b, v.k2 + v.k3], c = [v.b, v.k2];
      const Dl = P.sub(P.mul(a11, a22), P.mul(c, c));
      const g1 = R.make(a22, Dl), g2 = R.make(c, Dl);
      return {
        outs: [{ name: 'x₁(t)', tf: g1 }, { name: 'x₂(t)', tf: g2 }], ylabel: 'Displacement (m)', unit: ' m', showInput: false,
        eqs: eqCard('Equations of motion', [`m_1\\ddot{x}_1 + b(\\dot{x}_1 - \\dot{x}_2) + k_1x_1 + k_2(x_1 - x_2) = u`, `m_2\\ddot{x}_2 + b(\\dot{x}_2 - \\dot{x}_1) + k_2(x_2 - x_1) + k_3x_2 = 0`]) +
          eqCard('Transfer functions', [`\\dfrac{X_1(s)}{U(s)} = \\dfrac{m_2s^2 + bs + k_2 + k_3}{(m_1s^2 + bs + k_1 + k_2)(m_2s^2 + bs + k_2 + k_3) - (bs + k_2)^2}`, tfEq('X_1', 'U', g1), `\\dfrac{X_2(s)}{U(s)} = \\dfrac{bs + k_2}{\\Delta(s)} = ${tfTex(g2)}`]) +
          ssCard([[0, 1, 0, 0], [-(v.k1 + v.k2) / v.m1, -v.b / v.m1, v.k2 / v.m1, v.b / v.m1], [0, 0, 0, 1], [v.k2 / v.m2, v.b / v.m2, -(v.k2 + v.k3) / v.m2, -v.b / v.m2]], [[0], [1 / v.m1], [0], [0]], [[1, 0, 0, 0], [0, 0, 1, 0]], 'States: x₁, ẋ₁, x₂, ẋ₂.'),
        mat: `% Two carts and three springs
m1 = ${fmtM(v.m1)}; m2 = ${fmtM(v.m2)};
k1 = ${fmtM(v.k1)}; k2 = ${fmtM(v.k2)}; k3 = ${fmtM(v.k3)}; b = ${fmtM(v.b)};
s = tf('s');
Delta = (m1*s^2 + b*s + k1 + k2)*(m2*s^2 + b*s + k2 + k3) - (b*s + k2)^2;
G1 = (m2*s^2 + b*s + k2 + k3)/Delta    % X1(s)/U(s)
G2 = (b*s + k2)/Delta                  % X2(s)/U(s)
`, matSys: 'G1', matExtra: '\nhold on; step(G2, t); legend(\'x_1\', \'x_2\')',
      };
    },
    draw(s) {
      const x1 = s.n[0] * 40, x2 = s.n[1] * 40, y = 125, a = 165 + x1, c = 365 + x2;
      let g = DK.floor(30, 580, 182) + DK.wallL(45, 60, 182) + DK.wallR(555, 60, 182);
      g += zigH(45, a, y, 6) + zigH(a + 80, c, y - 18, 5, 7) + DK.damper(a + 80, y + 18, c, y + 18, 120, 14) + zigH(c + 80, 555, y, 5);
      g += DK.mass(a, y - 38, 80, 70, 'm₁', true) + DK.mass(c, y - 38, 80, 70, 'm₂', true);
      g += DK.text(100, y - 14, 'k₁', 'tx ital') + DK.text((a + 80 + c) / 2, y - 34, 'k₂', 'tx ital') + DK.text((a + 80 + c) / 2, y + 44, 'b', 'tx ital') + DK.text(515, y - 14, 'k₃', 'tx ital');
      g += DK.dispH(a + 40, y - 38, 'x₁') + DK.dispH(c + 40, y - 38, 'x₂');
      g += DK.arrow(a - 50, y - 50, a - 4, y - 50, 'u', a - 58, y - 54);
      if (!s.thumb) g += DK.text(20, 28, `x₁ = ${fmt(s.y[0], 3)} m   x₂ = ${fmt(s.y[1], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'vert2', name: 'Two-DOF vertical system', ref: 'Example 9', vb: '0 0 600 290',
    intro: 'Mass m₁ hangs from the ceiling on k₁; m₂ hangs from m₁ through k₂ and the damper b₂. The force f acts on m₁.',
    params: [P_('m1', 'Mass m₁', 'kg', 0.1, 50, 2, true), P_('m2', 'Mass m₂', 'kg', 0.1, 50, 1, true), P_('k1', 'Spring k₁', 'N/m', 1, 2000, 100, true), P_('k2', 'Spring k₂', 'N/m', 1, 2000, 50, true), P_('b2', 'Damper b₂', 'N·s/m', 0, 100, 4)],
    amp: { label: 'Force size', unit: 'N', min: 0.01, max: 100, value: 1 },
    model(v) {
      const a11 = [v.m1, v.b2, v.k1 + v.k2], a22 = [v.m2, v.b2, v.k2], c = [v.b2, v.k2];
      const Dl = P.sub(P.mul(a11, a22), P.mul(c, c));
      const g1 = R.make(a22, Dl), g2 = R.make(c, Dl);
      return {
        outs: [{ name: 'y₁(t)', tf: g1 }, { name: 'y₂(t)', tf: g2 }], ylabel: 'Displacement (m)', unit: ' m', showInput: false,
        eqs: eqCard('Equations of motion', [`m_1\\ddot{y}_1 + b_2\\dot{y}_1 + (k_1 + k_2)y_1 - b_2\\dot{y}_2 - k_2y_2 = f`, `m_2\\ddot{y}_2 + b_2\\dot{y}_2 + k_2y_2 - b_2\\dot{y}_1 - k_2y_1 = 0`]) +
          eqCard('Transfer functions', [`\\dfrac{Y_1(s)}{F(s)} = \\dfrac{m_2s^2 + b_2s + k_2}{\\Delta(s)} = ${tfTex(g1)}`, `\\dfrac{Y_2(s)}{F(s)} = \\dfrac{b_2s + k_2}{\\Delta(s)} = ${tfTex(g2)}`, `\\Delta(s) = (m_1s^2 + b_2s + k_1 + k_2)(m_2s^2 + b_2s + k_2) - (b_2s + k_2)^2`]) +
          ssCard([[0, 1, 0, 0], [-(v.k1 + v.k2) / v.m1, -v.b2 / v.m1, v.k2 / v.m1, v.b2 / v.m1], [0, 0, 0, 1], [v.k2 / v.m2, v.b2 / v.m2, -v.k2 / v.m2, -v.b2 / v.m2]], [[0], [1 / v.m1], [0], [0]], [[1, 0, 0, 0], [0, 0, 1, 0]], 'States: y₁, ẏ₁, y₂, ẏ₂.', 'f'),
        mat: `% Two masses hanging vertically
m1 = ${fmtM(v.m1)}; m2 = ${fmtM(v.m2)}; k1 = ${fmtM(v.k1)}; k2 = ${fmtM(v.k2)}; b2 = ${fmtM(v.b2)};
s = tf('s');
Delta = (m1*s^2 + b2*s + k1 + k2)*(m2*s^2 + b2*s + k2) - (b2*s + k2)^2;
G1 = (m2*s^2 + b2*s + k2)/Delta    % Y1(s)/F(s)
G2 = (b2*s + k2)/Delta             % Y2(s)/F(s)
A = [0 1 0 0; -(k1+k2)/m1 -b2/m1 k2/m1 b2/m1; 0 0 0 1; k2/m2 b2/m2 -k2/m2 -b2/m2];
B = [0; 1/m1; 0; 0]; C = [1 0 0 0; 0 0 1 0]; D = [0; 0];
sys = ss(A, B, C, D);
`, matSys: 'G1', matExtra: '\nhold on; step(G2, t); legend(\'y_1\', \'y_2\')',
      };
    },
    draw(s) {
      const y1 = 95 + s.n[0] * 30, y2 = 200 + s.n[1] * 30, x = 300;
      let g = DK.ceil(240, 360, 24);
      g += DK.spring(x, 24, x, y1, 6, 9);
      g += `<rect x="${x - 70}" y="${y1}" width="140" height="34" class="ms"/>` + DK.text(x, y1 + 23, 'm₁', 'tx ital');
      g += DK.damper(x - 40, y1 + 34, x - 40, y2, 71, 14) + DK.spring(x + 40, y1 + 34, x + 40, y2, 5, 8);
      g += `<rect x="${x - 70}" y="${y2}" width="140" height="34" class="ms"/>` + DK.text(x, y2 + 23, 'm₂', 'tx ital');
      g += DK.text(x - 22, 60, 'k₁', 'tx ital') + DK.text(x - 70, (y1 + y2) / 2 + 20, 'b₂', 'tx ital') + DK.text(x + 70, (y1 + y2) / 2 + 20, 'k₂', 'tx ital');
      g += DK.arrow(x + 100, y1 - 8, x + 100, y1 + 24, 'f', x + 112, y1 + 10);
      g += DK.dispV(x + 70, y1 + 17, 'y₁') + DK.dispV(x + 70, y2 + 17, 'y₂');
      if (!s.thumb) g += DK.text(20, 28, `y₁ = ${fmt(s.y[0], 3)} m   y₂ = ${fmt(s.y[1], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'quarter', shareInput: true, name: 'Quarter-car suspension model', ref: 'Example 4', vb: '0 0 600 300',
    intro: 'A quarter of a car: the body M₁ rides on the suspension (K₁, B₁) above the wheel M₂, and the tyre (K₂, B₂) sits on the road. The input is the road height xᵣ and the output the body motion x₁. For a full active version with a controller, see the Prototypes section.',
    params: [P_('m1', 'Body mass M₁', 'kg', 50, 800, 250, true), P_('m2', 'Wheel mass M₂', 'kg', 10, 100, 40, true), P_('k1', 'Suspension spring K₁', 'N/m', 2000, 80000, 16000, true), P_('b1', 'Shock absorber B₁', 'N·s/m', 50, 8000, 1000, true), P_('k2', 'Tyre stiffness K₂', 'N/m', 20000, 500000, 160000, true), P_('b2', 'Tyre damping B₂', 'N·s/m', 0, 500, 0)],
    amp: { label: 'Road step height', unit: 'm', min: 0.005, max: 0.2, value: 0.05 },
    inputs: [['step', 'Step (curb)'], ['impulse', 'Impulse (pothole)']],
    model(v) {
      const a11 = [v.m1, v.b1, v.k1], a22 = [v.m2, v.b1 + v.b2, v.k1 + v.k2], c = [v.b1, v.k1];
      const Dl = P.sub(P.mul(a11, a22), P.mul(c, c));
      const g1 = R.make(P.mul(c, [v.b2, v.k2]), Dl), g2 = R.make(P.mul(a11, [v.b2, v.k2]), Dl);
      return {
        outs: [{ name: 'x₁ body', tf: g1 }, { name: 'x₂ wheel', tf: g2 }], ylabel: 'Displacement (m)', unit: ' m', inName: 'xᵣ road',
        eqs: eqCard('Equations of motion', [`M_1\\ddot{x}_1 = -K_1(x_1 - x_2) - B_1(\\dot{x}_1 - \\dot{x}_2)`, `M_2\\ddot{x}_2 = K_1(x_1 - x_2) + B_1(\\dot{x}_1 - \\dot{x}_2) - K_2(x_2 - x_r) - B_2(\\dot{x}_2 - \\dot{x}_r)`]) +
          eqCard('Transfer functions', [`\\dfrac{X_1(s)}{X_r(s)} = \\dfrac{(B_1s + K_1)(B_2s + K_2)}{\\Delta(s)} = ${tfTex(g1)}`, `\\dfrac{X_2(s)}{X_r(s)} = \\dfrac{(M_1s^2 + B_1s + K_1)(B_2s + K_2)}{\\Delta(s)}`, `\\Delta(s) = (M_1s^2 + B_1s + K_1)\\big(M_2s^2 + (B_1 + B_2)s + K_1 + K_2\\big) - (B_1s + K_1)^2`]),
        mat: `% Quarter-car suspension
M1 = ${fmtM(v.m1)}; M2 = ${fmtM(v.m2)};
K1 = ${fmtM(v.k1)}; B1 = ${fmtM(v.b1)}; K2 = ${fmtM(v.k2)}; B2 = ${fmtM(v.b2)};
s = tf('s');
Delta = (M1*s^2 + B1*s + K1)*(M2*s^2 + (B1+B2)*s + K1 + K2) - (B1*s + K1)^2;
G1 = minreal((B1*s + K1)*(B2*s + K2)/Delta)        % X1(s)/Xr(s), body
G2 = minreal((M1*s^2 + B1*s + K1)*(B2*s + K2)/Delta) % X2(s)/Xr(s), wheel
`, matSys: 'G1', matExtra: '\nhold on; step(' + fmtM(1) + '*G2, t); legend(\'body\', \'wheel\')',
      };
    },
    draw(s) {
      const r = s.un * 26, x2 = s.n[1] * 26, x1 = s.n[0] * 26, x = 300;
      const road = 270 - r, wy = 200 - x2, by = 70 - x1;
      let g = DK.ln(`M120 270H${x - 60}L${x - 60} ${road}H${x + 60}L${x + 60} 270H480`, 'ln') + DK.text(x, 290, 'road  xᵣ', 'txs');
      g += DK.spring(x - 22, road, x - 22, wy + 22, 4, 7) + (s.P.b2 > 0 ? DK.damper(x + 22, road, x + 22, wy + 22, 48, 12) : DK.line(x + 22, road, x + 22, road, 'lnt'));
      g += `<rect x="${x - 50}" y="${wy - 22}" width="100" height="44" class="ms light"/>` + DK.text(x, wy + 6, 'M₂ wheel', 'txs');
      g += DK.spring(x - 28, wy - 22, x - 28, by + 40, 5, 8) + DK.damper(x + 28, wy - 22, x + 28, by + 40, 88, 14);
      g += `<rect x="${x - 80}" y="${by}" width="160" height="40" class="ms"/>` + DK.text(x, by + 26, 'M₁ car body', 'txs');
      g += DK.text(x - 62, (wy + by) / 2 + 14, 'K₁', 'tx ital') + DK.text(x + 62, (wy + by) / 2 + 14, 'B₁', 'tx ital') + DK.text(x - 52, (road + wy) / 2 + 16, 'K₂', 'tx ital') + (s.P.b2 > 0 ? DK.text(x + 50, (road + wy) / 2 + 16, 'B₂', 'tx ital') : '');
      g += DK.dispV(x + 80, by + 20, 'x₁', true) + DK.dispV(x + 50, wy, 'x₂', true);
      if (!s.thumb) g += DK.text(20, 28, `body ${fmt(s.y[0] * 100, 3)} cm   wheel ${fmt(s.y[1] * 100, 3)} cm`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'rotor', name: 'Torsional mass–spring–damper', ref: 'Example 10', vb: '0 0 600 300',
    intro: 'A disc of inertia J on a shaft fixed to the wall: the shaft twists like a torsional spring K and the bearing adds viscous damping B. A torque T(t) turns the disc by θ. Newton’s law for rotation, ΣT = Jα, gives the same form as the mass–spring–damper.',
    params: [P_('J', 'Inertia J', 'kg·m²', 0.01, 10, 1, true), P_('B', 'Damping B', 'N·m·s/rad', 0, 20, 1), P_('K', 'Stiffness K', 'N·m/rad', 0.1, 100, 10, true)],
    amp: { label: 'Torque size', unit: 'N·m', min: 0.01, max: 50, value: 5 },
    model(v) {
      const tf = R.make([1], [v.J, v.B, v.K]), so = secondOrderInfo(tf.d);
      return {
        outs: [{ name: 'θ(t)', tf }], ylabel: 'Angle θ (rad)', unit: ' rad', inName: 'T(t)', ignoreInputY: true,
        eqs: eqCard('Newton’s law for rotation', [`\\textstyle\\sum T = J\\ddot{\\theta}:\\quad -B\\dot{\\theta} - K\\theta + T = J\\ddot{\\theta}`, `${texNum(v.J)}\\,\\ddot{\\theta} + ${texNum(v.B)}\\,\\dot{\\theta} + ${texNum(v.K)}\\,\\theta = T`]) +
          eqCard('Transfer function', tfEq('\\Theta', 'T', tf, '\\dfrac{1}{Js^2 + Bs + K}'), so ? `${itx(`\\omega_n = \\sqrt{\\dfrac{K}{J}} = ${texNum(so.wn)}`)} rad/s, ${itx(`\\zeta = ${texNum(so.z)}`)}: ${so.kind}.` : '') +
          ssCard([[0, 1], [-v.K / v.J, -v.B / v.J]], [[0], [1 / v.J]], [[1, 0]], 'States: x₁ = θ, x₂ = angular velocity.', 'T'),
        mat: `% Rotational system
J = ${fmtM(v.J)}; B = ${fmtM(v.B)}; K = ${fmtM(v.K)};
G = tf(1, [J B K])          % Theta(s)/T(s)
A = [0 1; -K/J -B/J]; Bm = [0; 1/J]; Cm = [1 0];
sys = ss(A, Bm, Cm, 0);
`,
      };
    },
    draw(s) {
      const th = s.n[0] * 2.2, y = 115;
      let g = DK.wallL(70, 40, 190) + DK.torsion(70, 330, y - 6, th) + DK.line(70, y + 8, 330, y + 8, 'lnt');
      g += DK.text(200, y - 22, 'K, B', 'tx ital');
      g += DK.disk(330, y, 30, 150, th, 'J');
      g += DK.line(360, y, 420, y, 'ln') + DK.arrow(420, y, 480, y, 'T');
      g += `<path d="M395 ${y - 40} A28 40 0 1 1 395 ${y + 40}" class="lnt arr"/>` + DK.text(400, y + 64, 'θ', 'tx ital');
      if (!s.thumb) g += DK.text(20, 28, `θ = ${fmt(s.y[0], 3)} rad`, 'txi', 'start');
      if (!s.thumb) g += DK.dial(345, 255, 34, th, 'end view of J');
      return g;
    },
  },
  {
    id: 'rot2', name: 'Two-DOF torsional system', ref: 'Example 11', vb: '0 0 600 300',
    intro: 'Two inertias in a row: J₁ is tied to the wall by K₁, B₁, and to J₂ by K₂, B₂. The torque T drives J₂. Like the two-DOF translational system, each disc gives one equation and the pair is solved together.',
    params: [P_('J1', 'Inertia J₁', 'kg·m²', 0.01, 10, 1, true), P_('J2', 'Inertia J₂', 'kg·m²', 0.01, 10, 0.5, true), P_('K1', 'Stiffness K₁', 'N·m/rad', 0.1, 100, 10, true), P_('B1', 'Damping B₁', 'N·m·s', 0, 10, 0.5), P_('K2', 'Stiffness K₂', 'N·m/rad', 0.1, 100, 5, true), P_('B2', 'Damping B₂', 'N·m·s', 0, 10, 0.3)],
    amp: { label: 'Torque size', unit: 'N·m', min: 0.01, max: 50, value: 2 },
    model(v) {
      const a11 = [v.J1, v.B1 + v.B2, v.K1 + v.K2], a22 = [v.J2, v.B2, v.K2], c = [v.B2, v.K2];
      const Dl = P.sub(P.mul(a11, a22), P.mul(c, c));
      const g1 = R.make(c, Dl), g2 = R.make(a11, Dl);
      return {
        outs: [{ name: 'θ₁(t)', tf: g1 }, { name: 'θ₂(t)', tf: g2 }], ylabel: 'Angle (rad)', unit: ' rad', showInput: false,
        eqs: eqCard('Equations of motion', [`J_1\\ddot{\\theta}_1 + B_1\\dot{\\theta}_1 + K_1\\theta_1 + B_2(\\dot{\\theta}_1 - \\dot{\\theta}_2) + K_2(\\theta_1 - \\theta_2) = 0`, `J_2\\ddot{\\theta}_2 + B_2(\\dot{\\theta}_2 - \\dot{\\theta}_1) + K_2(\\theta_2 - \\theta_1) = T`]) +
          eqCard('Transfer functions', [`\\dfrac{\\Theta_2(s)}{T(s)} = \\dfrac{J_1s^2 + (B_1 + B_2)s + K_1 + K_2}{\\Delta(s)} = ${tfTex(g2)}`, `\\dfrac{\\Theta_1(s)}{T(s)} = \\dfrac{B_2s + K_2}{\\Delta(s)} = ${tfTex(g1)}`]),
        mat: `% Two rotating discs
J1 = ${fmtM(v.J1)}; J2 = ${fmtM(v.J2)}; K1 = ${fmtM(v.K1)}; B1 = ${fmtM(v.B1)}; K2 = ${fmtM(v.K2)}; B2 = ${fmtM(v.B2)};
s = tf('s');
Delta = (J1*s^2 + (B1+B2)*s + K1 + K2)*(J2*s^2 + B2*s + K2) - (B2*s + K2)^2;
G1 = (B2*s + K2)/Delta                      % Theta1(s)/T(s)
G2 = (J1*s^2 + (B1+B2)*s + K1 + K2)/Delta   % Theta2(s)/T(s)
`, matSys: 'G2', matExtra: '\nhold on; step(G1, t); legend(\'\\theta_2\', \'\\theta_1\')',
      };
    },
    draw(s) {
      const t1 = s.n[0] * 2, t2 = s.n[1] * 2, y = 115;
      let g = DK.wallL(60, 40, 190) + DK.torsion(60, 230, y, t1) + DK.disk(230, y, 26, 130, t1, 'J₁');
      g += DK.torsion(256, 400, y, t2 - t1) + DK.disk(400, y, 26, 130, t2, 'J₂');
      g += DK.text(145, y - 20, 'K₁, B₁', 'tx ital') + DK.text(328, y - 20, 'K₂, B₂', 'tx ital');
      g += DK.line(426, y, 470, y) + DK.arrow(470, y, 530, y, 'T');
      g += DK.text(243, y + 88, 'θ₁', 'tx ital') + DK.text(413, y + 88, 'θ₂', 'tx ital');
      if (!s.thumb) g += DK.text(20, 28, `θ₁ = ${fmt(s.y[0], 3)} rad   θ₂ = ${fmt(s.y[1], 3)} rad`, 'txi', 'start');
      if (!s.thumb) g += DK.dial(243, 255, 30, t1) + DK.dial(413, 255, 30, t2) + DK.text(470, 260, 'end views', 'txs', 'start');
      return g;
    },
  },
  {
    id: 'gear', name: 'Gear train with reflected inertia', ref: 'Example 5', vb: '0 0 600 250',
    intro: 'A motor torque Tₘ drives the motor shaft (inertia Iₘ, damping Cₘ) and a small gear a, which meshes with a large gear b on the output shaft (I₀, C₀). With ratio ' + itx('n = \\dfrac{b}{a}') + ' the motor turns n times faster, so its inertia and damping appear n² times larger at the output.',
    params: [P_('Im', 'Motor inertia I<sub>m</sub>', 'kg·m²', 1e-6, 0.01, 5e-6, true), P_('Cm', 'Motor damping C<sub>m</sub>', 'N·m·s', 1e-6, 1e-3, 60e-6, true), P_('Io', 'Load inertia I<sub>o</sub>', 'kg·m²', 0.001, 1, 0.01, true), P_('Co', 'Load damping C<sub>o</sub>', 'N·m·s', 0.001, 1, 0.15, true), P_('n', 'Gear ratio n = b/a', '', 1, 100, 50, true),
      { id: 'out', kind: 'select', label: 'Output', value: 'w', options: [['w', 'Output speed ω₀'], ['th', 'Output angle θ₀']] }],
    amp: { label: 'Motor torque', unit: 'N·m', min: 0.001, max: 1, value: 0.01 },
    hint: 'Default values: Iₘ = 5×10⁻⁶, I₀ = 0.01 kg·m², Cₘ = 60×10⁻⁶, C₀ = 0.15 N·m·s/rad, n = 50.',
    model(v) {
      const Je = v.Io + v.n * v.n * v.Im, Be = v.Co + v.n * v.n * v.Cm;
      const tf = v.out === 'w' ? R.make([v.n], [Je, Be]) : R.make([v.n], [Je, Be, 0]);
      return {
        outs: [{ name: v.out === 'w' ? 'ω₀(t)' : 'θ₀(t)', tf }], ylabel: v.out === 'w' ? 'Output speed (rad/s)' : 'Output angle (rad)', inName: 'Tₘ', ignoreInputY: true,
        extra: { n: v.n, out: v.out },
        eqs: eqCard('Gear relations', [`\\dfrac{N_1}{N_2} = \\dfrac{r_1}{r_2} = \\dfrac{\\tau_1}{\\tau_2} = \\dfrac{\\theta_2}{\\theta_1} = \\dfrac{\\omega_2}{\\omega_1},\\qquad \\theta_m = n\\,\\theta_0`]) +
          eqCard('Equation referred to the output shaft', [`(I_o + n^2I_m)\\,\\ddot{\\theta}_0 + (C_o + n^2C_m)\\,\\dot{\\theta}_0 = n\\,T_m(t)`, `J_{eq} = ${texNum(Je)}\\ \\text{kg·m}^2,\\qquad B_{eq} = ${texNum(Be)}\\ \\text{N·m·s}`]) +
          eqCard('Transfer function', v.out === 'w' ? tfEq('\\Omega_0', 'T_m', tf, '\\dfrac{n}{J_{eq}s + B_{eq}}') : tfEq('\\Theta_0', 'T_m', tf, '\\dfrac{n}{J_{eq}s^2 + B_{eq}s}'), `The motor contributes ${fmt(v.n * v.n * v.Im / Je * 100, 3)} % of the reflected inertia.`),
        mat: `% Motor + reduction gearbox
Im = ${fmtM(v.Im)}; Cm = ${fmtM(v.Cm)};     % motor shaft
Io = ${fmtM(v.Io)}; Co = ${fmtM(v.Co)};     % output shaft
n = ${fmtM(v.n)};                  % gear reduction b/a
Jeq = Io + n^2*Im;  Beq = Co + n^2*Cm;
${v.out === 'w' ? 'G = tf(n, [Jeq Beq])        % Omega_o(s)/Tm(s)' : 'G = tf(n, [Jeq Beq 0])      % Theta_o(s)/Tm(s)'}
`,
      };
    },
    draw(s) {
      const ex = s.extra || { n: 50, out: 'w' };
      if (!s._a) s._a = 0;
      const ang = ex.out === 'th' ? s.n[0] * 3 : (s.t || 0) * 2 * Math.max(0, s.n[0]);
      const n = ex.n, rb = 58, ra = Math.max(10, rb / Math.min(n, 6)), y1 = 95, y2 = y1 + ra + rb + 6;
      let g = DK.line(40, y1, 360, y1) + DK.line(220, y2, 560, y2);
      g += `<rect x="60" y="${y1 - 30}" width="18" height="60" class="ms"/>` + DK.text(69, y1 - 38, 'I<tspan font-size="10" dy="3">m</tspan>', 'tx ital');
      g += `<rect x="130" y="${y1 - 14}" width="30" height="28" class="ms light"/>` + DK.text(145, y1 - 22, 'C<tspan font-size="10" dy="3">m</tspan>', 'tx ital');
      g += DK.gear(300, y1, ra, Math.max(6, Math.round(ra / 4)), -ang * n, 'gr a') + DK.text(300 + ra + 14, y1 - 8, 'a', 'tx ital');
      g += DK.gear(300, y2, rb, Math.max(14, Math.round(rb / 4)), ang + Math.PI / 14, 'gr b') + DK.text(300 + rb + 12, y2 + 4, 'b', 'tx ital');
      g += `<rect x="420" y="${y2 - 30}" width="18" height="60" class="ms"/>` + DK.text(429, y2 + 48, 'I<tspan font-size="10" dy="3">o</tspan>', 'tx ital');
      g += `<rect x="480" y="${y2 - 14}" width="30" height="28" class="ms light"/>` + DK.text(495, y2 + 32, 'C<tspan font-size="10" dy="3">o</tspan>', 'tx ital');
      g += DK.arrow(10, y1 + 28, 46, y1 + 28, 'T<tspan font-size="10" dy="3">m</tspan>', 12, y1 + 48);
      g += DK.text(565, y2 + 22, 'θ<tspan font-size="10" dy="3">0</tspan>', 'tx ital');
      if (!s.thumb) g += DK.text(20, 28, `${ex.out === 'w' ? 'ω₀' : 'θ₀'} = ${fmt(s.y[0], 3)} ${ex.out === 'w' ? 'rad/s' : 'rad'}   n = ${fmt(n, 3)}`, 'txi', 'start');
      return g;
    },
  },
];
labFamily({ id: 'lab-mechanical', title: 'Mechanical', icon: 'spring', types: MECH });

/* ================= ELECTRICAL ================= */
/* ladder network: series Za, shunt Zb, series Zc, shunt Zd (output across Zd) */
function ladderTF(Za, Zb, Zc, Zd) {
  const Zcd = R.add(Zc, Zd);
  const Zp = R.div(R.mul(Zb, Zcd), R.add(Zb, Zcd));
  const v1 = R.div(Zp, R.add(Za, Zp));
  return R.minreal(R.mul(v1, R.div(Zd, Zcd)));
}
const Zr = r => ({ n: [r], d: [1] }), Zl = l => ({ n: [l, 0], d: [1] }), Zc = c => ({ n: [1], d: [c, 0] });
/* circuit drawing kit */
const EK = {
  res(x1, y, x2) { const m = (x1 + x2) / 2; return DK.ln(`M${x1} ${y}H${m - 22}l4 -8l7 16l7 -16l7 16l7 -16l7 16l4 -8H${x2}`); },
  resV(x, y1, y2) { const m = (y1 + y2) / 2; return DK.ln(`M${x} ${y1}V${m - 22}l-8 4l16 7l-16 7l16 7l-16 7l16 7l-8 4V${y2}`); },
  ind(x1, y, x2) { const m = (x1 + x2) / 2; return DK.ln(`M${x1} ${y}H${m - 24}a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H${x2}`); },
  indV(x, y1, y2) { const m = (y1 + y2) / 2; return DK.ln(`M${x} ${y1}V${m - 24}a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12V${y2}`); },
  cap(x1, y, x2) { const m = (x1 + x2) / 2; return DK.ln(`M${x1} ${y}H${m - 5}M${m - 5} ${y - 12}V${y + 12}M${m + 5} ${y - 12}V${y + 12}M${m + 5} ${y}H${x2}`); },
  capV(x, y1, y2) { const m = (y1 + y2) / 2; return DK.ln(`M${x} ${y1}V${m - 5}M${x - 12} ${m - 5}H${x + 12}M${x - 12} ${m + 5}H${x + 12}M${x} ${m + 5}V${y2}`); },
  src(x, y, step) { return `<circle cx="${x}" cy="${y}" r="17" class="ln wh"/>` + (step ? DK.text(x, y - 3, '+', 'txs') + DK.text(x, y + 12, '−', 'txs') : DK.ln(`M${x - 9} ${y}q4.5 -10 9 0t9 0`)); },
  dots(path, phase, amp) { /* moving charge dots along a polyline */
    const segs = []; let tot = 0;
    for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push([path[i - 1], path[i], l]); tot += l; }
    let g = ''; const n = 14;
    for (let k = 0; k < n; k++) {
      let d = ((k / n) * tot + phase) % tot; if (d < 0) d += tot;
      for (const [a, b, l] of segs) { if (d <= l) { g += `<circle cx="${a[0] + (b[0] - a[0]) * d / l}" cy="${a[1] + (b[1] - a[1]) * d / l}" r="3.2" class="chg" opacity="${0.25 + 0.75 * Math.min(1, Math.abs(amp))}"/>`; break; } d -= l; }
    }
    return g;
  },
  vbar(x, y, frac, label) { const f = Math.max(0, Math.min(1, Math.abs(frac))); return `<rect x="${x}" y="${y}" width="12" height="90" class="lnt box"/><rect x="${x}" y="${y + 90 - 90 * f}" width="12" height="${90 * f}" class="vfill"/>` + DK.text(x + 6, y - 6, label, 'txs'); },
};
let ePhase = 0;
const ELEC = [
  {
    id: 'rlc', name: 'Series RLC circuit', ref: 'Examples 1, 2', vb: '0 0 600 240',
    intro: 'Kirchhoff’s voltage law around the loop gives an integro-differential equation in i(t), or a second-order equation in the charge q. In impedances, ' + itx('\\dfrac{V_C(s)}{V(s)} = \\dfrac{\\frac{1}{Cs}}{Ls + R + \\frac{1}{Cs}}') + ': the circuit is the electrical twin of the mass–spring–damper.',
    params: [P_('R', 'Resistance R', 'Ω', 0.1, 1000, 10, true), P_('L', 'Inductance L', 'H', 0.001, 10, 0.1, true), P_('C', 'Capacitance C', 'F', 1e-6, 1, 0.001, true),
      { id: 'out', kind: 'select', label: 'Output voltage across', value: 'c', options: [['c', 'Capacitor, v_C'], ['r', 'Resistor, v_R'], ['l', 'Inductor, v_L']] }],
    amp: { label: 'Source voltage', unit: 'V', min: 0.1, max: 100, value: 10 }, share: false,
    hint: 'Force–voltage analogy: L ↔ m, R ↔ b, 1/C ↔ k, charge q ↔ displacement x.',
    model(v) {
      const den = [v.L * v.C, v.R * v.C, 1];
      const tf = v.out === 'c' ? R.make([1], den) : v.out === 'r' ? R.make([v.R * v.C, 0], den) : R.make([v.L * v.C, 0, 0], den);
      const ti = R.make([v.C, 0], den), so = secondOrderInfo(den);
      const sym = { c: '\\dfrac{\\frac{1}{Cs}}{Ls + R + \\frac{1}{Cs}} = \\dfrac{1}{LCs^2 + RCs + 1}', r: '\\dfrac{R}{Ls + R + \\frac{1}{Cs}} = \\dfrac{RCs}{LCs^2 + RCs + 1}', l: '\\dfrac{Ls}{Ls + R + \\frac{1}{Cs}} = \\dfrac{LCs^2}{LCs^2 + RCs + 1}' }[v.out];
      const on = { c: 'V_C', r: 'V_R', l: 'V_L' }[v.out];
      return {
        outs: [{ name: on.replace('_', '') + ' (V)', tf }, { name: 'i(t) (A)', tf: ti, color: '#e8453c' }], ylabel: 'Voltage (V) / current (A)', unit: ' V', inName: 'v(t) (V)',
        extra: { kind: 'rlc' },
        eqs: eqCard('Kirchhoff’s voltage law', [`L\\dfrac{di(t)}{dt} + Ri(t) + \\dfrac{1}{C}\\int_0^t i(\\tau)\\,d\\tau = v(t)`, `\\text{with } i = \\dfrac{dq}{dt}:\\quad L\\dfrac{d^2q}{dt^2} + R\\dfrac{dq}{dt} + \\dfrac{1}{C}q = v(t)`]) +
          eqCard('Impedances', `Z_R = R,\\qquad Z_L = Ls,\\qquad Z_C = \\dfrac{1}{Cs},\\qquad \\left(Ls + R + \\dfrac{1}{Cs}\\right)I(s) = V(s)`) +
          eqCard('Transfer function', [`\\dfrac{${on}(s)}{V(s)} = ${sym}`, `\\dfrac{${on}(s)}{V(s)} = ${tfTex(tf)}`, `\\dfrac{I(s)}{V(s)} = \\dfrac{Cs}{LCs^2 + RCs + 1} = ${tfTex(ti)}`], so ? `${itx(`\\omega_n = \\dfrac{1}{\\sqrt{LC}} = ${texNum(so.wn)}`)} rad/s, ${itx(`\\zeta = \\dfrac{R}{2}\\sqrt{\\dfrac{C}{L}} = ${texNum(so.z)}`)}: ${so.kind}.` : ''),
        mat: `% Series RLC circuit
R = ${fmtM(v.R)}; L = ${fmtM(v.L)}; C = ${fmtM(v.C)};
G  = tf(${{ c: '1', r: '[R*C 0]', l: '[L*C 0 0]' }[v.out]}, [L*C R*C 1])   % ${on}(s)/V(s)
Gi = tf([C 0], [L*C R*C 1])          % I(s)/V(s)
[wn, zeta] = damp(G)
`,
      };
    },
    draw(s) {
      ePhase += (s.n[1] || 0) * 5;
      const out = s.P.out || 'c';
      let g = DK.ln('M70 60H530V190H70Z') + EK.src(70, 125, true);
      g += `<rect x="130" y="50" width="120" height="20" class="bgfill"/><rect x="290" y="50" width="120" height="20" class="bgfill"/><rect x="520" y="95" width="20" height="60" class="bgfill"/>`;
      g += EK.ind(130, 60, 250) + EK.res(290, 60, 410) + EK.capV(530, 95, 155);
      g += DK.text(190, 40, 'L', 'tx ital') + DK.text(350, 40, 'R', 'tx ital') + DK.text(555, 130, 'C', 'tx ital', 'start');
      if (!s.thumb) g += EK.dots([[70, 108], [70, 60], [530, 60], [530, 190], [70, 190], [70, 142]], ePhase, s.n[1]);
      g += DK.text(30, 130, 'v(t)', 'tx ital');
      const xb = { c: 460, r: 344, l: 184 }[out];
      if (!s.thumb) g += EK.vbar(out === 'c' ? 470 : xb, 90, s.n[0], 'v<tspan font-size="10" dy="3">' + out.toUpperCase() + '</tspan>');
      g += DK.arrow(300, 170, 250, 170, '', 0, 0, 'lnt arr') + DK.text(275, 160, 'i(t)', 'tx ital');
      if (!s.thumb) g += DK.text(20, 228, `v_${out.toUpperCase()} = ${fmt(s.y[0], 3)} V   i = ${fmt(s.y[1], 3)} A`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'rc', name: 'RC low-pass filter', ref: 'First order', vb: '0 0 600 240',
    intro: 'A resistor feeding a capacitor: the capacitor voltage rises exponentially toward the source voltage with time constant τ = RC. It is the electrical version of a single liquid tank or a heated room.',
    params: [P_('R', 'Resistance R', 'Ω', 1, 1e5, 1000, true), P_('C', 'Capacitance C', 'F', 1e-7, 0.01, 1e-4, true)],
    amp: { label: 'Source voltage', unit: 'V', min: 0.1, max: 100, value: 10 }, share: false,
    model(v) {
      const tf = R.make([1], [v.R * v.C, 1]), ti = R.make([v.C, 0], [v.R * v.C, 1]);
      return {
        outs: [{ name: 'vC (V)', tf }, { name: 'i(t) (A)', tf: ti, color: '#e8453c' }], ylabel: 'Voltage (V) / current (A)', unit: ' V', inName: 'v(t) (V)',
        eqs: eqCard('Kirchhoff’s voltage law', `Ri(t) + \\dfrac{1}{C}\\int i\\,dt = v(t),\\qquad i = C\\dfrac{dv_C}{dt} \\;\\Rightarrow\\; RC\\dfrac{dv_C}{dt} + v_C = v`) +
          eqCard('Transfer function', [tfEq('V_C', 'V', tf, '\\dfrac{\\frac{1}{Cs}}{R + \\frac{1}{Cs}} = \\dfrac{1}{RCs + 1}'), `\\tau = RC = ${texNum(v.R * v.C)}\\ \\text{s}`]),
        mat: `% RC circuit
R = ${fmtM(v.R)}; C = ${fmtM(v.C)};
G  = tf(1, [R*C 1])        % Vc(s)/V(s)
Gi = tf([C 0], [R*C 1])    % I(s)/V(s)
tau = R*C
`,
      };
    },
    draw(s) {
      ePhase += (s.n[1] || 0) * 5;
      let g = DK.ln('M70 60H500V190H70Z') + EK.src(70, 125, true) + `<rect x="200" y="50" width="130" height="20" class="bgfill"/><rect x="490" y="95" width="20" height="60" class="bgfill"/>`;
      g += EK.res(200, 60, 330) + EK.capV(500, 95, 155) + DK.text(265, 40, 'R', 'tx ital') + DK.text(522, 130, 'C', 'tx ital', 'start');
      if (!s.thumb) g += EK.dots([[70, 108], [70, 60], [500, 60], [500, 190], [70, 190], [70, 142]], ePhase, s.n[1]) + EK.vbar(440, 90, s.n[0], 'v<tspan font-size="10" dy="3">C</tspan>') + DK.text(20, 228, `v_C = ${fmt(s.y[0], 3)} V   i = ${fmt(s.y[1], 3)} A`, 'txi', 'start');
      return g + DK.text(30, 130, 'v(t)', 'tx ital');
    },
  },
  {
    id: 'cr', name: 'CR high-pass filter', ref: 'Differentiator', vb: '0 0 600 240',
    intro: 'Swap the parts and take the output across the resistor: a sudden step passes straight through, then decays as the capacitor charges. The transfer function ' + itx('\\dfrac{RCs}{RCs + 1}') + ' has a zero at the origin, like the hydraulic dashpot.',
    params: [P_('R', 'Resistance R', 'Ω', 1, 1e5, 1000, true), P_('C', 'Capacitance C', 'F', 1e-7, 0.01, 1e-4, true)],
    amp: { label: 'Source voltage', unit: 'V', min: 0.1, max: 100, value: 10 },
    model(v) {
      const tf = R.make([v.R * v.C, 0], [v.R * v.C, 1]);
      return {
        outs: [{ name: 'vR (V)', tf }], ylabel: 'Voltage (V)', unit: ' V', inName: 'v(t)',
        eqs: eqCard('Transfer function', [tfEq('V_R', 'V', tf, '\\dfrac{R}{R + \\frac{1}{Cs}} = \\dfrac{RCs}{RCs + 1}')], `Zero at s = 0, pole at ${itx(`s = -\\dfrac{1}{RC} = ${texNum(-1 / (v.R * v.C))}`)}.`),
        mat: `% CR (high-pass) circuit
R = ${fmtM(v.R)}; C = ${fmtM(v.C)};
G = tf([R*C 0], [R*C 1])   % V_R(s)/V(s)
`,
      };
    },
    draw(s) {
      ePhase += (s.n[0] || 0) * 5;
      let g = DK.ln('M70 60H500V190H70Z') + EK.src(70, 125, true) + `<rect x="200" y="45" width="130" height="30" class="bgfill"/><rect x="490" y="95" width="20" height="60" class="bgfill"/>`;
      g += EK.cap(200, 60, 330) + EK.resV(500, 95, 155) + DK.text(265, 38, 'C', 'tx ital') + DK.text(522, 130, 'R', 'tx ital', 'start');
      if (!s.thumb) g += EK.dots([[70, 108], [70, 60], [500, 60], [500, 190], [70, 190], [70, 142]], ePhase, s.n[0]) + EK.vbar(440, 90, s.n[0], 'v<tspan font-size="10" dy="3">R</tspan>') + DK.text(20, 228, `v_R = ${fmt(s.y[0], 3)} V`, 'txi', 'start');
      return g + DK.text(30, 130, 'v(t)', 'tx ital');
    },
  },
  {
    id: 'rl', name: 'RL circuit', ref: 'First order', vb: '0 0 600 240',
    intro: 'An inductor resists changes in current, so after a voltage step the current builds up exponentially with time constant ' + itx('\\tau = \\dfrac{L}{R}') + '.',
    params: [P_('R', 'Resistance R', 'Ω', 0.1, 1000, 10, true), P_('L', 'Inductance L', 'H', 0.001, 10, 0.5, true)],
    amp: { label: 'Source voltage', unit: 'V', min: 0.1, max: 100, value: 10 }, share: false,
    model(v) {
      const ti = R.make([1], [v.L, v.R]), tf = R.make([v.R], [v.L, v.R]);
      return {
        outs: [{ name: 'vR (V)', tf }, { name: 'i(t) (A)', tf: ti, color: '#e8453c' }], ylabel: 'Voltage (V) / current (A)', unit: ' V', inName: 'v(t) (V)',
        eqs: eqCard('Kirchhoff’s voltage law', `L\\dfrac{di}{dt} + Ri = v(t)`) +
          eqCard('Transfer functions', [tfEq('I', 'V', ti, '\\dfrac{1}{Ls + R}'), tfEq('V_R', 'V', tf, '\\dfrac{R}{Ls + R}')], `Time constant ${itx(`\\tau = \\dfrac{L}{R} = ${texNum(v.L / v.R)}\\ \\text{s}`)}.`),
        mat: `% RL circuit
R = ${fmtM(v.R)}; L = ${fmtM(v.L)};
Gi = tf(1, [L R])          % I(s)/V(s)
G  = tf(R, [L R])          % V_R(s)/V(s)
tau = L/R
`,
      };
    },
    draw(s) {
      ePhase += (s.n[1] || 0) * 5;
      let g = DK.ln('M70 60H500V190H70Z') + EK.src(70, 125, true) + `<rect x="200" y="50" width="130" height="20" class="bgfill"/><rect x="490" y="95" width="20" height="60" class="bgfill"/>`;
      g += EK.ind(200, 60, 330) + EK.resV(500, 95, 155) + DK.text(265, 40, 'L', 'tx ital') + DK.text(522, 130, 'R', 'tx ital', 'start');
      if (!s.thumb) g += EK.dots([[70, 108], [70, 60], [500, 60], [500, 190], [70, 190], [70, 142]], ePhase, s.n[1]) + EK.vbar(440, 90, s.n[0], 'v<tspan font-size="10" dy="3">R</tspan>') + DK.text(20, 228, `v_R = ${fmt(s.y[0], 3)} V   i = ${fmt(s.y[1], 3)} A`, 'txi', 'start');
      return g + DK.text(30, 130, 'v(t)', 'tx ital');
    },
  },
  {
    id: 'ladder', name: 'Two-stage RC ladder network', ref: 'Loading effect', vb: '0 0 600 240',
    intro: 'Two RC sections in a row. Because the second section draws current from the first, the result is not the product of two separate RC lags: the loading adds the extra R₁C₂ term. Compare with the non-interacting and interacting tanks.',
    params: [P_('R1', 'Resistance R₁', 'Ω', 10, 1e5, 1000, true), P_('C1', 'Capacitance C₁', 'F', 1e-7, 0.01, 1e-4, true), P_('R2', 'Resistance R₂', 'Ω', 10, 1e5, 1000, true), P_('C2', 'Capacitance C₂', 'F', 1e-7, 0.01, 1e-4, true)],
    amp: { label: 'Source voltage', unit: 'V', min: 0.1, max: 100, value: 10 },
    model(v) {
      const tf = ladderTF(Zr(v.R1), Zc(v.C1), Zr(v.R2), Zc(v.C2));
      const tf1 = R.minreal(R.div({ n: [v.R2 * v.C2, 1], d: [1] }, { n: tf.d.map(x => x / tf.d[tf.d.length - 1]), d: [1] }));
      return {
        outs: [{ name: 'v₂ output (V)', tf }, { name: 'v₁ middle (V)', tf: R.minreal(R.mul(tf, { n: [v.R2 * v.C2, 1], d: [1] })) }], ylabel: 'Voltage (V)', unit: ' V', inName: 'vᵢ(t)',
        eqs: eqCard('Transfer function', [`\\dfrac{V_2(s)}{V_i(s)} = \\dfrac{1}{R_1C_1R_2C_2s^2 + (R_1C_1 + R_2C_2 + R_1C_2)s + 1}`, tfEq('V_2', 'V_i', tf)], 'The R₁C₂ term is the loading of the first stage by the second.'),
        mat: `% Two-stage RC ladder (loading effect)
R1 = ${fmtM(v.R1)}; C1 = ${fmtM(v.C1)}; R2 = ${fmtM(v.R2)}; C2 = ${fmtM(v.C2)};
G = tf(1, [R1*C1*R2*C2, R1*C1 + R2*C2 + R1*C2, 1])   % V2(s)/Vi(s)
% compare with two isolated stages (no loading)
G_iso = tf(1, [R1*C1 1])*tf(1, [R2*C2 1]);
`, matExtra: '\nhold on; step(' + fmtM(1) + '*G_iso, t); legend(\'ladder\', \'isolated\')',
      };
    },
    draw(s) {
      let g = DK.ln('M70 60H530M70 190H530M70 60V108M70 142V190') + EK.src(70, 125, true);
      g += `<rect x="120" y="50" width="110" height="20" class="bgfill"/><rect x="330" y="50" width="110" height="20" class="bgfill"/>`;
      g += EK.res(120, 60, 230) + EK.capV(280, 60, 190) + EK.res(330, 60, 440) + EK.capV(490, 60, 190);
      g += DK.text(175, 40, 'R₁', 'tx ital') + DK.text(300, 130, 'C₁', 'tx ital', 'start') + DK.text(385, 40, 'R₂', 'tx ital') + DK.text(510, 130, 'C₂', 'tx ital', 'start');
      if (!s.thumb) g += EK.vbar(250, 80, s.n[1], 'v₁') + EK.vbar(555, 80, s.n[0], 'v₂') + DK.text(20, 228, `v₁ = ${fmt(s.y[1], 3)} V   v₂ = ${fmt(s.y[0], 3)} V`, 'txi', 'start');
      return g + DK.text(30, 130, 'vᵢ', 'tx ital');
    },
  },
  {
    id: 'lead', name: 'Lead compensator network', ref: 'Problem C', vb: '0 0 600 240',
    intro: 'R₁ in parallel with C in the series branch, R₂ across the output. The capacitor lets fast changes bypass R₁, so the network passes a jump at once and then settles to the divider ratio ' + itx('\\dfrac{R_2}{R_1 + R_2}') + '.',
    params: [P_('R1', 'Resistance R₁', 'Ω', 10, 1e5, 10000, true), P_('R2', 'Resistance R₂', 'Ω', 10, 1e5, 1000, true), P_('C', 'Capacitance C', 'F', 1e-7, 0.01, 1e-4, true)],
    amp: { label: 'Input voltage', unit: 'V', min: 0.1, max: 100, value: 10 },
    model(v) {
      const Z1 = R.div(R.mul(Zr(v.R1), Zc(v.C)), R.add(Zr(v.R1), Zc(v.C)));
      const tf = R.minreal(R.div(Zr(v.R2), R.add(Z1, Zr(v.R2))));
      return {
        outs: [{ name: 'eₒ (V)', tf }], ylabel: 'Voltage (V)', unit: ' V', inName: 'eᵢ(t)',
        eqs: eqCard('Impedances', [`Z_1 = \\dfrac{R_1\\cdot\\frac{1}{Cs}}{R_1 + \\frac{1}{Cs}} = \\dfrac{R_1}{R_1Cs + 1},\\qquad Z_2 = R_2`]) +
          eqCard('Transfer function', [`\\dfrac{E_o(s)}{E_i(s)} = \\dfrac{Z_2}{Z_1 + Z_2} = \\dfrac{R_2(R_1Cs + 1)}{R_1R_2Cs + R_1 + R_2}`, tfEq('E_o', 'E_i', tf)], `Zero at ${itx(`-\\dfrac{1}{R_1C}`)}, pole at ${itx(`-\\dfrac{R_1 + R_2}{R_1R_2C}`)}: the zero is closer to the origin, which is what makes it a lead network.`),
        mat: `% Lead network
R1 = ${fmtM(v.R1)}; R2 = ${fmtM(v.R2)}; C = ${fmtM(v.C)};
G = tf(R2*[R1*C 1], [R1*R2*C, R1 + R2])   % Eo(s)/Ei(s)
`,
      };
    },
    draw(s) {
      let g = DK.ln('M70 60H170M330 60H530M70 190H530M70 60V108M70 142V190M170 30V90M330 30V90') + EK.src(70, 125, true);
      g += EK.res(170, 30, 330) + EK.cap(170, 90, 330) + EK.resV(460, 60, 190);
      g += DK.text(250, 18, 'R₁', 'tx ital') + DK.text(250, 120, 'C', 'tx ital') + DK.text(480, 130, 'R₂', 'tx ital', 'start');
      if (!s.thumb) g += EK.vbar(540, 80, s.n[0], 'eₒ') + DK.text(20, 228, `eₒ = ${fmt(s.y[0], 3)} V`, 'txi', 'start');
      return g + DK.text(30, 130, 'eᵢ', 'tx ital');
    },
  },
  {
    id: 'probB', name: 'CL–RC ladder network', ref: 'Problem B', vb: '0 0 600 240',
    intro: 'A series capacitor C₁, an inductor L to ground, then a series resistor R into the output capacitor C₂. Each element is an impedance, and the ladder is solved by voltage division twice.',
    params: [P_('C1', 'Capacitance C₁', 'F', 1e-6, 0.1, 0.01, true), P_('L', 'Inductance L', 'H', 0.01, 10, 1, true), P_('R', 'Resistance R', 'Ω', 1, 1e4, 100, true), P_('C2', 'Capacitance C₂', 'F', 1e-6, 0.1, 0.001, true)],
    amp: { label: 'Input voltage', unit: 'V', min: 0.1, max: 100, value: 10 },
    model(v) {
      const tf = ladderTF(Zc(v.C1), Zl(v.L), Zr(v.R), Zc(v.C2));
      return {
        outs: [{ name: 'v_C2 (V)', tf }], ylabel: 'Voltage (V)', unit: ' V', inName: 'vᵢ(t)',
        eqs: eqCard('Voltage division', [`Z_{p} = Ls \\,\\|\\, \\left(R + \\dfrac{1}{C_2s}\\right),\\qquad \\dfrac{V_{C_2}}{V_i} = \\dfrac{Z_p}{\\frac{1}{C_1s} + Z_p}\\cdot\\dfrac{\\frac{1}{C_2s}}{R + \\frac{1}{C_2s}}`, tfEq('V_{C_2}', 'V_i', tf)]),
        mat: `% C-L-R-C network
C1 = ${fmtM(v.C1)}; L = ${fmtM(v.L)}; R = ${fmtM(v.R)}; C2 = ${fmtM(v.C2)};
s = tf('s');
Z1 = 1/(C1*s); Z2 = L*s; Z3 = R; Z4 = 1/(C2*s);
Zp = Z2*(Z3 + Z4)/(Z2 + Z3 + Z4);
G = minreal(Zp/(Z1 + Zp) * Z4/(Z3 + Z4))   % Vc2(s)/Vi(s)
`,
      };
    },
    draw(s) {
      let g = DK.ln('M70 60H530M70 190H530M70 60V108M70 142V190') + EK.src(70, 125, true);
      g += `<rect x="130" y="45" width="100" height="30" class="bgfill"/><rect x="340" y="50" width="110" height="20" class="bgfill"/>`;
      g += EK.cap(130, 60, 230) + EK.indV(290, 60, 190) + EK.res(340, 60, 450) + EK.capV(500, 60, 190);
      g += DK.text(180, 38, 'C₁', 'tx ital') + DK.text(305, 130, 'L', 'tx ital', 'start') + DK.text(395, 40, 'R', 'tx ital') + DK.text(518, 130, 'C₂', 'tx ital', 'start');
      if (!s.thumb) g += EK.vbar(560, 80, s.n[0], 'v<tspan font-size="10" dy="3">C2</tspan>') + DK.text(20, 228, `v_C2 = ${fmt(s.y[0], 3)} V`, 'txi', 'start');
      return g + DK.text(30, 130, 'vᵢ', 'tx ital');
    },
  },
];
labFamily({ id: 'lab-electrical', title: 'Electrical', icon: 'bolt', types: ELEC });

/* ================= LIQUID LEVEL ================= */
const LIQ = [
  {
    id: 'single', name: 'Single-tank system', ref: 'Example 1', vb: '0 0 600 250',
    intro: 'A control valve lets in Q̄ + qᵢ; the tank (capacitance C, its cross-section area) stores the difference; the load valve (resistance R) lets out ' + itx('\\bar{Q} + q_o = \\dfrac{h}{R}') + '. Changes about the steady state give a first-order system with time constant RC.',
    params: [P_('C', 'Capacitance C (area)', 'm²', 0.1, 10, 2, true), P_('R', 'Load valve resistance R', 's/m²', 1, 500, 50, true)],
    amp: { label: 'Inflow change qᵢ', unit: 'm³/s', min: 0.001, max: 0.1, value: 0.02 }, inputs: [['step', 'Step'], ['impulse', 'Impulse'], ['ramp', 'Ramp']],
    model(v) {
      const gh = R.make([v.R], [v.R * v.C, 1]), gq = R.make([1], [v.R * v.C, 1]);
      return {
        outs: [{ name: 'h(t) head (m)', tf: gh }],
        ylabel: 'Head h (m)', unit: ' m', inName: 'qᵢ (m³/s)', ignoreInputY: true,
        eqs: eqCard('Resistance and capacitance', [`R = \\dfrac{dh}{dq},\\qquad C = \\dfrac{dV}{dh}`, `C\\dfrac{dh}{dt} = q_i - q_o,\\qquad q_o = \\dfrac{h}{R}\\;\\Rightarrow\\; RC\\dfrac{dh}{dt} + h = Rq_i`]) +
          eqCard('Transfer functions', [tfEq('H', 'Q_i', gh, '\\dfrac{R}{RCs + 1}'), tfEq('Q_o', 'Q_i', gq, '\\dfrac{1}{RCs + 1}')], `Time constant ${itx(`\\tau = RC = ${texNum(v.R * v.C)}\\ \\text{s}`)}.`),
        mat: `% Single tank
C = ${fmtM(v.C)}; R = ${fmtM(v.R)};
G  = tf(R, [R*C 1])      % H(s)/Qi(s)
Gq = tf(1, [R*C 1])      % Qo(s)/Qi(s)
tau = R*C
`,
      };
    },
    draw(s) {
      const h = 0.5 + 0.45 * s.n[0];
      let g = DK.ln('M20 40H150V58') + DK.valve(90, 40) + DK.text(90, 22, 'control valve', 'txs') + DK.text(22, 62, 'Q̄ + qᵢ', 'tx ital', 'start');
      if (!s.thumb && s.u > 0) g += `<rect x="146" y="58" width="8" height="${200 - 150 * h - 58}" class="stream"/>`;
      g += DK.tank(120, 50, 200, 150, h, '');
      g += DK.ln('M320 190H520') + DK.valve(430, 190) + DK.text(430, 172, 'load valve', 'txs') + DK.text(430, 218, 'R', 'tx ital') + DK.text(520, 182, 'Q̄ + q₀', 'tx ital', 'end');
      g += DK.arrow(100, 200, 100, 200 - 150 * h, '', 0, 0, 'lnt arr') + DK.text(90, 200 - 75 * h, 'H̄ + h', 'tx ital', 'end');
      g += DK.text(220, 236, 'capacitance C', 'txs');
      if (!s.thumb) g += DK.text(360, 80, `h = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'noninter', name: 'Non-interacting two-tank system', ref: 'Example 3', vb: '0 0 600 250',
    intro: 'Tank 1 drains through R₁ freely into tank 2, so tank 2’s level does not affect tank 1. The transfer function ' + itx('\\dfrac{H_2(s)}{Q(s)}') + ' is simply the product of two first-order lags.',
    params: [P_('C1', 'Tank 1 area C₁', 'm²', 0.1, 10, 2, true), P_('R1', 'Valve R₁', 's/m²', 1, 500, 50, true), P_('C2', 'Tank 2 area C₂', 'm²', 0.1, 10, 1, true), P_('R2', 'Valve R₂', 's/m²', 1, 500, 50, true)],
    amp: { label: 'Inflow change q', unit: 'm³/s', min: 0.001, max: 0.1, value: 0.02 },
    model(v) {
      const g1 = R.make([v.R1], [v.R1 * v.C1, 1]), g2 = R.make([v.R2], P.mul([v.R1 * v.C1, 1], [v.R2 * v.C2, 1]));
      return {
        outs: [{ name: 'h₁ (m)', tf: g1 }, { name: 'h₂ (m)', tf: g2 }], ylabel: 'Head (m)', unit: ' m', showInput: false,
        eqs: eqCard('Mass balances', [`C_1\\dfrac{dh_1}{dt} = q - q_1,\\quad q_1 = \\dfrac{h_1}{R_1}`, `C_2\\dfrac{dh_2}{dt} = q_1 - q_2,\\quad q_2 = \\dfrac{h_2}{R_2}`]) +
          eqCard('Transfer functions', [tfEq('H_1', 'Q', g1, '\\dfrac{R_1}{R_1C_1s + 1}'), tfEq('H_2', 'Q', g2, '\\dfrac{R_2}{(R_1C_1s + 1)(R_2C_2s + 1)}')]) +
          ssCard([[-1 / (v.R1 * v.C1), 0], [1 / (v.R1 * v.C2), -1 / (v.R2 * v.C2)]], [[1 / v.C1], [0]], [[1, 0], [0, 1]], 'States and outputs: h₁, h₂.', 'q'),
        mat: `% Two non-interacting tanks
C1 = ${fmtM(v.C1)}; R1 = ${fmtM(v.R1)}; C2 = ${fmtM(v.C2)}; R2 = ${fmtM(v.R2)};
A = [-1/(R1*C1) 0; 1/(R1*C2) -1/(R2*C2)];
B = [1/C1; 0];
C = eye(2); D = [0; 0];
sys = ss(A, B, C, D);
G = tf(sys)              % H1/Q and H2/Q
`, matSys: 'sys',
      };
    },
    draw(s) {
      const h1 = 0.4 + 0.5 * s.n[0], h2 = 0.4 + 0.5 * s.n[1];
      let g = DK.ln('M20 30H110V44') + DK.valve(60, 30) + DK.text(26, 22, 'Q̄ + q', 'tx ital', 'start');
      g += DK.tank(60, 40, 150, 120, h1, 'tank 1') + DK.ln('M210 150H300V160') + DK.valve(255, 150) + DK.text(255, 136, 'R₁', 'tx ital');
      if (!s.thumb) g += `<rect x="296" y="160" width="8" height="${230 - 70 * h2 - 160}" class="stream"/>`;
      g += DK.tank(280, 140, 150, 90, h2, '') + DK.text(355, 132, 'tank 2', 'txs') + DK.ln('M430 222H560') + DK.valve(495, 222) + DK.text(495, 208, 'R₂', 'tx ital');
      g += DK.text(135, 178, 'C₁', 'tx ital') + DK.text(355, 248, 'C₂', 'tx ital');
      if (!s.thumb) g += DK.text(440, 60, `h₁ = ${fmt(s.y[0], 3)} m`, 'txi', 'start') + DK.text(440, 84, `h₂ = ${fmt(s.y[1], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'inter', name: 'Interacting two-tank system', ref: 'Example 2', vb: '0 0 600 250',
    intro: 'Here the tanks are joined at the bottom, so the flow between them depends on h₁ − h₂: each tank loads the other. The denominator gains an extra R₂C₁ term compared with the non-interacting pair.',
    params: [P_('C1', 'Tank 1 area C₁', 'm²', 0.1, 10, 2, true), P_('R1', 'Valve R₁', 's/m²', 1, 500, 50, true), P_('C2', 'Tank 2 area C₂', 'm²', 0.1, 10, 1, true), P_('R2', 'Valve R₂', 's/m²', 1, 500, 50, true)],
    amp: { label: 'Inflow change q', unit: 'm³/s', min: 0.001, max: 0.1, value: 0.02 },
    model(v) {
      const den = [v.R1 * v.C1 * v.R2 * v.C2, v.R1 * v.C1 + v.R2 * v.C2 + v.R2 * v.C1, 1];
      const gq2 = R.make([1], den), g2 = R.make([v.R2], den), g1 = R.make([v.R1 * v.R2 * v.C2, v.R1 + v.R2], den);
      return {
        outs: [{ name: 'h₁ (m)', tf: g1 }, { name: 'h₂ (m)', tf: g2 }], ylabel: 'Head (m)', unit: ' m', showInput: false,
        eqs: eqCard('Mass balances', [`C_1\\dfrac{dh_1}{dt} = q - q_1,\\quad q_1 = \\dfrac{h_1 - h_2}{R_1}`, `C_2\\dfrac{dh_2}{dt} = q_1 - q_2,\\quad q_2 = \\dfrac{h_2}{R_2}`]) +
          eqCard('Transfer functions', [`\\dfrac{Q_2(s)}{Q(s)} = \\dfrac{1}{R_1C_1R_2C_2s^2 + (R_1C_1 + R_2C_2 + R_2C_1)s + 1} = ${tfTex(gq2)}`, tfEq('H_2', 'Q', g2), tfEq('H_1', 'Q', g1)]) +
          ssCard([[-1 / (v.R1 * v.C1), 1 / (v.R1 * v.C1)], [1 / (v.R1 * v.C2), -(1 / v.R1 + 1 / v.R2) / v.C2]], [[1 / v.C1], [0]], [[1, 0], [0, 1]], 'States and outputs: h₁, h₂.', 'q'),
        mat: `% Two interacting tanks
C1 = ${fmtM(v.C1)}; R1 = ${fmtM(v.R1)}; C2 = ${fmtM(v.C2)}; R2 = ${fmtM(v.R2)};
G = tf(1, [R1*C1*R2*C2, R1*C1 + R2*C2 + R2*C1, 1])   % Q2(s)/Q(s)
A = [-1/(R1*C1) 1/(R1*C1); 1/(R1*C2) -(1/R1 + 1/R2)/C2];
B = [1/C1; 0]; C = eye(2); D = [0; 0];
sys = ss(A, B, C, D);                % outputs h1, h2
`, matSys: 'sys',
      };
    },
    draw(s) {
      const h1 = 0.4 + 0.5 * s.n[0], h2 = 0.4 + 0.5 * s.n[1];
      let g = DK.ln('M20 30H110V44') + DK.valve(60, 30) + DK.text(26, 22, 'Q̄ + q', 'tx ital', 'start');
      g += DK.tank(60, 50, 150, 150, h1, 'tank 1') + DK.tank(310, 50, 150, 150, h2, 'tank 2');
      g += DK.ln('M210 190H310') + DK.valve(260, 190) + DK.text(260, 176, 'R₁', 'tx ital') + DK.text(260, 220, 'Q̄ + q₁', 'tx ital');
      g += DK.ln('M460 190H580') + DK.valve(520, 190) + DK.text(520, 176, 'R₂', 'tx ital') + DK.text(560, 220, 'Q̄ + q₂', 'tx ital');
      g += DK.text(135, 240, 'C₁', 'tx ital') + DK.text(385, 240, 'C₂', 'tx ital');
      if (!s.thumb) g += DK.text(135, 76, `h₁ = ${fmt(s.y[0], 3)} m`, 'txi', 'middle') + DK.text(385, 76, `h₂ = ${fmt(s.y[1], 3)} m`, 'txi', 'middle');
      return g;
    },
  },
  {
    id: 'pump', name: 'Pump-fed tank', ref: 'Example 5 (pump)', vb: '0 0 600 250',
    intro: 'A pump holds a head hₚ at the inlet; liquid flows in through R₁ and out through R₂. Both valves depend on the tank level, so the gain is less than one and the time constant is set by C and both resistances.',
    params: [P_('C', 'Tank area C', 'm²', 0.1, 10, 1, true), P_('R1', 'Inlet valve R₁', 's/m²', 1, 500, 40, true), P_('R2', 'Outlet valve R₂', 's/m²', 1, 500, 60, true)],
    amp: { label: 'Pump head change hₚ', unit: 'm', min: 0.01, max: 5, value: 1 },
    model(v) {
      const tf = R.make([1], [v.C * v.R1, 1 + v.R1 / v.R2]);
      return {
        outs: [{ name: 'h(t) (m)', tf }], ylabel: 'Head (m)', unit: ' m', inName: 'hₚ (m)',
        eqs: eqCard('Mass balance', [`C\\dfrac{dh}{dt} = q_1 - q_2,\\qquad q_1 = \\dfrac{h_p - h}{R_1},\\qquad q_2 = \\dfrac{h}{R_2}`, `\\left[Cs + \\dfrac{1}{R_1} + \\dfrac{1}{R_2}\\right]H(s) = \\dfrac{H_p(s)}{R_1}`]) +
          eqCard('Transfer function', [tfEq('H', 'H_p', tf, '\\dfrac{1}{CR_1s + 1 + \\frac{R_1}{R_2}}')], `Steady gain ${itx(`\\dfrac{R_2}{R_1 + R_2} = ${texNum(v.R2 / (v.R1 + v.R2))}`)}.`),
        mat: `% Tank fed by a pump
C = ${fmtM(v.C)}; R1 = ${fmtM(v.R1)}; R2 = ${fmtM(v.R2)};
G = tf(1, [C*R1, 1 + R1/R2])     % H(s)/Hp(s)
dcgain(G)                        % = R2/(R1 + R2)
`,
      };
    },
    draw(s) {
      const h = 0.35 + 0.5 * s.n[0];
      let g = `<circle cx="70" cy="190" r="24" class="ln wh"/>` + DK.ln(`M70 190L${70 + 14 * Math.cos(s.t * 8)} ${190 + 14 * Math.sin(s.t * 8)}`) + DK.text(70, 150, 'pump p', 'txs');
      g += DK.ln('M94 190H250') + DK.valve(170, 190) + DK.text(170, 176, 'R₁', 'tx ital') + DK.text(170, 218, 'q₁ →', 'tx ital');
      g += DK.tank(250, 50, 160, 150, h, '') + DK.ln('M410 190H560') + DK.valve(485, 190) + DK.text(485, 176, 'R₂', 'tx ital') + DK.text(485, 218, 'q₂ →', 'tx ital');
      g += DK.text(330, 236, 'C', 'tx ital') + DK.arrow(430, 200, 430, 200 - 150 * h, '', 0, 0, 'lnt arr') + DK.text(440, 200 - 75 * h, 'H + h', 'tx ital', 'start');
      if (!s.thumb) g += DK.text(20, 30, `hₚ = ${fmt(s.u, 3)} m   h = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'pctrl', name: 'Proportional level control', ref: 'Example 4', vb: '0 0 600 260',
    intro: 'A proportional controller measures the level of tank 2 and adjusts the inlet valve of tank 1. A disturbance inflow q_d enters tank 2. The controller fights the disturbance but, being proportional, always leaves an offset.',
    params: [P_('C1', 'Tank 1 area C₁', 'm²', 0.1, 10, 1, true), P_('R1', 'Valve R₁', 's/m²', 1, 500, 50, true), P_('C2', 'Tank 2 area C₂', 'm²', 0.1, 10, 1, true), P_('R2', 'Valve R₂', 's/m²', 1, 500, 50, true), P_('Kp', 'Controller gain K<sub>p</sub>', 'm²/s', 0, 0.5, 0.05)],
    amp: { label: 'Disturbance q_d', unit: 'm³/s', min: 0.001, max: 0.1, value: 0.01 }, inputs: [['step', 'Step'], ['impulse', 'Impulse']],
    model(v) {
      const G1 = R.make([1], [v.R1 * v.C1, 1]), G2 = R.make([v.R2], [v.R2 * v.C2, 1]);
      const T = R.feedback(G2, R.mul({ n: [v.Kp], d: [1] }, G1));
      const Tq = R.minreal(R.mul(R.mul({ n: [-v.Kp], d: [1] }, G1), T));
      return {
        outs: [{ name: 'h₂ with control', tf: T }, { name: 'h₂ without control', tf: G2, color: '#9aa9c0' }], ylabel: 'Head change (m)', unit: ' m', showInput: false,
        mets: metrics([['Offset with control', fmt(v.R2 / (1 + v.Kp * v.R2) * num('amp'), 3) + ' m'], ['Without control', fmt(v.R2 * num('amp'), 3) + ' m'], ['Reduction', fmt(1 + v.Kp * v.R2, 3) + '×']]),
        eqs: eqCard('Block diagram relations', [`Q(s) = -K_pH_2(s),\\qquad Q_1(s) = \\dfrac{Q(s)}{R_1C_1s + 1},\\qquad H_2(s) = \\dfrac{R_2}{R_2C_2s + 1}\\big(Q_1(s) + Q_d(s)\\big)`]) +
          eqCard('Disturbance transfer function', [`\\dfrac{H_2(s)}{Q_d(s)} = \\dfrac{\\frac{R_2}{R_2C_2s + 1}}{1 + \\frac{K_pR_2}{(R_1C_1s + 1)(R_2C_2s + 1)}} = ${tfTex(T)}`], `Steady offset ${itx(`h_2(\\infty) = \\dfrac{R_2}{1 + K_pR_2}\\,q_d`)}: higher K<sub>p</sub> makes it smaller but never zero.`),
        mat: `% Proportional level control with a disturbance
C1 = ${fmtM(v.C1)}; R1 = ${fmtM(v.R1)}; C2 = ${fmtM(v.C2)}; R2 = ${fmtM(v.R2)}; Kp = ${fmtM(v.Kp)};
G1 = tf(1, [R1*C1 1]);           % valve flow into tank 2 per controller flow
G2 = tf(R2, [R2*C2 1]);          % tank 2 head per inflow
T = feedback(G2, Kp*G1)          % H2(s)/Qd(s)
offset = R2/(1 + Kp*R2)          % per unit disturbance
`, matSys: 'T',
      };
    },
    draw(s) {
      const h1 = 0.45 - 0.25 * s.n[0] * (s.P.Kp > 0 ? 1 : 0), h2 = 0.45 + 0.4 * s.n[0];
      let g = DK.ln('M20 40H120V54') + DK.valve(70, 40, 9, true) + DK.text(28, 30, 'Q̄ + q', 'tx ital', 'start');
      g += DK.tank(60, 50, 140, 120, h1, '') + DK.text(130, 188, 'C₁', 'tx ital');
      g += DK.ln('M200 160H300V170') + DK.valve(250, 160) + DK.text(250, 146, 'R₁', 'tx ital');
      g += DK.tank(280, 150, 150, 80, h2, '') + DK.text(355, 252, 'C₂', 'tx ital');
      g += DK.ln('M560 120H420V146') + DK.valve(500, 120) + DK.text(530, 110, 'q_d', 'tx ital');
      g += DK.ln('M430 222H580') + DK.valve(500, 222) + DK.text(500, 208, 'R₂', 'tx ital');
      g += `<circle cx="355" cy="60" r="20" class="ln wh"/>` + DK.ln(`M355 60l${12 * Math.cos(-1 + s.n[0])} ${12 * Math.sin(-1 + s.n[0])}`) + DK.text(355, 30, 'proportional controller', 'txs');
      g += DK.ln('M355 80V140', 'lnt dash') + DK.ln('M335 60H70V31', 'lnt dash');
      if (!s.thumb) g += DK.text(440, 70, `h₂ = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'ictrl', name: 'Integral level control', ref: 'Example 5', vb: '0 0 600 260',
    intro: 'The inlet valve is driven by a hydraulic integral controller: it keeps changing the inflow as long as the level differs from the set point. A disturbance q_d raises the level for a while, but the integral action brings it all the way back: no offset.',
    params: [P_('C', 'Tank area C', 'm²', 0.1, 10, 2, true), P_('R', 'Outlet valve R', 's/m²', 1, 500, 50, true), P_('K', 'Integral gain K', 'm²/s²', 0.0001, 0.1, 0.004, true)],
    amp: { label: 'Disturbance q_d', unit: 'm³/s', min: 0.001, max: 0.1, value: 0.01 }, inputs: [['step', 'Step'], ['impulse', 'Impulse']],
    model(v) {
      const T = R.make([v.R, 0], [v.R * v.C, 1, v.K * v.R]);
      const G = R.make([v.R], [v.R * v.C, 1]);
      return {
        outs: [{ name: 'h with integral control', tf: T }, { name: 'h without control', tf: G, color: '#9aa9c0' }], ylabel: 'Head change (m)', unit: ' m', showInput: false,
        mets: metrics([['Final offset', '0 m', 'integral action'], ['Without control', fmt(v.R * num('amp'), 3) + ' m'], ['Peak rise', '—']]).replace('<b>—</b>', `<b>${fmt(Math.max(...simTF(T, 'step', autoTime(T.d), num('amp')).y), 3)} m</b>`),
        eqs: eqCard('Model', [`C\\dfrac{dh}{dt} = q_i + q_d - \\dfrac{h}{R},\\qquad Q_i(s) = -\\dfrac{K}{s}H(s)`]) +
          eqCard('Disturbance transfer function', [`\\dfrac{H(s)}{Q_d(s)} = \\dfrac{\\frac{R}{RCs + 1}}{1 + \\frac{K}{s}\\cdot\\frac{R}{RCs + 1}} = \\dfrac{Rs}{RCs^2 + s + KR} = ${tfTex(T)}`], `The zero at s = 0 means a constant disturbance gives ${itx('h(\\infty) = \\lim_{s\\to0} sH(s) = 0')}.`),
        mat: `% Integral level control
C = ${fmtM(v.C)}; R = ${fmtM(v.R)}; K = ${fmtM(v.K)};
G = tf(R, [R*C 1]);              % tank
Ci = tf(K, [1 0]);               % integral controller K/s
T = feedback(G, Ci)              % H(s)/Qd(s) = R s/(R C s^2 + s + K R)
`, matSys: 'T',
      };
    },
    draw(s) {
      const h = 0.5 + 0.35 * s.n[0];
      let g = DK.ln('M20 60H150V74') + DK.valve(80, 60, 9, true) + DK.text(28, 50, 'Q̄ + qᵢ', 'tx ital', 'start');
      g += DK.tank(120, 70, 200, 150, h, '') + DK.text(220, 246, 'C', 'tx ital');
      g += DK.ln('M320 210H520') + DK.valve(430, 210) + DK.text(430, 196, 'R', 'tx ital');
      g += DK.ln('M560 120H310V128') + DK.text(560, 110, 'q_d', 'tx ital', 'end');
      g += `<circle cx="${200}" cy="${220 - 150 * h}" r="9" class="ln wh"/>` + DK.ln(`M200 ${211 - 150 * h}V30H80V51`, 'lnt dash') + DK.text(140, 22, 'float → integral controller → valve', 'txs');
      if (!s.thumb) g += DK.text(360, 80, `h = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
];
labFamily({ id: 'lab-liquid', title: 'Liquid level', icon: 'tank', types: LIQ });

/* ================= HYDRAULIC & PNEUMATIC CONTROLLERS ================= */
function ctrlResponse(kind, Kp, Ti, Td, E0, inp, tEnd) {
  const t = [], y = [];
  for (let k = 0; k <= 600; k++) {
    const tt = tEnd * k / 600; t.push(tt);
    let v;
    if (inp === 'step') v = Kp * E0 * (1 + (kind.includes('I') ? tt / Ti : 0));
    else v = Kp * E0 * (tt + (kind.includes('I') ? tt * tt / (2 * Ti) : 0) + (kind.includes('D') ? Td : 0));
    y.push(v);
  }
  return { t, y };
}
/* hydraulic servo drawing: pilot valve above, power cylinder below, optional floating lever and feedback dashpot */
function hydServo(s, opt) {
  const xv = Math.max(-1, Math.min(1, opt.xv || 0)) * 12, yp = Math.max(-1, Math.min(1, opt.y || 0)) * 70;
  const vx = 330, cy = 205;
  let g = '';
  g += DK.text(vx, 20, 'oil under pressure', 'txs') + DK.arrow(vx - 30, 26, vx - 30, 46, '', 0, 0, 'lnt arr') + DK.arrow(vx + 30, 26, vx + 30, 46, '', 0, 0, 'lnt arr');
  g += DK.ln(`M${vx - 70} 50H${vx + 70}V100H${vx - 70}Z`, 'ln');
  g += DK.ln(`M${vx - 60} 50V36M${vx + 60} 50V36`, 'lnt');
  g += DK.ln(`M${opt.lever ? 150 : vx - 140} 75H${vx + 110}`, 'ln mv'); /* spool rod */
  g += `<rect x="${vx - 34 + xv}" y="52" width="14" height="46" class="land"/><rect x="${vx + 20 + xv}" y="52" width="14" height="46" class="land"/>`;
  g += DK.text(vx - 27, 116, 'I', 'txs') + DK.text(vx + 27, 116, 'II', 'txs');
  g += DK.ln(`M${vx - 27} 100L${vx - 70} 150V${cy - 25}M${vx + 27} 100L${vx + 70} 150V${cy - 25}`, 'ln');
  g += DK.ln(`M${vx - 140} ${cy - 25}H${vx + 140}V${cy + 25}H${vx - 140}Z`, 'ln');
  const px = vx + yp;
  g += `<rect x="${vx - 136}" y="${cy - 21}" width="${px - 8 - vx + 136}" height="42" class="oil${xv > 1 ? ' hot' : ''}"/><rect x="${px + 8}" y="${cy - 21}" width="${vx + 136 - px - 8}" height="42" class="oil${xv < -1 ? ' hot' : ''}"/>`;
  g += `<rect x="${px - 8}" y="${cy - 23}" width="16" height="46" class="land"/>` + DK.ln(`M${opt.lever ? 150 : vx - 180} ${cy}H${vx - 136}M${px} ${cy}H${vx + 136}M${vx + 140} ${cy}H${vx + 200 + yp}`, 'ln mv');
  g += DK.arrow(vx + 190 + yp, cy - 22, vx + 220 + yp, cy - 22, 'y', vx + 228 + yp, cy - 18, 'lnt arr');
  g += DK.text(vx, cy + 44, 'power cylinder', 'txs');
  if (opt.lever) {
    const e = (opt.e || 0) * 30, yl = yp * 0.4, a = opt.a || 1, b = opt.b || 1;
    const top = [150 + e, 30], bot = [150 + yl, cy], mid = [top[0] + (bot[0] - top[0]) * a / (a + b), 30 + (cy - 30) * a / (a + b)];
    g += DK.ln(`M${top[0]} ${top[1]}L${bot[0]} ${bot[1]}`, 'ln lever');
    g += `<circle cx="${top[0]}" cy="${top[1]}" r="4" class="dot"/><circle cx="${mid[0]}" cy="${mid[1]}" r="4" class="dot"/><circle cx="${bot[0]}" cy="${bot[1]}" r="4" class="dot"/>`;
    g += DK.ln(`M${mid[0]} ${mid[1]}H${vx - 34}`, 'ln mv');
    g += DK.arrow(top[0] - 34, 30, top[0] - 8, 30, '', 0, 0, 'lnt arr') + DK.text(top[0] - 42, 35, 'e', 'tx ital', 'end') + DK.text(Math.min(top[0], mid[0]) - 14, (30 + mid[1]) / 2 + 5, 'a', 'tx ital', 'end') + DK.text(Math.min(mid[0], bot[0]) - 14, (mid[1] + cy) / 2 + 5, 'b', 'tx ital', 'end') + DK.text(mid[0] + 40, mid[1] - 8, 'x', 'tx ital', 'middle') + DK.text(bot[0] - 14, cy + 5, 'y', 'tx ital', 'end');
    if (opt.dash) {
      const zx = 150 + yl, d0 = vx - 180;
      g += `<rect x="${(zx + vx - 136) / 2 - 28}" y="${cy + 12}" width="56" height="26" class="ms light"/>` + DK.text((zx + vx - 136) / 2, cy + 30, opt.dash, 'txs');
      void d0;
    }
  }
  return g;
}
const HYD = [
  {
    id: 'integral', name: 'Hydraulic servomotor (integral controller)', ref: 'Servomotor', vb: '0 0 600 270',
    intro: 'Moving the pilot valve by x opens the ports and oil flows at q = K₁x into the power cylinder, so the piston moves at a speed proportional to x: Aρ dy = q dt. The servomotor integrates its input.',
    params: [P_('K1', 'Valve flow gain K₁', 'kg/(s·m)', 1, 5000, 900, true), P_('A', 'Piston area A', 'm²', 0.0005, 0.05, 0.002, true), P_('rho', 'Oil density ρ', 'kg/m³', 700, 1000, 900)],
    amp: { label: 'Valve displacement x', unit: 'm', min: 0.0001, max: 0.01, value: 0.001 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
    model(v) {
      const K = v.K1 / (v.A * v.rho), tf = R.make([K], [1, 0]);
      return {
        outs: [{ name: 'y(t) piston', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'x(t) valve', tEnd: 2,
        mets: metrics([[itx('K = \\dfrac{K_1}{A\\rho}'), fmt(K) + ' 1/s'], ['Piston speed', fmt(K * num('amp'), 3) + ' m/s', 'for a step in x']]),
        eqs: eqCard('Derivation', [`q = K_1x,\\qquad A\\rho\\,dy = q\\,dt \\;\\Rightarrow\\; \\dfrac{dy}{dt} = \\dfrac{K_1}{A\\rho}\\,x`]) +
          eqCard('Transfer function', tfEq('Y', 'X', tf, '\\dfrac{K}{s},\\quad K = \\dfrac{K_1}{A\\rho}'), 'The piston keeps moving as long as the valve is open: integral action.'),
        mat: `% Hydraulic integral controller
K1 = ${fmtM(v.K1)}; A = ${fmtM(v.A)}; rho = ${fmtM(v.rho)};
K = K1/(A*rho);
G = tf(K, [1 0])         % Y(s)/X(s)
`,
      };
    },
    draw(s) { return hydServo(s, { xv: s.thumb ? 0.5 : s.un, y: s.thumb ? 0 : (s.n[0] * 2 - 1) }) + (s.thumb ? '' : DK.text(20, 30, `y = ${fmt(s.y[0], 3)} m`, 'txi', 'start')) + DK.arrow(130, 75, 170, 75, 'x', 120, 79, 'lnt arr'); },
  },
  {
    id: 'prop', name: 'Hydraulic proportional controller', ref: 'Floating lever', vb: '0 0 600 270',
    intro: 'A floating lever links the error input e (top), the pilot valve x (middle) and the power piston y (bottom). As the piston moves it pulls the valve back to centre, so it stops at a position proportional to e: ' + itx('\\dfrac{Y(s)}{E(s)} \\approx \\dfrac{b}{a}') + '.',
    params: [P_('a', 'Lever length a', 'm', 0.01, 1, 0.1, true), P_('bb', 'Lever length b', 'm', 0.01, 1, 0.3, true), P_('K', 'Servomotor gain K', '1/s', 1, 1000, 50, true)],
    amp: { label: 'Error input e', unit: 'm', min: 0.001, max: 0.1, value: 0.01 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
    model(v) {
      const a = v.a, b = v.bb, K = v.K;
      const tf = R.make([b * K / (a + b)], [1, a * K / (a + b)]);
      return {
        outs: [{ name: 'y(t)', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'e(t)', extra: { a, b },
        mets: metrics([[itx('K_p \\approx \\dfrac{b}{a}'), fmt(b / a)], ['Time constant', fmt((a + b) / (a * K), 3) + ' s']]),
        eqs: eqCard('Lever, valve and piston', [`x = \\dfrac{b}{a + b}\\,e - \\dfrac{a}{a + b}\\,y,\\qquad q = K_1x,\\qquad A\\rho\\,dy = q\\,dt`]) +
          eqCard('Transfer function', [`\\dfrac{Y(s)}{E(s)} = \\dfrac{\\dfrac{b}{a + b}\\cdot\\dfrac{K}{s}}{1 + \\dfrac{K}{s}\\cdot\\dfrac{a}{a + b}} = ${tfTex(tf)}`, `\\text{for } \\left|\\dfrac{Ka}{(a + b)s}\\right| \\gg 1:\\qquad \\dfrac{Y(s)}{E(s)} \\approx \\dfrac{b}{a} = K_p = ${texNum(b / a)}`]),
        mat: `% Hydraulic proportional controller
a = ${fmtM(a)}; b = ${fmtM(b)}; K = ${fmtM(K)};
G  = tf(K, [1 0]);                       % servomotor
Gc = feedback(b/(a+b)*G, a/b)            % Y(s)/E(s), exact
Kp = b/a                                 % approximation
`, matSys: 'Gc',
      };
    },
    draw(s) {
      const ex = s.extra || { a: 1, b: 3 };
      const e = s.thumb ? 0.6 : s.un, y = s.thumb ? 0.6 : s.n[0];
      const xv = (ex.b * e - ex.a * y * 1.0) / (ex.a + ex.b);
      return hydServo(s, { lever: true, e, y: y * 2 - 1, xv: xv * 4, a: ex.a, b: ex.b }) + (s.thumb ? '' : DK.text(420, 30, `y = ${fmt(s.y[0], 4)} m`, 'txi', 'start'));
    },
  },
  {
    id: 'dashpot', name: 'Hydraulic dashpot (differentiator)', ref: 'Differentiating element', vb: '0 0 600 230',
    intro: 'A piston in an oil-filled cylinder with a bypass restriction R, held by a spring k. A step in y moves the cylinder with it at first (z = y); then oil leaks through R, the spring pushes the cylinder back and z returns to zero.',
    params: [P_('R', 'Restriction R', 'N·s/m⁵', 1e6, 1e10, 1e8, true), P_('A', 'Piston area A', 'm²', 1e-4, 1e-2, 1e-3, true), P_('rho', 'Oil density ρ', 'kg/m³', 700, 1000, 900), P_('k', 'Spring k', 'N/m', 10, 1e5, 1000, true)],
    amp: { label: 'Step in y', unit: 'm', min: 0.001, max: 0.1, value: 0.02 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
    model(v) {
      const T = v.R * v.A * v.A * v.rho / v.k, tf = R.make([T, 0], [T, 1]);
      return {
        outs: [{ name: 'z(t) cylinder', tf }], ylabel: 'Displacement (m)', unit: ' m', inName: 'y(t) piston', extra: { T },
        mets: metrics([['Time constant T', fmt(T, 3) + ' s'], ['z returns to 2% at', fmt(4 * T, 3) + ' s']]),
        eqs: eqCard('Force and flow balance', [`A(P_2 - P_1) = kz,\\qquad q = \\dfrac{P_2 - P_1}{R},\\qquad \\rho\\,q\\,dt = \\rho A\\,(dy - dz)`, `\\dfrac{dy}{dt} - \\dfrac{dz}{dt} = \\dfrac{k}{RA^2\\rho}\\,z`]) +
          eqCard('Transfer function', [tfEq('Z', 'Y', tf, '\\dfrac{Ts}{Ts + 1}'), `T = \\dfrac{RA^2\\rho}{k} = ${texNum(T)}\\ \\text{s}`]),
        mat: `% Dashpot
R = ${fmtM(v.R)}; A = ${fmtM(v.A)}; rho = ${fmtM(v.rho)}; k = ${fmtM(v.k)};
T = R*A^2*rho/k
G = tf([T 0], [T 1])       % Z(s)/Y(s)
`,
      };
    },
    draw(s) {
      const y = (s.thumb ? 0.5 : s.un) * 60, z = (s.thumb ? 0.3 : s.n[0]) * 60, cy = 120;
      let g = DK.wallR(560, 70, 170);
      const cx0 = 260 + z;
      g += DK.ln(`M${cx0} ${cy - 30}H${cx0 + 170}V${cy + 30}H${cx0}Z`) + `<rect x="${cx0 + 2}" y="${cy - 28}" width="166" height="56" class="oil"/>`;
      const px = 260 + 85 + y;
      g += `<rect x="${px - 6}" y="${cy - 28}" width="12" height="56" class="land"/>` + DK.ln(`M140 ${cy}H${px}`, 'ln mv');
      g += DK.ln(`M${cx0 + 30} ${cy - 30}V${cy - 52}H${cx0 + 140}V${cy - 30}`, 'lnt') + DK.valve(cx0 + 85, cy - 52, 7) + DK.text(cx0 + 85, cy - 64, 'R', 'tx ital');
      g += DK.spring(cx0 + 170, cy, 560, cy, 6, 9) + DK.text((cx0 + 730) / 2, cy - 18, 'k', 'tx ital');
      g += DK.text(cx0 + 30, cy + 48, 'P₂', 'txs') + DK.text(cx0 + 150, cy + 48, 'P₁', 'txs') + DK.text(px, cy - 36, 'A', 'txs');
      g += DK.arrow(150, cy + 30, 180, cy + 30, 'y', 140, cy + 34, 'lnt arr') + DK.arrow(cx0 + 170, cy + 46, cx0 + 200, cy + 46, 'z', cx0 + 210, cy + 50, 'lnt arr');
      if (!s.thumb) g += DK.text(20, 30, `y = ${fmt(s.u, 3)} m   z = ${fmt(s.y[0], 3)} m`, 'txi', 'start');
      return g;
    },
  },
];
const hydCtrl = (id, name, ref, kind, intro) => ({
  id, name, ref, vb: '0 0 600 270', intro,
  params: [P_('a', 'Lever length a', 'm', 0.01, 1, 0.1, true), P_('bb', 'Lever length b', 'm', 0.01, 1, 0.3, true)].concat(kind === 'PID' ? [P_('T1', 'T₁ = R₁A²ρ/k₁', 's', 0.05, 20, 0.5, true), P_('T2', 'T₂ = R₂A²ρ/k₂', 's', 0.05, 20, 4, true)] : [P_('T', 'Dashpot time constant T = RA²ρ/k', 's', 0.05, 20, 2, true)]),
  amp: { label: 'Error input e', unit: 'm', min: 0.001, max: 0.1, value: 0.01 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']], inputDefault: kind === 'PI' ? 'step' : 'ramp',
  model(v, inp, amp) {
    const a = v.a, b = v.bb;
    let Kp = b / a, Ti = Infinity, Td = 0, eq;
    if (kind === 'PI') { Ti = v.T; eq = eqCard('Transfer function', [`\\dfrac{Y(s)}{E(s)} = \\dfrac{\\dfrac{b}{a + b}\\cdot\\dfrac{K}{s}}{1 + \\dfrac{Ka}{a + b}\\cdot\\dfrac{1}{s}\\cdot\\dfrac{Ts}{Ts + 1}} \\;\\approx\\; \\dfrac{b}{a}\\left(1 + \\dfrac{1}{Ts}\\right) = K_p\\left(1 + \\dfrac{1}{T_is}\\right)`, `K_p = \\dfrac{b}{a} = ${texNum(Kp)},\\qquad T_i = T = ${texNum(Ti)}\\ \\text{s}`], 'The dashpot sits in the feedback path, so its differentiating action becomes integral action in the controller.'); }
    if (kind === 'PD') { Td = v.T; eq = eqCard('Transfer function', [`\\dfrac{Z(s)}{Y(s)} = \\dfrac{1}{Ts + 1}\\;\\Rightarrow\\; \\dfrac{Y(s)}{E(s)} \\approx \\dfrac{b}{a}(1 + Ts) = K_p(1 + T_ds)`, `K_p = \\dfrac{b}{a} = ${texNum(Kp)},\\qquad T_d = T = ${texNum(Td)}\\ \\text{s}`], 'With the spring and dashpot arranged this way the feedback is a first-order lag, so the controller adds derivative action.'); }
    if (kind === 'PID') {
      const T1 = v.T1, T2 = v.T2; Kp = (b / a) * (T1 + T2) / T2; Ti = T1 + T2; Td = T1 * T2 / (T1 + T2);
      eq = eqCard('Transfer function', [`\\dfrac{Y(s)}{E(s)} \\approx \\dfrac{b}{a}\\cdot\\dfrac{(T_1s + 1)(T_2s + 1)}{T_2s} = K_p\\left(1 + \\dfrac{1}{T_is} + T_ds\\right)`, `K_p = \\dfrac{b}{a}\\cdot\\dfrac{T_1 + T_2}{T_2} = ${texNum(Kp)},\\quad T_i = T_1 + T_2 = ${texNum(Ti)},\\quad T_d = \\dfrac{T_1T_2}{T_1 + T_2} = ${texNum(Td)}`]);
    }
    const tEnd = Math.max(5, Math.min(60, isFinite(Ti) ? 3 * Ti : 10));
    const parts = [`Kp = ${fmtM(Kp)};`, isFinite(Ti) ? `Ti = ${fmtM(Ti)};` : '', Td ? `Td = ${fmtM(Td)};` : ''].filter(Boolean).join(' ');
    return {
      outs: [{ name: 'y(t) controller output', sim: (te, i, am) => ctrlResponse(kind, Kp, Ti, Td, am, i, te) }], tEnd, ylabel: 'Displacement (m)', inName: 'e(t)', extra: { a, b },
      mets: metrics([['K<sub>p</sub>', fmt(Kp)], ['T<sub>i</sub>', isFinite(Ti) ? fmt(Ti) + ' s' : '—'], ['T<sub>d</sub>', Td ? fmt(Td) + ' s' : '—']].concat(kind !== 'PI' && inp === 'step' ? [['Impulse at t = 0', 'area ' + fmt(Kp * Td * amp, 3), 'from the D term']] : [])),
      eqs: eq, matInput: false,
      mat: `% Hydraulic ${kind} controller
a = ${fmtM(a)}; b = ${fmtM(b)};
${parts}
s = tf('s');
Gc = Kp*(1${isFinite(Ti) ? ' + 1/(Ti*s)' : ''}${Td ? ' + Td*s' : ''})     % Y(s)/E(s)
% lsim needs a proper system, so the D term gets a small filter
${Td ? `Gc = Kp*(1${isFinite(Ti) ? ' + 1/(Ti*s)' : ''} + Td*s/(Td/100*s + 1));\n` : ''}t = 0:${fmtM(tEnd / 1000, 3)}:${fmtM(tEnd, 4)};
e = ${fmtM(amp)}*${inp === 'ramp' ? 't' : 'ones(size(t))'};
lsim(Gc, e, t); grid on`,
    };
  },
  draw(s) {
    const ex = s.extra || { a: 1, b: 3 };
    const e = s.thumb ? 0.6 : s.un, y = s.thumb ? 0.6 : s.n[0];
    return hydServo(s, { lever: true, e, y: y * 2 - 1, xv: (ex.b * e - ex.a * y) / (ex.a + ex.b) * 4, a: ex.a, b: ex.b, dash: kind === 'PID' ? 'dashpots' : 'dashpot' }) + (s.thumb ? '' : DK.text(420, 30, `y = ${fmt(s.y[0], 4)} m`, 'txi', 'start'));
  },
});
HYD.push(hydCtrl('pi', 'Hydraulic PI controller', 'P + integral', 'PI', 'A dashpot and spring are added to the feedback link between the power piston and the lever. A steady error now keeps the piston moving slowly, so integral action is added to the proportional action.'));
HYD.push(hydCtrl('pd', 'Hydraulic PD controller', 'P + derivative', 'PD', 'Here the dashpot-and-spring element delays the feedback from the piston, so a changing error produces an extra output proportional to its rate: derivative action.'));
HYD.push(hydCtrl('pid', 'Hydraulic PID controller', 'Two dashpots', 'PID', 'Two dashpot-and-spring elements with time constants T₁ and T₂ in the feedback link give proportional, integral and derivative action together.'));
HYD.push({
  id: 'speed', name: 'Hydraulic speed governor', ref: 'Homework 4 · Q1', vb: '0 0 600 270',
  intro: 'A flyball governor measures the engine speed: when the speed rises the sleeve moves up by e. Through the lever (arms a₁, a₂) this opens the pilot valve, the power piston moves down by y and closes the fuel valve, so the speed falls again. A dashpot b and spring k in the feedback link make the piston creep until the error is gone: the controller is proportional-plus-integral.',
  params: [P_('a1', 'Lever arm a₁', 'm', 0.01, 1, 0.1, true), P_('a2', 'Lever arm a₂', 'm', 0.01, 1, 0.2, true), P_('b', 'Dashpot b', 'N·s/m', 1, 1000, 100, true), P_('k', 'Spring k', 'N/m', 1, 1000, 50, true), P_('K', 'Servomotor gain K', '1/s', 1, 1000, 100, true)],
  amp: { label: 'Sleeve movement e', unit: 'm', min: 0.001, max: 0.05, value: 0.005 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
  model(v, inp, amp) {
    const g = { n: [v.K], d: [1, 0] }, h = R.mul({ n: [v.a1 / (v.a1 + v.a2)], d: [1] }, { n: [v.b, 0], d: [v.b, v.k] });
    const tf = R.minreal(R.mul({ n: [v.a2 / (v.a1 + v.a2)], d: [1] }, R.feedback(g, h)));
    const Kp = v.a2 / v.a1, Ti = v.b / v.k;
    const pi = R.make([Kp * Ti, Kp], [Ti, 0]);
    return {
      outs: [{ name: 'y(t) exact', tf }, { name: 'y(t) ideal PI', tf: pi, color: '#9aa9c0' }], ylabel: 'Piston movement (m)', inName: 'e(t)', extra: { a: v.a2, b: v.a1 }, mets: metrics([[itx('K_p = \\dfrac{a_2}{a_1}'), fmt(Kp)], [itx('T_i = \\dfrac{b}{k}'), fmt(Ti) + ' s']]),
      eqs: eqCard('How it works', [`\\text{speed} \\uparrow \\;\\Rightarrow\\; \\text{sleeve } e \\uparrow \\;\\Rightarrow\\; \\text{pilot valve opens} \\;\\Rightarrow\\; \\text{piston } y \\downarrow \\;\\Rightarrow\\; \\text{fuel} \\downarrow \\;\\Rightarrow\\; \\text{speed} \\downarrow`]) +
        eqCard('Block diagram relations', [`X(s) = \\dfrac{a_2}{a_1 + a_2}E(s) - \\dfrac{a_1}{a_1 + a_2}Z(s),\\qquad \\dfrac{Y(s)}{X(s)} = \\dfrac{K}{s},\\qquad \\dfrac{Z(s)}{Y(s)} = \\dfrac{bs}{bs + k}`]) +
        eqCard('Transfer function', [`\\dfrac{Y(s)}{E(s)} = \\dfrac{\\dfrac{a_2}{a_1 + a_2}\\cdot\\dfrac{K}{s}}{1 + \\dfrac{a_1}{a_1 + a_2}\\cdot\\dfrac{bs}{bs + k}\\cdot\\dfrac{K}{s}} = ${tfTex(tf)}`, `\\text{if } \\left|\\dfrac{a_1}{a_1 + a_2}\\cdot\\dfrac{bs}{bs + k}\\cdot\\dfrac{K}{s}\\right| \\gg 1:\\qquad \\dfrac{Y(s)}{E(s)} \\approx \\dfrac{a_2}{a_1}\\cdot\\dfrac{bs + k}{bs} = \\dfrac{a_2}{a_1}\\left(1 + \\dfrac{k}{bs}\\right)`], 'Proportional-plus-integral action. The grey curve is the ideal PI; the blue one is the exact response with a finite servomotor gain K.'),
      mat: `% Hydraulic speed control system
a1 = ${fmtM(v.a1)}; a2 = ${fmtM(v.a2)}; b = ${fmtM(v.b)}; k = ${fmtM(v.k)}; K = ${fmtM(v.K)};
s = tf('s');
Gs = K/s;                          % pilot valve + power cylinder
Hz = a1/(a1 + a2) * b*s/(b*s + k); % dashpot-spring feedback through the lever
G = minreal(a2/(a1 + a2) * feedback(Gs, Hz))   % Y(s)/E(s)
Gpi = a2/a1*(1 + k/(b*s))          % ideal PI approximation
`, matExtra: '\nhold on; ' + (inp === 'ramp' ? 'lsim(Gpi, u, t)' : `step(${fmtM(amp)}*Gpi, t)`) + "; legend('exact', 'ideal PI')",
    };
  },
  draw(s) {
    const e = s.thumb ? 0.6 : s.un, y = s.thumb ? 0.6 : s.n[0];
    let g = hydServo(s, { lever: true, e, y: y * 2 - 1, xv: (e * 2 - y) / 3 * 4, a: 1, b: 2, dash: 'b, k' });
    const sx = 150 + e * 30;
    g += `<circle cx="${sx - 40}" cy="20" r="7" class="ln wh"/><circle cx="${sx + 40}" cy="20" r="7" class="ln wh"/>` + DK.ln(`M${sx - 34} 20L${sx} 30L${sx + 34} 20`, 'lnt') + DK.text(sx + 60, 18, 'flyballs', 'txs', 'start');
    return g + (s.thumb ? '' : DK.text(420, 30, `y = ${fmt(s.y[0], 4)} m`, 'txi', 'start'));
  },
});
HYD.push({
  id: 'elevator', name: 'Aircraft elevator servo system', ref: 'Homework 4 · Q3', vb: '0 0 600 270',
  intro: 'The pilot tilts the control lever by θ. Through the floating lever (arms a, b) this opens the pilot valve; the power piston moves and turns the elevator by φ, and the same motion pulls the valve back to centre. The piston stops when the valve is closed, so every lever angle θ has its own steady elevator angle φ.',
  params: [P_('l', 'Control-lever arm l', 'm', 0.05, 1, 0.3), P_('a', 'Floating lever arm a', 'm', 0.02, 1, 0.2, true), P_('bb', 'Floating lever arm b', 'm', 0.02, 1, 0.4, true), P_('r', 'Elevator horn radius r', 'm', 0.05, 1, 0.25), P_('K', 'Servomotor gain K', '1/s', 1, 500, 40, true)],
  amp: { label: 'Control-lever angle θ', unit: 'deg', min: 1, max: 20, value: 10, log: false }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
  model(v) {
    const g = v.K / (v.a + v.bb);
    const tf = R.make([v.l * v.bb * g / v.r], [1, v.a * g]);
    const ss = v.l * v.bb / (v.r * v.a);
    return {
      outs: [{ name: 'φ(t) elevator (deg)', tf }], ylabel: 'Angle (deg)', unit: '°', inName: 'θ(t) lever (deg)',
      mets: metrics([[itx('\\dfrac{\\varphi}{\\theta}\\Big|_{ss} = \\dfrac{l\\,b}{r\\,a}'), fmt(ss, 4)], ['Time constant', fmt((v.a + v.bb) / (v.a * v.K), 3) + ' s']]),
      eqs: eqCard('Small-angle relations', [`\\text{lever top: } l\\theta,\\qquad \\text{piston: } y = r\\varphi`, `x = \\dfrac{b}{a + b}\\,l\\theta - \\dfrac{a}{a + b}\\,r\\varphi,\\qquad \\dfrac{dy}{dt} = Kx`]) +
        eqCard('Transfer function', [`\\dfrac{\\Phi(s)}{\\Theta(s)} = \\dfrac{\\dfrac{l\\,b}{r(a + b)}K}{s + \\dfrac{aK}{a + b}} = ${tfTex(tf)}`, `\\text{steady state } (s \\to 0):\\qquad \\varphi_{ss} = \\dfrac{l\\,b}{r\\,a}\\,\\theta = ${texNum(ss, 4)}\\,\\theta`], 'Because the piston feeds back to the valve, it stops only when x = 0. That fixes one elevator angle for each lever angle.'),
      mat: `% Aircraft elevator control system
l = ${fmtM(v.l)}; a = ${fmtM(v.a)}; b = ${fmtM(v.bb)}; r = ${fmtM(v.r)}; K = ${fmtM(v.K)};
G = tf(l*b/(r*(a + b))*K, [1, a*K/(a + b)])   % Phi(s)/Theta(s)
dcgain(G)                                     % = l*b/(r*a)
`,
    };
  },
  draw(s) {
    const th = (s.thumb ? 0.5 : s.un), ph = (s.thumb ? 0.4 : s.n[0]);
    let g = hydServo(s, { lever: true, e: th, y: ph * 2 - 1, xv: (2 * th - ph) / 3 * 4, a: 1, b: 2 });
    const ang = -th * 0.5;
    g += DK.ln(`M120 70L${120 + 60 * Math.sin(ang)} ${70 - 60 * Math.cos(ang)}`, 'ln lever') + `<circle cx="120" cy="70" r="5" class="ln wh"/>` + DK.text(100, 18, 'θ', 'tx ital');
    const fx = 560, fy = 150, fa = ph * 0.45;
    g += `<g transform="rotate(${-deg2(fa)} ${fx - 20} ${fy})"><path d="M${fx - 20} ${fy}q30 -14 50 0q-20 10 -50 0Z" class="ms"/></g>` + DK.text(fx, fy + 30, 'elevator φ', 'txs');
    return g + (s.thumb ? '' : DK.text(420, 30, `φ = ${fmt(s.y[0], 3)}°`, 'txi', 'start'));
  },
});
const deg2 = r => r * 180 / Math.PI;
labFamily({ id: 'lab-hydraulic', title: 'Hydraulic', icon: 'piston', types: HYD });

/* pneumatic flapper/bellows drawing */
/* pneumatic controller drawn like the slides (Ogata): supply, orifice, nozzle, flapper, relay, bellows I (and II) */
function pneuCtrl(s, opt) {
  const e = (opt.e || 0) * 10, pc = Math.max(0, Math.min(1, opt.p || 0));
  const two = !!opt.R2, yb = 168;                         /* bellows axis */
  const push = (pc - 0.5) * (two ? 4 : 8);                /* bellows movement */
  const fTop = 352 + e, fBot = 352 + push;                /* flapper ends */
  const fx = y => fTop + (fBot - fTop) * (y - 26) / (yb - 26);
  let g = '';
  /* supply, orifice, back-pressure line to the nozzle */
  g += DK.arrow(14, 58, 52, 58, '', 0, 0, 'lnt arr') + DK.text(14, 48, 'Pₛ', 'tx ital', 'start');
  g += DK.ln('M52 52H330M52 64H200M214 64H330') + `<rect x="86" y="46" width="8" height="24" class="land"/>` + DK.text(90, 40, 'orifice', 'txs');
  g += DK.ln('M330 52L344 56V60L330 64') + DK.text(300, 40, 'nozzle', 'txs') + DK.text(236, 80, 'P̄b + pb', 'tx ital');
  g += `<rect x="54" y="53" width="${276}" height="10" class="vfill" style="opacity:${(0.08 + 0.3 * pc).toFixed(2)}"/>`;
  /* relay valve */
  g += DK.ln('M200 64V98M214 64V98') + `<rect x="172" y="98" width="70" height="44" rx="4" class="ln wh"/><rect x="188" y="106" width="16" height="28" class="land"/><rect x="210" y="112" width="16" height="22" class="land"/>` + DK.text(250, 124, 'relay', 'txs', 'start');
  g += DK.arrow(128, 132, 172, 132, '', 0, 0, 'lnt arr') + DK.text(120, 128, 'Pₛ', 'tx ital', 'end');
  /* control pressure line: down from relay, along the bottom to the bellows */
  g += DK.ln(`M207 142V228H${two ? 430 : 282}`) + DK.ln(`M282 228V${yb + 22}`);
  if (two) g += DK.ln(`M430 228V${yb + 22}`);
  g += DK.arrow(150, 228, 150, 254, '', 0, 0, 'lnt arr') + DK.ln('M150 228H207') + DK.text(142, 252, 'P̄c + pc', 'tx ital', 'end');
  if (opt.R) g += DK.valve(245, 228, 7) + DK.text(245, 216, opt.R === true ? 'R' : opt.R, 'tx ital');
  if (two) g += DK.valve(390, 228, 7) + DK.text(390, 216, opt.R2, 'tx ital');
  /* bellows I (left of flapper) */
  const bw = 38 + push, x0 = 262;
  g += DK.wallL(262, yb - 30, yb + 30);
  let z1 = `M${x0} ${yb - 20}`; for (let i = 0; i <= 8; i++) z1 += `L${x0 + bw * i / 8} ${i % 2 ? yb - 24 : yb + 22}`;
  g += `<rect x="${x0}" y="${yb - 16}" width="${bw}" height="32" class="vfill" style="opacity:${(0.15 + 0.5 * pc).toFixed(2)}"/>` + DK.ln(z1) + DK.text(x0 + 19, yb - 32, two ? 'I' : 'bellows', 'txs');
  g += DK.spring(x0 + bw, yb, fx(yb) - 2, yb, 3, 5) + DK.text((x0 + bw + fx(yb)) / 2, yb + 22, 'k', 'tx ital');
  /* bellows II (right of flapper) */
  if (two) {
    const x2 = 452, bw2 = 38 - push;
    g += DK.wallR(452, yb - 30, yb + 30);
    let z2 = `M${x2} ${yb - 20}`; for (let i = 0; i <= 8; i++) z2 += `L${x2 - bw2 * i / 8} ${i % 2 ? yb - 24 : yb + 22}`;
    g += `<rect x="${x2 - bw2}" y="${yb - 16}" width="${bw2}" height="32" class="vfill" style="opacity:${(0.1 + 0.35 * pc).toFixed(2)}"/>` + DK.ln(z2) + DK.ln(`M${fx(yb) + 2} ${yb}H${x2 - bw2}`, 'ln mv') + DK.text(x2 - 19, yb - 32, 'II', 'txs');
  }
  /* flapper */
  g += DK.ln(`M${fTop} 26L${fBot} ${yb + 8}`, 'ln lever') + `<circle cx="${fTop}" cy="26" r="4" class="dot"/><circle cx="${fx(yb)}" cy="${yb}" r="4" class="dot"/>`;
  g += DK.arrow(fTop + 34, 26, fTop + 8, 26, '', 0, 0, 'lnt arr') + DK.text(fTop + 40, 30, 'e', 'tx ital', 'start') + DK.text(fTop + 12, 14, 'actuating error', 'txs', 'start');
  g += DK.text(fx(40) + 12, 44, 'a', 'tx ital', 'start') + DK.text(fx(115) + 12, 115, 'b', 'tx ital', 'start') + DK.text(fx(90) + 14, 92, 'flapper', 'txs', 'start');
  g += DK.arrow(fx(70) - 4, 70, fx(70) - 4, 70, '', 0, 0, 'lnt');
  return g;
}
/* block diagram of a pneumatic controller, drawn with stacked fractions */
function pneuBD(fbTex) {
  const B = t => `<span class="bdb" data-tex="${esc(t)}" data-inline="1"></span>`;
  return `<div class="eq"><h3>Block diagram</h3><div class="bdg">
    <div class="bdr"><span class="bdl">E(s)</span><i>→</i>${B('\\dfrac{b}{a + b}')}<i>→</i><span class="bds">+<br>−</span><i>→</i>${B('K')}<i>→</i><span class="bdl">P_c(s)</span></div>
    <div class="bdr back"><span class="bdl sm">feedback</span><i>↑</i>${B('\\dfrac{a}{a + b}')}<i>←</i>${B('\\dfrac{A}{k_s}')}${fbTex ? `<i>←</i>${B(fbTex)}` : ''}<i>←</i><span class="bdl sm">from P_c</span></div>
  </div><p>The error moves the flapper through the lever ratio b/(a + b); the nozzle–flapper and relay amplify with gain K; the bellows turns p<sub>c</sub> back into a displacement that pushes the flapper the other way.</p></div>`;
}
const PNE = [
  {
    id: 'tank', name: 'Pneumatic pressure system', ref: 'Tank pressure system', vb: '0 0 600 240',
    intro: 'Air flows through a restriction R into a pressure vessel of capacitance C. A small change pᵢ in supply pressure makes the vessel pressure p₀ follow with a first-order lag, time constant RC.',
    params: [P_('R', 'Resistance R', 'N·s/(kg·m²)', 1e3, 1e6, 5e4, true), P_('C', 'Capacitance C', 'kg·m²/N', 1e-6, 1e-3, 1e-4, true)],
    amp: { label: 'Supply pressure change pᵢ', unit: 'Pa', min: 10, max: 1e5, value: 1000 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']],
    model(v) {
      const tf = R.make([1], [v.R * v.C, 1]);
      return {
        outs: [{ name: 'p₀(t) vessel', tf }], ylabel: 'Pressure change (Pa)', unit: ' Pa', inName: 'pᵢ(t) supply',
        eqs: eqCard('Resistance and capacitance', [`R = \\dfrac{\\text{change in gas pressure difference}}{\\text{change in gas flow rate}} = \\dfrac{p_i - p_o}{q},\\qquad C\\,dp_o = q\\,dt`]) +
          eqCard('Transfer function', [tfEq('P_o', 'P_i', tf, '\\dfrac{1}{RCs + 1}')], `Time constant ${itx(`\\tau = RC = ${texNum(v.R * v.C)}\\ \\text{s}`)}.`),
        mat: `% Pneumatic pressure system
R = ${fmtM(v.R)}; C = ${fmtM(v.C)};
G = tf(1, [R*C 1])         % Po(s)/Pi(s)
tau = R*C
`,
      };
    },
    draw(s) {
      const f = s.thumb ? 0.5 : Math.max(0, Math.min(1, s.n[0]));
      let g = DK.ln('M40 120H250') + `<rect x="140" y="110" width="12" height="7" class="land"/><rect x="140" y="123" width="12" height="7" class="land"/>` + DK.text(146, 96, 'resistance R', 'txs');
      g += DK.text(40, 108, 'P̄ + pᵢ', 'tx ital', 'start') + DK.arrow(180, 136, 220, 136, 'q', 228, 140, 'lnt arr');
      g += `<rect x="250" y="60" width="170" height="120" class="ln vessel" style="--f:${(0.15 + 0.6 * f).toFixed(2)}"/>`;
      for (let k = 0; k < 16; k++) { const r = (k * 37) % 100 / 100, q = (k * 61) % 100 / 100; g += `<circle cx="${262 + r * 146}" cy="${72 + q * 96}" r="${1.6 + 1.6 * f}" class="molec" opacity="${0.3 + 0.6 * f}"/>`; }
      g += DK.text(335, 200, 'capacitance C', 'txs') + DK.text(400, 52, 'P̄ + p₀', 'tx ital');
      g += DK.ln('M420 120H460') + `<circle cx="500" cy="120" r="38" class="ln wh"/>`;
      const ang = (-120 + 240 * f - 90) * Math.PI / 180;
      g += DK.ln(`M500 120L${500 + 30 * Math.cos(ang)} ${120 + 30 * Math.sin(ang)}`, 'ln needle');
      if (!s.thumb) g += DK.text(20, 30, `p₀ = ${fmt(s.y[0], 4)} Pa`, 'txi', 'start');
      return g;
    },
  },
  {
    id: 'flapper', name: 'Nozzle–flapper amplifier', ref: 'Static curve', vb: '0 0 600 260', inputs: false,
    intro: 'Supply air at Pₛ passes an orifice and escapes through a nozzle facing the flapper. Moving the flapper a few hundredths of a millimetre changes the back pressure P_b from near Pₛ (closed) to near ambient (open): a tiny motion becomes a large pressure signal.',
    params: [P_('Ps', 'Supply pressure Pₛ', 'kPa', 100, 300, 200), P_('Pa', 'Ambient pressure Pₐ', 'kPa', 80, 110, 101), P_('x0', 'Characteristic gap x₀', 'mm', 0.01, 0.2, 0.05, true), P_('X', 'Flapper gap X', 'mm', 0, 0.3, 0.04, false, 0.001)],
    model(v) {
      const pb = x => v.Pa + (v.Ps - v.Pa) / (1 + Math.pow(x / v.x0, 2));
      const xs = Array.from({ length: 301 }, (_, i) => i * 0.3 / 300);
      const Kf = -(v.Ps - v.Pa) * 2 * (v.X / v.x0 ** 2) / Math.pow(1 + (v.X / v.x0) ** 2, 2);
      return {
        static: true, outs: [{ name: 'P_b', sim: () => ({ t: xs, y: xs.map(pb) }) }], tEnd: 0.3, xlabel: 'Flapper gap X (mm)', ylabel: 'Back pressure P_b (kPa)', showInput: false, extra: { X: v.X, pb: pb(v.X), Ps: v.Ps, Pa: v.Pa },
        mets: metrics([['Back pressure P_b', fmt(pb(v.X), 4) + ' kPa'], [itx('\\text{Slope } \\dfrac{dP_b}{dX}'), fmt(Kf, 4) + ' kPa/mm', 'the amplifier gain here']]),
        eqs: eqCard('Behaviour', [`X \\to 0:\\; P_b \\to P_s,\\qquad X \\gg x_0:\\; P_b \\to P_a`, `\\text{near a working point: } p_b = -K\\,x,\\qquad K = -\\dfrac{dP_b}{dX} = ${texNum(-Kf)}\\ \\text{kPa/mm}`], 'The curve shape used here is a smooth model of the measured characteristic in the slides; only the slope near the working point matters for the linear controller models.'),
        mat: `% Nozzle-flapper amplifier characteristic
Ps = ${fmtM(v.Ps)}; Pa = ${fmtM(v.Pa)}; x0 = ${fmtM(v.x0)};   % kPa, mm
X = linspace(0, 0.3, 300);
Pb = Pa + (Ps - Pa)./(1 + (X/x0).^2);
plot(X, Pb); grid on
xlabel('X (mm)'); ylabel('P_b (kPa)')`, matInput: false,
      };
    },
    draw(s) {
      const ex = s.extra || { X: 0.04, pb: 150, Ps: 200, Pa: 101 };
      const f = (ex.pb - ex.Pa) / (ex.Ps - ex.Pa);
      const gap = 8 + ex.X * 200;
      let g = DK.ln('M40 120H340') + `<rect x="120" y="110" width="10" height="20" class="land"/>` + DK.text(125, 148, 'orifice', 'txs') + DK.text(40, 108, 'air supply Pₛ', 'txs', 'start');
      g += DK.ln('M340 112L360 116V124L340 128', 'ln') + DK.text(330, 150, 'nozzle', 'txs');
      g += DK.ln(`M${360 + gap} 30V230`, 'ln lever') + DK.text(372 + gap, 40, 'flapper', 'txs', 'start') + DK.arrow(380 + gap, 70, 400 + gap, 70, 'X', 410 + gap, 74, 'lnt arr');
      g += DK.ln('M230 120V200') + DK.text(230, 220, 'to control valve', 'txs') + DK.text(250, 108, 'P_b', 'tx ital');
      g += `<rect x="140" y="114" width="200" height="12" class="vfill" opacity="${(0.15 + 0.6 * f).toFixed(2)}"/>`;
      for (let k = 0; k < 6; k++) { const xx = 365 + gap * 0.5 + k * 9 * (1 - f); g += `<circle cx="${xx}" cy="${120 + (k % 2 ? 6 : -6)}" r="2" class="molec" opacity="${1 - f}"/>`; }
      g += DK.text(20, 30, `P_b = ${fmt(ex.pb, 4)} kPa`, 'txi', 'start');
      return g;
    },
  },
];
const pneuType = (id, name, ref, kind, intro) => ({
  id, name, ref, vb: '0 0 600 260', intro,
  params: [P_('a', 'Flapper arm a', 'm', 0.01, 0.5, 0.05, true), P_('bb', 'Flapper arm b', 'm', 0.01, 0.5, 0.1, true), P_('ks', 'Bellows spring k<sub>s</sub>', 'N/m', 100, 1e5, 5000, true), P_('Ab', 'Bellows area A', 'm²', 1e-4, 1e-2, 1e-3, true)]
    .concat(kind === 'PD' || kind === 'PI' ? [P_('RC', 'Restriction time constant RC', 's', 0.05, 20, 2, true)] : kind === 'PID' ? [P_('Ti', 'Integral time R<sub>i</sub>C', 's', 0.1, 30, 5, true), P_('Td', 'Derivative time R<sub>d</sub>C', 's', 0.01, 10, 0.5, true)] : []),
  amp: { label: 'Error input e', unit: 'm', min: 1e-5, max: 0.01, value: 0.001 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']], inputDefault: kind === 'PI' ? 'step' : 'ramp', shareInput: false,
  model(v, inp, amp) {
    const Kp = v.bb * v.ks / (v.a * v.Ab);
    let Ti = Infinity, Td = 0;
    if (kind === 'PD') Td = v.RC; if (kind === 'PI') Ti = v.RC; if (kind === 'PID') { Ti = v.Ti; Td = v.Td; }
    const tEnd = Math.max(5, Math.min(60, isFinite(Ti) ? 3 * Ti : 10));
    const form = { P: 'K_p', PD: 'K_p(1 + T_ds)', PI: 'K_p\\left(1 + \\dfrac{1}{T_is}\\right)', PID: 'K_p\\left(1 + \\dfrac{1}{T_is} + T_ds\\right)' }[kind];
    const fb = { P: '\\dfrac{a}{a + b}\\cdot\\dfrac{A}{k_s}', PD: '\\dfrac{a}{a + b}\\cdot\\dfrac{A}{k_s}\\cdot\\dfrac{1}{RCs + 1}', PI: '\\dfrac{a}{a + b}\\cdot\\dfrac{A}{k_s}\\cdot\\dfrac{RCs}{RCs + 1}', PID: '\\dfrac{a}{a + b}\\cdot\\dfrac{A}{k_s}\\cdot\\dfrac{(R_i - R_d)Cs}{(R_dCs + 1)(R_iCs + 1)}' }[kind];
    return {
      outs: [{ name: 'p_c(t) control pressure', sim: (te, i, am) => ctrlResponse(kind, Kp, Ti, Td, am, i, te) }], tEnd, ylabel: 'Control pressure p_c (Pa)', inName: 'e(t)', showInput: false, extra: { kind },
      mets: metrics([[itx('K_p = \\dfrac{b\\,k_s}{a\\,A}'), fmt(Kp) + ' Pa/m'], ['T<sub>i</sub>', isFinite(Ti) ? fmt(Ti) + ' s' : '—'], ['T<sub>d</sub>', Td ? fmt(Td) + ' s' : '—']]),
      eqs: pneuBD({ P: '', PD: '\\dfrac{1}{RCs + 1}', PI: '\\dfrac{RCs}{RCs + 1}', PID: '\\dfrac{1}{R_dCs + 1} - \\dfrac{1}{R_iCs + 1}' }[kind]) + eqCard('Closed loop of the diagram', [`\\dfrac{P_c(s)}{E(s)} = \\dfrac{\\dfrac{b}{a + b}\\,K}{1 + K\\,${fb}}`]) +
        eqCard('Transfer function (large nozzle gain K)', [`\\dfrac{P_c(s)}{E(s)} \\approx ${form}`, `K_p = \\dfrac{b\\,k_s}{a\\,A} = ${texNum(Kp)}\\ \\text{Pa/m}${isFinite(Ti) ? `,\\quad T_i = ${texNum(Ti)}\\ \\text{s}` : ''}${Td ? `,\\quad T_d = ${texNum(Td)}\\ \\text{s}` : ''}`],
          { P: 'The bellows feeds the control pressure back to the flapper, so the gain depends only on the linkage and the bellows.', PD: 'A restriction R in the line to the bellows delays the feedback: derivative action with T<sub>d</sub> = RC.', PI: 'A second bellows fed through a restriction slowly cancels the feedback: integral action with T<sub>i</sub> = RC.', PID: 'Two restrictions give both actions (valid when R<sub>i</sub> ≫ R<sub>d</sub>).' }[kind]),
      matInput: false,
      mat: `% Pneumatic ${kind} controller
a = ${fmtM(v.a)}; b = ${fmtM(v.bb)}; ks = ${fmtM(v.ks)}; A = ${fmtM(v.Ab)};
Kp = b*ks/(a*A)                  % Pa/m
${isFinite(Ti) ? `Ti = ${fmtM(Ti)};\n` : ''}${Td ? `Td = ${fmtM(Td)};\n` : ''}s = tf('s');
Gc = Kp${kind === 'P' ? '' : `*(1${isFinite(Ti) ? ' + 1/(Ti*s)' : ''}${Td ? ' + Td*s/(Td/100*s + 1)' : ''})`}   % Pc(s)/E(s)${Td ? ' (small filter on D)' : ''}
t = 0:${fmtM(tEnd / 1000, 3)}:${fmtM(tEnd, 4)};
e = ${fmtM(amp)}*${inp === 'ramp' ? 't' : 'ones(size(t))'};
lsim(Gc, e, t); grid on`,
    };
  },
  draw(s) {
    return pneuCtrl(s, { e: s.thumb ? 0.5 : s.un, p: s.thumb ? 0.5 : s.n[0], R: kind === 'PD' ? true : kind === 'PID' ? 'R<tspan font-size="11" dy="3">d</tspan>' : false, R2: kind === 'PI' ? 'R' : kind === 'PID' ? 'R<tspan font-size="11" dy="3">i</tspan>' : '' }) + (s.thumb ? '' : DK.text(590, 252, `p_c = ${fmt(s.y[0], 4)} Pa`, 'txi', 'end'));
  },
});
PNE.push(pneuType('p', 'Pneumatic P controller', 'Example 2', 'P', 'The force-distance type proportional controller: the error moves the flapper, the nozzle back pressure drives the control pressure, and a bellows feeds that pressure back to the flapper.'));
PNE.push(pneuType('pd', 'Pneumatic PD controller', 'Example 3', 'PD', 'A restriction R in the line to the feedback bellows: the bellows lags behind fast changes, so a changing error gives extra output proportional to its rate.'));
PNE.push(pneuType('pi', 'Pneumatic PI controller', 'Example 4', 'PI', 'A second bellows, filled through a restriction, slowly pushes against the first. A steady error keeps the control pressure rising: integral action.'));
PNE.push({
  id: 'pid', name: 'Pneumatic PID controller', ref: 'Homework 4 · Q2', vb: '0 0 600 260',
  intro: 'Bellows I is fed through restriction R₁ and bellows II through R₂, on opposite sides of the spring k. Both push on the flapper with the control pressure, but each with its own delay. With the relay characteristic p<sub>c</sub> = Kp<sub>b</sub> and a large gain K, the result is proportional-plus-integral-plus-derivative action when R₂ > R₁.',
  params: [P_('a', 'Flapper arm a', 'm', 0.01, 0.5, 0.05, true), P_('bb', 'Flapper arm b', 'm', 0.01, 0.5, 0.1, true), P_('ks', 'Spring k', 'N/m', 100, 1e5, 5000, true), P_('Ab', 'Bellows area A', 'm²', 1e-4, 1e-2, 1e-3, true), P_('T1', 'R₁C (bellows I)', 's', 0.01, 10, 0.5, true), P_('T2', 'R₂C (bellows II)', 's', 0.1, 50, 8, true), P_('K', 'Nozzle × relay gain K', 'Pa/m', 1e5, 1e10, 1e8, true)],
  amp: { label: 'Error input e', unit: 'm', min: 1e-5, max: 0.01, value: 0.001 }, inputs: [['step', 'Step'], ['ramp', 'Ramp']], inputDefault: 'ramp', shareInput: false,
  model(v, inp, amp) {
    const { a, bb: b, ks, Ab: A, T1, T2, K } = v;
    const fwd = { n: [b / (a + b) * K], d: [1] };
    const fb = R.mul({ n: [a / (a + b) * K * A / ks * (T2 - T1), 0], d: [1] }, { n: [1], d: P.mul([T1, 1], [T2, 1]) });
    const tf = R.minreal(R.div(fwd, R.add({ n: [1], d: [1] }, fb)));
    const K0 = b * ks / (a * A), Kp = K0 * (T1 + T2) / (T2 - T1), Ti = T1 + T2, Td = T1 * T2 / (T1 + T2);
    const ok = T2 > T1;
    return {
      outs: [{ name: 'p_c(t) control pressure', tf }], tEnd: Math.min(60, Math.max(5, 3 * (T1 + T2))), ylabel: 'Control pressure p_c (Pa)', inName: 'e(t)', showInput: false, extra: { kind: 'PID' },
      mets: metrics([['Action', ok ? 'PID' : 'not PID (R₂ ≤ R₁)'], ['K<sub>p</sub>', fmt(Kp) + ' Pa/m'], ['T<sub>i</sub>', fmt(Ti, 3) + ' s'], ['T<sub>d</sub>', fmt(Td, 3) + ' s']]),
      eqs: pneuBD('\\dfrac{1}{R_1Cs + 1} - \\dfrac{1}{R_2Cs + 1}') + eqCard('Lever and bellows', [`x = \\dfrac{b}{a + b}e - \\dfrac{a}{a + b}y,\\qquad p_b = -K_bx,\\qquad p_c = Kp_b`, `P_I(s) = \\dfrac{P_c(s)}{R_1Cs + 1},\\qquad P_{II}(s) = \\dfrac{P_c(s)}{R_2Cs + 1},\\qquad k\\,y = A(p_I - p_{II})`]) +
        eqCard('Transfer function', [`\\dfrac{P_c(s)}{E(s)} = \\dfrac{\\dfrac{b}{a + b}K}{1 + \\dfrac{a}{a + b}\\cdot\\dfrac{KA}{k}\\cdot\\dfrac{(R_2 - R_1)Cs}{(R_1Cs + 1)(R_2Cs + 1)}} = ${tfTex(tf)}`,
          `\\text{large } K:\\quad \\dfrac{P_c(s)}{E(s)} \\approx \\dfrac{b\\,k}{a\\,A}\\cdot\\dfrac{(R_1Cs + 1)(R_2Cs + 1)}{(R_2 - R_1)Cs} = K_p\\left(1 + \\dfrac{1}{T_is} + T_ds\\right)`,
          `K_p = \\dfrac{b\\,k}{a\\,A}\\cdot\\dfrac{R_1 + R_2}{R_2 - R_1},\\qquad T_i = (R_1 + R_2)C,\\qquad T_d = \\dfrac{R_1R_2C}{R_1 + R_2}`], 'Proportional-plus-integral-plus-derivative (PID) control action. If R₂ ≫ R₁ this tends to Kp(1 + R₁Cs + 1/(R₂Cs)).'),
      mat: `% Pneumatic controller with two bellows
a = ${fmtM(a)}; b = ${fmtM(b)}; k = ${fmtM(ks)}; A = ${fmtM(A)};
T1 = ${fmtM(T1)}; T2 = ${fmtM(T2)};      % R1*C and R2*C
K = ${fmtM(K)};                    % nozzle-flapper x relay gain
s = tf('s');
Hfb = a/(a + b) * K*A/k * (T2 - T1)*s/((T1*s + 1)*(T2*s + 1));
Gc = minreal(b/(a + b)*K / (1 + Hfb))   % Pc(s)/E(s), exact
Kp = b*k/(a*A)*(T1 + T2)/(T2 - T1), Ti = T1 + T2, Td = T1*T2/(T1 + T2)
`, matSys: 'Gc',
    };
  },
  draw(s) { return pneuCtrl(s, { e: s.thumb ? 0.5 : s.un, p: s.thumb ? 0.5 : s.n[0], R: 'R₁', R2: 'R₂' }) + (s.thumb ? '' : DK.text(590, 252, `p_c = ${fmt(s.y[0], 4)} Pa`, 'txi', 'end')); },
});
labFamily({ id: 'lab-pneumatic', title: 'Pneumatic', icon: 'gauge', types: PNE });
