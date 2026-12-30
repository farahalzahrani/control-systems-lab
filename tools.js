/* tools.js — Analysis Tools: Laplace, block diagrams, state space, time response, Routh, steady-state error, PID, root locus. */
'use strict';

function errBox(id, e) { const el = document.getElementById(id); if (el) el.textContent = e ? (e.message || String(e)) : ''; }
function tfInput(id, label, value, hint = '') {
  return textField({ id, label, value }) + (hint ? `<p class="hint full">${hint}</p>` : '');
}
const exprHint = 'Type it the way you write it: <code>10/(s*(s+2))</code>, <code>(s+3)(s+1)</code>, <code>2s^2+3s+1</code>.';

/* ---------- 1. Laplace ---------- */
const LAP_PRESETS = {
  hw1a: { name: '7 + 3e^(−5t) + cos 3t', rows: [[7, 0, 0, 'none', 0, 0], [3, 0, 5, 'none', 0, 0], [1, 0, 0, 'cos', 3, 0]] },
  hw1b: { name: '3e^(−0.4t) cos 12t', rows: [[3, 0, 0.4, 'cos', 12, 0]] },
  hw1c: { name: '2 sin(4t + π/3)', rows: [[2, 0, 0, 'sin', 4, 60]] },
  ramp: { name: 't·e^(−2t) + δ(t)', rows: [[1, 1, 2, 'none', 0, 0], [1, 0, 0, 'delta', 0, 0]] },
  sec: { name: '1 − e^(−t) − t e^(−t)', rows: [[1, 0, 0, 'none', 0, 0], [-1, 0, 1, 'none', 0, 0], [-1, 1, 1, 'none', 0, 0]] },
};
PAGES.push({
  id: 'tool-laplace', sec: 'tool', group: 'Modelling', title: 'Laplace transform', icon: 'sigma',
  render(main) {
    main.innerHTML = `<div class="ph"><div class="kicker">Analysis Tools · Laplace</div><h1>Laplace and inverse Laplace</h1>
      <p>The Laplace transform turns differential equations into algebra: F(s) = ∫<sub>0</sub><sup>∞</sup> f(t)e<sup>−st</sup>dt. Going back, a rational F(s) is split into partial fractions, and each fraction is a known time function from the table.</p></div>
      <div class="card" style="margin-bottom:18px">${seg({ id: 'dir', label: 'Direction', value: 'inv', options: [['fwd', 'f(t) → F(s)'], ['inv', 'F(s) → f(t)']] })}</div>
      <div id="fwd" class="work">
        <div class="card controls"><h3>Build f(t) from terms</h3>
          <p class="hint full">Each row is A·tⁿ·e<sup>−at</sup>·sin/cos(ωt + φ). Choose “δ(t)” for an impulse.</p>
          ${select({ id: 'preset', label: 'Start from an example', value: 'hw1a', options: Object.entries(LAP_PRESETS).map(([k, v]) => [k, v.name]) })}
          <div id="rows" class="full" style="display:grid;gap:10px"></div>
          <button type="button" class="btn ghost full" id="addrow">Add a term</button>
        </div>
        <div class="visual"><div class="eq" id="fres"></div>${chartHTML('fch', 'f(t)')}</div>
      </div>
      <div id="inv" class="work">
        <div class="card controls"><h3>F(s)</h3>
          ${textField({ id: 'Fs', label: 'F(s) =', value: '2s/(s^2+2s+8)' })}
          <p class="hint full">${exprHint}</p><p class="err" id="ierr"></p>
          ${select({ id: 'ipre', label: 'Examples', value: '', options: [['', 'Choose…'], ['8/((s+3)(s+1))', '8/((s+3)(s+1)) · real roots'], ['2s/(s^2+2s+8)', '2s/(s²+2s+8) · complex roots'], ['1/((s^2+2s+2)(s+1))', '1/((s²+2s+2)(s+1))'], ['(s^2+2s+3)/(s+1)^3', '(s²+2s+3)/(s+1)³ · repeated'], ['(2s^3+5s^2+3s+6)/(s^3+6s^2+11s+6)', 'improper (direct term)']] })}
        </div>
        <div class="visual"><div class="eq" id="ires"></div>${chartHTML('ich', 'f(t)')}</div>
      </div>
      ${matlabBox('mcode')}`;
    let rows = LAP_PRESETS.hw1a.rows.map(r => r.slice());
    const rowHTML = (r, i) => `<div class="card" style="padding:10px;background:var(--bg)" data-row="${i}">
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
      <div class="ctl"><label>A</label><input type="number" step="any" value="${r[0]}" data-k="0"></div>
      <div class="ctl"><label>tⁿ, n</label><input type="number" step="1" min="0" max="5" value="${r[1]}" data-k="1"></div>
      <div class="ctl"><label>e^(−at), a</label><input type="number" step="any" value="${r[2]}" data-k="2"></div>
      <div class="ctl"><label>function</label><select data-k="3">${[['none', '1'], ['sin', 'sin'], ['cos', 'cos'], ['delta', 'δ(t)']].map(([v, t]) => `<option value="${v}" ${r[3] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="ctl"><label>ω</label><input type="number" step="any" value="${r[4]}" data-k="4"></div>
      <div class="ctl"><label>φ (deg)</label><input type="number" step="any" value="${r[5]}" data-k="5"></div></div>
      <button type="button" class="btn ghost" data-del="${i}" style="margin-top:8px;min-height:36px;padding:4px 12px">Remove</button></div>`;
    const drawRows = () => { $('#rows').innerHTML = rows.map(rowHTML).join(''); };
    drawRows();
    $('#rows').addEventListener('input', e => {
      const box = e.target.closest('[data-row]'); if (!box) return;
      const i = +box.dataset.row, k = +e.target.dataset.k;
      rows[i][k] = k === 3 ? e.target.value : parseFloat(e.target.value) || 0;
      update();
    });
    $('#rows').addEventListener('change', e => { if (e.target.tagName === 'SELECT') { const box = e.target.closest('[data-row]'); rows[+box.dataset.row][3] = e.target.value; update(); } });
    $('#rows').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; rows.splice(+b.dataset.del, 1); drawRows(); update(); });
    $('#addrow').addEventListener('click', () => { rows.push([1, 0, 1, 'none', 0, 0]); drawRows(); update(); });
    $('#preset').addEventListener('change', () => { rows = LAP_PRESETS[sel('preset')].rows.map(r => r.slice()); drawRows(); update(); });
    $('#ipre').addEventListener('change', () => { if (sel('ipre')) { $('#Fs').value = sel('ipre'); update(); } });

    function termTF(r) {
      const [A, n0, a, type, w, ph] = r; const n = Math.max(0, Math.round(n0));
      if (type === 'delta') return { n: [A], d: [1] };
      const fact = factorial(n);
      if (type === 'none' || !w) {
        if (type === 'sin' && !w) return { n: [0], d: [1] };
        const base = { n: [fact], d: P.pow([1, a], n + 1) };
        const amp = type === 'none' ? A : A * (type === 'sin' ? Math.sin(ph * Math.PI / 180) : Math.cos(ph * Math.PI / 180));
        return R.norm({ n: P.scale(base.n, amp), d: base.d });
      }
      const Nc = P.fromRootsC(Array.from({ length: n + 1 }, () => C.n(-a, -w))).map(c => C.scale(c, fact));
      const den = P.pow([1, 2 * a, a * a + w * w], n + 1);
      const re = Nc.map(c => c.re), im = Nc.map(c => c.im);
      const p = ph * Math.PI / 180;
      let numr;
      if (type === 'sin') numr = P.add(P.scale(im, A * Math.cos(p)), P.scale(re, A * Math.sin(p)));
      else numr = P.sub(P.scale(re, A * Math.cos(p)), P.scale(im, A * Math.sin(p)));
      return R.norm({ n: numr, d: den });
    }
    const fTex = r => {
      const [A, n, a, type, w, ph] = r;
      if (type === 'delta') return `${coefTex(A)}\\delta(t)`;
      const tp = n ? (n === 1 ? 't' : `t^{${n}}`) : '';
      const ex = a ? `e^{${coefTex(-a)}t}` : '';
      const fn = type === 'none' ? '' : `\\${type}(${coefTex(w)}t${ph ? (ph > 0 ? '+' : '-') + texNum(Math.abs(ph)) + '^\\circ' : ''})`;
      const body = tp + ex + fn;
      return body ? coefTex(A) + body : texNum(A);
    };
    const fM = r => {
      const [A, n, a, type, w, ph] = r;
      if (type === 'delta') return `${fmtM(A)}*dirac(t)`;
      const parts = [fmtM(A)];
      if (n) parts.push(n === 1 ? 't' : `t^${n}`);
      if (a) parts.push(`exp(${fmtM(-a)}*t)`);
      if (type !== 'none') parts.push(`${type}(${fmtM(w)}*t${ph ? ` + deg2rad(${fmtM(ph)})` : ''})`);
      return parts.join('*');
    };
    const fVal = (r, t) => {
      const [A, n, a, type, w, ph] = r;
      if (type === 'delta') return 0;
      const p = ph * Math.PI / 180;
      return A * Math.pow(t, n) * Math.exp(-a * t) * (type === 'none' ? 1 : type === 'sin' ? Math.sin(w * t + p) : Math.cos(w * t + p));
    };
    const update = () => {
      const dir = sel('dir');
      $('#fwd').style.display = dir === 'fwd' ? '' : 'none';
      $('#inv').style.display = dir === 'inv' ? '' : 'none';
      if (dir === 'fwd') {
        if (!rows.length) { $('#fres').innerHTML = '<p class="hint">Add a term.</p>'; setMatlab('mcode', ''); return; }
        let total = { n: [0], d: [1] };
        const items = rows.map(r => { const F = termTF(r); total = R.add(total, F); return { r, F }; });
        total = R.minreal(total);
        const fs = rows.map(fTex).join(' + ').replace(/\+ -/g, '- ');
        $('#fres').innerHTML = `<h3>Result</h3><div class="m" data-tex="${esc(`f(t) = ${fs}`)}"></div>` +
          items.map(({ r, F }) => `<div class="m" data-tex="${esc(`\\mathcal{L}\\{${fTex(r)}\\} = ${tfTex(F)}`)}"></div>`).join('') +
          `<div class="m" data-tex="${esc(`F(s) = ${tfTex(total)}`)}"></div><p>Terms are added over a common denominator.</p>`;
        renderTex($('#fres'));
        const T = 6, t = Array.from({ length: 601 }, (_, k) => k * T / 600);
        chart($('#fch'), { series: [{ x: t, y: t.map(tt => rows.reduce((s, r) => s + fVal(r, tt), 0)), name: 'f(t)' }], ylabel: 'f(t)' });
        setMatlab('mcode', `% Laplace transform with the Symbolic Math Toolbox
syms t s
f = ${rows.map(fM).join(' + ').replace(/\+ -/g, '- ')};
F = laplace(f, t, s);
F = simplify(F)
pretty(F)
% check: going back gives f(t) again
f_back = simplify(ilaplace(F, s, t))`);
      } else {
        let F;
        try { F = R.minreal(parseExpr(txt('Fs'))); errBox('ierr'); }
        catch (e) { errBox('ierr', e); return; }
        if (P.deg(F.d) < 1) { errBox('ierr', 'F(s) needs s in the denominator'); return; }
        const res = residue(F.n, F.d);
        const fac = p => { if (C.abs(p) < 1e-12) return 's'; const m = C.n(-p.re, -p.im); if (p.im === 0) return `s ${m.re < 0 ? '-' : '+'} ${texNum(Math.abs(m.re))}`; return `s - (${cTex(p)})`; };
        const pf = res.terms.map((tm, i) => { const r = tm.r, neg = r.im === 0 && r.re < 0; const num = neg ? texNum(-r.re) : (r.im === 0 ? texNum(r.re) : cTex(r)); const den = tm.j > 1 ? `(${fac(tm.p)})^{${tm.j}}` : fac(tm.p); return (i ? (neg ? ' - ' : ' + ') : (neg ? '-' : '')) + `\\dfrac{${num}}{${den}}`; }).join('');
        const k = P.trim(res.k);
        const kt = k.length && !(k.length === 1 && !k[0]) ? ' + ' + polyTex(k) : '';
        const poles = res.groups.map(g => cStr(g.p) + (g.m > 1 ? ` (×${g.m})` : '')).join(', ');
        $('#ires').innerHTML = `<h3>Result</h3><div class="m" data-tex="${esc(`F(s) = ${tfTex(F)}`)}"></div>
          <div class="m" data-tex="${esc(`F(s) = ${pf || '0'}${kt}`)}"></div>
          <div class="m" data-tex="${esc(`f(t) = ${ilaplaceTex(F)},\\quad t \\ge 0`)}"></div>
          <p>Poles: ${poles}. Residues are found with r = [(s − p)F(s)] at s = p; complex pairs combine into e<sup>σt</sup>(A cos ωt + B sin ωt).</p>`;
        renderTex($('#ires'));
        const proper = P.deg(F.n) < P.deg(F.d);
        const Fp = proper ? F : { n: P.div(F.n, F.d).r, d: F.d };
        const sim = simTF(Fp, 'impulse');
        chart($('#ich'), { series: [{ x: sim.t, y: sim.y, name: proper ? 'f(t)' : 'f(t) without the δ terms' }], ylabel: 'f(t)' });
        setMatlab('mcode', `% Partial fractions and inverse Laplace
num = ${vecM(F.n)};
den = ${vecM(F.d)};
[r, p, k] = residue(num, den)   % residues, poles, direct term
% symbolic inverse Laplace
syms s t
F = poly2sym(num, s)/poly2sym(den, s);
f = ilaplace(F, s, t);
f = simplify(f)
% f(t) is the impulse response of F(s)
${proper ? `impulse(tf(num, den)); grid on` : `% F(s) is improper, so impulse() cannot be used directly`}`);
      }
    };
    wire(main, update); update();
  },
});

/* ---------- 2. Block diagrams ---------- */
const BD_T = {
  series: { name: 'Blocks in series', blocks: ['G1', 'G2'] },
  parallel: { name: 'Blocks in parallel', blocks: ['G1', 'G2'] },
  feedback: { name: 'Feedback loop', blocks: ['G1', 'H1'] },
  nested: { name: 'Inner loop inside an outer loop', blocks: ['G1', 'G2', 'H1', 'H2'] },
  parfb: { name: 'Parallel blocks inside a feedback loop', blocks: ['G1', 'G2', 'H1'] },
  cascade3: { name: 'Three blocks with two feedback paths', blocks: ['G1', 'G2', 'G3', 'H1', 'H2'] },
};

/* ---------- advanced diagrams: solved as simultaneous signal equations ---------- */
const BD_ADV = {
  a1: { name: 'Parallel paths with a compound feedback', def: { G3: '1', G4: '0.5' }, eqs: { E: [[1, null, 'R'], [-1, null, 'F']], C: [[1, 'G1', 'E'], [1, 'G2', 'E']], F: [[1, 'G3', 'C'], [-1, 'G4', 'C']] },
    draw: (k) => k.W([[10, 60], [89, 60]]) + k.T(12, 50, 'R(s)') + k.S(100, 60, { l: '+', b: '−' }) + k.W([[111, 60], [150, 60], [150, 30], [230, 30]], 0) + k.D(150, 60) + k.W([[150, 30], [230, 30]]) + k.W([[150, 60], [150, 100], [230, 100]]) + k.B(258, 30, 'G1') + k.B(258, 100, 'G2') + k.W([[286, 30], [360, 30], [360, 52]]) + k.W([[286, 100], [360, 100], [360, 74]]) + k.S(360, 63, { t: '+', b: '+' }) + k.W([[371, 63], [560, 63]]) + k.T(520, 53, 'C(s)') + k.D(440, 63) + k.W([[440, 63], [440, 160], [290, 160]]) + k.D(440, 160) + k.W([[440, 160], [440, 215], [290, 215]]) + k.B(262, 160, 'G3') + k.B(262, 215, 'G4') + k.W([[234, 160], [141, 160]]) + k.W([[234, 215], [130, 215], [130, 171]]) + k.S(130, 160, { r: '+', b: '−' }) + k.W([[119, 160], [100, 160], [100, 71]]) },
  a2: { name: 'Feedforward path with two feedback blocks', eqs: { E: [[1, null, 'R'], [-1, null, 'F']], S: [[1, 'G1', 'R'], [1, null, 'E']], C: [[1, 'G2', 'S']], F: [[1, 'H1', 'C'], [-1, 'H2', 'C']] },
    draw: (k) => k.T(12, 60, 'R(s)') + k.W([[10, 70], [129, 70]]) + k.D(60, 70) + k.W([[60, 70], [60, 25], [190, 25]]) + k.B(218, 25, 'G1') + k.W([[246, 25], [300, 25], [300, 59]]) + k.S(140, 70, { l: '+', b: '−' }) + k.W([[151, 70], [289, 70]]) + k.S(300, 70, { l: '+', t: '+' }) + k.W([[311, 70], [370, 70]]) + k.B(398, 70, 'G2') + k.W([[426, 70], [570, 70]]) + k.T(530, 60, 'C(s)') + k.D(500, 70) + k.W([[500, 70], [500, 140], [426, 140]]) + k.D(500, 140) + k.W([[500, 140], [500, 205], [426, 205]]) + k.B(398, 140, 'H1') + k.B(398, 205, 'H2') + k.W([[370, 140], [320, 140], [320, 161]]) + k.W([[370, 205], [320, 205], [320, 183]]) + k.S(320, 172, { t: '+', b: '−' }) + k.W([[309, 172], [140, 172], [140, 81]]) },
  a3: { name: 'Parallel forward paths, positive inner feedback', eqs: { E: [[1, null, 'R'], [-1, 'H', 'C']], S: [[1, 'G1', 'E'], [1, 'G2', 'E']], C: [[1, null, 'S'], [1, 'G2*H', 'C']] },
    draw: (k) => k.T(12, 80, 'R(s)') + k.W([[10, 90], [59, 90]]) + k.S(70, 90, { l: '+', b: '−' }) + k.W([[81, 90], [200, 90]]) + k.D(140, 90) + k.W([[140, 90], [140, 40], [200, 40]]) + k.B(228, 40, 'G2') + k.B(228, 90, 'G1') + k.W([[256, 40], [300, 40], [300, 79]]) + k.W([[256, 90], [289, 90]]) + k.S(300, 90, { l: '+', t: '+' }) + k.W([[311, 90], [359, 90]]) + k.S(370, 90, { l: '+', t: '+' }) + k.W([[381, 90], [570, 90]]) + k.T(530, 80, 'C(s)') + k.D(520, 90) + k.W([[520, 90], [520, 40], [456, 40]]) + k.B(428, 40, 'G2*H') + k.W([[400, 40], [370, 40], [370, 79]]) + k.W([[520, 90], [520, 170], [328, 170]]) + k.B(300, 170, 'H') + k.W([[272, 170], [70, 170], [70, 101]]) },
  a4: { name: 'Three interlocking loops', eqs: { E1: [[1, null, 'R'], [-1, null, 'C']], E2: [[1, 'G1', 'E1'], [-1, 'H2', 'Y']], E3: [[1, null, 'E2'], [-1, 'H3', 'C']], Y: [[1, 'G2', 'E3']], S: [[1, 'H1', 'E3'], [1, null, 'Y']], C: [[1, 'G3', 'S']] },
    draw: (k) => k.T(8, 70, 'R(s)') + k.W([[6, 80], [44, 80]]) + k.S(55, 80, { l: '+', b: '−' }) + k.W([[66, 80], [95, 80]]) + k.B(120, 80, 'G1', 50) + k.W([[145, 80], [174, 80]]) + k.S(185, 80, { l: '+', b: '−' }) + k.W([[196, 80], [224, 80]]) + k.S(235, 80, { l: '+', b: '−' }) + k.W([[246, 80], [320, 80]]) + k.D(270, 80) + k.W([[270, 80], [270, 30], [320, 30]]) + k.B(345, 30, 'H1', 50) + k.B(345, 80, 'G2', 50) + k.W([[370, 80], [409, 80]]) + k.W([[370, 30], [420, 30], [420, 69]]) + k.S(420, 80, { l: '+', t: '+' }) + k.D(390, 80) + k.W([[390, 80], [390, 130], [370, 130]]) + k.B(345, 130, 'H2', 50) + k.W([[320, 130], [185, 130], [185, 91]]) + k.W([[431, 80], [460, 80]]) + k.B(485, 80, 'G3', 50) + k.W([[510, 80], [585, 80]]) + k.T(545, 70, 'C(s)') + k.D(540, 80) + k.W([[540, 80], [540, 185], [370, 185]]) + k.B(345, 185, 'H3', 50) + k.W([[320, 185], [235, 185], [235, 91]]) + k.D(555, 80) + k.W([[555, 80], [555, 225], [55, 225], [55, 91]]) },
  a5: { name: 'Bypass across an inner loop', eqs: { E1: [[1, null, 'R'], [-1, 'H1', 'Y']], E2: [[1, 'G1', 'E1'], [-1, 'H2', 'Y']], Y: [[1, 'G2', 'E2']], E3: [[1, null, 'E2'], [1, null, 'Y'], [-1, 'H3', 'C']], C: [[1, 'G3', 'E3']] },
    draw: (k) => k.T(8, 60, 'R(s)') + k.W([[6, 70], [39, 70]]) + k.S(50, 70, { l: '+', b: '−' }) + k.W([[61, 70], [90, 70]]) + k.B(115, 70, 'G1', 50) + k.W([[140, 70], [179, 70]]) + k.S(190, 70, { l: '+', b: '−' }) + k.W([[201, 70], [270, 70]]) + k.D(230, 70) + k.W([[230, 70], [230, 25], [400, 25], [400, 59]]) + k.B(295, 70, 'G2', 50) + k.W([[320, 70], [389, 70]]) + k.S(400, 70, { l: '+', t: '+', b: '−' }) + k.W([[411, 70], [440, 70]]) + k.B(465, 70, 'G3', 50) + k.W([[490, 70], [585, 70]]) + k.T(545, 60, 'C(s)') + k.D(530, 70) + k.W([[530, 70], [530, 130], [490, 130]]) + k.B(465, 130, 'H3', 50) + k.W([[440, 130], [400, 130], [400, 81]]) + k.D(350, 70) + k.W([[350, 70], [350, 130], [320, 130]]) + k.B(295, 130, 'H2', 50) + k.W([[270, 130], [190, 130], [190, 81]]) + k.D(350, 130) + k.W([[350, 130], [350, 195], [140, 195]]) + k.B(115, 195, 'H1', 50) + k.W([[90, 195], [50, 195], [50, 81]]) },
  a6: { name: 'Three feedback paths to one output', def: { H2: '0.2' }, eqs: { S1: [[1, 'G1', 'R'], [-1, 'H3', 'C']], S2: [[1, null, 'S1'], [1, 'H2', 'C']], S3: [[1, null, 'S2'], [-1, 'H1', 'C']], C: [[1, 'G2*G3', 'S3']] },
    draw: (k) => k.T(8, 50, 'R(s)') + k.W([[6, 60], [40, 60]]) + k.B(65, 60, 'G1', 50) + k.W([[90, 60], [139, 60]]) + k.S(150, 60, { l: '+', b: '−' }) + k.W([[161, 60], [199, 60]]) + k.S(210, 60, { l: '+', b: '+' }) + k.W([[221, 60], [259, 60]]) + k.S(270, 60, { l: '+', b: '−' }) + k.W([[281, 60], [320, 60]]) + k.B(345, 60, 'G2', 50) + k.W([[370, 60], [400, 60]]) + k.B(425, 60, 'G3', 50) + k.W([[450, 60], [585, 60]]) + k.T(545, 50, 'C(s)') + k.D(510, 60) + k.W([[510, 60], [510, 110], [370, 110]]) + k.B(345, 110, 'H1', 50) + k.W([[320, 110], [270, 110], [270, 71]]) + k.D(510, 110) + k.W([[510, 110], [510, 165], [370, 165]]) + k.B(345, 165, 'H2', 50) + k.W([[320, 165], [210, 165], [210, 71]]) + k.D(510, 165) + k.W([[510, 165], [510, 220], [370, 220]]) + k.B(345, 220, 'H3', 50) + k.W([[320, 220], [150, 220], [150, 71]]) },
  a7: { name: 'Differentiators and integrators in a loop', def: { B2: '2/(s+4)', B4: '1/(s+1)', B5: '0.5' }, eqs: { E: [[1, null, 'R'], [-1, null, 'W'], [-1, 'B5', 'C']], W: [[1, 'B1*B2', 'E'], [1, 'B3', 'E']], C: [[1, 'B4', 'W']] },
    draw: (k) => k.T(8, 80, 'R(s)') + k.W([[6, 90], [49, 90]]) + k.S(60, 90, { l: '+', t: '−', b: '−' }) + k.W([[71, 90], [150, 90]]) + k.D(110, 90) + k.B(178, 90, 'B1', 50) + k.W([[203, 90], [270, 90]]) + k.B(295, 90, 'B2', 50) + k.W([[320, 90], [369, 90]]) + k.S(380, 90, { l: '+', b: '+' }) + k.W([[110, 90], [110, 150], [270, 150]]) + k.B(295, 150, 'B3', 50) + k.W([[320, 150], [380, 150], [380, 101]]) + k.W([[391, 90], [430, 90]]) + k.D(410, 90) + k.W([[410, 90], [410, 30], [60, 30], [60, 79]]) + k.B(455, 90, 'B4', 50) + k.W([[480, 90], [585, 90]]) + k.T(545, 80, 'C(s)') + k.D(540, 90) + k.W([[540, 90], [540, 210], [320, 210]]) + k.B(295, 210, 'B5', 50) + k.W([[270, 210], [60, 210], [60, 101]]) },
};
const BD_DEF = { G1: '10/(s+1)', G2: '1/(s+2)', G3: '1/s', G4: '2', H: '0.5', H1: '0.5', H2: '1', H3: '0.2', B1: 's', B2: 's', B3: '1/s', B4: '1/s', B5: 's' };
const bdBlocks = spec => [...new Set(Object.values(spec.eqs).flat().map(t => t[1]).filter(Boolean).flatMap(b => b.split('*')))];
const subTex = n => n.replace(/^([A-Z])(\d)$/, '$1_$2');
function bdAdvSVG(spec, vals) {
  const lbl = n => {
    if (/^B\d$/.test(n) && vals[n]) { const tf = vals[n], d = P.trim(tf.d); return d.length === 1 && d[0] === 1 ? { a: polyStr(tf.n) } : { a: polyStr(tf.n), b: polyStr(tf.d) }; }
    return { a: n.replace('*', '').replace(/(\d)/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]) };
  };
  const k = {
    B: (x, y, n, w = 56) => { const L = lbl(n); return `<rect x="${x - w / 2}" y="${y - 17}" width="${w}" height="34" class="bdbox"/>` + (L.b ? `<text x="${x}" y="${y - 3}" text-anchor="middle" class="bdt">${esc(L.a)}</text><line x1="${x - 10}" x2="${x + 10}" y1="${y + 1}" y2="${y + 1}" class="lnt"/><text x="${x}" y="${y + 14}" text-anchor="middle" class="bdt">${esc(L.b)}</text>` : `<text x="${x}" y="${y + 5}" text-anchor="middle" class="bdt">${esc(L.a)}</text>`); },
    S: (x, y, sg) => `<circle cx="${x}" cy="${y}" r="11" class="bdsum"/><path d="M${x - 7.8} ${y - 7.8}L${x + 7.8} ${y + 7.8}M${x - 7.8} ${y + 7.8}L${x + 7.8} ${y - 7.8}" class="lnt"/>` + Object.entries(sg).map(([side, v]) => { const p = { l: [x - 19, y - 6], t: [x + 9, y - 14], b: [x + 9, y + 24], r: [x + 14, y - 8] }[side]; return `<text x="${p[0]}" y="${p[1]}" class="bdsg">${v}</text>`; }).join(''),
    W: (pts, arrow = 1) => `<path d="M${pts.map(p => p.join(' ')).join('L')}" class="ln" ${arrow ? 'marker-end="url(#ah2)"' : ''}/>`,
    D: (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" fill="var(--ink)"/>`,
    T: (x, y, s) => `<text x="${x}" y="${y}" class="bdt it">${s}</text>`,
  };
  return `<defs><marker id="ah2" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink)"/></marker></defs>` + spec.draw(k);
}
/* solve the signal equations for C/R: clear the denominators row by row, then Cramer's rule with polynomial determinants */
function bdSolve(spec, vals) {
  const sigs = Object.keys(spec.eqs), n = sigs.length, idx = Object.fromEntries(sigs.map((s, i) => [s, i]));
  const one = { n: [1], d: [1] }, zero = { n: [0], d: [1] };
  const gain = b => b ? b.split('*').reduce((acc, x) => R.mul(acc, vals[x]), one) : one;
  const A = sigs.map((_, i) => sigs.map((_, j) => i === j ? one : zero)), bv = sigs.map(() => zero);
  sigs.forEach((sg, i) => spec.eqs[sg].forEach(([c, blk, src]) => {
    const g = R.minreal(R.mul({ n: [c], d: [1] }, gain(blk)));
    if (src === 'R') bv[i] = R.minreal(R.add(bv[i], g)); else A[i][idx[src]] = R.minreal(R.sub(A[i][idx[src]], g));
  }));
  // multiply every row by the product of its distinct denominators -> polynomial matrix
  const key = p => P.trim(p).map(v => +v.toPrecision(10)).join(',');
  const PA = [], Pb = [];
  for (let i = 0; i < n; i++) {
    const dens = {}; [...A[i], bv[i]].forEach(r => { const d = P.trim(r.d); if (!(d.length === 1)) dens[key(d)] = d; });
    const L = Object.values(dens).reduce((acc, d) => P.mul(acc, d), [1]);
    const toP = r => { const q = R.minreal(R.mul(r, { n: L, d: [1] })); return P.mul(q.n, [1 / P.trim(q.d)[0]]).slice(0); };
    PA.push(A[i].map(toP)); Pb.push(toP(bv[i]));
  }
  const det = M => {
    const m = M.length; if (m === 1) return M[0][0];
    let s = [0];
    for (let j = 0; j < m; j++) {
      if (P.trim(M[0][j]).every(v => Math.abs(v) < 1e-14)) continue;
      const minor = M.slice(1).map(r => r.filter((_, k) => k !== j));
      const term = P.mul(M[0][j], det(minor));
      s = j % 2 ? P.sub(s, term) : P.add(s, term);
    }
    return s;
  };
  const D = det(PA), ci = idx.C;
  if (P.trim(D).every(v => Math.abs(v) < 1e-12)) throw new Error('The diagram equations are singular');
  const N = det(PA.map((r, i) => r.map((e, j) => j === ci ? Pb[i] : e)));
  return R.minreal({ n: N, d: D });
}
function bdSVG(kind, sg) {
  const box = (x, y, l, w = 70) => `<rect x="${x}" y="${y - 20}" width="${w}" height="40" rx="6" fill="var(--panel2)" stroke="var(--pri)" stroke-width="2"/><text x="${x + w / 2}" y="${y + 5}" text-anchor="middle" class="lbl-i">${l}</text>`;
  const sum = (x, y, signs = '+−') => `<circle cx="${x}" cy="${y}" r="12" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/><text x="${x - 20}" y="${y - 8}" class="lbl-s">${signs[0]}</text><text x="${x + 5}" y="${y + 28}" class="lbl-s">${signs[1]}</text>`;
  const ar = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" class="mech" marker-end="url(#ah)"/>`;
  const pl = pts => `<path d="M${pts.map(p => p.join(' ')).join(' L')}" class="mech" marker-end="url(#ah)"/>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="var(--ink)"/>`;
  const s1 = sg[0] === '+' ? '+' : '−', s2 = sg[1] === '+' ? '+' : '−';
  let g = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink)"/></marker></defs>`;
  const y = 70;
  if (kind === 'series') g += `<text x="10" y="${y - 10}" class="lbl-s">R(s)</text>` + ar(10, y, 150, y) + box(150, y, 'G₁') + ar(220, y, 320, y) + box(320, y, 'G₂') + ar(390, y, 560, y) + `<text x="520" y="${y - 10}" class="lbl-s">C(s)</text>`;
  if (kind === 'parallel') g += `<text x="10" y="${y + 20}" class="lbl-s">R(s)</text>` + `<path d="M10 ${y + 30} L140 ${y + 30}" class="mech"/>` + dot(140, y + 30) + pl([[140, y + 30], [140, y - 10], [230, y - 10]]) + box(230, y - 10, 'G₁') + pl([[140, y + 30], [140, y + 70], [230, y + 70]]) + box(230, y + 70, 'G₂') + pl([[300, y - 10], [420, y - 10], [420, y + 18]]) + pl([[300, y + 70], [420, y + 70], [420, y + 42]]) + sum(420, y + 30, '++') + ar(432, y + 30, 560, y + 30) + `<text x="520" y="${y + 20}" class="lbl-s">C(s)</text>`;
  if (kind === 'feedback') g += `<text x="10" y="${y - 10}" class="lbl-s">R(s)</text>` + ar(10, y, 128, y) + sum(140, y, '+' + s1) + ar(152, y, 250, y) + box(250, y, 'G₁') + ar(320, y, 560, y) + dot(460, y) + pl([[460, y], [460, y + 80], [330, y + 80]]) + box(260, y + 80, 'H₁') + pl([[260, y + 80], [140, y + 80], [140, y + 12]]) + `<text x="520" y="${y - 10}" class="lbl-s">C(s)</text>`;
  if (kind === 'nested') g += `<text x="6" y="${y - 10}" class="lbl-s">R(s)</text>` + ar(6, y, 58, y) + sum(70, y, '+' + s2) + ar(82, y, 120, y) + box(120, y, 'G₁', 60) + ar(180, y, 228, y) + sum(240, y, '+' + s1) + ar(252, y, 300, y) + box(300, y, 'G₂', 60) + ar(360, y, 560, y) + dot(420, y) + pl([[420, y], [420, y + 60], [370, y + 60]]) + box(300, y + 60, 'H₁', 60) + pl([[300, y + 60], [240, y + 60], [240, y + 12]]) + dot(500, y) + pl([[500, y], [500, y + 120], [330, y + 120]]) + box(260, y + 120, 'H₂', 70) + pl([[260, y + 120], [70, y + 120], [70, y + 12]]) + `<text x="525" y="${y - 10}" class="lbl-s">C(s)</text>`;
  if (kind === 'parfb') g += `<text x="6" y="${y + 20}" class="lbl-s">R(s)</text>` + ar(6, y + 30, 88, y + 30) + sum(100, y + 30, '+' + s1) + `<path d="M112 ${y + 30} L170 ${y + 30}" class="mech"/>` + dot(170, y + 30) + pl([[170, y + 30], [170, y - 10], [220, y - 10]]) + box(220, y - 10, 'G₁') + pl([[170, y + 30], [170, y + 70], [220, y + 70]]) + box(220, y + 70, 'G₂') + pl([[290, y - 10], [370, y - 10], [370, y + 18]]) + pl([[290, y + 70], [370, y + 70], [370, y + 42]]) + sum(370, y + 30, '++') + ar(382, y + 30, 560, y + 30) + dot(470, y + 30) + pl([[470, y + 30], [470, y + 130], [330, y + 130]]) + box(260, y + 130, 'H₁') + pl([[260, y + 130], [100, y + 130], [100, y + 42]]) + `<text x="525" y="${y + 20}" class="lbl-s">C(s)</text>`;
  if (kind === 'cascade3') g += `<text x="2" y="${y - 10}" class="lbl-s">R</text>` + ar(2, y, 38, y) + sum(50, y, '+' + s2) + ar(62, y, 92, y) + box(92, y, 'G₁', 56) + ar(148, y, 178, y) + sum(190, y, '+' + s1) + ar(202, y, 232, y) + box(232, y, 'G₂', 56) + ar(288, y, 330, y) + box(330, y, 'G₃', 56) + ar(386, y, 560, y) + dot(310, y) + pl([[310, y], [310, y + 60], [280, y + 60]]) + box(224, y + 60, 'H₁', 56) + pl([[224, y + 60], [190, y + 60], [190, y + 12]]) + dot(470, y) + pl([[470, y], [470, y + 120], [330, y + 120]]) + box(260, y + 120, 'H₂', 70) + pl([[260, y + 120], [50, y + 120], [50, y + 12]]) + `<text x="535" y="${y - 10}" class="lbl-s">C</text>`;
  return g;
}
PAGES.push({
  id: 'tool-block', sec: 'tool', group: 'Modelling', title: 'Block diagrams', icon: 'blocks',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Block diagrams', title: 'Block diagram reduction',
      intro: 'Any block diagram reduces with three rules: blocks in series multiply, blocks in parallel add, and a feedback loop becomes ' + itx('\\dfrac{G}{1 \\pm GH}') + '. Choose a structure, type each block’s transfer function, and follow the reduction step by step.',
      controls: `<h3>Diagram</h3>
        ${select({ id: 'kind', label: 'Structure', value: 'nested', options: Object.entries(BD_T).map(([k, v]) => [k, v.name]).concat(Object.entries(BD_ADV).map(([k, v]) => [k, v.name])) })}
        ${grp('feedback nested parfb cascade3', select({ id: 's1', label: 'Inner / main feedback sign', value: '-', options: [['-', 'Negative (−)'], ['+', 'Positive (+)']] }))}
        ${grp('nested cascade3', select({ id: 's2', label: 'Outer feedback sign', value: '-', options: [['-', 'Negative (−)'], ['+', 'Positive (+)']] }))}
        ${Object.keys(BD_DEF).map(b => { const modes = Object.entries(BD_T).filter(([, v]) => v.blocks.includes(b)).map(([k]) => k).concat(Object.entries(BD_ADV).filter(([, v]) => bdBlocks(v).includes(b)).map(([k]) => k)); return modes.length ? grp(modes.join(' '), textField({ id: b, label: b.replace(/(\d)/, d => '₀₁₂₃₄₅₆₇₈₉'[d]) + '(s)', value: BD_DEF[b] })) : ''; }).join('')}
        <p class="hint full">${exprHint}</p><p class="err full" id="err"></p>`,
      visual: `<div class="stage bd"><svg id="bd" viewBox="0 0 590 240" role="img" aria-label="Block diagram"></svg></div>` + chartHTML('ch', 'Step response of C(s)/R(s)') + '<div class="mets" id="mets"></div>',
    });
    let lastKind = 'nested';
    const update = () => {
      const kind = sel('kind'); showModes(main, kind);
      $$('[data-modes]', main).forEach(e => { if (e.querySelector('#s1') || e.querySelector('#s2')) e.style.display = BD_ADV[kind] ? 'none' : e.style.display; });
      if (kind !== lastKind) { const d = { ...BD_DEF, ...((BD_ADV[kind] || {}).def || {}) }; for (const b in d) { const el = $('#' + b); if (el) el.value = d[b]; } lastKind = kind; }
      if (BD_ADV[kind]) return advUpdate(kind);
      const s1 = sel('s1') === '+' ? -1 : 1, s2 = sel('s2') === '+' ? -1 : 1;
      const sgS = (sel('s1') === '+' ? '+' : '-') + (sel('s2') === '+' ? '+' : '-');
      $('#bd').innerHTML = bdSVG(kind, sgS);
      let B = {};
      try { for (const k of BD_T[kind].blocks) B[k] = parseTF(txt(k)); errBox('err'); }
      catch (e) { errBox('err', e); return; }
      const steps = [], fbT = (sg) => sg === 1 ? '1 +' : '1 -';
      let T, mat = '';
      const def = BD_T[kind].blocks.map(k => `${k} = ${tfM(B[k])};`).join('\n');
      if (kind === 'series') {
        T = R.minreal(R.mul(B.G1, B.G2));
        steps.push(['Series: multiply', `T(s) = G_1G_2 = ${tfTex(T)}`]);
        mat = 'T = series(G1, G2)        % same as G1*G2';
      } else if (kind === 'parallel') {
        T = R.minreal(R.add(B.G1, B.G2));
        steps.push(['Parallel: add', `T(s) = G_1 + G_2 = ${tfTex(T)}`]);
        mat = 'T = parallel(G1, G2)      % same as G1 + G2';
      } else if (kind === 'feedback') {
        T = R.feedback(B.G1, B.H1, s1);
        steps.push(['Feedback loop', `T(s) = \\dfrac{G_1}{${fbT(s1)} G_1H_1} = ${tfTex(T)}`]);
        mat = `T = feedback(G1, H1${s1 === -1 ? ', +1' : ''})   % ${s1 === -1 ? 'positive' : 'negative'} feedback`;
      } else if (kind === 'nested') {
        const inner = R.feedback(B.G2, B.H1, s1);
        steps.push(['1 · Reduce the inner loop', `G_a = \\dfrac{G_2}{${fbT(s1)} G_2H_1} = ${tfTex(inner)}`]);
        const fwd = R.minreal(R.mul(B.G1, inner));
        steps.push(['2 · Series with G₁', `G_b = G_1G_a = ${tfTex(fwd)}`]);
        T = R.feedback(fwd, B.H2, s2);
        steps.push(['3 · Close the outer loop', `T(s) = \\dfrac{G_b}{${fbT(s2)} G_bH_2} = ${tfTex(T)}`]);
        mat = `Ga = feedback(G2, H1${s1 === -1 ? ', +1' : ''});   % inner loop
Gb = series(G1, Ga);                % forward path
T  = feedback(Gb, H2${s2 === -1 ? ', +1' : ''})    % outer loop`;
      } else if (kind === 'parfb') {
        const par = R.minreal(R.add(B.G1, B.G2));
        steps.push(['1 · Add the parallel blocks', `G_a = G_1 + G_2 = ${tfTex(par)}`]);
        T = R.feedback(par, B.H1, s1);
        steps.push(['2 · Close the loop', `T(s) = \\dfrac{G_a}{${fbT(s1)} G_aH_1} = ${tfTex(T)}`]);
        mat = `Ga = parallel(G1, G2);
T  = feedback(Ga, H1${s1 === -1 ? ', +1' : ''})`;
      } else {
        const g23 = R.minreal(R.mul(B.G2, B.G3));
        steps.push(['1 · Move the pick-off point', 'H_1 \\text{ takes its signal between } G_2 \\text{ and } G_3, \\text{ so the inner loop is } G_2 \\text{ with } H_1']);
        const inner = R.feedback(B.G2, B.H1, s1);
        steps.push(['2 · Reduce the inner loop', `G_a = \\dfrac{G_2}{${fbT(s1)} G_2H_1} = ${tfTex(inner)}`]);
        const fwd = R.minreal(R.mul(R.mul(B.G1, inner), B.G3));
        steps.push(['3 · Series G₁ · G_a · G₃', `G_b = ${tfTex(fwd)}`]);
        T = R.feedback(fwd, B.H2, s2);
        steps.push(['4 · Close the outer loop', `T(s) = \\dfrac{G_b}{${fbT(s2)} G_bH_2} = ${tfTex(T)}`]);
        mat = `Ga = feedback(G2, H1${s1 === -1 ? ', +1' : ''});    % inner loop
Gb = G1*Ga*G3;                      % forward path
T  = feedback(Gb, H2${s2 === -1 ? ', +1' : ''})`;
        void g23;
      }
      setEqs(steps.map(([h, t]) => eqCard(h, t)).join('') + eqCard('Closed-loop poles', poleList(T.d), isStable(T.d) ? 'All poles are in the left half-plane: the closed loop is stable.' : 'At least one pole is not in the left half-plane: the closed loop is not stable.'));
      if (R.proper(T)) {
        const sim = simTF(T, 'step');
        chart($('#ch'), { series: [{ x: sim.t, y: sim.y, name: 'c(t)' }], ylabel: 'Output' });
        const st = isStable(T.d), si = st ? stepInfo(sim.t, sim.y, R.dcgain(T)) : null;
        $('#mets').innerHTML = metrics([['DC gain', st ? fmt(R.dcgain(T)) : '—'], ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'], ['Settling (2%)', si ? fmt(si.settle, 3) + ' s' : '—'], ['Stable?', st ? 'yes' : 'no']]);
      }
      setMatlab('mcode', `% Block diagram reduction
${def}
${mat}
T = minreal(T)          % cancel common poles and zeros
pole(T)
step(T); grid on`);
    };
    function advUpdate(kind) {
      const spec = BD_ADV[kind], names = bdBlocks(spec), vals = {};
      try { for (const b of names) vals[b] = parseTF(txt(b)); errBox('err'); }
      catch (e) { errBox('err', e); return; }
      $('#bd').innerHTML = bdAdvSVG(spec, vals);
      let T;
      try { T = bdSolve(spec, vals); } catch (e) { errBox('err', e); return; }
      const sigTex = n => n === 'R' || n === 'C' ? n : n.replace(/^([A-Z])(\d)$/, '$1_$2');
      const blkTex = b => b ? b.split('*').map(x => /^B\d$/.test(x) ? `\\left(${tfTex(vals[x])}\\right)` : subTex(x)).join('') : '';
      const eqTex = Object.entries(spec.eqs).map(([sg, terms]) => `${sigTex(sg)} = ${terms.map(([c, b, src], i) => `${c < 0 ? '-' : (i ? '+' : '')} ${blkTex(b)}${sigTex(src)}`).join(' ')}`);
      const loops = Object.keys(spec.eqs).length;
      setEqs(eqCard('1 · One equation per summing point and block output', eqTex, 'Each signal is named where it leaves a summing junction or a block; R is the input and C the output.') +
        eqCard('2 · Solve the equations together', `\\dfrac{C(s)}{R(s)} = ${tfTex(T)}`, `Eliminating the ${loops - 1} internal signals gives the same answer as moving summing points and pick-offs and reducing the loops one by one.`) +
        eqCard('Closed-loop poles', poleList(T.d), isStable(T.d) ? 'All poles are in the left half-plane: the closed loop is stable.' : 'At least one pole is not in the left half-plane: the closed loop is not stable.'));
      if (R.proper(T)) {
        const sim = simTF(T, 'step');
        chart($('#ch'), { series: [{ x: sim.t, y: sim.y, name: 'c(t)' }], ylabel: 'Output' });
        const st = isStable(T.d), si = st ? stepInfo(sim.t, sim.y, R.dcgain(T)) : null;
        $('#mets').innerHTML = metrics([['DC gain', st ? fmt(R.dcgain(T)) : '—'], ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'], ['Settling (2%)', si && isFinite(si.settle) ? fmt(si.settle, 3) + ' s' : '—'], ['Stable?', st ? 'yes' : 'no']]);
      } else { chart($('#ch'), { series: [] }); $('#mets').innerHTML = metrics([['Note', 'improper T(s)', 'no step plot']]); }
      const sigs = Object.keys(spec.eqs);
      setMatlab('mcode', `% Block diagram solved as simultaneous signal equations
syms s R ${sigs.join(' ')}
${names.map(b => `${b} = poly2sym(${vecM(vals[b].n)}, s)/poly2sym(${vecM(vals[b].d)}, s);`).join('\n')}
eqns = [${Object.entries(spec.eqs).map(([sg, terms]) => `${sg} == ${terms.map(([c, b, src], i) => `${c < 0 ? '-' : (i ? '+' : '')} ${b ? b + '*' : ''}${src}`).join(' ')}`).join('; ...\n        ')}];
sol = solve(eqns, [${sigs.join(' ')}]);
T = simplify(sol.C/R)                     % C(s)/R(s)
[n, d] = numden(T);
T = minreal(tf(sym2poly(n), sym2poly(d)))
step(T); grid on`);
    }
    if (window.BD_PRESET) {
      const pr = window.BD_PRESET; window.BD_PRESET = null;
      const k = $('#kind', main); if (k) k.value = 'feedback'; lastKind = 'feedback';
      for (const id of ['G1', 'H1']) { const el = $('#' + id, main); if (el && pr[id]) el.value = pr[id]; }
    }
    wire(main, update); update();
  },
});

/* ---------- 3. TF <-> SS ---------- */
PAGES.push({
  id: 'tool-statespace', sec: 'tool', group: 'Modelling', title: 'TF ↔ state space', icon: 'matrix',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · State space', title: 'Transfer function ↔ state space',
      intro: 'A state-space model ẋ = Ax + Bu, y = Cx + Du writes an nth-order system as n first-order equations. Going back, G(s) = C(sI − A)⁻¹B + D, and the poles are the eigenvalues of A.',
      controls: `<h3>Convert</h3>
        ${seg({ id: 'dir', label: 'Direction', value: 'tf2ss', options: [['tf2ss', 'TF → SS'], ['ss2tf', 'SS → TF']] })}
        ${grp('tf2ss', textField({ id: 'G', label: 'G(s) =', value: '(s+3)/(s^3+6s^2+11s+6)' }) + `<p class="hint full">${exprHint}</p>`)}
        ${grp('ss2tf', `<div class="ctl wide"><label for="A">A</label><textarea id="A" rows="3">0 1; -2 -3</textarea></div><div class="ctl wide"><label for="B">B</label><textarea id="B" rows="2">0; 1</textarea></div><div class="ctl wide"><label for="Cm">C</label><textarea id="Cm" rows="1">1 0</textarea></div><div class="ctl wide"><label for="Dm">D</label><textarea id="Dm" rows="1">0</textarea></div><p class="hint full">Separate rows with ; (or new lines) and numbers with spaces, as in MATLAB.</p>`)}
        <p class="err full" id="err"></p>`,
      visual: chartHTML('ch', 'Step response') + '<div class="mets" id="mets"></div>',
    });
    $$('textarea', main).forEach(t => t.addEventListener('input', () => update()));
    const update = () => {
      const dir = sel('dir'); showModes(main, dir);
      let A, B, Cm, Dm, tfs;
      try {
        if (dir === 'tf2ss') {
          const G = parseTF(txt('G'));
          const ss = tf2ss(G.n, G.d);
          ({ A, B } = ss); Cm = ss.C; Dm = ss.D; tfs = [G];
          if (!ss.n) throw new Error('G(s) has no dynamics (it is a constant)');
        } else {
          A = parseMat(txt('A')); B = parseMat(txt('B')); Cm = parseMat(txt('Cm')); Dm = parseMat(txt('Dm'));
          const n = A.length;
          if (A[0].length !== n) throw new Error('A must be square');
          if (B.length !== n) throw new Error('B needs ' + n + ' rows');
          if (Cm[0].length !== n) throw new Error('C needs ' + n + ' columns');
          if (Dm.length !== Cm.length) Dm = Cm.map(() => [Dm[0][0] || 0]);
          tfs = ss2tf(A, B, Cm, Dm, 0);
        }
        errBox('err');
      } catch (e) { errBox('err', e); return; }
      const charP = tfs[0].d;
      let eqs = eqCard('State-space model', `\\dot{\\mathbf x} = ${matTex(A)}\\mathbf x + ${matTex(B)}u`, '') +
        eqCard('Output equation', `y = ${matTex(Cm)}\\mathbf x + ${matTex(Dm)}u`);
      eqs += eqCard('Transfer function', tfs.map((tf, i) => `${tfs.length > 1 ? `G_{${i + 1}}(s)` : 'G(s)'} = C(sI-A)^{-1}B + D = ${tfTex(tf)}`));
      const eig = P.roots(dir === 'tf2ss' ? charP : ss2tfChar(A));
      eqs += eqCard('Characteristic equation and eigenvalues', [`|sI - A| = ${polyTex(dir === 'tf2ss' ? charP : ss2tfChar(A))} = 0`, `\\lambda = ${eig.map(r => cTex(r)).join(',\\; ')}`], dir === 'tf2ss' ? 'This is the controller canonical form, the same one MATLAB’s tf2ss returns.' : '');
      setEqs(eqs);
      const sims = tfs.filter(R.proper).map(tf => simTF(tf, 'step'));
      chart($('#ch'), { series: sims.map((s, i) => ({ x: s.t, y: s.y, name: tfs.length > 1 ? 'y' + (i + 1) : 'y(t)' })), ylabel: 'Output' });
      const st = isStable(tfs[0].d);
      $('#mets').innerHTML = metrics([['Order n', A.length], ['Stable?', st ? 'yes' : 'no'], ['DC gain', st ? fmt(R.dcgain(tfs[0])) : '—']]);
      setMatlab('mcode', dir === 'tf2ss' ? `% Transfer function to state space
num = ${vecM(tfs[0].n)};
den = ${vecM(tfs[0].d)};
[A, B, C, D] = tf2ss(num, den)    % controller canonical form
sys = ss(A, B, C, D);
eig(A)                            % = poles of G(s)
step(sys); grid on` : `% State space to transfer function
A = ${matM(A)};
B = ${matM(B)};
C = ${matM(Cm)};
D = ${matM(Dm)};
[num, den] = ss2tf(A, B, C, D)    % G(s) = C(sI-A)^-1 B + D
G = tf(num, den)
eig(A)                            % poles
% symbolic check
syms s
Gs = simplify(C*inv(s*eye(${A.length}) - A)*B + D)
step(ss(A, B, C, D)); grid on`);
    };
    wire(main, update); update();
  },
});
function ss2tfChar(A) {
  const n = A.length; const a = [1]; let N = M.eye(n);
  for (let k = 1; k <= n; k++) { const AN = M.mul(A, N); const ck = -M.trace(AN) / k; a.push(ck); N = M.add(AN, M.scale(M.eye(n), ck)); }
  return a;
}

/* ---------- 4. Time response ---------- */
PAGES.push({
  id: 'tool-response', sec: 'tool', group: 'Analysis', title: 'Time response', icon: 'wave',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Time response', title: 'First- and second-order time response',
      intro: 'The total response is the forced part plus the natural part, and the poles set the natural part. A first-order system is fixed by its time constant T. A second-order system is fixed by its natural frequency ωₙ and damping ratio ζ, which set rise time, peak time, overshoot and settling time.',
      controls: `<h3>System</h3>
        ${seg({ id: 'ord', label: 'Order', value: '2', options: [['1', 'First order'], ['2', 'Second order']] })}
        ${slider({ id: 'K', label: 'Gain K', min: 0.1, max: 10, value: 1, log: true })}
        ${grp('1', slider({ id: 'T', label: 'Time constant T', unit: 's', min: 0.01, max: 20, value: 1, log: true }))}
        ${grp('2', slider({ id: 'wn', label: 'Natural frequency ωₙ', unit: 'rad/s', min: 0.1, max: 50, value: 3, log: true }) + slider({ id: 'z', label: 'Damping ratio ζ', min: 0, max: 3, value: 0.6, step: 0.01 }) + `<div class="ctl full"><label><input type="checkbox" id="cmp"> Compare ζ = 0, 0.2, 0.5, 0.7, 1, 2</label></div>`)}
        ${inputSeg()}
        ${grp('2', `<div class="card full" style="background:var(--bg);padding:12px"><h3 style="font-size:15.5px">Design from specs</h3>
          ${slider({ id: 'Mp', label: 'Max overshoot M<sub>p</sub>', unit: '%', min: 0.5, max: 90, value: 20 })}
          ${slider({ id: 'tp', label: 'Peak time t<sub>p</sub>', unit: 's', min: 0.05, max: 20, value: 1, log: true })}
          <p class="hint" id="dz"></p><button type="button" class="btn ghost" id="use">Use these ζ and ωₙ</button></div>`)}`,
      visual: chartHTML('ch', 'Response') + '<div class="mets" id="mets"></div>' + `<div class="chartbox" id="spbox"><h3>Poles in the s-plane</h3><div class="chart" id="sp"></div></div>`,
    });
    const designVals = () => { const mp = num('Mp') / 100, l = Math.log(mp); const z = -l / Math.sqrt(Math.PI ** 2 + l * l); const wn = Math.PI / (num('tp') * Math.sqrt(1 - z * z)); return { z, wn }; };
    $('#use').addEventListener('click', () => { const d = designVals(); setSlider('z', +d.z.toFixed(3)); setSlider('wn', +d.wn.toPrecision(4)); update(); });
    const update = () => {
      const ord = sel('ord'); showModes(main, ord);
      const inp = sel('inp'), K = num('K');
      $('#spbox').style.display = ord === '2' ? '' : 'none';
      if (ord === '1') {
        const T = num('T'), tf = R.make([K], [T, 1]);
        const tEnd = Math.max(5 * T, 0.05), sim = simTF(tf, inp, tEnd);
        const series = [{ x: sim.t, y: sim.y, name: 'c(t)' }];
        if (inp !== 'impulse') series.push({ x: sim.t, y: sim.t.map(t => inp === 'step' ? 1 : t), name: 'r(t)', dash: true, color: '#7aa6d8' });
        chart($('#ch'), { series, ylabel: 'Output', vlines: [{ x: T, label: 'T' }, { x: 4 * T, label: '4T' }], hlines: inp === 'step' ? [{ y: 0.632 * K, label: '63.2%' }] : [] });
        $('#mets').innerHTML = (inp !== 'step' ? '<p class="mets-note">Unit-step specifications: they describe the response to a step, whatever input is shown in the chart.</p>' : '') + metrics([['Time constant T', fmt(T) + ' s'], ['Rise time (10–90%)', fmt(2.197 * T, 3) + ' s', '≈ 2.2T'], ['Settling (2%)', fmt(4 * T, 3) + ' s', '4T'], [inp === 'ramp' ? 'Steady ramp error' : 'Final value', inp === 'ramp' ? (K === 1 ? fmt(T) : '∞ (K ≠ 1)') : inp === 'step' ? fmt(K) : '0']]);
        setEqs(eqCard('General form', `G(s) = \\dfrac{C(s)}{R(s)} = \\dfrac{K}{Ts+1} = ${tfTex(tf)}`, `Pole at ${itx(`s = -\\dfrac{1}{T} = ${texNum(-1 / T)}`)}.`) +
          eqCard('Responses', [`\\text{step: } c(t) = K\\left(1 - e^{-t/T}\\right)`, `\\text{impulse: } c(t) = \\dfrac{K}{T}e^{-t/T}`, `\\text{ramp: } c(t) = K\\left(t - T + Te^{-t/T}\\right)`], 'At t = T the step response reaches 63.2% of its final value; at 4T it is within 2%.'));
        setMatlab('mcode', `% First-order system
K = ${fmtM(K)};  T = ${fmtM(T)};
G = tf(K, [T 1])
${matInput(inp, 'G', 1, tEnd)}`);
        return;
      }
      const wn = num('wn'), z = num('z'), tf = R.make([K * wn * wn], [1, 2 * z * wn, wn * wn]);
      const d = designVals(); $('#dz').textContent = `ζ = ${fmt(d.z, 3)}, ωₙ = ${fmt(d.wn, 3)} rad/s`;
      const tEnd = autoTime(tf.d), sim = simTF(tf, inp, tEnd);
      const series = [];
      if ($('#cmp').checked) [0, 0.2, 0.5, 0.7, 1, 2].forEach((zz, k) => { const s2 = simTF(R.make([K * wn * wn], [1, 2 * zz * wn, wn * wn]), inp, tEnd); series.push({ x: s2.t, y: s2.y, name: 'ζ = ' + zz, color: PALETTE[k % 6], width: 1.6 }); });
      series.push({ x: sim.t, y: sim.y, name: `ζ = ${fmt(z, 3)}`, color: 'var(--ink)', width: 2.6 });
      if (inp !== 'impulse') series.push({ x: sim.t, y: sim.t.map(t => inp === 'step' ? 1 : t), name: 'r(t)', dash: true, color: '#7aa6d8' });
      const wd = wn * Math.sqrt(Math.max(0, 1 - z * z)), beta = Math.acos(Math.min(1, z));
      const under = z > 0 && z < 1;
      const tr = under ? (Math.PI - beta) / wd : NaN, tp = z >= 0 && z < 1 ? Math.PI / wd : NaN, Mp = z === 0 ? 1 : under ? Math.exp(-z * Math.PI / Math.sqrt(1 - z * z)) : 0;
      /* settling time measured on the simulated unit-step response (2% band), valid for every ζ */
      const stepSim = simTF(tf, 'step', Math.max(tEnd, z > 0 ? 12 / (Math.min(z, 1) * wn) : tEnd)), ts = z > 0 ? stepInfo(stepSim.t, stepSim.y, K).settle : Infinity, tsApprox = under ? 4 / (z * wn) : NaN;
      chart($('#ch'), { series, ylabel: 'Output', vlines: inp === 'step' ? [].concat(under ? [{ x: tp, label: 'tₚ' }] : []).concat(isFinite(ts) && z > 0 ? [{ x: ts, label: 'tₛ' }] : []) : [], hlines: inp === 'step' ? [{ y: K * 1.02 }, { y: K * 0.98 }] : [] });
      const kind = z === 0 ? 'undamped' : z < 1 ? 'underdamped' : z === 1 ? 'critically damped' : 'overdamped';
      $('#mets').innerHTML = (inp !== 'step' ? '<p class="mets-note">Unit-step specifications: they describe the response to a step, whatever input is shown in the chart.</p>' : '') + metrics([['Type', kind], ['ω<sub>d</sub>', fmt(wd, 3) + ' rad/s'], ['Rise t<sub>r</sub>', under ? fmt(tr, 3) + ' s' : '—', '0–100%'], ['Peak t<sub>p</sub>', isFinite(tp) ? fmt(tp, 3) + ' s' : '—'], ['Overshoot M<sub>p</sub>', fmt(Mp * 100, 3) + ' %'], ['Settling t<sub>s</sub> (2%)', isFinite(ts) ? fmt(ts, 3) + ' s' : '∞', under ? 'from the response; ' + itx('\\dfrac{4}{\\zeta\\omega_n}') + ' ≈ ' + fmt(tsApprox, 3) + ' s' : 'from the response']]);
      const poles = P.roots(tf.d);
      const lim = Math.max(1, ...poles.map(p => Math.max(Math.abs(p.re), Math.abs(p.im)))) * 1.4;
      const ang = Math.acos(Math.min(1, z));
      chart($('#sp'), { series: under ? [{ x: [0, -lim * Math.cos(ang)], y: [0, lim * Math.sin(ang)], dash: true, color: '#7aa6d8', name: 'ζ line, θ = cos⁻¹ζ' }, { x: [0, -lim * Math.cos(ang)], y: [0, -lim * Math.sin(ang)], dash: true, color: '#7aa6d8' }] : [], points: poles.map(p => ({ x: p.re, y: p.im, shape: 'x', color: 'var(--warn)' })), xmin: -lim, xmax: lim * 0.4, ymin: -lim, ymax: lim, xlabel: 'Real axis σ', ylabel: 'Imaginary axis jω', height: 280, equal: true });
      setEqs(eqCard('Standard form', `G(s) = \\dfrac{K\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2} = ${tfTex(tf)}`, `Poles: s = −ζωₙ ± jωₙ√(1−ζ²) = ${poles.map(p => cStr(p, 3)).join(', ')}.`) +
        eqCard('Specifications (underdamped, unit step)', [`t_r = \\dfrac{\\pi - \\beta}{\\omega_d},\\quad \\beta = \\cos^{-1}\\zeta,\\qquad t_p = \\dfrac{\\pi}{\\omega_d}`, `M_p = e^{-\\zeta\\pi/\\sqrt{1-\\zeta^2}},\\qquad t_s = \\dfrac{4}{\\zeta\\omega_n}\\ (2\\%)\\quad \\dfrac{3}{\\zeta\\omega_n}\\ (5\\%)`]) +
        eqCard('From specs back to ζ and ωₙ', `\\zeta = \\dfrac{-\\ln M_p}{\\sqrt{\\pi^2 + \\ln^2 M_p}},\\qquad \\omega_n = \\dfrac{\\pi}{t_p\\sqrt{1-\\zeta^2}}`, 'Use the “Design from specs” box to get ζ and ωₙ for a required overshoot and peak time.'));
      setMatlab('mcode', `% Second-order system
K = ${fmtM(K)}; wn = ${fmtM(wn)}; zeta = ${fmtM(z)};
G = tf(K*wn^2, [1 2*zeta*wn wn^2])
pole(G)
${matInput(inp, 'G', 1, tEnd)}
% unit-step specifications
S = stepinfo(G, 'SettlingTimeThreshold', 0.02)   % measured values, valid for any zeta
if zeta > 0 && zeta < 1                 % closed-form formulas: underdamped only
    wd = wn*sqrt(1 - zeta^2);
    beta = acos(zeta);
    tr = (pi - beta)/wd                 % 0-100% rise time
    tp = pi/wd
    Mp = exp(-zeta*pi/sqrt(1 - zeta^2))*100   % percent
    ts = 4/(zeta*wn)                    % 2% estimate
end
% design from specs
Mp_req = ${fmtM(num('Mp') / 100)}; tp_req = ${fmtM(num('tp'))};
zeta_d = -log(Mp_req)/sqrt(pi^2 + log(Mp_req)^2)
wn_d = pi/(tp_req*sqrt(1 - zeta_d^2))`);
    };
    wire(main, update); update();
  },
});

/* ---------- 5. Routh-Hurwitz ---------- */
const ROUTH_MAT = `% Routh table (MATLAB has no built-in routh function)
function T = routh(p)
  n = length(p);  m = ceil(n/2);
  T = zeros(n, m);
  r1 = p(1:2:end);  r2 = p(2:2:end);
  T(1, 1:length(r1)) = r1;
  T(2, 1:length(r2)) = r2;
  for i = 3:n
    if all(T(i-1, :) == 0)            % row of zeros: auxiliary polynomial
      order = n - i + 2;
      T(i-1, :) = T(i-2, :) .* (order:-2:order-2*(m-1));
    end
    if T(i-1, 1) == 0                 % zero only in the first column
      T(i-1, 1) = 1e-6;               % epsilon
    end
    for j = 1:m-1
      T(i, j) = (T(i-1,1)*T(i-2,j+1) - T(i-2,1)*T(i-1,j+1)) / T(i-1,1);
    end
  end
end`;
PAGES.push({
  id: 'tool-routh', sec: 'tool', group: 'Analysis', title: 'Routh–Hurwitz', icon: 'table',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Stability', title: 'Routh–Hurwitz stability',
      intro: 'A system is stable when every closed-loop pole is in the left half of the s-plane. The Routh table answers that without solving for the roots: the number of sign changes in its first column equals the number of poles in the right half-plane.',
      controls: `<h3>Characteristic equation</h3>
        ${seg({ id: 'mode', label: 'Input', value: 'gain', options: [['poly', 'Polynomial'], ['gain', 'Unity feedback with gain K']] })}
        ${grp('poly', textField({ id: 'poly', label: 'Q(s) =', value: 's^5+2s^4+3s^3+6s^2+5s+3' }) + select({ id: 'ppre', label: 'Examples', value: '', options: [['', 'Choose…'], ['s^4+2s^3+3s^2+4s+5', 's⁴+2s³+3s²+4s+5 · two RHP roots'], ['s^5+2s^4+3s^3+6s^2+5s+3', 'zero in the first column (ε)'], ['s^5+7s^4+6s^3+42s^2+8s+56', 'entire row of zeros'], ['s^8+s^7+12s^6+22s^5+39s^4+59s^3+48s^2+38s+20', '8th order · row of zeros'], ['s^3+2s^2+3s+1', 'stable cubic']] }))}
        ${grp('gain', textField({ id: 'G', label: 'G(s) (without K) =', value: '1/(s(s+1)(s+2))' }) + slider({ id: 'K', label: 'Gain K', min: 0.01, max: 1e4, value: 2, log: true }))}
        <p class="hint full">${exprHint}</p><p class="err full" id="err"></p>`,
      visual: `<div class="card"><h3>Routh table</h3><div class="scroll"><table class="routh" id="rt"></table></div><p id="rnote" class="hint"></p></div><div class="mets" id="mets"></div>` + chartHTML('ch', 'Roots in the s-plane'),
    });
    $('#ppre').addEventListener('change', () => { if (sel('ppre')) { $('#poly').value = sel('ppre'); update(); } });
    const update = () => {
      const mode = sel('mode'); showModes(main, mode);
      let Q, G, range = null, K = num('K');
      try {
        if (mode === 'poly') { const r = parseExpr(txt('poly')); if (P.deg(r.d) > 0) throw new Error('Enter a polynomial'); Q = P.scale(r.n, 1 / r.d[0]); }
        else { G = parseTF(txt('G')); Q = P.add(G.d, P.scale(G.n, K)); range = stableKRange(G.n, G.d); }
        if (P.deg(Q) < 1) throw new Error('Degree must be at least 1');
        errBox('err');
      } catch (e) { errBox('err', e); return; }
      const rt = routh(Q);
      const cell = v => Math.abs(v) <= 1.01e-6 && v !== 0 ? 'ε' : fmt(v, 4);
      $('#rt').innerHTML = `<tbody>${rt.rows.map(r => `<tr><td class="pw">s<sup>${r.pow}</sup></td>${r.v.map((v, j) => `<td class="${j === 0 && v < 0 ? 'neg' : ''}">${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      const notes = rt.notes.map(nn => nn.type === 'eps' ? `Row s<sup>${nn.pow}</sup> started with 0, so it was replaced by a small ε > 0.` : `Row s<sup>${nn.pow}</sup> was all zeros. It was replaced by the derivative of the auxiliary polynomial ${esc(polyStr(nn.aux, nn.pow))}, whose roots are symmetric about the origin.`);
      $('#rnote').innerHTML = notes.join(' ') || 'No special cases.';
      const roots = P.roots(Q);
      const V = stabilityVerdict(Q), rhp = V.rhp, jw = V.jw, lhp = V.lhp, verdict = verdictTag(V);
      $('#mets').innerHTML = metrics([['Verdict', verdict], ['Sign changes', rt.changes, '= RHP poles'], ['RHP / jω / LHP', `${rhp} / ${jw} / ${lhp}`]].concat(range ? [['Stable for', range.length ? range.map(([a, b]) => `${fmt(a, 4)} < K < ${isFinite(b) ? fmt(b, 4) : '∞'}`).join(', ') : 'no K > 0']] : []));
      const lim = Math.max(1, ...roots.map(r => Math.max(Math.abs(r.re), Math.abs(r.im)))) * 1.25;
      chart($('#ch'), { series: [], points: roots.map(r => ({ x: r.re, y: r.im, shape: 'x', color: r.re > 1e-7 ? 'var(--warn)' : 'var(--pri)' })), xmin: -lim, xmax: lim, ymin: -lim, ymax: lim, xlabel: 'Real axis σ', ylabel: 'Imaginary axis jω', height: 300, equal: true });
      let eq = eqCard('Characteristic equation', `${mode === 'gain' ? '1 + KG(s) = 0 \\;\\Rightarrow\\; ' : ''}${polyTex(Q)} = 0`, 'Necessary condition: all coefficients present and of the same sign.');
      eq += eqCard('Building each row', `b_1 = \\dfrac{a_1a_2 - a_0a_3}{a_1},\\qquad b_2 = \\dfrac{a_1a_4 - a_0a_5}{a_1},\\;\\ldots`, 'Each new entry uses the two rows above it, always divided by the first entry of the row just above.');
      eq += eqCard('Roots (check)', roots.map(r => cTex(r)).join(',\\; '));
      if (range && range.length && isFinite(range[0][1])) {
        const Kc = range[0][1], Qc = P.add(G.d, P.scale(G.n, Kc));
        const w = P.roots(Qc).filter(r => Math.abs(r.re) < 1e-3 * (1 + Math.abs(r.im)) && r.im > 0).map(r => r.im);
        eq += eqCard('Critical gain', `K_{cr} = ${texNum(Kc, 5)}${w.length ? `,\\qquad \\omega_{cr} = ${texNum(w[0], 4)}\\ \\text{rad/s}` : ''}`, 'At this gain a row of the Routh table becomes zero and the closed loop oscillates (poles on the jω axis).');
      }
      setEqs(eq);
      setMatlab('mcode', `% Routh-Hurwitz stability
${mode === 'gain' ? `num = ${vecM(G.n)};          % G(s) without K
den = ${vecM(G.d)};
K = ${fmtM(K)};
p = den + [zeros(1, length(den)-length(num)) K*num];   % 1 + K G(s) = 0` : `p = ${vecM(Q)};`}
T = routh(p)                      % Routh table (function below)
signChanges = sum(diff(sign(T(:,1))) ~= 0)   % = number of RHP poles
r = roots(p)                      % check with the roots
${mode === 'gain' ? `% Range of K for stability: find the gains where a root is on the jw axis
syms s w real
Kw = simplify(-subs(poly2sym(den, s)/poly2sym(num, s), s, 1j*w));   % K that puts s = jw on the locus
wc = double(solve(imag(Kw) == 0, w));
Kc = double(real(subs(Kw, w, wc)));
Kc = unique(round(Kc(Kc > 0 & isfinite(Kc)), 10))'   % candidate boundaries
% test one gain inside each gap
edges = [0, Kc, Inf];
for i = 1:numel(edges)-1
    k = edges(i) + min(1, (edges(i+1)-edges(i))/2);
    stable = all(real(roots(den + [zeros(1,length(den)-length(num)) k*num])) < 0);
    fprintf('%g < K < %g : stable = %d\\n', edges(i), edges(i+1), stable);
end
% this site finds: ${range && range.length ? range.map(([a, b]) => `${fmtM(a, 5)} < K < ${isFinite(b) ? fmtM(b, 5) : 'Inf'}`).join(', ') : 'no stable K > 0'}
\n` : ''}
${ROUTH_MAT}`);
    };
    wire(main, update); update();
  },
});
function polyStr(p, pw) { return polyTex(p).replace(/\^\{(\d+)\}/g, '^$1'); }

/* ---------- 6. Steady-state error ---------- */
PAGES.push({
  id: 'tool-sse', sec: 'tool', group: 'Analysis', title: 'Steady-state error', icon: 'target',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Accuracy', title: 'Steady-state error',
      intro: 'Steady-state error is what is left of r(t) − c(t) after the transient dies out. For a stable unity-feedback system the final-value theorem gives it from the open-loop G(s), and it depends on the input type and on the system type: the number of pure integrators (poles at s = 0) in G(s).',
      controls: `<h3>Open-loop G(s), unity feedback</h3>
        ${textField({ id: 'G', label: 'G(s) =', value: '500(s+2)(s+5)/(s(s+8)(s+10)(s+12))' })}
        ${select({ id: 'pre', label: 'Examples', value: '', options: [['', 'Choose…'], ['120(s+2)/((s+3)(s+4))', 'Type 0'], ['500(s+2)(s+5)/(s(s+8)(s+10)(s+12))', 'Type 1'], ['500(s+2)(s+4)(s+5)/(s^2(s+8)(s+10)(s+12))', 'Type 2'], ['1/(s(s+1))', '1/(s(s+1)) · type 1']] })}
        ${seg({ id: 'inp', label: 'Test input', value: 'ramp', options: [['step', 'Step'], ['ramp', 'Ramp'], ['parabola', 'Parabola']] })}
        ${slider({ id: 'A', label: 'Input size A', min: 0.1, max: 100, value: 5, log: true })}
        <p class="hint full">${exprHint}</p><p class="err full" id="err"></p>`,
      visual: '<div class="mets" id="mets"></div><div class="card"><h3>Error for each input</h3><div class="scroll"><table id="tab"></table></div></div>' + chartHTML('ch', 'Input, output and error'),
    });
    $('#pre').addEventListener('change', () => { if (sel('pre')) { $('#G').value = sel('pre'); update(); } });
    const update = () => {
      let G; try { G = parseTF(txt('G')); errBox('err'); } catch (e) { errBox('err', e); return; }
      const A = num('A'), inp = sel('inp');
      let n = P.trim(G.n), d = P.trim(G.d), N = 0;
      while (d.length > 1 && Math.abs(d[d.length - 1]) < 1e-12) { d = d.slice(0, -1); N++; }
      let z = 0; while (n.length > 1 && Math.abs(n[n.length - 1]) < 1e-12) { n = n.slice(0, -1); z++; }
      const type = N - z, K0 = n[n.length - 1] / d[d.length - 1];
      const Kc = k => type > k ? Infinity : type === k ? K0 : 0;
      const Kp = Kc(0), Kv = Kc(1), Ka = Kc(2);
      const T = R.feedback(G, { n: [1], d: [1] });
      const st = isStable(T.d);
      const ess = { step: A / (1 + Kp), ramp: A / Kv, parabola: A / Ka };
      const fm = v => !isFinite(v) ? '∞' : fmt(v, 4);
      $('#mets').innerHTML = metrics([['System type', Math.max(0, type)], ['K<sub>p</sub>', fm(Kp)], ['K<sub>v</sub>', fm(Kv)], ['K<sub>a</sub>', fm(Ka)], ['Closed loop', st ? '<span class="tag ok">Stable</span>' : '<span class="tag bad">Unstable</span>', st ? '' : 'errors below do not apply']]);
      $('#tab').innerHTML = `<thead><tr><th>Input</th><th>R(s)</th><th>Formula</th><th>e(∞)</th></tr></thead><tbody>
        <tr><td>Step A·u(t)</td><td>${itx('\\dfrac{A}{s}')}</td><td>${itx('\\dfrac{A}{1 + K_p}')}</td><td><b>${st ? fm(ess.step) : '—'}</b></td></tr>
        <tr><td>Ramp A·t</td><td>${itx('\\dfrac{A}{s^2}')}</td><td>${itx('\\dfrac{A}{K_v}')}</td><td><b>${st ? fm(ess.ramp) : '—'}</b></td></tr>
        <tr><td>Parabola ${itx('\\dfrac{At^2}{2}')}</td><td>${itx('\\dfrac{A}{s^3}')}</td><td>${itx('\\dfrac{A}{K_a}')}</td><td><b>${st ? fm(ess.parabola) : '—'}</b></td></tr></tbody>`;
      renderTex($('#tab'));
      const tEnd = Math.max(autoTime(T.d) * 1.5, inp === 'step' ? 0 : 5);
      const sim = simTF(T, inp, tEnd, A);
      const r = sim.t.map(t => inp === 'step' ? A : inp === 'ramp' ? A * t : A * t * t / 2);
      chart($('#ch'), { series: [{ x: sim.t, y: r, name: 'r(t)', dash: true, color: '#7aa6d8' }, { x: sim.t, y: sim.y, name: 'c(t)' }, { x: sim.t, y: sim.y.map((c, i) => r[i] - c), name: 'e(t) = r − c', color: '#e8453c' }], ylabel: 'Signal' });
      setEqs(eqCard('Final-value theorem', [`e(\\infty) = \\lim_{s\\to0} sE(s) = \\lim_{s\\to0}\\dfrac{sR(s)}{1+G(s)}`, `G(s) = ${tfTex(G)}`]) +
        eqCard('Static error constants', [`K_p = \\lim_{s\\to0}G(s),\\quad K_v = \\lim_{s\\to0}sG(s),\\quad K_a = \\lim_{s\\to0}s^2G(s)`], `G(s) has ${N} pole${N === 1 ? '' : 's'} at the origin, so it is type ${Math.max(0, type)}. A type-N system follows inputs up to tᴺ⁻¹ with zero error, inputs of order tᴺ with a finite error, and higher ones not at all.`));
      setMatlab('mcode', `% Steady-state error
s = tf('s');
G = ${tfM(G)};
T = feedback(G, 1);
isstable(T)                   % the theorem only applies if this is 1
Kp = dcgain(G)
Kv = dcgain(minreal(s*G))
Ka = dcgain(minreal(s^2*G))
A = ${fmtM(A)};
ess_step = A/(1 + Kp)
ess_ramp = A/Kv
ess_parabola = A/Ka
% simulate the ${inp} response and the error
t = 0:${fmtM(tEnd / 1000, 3)}:${fmtM(tEnd, 4)};
r = ${inp === 'step' ? 'A*ones(size(t))' : inp === 'ramp' ? 'A*t' : 'A*t.^2/2'};
c = lsim(T, r, t);
plot(t, r, '--', t, c, t, r(:) - c); grid on
legend('r(t)', 'c(t)', 'e(t)')`);
    };
    wire(main, update); update();
  },
});

/* ---------- 7. PID ---------- */
PAGES.push({
  id: 'tool-pid', sec: 'tool', group: 'Control design', title: 'P, PI, PD, PID', icon: 'knob',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Control actions', title: 'Comparing P, PI, PD and PID control',
      intro: 'The controller compares the output with the reference and acts on the error e(t): proportional action reacts to its size, integral action to its history (removing steady error) and derivative action to its rate (adding damping). Here all four run on the same plant so you can compare them.',
      controls: `<h3>Plant and gains</h3>
        ${textField({ id: 'G', label: 'Plant G(s) =', value: '1/(s^2+10s+20)' })}
        ${select({ id: 'pre', label: 'Examples', value: '', options: [['', 'Choose…'], ['1/(s^2+10s+20)', '1/(s²+10s+20) · mass-spring-damper'], ['1/(s+1)', '1/(s+1) · first order'], ['1/(s(s+1))', '1/(s(s+1)) · servo'], ['1/((s+1)(s+2)(s+3))', 'third order']] })}
        ${slider({ id: 'Kp', label: 'K<sub>p</sub>', min: 0, max: 500, value: 300 })}
        ${slider({ id: 'Ki', label: 'K<sub>i</sub>', min: 0, max: 1000, value: 300 })}
        ${slider({ id: 'Kd', label: 'K<sub>d</sub>', min: 0, max: 50, value: 10 })}
        <div class="ctl full"><span class="lbl">Show</span><div style="display:flex;flex-wrap:wrap;gap:10px 16px">${['none', 'P', 'PI', 'PD', 'PID'].map(k => `<label><input type="checkbox" id="sh-${k}" ${k === 'none' ? '' : 'checked'}> ${k === 'none' ? 'No controller' : k}</label>`).join('')}</div></div>
        <p class="err full" id="err"></p>`,
      visual: chartHTML('ch', 'Closed-loop step response') + '<div class="card"><h3>Performance</h3><div class="scroll"><table id="tab"></table></div></div>',
    });
    $('#pre').addEventListener('change', () => { if (sel('pre')) { $('#G').value = sel('pre'); update(); } });
    const update = () => {
      let G; try { G = parseTF(txt('G')); errBox('err'); } catch (e) { errBox('err', e); return; }
      const Kp = num('Kp'), Ki = num('Ki'), Kd = num('Kd');
      const ctrls = { none: { n: [1], d: [1] }, P: { n: [Kp], d: [1] }, PI: { n: [Kp, Ki], d: [1, 0] }, PD: { n: [Kd, Kp], d: [1] }, PID: { n: [Kd, Kp, Ki], d: [1, 0] } };
      const rows = [], series = [];
      let tEnd = 0;
      const Ts = {};
      for (const k of Object.keys(ctrls)) {
        if (!$('#sh-' + k).checked) continue;
        const L = R.mul(ctrls[k], G), T = R.feedback(L, { n: [1], d: [1] });
        if (!R.proper(T)) { rows.push([k, 'improper', '', '', '', '']); continue; }
        Ts[k] = T; tEnd = Math.max(tEnd, Math.min(autoTime(T.d), 60));
      }
      tEnd = tEnd || 5;
      Object.entries(Ts).forEach(([k, T], i) => {
        const sim = simTF(T, 'step', tEnd);
        const st = isStable(T.d), yf = st ? R.dcgain(T) : NaN, si = st ? stepInfo(sim.t, sim.y, yf) : null;
        series.push({ x: sim.t, y: sim.y, name: k === 'none' ? 'no controller' : k, color: { none: '#9aa9c0', P: '#00a6d6', PI: '#7b4fd6', PD: '#f0a020', PID: '#1565c0' }[k], width: k === 'PID' ? 2.8 : 2 });
        rows.push([k === 'none' ? 'No controller (unity feedback)' : k, si ? fmt(si.rise, 3) + ' s' : '—', si ? fmt(si.os, 3) + ' %' : '—', si ? fmt(si.settle, 3) + ' s' : '—', st ? fmt(1 - yf, 3) : '—', st ? '<span class="tag ok">yes</span>' : '<span class="tag bad">no</span>']);
      });
      chart($('#ch'), { series, ylabel: 'Output c(t)', hlines: [{ y: 1, label: 'reference' }] });
      $('#tab').innerHTML = `<thead><tr><th>Controller</th><th>Rise (10–90%)</th><th>Overshoot</th><th>Settling</th><th>Steady error</th><th>Stable</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
      const Tpid = Ts.PID;
      setEqs(eqCard('Controller transfer functions', [`C_P = K_p = ${texNum(Kp)}`, `C_{PI} = K_p + \\dfrac{K_i}{s},\\qquad C_{PD} = K_p + K_d s,\\qquad C_{PID} = K_p + \\dfrac{K_i}{s} + K_d s = \\dfrac{${polyTex([Kd, Kp, Ki])}}{s}`]) +
        (Tpid ? eqCard('Closed loop with PID', `T(s) = \\dfrac{C(s)G(s)}{1 + C(s)G(s)} = ${tfTex(Tpid)}`) : '') +
        `<div class="eq"><h3>What each gain does (typical)</h3><div class="scroll"><table><thead><tr><th>Increase</th><th>Rise time</th><th>Overshoot</th><th>Settling time</th><th>Steady-state error</th></tr></thead><tbody>
        <tr><td>K<sub>p</sub></td><td>decreases</td><td>increases</td><td>small change</td><td>decreases</td></tr>
        <tr><td>K<sub>i</sub></td><td>decreases</td><td>increases</td><td>increases</td><td>eliminated</td></tr>
        <tr><td>K<sub>d</sub></td><td>small change</td><td>decreases</td><td>decreases</td><td>no change</td></tr></tbody></table></div><p>These are tendencies; the gains interact, so always check the response.</p></div>`);
      setMatlab('mcode', `% Comparing control actions
s = tf('s');
G = ${tfM(G)};          % plant
Kp = ${fmtM(Kp)}; Ki = ${fmtM(Ki)}; Kd = ${fmtM(Kd)};
C_P   = pid(Kp);
C_PI  = pid(Kp, Ki);
C_PD  = pid(Kp, 0, Kd);
C_PID = pid(Kp, Ki, Kd);
T_P   = feedback(C_P*G, 1);
T_PI  = feedback(C_PI*G, 1);
T_PD  = feedback(C_PD*G, 1);
T_PID = feedback(C_PID*G, 1);
t = 0:${fmtM(tEnd / 1000, 3)}:${fmtM(tEnd, 4)};
step(T_P, T_PI, T_PD, T_PID, t); grid on
legend('P', 'PI', 'PD', 'PID')
stepinfo(T_PID)
% let MATLAB tune a PID for this plant
C_tuned = pidtune(G, 'PID')`);
    };
    wire(main, update); update();
  },
});

/* ---------- 8. Root locus ---------- */
const RL_PRESETS = [
  ['1/(s(s+10))', 'Camera tracking: K/(s(s+10))'],
  ['1/(s(s+2))', 'Two real poles: K/(s(s+2))'],
  ['1/(s(s+2)(s+4))', 'Three real poles: K/(s(s+2)(s+4))'],
  ['1/(s((s+4)^2+16))', 'Complex poles: K/(s[(s+4)²+16])'],
  ['1/(s(s+2)(s+5))', 'Design for ζ = 0.5: K/(s(s+2)(s+5))'],
  ['(s^2-4s+20)/((s+2)(s+4))', 'Zeros in the right half-plane: K(s²−4s+20)/((s+2)(s+4))'],
  ['(s+3)/(s(s+1)(s+2)(s+4))', 'with a zero'],
  ['6.63/(s(s+1.71)(s+100))', 'Antenna azimuth control'],
];
const deg = r => r * 180 / Math.PI;
const argC = z => Math.atan2(z.im, z.re);
const normAng = a => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; };
PAGES.push({
  id: 'tool-rootlocus', sec: 'tool', group: 'Control design', title: 'Root locus', icon: 'locus',
  render(main) {
    main.innerHTML = pageHTML({
      kicker: 'Analysis Tools · Root locus', title: 'Root locus',
      intro: 'The root locus traces the closed-loop poles of ' + itx('1 + KG(s)H(s) = 0') + ' as the gain K goes from 0 to ∞. Branches start at the open-loop poles (×) and end at the zeros (○) or run to infinity along asymptotes. Move K to see where the poles are, or ask for a damping ratio and the page finds the gain, as in Examples 4 and 6.',
      controls: `<h3>Open loop</h3>
        ${textField({ id: 'G', label: 'G(s)H(s) (without K) =', value: '1/(s(s+2)(s+4))' })}
        ${select({ id: 'pre', label: 'Examples', value: '', options: [['', 'Choose…']].concat(RL_PRESETS) })}
        ${slider({ id: 'K', label: 'Gain K', min: 0.01, max: 10000, value: 10, log: true })}
        <div class="card full" style="background:var(--bg);padding:12px"><h3 style="font-size:15.5px">Design for a damping ratio</h3>
          ${slider({ id: 'zt', label: 'Required ζ', min: 0.05, max: 0.99, value: 0.5, step: 0.01 })}
          <p class="hint" id="zres"></p><button type="button" class="btn ghost" id="useK">Use this K</button></div>
        <p class="hint full">${exprHint}</p><p class="err full" id="err"></p>`,
      visual: chartHTML('ch', 's-plane') + '<div class="mets" id="mets"></div>' + chartHTML('st', 'Closed-loop step response at this K'),
    });
    $('#pre').addEventListener('change', () => {
      if (!sel('pre')) return;
      $('#G').value = sel('pre');
      const zt = { '1/(s(s+2)(s+5))': 0.5, '(s^2-4s+20)/((s+2)(s+4))': 0.6 }[sel('pre')];
      if (zt) setSlider('zt', zt);
      update();
    });
    let cache = { key: '' }, design = null;
    $('#useK').addEventListener('click', () => { if (design) { setSlider('K', +design.K.toPrecision(5)); update(); } });
    const update = () => {
      let G; try { G = parseTF(txt('G')); errBox('err'); } catch (e) { errBox('err', e); return; }
      const K = num('K'), zt = num('zt');
      const nP = P.deg(G.d), nZ = P.deg(G.n);
      if (nZ > nP) { errBox('err', 'G(s) must have at least as many poles as zeros'); return; }
      if (nP < 1) { errBox('err', 'G(s) needs at least one pole'); return; }
      const key = vecM(G.n) + vecM(G.d);
      const poles = P.roots(G.d), zeros = P.roots(G.n);
      const charAt = k => P.add(G.d, P.scale(G.n, k));
      if (cache.key !== key) {
        const sc = Math.max(1, ...poles.concat(zeros).map(C.abs));
        const Kref = Math.abs(P.val(G.d, -sc) / (P.val(G.n, -sc) || 1)) || 1;
        const Ks = [0]; for (let i = 0; i <= 600; i++) Ks.push(Kref * Math.pow(10, -5 + 9 * i / 600));
        let prev = poles.slice();
        const br = prev.map(p => ({ x: [p.re], y: [p.im] }));
        const rootsAt = [];
        for (const k of Ks.slice(1)) {
          const r = P.roots(charAt(k));
          rootsAt.push([k, r]);
          const used = new Array(r.length).fill(false), next = new Array(prev.length), pairs = [];
          prev.forEach((p, i) => r.forEach((q, j) => pairs.push([C.abs(C.sub(p, q)), i, j])));
          pairs.sort((a, b) => a[0] - b[0]);
          const done = new Array(prev.length).fill(false);
          for (const [, i, j] of pairs) { if (done[i] || used[j]) continue; done[i] = used[j] = true; next[i] = r[j]; }
          next.forEach((q, i) => { if (q) { br[i].x.push(q.re); br[i].y.push(q.im); } });
          prev = next.map((q, i) => q || prev[i]);
        }
        cache = { key, br, sc, rootsAt };
      }
      /* ---- design for a damping ratio: smallest K whose dominant complex pair has zeta = zt ---- */
      const zDom = k => { const c = P.roots(charAt(k)).filter(r => r.im > 1e-9); if (!c.length) return null; const d = c.sort((a, b) => b.re - a.re)[0]; return { z: -d.re / C.abs(d), p: d }; };
      design = null;
      for (let i = 1; i < cache.rootsAt.length; i++) {
        const k0 = cache.rootsAt[i - 1][0], k1 = cache.rootsAt[i][0];
        const a = zDom(k0), b = zDom(k1);
        if (!b) continue;
        const za = a ? a.z : 1;
        if ((za - zt) * (b.z - zt) <= 0) {
          let lo = k0, hi = k1;
          for (let it = 0; it < 60; it++) { const mid = (lo + hi) / 2, m = zDom(mid); const zm = m ? m.z : 1; if ((za - zt) * (zm - zt) <= 0) hi = mid; else lo = mid; }
          const d = zDom(hi); if (d) design = { K: hi, p: d.p };
          break;
        }
      }
      if (design) {
        const wn = C.abs(design.p), wd = design.p.im;
        Object.assign(design, { wn, wd, tp: Math.PI / wd, ts: 4 / (-design.p.re), all: P.roots(charAt(design.K)) });
        $('#zres').innerHTML = `K = <b>${fmt(design.K, 5)}</b>, poles ${cStr(design.p, 4)} and its conjugate, ωₙ = ${fmt(wn, 4)} rad/s, ω<sub>d</sub> = ${fmt(wd, 4)} rad/s, peak time ${fmt(Math.PI / wd, 4)} s.`;
      } else $('#zres').textContent = 'The locus never reaches this damping ratio with complex poles.';

      const clp = P.roots(charAt(K));
      const lim = cache.sc * 2.2;
      const series = cache.br.map(b => ({ x: b.x, y: b.y, color: '#1565c0', width: 2 }));
      /* real-axis segments: odd number of real poles + zeros to the right */
      const realPts = poles.concat(zeros).filter(r => r.im === 0).map(r => r.re);
      const xs = [...new Set(realPts)].sort((a, b) => a - b), edges = [-lim * 3].concat(xs, [lim * 3]);
      for (let i = 0; i < edges.length - 1; i++) {
        const mid = (edges[i] + edges[i + 1]) / 2;
        if (realPts.filter(x => x > mid).length % 2 === 1) series.push({ x: [edges[i], edges[i + 1]], y: [0, 0], color: '#00a6d6', width: 5, ignoreY: true });
      }
      const na = nP - nZ;
      let sigma = 0;
      if (na > 0) {
        sigma = (poles.reduce((s, p) => s + p.re, 0) - zeros.reduce((s, z) => s + z.re, 0)) / na;
        for (let k = 0; k < na; k++) { const a = (2 * k + 1) * Math.PI / na; series.push({ x: [sigma, sigma + 3 * lim * Math.cos(a)], y: [0, 3 * lim * Math.sin(a)], dash: true, color: '#9ab3d6', width: 1.2, ignoreY: true }); }
      }
      const ang = Math.acos(Math.min(0.999, zt));
      series.push({ x: [0, -3 * lim * Math.cos(ang)], y: [0, 3 * lim * Math.sin(ang)], dash: true, color: '#f0a020', width: 1.4, ignoreY: true, name: 'ζ = ' + fmt(zt, 3) + ' line' });
      series.push({ x: [0, -3 * lim * Math.cos(ang)], y: [0, -3 * lim * Math.sin(ang)], dash: true, color: '#f0a020', width: 1.4, ignoreY: true });
      const pts = poles.map(p => ({ x: p.re, y: p.im, shape: 'x', color: 'var(--ink)' })).concat(zeros.map(z => ({ x: z.re, y: z.im, shape: 'o', color: 'var(--ink)' })), clp.map(p => ({ x: p.re, y: p.im, r: 6, color: '#e8453c' })));
      if (design) pts.push({ x: design.p.re, y: design.p.im, r: 5, color: '#f0a020' }, { x: design.p.re, y: -design.p.im, r: 5, color: '#f0a020' });
      chart($('#ch'), { series, points: pts, xmin: -lim, xmax: lim * 0.6, ymin: -lim, ymax: lim, xlabel: 'Real axis σ', ylabel: 'Imaginary axis jω', height: 380, equal: true });

      const range = stableKRange(G.n, G.d);
      const T = R.feedback(R.make(P.scale(G.n, K), G.d), { n: [1], d: [1] });
      const V = stabilityVerdict(T.d), st = V.kind === 'stable';
      const bpoly = P.sub(P.mul(G.n, P.deriv(G.d)), P.mul(P.deriv(G.n), G.d));
      const brk = P.roots(bpoly).filter(r => r.im === 0).filter(r => { const kv = -P.val(G.d, r.re) / P.val(G.n, r.re); return kv > 0 && isFinite(kv); });
      const dom = clp.slice().sort((a, b) => b.re - a.re)[0];
      const zeta = dom && dom.im !== 0 ? -dom.re / C.abs(dom) : (dom ? 1 : NaN);
      $('#mets').innerHTML = metrics([['Closed loop', verdictTag(V)], ['Stable for', range.length ? range.map(([a, b]) => `${fmt(a, 3)} < K < ${isFinite(b) ? fmt(b, 4) : '∞'}`).join(', ') : 'no K > 0'], ['Dominant pole', dom ? cStr(dom, 3) : '—'], ['ζ of that pole', isFinite(zeta) ? fmt(zeta, 3) : '—']]);
      const sim = simTF(T, 'step', st ? null : 6);
      chart($('#st'), { series: [{ x: sim.t, y: sim.y, name: st ? 'c(t)' : V.kind === 'marginal' ? 'c(t) (sustained oscillation)' : 'c(t) (unstable)', color: st ? '#1565c0' : V.kind === 'marginal' ? '#f0a020' : '#e8453c' }], ylabel: 'Output' });

      /* departure / arrival angles */
      const dep = poles.filter(p => p.im > 1e-9).map(p => {
        let a = 180 + zeros.reduce((s, z) => s + deg(argC(C.sub(p, z))), 0) - poles.filter(q => q !== p).reduce((s, q) => s + deg(argC(C.sub(p, q))), 0);
        return `\\text{departure from } ${cTex(p, 3)}:\\ ${texNum(normAng(a), 4)}^\\circ`;
      });
      const arr = zeros.filter(z => z.im > 1e-9).map(z => {
        let a = 180 + poles.reduce((s, p) => s + deg(argC(C.sub(z, p))), 0) - zeros.filter(q => q !== z).reduce((s, q) => s + deg(argC(C.sub(z, q))), 0);
        return `\\text{arrival at } ${cTex(z, 3)}:\\ ${texNum(normAng(a), 4)}^\\circ`;
      });
      const bounds = [...new Set(range.flat().filter(k => k > 0 && isFinite(k)))].sort((a, b) => a - b);
      const crossW = k => { const r = P.roots(charAt(k)).filter(z => Math.abs(z.re) < 1e-3 * (1 + Math.abs(z.im)) && z.im >= -1e-9).map(z => Math.abs(z.im)); return r.length ? Math.max(...r) : null; };
      const rangeTxt = range.map(([a, b]) => `${fmt(a, 4)} < K < ${isFinite(b) ? fmt(b, 4) : '∞'}`).join(' and ');
      const angs = na > 0 ? Array.from({ length: na }, (_, k) => texNum((2 * k + 1) * 180 / na, 4) + '^\\circ').join(',\\ ') : '';
      const step = (n, title, body, note = '') => `<li><span class="n">${n}</span><div><b>${title}</b>${[].concat(body).filter(Boolean).map(b => `<span class="fblock" data-tex="${esc(b)}"></span>`).join('')}${note ? `<p>${note}</p>` : ''}</div></li>`;
      setEqs(`<div class="eq"><h3>The seven steps, applied to this system</h3><ol class="road rl">
        ${step(1, 'Prepare the sketch', [`1 + K\\,${tfTex(G)} = 0`], `${nP} poles (×), ${nZ} finite zero${nZ === 1 ? '' : 's'} (○): ${nP} branches start at the poles; ${nZ} end at the zeros and ${na} go to infinity. The locus is symmetric about the real axis.`)}
        ${step(2, 'Real-axis segments', [], 'A real point is on the locus if an odd number of real poles and zeros lie to its right. These segments are drawn thick on the plot.')}
        ${step(3, 'Asymptotes', na > 0 ? [`\\sigma_a = \\dfrac{\\sum p_j - \\sum z_i}{n - m} = ${texNum(sigma, 4)}`, `\\phi_k = \\dfrac{(2k + 1)180^\\circ}{n - m} = ${angs}`] : [], na > 0 ? '' : 'n = m, so there are no asymptotes: every branch ends at a finite zero.')}
        ${step(4, 'Imaginary-axis crossings', bounds.map(k => { const w = crossW(k); return `K_{cr} = ${texNum(k, 5)}${w ? `,\\qquad s = \\pm j${texNum(w, 4)}` : ',\\qquad s = 0'}`; }), !range.length ? 'No positive gain makes the closed loop stable.' : bounds.length ? `At each of these gains a closed-loop root sits on the jω-axis (a Routh row becomes zero). The closed loop is stable for ${rangeTxt}.` : 'The locus never crosses the jω-axis for K > 0: stable for every K > 0.')}
        ${step(5, 'Breakaway and break-in points', [`K(s) = -\\dfrac{D(s)}{N(s)},\\qquad \\dfrac{dK}{ds} = 0 \\;\\Leftrightarrow\\; D'N - DN' = 0`].concat(brk.length ? [`s = ${brk.map(b => texNum(b.re, 4)).join(',\\ ')}`] : []), brk.length ? 'Only real roots that lie on a locus segment with K > 0 are kept.' : 'No real breakaway or break-in point.')}
        ${step(6, 'Departure and arrival angles', dep.concat(arr).length ? [`\\angle P(s) = \\sum_i \\arg(s - z_i) - \\sum_j \\arg(s - p_j) = (2k + 1)180^\\circ`].concat(dep, arr) : [], dep.concat(arr).length ? '' : 'No complex poles or zeros, so no angles to find.')}
        ${step(7, 'Complete the sketch', [], 'Join the pieces with branches running from the poles toward the zeros or the asymptotes as K increases.')}
      </ol></div>` +
        eqCard('At the gain you set', `${polyTex(charAt(K))} = 0`, `Closed-loop poles at K = ${fmt(K)}: ${clp.map(p => cStr(p, 3)).join(', ')}.`) +
        (design ? eqCard(`Gain for ζ = ${fmt(zt, 3)}`, [`s = -\\zeta\\omega_n \\pm j\\omega_n\\sqrt{1 - \\zeta^2} = ${cTex(design.p, 4)},\\ ${cTex({ re: design.p.re, im: -design.p.im }, 4)}`, `K = \\dfrac{1}{|G(s)H(s)|} = ${texNum(design.K, 5)},\\qquad \\omega_n = ${texNum(design.wn, 4)}\\ \\text{rad/s},\\qquad T_p = \\dfrac{\\pi}{\\omega_d} = ${texNum(design.tp, 4)}\\ \\text{s}`], `All closed-loop poles at this K: ${design.all.map(p => cStr(p, 3)).join(', ')}. The gain comes from the magnitude criterion at the point where the locus crosses the ζ line.`) : ''));
      setMatlab('mcode', `% Root locus
num = ${vecM(G.n)};
den = ${vecM(G.d)};
GH = tf(num, den);
rlocus(GH); grid on
sgrid(${fmtM(zt)}, [])            % draw the zeta = ${fmtM(zt)} line
pole(GH), zero(GH)              % x and o on the plot
K = ${fmtM(K)};
p = rlocus(GH, K)                % closed-loop poles at this gain
T = feedback(K*GH, 1);
figure; step(T); grid on
${design ? `% gain for zeta = ${fmtM(zt)} (click where the locus meets the zeta line)
% [Kz, pz] = rlocfind(GH)        % gives about K = ${fmtM(design.K, 5)}
Kz = ${fmtM(design.K, 6)};
Tz = feedback(Kz*GH, 1);
damp(Tz)                         % wn and zeta of the closed-loop poles
stepinfo(Tz)` : '% [K, poles] = rlocfind(GH)     % pick a gain by clicking on the locus'}
% breakaway points: dK/ds = 0
syms s
Ks = -poly2sym(den, s)/poly2sym(num, s);
double(solve(diff(Ks, s) == 0, s))`);
    };
    wire(main, update); update();
  },
});
