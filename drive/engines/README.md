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

The throttle requests motor torque directly. The garage tune, reverse gear and hill gearing affect available torque. Changing direction while moving first applies the brakes. The foot brake takes priority at speed. At rest Shift + W holds the front brakes for a burnout. Space cuts drive torque and locks the rear axle while held.

The [rear axle](raycast.js) models the rotational inertia of the driven wheels and driveline. Available traction depends on suspension load, tire grip, surface and sideways motion at the axle. For small corrections the tires reserve some grip for cornering, even under full power. That share grows when the rear unloads over a crest or the road gets slippery. As the rear slip angle grows, the tires transition to sliding friction. The calculation uses wheel motion and grip, independent of how long a steering key has been held.

A low-speed hill aid improves longitudinal traction on loose slopes. Torque beyond the tire budget spins the rear tires. The axle applies its longitudinal impulse at ground level, leaving the engine to solve steering, braking, lateral grip and chassis rotation. On lift the motor stops driving, the wheels shed excess speed and lateral grip returns. The friction curve and tire coefficients are game approximations.

The drift indicator uses measured sideslip and rear tire slip. It never sets wheel angles or throttle. Practice scoring counts only time spent sliding and links opposite slides across a neutral interval of up to 0.6 seconds.

## Tests

- `node tests/bay-engines.mjs` checks Rapier, wheelspin, grip, contact resets, repeated origin shifts and emergency braking after impacts.
- `node tests/bay-jumps.mjs` checks a slow and fast crest, gravity, airborne controls, impact, reset and obstacle clearance. `node tests/bay-air-effects.mjs` checks smoke, tracks and sound.
- `node tests/bay-turns.mjs` checks full circles in both directions on the proving ground, including the live radius readouts.
- `node tests/bay-steering.mjs` checks overlapping keys, small steering corrections under power on dry pavement, wet pavement and a hill crest, direct control during slides, braking in turns, the slalom, lane changes and skidpads.
- `node tests/bay-drift.mjs` checks power slides, recovery, wheel rotation, standing burnouts, tire marks, smoke and sound.
- `node tests/bay-eight.mjs` drives three laps each at stock and 125% motor torque. The stock run uses a handbrake pull on approach to each crossing. The higher-torque run uses only W, A and D. The test measures actual drift time, track position, countersteering and speed across each change of side.
- `node tests/bay-practice.mjs` checks that the scoring panel reports the measured slides and resets after impacts.

The [original experiments](../tools/vehicle-bench/README.md) provide historical comparisons and sources.
