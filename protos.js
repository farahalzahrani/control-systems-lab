/* protos.js — Prototypes: complete control systems to play with. */
'use strict';

/* fixed-step loop: plant by RK4 with the input held over each step; controller runs once per step */
function simLoop({ f, x0, tEnd, dt, ctrl, out, nOut = 900 }) {
  const n = Math.ceil(tEnd / dt), every = Math.max(1, Math.floor(n / nOut));
  let x = x0.slice(), st = { I: 0, eprev: null, mode: 0 }, rec = [];
  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    const u = ctrl ? ctrl(t, x, st, dt) : 0;
    if (k % every === 0 || k === n) rec.push(out(t, x, u, st));
    if (st.stop) break;
    if (k === n) break;
    const g = (xx, tt) => f(tt, xx, u);
    const k1 = g(x, t), k2 = g(x.map((v, i) => v + dt / 2 * k1[i]), t + dt / 2), k3 = g(x.map((v, i) => v + dt / 2 * k2[i]), t + dt / 2), k4 = g(x.map((v, i) => v + dt * k3[i]), t + dt);
    x = x.map((v, i) => v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  const cols = {};
  Object.keys(rec[0]).forEach(k => cols[k] = rec.map(r => r[k]));
  return cols;
}
/* PID on an error signal with derivative on error (as MATLAB pid in a unity loop), optional clamp + anti-windup */
function pidStep(st, e, dt, Kp, Ki, Kd, lo = -Infinity, hi = Infinity) {
  const de = st.eprev === null ? e / dt : (e - st.eprev) / dt;
  st.eprev = e;
  let u = Kp * e + Ki * st.I + Kd * de;
  const sat = Math.min(hi, Math.max(lo, u));
  if (sat === u || (u > hi && e < 0) || (u < lo && e > 0)) st.I += e * dt;
  return sat;
}
const protoHead = (kicker, title, intro) => ({ kicker: 'Prototype · ' + kicker, title, intro });
const maxAbs = a => Math.max(1e-12, ...a.map(Math.abs));
const peakOf = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/* ---------- 1. Active car suspension ---------- */
PAGES.push({
  id: 'proto-suspension', sec: 'proto', group: 'Project ideas', title: 'Active car suspension', icon: 'car',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Mechanical + control', 'Active car suspension', 'A quarter-car model: the body mass sits on a spring and damper above the wheel, and the tyre is a stiff spring on the road. An actuator between wheel and body adds a force u from a PID controller that tries to keep the body still while the wheel follows the bump. The gauge on the right compares the body height with the same car on a passive suspension.'),
      controls: `<h3>Car</h3>
        ${slider({ id: 'ms', label: 'Body mass m<sub>s</sub> (¼ car)', unit: 'kg', min: 100, max: 600, value: 250 })}
        ${slider({ id: 'mu', label: 'Wheel mass m<sub>u</sub>', unit: 'kg', min: 15, max: 80, value: 40 })}
        ${slider({ id: 'ks', label: 'Suspension spring k<sub>s</sub>', unit: 'N/m', min: 5000, max: 60000, value: 16000, log: true })}
        ${slider({ id: 'bs', label: 'Shock absorber b<sub>s</sub>', unit: 'N·s/m', min: 100, max: 6000, value: 1000, log: true })}
        ${slider({ id: 'kt', label: 'Tyre stiffness k<sub>t</sub>', unit: 'N/m', min: 50000, max: 400000, value: 160000, log: true })}
        <h3 class="full" style="margin-top:6px">Road</h3>
        ${select({ id: 'road', label: 'Road profile', value: 'bumps', options: [['bump', 'Single speed bump'], ['bumps', 'Series of speed bumps'], ['pothole', 'Pothole'], ['mixed', 'Bumps and potholes'], ['step', 'Step up (driving onto a raised road)'], ['rough', 'Rough road']] })}
        ${slider({ id: 'h', label: 'Bump height / pothole depth', unit: 'm', min: 0.01, max: 0.15, value: 0.06 })}
        ${grp('bumps mixed', slider({ id: 'nb', label: 'Number of bumps', unit: '', min: 2, max: 8, value: 4, step: 1 }) + slider({ id: 'gap', label: 'Distance between bumps', unit: 'm', min: 3, max: 25, value: 8 }))}
        ${slider({ id: 'v', label: 'Car speed', unit: 'km/h', min: 5, max: 80, value: 20 })}
        <h3 class="full" style="margin-top:6px">Active controller on body motion</h3>
        ${slider({ id: 'Kp', label: 'K<sub>p</sub>', unit: 'N/m', min: 0, max: 60000, value: 0 })}
        ${slider({ id: 'Ki', label: 'K<sub>i</sub>', unit: 'N/(m·s)', min: 0, max: 100000, value: 0 })}
        ${slider({ id: 'Kd', label: 'K<sub>d</sub> (sky-hook damping)', unit: 'N·s/m', min: 0, max: 15000, value: 5000 })}
        <div class="ctl full"><label><input type="checkbox" id="sat"> Limit actuator force to ±</label>${slider({ id: 'umax', label: 'Force limit', unit: 'N', min: 200, max: 10000, value: 2500, log: true })}</div>`,
      visual: stageHTML('anim', '0 0 600 270', 'Quarter car driving over the road') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Body displacement: passive vs active') + chartHTML('ch2', 'Actuator force and suspension travel'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 7 });
    let D = null;
    const update = () => {
      const ms = num('ms'), mu = num('mu'), ks = num('ks'), bs = num('bs'), kt = num('kt');
      const road = sel('road'), h = num('h'), v = num('v') / 3.6; showModes(main, road);
      const nb = ['bumps', 'mixed'].includes(road) ? Math.round(num('nb')) : 1, gap = num('gap');
      // each event: start time and signed height (+ bump, − pothole)
      const evs = Array.from({ length: nb }, (_, k) => [0.5 + k * gap / v, road === 'pothole' ? -h : road === 'mixed' && k % 2 ? -h : h]);
      const Kp = num('Kp'), Ki = num('Ki'), Kd = num('Kd'), lim = $('#sat').checked ? num('umax') : Infinity;
      const t0 = 0.5, Lb = 2.0, d = Lb / v;
      const zr = t => ['bump', 'bumps', 'pothole', 'mixed'].includes(road) ? evs.reduce((z, [ts, hk]) => z + (t > ts && t < ts + d ? hk * Math.sin(Math.PI * (t - ts) / d) : 0), 0)
        : road === 'step' ? (t > t0 ? h : 0)
        : h * 0.5 * (Math.sin(2 * Math.PI * 1.1 * v / 5 * t) + 0.6 * Math.sin(2 * Math.PI * 2.7 * v / 5 * t + 1) + 0.4 * Math.sin(2 * Math.PI * 0.45 * v / 5 * t + 2));
      const tEnd = road === 'rough' ? 6 : Math.min(30, Math.max(4, evs[evs.length - 1][0] + d + 3));
      const f = (t, x, u) => {
        const fs = ks * (x[0] - x[2]) + bs * (x[1] - x[3]);
        return [x[1], (-fs + u) / ms, x[3], (fs - kt * (x[2] - zr(t)) - u) / mu, x[0]];
      };
      const run = active => simLoop({
        f, x0: [0, 0, 0, 0, 0], tEnd, dt: 0.0005,
        ctrl: active ? (t, x) => Math.max(-lim, Math.min(lim, -(Kp * x[0] + Ki * x[4] + Kd * x[1]))) : null,
        out: (t, x, u) => ({ t, zs: x[0], zu: x[2], zr: zr(t), u, acc: active ? 0 : 0, vs: x[1] }),
      });
      const A = run(true), Ps = run(false);
      const accOf = S => S.zs.map((_, i) => i ? (S.vs[i] - S.vs[i - 1]) / (S.t[i] - S.t[i - 1]) : 0);
      const aA = accOf(A), aP = accOf(Ps);
      chart($('#ch'), { series: [{ x: Ps.t, y: Ps.zs.map(z => z * 100), name: 'passive body', color: '#9aa9c0' }, { x: A.t, y: A.zs.map(z => z * 100), name: 'active body', color: '#1565c0', width: 2.6 }, { x: A.t, y: A.zr.map(z => z * 100), name: 'road', dash: true, color: '#7aa6d8' }], ylabel: 'Displacement (cm)' });
      chart($('#ch2'), { series: [{ x: A.t, y: A.u.map(u => u / 1000), name: 'actuator force (kN)', color: '#e8453c' }, { x: A.t, y: A.zs.map((z, i) => (z - A.zu[i]) * 100), name: 'suspension travel (cm)', color: '#00a6d6' }], ylabel: 'kN  /  cm' });
      const pkP = peakOf(Ps.zs.map((z, i) => road === 'step' ? z - h : z)), pkA = peakOf(A.zs.map((z, i) => road === 'step' ? z - h : z));
      $('#mets').innerHTML = metrics([['Peak body accel. (passive)', fmt(peakOf(aP), 3) + ' m/s²'], ['Peak body accel. (active)', fmt(peakOf(aA), 3) + ' m/s²', `${fmt((1 - peakOf(aA) / peakOf(aP)) * 100, 3)} % less`], ['Max actuator force', fmt(peakOf(A.u), 4) + ' N'], ['Max suspension travel', fmt(peakOf(A.zs.map((z, i) => z - A.zu[i])) * 100, 3) + ' cm']]);
      const Am = [[0, 1, 0, 0], [-ks / ms, -bs / ms, ks / ms, bs / ms], [0, 0, 0, 1], [ks / mu, bs / mu, -(ks + kt) / mu, -bs / mu]];
      setEqs(`<div class="eq"><h3>Passive vs active suspension</h3>
          <p><b>Passive:</b> only a spring and a damper sit between the wheel and the body. Their values are fixed when the car is built, so the suspension cannot react to the road; the actuator force is zero (u = 0). A soft setting is comfortable but lets the body float; a stiff one holds the body but passes every bump to the passengers.</p>
          <p><b>Active:</b> an actuator (hydraulic or electric) is added beside the spring and damper. A sensor measures the body motion and a PID controller computes the force u that pushes the body back toward level, so the body stays calmer while the wheel still follows the road. This is a closed-loop control system; the passive car is the same system with the loop open.</p>
          <p>In the drawing, the red arrow is the actuator force and the gauge compares the two body heights. The charts and the cards above compare peak body acceleration, which is what passengers feel.</p></div>` + eqCard('Equations of motion', [`m_s\\ddot z_s = -k_s(z_s - z_u) - b_s(\\dot z_s - \\dot z_u) + u`, `m_u\\ddot z_u = k_s(z_s - z_u) + b_s(\\dot z_s - \\dot z_u) - k_t(z_u - z_r) - u`]) +
        eqCard('State space: states z<sub>s</sub>, ż<sub>s</sub>, z<sub>u</sub>, ż<sub>u</sub>; inputs u and z<sub>r</sub>', `\\dot{\\mathbf x} = ${matTex(Am)}\\mathbf x + ${matTex([[0, 0], [1 / ms, 0], [0, 0], [-1 / mu, kt / mu]])}\\begin{bmatrix}u\\\\z_r\\end{bmatrix}`) +
        eqCard('Controller', `u = -\\left(K_p z_s + K_i\\!\\int z_s\\,dt + K_d\\dot z_s\\right)`, 'With only K<sub>d</sub> the actuator acts like a damper connected to a fixed “sky”: it resists body velocity without stiffening the ride. Raise K<sub>p</sub> to hold the body level, at the cost of larger forces.') +
        `<div class="note">Same model as Homework 2, Question 2 (simplified automobile suspension). Passive suspension: u = 0.</div>`);
      setMatlab('mcode', `% Active quarter-car suspension
ms = ${fmtM(ms)}; mu = ${fmtM(mu)};          % kg
ks = ${fmtM(ks)}; bs = ${fmtM(bs)}; kt = ${fmtM(kt)};
A = [0 1 0 0;
     -ks/ms -bs/ms ks/ms bs/ms;
     0 0 0 1;
     ks/mu bs/mu -(ks+kt)/mu -bs/mu];
B = [0 0; 1/ms 0; 0 0; -1/mu kt/mu];   % inputs: [u; zr]
C = [1 0 0 0];                          % output: body displacement zs
sys = ss(A, B, C, 0);
G  = tf(sys);
Gu = G(1,1);                            % Zs(s)/U(s)
Gr = G(1,2);                            % Zs(s)/Zr(s)  (passive car)
Kp = ${fmtM(Kp)}; Ki = ${fmtM(Ki)}; Kd = ${fmtM(Kd)};
Cpid = pid(Kp, Ki, Kd);
Tact = minreal(Gr/(1 + Cpid*Gu));       % Zs/Zr with u = -C(s) zs
% road: ${{ bump: 'half-sine speed bump', bumps: nb + ' speed bumps', pothole: 'pothole', mixed: nb + ' alternating bumps and potholes', step: 'step up onto a raised road', rough: 'rough road' }[road]}
h = ${fmtM(h)}; v = ${fmtM(v, 4)}; t0 = ${t0};          % m, m/s, s
t = 0:0.001:${fmtM(tEnd, 3)};
${['bump', 'bumps', 'pothole', 'mixed'].includes(road) ? `d = ${fmtM(Lb)}/v;\nts = [${evs.map(e => fmtM(e[0], 4)).join(' ')}];        % start time of each bump (s)\nhk = [${evs.map(e => fmtM(e[1], 4)).join(' ')}];        % + bump, - pothole (m)\nzr = zeros(size(t));\nfor k = 1:numel(ts)\n    on = t > ts(k) & t < ts(k) + d;\n    zr = zr + hk(k)*sin(pi*(t - ts(k))/d).*on;\nend` : road === 'step' ? 'zr = h*(t > t0);' : `zr = h*0.5*(sin(2*pi*1.1*v/5*t) + 0.6*sin(2*pi*2.7*v/5*t + 1) + 0.4*sin(2*pi*0.45*v/5*t + 2));`}
zs_passive = lsim(Gr, zr, t);
zs_active  = lsim(Tact, zr, t);
plot(t, zr, '--', t, zs_passive, t, zs_active); grid on
legend('road', 'passive', 'active'); xlabel('t (s)'); ylabel('m')${isFinite(lim) ? '\n% Note: the force limit is nonlinear; model it with a Saturation block in Simulink.' : ''}`);
      D = { A, Ps, sc: Math.min(500, 45 / Math.max(maxAbs(A.zr), maxAbs(Ps.zs), maxAbs(A.zs))), zr, v };
      player.dur = Math.max(7, Math.min(20, tEnd * 1.6));
      player.load(A.t);
    };
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const t = D.A.t[i], sc = D.sc, gy = 230, pxs = 90;
      let line = '';
      for (let x = 0; x <= 600; x += 6) line += `${x ? 'L' : 'M'}${x} ${gy - D.zr(t + (x - 300) / pxs) * sc} `;
      let g = `<path d="${line} L600 270 L0 270 Z" fill="var(--panel2)"/><path d="${line}" fill="none" stroke="var(--ink)" stroke-width="2.4"/>`;
      for (let k = 0; k < 8; k++) { const xx = ((k * 90 - t * pxs) % 720 + 720) % 720 - 60; g += `<line x1="${xx}" y1="${gy + 18}" x2="${xx + 30}" y2="${gy + 18}" stroke="var(--line)" stroke-width="3"/>`; }
      const wy = gy - 34 - D.A.zu[i] * sc, by = 70 - D.A.zs[i] * sc, byP = 70 - D.Ps.zs[i] * sc;
      // body-height gauge: active (blue) vs passive (grey) car, same scale as the drawing
      { const gx = 525, g0 = 92, span = 46; const cl = y => Math.max(g0 - span, Math.min(g0 + span, y));
        g += `<text x="${gx}" y="${g0 - span - 12}" text-anchor="middle" class="lbl-s">body height</text><line x1="${gx}" y1="${g0 - span}" x2="${gx}" y2="${g0 + span}" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`;
        for (let k = -2; k <= 2; k++) g += `<line x1="${gx - 6}" x2="${gx + 6}" y1="${g0 + k * span / 2}" y2="${g0 + k * span / 2}" stroke="var(--line)" stroke-width="${k ? 1.5 : 2.5}"/>`;
        g += `<path d="M${gx - 9} ${cl(byP)} l-12 -7 v14 z" fill="var(--muted)"/><text x="${gx - 25}" y="${cl(byP) + 4}" text-anchor="end" class="lbl-s">passive</text>`;
        g += `<path d="M${gx + 9} ${cl(by)} l12 -7 v14 z" fill="var(--pri)"/><text x="${gx + 25}" y="${cl(by) + 4}" class="lbl-s" fill="var(--pri)">active</text>`; }
      g += `<path d="M220 ${wy} L380 ${wy}" stroke="var(--muted)" stroke-width="5" stroke-linecap="round"/>`;
      g += `<path d="${springPathV(230, by + 20, wy, 6, 10)}" class="mech"/>` + damperSVGV(370, by + 20, wy);
      if (Math.abs(D.A.u[i]) > 1) { const up = D.A.u[i] > 0, ax = 260; g += `<path d="M${ax} ${by + 26} L${ax} ${wy - 6}" stroke="var(--warn)" stroke-width="4" opacity=".7"/><path d="M${ax - 8} ${up ? by + 36 : wy - 16} L${ax} ${up ? by + 24 : wy - 4} L${ax + 8} ${up ? by + 36 : wy - 16}" fill="none" stroke="var(--warn)" stroke-width="3"/>`; }
      g += `<rect x="190" y="${by - 30}" width="220" height="50" rx="14" class="massbox"/><text x="300" y="${by}" text-anchor="middle" class="masslbl">body m<tspan font-size="11" dy="3">s</tspan></text>`;
      g += `<circle cx="300" cy="${wy}" r="34" fill="#22314d" stroke="var(--ink)" stroke-width="2"/><circle cx="300" cy="${wy}" r="13" fill="var(--panel2)"/>`;
      const sp = t * D.v / 0.34; g += `<line x1="300" y1="${wy}" x2="${300 + 13 * Math.cos(sp)}" y2="${wy + 13 * Math.sin(sp)}" stroke="var(--ink)" stroke-width="2"/>`;
      g += `<text x="20" y="26" class="lbl-i">body ${fmt(D.A.zs[i] * 100, 3)} cm · passive ${fmt(D.Ps.zs[i] * 100, 3)} cm · force ${fmt(D.A.u[i], 3)} N</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(t, 3) + ' s';
    }
    wire(main, update); update();
  },
});

/* ---------- 2. Ball and beam ---------- */
PAGES.push({
  id: 'proto-ballbeam', sec: 'proto', group: 'Project ideas', title: 'Ball and beam', icon: 'ball',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Stability + PID', 'Ball and beam', 'A servo tilts the beam and gravity rolls the ball. The plant is a double integrator, ' + itx('\\dfrac{R(s)}{\\alpha(s)} = \\dfrac{c\\,g}{s^2}') + ', so it is unstable without control: a P controller alone only makes the ball oscillate, and derivative action is needed to settle it. Try it: set K<sub>d</sub> = 0.'),
      controls: `<h3>Ball and beam</h3>
        ${select({ id: 'ball', label: 'Ball', value: '0.7142857', options: [['0.7142857', 'Solid ball (c = 5/7)'], ['0.6', 'Hollow ball (c = 3/5)'], ['1', 'Sliding block, no rolling (c = 1)']] })}
        ${slider({ id: 'L', label: 'Beam length', unit: 'm', min: 0.4, max: 2, value: 1 })}
        ${slider({ id: 'tau', label: 'Servo time constant τ', unit: 's', min: 0.005, max: 0.3, value: 0.05, log: true })}
        <h3 class="full" style="margin-top:6px">Target and controller</h3>
        ${select({ id: 'ref', label: 'Target position', value: 'step', options: [['step', 'Step to a position'], ['square', 'Back and forth (square wave)']] })}
        ${slider({ id: 'r0', label: 'Target r', unit: 'm', min: -0.45, max: 0.45, value: 0.25, step: 0.01 })}
        ${slider({ id: 'Kp', label: 'K<sub>p</sub>', unit: 'rad/m', min: 0, max: 10, value: 1.5, step: 0.05 })}
        ${slider({ id: 'Ki', label: 'K<sub>i</sub>', unit: 'rad/(m·s)', min: 0, max: 5, value: 0, step: 0.05 })}
        ${slider({ id: 'Kd', label: 'K<sub>d</sub>', unit: 'rad·s/m', min: 0, max: 5, value: 1.1, step: 0.05 })}
        <div class="ctl full"><label><input type="checkbox" id="sat" checked> Limit beam angle to ±15°</label></div>`,
      visual: stageHTML('anim', '0 0 600 260', 'Ball rolling on a tilting beam') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Ball position') + chartHTML('ch2', 'Beam angle'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 8 });
    let D = null;
    const update = () => {
      const c = +sel('ball'), g = 9.81, Lb = num('L'), tau = num('tau');
      const refT = sel('ref'), r0 = Math.max(-Lb / 2 * 0.9, Math.min(Lb / 2 * 0.9, num('r0')));
      const Kp = num('Kp'), Ki = num('Ki'), Kd = num('Kd'), amax = $('#sat').checked ? 15 * Math.PI / 180 : Infinity;
      const ref = t => refT === 'step' ? r0 : (Math.floor(t / 5) % 2 ? -r0 : r0);
      const tEnd = refT === 'step' ? 10 : 20;
      let fellAt = null;
      const S = simLoop({
        f: (t, x, u) => [x[1], c * g * x[2], (u - x[2]) / tau], x0: [0, 0, 0], tEnd, dt: 0.001,
        ctrl: (t, x, st, dt) => {
          if (Math.abs(x[0]) > Lb / 2) { if (fellAt === null) fellAt = t; st.stop = true; }
          return pidStep(st, ref(t) - x[0], dt, Kp, Ki, Kd, -amax, amax);
        },
        out: (t, x, u) => ({ t, r: x[0], a: x[2], ref: ref(t) }),
      });
      const Pn = [c * g], Pd = P.mul([tau, 1], [1, 0, 0]);
      const Tcl = R.feedback(R.mul({ n: [Kd, Kp, Ki], d: [1, 0] }, { n: Pn, d: Pd }), { n: [1], d: [1] });
      const st = isStable(Tcl.d);
      chart($('#ch'), { series: [{ x: S.t, y: S.ref, name: 'target', dash: true, color: '#7aa6d8' }, { x: S.t, y: S.r, name: 'ball r(t)' }], ylabel: 'Position (m)', hlines: [{ y: Lb / 2, label: 'beam end' }, { y: -Lb / 2 }] });
      chart($('#ch2'), { series: [{ x: S.t, y: S.a.map(a => a * 180 / Math.PI), name: 'beam angle α', color: '#00a6d6' }], ylabel: 'Angle (deg)' });
      const si = fellAt === null && refT === 'step' ? stepInfo(S.t, S.r, r0) : null;
      $('#mets').innerHTML = metrics([['Linear closed loop', st ? '<span class="tag ok">Stable</span>' : '<span class="tag bad">Not stable</span>'], ['Ball', fellAt !== null ? `<span class="tag bad">fell off at ${fmt(fellAt, 3)} s</span>` : 'stays on'], ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'], ['Settling (2%)', si ? fmt(si.settle, 3) + ' s' : '—']]);
      setEqs(eqCard('Plant', [`\\left(\\dfrac{J}{r_b^2} + m\\right)\\ddot r = m g \\sin\\alpha \\;\\approx\\; m g\\,\\alpha \\;\\Rightarrow\\; \\ddot r = c\\,g\\,\\alpha,\\quad c = \\dfrac{m}{J/r_b^2 + m} = ${texNum(c, 3)}`, `P(s) = \\dfrac{R(s)}{\\alpha_{cmd}(s)} = \\dfrac{c g}{s^2(\\tau s + 1)} = ${tfTex({ n: Pn, d: Pd })}`], 'For a rolling ball c does not depend on the mass or radius, only on how the mass is spread.') +
        eqCard('Closed loop with PID', `T(s) = ${tfTex(Tcl)}`, `Poles: ${P.roots(Tcl.d).map(p => cStr(p, 3)).join(', ')}.`) +
        `<div class="note">With P only, the characteristic equation is τs³ + s² + cgK<sub>p</sub> = 0. The s¹ term is missing, so the Routh test fails for every K<sub>p</sub>: the ball can never settle without derivative action.</div>`);
      setMatlab('mcode', `% Ball and beam
c = ${fmtM(c, 5)}; g = 9.81; tau = ${fmtM(tau)};
s = tf('s');
P = c*g/(s^2*(tau*s + 1));     % ball position / commanded beam angle
Kp = ${fmtM(Kp)}; Ki = ${fmtM(Ki)}; Kd = ${fmtM(Kd)};
C = pid(Kp, Ki, Kd);
T = feedback(C*P, 1);
pole(T)                          % all real parts < 0 ?
r0 = ${fmtM(r0)};
t = 0:0.001:${tEnd};
${refT === 'step' ? 'step(r0*T, t); grid on\nstepinfo(r0*T)' : 'r = r0*(1 - 2*mod(floor(t/5), 2));   % square wave\nlsim(T, r, t); grid on'}
figure; rlocus(P*C/Kp)           % how the poles move with Kp
% The +/-15 deg angle limit is a Saturation block in Simulink.`);
      D = { S, Lb, fellAt };
      player.load(S.t);
    };
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const a = D.S.a[i], r = D.S.r[i], cx = 300, cy = 150, half = 230;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pt = d => [cx + d / (D.Lb / 2) * half * ca, cy - d / (D.Lb / 2) * half * sa];
      const [x1, y1] = pt(-D.Lb / 2), [x2, y2] = pt(D.Lb / 2);
      const [bx, by] = pt(Math.max(-D.Lb / 2 - 0.1, Math.min(D.Lb / 2 + 0.1, r)));
      const [tx, ty] = pt(D.S.ref[i]);
      let g = `<path d="M${cx - 40} 240 L${cx} ${cy + 6} L${cx + 40} 240 Z" fill="var(--panel2)" stroke="var(--ink)" stroke-width="2"/>`;
      g += groundSVG(60, 540, 240);
      g += `<rect x="470" y="190" width="56" height="44" rx="6" fill="var(--deep)"/><text x="498" y="216" text-anchor="middle" class="masslbl" style="font-size:12px">servo</text>`;
      const [ex, ey] = pt(D.Lb / 2 * 0.8);
      g += `<line x1="498" y1="195" x2="${ex}" y2="${ey + 6}" stroke="var(--muted)" stroke-width="3"/>`;
      g += `<line x1="${x1}" y1="${y1 + 6}" x2="${x2}" y2="${y2 + 6}" stroke="var(--pri)" stroke-width="10" stroke-linecap="round"/>`;
      g += `<path d="M${tx} ${ty - 30} L${tx} ${ty - 4}" stroke="var(--acc)" stroke-width="2" stroke-dasharray="4 3"/><path d="M${tx - 6} ${ty - 34} L${tx + 6} ${ty - 34} L${tx} ${ty - 26} Z" fill="var(--acc)"/>`;
      const rb = 13, nx = -sa, ny = -ca;
      const fallen = Math.abs(r) > D.Lb / 2;
      const bxx = bx + nx * rb, byy = by + ny * rb + (fallen ? 60 : 0);
      g += `<circle cx="${bxx}" cy="${byy}" r="${rb}" fill="#f0a020" stroke="var(--ink)" stroke-width="1.5"/>`;
      const rot = -r / 0.013; g += `<line x1="${bxx}" y1="${byy}" x2="${bxx + rb * Math.cos(rot)}" y2="${byy + rb * Math.sin(rot)}" stroke="var(--ink)" stroke-width="1.5"/>`;
      g += `<text x="20" y="28" class="lbl-i">r = ${fmt(r, 3)} m   α = ${fmt(a * 180 / Math.PI, 3)}°${fallen ? '   ball fell off' : ''}</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(D.S.t[i], 3) + ' s';
    }
    wire(main, update); update();
  },
});

/* ---------- 3. Smart water management ---------- */
PAGES.push({
  id: 'proto-water', sec: 'proto', group: 'Project ideas', title: 'Smart water management', icon: 'tank',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Liquid level + control', 'Smart water management', 'A pump fills tank 1, which drains into tank 2, which supplies the users through a demand valve. A level sensor on the controlled tank feeds an on-off or PID controller that sets the pump flow. Partway through, demand rises (the valve opens wider): watch how each controller copes.'),
      controls: `<h3>Tanks</h3>
        ${slider({ id: 'C1', label: 'Tank 1 area C₁', unit: 'm²', min: 0.2, max: 5, value: 1 })}
        ${slider({ id: 'C2', label: 'Tank 2 area C₂', unit: 'm²', min: 0.2, max: 5, value: 1 })}
        ${slider({ id: 'R1', label: 'Valve R₁', unit: 's/m²', min: 10, max: 400, value: 100, log: true })}
        ${slider({ id: 'R2', label: 'Demand valve R₂', unit: 's/m²', min: 10, max: 400, value: 100, log: true })}
        ${slider({ id: 'qmax', label: 'Pump capacity', unit: 'm³/s', min: 0.005, max: 0.1, value: 0.04, log: true })}
        ${slider({ id: 'dem', label: 'Demand increase', unit: '%', min: 0, max: 200, value: 60 })}
        <h3 class="full" style="margin-top:6px">Controller</h3>
        ${select({ id: 'cv', label: 'Controlled level', value: 'h2', options: [['h2', 'Tank 2 (h₂)'], ['h1', 'Tank 1 (h₁)']] })}
        ${slider({ id: 'sp', label: 'Set point', unit: 'm', min: 0.2, max: 2.5, value: 1.5 })}
        ${seg({ id: 'mode', label: 'Type', value: 'pid', options: [['onoff', 'On-off'], ['pid', 'PID']] })}
        ${grp('onoff', slider({ id: 'band', label: 'Dead band', unit: 'm', min: 0.01, max: 0.6, value: 0.15 }))}
        ${grp('pid', slider({ id: 'Kp', label: 'K<sub>p</sub>', unit: 'm²/s', min: 0, max: 0.3, value: 0.04 }) + slider({ id: 'Ki', label: 'K<sub>i</sub>', unit: 'm²/s²', min: 0, max: 0.005, value: 0.00025, step: 0.00005 }) + slider({ id: 'Kd', label: 'K<sub>d</sub>', unit: 'm²', min: 0, max: 5, value: 0, step: 0.1 }))}`,
      visual: stageHTML('anim', '0 0 600 270', 'Two tanks with a pump and level controller') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Levels') + chartHTML('ch2', 'Pump flow'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 9 });
    let D = null;
    const update = () => {
      const mode = sel('mode'); showModes(main, mode);
      const C1 = num('C1'), C2 = num('C2'), R1 = num('R1'), R2 = num('R2'), qmax = num('qmax'), dem = num('dem') / 100;
      const cv = sel('cv'), sp = num('sp'), band = num('band'), Kp = num('Kp'), Ki = num('Ki'), Kd = num('Kd');
      const tau = Math.max(R1 * C1, R2 * C2);
      const tEnd = Math.round(Math.min(6000, Math.max(800, 14 * tau)) / 100) * 100, tDist = tEnd / 2;
      const R2t = t => t >= tDist ? R2 / (1 + dem) : R2;
      const S = simLoop({
        f: (t, x, q) => [(q - x[0] / R1) / C1, (x[0] / R1 - x[1] / R2t(t)) / C2], x0: [0, 0], tEnd, dt: 0.25,
        ctrl: (t, x, st, dt) => {
          const h = cv === 'h2' ? x[1] : x[0];
          if (mode === 'onoff') { if (h < sp - band / 2) st.mode = 1; else if (h > sp + band / 2) st.mode = 0; return st.mode ? qmax : 0; }
          return pidStep(st, sp - h, dt, Kp, Ki, Kd, 0, qmax);
        },
        out: (t, x, q) => ({ t, h1: x[0], h2: x[1], q }),
      });
      const hc = cv === 'h2' ? S.h2 : S.h1;
      chart($('#ch'), { series: [{ x: S.t, y: S.h1, name: 'h₁ tank 1' }, { x: S.t, y: S.h2, name: 'h₂ tank 2' }], ylabel: 'Level (m)', hlines: [{ y: sp, label: 'set point', color: 'var(--warn)' }], vlines: [{ x: tDist, label: 'demand rises' }] });
      chart($('#ch2'), { series: [{ x: S.t, y: S.q, name: 'pump flow q', color: '#2e9e6a' }], ylabel: 'Flow (m³/s)', vlines: [{ x: tDist }] });
      const after = S.t.map((t, i) => t > tDist + 0.6 * (tEnd - tDist) ? hc[i] : null).filter(v => v !== null);
      const errEnd = sp - after.reduce((s, v) => s + v, 0) / Math.max(1, after.length);
      const switches = mode === 'onoff' ? S.q.reduce((n, q, i) => n + (i && (q > 0) !== (S.q[i - 1] > 0) ? 1 : 0), 0) : null;
      const needQ = sp * (cv === 'h2' ? 1 / (R2 / (1 + dem)) : 1 / R1);
      $('#mets').innerHTML = metrics([['Level error at the end', fmt(errEnd, 3) + ' m', mode === 'onoff' ? 'average, cycles inside the band' : ''], ['Flow needed after the change', fmt(cv === 'h2' ? sp / (R2 / (1 + dem)) : sp / R1, 3) + ' m³/s', needQ > qmax ? 'more than the pump can give' : ''], [mode === 'onoff' ? 'Pump switchings' : 'Peak pump flow', mode === 'onoff' ? switches : fmt(Math.max(...S.q), 3) + ' m³/s']]);
      const G = cv === 'h2' ? R.make([R2], P.mul([R1 * C1, 1], [R2 * C2, 1])) : R.make([R1], [R1 * C1, 1]);
      setEqs(eqCard('Tank model (non-interacting)', [`C_1\\dfrac{dh_1}{dt} = q - \\dfrac{h_1}{R_1},\\qquad C_2\\dfrac{dh_2}{dt} = \\dfrac{h_1}{R_1} - \\dfrac{h_2}{R_2}`, `G(s) = \\dfrac{${cv === 'h2' ? 'H_2' : 'H_1'}(s)}{Q(s)} = ${tfTex(G)}`]) +
        eqCard('Controller', mode === 'onoff' ? `q = \\begin{cases} q_{max} & h < h_{sp} - \\Delta/2 \\\\ 0 & h > h_{sp} + \\Delta/2 \\\\ \\text{unchanged} & \\text{otherwise}\\end{cases}` : `q = \\operatorname{sat}_{[0,\\,q_{max}]}\\left(K_p e + K_i\\!\\int e\\,dt + K_d\\dot e\\right),\\quad e = h_{sp} - h`,
          mode === 'onoff' ? 'On-off control is cheap and robust, but the level always cycles inside the dead band; a narrow band means frequent pump starts.' : 'Integral action removes the offset after the demand change. The pump cannot run backwards, so the output is clipped at 0 and q<sub>max</sub>, and integration pauses while clipped (anti-windup).'));
      setMatlab('mcode', `% Smart water management: two tanks, pump and level controller
C1 = ${fmtM(C1)}; C2 = ${fmtM(C2)};     % m^2
R1 = ${fmtM(R1)}; R2 = ${fmtM(R2)};     % s/m^2
qmax = ${fmtM(qmax)};              % pump capacity (m^3/s)
sp = ${fmtM(sp)};                  % set point (m)
s = tf('s');
G = ${cv === 'h2' ? 'R2/((R1*C1*s + 1)*(R2*C2*s + 1))   % H2(s)/Q(s)' : 'R1/(R1*C1*s + 1)                  % H1(s)/Q(s)'}
${mode === 'pid' ? `C = pid(${fmtM(Kp)}, ${fmtM(Ki)}, ${fmtM(Kd)});
T = feedback(C*G, 1);
step(sp*T, ${tEnd}); grid on        % linear: no pump limits, no demand change
` : ''}% Full simulation with pump limits and the demand change (Euler loop)
dt = 0.25; t = 0:dt:${tEnd}; tDist = ${tDist}; dem = ${fmtM(dem)};
h1 = zeros(size(t)); h2 = h1; q = h1; I = 0; on = 0; eprev = sp;
for k = 1:length(t)-1
  R2k = R2/(1 + dem*(t(k) >= tDist));
  h = ${cv === 'h2' ? 'h2(k)' : 'h1(k)'};
${mode === 'onoff' ? `  band = ${fmtM(band)};
  if h < sp - band/2, on = 1; elseif h > sp + band/2, on = 0; end
  q(k) = on*qmax;` : `  e = sp - h;
  u = ${fmtM(Kp)}*e + ${fmtM(Ki)}*I + ${fmtM(Kd)}*(e - eprev)/dt;  eprev = e;
  q(k) = min(max(u, 0), qmax);
  if q(k) == u, I = I + e*dt; end           % anti-windup`}
  h1(k+1) = h1(k) + dt*(q(k) - h1(k)/R1)/C1;
  h2(k+1) = h2(k) + dt*(h1(k)/R1 - h2(k)/R2k)/C2;
end
plot(t, h1, t, h2, t, sp*ones(size(t)), '--'); grid on
legend('h_1', 'h_2', 'set point'); xlabel('t (s)'); ylabel('m')`);
      D = { S, sp, cv, tDist, max: Math.max(sp * 1.4, ...S.h1, ...S.h2) * 1.05, qmax };
      player.load(S.t);
    };
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const S = D.S, H = 150, top = 70, bot = top + H;
      const lv = h => bot - H * Math.min(1, Math.max(0, h / D.max));
      const q = S.q[i], on = q > 1e-6, t = S.t[i];
      let g = '';
      g += `<rect x="20" y="${bot - 10}" width="70" height="40" rx="6" fill="var(--panel2)" stroke="var(--ink)" stroke-width="2"/><text x="55" y="${bot + 34}" text-anchor="middle" class="lbl-s">reservoir</text>`;
      g += `<circle cx="70" cy="40" r="18" fill="${on ? '#2e9e6a' : 'var(--panel2)'}" stroke="var(--ink)" stroke-width="2"/>`;
      const ang = t * 0.2 * (on ? 1 : 0) * 30;
      g += `<path d="M70 40 L${70 + 12 * Math.cos(ang)} ${40 + 12 * Math.sin(ang)} M70 40 L${70 + 12 * Math.cos(ang + 2.1)} ${40 + 12 * Math.sin(ang + 2.1)} M70 40 L${70 + 12 * Math.cos(ang + 4.2)} ${40 + 12 * Math.sin(ang + 4.2)}" stroke="var(--ink)" stroke-width="2"/>`;
      g += `<text x="70" y="14" text-anchor="middle" class="lbl-s">pump ${on ? fmt(q, 3) + ' m³/s' : 'off'}</text>`;
      g += `<path d="M55 ${bot - 10} L55 40 L52 40 M88 40 L150 40 L150 ${top + 4}" class="mech"/>`;
      if (on) g += `<rect x="146" y="${top + 4}" width="8" height="${lv(S.h1[i]) - top - 4}" fill="#2f8fe0" opacity=".5"/>`;
      g += `<rect x="110" y="${lv(S.h1[i])}" width="120" height="${bot - lv(S.h1[i])}" class="water"/><path d="M110 ${top} L110 ${bot} L230 ${bot} L230 ${top}" class="tankw"/><text x="170" y="${top - 6}" text-anchor="middle" class="lbl-s">tank 1</text>`;
      g += `<path d="M230 ${bot - 8} L330 ${bot - 8} L330 ${top + 30}" class="mech" transform="translate(0 0)"/><path d="M262 ${bot - 18} l16 20 m0 -20 l-16 20" class="mech"/><text x="270" y="${bot + 14}" text-anchor="middle" class="lbl-s">R₁</text>`;
      g += `<g transform="translate(0 20)"><rect x="310" y="${lv(S.h2[i])}" width="120" height="${bot - lv(S.h2[i])}" class="water"/><path d="M310 ${top} L310 ${bot} L430 ${bot} L430 ${top}" class="tankw"/><text x="370" y="${top - 6}" text-anchor="middle" class="lbl-s">tank 2</text>
        <path d="M430 ${bot - 8} L560 ${bot - 8}" class="mech"/><path d="M478 ${bot - 18} l16 20 m0 -20 l-16 20" class="mech" style="stroke:${t >= D.tDist ? 'var(--warn)' : 'var(--ink)'}"/><text x="486" y="${bot + 14}" text-anchor="middle" class="lbl-s">${t >= D.tDist ? 'demand ↑' : 'demand'}</text></g>`;
      const spx = D.cv === 'h2' ? [310, 430, 20] : [110, 230, 0];
      g += `<line x1="${spx[0] - 8}" x2="${spx[1] + 8}" y1="${lv(D.sp) + spx[2]}" y2="${lv(D.sp) + spx[2]}" stroke="var(--warn)" stroke-width="2" stroke-dasharray="6 4"/><text x="${spx[1] + 12}" y="${lv(D.sp) + spx[2] + 4}" class="lbl-s" style="fill:var(--warn)">set point</text>`;
      g += `<text x="250" y="26" class="lbl-i">h₁ = ${fmt(S.h1[i], 3)} m   h₂ = ${fmt(S.h2[i], 3)} m</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(t, 4) + ' s';
    }
    wire(main, update); update();
  },
});

/* ---------- 4. Smart HVAC ---------- */
PAGES.push({
  id: 'proto-hvac', sec: 'proto', group: 'Project ideas', title: 'Smart HVAC', icon: 'thermo',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Thermal + control', 'Smart HVAC room', 'A room stores heat (thermal capacitance C) and loses it through its walls (thermal resistance R): exactly the RC first-order model of the tank and the RC circuit. A heater/air-conditioner adds or removes power, and a thermostat (on-off) or PI controller decides how much. Halfway through, a window opens.'),
      controls: `<h3>Room</h3>
        ${slider({ id: 'Rt', label: 'Wall resistance R', unit: 'K/W', min: 0.001, max: 0.03, value: 0.008, log: true })}
        ${slider({ id: 'Ct', label: 'Thermal capacitance C', unit: 'kJ/K', min: 100, max: 3000, value: 600, log: true })}
        ${slider({ id: 'Tout', label: 'Outdoor temperature', unit: '°C', min: -5, max: 48, value: 42 })}
        ${slider({ id: 'T0', label: 'Starting room temperature', unit: '°C', min: 10, max: 45, value: 34 })}
        ${slider({ id: 'Pmax', label: 'Heating / cooling power', unit: 'kW', min: 0.5, max: 10, value: 5 })}
        ${slider({ id: 'win', label: 'Open window: heat loss ×', min: 1, max: 4, value: 2, step: 0.1 })}
        <h3 class="full" style="margin-top:6px">Controller</h3>
        ${slider({ id: 'sp', label: 'Set temperature', unit: '°C', min: 16, max: 30, value: 23, step: 0.5 })}
        ${seg({ id: 'mode', label: 'Type', value: 'pi', options: [['onoff', 'Thermostat (on-off)'], ['pi', 'PI control']] })}
        ${grp('onoff', slider({ id: 'band', label: 'Dead band', unit: '°C', min: 0.2, max: 4, value: 1, step: 0.1 }))}
        ${grp('pi', slider({ id: 'Kp', label: 'K<sub>p</sub>', unit: 'W/K', min: 0, max: 5000, value: 1500 }) + slider({ id: 'Ki', label: 'K<sub>i</sub>', unit: 'W/(K·s)', min: 0, max: 10, value: 1.5, step: 0.05 }))}`,
      visual: stageHTML('anim', '0 0 600 260', 'Room with heater, air conditioner and thermostat') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Room temperature') + chartHTML('ch2', 'Heating (+) / cooling (−) power'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 9 });
    let D = null;
    const update = () => {
      const mode = sel('mode'); showModes(main, mode);
      const Rt = num('Rt'), Ct = num('Ct') * 1000, Tout = num('Tout'), T0 = num('T0'), Pm = num('Pmax') * 1000, win = num('win');
      const sp = num('sp'), band = num('band'), Kp = num('Kp'), Ki = num('Ki');
      const tau = Rt * Ct, tEnd = Math.round(Math.min(6 * 3600, Math.max(1800, 8 * tau)) / 60) * 60, tW = tEnd / 2;
      const S = simLoop({
        f: (t, x, u) => [(u - (x[0] - Tout) * (t >= tW ? win : 1) / Rt) / Ct], x0: [T0], tEnd, dt: 2,
        ctrl: (t, x, st, dt) => {
          const T = x[0];
          if (mode === 'onoff') {
            if (T > sp + band / 2) st.mode = -1; else if (T < sp - band / 2) st.mode = 1;
            else if ((st.mode === -1 && T < sp) || (st.mode === 1 && T > sp)) st.mode = 0;
            return st.mode * Pm;
          }
          return pidStep(st, sp - T, dt, Kp, Ki, 0, -Pm, Pm);
        },
        out: (t, x, u) => ({ t: t / 60, T: x[0], u }),
      });
      chart($('#ch'), { series: [{ x: S.t, y: S.T, name: 'room T', color: '#e8453c' }], ylabel: 'Temperature (°C)', xlabel: 'Time (min)', zeroY: false, hlines: [{ y: sp, label: 'set point', color: '#1565c0' }, { y: Tout, label: 'outdoor' }], vlines: [{ x: tW / 60, label: 'window opens' }] });
      chart($('#ch2'), { series: [{ x: S.t, y: S.u.map(u => u / 1000), name: 'power', color: '#1565c0' }], ylabel: 'Power (kW)', xlabel: 'Time (min)' });
      const energy = S.u.reduce((s, u, i) => s + (i ? Math.abs(u) * (S.t[i] - S.t[i - 1]) * 60 : 0), 0) / 3.6e6;
      const need = (sp - Tout) * win / Rt;
      const reach = S.t.findIndex(t => true) >= 0 ? S.t.find((t, i) => Math.abs(S.T[i] - sp) < 0.5) : null;
      $('#mets').innerHTML = metrics([['Time to reach ±0.5 °C', reach !== undefined && reach !== null ? fmt(reach, 3) + ' min' : 'not reached'], ['Power needed with window open', fmt(Math.abs(need) / 1000, 3) + ' kW', Math.abs(need) > Pm ? 'more than available' : (need < 0 ? 'cooling' : 'heating')], ['Energy used', fmt(energy, 3) + ' kWh'], ['Time constant RC', fmt(tau / 60, 3) + ' min']]);
      const G = R.make([Rt], [tau, 1]);
      setEqs(eqCard('Room model', [`C\\dfrac{dT}{dt} = u - \\dfrac{T - T_{out}}{R}`, `\\dfrac{\\Delta T(s)}{U(s)} = \\dfrac{R}{RCs+1} = ${tfTex(G)}`], 'Same form as a single tank (h ↔ T, q ↔ heat flow) and an RC circuit (v ↔ T, i ↔ heat flow).') +
        eqCard('Controller', mode === 'onoff' ? `u = \\begin{cases} +P_{max} & T < T_{sp} - \\Delta/2 \\\\ -P_{max} & T > T_{sp} + \\Delta/2 \\\\ 0 & \\text{once back at } T_{sp}\\end{cases}` : `u = \\operatorname{sat}_{\\pm P_{max}}\\left(K_p e + K_i\\!\\int e\\,dt\\right),\\quad e = T_{sp} - T`,
          mode === 'onoff' ? 'A thermostat with heating, cooling and an off band in between. It overshoots the band because the room keeps drifting after switching.' : 'Proportional action alone leaves an offset because the walls always leak heat; the integral term supplies exactly the power needed to cancel the leak.'));
      setMatlab('mcode', `% Smart HVAC room
R = ${fmtM(Rt)};          % K/W
C = ${fmtM(Ct)};          % J/K
Tout = ${fmtM(Tout)}; T0 = ${fmtM(T0)}; sp = ${fmtM(sp)};   % deg C
Pmax = ${fmtM(Pm)};       % W
s = tf('s');
G = R/(R*C*s + 1)         % room temperature rise / heater power
${mode === 'pi' ? `Cpi = pid(${fmtM(Kp)}, ${fmtM(Ki)});
T = feedback(Cpi*G, 1);   % linear loop (no power limit)
` : ''}% Full simulation with the power limit and the open window (Euler loop)
dt = 2; t = 0:dt:${tEnd}; tW = ${tW}; win = ${fmtM(win)};
Tr = zeros(size(t)); Tr(1) = T0; u = zeros(size(t)); I = 0; m = 0;
for k = 1:length(t)-1
  e = sp - Tr(k);
${mode === 'onoff' ? `  band = ${fmtM(band)};
  if Tr(k) > sp + band/2, m = -1; elseif Tr(k) < sp - band/2, m = 1;
  elseif (m == -1 && Tr(k) < sp) || (m == 1 && Tr(k) > sp), m = 0; end
  u(k) = m*Pmax;` : `  v = ${fmtM(Kp)}*e + ${fmtM(Ki)}*I;
  u(k) = min(max(v, -Pmax), Pmax);
  if u(k) == v, I = I + e*dt; end            % anti-windup`}
  loss = (Tr(k) - Tout)*(1 + (win - 1)*(t(k) >= tW))/R;
  Tr(k+1) = Tr(k) + dt*(u(k) - loss)/C;
end
plot(t/60, Tr, t/60, sp*ones(size(t)), '--'); grid on
xlabel('t (min)'); ylabel('T (deg C)')`);
      D = { S, sp, Tout, tW: tW / 60, Pm };
      player.load(S.t);
    };
    function tempColor(T) { const f = Math.max(0, Math.min(1, (T - 14) / 28)); const r = Math.round(60 + 195 * f), b = Math.round(230 - 180 * f), g = Math.round(150 - 60 * Math.abs(f - 0.5)); return `rgb(${r},${g},${b})`; }
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const T = D.S.T[i], u = D.S.u[i], t = D.S.t[i], open = t >= D.tW;
      let g = `<rect x="0" y="0" width="600" height="260" fill="none"/>`;
      g += `<rect x="90" y="40" width="380" height="190" rx="6" fill="${tempColor(T)}" opacity=".3" stroke="var(--ink)" stroke-width="4"/>`;
      g += `<rect x="${open ? 470 : 462}" y="80" width="10" height="70" fill="var(--bg)" stroke="var(--ink)" stroke-width="2" transform="${open ? 'rotate(-35 470 80)' : ''}"/>`;
      if (open) for (let k = 0; k < 3; k++) { const x = 500 + ((t * 8 + k * 20) % 60); g += `<path d="M${x} ${95 + k * 18} q 8 -6 16 0 t 16 0" stroke="var(--muted)" fill="none" stroke-width="2"/>`; }
      g += `<text x="540" y="40" text-anchor="middle" class="lbl-s">outside</text><text x="540" y="60" text-anchor="middle" class="lbl-i">${fmt(D.Tout, 3)} °C</text>`;
      const heat = u > 1, cool = u < -1, lvl = Math.min(1, Math.abs(u) / D.Pm);
      g += `<rect x="110" y="170" width="90" height="44" rx="6" fill="${heat ? `rgba(232,69,60,${0.35 + 0.65 * lvl})` : 'var(--panel2)'}" stroke="var(--ink)" stroke-width="2"/>`;
      for (let k = 0; k < 5; k++) g += `<line x1="${122 + k * 16}" y1="176" x2="${122 + k * 16}" y2="208" stroke="var(--ink)" stroke-width="2" opacity=".5"/>`;
      g += `<text x="155" y="232" text-anchor="middle" class="lbl-s">heater</text>`;
      g += `<rect x="300" y="52" width="150" height="40" rx="8" fill="${cool ? `rgba(47,143,224,${0.35 + 0.65 * lvl})` : 'var(--panel2)'}" stroke="var(--ink)" stroke-width="2"/><text x="375" y="108" text-anchor="middle" class="lbl-s">air conditioner</text>`;
      const fa = t * (cool ? 2 : 0);
      g += `<g transform="translate(330 72)">${[0, 1, 2].map(k => `<ellipse rx="10" ry="4" transform="rotate(${(fa * 57 + k * 120) % 360})" fill="var(--ink)" opacity=".6"/>`).join('')}</g>`;
      g += `<rect x="220" y="120" width="120" height="64" rx="10" fill="var(--deep)"/><text x="280" y="148" text-anchor="middle" style="fill:#fff;font:700 22px var(--font)">${T.toFixed(1)}°</text><text x="280" y="170" text-anchor="middle" style="fill:#9fd0ff;font:13px var(--font)">set ${D.sp}° · ${heat ? 'heating' : cool ? 'cooling' : 'idle'}</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(t, 3) + ' min';
    }
    wire(main, update); update();
  },
});

/* ---------- 5. Antenna azimuth ---------- */
PAGES.push({
  id: 'proto-antenna', sec: 'proto', group: 'From the slides', title: 'Antenna azimuth control', icon: 'dish',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Position control', 'Antenna azimuth position control', 'The classic example from the course and Nise’s textbook: a potentiometer reads the desired and actual azimuth, a preamplifier of gain K and a power amplifier drive a DC motor, and gears turn the antenna. Raising K makes the antenna faster but less damped, and past a critical gain the loop goes unstable.'),
      controls: `<h3>Settings</h3>
        ${slider({ id: 'K', label: 'Preamplifier gain K', min: 1, max: 4000, value: 80, log: true })}
        ${slider({ id: 'th', label: 'Desired azimuth change', unit: 'deg', min: 10, max: 180, value: 90 })}
        <p class="hint full">Values from Nise: ${itx('K_{pot} = \\dfrac{1}{\\pi}')} V/rad, power amplifier ${itx('\\dfrac{100}{s+100}')}, motor and load ${itx('\\dfrac{2.083}{s(s+1.71)}')}, gear ratio 0.1.</p>`,
      visual: stageHTML('anim', '0 0 600 260', 'Top view of the antenna turning') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Azimuth angle'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 7 });
    let D = null;
    const update = () => {
      const K = num('K'), th = num('th');
      const Gol = R.make([6.63 * K], P.mul([1, 0], P.mul([1, 1.71], [1, 100])));
      const T = R.feedback(Gol, { n: [1], d: [1] });
      const st = isStable(T.d), tEnd = st ? Math.min(autoTime(T.d), 30) : 12;
      const sim = simTF(T, 'step', tEnd, th);
      const si = st ? stepInfo(sim.t, sim.y, th) : null;
      const range = stableKRange([6.63], P.mul([1, 0], P.mul([1, 1.71], [1, 100])), 1e5);
      chart($('#ch'), { series: [{ x: sim.t, y: sim.t.map(() => th), name: 'desired θᵢ', dash: true, color: '#7aa6d8' }, { x: sim.t, y: sim.y, name: 'antenna θ₀', color: st ? '#1565c0' : '#e8453c' }], ylabel: 'Angle (deg)' });
      $('#mets').innerHTML = metrics([['Closed loop', st ? '<span class="tag ok">Stable</span>' : '<span class="tag bad">Unstable</span>', `stable for K < ${fmt(range[0] ? range[0][1] : NaN, 4)}`], ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'], ['Peak time', si ? fmt(si.tpeak, 3) + ' s' : '—'], ['Settling (2%)', si ? fmt(si.settle, 3) + ' s' : '—']]);
      setEqs(eqCard('Open-loop transfer function', [`G(s) = \\underbrace{\\dfrac{1}{\\pi}}_{pot}\\cdot\\underbrace{K}_{preamp}\\cdot\\underbrace{\\dfrac{100}{s+100}}_{power\\ amp}\\cdot\\underbrace{\\dfrac{2.083}{s(s+1.71)}}_{motor + load}\\cdot\\underbrace{0.1}_{gears} = \\dfrac{6.63K}{s(s+1.71)(s+100)}`, `T(s) = \\dfrac{G}{1+G} = ${tfTex(T)}`], `Closed-loop poles: ${P.roots(T.d).map(p => cStr(p, 3)).join(', ')}.`) +
        eqCard('Routh–Hurwitz', `s^3 + 101.71s^2 + 171s + 6.63K = 0 \\;\\Rightarrow\\; 0 < K < \\dfrac{101.71\\times171}{6.63} = ${texNum(101.71 * 171 / 6.63, 5)}`, 'Above that gain two poles cross into the right half-plane and the antenna swings with growing amplitude.'));
      setMatlab('mcode', `% Antenna azimuth position control (Nise; Lecture 1 cover example)
K = ${fmtM(K)};                        % preamplifier gain
Kpot = 1/pi;                         % V/rad
Gpa  = tf(100, [1 100]);             % power amplifier
Gm   = tf(2.083, [1 1.71 0]);        % motor and load
Kg   = 0.1;                          % gears
G = Kpot*K*Gpa*Gm*Kg                 % = 6.63K/(s(s+1.71)(s+100))
T = feedback(G, 1);
pole(T)
step(${fmtM(th)}*T, ${fmtM(tEnd, 3)}); grid on          % degrees
stepinfo(${fmtM(th)}*T)
% critical gain from the Routh table
Kcr = 101.71*171/6.63
rlocus(G/K)`);
      D = { sim, th };
      player.load(sim.t);
    };
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const a = D.sim.y[i] * Math.PI / 180, cx = 220, cy = 135;
      let g = `<circle cx="${cx}" cy="${cy}" r="105" fill="var(--panel2)" stroke="var(--line)" stroke-width="2"/>`;
      for (let k = 0; k < 12; k++) { const q = k * Math.PI / 6; g += `<line x1="${cx + 96 * Math.cos(q)}" y1="${cy - 96 * Math.sin(q)}" x2="${cx + 105 * Math.cos(q)}" y2="${cy - 105 * Math.sin(q)}" class="mech thin"/>`; }
      const td = D.th * Math.PI / 180;
      g += `<line x1="${cx}" y1="${cy}" x2="${cx + 118 * Math.cos(td)}" y2="${cy - 118 * Math.sin(td)}" stroke="var(--acc)" stroke-width="2.5" stroke-dasharray="7 5"/><text x="${cx + 128 * Math.cos(td)}" y="${cy - 128 * Math.sin(td)}" class="lbl-s" text-anchor="middle">target</text>`;
      const ux = Math.cos(a), uy = -Math.sin(a), px = -uy, py = ux;
      const dish = `M${cx + px * 60 + ux * 10} ${cy + py * 60 + uy * 10} Q${cx + ux * 60} ${cy + uy * 60} ${cx - px * 60 + ux * 10} ${cy - py * 60 + uy * 10} Q${cx + ux * 30} ${cy + uy * 30} ${cx + px * 60 + ux * 10} ${cy + py * 60 + uy * 10} Z`;
      g += `<path d="${dish}" fill="var(--pri)" stroke="var(--deep)" stroke-width="2"/><line x1="${cx + ux * 25}" y1="${cy + uy * 25}" x2="${cx + ux * 85}" y2="${cy + uy * 85}" stroke="var(--ink)" stroke-width="3"/><circle cx="${cx + ux * 85}" cy="${cy + uy * 85}" r="5" fill="var(--ink)"/><circle cx="${cx}" cy="${cy}" r="9" fill="var(--deep)"/>`;
      g += `<text x="380" y="70" class="lbl-i">θ₀ = ${fmt(D.sim.y[i], 4)}°</text><text x="380" y="96" class="lbl-s">target θᵢ = ${fmt(D.th, 3)}°</text><text x="380" y="122" class="lbl-s">error = ${fmt(D.th - D.sim.y[i], 3)}°</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(D.sim.t[i], 3) + ' s';
    }
    wire(main, update); update();
  },
});

/* ---------- 6. Watt governor ---------- */
PAGES.push({
  id: 'proto-governor', sec: 'proto', group: 'From the slides', title: 'Watt’s speed governor', icon: 'governor',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Speed control', 'Watt’s speed governor', 'The first famous feedback controller (Lecture 2). Flyballs spun by the engine rise as speed increases and, through a linkage, close the fuel valve. When a load is added the engine slows, the balls drop, the valve opens and the speed recovers most of the way. It is proportional control, so a small speed droop remains.'),
      controls: `<h3>Engine</h3>
        ${slider({ id: 'J', label: 'Engine inertia J', unit: 'kg·m²', min: 1, max: 50, value: 10, log: true })}
        ${slider({ id: 'B', label: 'Friction B', unit: 'N·m·s', min: 0.5, max: 20, value: 2, log: true })}
        ${slider({ id: 'Kt', label: 'Torque per valve opening K<sub>t</sub>', unit: 'N·m', min: 100, max: 2000, value: 500, log: true })}
        ${slider({ id: 'TL', label: 'Load torque added', unit: 'N·m', min: 10, max: 300, value: 100 })}
        <h3 class="full" style="margin-top:6px">Governor</h3>
        ${slider({ id: 'm', label: 'Flyball mass m', unit: 'kg', min: 0.2, max: 5, value: 1 })}
        ${slider({ id: 'c', label: 'Damping c', unit: 'N·s/m', min: 0.5, max: 30, value: 4, log: true })}
        ${slider({ id: 'k', label: 'Spring k', unit: 'N/m', min: 20, max: 500, value: 100, log: true })}
        ${slider({ id: 'kg', label: 'Centrifugal gain k<sub>g</sub>', unit: 'N/(rad/s)', min: 0.1, max: 5, value: 1, log: true })}
        ${slider({ id: 'Kv', label: 'Linkage gain K<sub>v</sub>', unit: '1/m', min: 0, max: 20, value: 4 })}`,
      visual: stageHTML('anim', '0 0 600 280', 'Flyball governor controlling an engine') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Engine speed after the load is added'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 8 });
    let D = null;
    const update = () => {
      const J = num('J'), B = num('B'), Kt = num('Kt'), TL = num('TL'), m = num('m'), c = num('c'), k = num('k'), kg = num('kg'), Kv = num('Kv');
      const N0 = 1000, w0 = N0 * 2 * Math.PI / 60, t1 = 1;
      const den = P.add(P.mul([J, B], [m, c, k]), [Kt * Kv * kg]);
      const st = isStable(den);
      const sl = Math.min(...P.roots(den).map(r => -r.re).filter(v => v > 1e-9)), tEnd = Math.min(60, Math.max(6, t1 + 6 / (isFinite(sl) ? sl : 1)));
      const run = gov => simLoop({
        f: (t, x) => { const TLt = t >= t1 ? TL : 0; const v = gov ? -Kv * x[1] : 0; return [(-B * x[0] + Kt * v - TLt) / J, x[2], (kg * x[0] - c * x[2] - k * x[1]) / m]; },
        x0: [0, 0, 0], tEnd, dt: Math.min(0.002, 0.2 / Math.sqrt(k / m)),
        out: (t, x) => ({ t, w: x[0], x: x[1], v: gov ? -Kv * x[1] : 0 }),
      });
      const G = run(true), O = run(false);
      const rpm = w => N0 + w * 60 / (2 * Math.PI);
      chart($('#ch'), { series: [{ x: O.t, y: O.w.map(rpm), name: 'without governor', color: '#9aa9c0' }, { x: G.t, y: G.w.map(rpm), name: 'with governor', color: '#1565c0', width: 2.6 }], ylabel: 'Speed (rpm)', zeroY: false, hlines: [{ y: N0, label: 'set speed' }], vlines: [{ x: t1, label: 'load added' }] });
      const dOpen = -TL / B, dGov = -TL / (B + Kt * Kv * kg / k);
      $('#mets').innerHTML = metrics([['Speed drop, no governor', fmt(-dOpen * 60 / (2 * Math.PI), 4) + ' rpm'], ['Speed drop, governor', st ? fmt(-dGov * 60 / (2 * Math.PI), 4) + ' rpm' : '—', 'proportional droop'], ['Loop', st ? '<span class="tag ok">Stable</span>' : '<span class="tag bad">Hunting (unstable)</span>']]);
      setEqs(eqCard('Linearised model (changes from the set speed)', [`J\\dot{\\omega} = -B\\omega + K_t v - T_L`, `m\\ddot x + c\\dot x + kx = k_g\\,\\omega,\\qquad v = -K_v x`]) +
        eqCard('Transfer function from load to speed', [`\\dfrac{\\Omega(s)}{T_L(s)} = \\dfrac{-(ms^2+cs+k)}{(Js+B)(ms^2+cs+k) + K_tK_vk_g}`, `\\text{characteristic: } ${polyTex(den)} = 0`], `Steady drop with the governor: ${itx(`\\Delta\\omega = -\\dfrac{T_L}{B + \\frac{K_tK_vk_g}{k}} = ${texNum(dGov, 3)}\\ \\text{rad/s}`)}, versus ${itx(`-\\dfrac{T_L}{B} = ${texNum(dOpen, 3)}\\ \\text{rad/s}`)} without it.`) +
        `<div class="note">Raise K<sub>v</sub> or lower the damping c and the governor starts to “hunt”: the third-order loop becomes unstable, exactly the problem Maxwell analysed in 1868 and the start of stability theory.</div>`);
      setMatlab('mcode', `% Watt flyball governor (linearised)
J = ${fmtM(J)}; B = ${fmtM(B)}; Kt = ${fmtM(Kt)};      % engine
m = ${fmtM(m)}; c = ${fmtM(c)}; k = ${fmtM(k)}; kg = ${fmtM(kg)}; Kv = ${fmtM(Kv)};   % governor
s = tf('s');
Ge = 1/(J*s + B);                 % speed / net torque
Gg = kg/(m*s^2 + c*s + k);        % sleeve position / speed
T_open = -Ge;                     % speed change per load torque, no governor
T_gov  = -feedback(Ge, Kt*Kv*Gg); % with governor feedback
pole(T_gov)
TL = ${fmtM(TL)}; t1 = ${t1};
t = 0:0.001:${fmtM(tEnd, 3)};
load = TL*(t >= t1);
w_open = lsim(T_open, load, t);
w_gov  = lsim(T_gov, load, t);
rpm = @(w) ${N0} + w*60/(2*pi);
plot(t, rpm(w_open), t, rpm(w_gov)); grid on
legend('without governor', 'with governor'); ylabel('rpm')`);
      D = { G, O, rpm, xmax: maxAbs(G.x) };
      player.load(G.t);
    };
    let spin = 0, lastT = 0;
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const S = D.G, t = S.t[i], w = 104.7 + S.w[i];
      spin += Math.max(0, w) * Math.max(0, t - lastT) * 0.06; if (t < lastT) spin = 0; lastT = t;
      const lift = Math.max(-1, Math.min(1, S.x[i] / D.xmax));
      const armA = (40 + 14 * lift) * Math.PI / 180, L = 80, cx = 170, topY = 50;
      const bx = Math.sin(armA) * L, by = topY + Math.cos(armA) * L;
      const persp = Math.cos(spin);
      let g = `<line x1="${cx}" y1="30" x2="${cx}" y2="250" stroke="var(--ink)" stroke-width="5"/>`;
      g += `<line x1="${cx}" y1="${topY}" x2="${cx + bx * persp}" y2="${by}" stroke="var(--ink)" stroke-width="3"/><line x1="${cx}" y1="${topY}" x2="${cx - bx * persp}" y2="${by}" stroke="var(--ink)" stroke-width="3"/>`;
      const sleeveY = topY + 2 * Math.cos(armA) * L * 0.75;
      g += `<line x1="${cx + bx * persp}" y1="${by}" x2="${cx}" y2="${sleeveY}" stroke="var(--muted)" stroke-width="2"/><line x1="${cx - bx * persp}" y1="${by}" x2="${cx}" y2="${sleeveY}" stroke="var(--muted)" stroke-width="2"/>`;
      g += `<rect x="${cx - 14}" y="${sleeveY - 7}" width="28" height="14" fill="var(--acc)" stroke="var(--ink)"/>`;
      g += `<circle cx="${cx + bx * persp}" cy="${by}" r="16" fill="#f0a020" stroke="var(--ink)" stroke-width="1.5"/><circle cx="${cx - bx * persp}" cy="${by}" r="16" fill="#f0a020" stroke="var(--ink)" stroke-width="1.5"/>`;
      const v = Math.max(0, Math.min(1, 0.5 + S.v[i] / Math.max(0.05, 4 * maxAbs(D.G.v))));
      g += `<path d="M${cx + 14} ${sleeveY} L300 ${sleeveY} L300 120" class="mech thin"/><rect x="280" y="120" width="60" height="30" fill="var(--panel2)" stroke="var(--ink)" stroke-width="2"/><rect x="284" y="124" width="${52 * v}" height="22" fill="#2e9e6a"/><text x="310" y="166" text-anchor="middle" class="lbl-s">fuel valve</text>`;
      g += `<rect x="380" y="150" width="150" height="90" rx="10" fill="var(--pri)" stroke="var(--deep)" stroke-width="2"/><text x="455" y="190" text-anchor="middle" class="masslbl">engine</text><text x="455" y="212" text-anchor="middle" class="masslbl" style="font-size:13px">${t >= 1 ? 'load on' : 'no load'}</text>`;
      g += `<path d="M340 135 L455 135 L455 150" class="mech thin"/><path d="M380 240 L${cx} 240" class="mech thin"/>`;
      g += `<text x="380" y="60" class="lbl-i">${fmt(D.rpm(S.w[i]), 4)} rpm</text><text x="380" y="84" class="lbl-s">without governor: ${fmt(D.rpm(D.O.w[i]), 4)} rpm</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(t, 3) + ' s';
    }
    wire(main, update); update();
  },
});

/* ---------- 7. Gearbox motor position drive ---------- */
PAGES.push({
  id: 'proto-gearbox', sec: 'proto', group: 'From the slides', title: 'Gearbox motor drive', icon: 'gear',
  render(main) {
    main.innerHTML = pageHTML({
      ...protoHead('Mechanical + control', 'Gearbox motor position drive', 'Lecture 6, Example 5 with a controller added: a motor drives a load through a reduction gearbox, and a PID controller sets the motor torque to turn the output shaft to a target angle. Change the gear ratio and see the reflected inertia n²I<sub>m</sub> change the response.'),
      controls: `<h3>Drive</h3>
        ${slider({ id: 'Im', label: 'Motor inertia I<sub>m</sub>', unit: 'kg·m²', min: 0.0005, max: 0.1, value: 0.005, log: true })}
        ${slider({ id: 'Cm', label: 'Motor damping C<sub>m</sub>', unit: 'N·m·s', min: 0, max: 0.05, value: 0.002, step: 0.0005 })}
        ${slider({ id: 'Io', label: 'Load inertia I<sub>o</sub>', unit: 'kg·m²', min: 0.01, max: 5, value: 0.5, log: true })}
        ${slider({ id: 'Co', label: 'Load damping C<sub>o</sub>', unit: 'N·m·s', min: 0, max: 5, value: 0.2 })}
        ${slider({ id: 'n', label: 'Gear ratio n', min: 1, max: 30, value: 8, step: 0.5 })}
        <h3 class="full" style="margin-top:6px">Position controller</h3>
        ${slider({ id: 'ref', label: 'Target angle', unit: 'deg', min: 10, max: 360, value: 120 })}
        ${slider({ id: 'Kp', label: 'K<sub>p</sub>', unit: 'N·m/rad', min: 0, max: 5, value: 1 })}
        ${slider({ id: 'Ki', label: 'K<sub>i</sub>', unit: 'N·m/(rad·s)', min: 0, max: 3, value: 0, step: 0.05 })}
        ${slider({ id: 'Kd', label: 'K<sub>d</sub>', unit: 'N·m·s/rad', min: 0, max: 2, value: 0.25, step: 0.01 })}
        <div class="ctl full"><label><input type="checkbox" id="sat"> Limit motor torque to ±</label>${slider({ id: 'Tmax', label: 'Torque limit', unit: 'N·m', min: 0.1, max: 5, value: 1 })}</div>`,
      visual: stageHTML('anim', '0 0 600 260', 'Motor and gearbox turning a load') + '<div class="mets" id="mets"></div>' + chartHTML('ch', 'Output angle') + chartHTML('ch2', 'Motor torque'),
    });
    const player = new Player($('#anim-play'), i => draw(i), { dur: 7 });
    let D = null;
    const update = () => {
      const Im = num('Im'), Cm = num('Cm'), Io = num('Io'), Co = num('Co'), n = num('n');
      const ref = num('ref') * Math.PI / 180, Kp = num('Kp'), Ki = num('Ki'), Kd = num('Kd'), lim = $('#sat').checked ? num('Tmax') : Infinity;
      const Je = Io + n * n * Im, Be = Co + n * n * Cm;
      const G = R.make([n], [Je, Be, 0]);
      const T = R.feedback(R.mul({ n: [Kd, Kp, Ki], d: [1, 0] }, G), { n: [1], d: [1] });
      const st = isStable(T.d);
      const tEnd = st ? Math.min(30, autoTime(T.d)) : 10;
      const S = simLoop({
        f: (t, x, u) => [x[1], (n * u - Be * x[1]) / Je], x0: [0, 0], tEnd, dt: Math.min(0.001, tEnd / 5000),
        ctrl: (t, x, s, dt) => pidStep(s, ref - x[0], dt, Kp, Ki, Kd, -lim, lim),
        out: (t, x, u) => ({ t, th: x[0], u }),
      });
      chart($('#ch'), { series: [{ x: S.t, y: S.t.map(() => ref * 180 / Math.PI), name: 'target', dash: true, color: '#7aa6d8' }, { x: S.t, y: S.th.map(v => v * 180 / Math.PI), name: 'output θ₀' }], ylabel: 'Angle (deg)' });
      const uplot = S.u.map(u => Math.max(-50, Math.min(50, u)));
      chart($('#ch2'), { series: [{ x: S.t, y: uplot, name: 'motor torque T<sub>m</sub>'.replace(/<[^>]+>/g, ''), color: '#e8453c' }], ylabel: 'Torque (N·m)' });
      const si = st ? stepInfo(S.t, S.th, ref) : null;
      $('#mets').innerHTML = metrics([['J<sub>eq</sub> = I<sub>o</sub> + n²I<sub>m</sub>', fmt(Je, 4) + ' kg·m²', `motor share ${fmt(n * n * Im / Je * 100, 3)} %`], ['Overshoot', si ? fmt(si.os, 3) + ' %' : '—'], ['Settling (2%)', si ? fmt(si.settle, 3) + ' s' : '—'], ['Peak torque', fmt(peakOf(S.u), 3) + ' N·m', 'D-term kick at t = 0']]);
      setEqs(eqCard('Plant (output shaft)', [`(I_o + n^2I_m)\\ddot\\theta_0 + (C_o + n^2C_m)\\dot\\theta_0 = n\\,T_m`, `G(s) = \\dfrac{\\Theta_0(s)}{T_m(s)} = ${tfTex(G)}`]) +
        eqCard('Closed loop with PID', `T(s) = ${tfTex(T)}`, `Poles: ${P.roots(T.d).map(p => cStr(p, 3)).join(', ')}.`));
      setMatlab('mcode', `% Gearbox motor position drive (Lecture 6, Example 5 + PID)
Im = ${fmtM(Im)}; Cm = ${fmtM(Cm)}; Io = ${fmtM(Io)}; Co = ${fmtM(Co)}; n = ${fmtM(n)};
Jeq = Io + n^2*Im;  Beq = Co + n^2*Cm;
G = tf(n, [Jeq Beq 0])          % Theta_o(s)/Tm(s)
C = pid(${fmtM(Kp)}, ${fmtM(Ki)}, ${fmtM(Kd)});
T = feedback(C*G, 1);
ref = deg2rad(${fmtM(num('ref'))});
step(ref*T, ${fmtM(tEnd, 3)}); grid on
stepinfo(ref*T)
% motor torque needed
U = feedback(C, G);             % Tm(s)/R(s)
figure; step(ref*U, ${fmtM(tEnd, 3)}); grid on${isFinite(lim) ? '\n% The torque limit is nonlinear: use a Saturation block in Simulink.' : ''}`);
      D = { S, n, ref };
      player.load(S.t);
    };
    function gear(cx, cy, r, teeth, ang, fill) {
      let d = '';
      for (let i = 0; i < teeth * 2; i++) {
        const a0 = ang + i * Math.PI / teeth, a1 = ang + (i + 1) * Math.PI / teeth, rr = i % 2 ? r : r + 7;
        d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a0)).toFixed(1) + ' ' + (cy + rr * Math.sin(a0)).toFixed(1) + 'L' + (cx + rr * Math.cos(a1)).toFixed(1) + ' ' + (cy + rr * Math.sin(a1)).toFixed(1);
      }
      return `<path d="${d}Z" fill="${fill}" stroke="var(--deep)" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="var(--bg)" stroke="var(--deep)"/>`;
    }
    function draw(i) {
      if (!D) return; const svg = $('#anim'); if (!svg) return;
      const th = D.S.th[i], n = D.n, r2 = 85, r1 = Math.max(12, r2 / n), cx2 = 400, cy = 135, cx1 = cx2 - r2 - r1 - 7;
      const t2 = Math.max(12, Math.round(r2 / 5)), t1 = Math.max(6, Math.round(r1 / 5));
      let g = gear(cx2, cy, r2, t2, -th, 'var(--pri)');
      g += `<line x1="${cx2}" y1="${cy}" x2="${cx2 + 70 * Math.cos(-th)}" y2="${cy + 70 * Math.sin(-th)}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
      g += `<line x1="${cx2}" y1="${cy}" x2="${cx2 + 100 * Math.cos(-D.ref)}" y2="${cy + 100 * Math.sin(-D.ref)}" stroke="var(--acc)" stroke-width="2.5" stroke-dasharray="6 4"/>`;
      g += gear(cx1, cy, r1, t1, th * n + Math.PI / t1, 'var(--acc)');
      const mw = Math.max(30, cx1 - r1 - 50);
      g += `<rect x="30" y="${cy - 28}" width="${mw}" height="56" rx="8" fill="var(--panel2)" stroke="var(--ink)" stroke-width="2"/><text x="${30 + mw / 2}" y="${cy + 5}" text-anchor="middle" class="lbl-i">motor</text>`;
      const u = D.S.u[i];
      g += `<text x="20" y="28" class="lbl-i">θ₀ = ${fmt(th * 180 / Math.PI, 4)}°   T<tspan font-size="11" dy="3">m</tspan><tspan dy="-3"> = ${fmt(u, 3)} N·m</tspan></text>`;
      g += `<text x="${cx2}" y="${cy + r2 + 30}" text-anchor="middle" class="lbl-s">output shaft · dashed: target</text>`;
      svg.innerHTML = g;
      $('#anim-t').textContent = 't = ' + fmt(D.S.t[i], 3) + ' s';
    }
    wire(main, update); update();
  },
});
