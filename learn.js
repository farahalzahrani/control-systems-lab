/* ---------- "What it means", "Try this" and "Assumptions" for every system and prototype ----------
   Text between $…$ is rendered with KaTeX. */
const LEARN = {
  /* ===== Mechanical ===== */
  'lab-mechanical-msd': {
    means: [
      'The mass stores kinetic energy, the spring stores potential energy and the damper turns motion into heat. The balance between them decides how the mass moves.',
      'Natural frequency $\\omega_n = \\sqrt{\\dfrac{k}{m}}$ sets how fast it oscillates; damping ratio $\\zeta = \\dfrac{b}{2\\sqrt{km}}$ sets how quickly the oscillation dies out.',
      'The final position under a constant force $F$ is $x_{ss} = \\dfrac{F}{k}$: only the spring matters once the motion stops.',
    ],
    tries: [
      'Set the damping b close to zero: the mass keeps oscillating almost forever (ζ → 0).',
      'Raise b slowly: the smallest b with no overshoot is the critical damping $b_c = 2\\sqrt{km}$ (ζ = 1), the fastest response that does not oscillate. Larger b still gives no overshoot, only a slower response.',
      'Make the mass four times larger: the undamped natural frequency halves, because $\\omega_n \\propto \\dfrac{1}{\\sqrt m}$. The damping ratio ζ also drops, so the response oscillates more.',
    ],
    assume: 'Linear spring (force ∝ stretch), viscous damper (force ∝ velocity), no dry friction, the mass moves along one line only.',
  },
  'lab-mechanical-vertical': {
    means: [
      'Gravity only shifts the equilibrium point down by $\\dfrac{mg}{k}$; measured from that point the motion is exactly the same as the horizontal system.',
      'That is why the weight does not appear in the transfer function.',
    ],
    tries: [
      'Compare with the horizontal mass–spring–damper using the same m, b and k: the responses are identical.',
      'Lower k: the static sag grows and the oscillation becomes slower.',
    ],
    assume: 'Displacement measured from the static equilibrium position; linear spring and damper.',
  },
  'lab-mechanical-base': {
    means: [
      'Here the force comes through the spring and damper from the moving support, as in a car seat or a machine on a vibrating floor.',
      'At low frequencies the mass follows the base; near $\\omega_n$ it moves more than the base; at high frequencies it hardly moves: this is vibration isolation.',
    ],
    tries: [
      'Use a step input: the mass ends up where the base went, since nothing holds it back.',
      'Lower the damping b and watch the mass overshoot the base motion.',
      'Lower k to make the mount softer: the mass reacts more slowly and isolates better from fast motion.',
    ],
    assume: 'The base motion is imposed (it is not affected by the mass); linear spring and damper.',
  },
  'lab-mechanical-series': {
    means: [
      'With the spring and damper in series there is no mass, so the system is first order: no oscillation is possible.',
      'The time constant is $\\tau = \\dfrac{b}{k}$. The output reaches 63 % of its final change after one τ and about 98 % after 4τ.',
    ],
    tries: [
      'Double b: the response becomes twice as slow.',
      'Double k: the response becomes twice as fast.',
    ],
    assume: 'Massless connection point between the spring and the damper.',
  },
  'lab-mechanical-twomass': {
    means: [
      'Two masses give two natural frequencies (two modes): in one the masses move together, in the other they move against each other.',
      'The force acts on one mass, but the other one also moves through the coupling spring; its response is usually smoother and delayed.',
    ],
    tries: [
      'Set the coupling spring very small: the masses behave almost independently.',
      'Set b to zero: the beating between the two modes becomes visible.',
    ],
    assume: 'Linear springs and damper, frictionless surface, motion along one line.',
  },
  'lab-mechanical-vert2': {
    means: [
      'A hanging two-mass chain also has two modes. The damper between the masses only damps the motion in which they move relative to each other.',
    ],
    tries: [
      'Raise the damper b₂: the relative motion dies out quickly, but the masses can still swing together on the top spring.',
      'Make m₂ much smaller than m₁: it acts like a small attached mass that follows m₁.',
    ],
    assume: 'Displacements measured from static equilibrium, so gravity drops out.',
  },
  'lab-mechanical-quarter': {
    means: [
      'One wheel and a quarter of the car body: the soft suspension spring isolates the body, while the stiff tyre keeps the wheel on the road.',
      'Two modes appear: slow body bounce (about 1–2 Hz) and fast wheel hop (about 10 Hz).',
    ],
    tries: [
      'Raise the shock absorber B₁: the body settles faster, but more of the road shock reaches it.',
      'Make the suspension spring K₁ stiffer: the ride becomes harsher (higher body frequency).',
      'See the Active car suspension prototype for the same model with a controller.',
    ],
    assume: 'Linear springs and dampers, the tyre always touches the road, only vertical motion.',
  },
  'lab-mechanical-rotor': {
    means: [
      'The rotational twin of the mass–spring–damper: inertia J replaces mass, a torsional spring K replaces k and viscous friction B replaces b.',
      '$\\omega_n = \\sqrt{\\dfrac{K}{J}}$ and $\\zeta = \\dfrac{B}{2\\sqrt{KJ}}$, exactly as in the translational case.',
    ],
    tries: [
      'Set B to zero: the disc oscillates forever.',
      'Increase J: the disc turns more slowly and overshoots for longer.',
    ],
    assume: 'Linear torsional spring, viscous friction, rigid shaft and disc.',
  },
  'lab-mechanical-rot2': {
    means: [
      'Two discs on a flexible shaft, like a motor driving a load through a long coupling. The flexibility causes a resonance that a controller must avoid exciting.',
    ],
    tries: [
      'Make K₂ (the connecting shaft) stiffer: the two discs move more like one body.',
      'Lower B₂: the second disc rings after the first one stops.',
    ],
    assume: 'Linear torsional springs and viscous friction; shaft inertia neglected.',
  },
  'lab-mechanical-gear': {
    means: [
      'A reduction gearbox multiplies torque by n and divides speed by n.',
      'Seen from the motor, the load inertia shrinks by $n^2$: $I_{eq} = I_m + \\dfrac{I_o}{n^2}$. That is why a small motor can drive a heavy load through a large ratio.',
    ],
    tries: [
      'Increase the gear ratio n: the load inertia matters less and the output speed drops.',
      'Set n = 1: the motor must carry the full load inertia.',
    ],
    assume: 'Rigid, lossless gears with no backlash.',
  },
  /* ===== Electrical ===== */
  'lab-electrical-rlc': {
    means: [
      'The electrical analogue of the mass–spring–damper: L acts like mass, $\\dfrac{1}{C}$ like stiffness and R like damping.',
      '$\\omega_n = \\dfrac{1}{\\sqrt{LC}}$ and $\\zeta = \\dfrac{R}{2}\\sqrt{\\dfrac{C}{L}}$.',
    ],
    tries: [
      'Lower R to a few ohms: the capacitor voltage rings before it settles.',
      'Raise R: the smallest R with no overshoot gives critical damping (ζ = 1); larger R only makes the response slower.',
      'Switch the output to the resistor voltage: it shows the current, which dies out after a step.',
    ],
    assume: 'Ideal R, L and C; ideal voltage source; no load on the output.',
  },
  'lab-electrical-rc': {
    means: [
      'A first-order system with time constant $\\tau = RC$. It passes slow signals and smooths out fast ones (a low-pass filter).',
    ],
    tries: [
      'Double R or C: the charging takes twice as long.',
      'Use a ramp input: after a short delay the output follows the input, lagging by τ.',
    ],
    assume: 'Ideal components; nothing connected across the capacitor.',
  },
  'lab-electrical-cr': {
    means: [
      'Taking the output across the resistor gives a high-pass filter: sudden changes pass, steady voltages are blocked.',
      'After a step, the output jumps and then decays to zero with $\\tau = RC$.',
    ],
    tries: [
      'Make RC small: the output becomes a short spike, close to the derivative of the input.',
      'Use a ramp input: the output settles at a constant value equal to RC × slope.',
    ],
    assume: 'Ideal components; no load on the output.',
  },
  'lab-electrical-rl': {
    means: [
      'The inductor resists changes of current. The current rises with time constant $\\tau = \\dfrac{L}{R}$ and settles at $\\dfrac{V}{R}$.',
    ],
    tries: [
      'Double L: the current rises twice as slowly, but reaches the same final value.',
      'Double R: the current rises twice as fast, but to half the value.',
    ],
    assume: 'Ideal inductor with no winding resistance besides R.',
  },
  'lab-electrical-ladder': {
    means: [
      'Two RC stages in cascade give a second-order system with real poles, so the response is slow and never overshoots.',
      'The stages load each other, so the result is not simply the product of two single RC filters.',
    ],
    tries: [
      'Make R₂ much larger than R₁: the loading effect becomes small and the result approaches the product of the two stages.',
      'Compare the step response with the single RC filter: notice the S-shaped start.',
    ],
    assume: 'Ideal components; no load on the output.',
  },
  'lab-electrical-lead': {
    means: [
      'A lead network adds a zero before a pole: it boosts fast changes, adding phase lead that speeds up a feedback loop and improves stability.',
      'On a step, the output jumps first and then settles to a lower value.',
    ],
    tries: [
      'Increase R₁: the zero and pole move apart and the initial jump becomes larger compared with the final value.',
      'Increase C: the network reacts more slowly.',
    ],
    assume: 'Ideal components; driven by an ideal source and loaded by a high impedance.',
  },
  'lab-electrical-probB': {
    means: [
      'A third-order network: the inductor and capacitors exchange energy, so oscillation is possible while R adds the damping.',
    ],
    tries: [
      'Lower R and watch the oscillation grow.',
      'Change L: the ringing frequency changes as $\\dfrac{1}{\\sqrt{LC}}$.',
    ],
    assume: 'Ideal components; no load on the output.',
  },
  /* ===== Liquid level ===== */
  'lab-liquid-single': {
    means: [
      'The tank area C stores water and the outlet valve R resists flow. The level rises with time constant $\\tau = RC$ and settles where outflow equals inflow: $h_{ss} = R\\,q_{in}$.',
    ],
    tries: [
      'Double the area C: the level rises twice as slowly but reaches the same height.',
      'Double R (close the valve partly): the final level doubles and the response becomes slower.',
    ],
    assume: 'Linearised valve (flow ∝ level) about the operating point; constant tank area.',
  },
  'lab-liquid-noninter': {
    means: [
      'Tank 1 drains freely into tank 2, so tank 2 does not affect tank 1. The transfer function is the product of two first-order systems.',
    ],
    tries: [
      'Watch tank 2: it starts slowly (S-shaped curve) because it waits for tank 1 to fill.',
      'Compare with the interacting tanks using the same values: the non-interacting system responds faster.',
    ],
    assume: 'Linearised valves; tank 1 discharges above the water surface of tank 2.',
  },
  'lab-liquid-inter': {
    means: [
      'The valve connects the two tanks directly, so the flow depends on the level difference: each tank slows the other down.',
      'The poles are still real, but they are spread further apart than for the non-interacting pair.',
    ],
    tries: [
      'Use the same values as the non-interacting tanks and compare the time to reach the final level.',
      'Make C₂ very small: tank 2 follows tank 1 almost instantly.',
    ],
    assume: 'Linearised valves about the operating point.',
  },
  'lab-liquid-pump': {
    means: [
      'The pump feeds the tank through an inlet valve, and the tank drains through an outlet valve. Both resistances set the final level and the speed.',
    ],
    tries: [
      'Close the outlet (raise R₂): the final level rises.',
      'Raise R₁: the inlet flow falls and so does the level.',
    ],
    assume: 'Linearised pump and valve characteristics.',
  },
  'lab-liquid-pctrl': {
    means: [
      'A proportional controller opens the inflow in proportion to the level error. It speeds up the response but always leaves a steady-state error (offset).',
      'The offset shrinks as $K_p$ grows, but never reaches zero.',
    ],
    tries: [
      'Raise Kp: the response gets faster and the offset smaller.',
      'Compare with the integral level control, which removes the offset.',
    ],
    assume: 'Linearised tanks and valves; the controller output is the inflow change.',
  },
  'lab-liquid-ictrl': {
    means: [
      'An integral controller keeps changing the inflow as long as there is any error, so the final error is zero.',
      'The price is a slower, possibly oscillating response.',
    ],
    tries: [
      'Raise the integral gain K: the level reaches the target faster but starts to overshoot.',
      'Lower K: no overshoot, but it takes much longer.',
    ],
    assume: 'Linearised tank and valve.',
  },
  /* ===== Hydraulic ===== */
  'lab-hydraulic-integral': {
    means: [
      'The pilot valve sends oil to the piston as long as it is open, so the piston speed is proportional to the valve opening: the piston position is the integral of the input.',
      'A step input makes the piston move at a constant speed until the stroke ends.',
    ],
    tries: [
      'Raise the valve gain K₁: the piston moves faster for the same input.',
      'Make the piston area A larger: the piston moves more slowly but pushes harder.',
    ],
    assume: 'Incompressible oil, small valve openings (linearised), no load force.',
  },
  'lab-hydraulic-prop': {
    means: [
      'A floating lever feeds the piston position back to the valve. The piston stops when the valve is closed again, so the output becomes proportional to the input: $\\dfrac{Y}{E} \\approx \\dfrac{b}{a}$.',
    ],
    tries: [
      'Change the lever ratio b/a: the final output changes in the same ratio.',
      'Raise K: the response gets faster, but the final value stays b/a × input.',
    ],
    assume: 'Large servomotor gain K, massless levers, incompressible oil.',
  },
  'lab-hydraulic-dashpot': {
    means: [
      'Oil flowing through a restriction gives a damping force. With a spring, the dashpot output jumps with the input and then slides back: it acts as a differentiator for fast changes.',
      'Time constant $T = \\dfrac{RA^2\\rho}{k}$.',
    ],
    tries: [
      'Raise the restriction R: the output returns more slowly.',
      'Use a ramp input: the output settles at a constant value, proportional to the input slope.',
    ],
    assume: 'Laminar flow through the restriction, incompressible oil, massless piston.',
  },
  'lab-hydraulic-pi': {
    means: [
      'A dashpot added to the feedback link lets the feedback slowly fade away, so the controller keeps acting while an error remains: proportional plus integral action.',
    ],
    tries: [
      'Raise the dashpot time constant T: the integral action becomes slower.',
      'Change b/a: the proportional part changes.',
    ],
    assume: 'Large servomotor gain, massless levers, incompressible oil.',
  },
  'lab-hydraulic-pd': {
    means: [
      'With the dashpot placed so that the feedback is delayed, the controller reacts strongly to fast changes of error: proportional plus derivative action.',
    ],
    tries: [
      'Raise T: the derivative kick at the start of a step gets bigger.',
      'Use a ramp input to see the derivative part add a constant offset.',
    ],
    assume: 'Large servomotor gain, massless levers, incompressible oil.',
  },
  'lab-hydraulic-pid': {
    means: [
      'Two dashpot–spring links in the feedback give both integral and derivative action: a hydraulic PID controller.',
    ],
    tries: [
      'Make T₁ and T₂ closer: the integral and derivative parts start to cancel.',
      'Raise T₂: the integral action slows down.',
    ],
    assume: 'Large servomotor gain, massless levers, incompressible oil.',
  },
  'lab-hydraulic-speed': {
    means: [
      'A hydraulic PI controller used to hold an engine speed. The integral part (dashpot) makes the speed return exactly to the set value after a load change.',
    ],
    tries: [
      'Raise the dashpot b: the integral time grows and the speed recovers more slowly.',
      'Change a₂/a₁: the proportional gain changes.',
    ],
    assume: 'Linearised about the operating speed; large servomotor gain.',
  },
  'lab-hydraulic-elevator': {
    means: [
      'The pilot moves a control lever, and a hydraulic servo with a floating lever moves the elevator to a proportional angle. The pilot only needs a small force.',
    ],
    tries: [
      'Raise K: the elevator follows the lever faster.',
      'Change the floating lever arms a and b: the final elevator angle per lever angle changes.',
    ],
    assume: 'Small angles, massless levers, no aerodynamic load on the servo.',
  },
  /* ===== Pneumatic ===== */
  'lab-pneumatic-tank': {
    means: [
      'Air flows through a restriction R into a vessel of capacitance C. The pressure rises like an RC circuit with time constant $\\tau = RC$.',
    ],
    tries: [
      'Use a larger vessel (raise C): the pressure rises more slowly.',
      'Narrow the restriction (raise R): the same effect.',
    ],
    assume: 'Small pressure changes about the operating point, so R and C are constant.',
  },
  'lab-pneumatic-flapper': {
    means: [
      'A tiny movement of the flapper changes the back pressure a lot: the nozzle–flapper is a very sensitive pneumatic amplifier.',
      'It works linearly only over a small range of gaps.',
    ],
    tries: [
      'Move the flapper gap X from 0 to large values and watch the back pressure fall from Pₛ toward Pₐ.',
      'Find the steep, nearly straight part of the curve: this is the working range.',
    ],
    assume: 'Steady flow; the curve is a simple approximation of the real characteristic.',
  },
  'lab-pneumatic-p': {
    means: [
      'The bellows pushes the flapper back as the output pressure rises (negative feedback). The result is a proportional controller with $K_p = \\dfrac{b\\,k_s}{a\\,A}$.',
    ],
    tries: [
      'Increase the arm b or the spring ks: Kp increases.',
      'Increase the bellows area A: Kp decreases.',
    ],
    assume: 'Very high nozzle–flapper gain; small displacements.',
  },
  'lab-pneumatic-pd': {
    means: [
      'A restriction in the feedback bellows delays the feedback, so a fast error change gives a large output at first: proportional plus derivative action.',
    ],
    tries: [
      'Raise RC: the derivative effect lasts longer.',
      'Use a ramp input to see the derivative part add a constant offset.',
    ],
    assume: 'Very high nozzle–flapper gain; small displacements.',
  },
  'lab-pneumatic-pi': {
    means: [
      'A restricted second bellows slowly cancels the proportional feedback, so the output keeps growing while an error remains: proportional plus integral action.',
    ],
    tries: [
      'Raise RC: the integral action becomes slower.',
      'Watch the output after a step error: it jumps (P) and then keeps rising (I).',
    ],
    assume: 'Very high nozzle–flapper gain; small displacements.',
  },
  'lab-pneumatic-pid': {
    means: [
      'Two bellows with two restrictions give derivative action (the fast one) and integral action (the slow one) together: a pneumatic PID controller.',
      'For large gain K: $K_p = \\dfrac{bk}{aA}\\cdot\\dfrac{T_1 + T_2}{T_2 - T_1}$, $T_i = T_1 + T_2$, $T_d = \\dfrac{T_1T_2}{T_1 + T_2}$.',
    ],
    tries: [
      'Make T₂ much larger than T₁: the controller approaches an ideal PID.',
      'Lower K: the exact response moves away from the ideal one.',
    ],
    assume: 'Linearised nozzle–flapper and relay; small displacements.',
  },
  /* ===== Prototypes ===== */
  'proto-suspension': {
    use: 'Active and semi-active suspensions are used in luxury cars, trucks and trains (for example magnetorheological dampers and air suspensions) to keep the body level on rough roads.',
    loop: 'Open loop (passive): the spring and damper react on their own, with no measurement. Closed loop (active): a sensor measures the body motion and the controller pushes back.',
    tries: [
      'Set Kd to zero: the active car behaves exactly like the passive one.',
      'Raise Kd (sky-hook damping): body acceleration drops while the wheel still follows the road.',
      'Turn on the force limit and lower it: the actuator saturates and the benefit shrinks.',
    ],
  },
  'proto-ballbeam': {
    use: 'Ball and beam is a classic laboratory system for teaching unstable control; the same ideas balance segways, rockets and drones.',
    loop: 'Open loop the ball rolls off: the plant is a double integrator and unstable. Only feedback from the ball position can hold it in place.',
    tries: [
      'Set Kd to zero: the ball oscillates or falls off, because P alone cannot stabilise a double integrator.',
      'Raise Kd: the oscillation is damped.',
      'Increase the servo time constant τ: the loop becomes harder to stabilise.',
    ],
  },
  'proto-water': {
    use: 'Water towers, treatment plants and irrigation systems keep tank levels steady while demand changes through the day.',
    loop: 'Open loop the pump would run at a fixed flow and the level would drift with demand. Closed loop, the level sensor adjusts the pump.',
    tries: [
      'Compare on-off control with PID: on-off keeps switching, PID settles smoothly.',
      'Raise the demand increase: watch the controller restore the level.',
      'Set Ki to zero: a steady-state error remains after the demand change.',
    ],
  },
  'proto-hvac': {
    use: 'Every thermostat, building management system and car climate control works on this principle.',
    loop: 'Open loop the heater would run at fixed power and the room temperature would follow the weather. Closed loop, the thermostat measures and corrects.',
    tries: [
      'Use on-off control and change the dead band: a narrow band switches often, a wide band lets the temperature swing.',
      'Open the window (raise the heat loss): see if the power is enough to hold the set point.',
      'Set Ki to zero in PI mode: the room settles below the target.',
    ],
  },
  'proto-antenna': {
    use: 'Radar dishes, satellite antennas and telescopes are pointed by position servos like this one.',
    loop: 'Closed loop: potentiometers measure both angles and the difference drives the motor until the error is zero.',
    tries: [
      'Raise K: the antenna turns faster but overshoots more.',
      'Push K past the critical gain: the antenna oscillates with growing amplitude (unstable).',
    ],
  },
  'proto-governor': {
    use: 'Watt’s flyball governor controlled steam engines in the industrial revolution; modern engines use electronic governors on the same principle.',
    loop: 'Without the governor (open loop) the speed drops when the load increases. With it, the flyballs sense the speed and open the steam valve.',
    tries: [
      'Add load torque: see the speed drop and recover.',
      'Lower the flyball damping c: the governor starts to hunt (oscillate), a famous historical problem.',
      'Notice the speed does not fully return: a pure governor is a proportional controller and leaves an offset.',
    ],
  },
  'proto-gearbox': {
    use: 'Robot joints, CNC machines and camera gimbals position a load through a gearbox with a motor and a controller.',
    loop: 'Closed loop: an encoder measures the output angle, and the PID sets the motor torque.',
    tries: [
      'Raise the gear ratio n: the motor sees less load inertia and the response becomes easier to control.',
      'Lower the torque limit: the motor saturates and the move takes longer.',
      'Set Kd to zero: the overshoot grows.',
    ],
  },
};

let LEARN_KEY = '';
function learnHTML(key) {
  const L = LEARN[key]; if (!L) return '';
  const tx = s => s.replace(/\$([^$]+)\$/g, (_, t) => itx(t));
  const ul = a => `<ul>${a.map(s => `<li>${tx(s)}</li>`).join('')}</ul>`;
  const card = (cls, icon, title, body) => `<div class="eq learn ${cls}"><h3><span class="li-ic" aria-hidden="true">${icon}</span>${title}</h3>${body}</div>`;
  const I = {
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    flask: '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 15h9"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/></svg>',
  };
  let h = '';
  if (L.use) h += card('use', I.globe, 'Real-world use', `<p>${tx(L.use)}</p>`);
  if (L.loop) h += card('loopc', I.loop, 'Open vs closed loop', `<p>${tx(L.loop)}</p>`);
  if (L.means) h += card('means', I.bulb, 'What it means', ul(L.means));
  if (L.tries) h += card('try', I.flask, 'Try this', `<ol>${L.tries.map(s => `<li>${tx(s)}</li>`).join('')}</ol>`);
  if (L.assume) h += card('assume', I.pin, 'Assumptions', `<p>${tx(L.assume)}</p>`);
  return h;
}
