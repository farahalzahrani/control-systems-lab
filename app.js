/* app.js — navigation, routing and the home page. */
'use strict';

const ICONS = {
  spring: '<path d="M2 12h3l2-5 3 10 3-10 3 10 2-5h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  gear: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  tank: '<path d="M5 4v16h14V4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 12h14v8H5z" fill="currentColor" opacity=".35"/>',
  piston: '<rect x="3" y="7" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7v10M9 12h12" stroke="currentColor" stroke-width="2"/>',
  gauge: '<circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 13l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  sigma: '<path d="M17 5H7l6 7-6 7h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  blocks: '<rect x="2" y="9" width="7" height="6" fill="none" stroke="currentColor" stroke-width="2"/><rect x="15" y="9" width="7" height="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 12h6" stroke="currentColor" stroke-width="2"/>',
  matrix: '<path d="M7 4H4v16h3M17 4h3v16h-3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9.5" cy="9" r="1.3" fill="currentColor"/><circle cx="14.5" cy="9" r="1.3" fill="currentColor"/><circle cx="9.5" cy="15" r="1.3" fill="currentColor"/><circle cx="14.5" cy="15" r="1.3" fill="currentColor"/>',
  wave: '<path d="M2 18c4 0 4-12 8-12s3 9 6 9 3-4 6-4" fill="none" stroke="currentColor" stroke-width="2"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M3 15h18M9 4v16" stroke="currentColor" stroke-width="1.6"/>',
  target: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  knob: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12V5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  locus: '<path d="M3 12h6M9 12c3 0 5-4 6-9M9 12c3 0 5 4 6 9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10l4 4M11 10l-4 4" stroke="currentColor" stroke-width="1.8"/>',
  car: '<path d="M3 15l2-5h11l4 5v3H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7.5" cy="18" r="2" fill="currentColor"/><circle cx="16.5" cy="18" r="2" fill="currentColor"/>',
  ball: '<path d="M2 17l20-6" stroke="currentColor" stroke-width="2.4"/><circle cx="14" cy="9.5" r="3" fill="currentColor"/>',
  thermo: '<path d="M10 4a2 2 0 014 0v9.5a4 4 0 11-4 0z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="17" r="1.8" fill="currentColor"/>',
  dish: '<path d="M4 8c3 8 9 11 14 9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 14l7-7M15 7l1.5-1.5" stroke="currentColor" stroke-width="2"/><path d="M10 21h6" stroke="currentColor" stroke-width="2"/>',
  uni: '<path d="M3 9l9-5 9 5-9 5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 11.5V16c3 2 7 2 10 0v-4.5M21 9v5" fill="none" stroke="currentColor" stroke-width="2"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/>',
  person: '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  governor: '<path d="M12 2v20M12 5l-6 7M12 5l6 7" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="13" r="2.5" fill="currentColor"/><circle cx="18" cy="13" r="2.5" fill="currentColor"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const SEC_TITLES = { lab: 'System Lab', tool: 'Analysis Tools', proto: 'Prototypes' };

/* ---------- home ---------- */
PAGES.unshift({
  id: 'home', sec: 'home', title: 'Home',
  render(main) {
    const D = (t) => `<span data-tex="${esc(t)}" data-inline="1"></span>`, DB = (t) => `<span class="fblock" data-tex="${esc(t)}"></span>`;
    main.innerHTML = `
    <section class="cbanner" aria-label="Course information">
      <div class="ccode"><span>MENG</span><b>366</b></div>
      <div class="cmain">
        <h1>System Dynamics and Control</h1>
        <ul class="cinfo">
          <li>${icon('uni')}<div><small>University</small><span>King Abdulaziz University · Faculty of Engineering</span></div></li>
          <li>${icon('gear')}<div><small>Department</small><span>Mechanical Engineering · Production and Mechanical Systems Design</span></div></li>
          <li>${icon('person')}<div><small>Instructor</small><span>Prof. Mohamed A. Eltaher</span></div></li>
          <li>${icon('pen')}<div><small>Prepared by</small><span>Farah Alzahrani</span></div></li>
        </ul>
      </div>
    </section>
    <section class="hero">
      <div>
        <h2 class="hero-h">About the course</h2>
        <p>This course is about how physical systems move and respond over time, and how to make them do what we want. You turn a real machine (a mass on a spring, a motor and gearbox, a water tank, a hydraulic actuator) into a mathematical model, predict its behaviour with the Laplace transform, and then design a feedback controller that keeps it stable, fast and accurate.</p>
        <p style="color:#9fd0ff;font-size:15px">In the chart: a system hit by a disturbance at t = 6 s. Without feedback it drifts away; with feedback the controller pulls it back.</p>
      </div>
      <div class="demo">
        <div class="chart" id="hch"></div>
        <div class="hero-ctl">
          ${seg({ id: 'hmode', label: 'Controller', value: 'pi', options: [['p', 'P'], ['pi', 'PI']] })}
          ${slider({ id: 'hK', label: 'Gain K<sub>p</sub>', min: 0.2, max: 20, value: 4, log: true })}
          ${slider({ id: 'hd', label: 'Disturbance', min: -0.8, max: 0.8, value: -0.4, step: 0.05 })}
        </div>
      </div>
    </section>

    <section class="band">
      <h2>Why it matters for mechanical engineers</h2>
      <p class="lead">Almost every machine a mechanical engineer designs moves, vibrates, heats up or carries a fluid, and almost every modern one has a controller. This course is where mechanics, fluids, thermodynamics and electrical circuits meet in one language: differential equations and transfer functions.</p>
      <div class="why">
        ${[
          ['car', 'Vehicles', 'Suspensions that absorb bumps, cruise control, engine and brake control: all are mass–spring–damper systems with a controller around them.'],
          ['thermo', 'HVAC and thermal systems', 'Buildings, refrigeration and process heating are first-order thermal systems. Thermostats and PI controllers keep them at the set point.'],
          ['gear', 'Machines and robotics', 'CNC machines, robot arms, conveyors and servo drives need precise position and speed control through motors and gear trains.'],
          ['piston', 'Fluid power', 'Excavators, presses and aircraft actuators use hydraulic and pneumatic servos, the same pilot valves and cylinders modelled in the course.'],
          ['tank', 'Process and water systems', 'Tanks, pumps and valves in plants and water networks are liquid-level systems with level and flow control.'],
          ['governor', 'Energy and power', 'Turbines and engines run at constant speed under changing load thanks to governors, the oldest feedback controllers.'],
        ].map(([ic, t, d]) => `<div class="wcard">${icon(ic)}<b>${t}</b><span>${d}</span></div>`).join('')}
      </div>
      <div class="gain">
        <b>What you can do after this course</b>
        <ul>
          <li>Write the equations of motion of mechanical, electrical, fluid and thermal systems and turn them into transfer functions and state-space models.</li>
          <li>Predict the response before anything is built: rise time, overshoot, settling time and steady-state error.</li>
          <li>Decide whether a design is stable, and for which gains.</li>
          <li>Choose and tune P, PI, PD and PID controllers, and check the result in MATLAB.</li>
        </ul>
      </div>
    </section>

    <section class="band">
      <h2>The course, step by step</h2>
      <p class="lead">The topics build on each other: first the tools, then the models, then the analysis, then the design. Each step links to the page on this site where you can try it.</p>
      <ol class="road">
        ${[
          ['Introduction to control', 'Open-loop and closed-loop systems, the parts of a control loop, and the history from Watt’s governor to modern control.', '#proto-governor', 'Watt’s governor'],
          ['Laplace transform', 'Turning differential equations into algebra: transform pairs, partial fractions and the inverse transform.' + DB('F(s) = \\mathcal{L}\\{f(t)\\} = \\int_0^{\\infty} f(t)\\,e^{-st}\\,dt'), '#tool-laplace', 'Laplace tool'],
          ['Block diagrams and state space', 'Combining blocks in series, parallel and feedback, and writing an nth-order system as n first-order equations.', '#tool-block', 'Block diagrams'],
          ['Modelling physical systems', 'Mechanical, liquid-level, electrical, hydraulic and pneumatic systems: each becomes a transfer function, for example the mass–spring–damper:' + DB('\\dfrac{X(s)}{F(s)} = \\dfrac{1}{ms^2 + bs + k}'), '#lab-mechanical', 'System Lab'],
          ['Time response', 'First-order systems and their time constant; second-order systems, ' + D('\\omega_n') + ' and ' + D('\\zeta') + ', and the specifications that describe a response.', '#tool-response', 'Time response'],
          ['Stability', 'Where the poles are, and the Routh–Hurwitz test that tells you without solving for them.', '#tool-routh', 'Routh–Hurwitz'],
          ['Steady-state error', 'How accurately a system follows steps, ramps and parabolas, from the system type and the error constants.', '#tool-sse', 'Steady-state error'],
          ['Control actions', 'Proportional, integral and derivative action, and how each one changes the response.', '#tool-pid', 'PID comparison'],
          ['Root locus', 'How the closed-loop poles move as the gain changes, and how to pick a gain from the plot.', '#tool-rootlocus', 'Root locus'],
        ].map(([t, d, href, lk], i) => `<li><span class="n">${i + 1}</span><div><b>${t}</b><p>${d}</p><a href="${href}">Try it: ${lk} →</a></div></li>`).join('')}
      </ol>
    </section>

    <section class="band">
      <h2>One idea, many systems</h2>
      <p class="lead">Different physics, same mathematics. Each domain has an element that stores one kind of energy, one that stores another, and one that dissipates it, so their equations have the same form.</p>
      <div class="card scroll"><table class="stack analog">
        <thead><tr><th>System</th><th>Through / across</th><th>Inertia-like</th><th>Capacitance-like</th><th>Resistance-like</th></tr></thead>
        <tbody>
          <tr><td><b>Mechanical translation</b></td><td>force F, velocity v</td><td>mass ${D('F = m\\dfrac{d^2x}{dt^2}')}</td><td>spring ${D('F = kx')}</td><td>damper ${D('F = b\\dfrac{dx}{dt}')}</td></tr>
          <tr><td><b>Mechanical rotation</b></td><td>torque T, angular velocity ω</td><td>inertia ${D('T = J\\dfrac{d^2\\theta}{dt^2}')}</td><td>torsion spring ${D('T = K\\theta')}</td><td>damper ${D('T = B\\dfrac{d\\theta}{dt}')}</td></tr>
          <tr><td><b>Electrical</b></td><td>current i, voltage v</td><td>inductor ${D('v = L\\dfrac{di}{dt}')}</td><td>capacitor ${D('i = C\\dfrac{dv}{dt}')}</td><td>resistor ${D('v = Ri')}</td></tr>
          <tr><td><b>Liquid level</b></td><td>flow q, head h</td><td>usually neglected</td><td>tank ${D('q = C\\dfrac{dh}{dt}')}</td><td>valve ${D('q = \\dfrac{h}{R}')}</td></tr>
          <tr><td><b>Pneumatic</b></td><td>mass flow q, pressure p</td><td>usually neglected</td><td>vessel ${D('q = C\\dfrac{dp}{dt}')}</td><td>restriction ${D('q = \\dfrac{\\Delta p}{R}')}</td></tr>
          <tr><td><b>Thermal</b></td><td>heat flow q, temperature T</td><td>none</td><td>heat capacity ${D('q = C\\dfrac{dT}{dt}')}</td><td>wall ${D('q = \\dfrac{\\Delta T}{R}')}</td></tr>
        </tbody></table></div>
    </section>

    <section class="band">
      <h2>Symbols and units</h2>
      <p class="lead">The symbols used on every page of this site, with their SI units. A dash means the quantity has no unit.</p>
      <div class="card scroll"><table class="units">
        <thead><tr><th>Symbol</th><th>Meaning</th><th>SI unit</th></tr></thead>
        <tbody><tr class="grp"><td colspan="3">Mechanical translation</td></tr><tr><td><b>m</b></td><td>mass</td><td>kg</td></tr><tr><td><b>b</b></td><td>viscous damping coefficient</td><td>N·s/m</td></tr><tr><td><b>k</b></td><td>spring stiffness</td><td>N/m</td></tr><tr><td><b>x, v</b></td><td>displacement, velocity</td><td>m, m/s</td></tr><tr><td><b>F</b></td><td>force</td><td>N</td></tr><tr class="grp"><td colspan="3">Mechanical rotation</td></tr><tr><td><b>J</b></td><td>moment of inertia</td><td>kg·m²</td></tr><tr><td><b>B</b></td><td>rotational damping</td><td>N·m·s/rad</td></tr><tr><td><b>K</b></td><td>torsional stiffness</td><td>N·m/rad</td></tr><tr><td><b>θ, ω</b></td><td>angle, angular velocity</td><td>rad, rad/s</td></tr><tr><td><b>T</b></td><td>torque</td><td>N·m</td></tr><tr><td><b>N₁/N₂</b></td><td>gear ratio</td><td>—</td></tr><tr class="grp"><td colspan="3">Electrical</td></tr><tr><td><b>R</b></td><td>resistance</td><td>Ω</td></tr><tr><td><b>L</b></td><td>inductance</td><td>H</td></tr><tr><td><b>C</b></td><td>capacitance</td><td>F</td></tr><tr><td><b>v, i</b></td><td>voltage, current</td><td>V, A</td></tr><tr><td><b>K<sub>b</sub>, K<sub>t</sub></b></td><td>back-emf and torque constants</td><td>V·s/rad, N·m/A</td></tr><tr class="grp"><td colspan="3">Liquid level</td></tr><tr><td><b>h</b></td><td>head (level)</td><td>m</td></tr><tr><td><b>q</b></td><td>volume flow rate</td><td>m³/s</td></tr><tr><td><b>C</b></td><td>tank capacitance (cross-section area)</td><td>m²</td></tr><tr><td><b>R</b></td><td>valve resistance</td><td>s/m²</td></tr><tr class="grp"><td colspan="3">Hydraulic</td></tr><tr><td><b>x, y</b></td><td>pilot-valve and piston displacement</td><td>m</td></tr><tr><td><b>A</b></td><td>piston area</td><td>m²</td></tr><tr><td><b>K<sub>1</sub>, K<sub>2</sub></b></td><td>valve flow-gain coefficients</td><td>m²/s, m²/(N·s)</td></tr><tr><td><b>p</b></td><td>pressure</td><td>Pa = N/m²</td></tr><tr class="grp"><td colspan="3">Pneumatic</td></tr><tr><td><b>p</b></td><td>gauge pressure</td><td>Pa</td></tr><tr><td><b>q</b></td><td>mass flow rate</td><td>kg/s</td></tr><tr><td><b>C</b></td><td>vessel capacitance</td><td>kg/Pa = m·s²</td></tr><tr><td><b>R</b></td><td>restriction resistance</td><td>Pa·s/kg = 1/(m·s)</td></tr><tr class="grp"><td colspan="3">Thermal</td></tr><tr><td><b>T, θ</b></td><td>temperature</td><td>°C or K</td></tr><tr><td><b>q</b></td><td>heat flow rate</td><td>W</td></tr><tr><td><b>C</b></td><td>thermal capacitance</td><td>J/K</td></tr><tr><td><b>R</b></td><td>thermal resistance</td><td>K/W</td></tr><tr class="grp"><td colspan="3">Response and control</td></tr><tr><td><b>s</b></td><td>Laplace variable</td><td>1/s</td></tr><tr><td><b>ω<sub>n</sub>, ω<sub>d</sub></b></td><td>natural and damped frequency</td><td>rad/s</td></tr><tr><td><b>ζ</b></td><td>damping ratio</td><td>—</td></tr><tr><td><b>τ, T</b></td><td>time constant</td><td>s</td></tr><tr><td><b>t<sub>r</sub>, t<sub>p</sub>, t<sub>s</sub></b></td><td>rise, peak and settling time</td><td>s</td></tr><tr><td><b>M<sub>p</sub></b></td><td>maximum overshoot</td><td>%</td></tr><tr><td><b>K<sub>p</sub>, K<sub>i</sub>, K<sub>d</sub></b></td><td>proportional, integral, derivative gains</td><td>output/error, ×1/s, ×s</td></tr><tr><td><b>K<sub>p</sub>, K<sub>v</sub>, K<sub>a</sub></b></td><td>position, velocity, acceleration error constants</td><td>—, 1/s, 1/s²</td></tr></tbody></table></div>
    </section>

    <section class="band">
      <h2>How the results are checked</h2>
      <p class="lead">Every number on this site is computed live from the values you enter, so it is worth knowing how those numbers are produced and checked.</p>
      <div class="verify">
        ${[
          ['sigma', 'Models', 'Each transfer function comes from the equations of motion shown on its page. Changing a parameter rebuilds the model; nothing is looked up from a table.'],
          ['wave', 'Time responses', 'Responses are simulated with a fourth-order Runge–Kutta solver on the state-space form, then checked against the closed-form results: the time constant, peak time, overshoot and the final value theorem.'],
          ['table', 'Stability', 'The Routh table and the roots of the characteristic equation must agree. The range of stable gains is found from the exact points where the roots cross the jω-axis.'],
          ['target', 'Known answers', 'Critical gains, steady-state errors and design gains were compared with worked examples whose answers are known, and they match.'],
          ['knob', 'MATLAB', 'The MATLAB box on each page uses your values, so running it with tf, step, rlocus and stepinfo reproduces the same curves and numbers.'],
          ['gear', 'Limits', 'All models are linear: they hold for small motions around an operating point. A model without a published reference solution is still waiting for independent checking.'],
        ].map(([ic, t, d]) => `<div class="wcard">${icon(ic)}<b>${t}</b><span>${d}</span></div>`).join('')}
      </div>
    </section>

    <section class="band">
      <h2>The feedback loop</h2>
      <p class="lead">A closed-loop system measures its own output, compares it with what you asked for and acts on the difference. Every page on this site is built from these blocks.</p>
      <div class="card bd"><svg viewBox="0 0 760 210" role="img" aria-label="Feedback loop block diagram">
        <defs><marker id="ha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink)"/></marker></defs>
        <text x="8" y="66" class="lbl-s">reference r(t)</text><path d="M8 80H88" class="mech" marker-end="url(#ha)"/>
        <circle cx="102" cy="80" r="14" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/><text x="78" y="102" class="lbl-s">+</text><text x="108" y="108" class="lbl-s">−</text>
        <path d="M116 80H196" class="mech" marker-end="url(#ha)"/><text x="128" y="70" class="lbl-s">error e(t)</text>
        <rect x="196" y="55" width="130" height="50" rx="8" fill="var(--pri)"/><text x="261" y="85" text-anchor="middle" class="masslbl">Controller</text>
        <path d="M326 80H416" class="mech" marker-end="url(#ha)"/><text x="334" y="70" class="lbl-s">control u(t)</text>
        <rect x="416" y="55" width="140" height="50" rx="8" fill="var(--deep)"/><text x="486" y="85" text-anchor="middle" class="masslbl">Plant G(s)</text>
        <path d="M486 10V53" class="mech" marker-end="url(#ha)"/><text x="494" y="24" class="lbl-s">disturbance</text>
        <path d="M556 80H748" class="mech" marker-end="url(#ha)"/><text x="640" y="70" class="lbl-s">output c(t)</text>
        <circle cx="660" cy="80" r="4" fill="var(--ink)"/><path d="M660 80V170H556" class="mech" marker-end="url(#ha)"/>
        <rect x="416" y="146" width="140" height="48" rx="8" fill="var(--panel2)" stroke="var(--pri)" stroke-width="2"/><text x="486" y="175" text-anchor="middle" class="lbl-i">Sensor H(s)</text>
        <path d="M416 170H102V96" class="mech" marker-end="url(#ha)"/>
      </svg></div>
      <div class="m center" data-tex="${esc('\\dfrac{C(s)}{R(s)} = \\dfrac{G_c(s)\\,G(s)}{1 + G_c(s)\\,G(s)\\,H(s)}')}"></div>
    </section>

    <section class="band">
      <h2>Explore the site</h2>
      <div class="cards">
        <a class="scard" href="#lab-mechanical">${icon('spring')}<b>System Lab</b><span>Mechanical, electrical, liquid-level, hydraulic and pneumatic systems, each with several system types. Set any values and get the equation, transfer function, state space and an animated response.</span><span class="go">Open the lab →</span></a>
        <a class="scard" href="#tool-laplace">${icon('locus')}<b>Analysis Tools</b><span>Laplace and partial fractions, block diagram reduction, state space, time response, Routh–Hurwitz, steady-state error, PID and root locus.</span><span class="go">Open the tools →</span></a>
        <a class="scard" href="#proto-suspension">${icon('car')}<b>Prototypes</b><span>Complete control systems: active car suspension, ball and beam, smart water tanks, smart HVAC, antenna azimuth, Watt’s governor and a gearbox drive.</span><span class="go">Open the prototypes →</span></a>
      </div>
      <div class="steps" style="margin-top:16px">
        <div><b>1 · Set the values</b><span>Sliders and number boxes accept any value, not just textbook values.</span></div>
        <div><b>2 · Watch it move</b><span>The animation and the plots update at once, with overshoot, settling time and stability beside them.</span></div>
        <div><b>3 · Read the model</b><span>Equations of motion, transfer functions and state-space forms are written out with your numbers.</span></div>
        <div><b>4 · Check in MATLAB</b><span>Copy the generated code: same values, same commands as the course.</span></div>
      </div>
    </section>`;
    const upd = () => {
      const K = num('hK'), d = num('hd'), pi = sel('hmode') === 'pi';
      const tau = 1.5, tEnd = 14, td = 6;
      const f = (t, x, u) => [(u + (t >= td ? d : 0) - x[0]) / tau];
      const ol = simLoop({ f, x0: [0], tEnd, dt: 0.01, ctrl: () => 1, out: (t, x) => ({ t, y: x[0] }) });
      const cl = simLoop({ f, x0: [0], tEnd, dt: 0.01, ctrl: (t, x, st, dt) => pidStep(st, 1 - x[0], dt, K, pi ? K / tau : 0, 0), out: (t, x) => ({ t, y: x[0] }) });
      chart($('#hch'), { series: [{ x: ol.t, y: ol.y, name: 'open loop (no feedback)', color: '#9cc0ff', dash: true }, { x: cl.t, y: cl.y, name: 'closed loop', color: '#5fd3ff', width: 3 }], ylabel: 'Output', hlines: [{ y: 1, label: 'reference', color: '#ffffff' }], vlines: [{ x: td, label: 'disturbance' }], height: 250 });
    };
    wire(main, upd); upd();
  },
});

/* ---------- navigation ---------- */
function buildSide(sec, id) {
  const side = $('#side');
  const shell = $('.shell');
  if (sec === 'home') { shell.classList.add('noside'); side.innerHTML = ''; return; }
  shell.classList.remove('noside');
  const pages = PAGES.filter(p => p.sec === sec);
  const groups = [...new Set(pages.map(p => p.group))];
  side.innerHTML = groups.map(g => `<h2>${g}</h2>` + pages.filter(p => p.group === g).map(p => `<a href="#${p.id}" ${p.id === id ? 'aria-current="true"' : ''}>${icon(p.icon)}<span>${p.title}</span></a>`).join('')).join('');
  const cur = $('a[aria-current]', side);
  if (cur && side.scrollWidth > side.clientWidth) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
}
let lastPage = null;
function route() {
  const id = (location.hash || '#home').slice(1);
  let page = PAGES.find(p => p.id === id), sub;
  if (!page) { page = PAGES.find(p => p.types && id.startsWith(p.id + '-')); if (page) sub = id.slice(page.id.length + 1); }
  if (!page) page = PAGES.find(p => p.id === 'lab-' + ({ translational: 'mechanical', rotational: 'mechanical' }[id.slice(4)] || '')) || PAGES[0];
  $$('.main-nav a').forEach(a => a.setAttribute('aria-current', a.dataset.sec === page.sec));
  buildSide(page.sec, page.id);
  document.title = page.id === 'home' ? 'Control Systems Lab' : `${page.title} · ${SEC_TITLES[page.sec]} · Control Systems Lab`;
  const main = $('#main');
  const same = lastPage === page.id, y = scrollY;
  LEARN_KEY = page.id;
  try { page.render(main, sub); enhancePage(main); }
  catch (e) { main.innerHTML = `<p class="err">This page hit an error: ${esc(e.message)}</p>`; console.error(e); }
  window.scrollTo({ top: same ? y : 0 });
  lastPage = page.id;
  try { localStorage.setItem('csl-last', page.id); } catch (e) { /* storage unavailable */ }
}
{ const y = document.getElementById('yr'); if (y) y.textContent = new Date().getFullYear(); }
function setNavH() { document.documentElement.style.setProperty('--navh', $('.top').offsetHeight + 'px'); }
addEventListener('hashchange', route);
addEventListener('resize', setNavH);
setNavH();
route();
