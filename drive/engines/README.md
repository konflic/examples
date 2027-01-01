# Bay Drive vehicle controllers

The adapters load one external controller on demand. The comparison tool can load all three. No package manager, CDN or build step is required to play.

| Distribution | Runtime copied from the npm package | Local license |
| --- | --- | --- |
| [cannon-es 0.20.0](https://www.npmjs.com/package/cannon-es/v/0.20.0) | `dist/cannon-es.js` | [MIT](../../vendor/cannon-es-0.20.0/LICENSE) |
| [@dimforge/rapier3d-compat 0.21.0](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.21.0) | `dist/rapier.mjs`, served as `rapier.js` with its embedded WebAssembly | [Apache 2.0](../../vendor/rapier3d-compat-0.21.0/LICENSE) |
| [jolt-physics 1.1.2](https://www.npmjs.com/package/jolt-physics/v/1.1.2) | `dist/jolt-physics.wasm.js` and `dist/jolt-physics.wasm.wasm` | [MIT](../../vendor/jolt-physics-1.1.2/LICENSE) |

The runtime files are byte-for-byte copies. Each vehicle uses a 1,400 kg chassis, 2.78 m wheelbase, 1.84 m track, 0.36 m tire radius and rear-wheel drive. Actual steering and tire impulses come from each engine's own four-wheel controller. At 90 Hz, Bay Drive passes the current forward, lateral and yaw velocities into a small, level physics scene. It feeds changes from slopes, drag and object impacts back on the next step. The game still resolves terrain height, visual suspension travel and contacts with the world. The adapters cannot simulate jumping or rollover on city geometry.

The [original experiments](../tools/vehicle-bench/README.md) used isolated flat-road settings. In the game, all four controllers give a handbrake tap on drift entry a minimum 0.24 s pull. While coasting into a bend, the pull lasts longer at lower speeds and when the driver presses steer and handbrake together. Getting back on power cancels the extra time. A sustained full-power turn also bypasses corner throttle reduction.

During powered oversteer, keyboard steering adjusts the front wheels relative to the direction of travel. Increasing yaw and sideslip progressively unwind the steering. A throttle lift cuts engine demand immediately. With steering held, the smaller steering range remains for 0.13 s and fades over another 0.25 s so the driver can feather the throttle.

Releasing both controls from steady power ends drift assistance immediately. The steering rack catches the slide in proportion to rear axle slip and unwinds with yaw rate. A brief gap between taps during throttle feathering is allowed. Each engine still resolves the available tire force, wheelspin and momentum, so larger angles and wet surfaces can take longer to settle.

This keyboard recovery model draws on [Stanford's study of yaw and coupled rear tire forces in drifting](https://ddl.stanford.edu/publications/thesis/dynamics-and-control-drifting-automobiles) and [Hsu's rear slip feedback experiments in chapter 5](https://ddl.stanford.edu/sites/g/files/sbiybj25996/files/media/file/2009_thesis_hsu_estimation_control_of_lateral_tire_forces_0.pdf#page=165). The steering gains and timing are tuned for this game.

Feathering the throttle while countersteering widens a drift. The steering assist eases toward the direction of travel and reduces rear tire forces on shallow slides. Sustained power and easing off the countersteer tighten the arc. A lift of 0.20–0.45 s while countersteering followed by power initiates a change of side. A second handbrake tap under power also works.

During the switch the front wheels steer across the front axle's direction of travel. The rear wheels stay driven through zero sideslip. Cannon and Rapier give propulsion a larger share of the available tire impulse during this switch. Steering returns to normal drift control once the rear axle slides on the other side. Lifting off again, braking, holding the handbrake past 0.24 s or hitting an obstacle cancels the maneuver. It also ends at low speed or after 1.5 s.

Cannon and Rapier limit straight-line forces by wheel load and adjust brake requests during lateral slides. Their solvers scale the combined tire impulse to fit the grip limit. During a power slide the adapters scale the drive request with the lateral impulse so some grip remains available for propulsion. The rear friction limit recovers with increasing sideslip or on lift. These controllers derive wheel rotation from travel, so a standing burnout will not spin up the wheels.

Jolt uses a fixed gear in each direction. Its rear tire callback reduces the lateral impulse available during a handbrake turn or power slide and progressively restores it with tire slip angle. Jolt runs three internal steps per tick to reduce drift on long straights. Its individual wheel speeds can diverge from road speed.

Run `node tests/bay-engines.mjs` to check the native adapters, including resets, repeated origin shifts and emergency braking after high-speed impacts. Run `node tests/bay-steering.mjs` to drive the proving ground with all four choices.

Run `node tests/bay-eight.mjs` for two exercises at station 5 with each engine. The first lap checks handbrake taps, minimum speed during each switch and the speed readout. The second exercise uses only W, A and D from rest. It scores three full laps beginning 145 m along the course after the initial power slide. The test measures actual sideslip and rear tire slip, and checks that every interruption is a brief reversal near a crossing. Neutral ticks count against the drift percentage.
