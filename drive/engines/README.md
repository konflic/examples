# Bay Drive vehicle controller

Bay Drive loads Rapier on demand after location selection. No package manager, CDN or build step is required to play.

| Distribution | Runtime copied from the npm package | Local license |
| --- | --- | --- |
| [@dimforge/rapier3d-compat 0.21.0](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.21.0) | `dist/rapier.mjs`, served as `rapier.js` with its embedded WebAssembly | [Apache 2.0](../../vendor/rapier3d-compat-0.21.0/LICENSE) |

Rapier runs a four-wheel controller on a local plane at 90 Hz. The rear-drive chassis weighs 1,400 kg, with a 2.78 m wheelbase, 1.84 m physics track and 0.36 m tire radius. The two body designs have slightly different visual wheel offsets. The game applies terrain, drag and collision forces and returns the corrected velocities to Rapier each step.

## Vertical motion

The [suspension](../suspension.js) integrates the height and vertical velocity of the chassis independently of the mapped road level. Sampling each tire against that level determines its spring compression and contact. Unloaded tires lose drive, steering and braking grip. Once all four tires leave the surface, gravity accelerates the car downward at 9.81 m/s². Its world-space horizontal momentum persists as the chassis turns. Touchdown restores grip wheel by wheel. Dampers and travel limits absorb the closing speed relative to the terrain.

Street obstacles and traffic use approximate vertical clearances. Bridges, tunnels and garages still use the game's road levels. The model limits pitch and roll, so the car cannot tumble.

## Steering and pedals

[Keyboard handling](../keyboard.js) buffers short taps for one fixed step. If steering keys overlap, the newest direction wins. Reversing the steering command starts moving the wheels in the new direction on that step. Releasing both directions lets the rack center in at most seven steps. The [rack](../dynamics.js) allows finer adjustments at speed and more lock at low speed. The rendered wheels and Rapier use the same per-wheel Ackermann calculation.

Rapier’s [vehicle controller](https://rapier.rs/docs/user_guides/javascript/vehicle_controller/) receives engine force at each driven rear wheel, steering at each front wheel and braking at the wheels in contact. The game specifies geometry, mass, motor force, brake strength and the keyboard inputs. Pitch and roll come from the terrain suspension, so the local chassis can rotate only around its vertical axis.

For normal dry driving the native wheel friction, side stiffness, spring stiffness, travel, compression and relaxation are the values returned by a new Rapier wheel. Throttle and hill crests do not rewrite these values. The keyboard maps full steering to a speed-dependent angle using the wheelbase and a nominal 1 g bend. The wet skidpad scales the steering range and available drive and braking forces to 55%. Off-road surfaces, runoff, garage adjustments and wheel lift can reduce or change available traction.

Space engages the rear brakes and removes rear lateral resistance while held. Release restores the native rolling response. Shift brakes all four wheels. Shift + W at rest animates a burnout. The extra tread speed for a burnout or a jump is separate from Rapier’s drive force.

The drift indicator uses measured sideslip and rear tire slip. It never sets wheel angles or throttle. Practice scoring counts only time spent sliding and links opposite slides across a neutral interval of up to 0.6 seconds.

## Tests

- `node tests/bay-engines.mjs` compares the car with untouched Rapier wheels and checks grip, contact resets, repeated origin shifts and emergency braking after impacts.
- `node tests/bay-jumps.mjs` checks a slow and fast crest, gravity, airborne controls, impact, reset and obstacle clearance. `node tests/bay-air-effects.mjs` checks smoke, tracks and sound.
- `node tests/bay-turns.mjs` checks full circles in both directions on the proving ground, including the live radius readouts.
- `node tests/bay-steering.mjs` checks overlapping keys, small steering corrections under power on dry pavement, wet pavement and a hill crest, direct control during slides, braking in turns, the slalom, lane changes and skidpads.
- `node tests/bay-drift.mjs` checks handbrake slides, full-throttle stability, recovery, wheel rotation, standing burnouts, tire marks, smoke and sound.
- `node tests/bay-eight.mjs` drives three laps each at stock and 125% motor torque. It follows the guide with W, A and D, checking speed, tracking error and unintended slides through both bends and every crossing.
- `node tests/bay-practice.mjs` checks that the scoring panel reports the measured slides and resets after impacts.

The [original experiments](../tools/vehicle-bench/README.md) provide historical comparisons and sources.
