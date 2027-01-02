# Bay Drive vehicle controller

Bay Drive loads Jolt on demand after location selection. No package manager, CDN or build step is required to play.

| Distribution | Runtime copied from the npm package | Local license |
| --- | --- | --- |
| [jolt-physics 1.1.2](https://www.npmjs.com/package/jolt-physics/v/1.1.2) | `dist/jolt-physics.wasm.js` and `dist/jolt-physics.wasm.wasm` | [MIT](../../vendor/jolt-physics-1.1.2/LICENSE) |

Jolt runs a four-wheel controller on a local plane at 90 Hz with three physics substeps per tick. The rear-drive chassis weighs 1,400 kg, with a 2.78 m wheelbase, 1.84 m physics track and 0.36 m tire radius. The two body designs have slightly different visual wheel offsets. The game applies terrain, drag and collision forces and returns the corrected velocities to Jolt each step.

## Vertical motion

The [suspension](../suspension.js) integrates the height and vertical velocity of the chassis independently of the mapped road level. Sampling each tire against that level determines its spring compression and contact. Unloaded tires lose drive, steering and braking grip. Once all four tires leave the surface, gravity accelerates the car downward at 9.81 m/s². Its world-space horizontal momentum persists as the chassis turns. Touchdown restores grip wheel by wheel. Dampers and travel limits absorb the closing speed relative to the terrain.

Street obstacles and traffic use approximate vertical clearances. Bridges, tunnels and garages still use the game's road levels. The model limits pitch and roll, so the car cannot tumble.

## Steering and pedals

[Keyboard handling](../keyboard.js) buffers short taps for one fixed step. If steering keys overlap, the newest direction wins. Reversing the steering command starts moving the wheels in the new direction on that step. Releasing both directions lets the rack center in at most seven steps. The [rack](../dynamics.js) allows finer adjustments at speed and more lock at low speed. The rendered wheels and Jolt use the same per-wheel Ackermann calculation.

The [Jolt controller](jolt.js) uses a single fixed reduction in forward and reverse, a limited-slip rear differential, independent wheel inertia, suspension springs and anti-roll bars. Jolt resolves load transfer on a plane. The game uses its own terrain springs for the displayed pitch, roll, height and flight. A restart restores a snapshot of the settled Jolt world, then sets the engine and wheel speeds for the new car.

The tire curves allow static grip at zero slip. Lateral grip peaks at 1.4 degrees, with a gentler falloff at the rear. The keyboard maps full steering to a speed-dependent angle calibrated against a nominal 1 g bend. Surface grip, wheel lift and garage settings affect traction. The wet skidpad uses a 55% surface factor. Low-speed uphill assistance reduces the grade force under power and fades out by 8 m/s.

Space applies the rear brakes. The tire callback divides a locked tire’s friction between braking and lateral resistance according to the slip angle. On release the drivetrain and wheel inertia determine recovery. Shift brakes all four wheels. At rest Shift + W holds the front brakes and powers the rear axle for a burnout. The wheels, sound and smoke use measured tread speed on the ground. The game approximates free spin during flight and matches the driven axle and engine speed on contact.

The drift indicator uses measured sideslip and rear tire slip. It never sets wheel angles or throttle. Practice scoring counts only time spent sliding and links opposite slides across a neutral interval of up to 0.6 seconds.

## Tests

- `node tests/bay-engines.mjs` checks the loaded Jolt WebAssembly binary, rear wheel speed, grip, uneven landings, contact resets, repeated origin shifts and emergency braking after impacts.
- `node tests/bay-jumps.mjs` checks a slow and fast crest, gravity, airborne controls, impact, reset and obstacle clearance. `node tests/bay-air-effects.mjs` checks smoke, tracks and sound.
- `node tests/bay-turns.mjs` checks full circles in both directions on the proving ground, including the live radius readouts.
- `node tests/bay-steering.mjs` checks overlapping keys, small steering corrections under power on dry pavement, wet pavement and a hill crest, direct control during slides, braking in turns, the slalom, lane changes and skidpads.
- `node tests/bay-drift.mjs` checks handbrake slides, full-throttle stability, recovery, wheel rotation, standing burnouts, tire marks, smoke and sound.
- `node tests/bay-eight.mjs` drives three laps each at stock and 125% motor torque. It follows the guide with W, A and D, checking speed, tracking error and unintended slides through both bends and every crossing. A separate stock lap measures the longest continuous slide after one 0.30 s handbrake tap.
- `node tests/bay-practice.mjs` checks that the scoring panel reports the measured slides and resets after impacts.

The [original experiments](../tools/vehicle-bench/README.md) provide historical comparisons and sources.
