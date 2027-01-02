# Bay Drive vehicle controllers

The adapters load one external controller on demand. The comparison tool tests both in separate simulations. No package manager, CDN or build step is required to play.

| Distribution | Runtime copied from the npm package | Local license |
| --- | --- | --- |
| [cannon-es 0.20.0](https://www.npmjs.com/package/cannon-es/v/0.20.0) | `dist/cannon-es.js` | [MIT](../../vendor/cannon-es-0.20.0/LICENSE) |
| [@dimforge/rapier3d-compat 0.21.0](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.21.0) | `dist/rapier.mjs`, served as `rapier.js` with its embedded WebAssembly | [Apache 2.0](../../vendor/rapier3d-compat-0.21.0/LICENSE) |

The runtime files are byte-for-byte copies. Each vehicle uses a 1,400 kg chassis, 2.78 m wheelbase, 1.84 m track, 0.36 m tire radius and rear-wheel drive. Each engine runs a four-wheel controller on a flat local surface at 90 Hz. Bay Drive feeds the resulting velocities back through the terrain, drag and collision systems. The local physics scene cannot simulate jumps or rollovers on city geometry.

## Steering and pedals

[Keyboard handling](../keyboard.js) buffers short taps for one fixed step. If steering keys overlap, the newest direction wins. Reversing the steering command starts moving the wheels in the new direction on that step. Releasing both directions lets the rack center in at most seven steps. The [rack](../dynamics.js) allows finer adjustments at speed and more lock at low speed. The visual wheels and the two physics adapters all use the same per-wheel Ackermann calculation.

The throttle requests motor torque directly. The garage tune, reverse gear and hill gearing affect available torque. Changing direction while moving first applies the brakes. The foot brake takes priority at speed. At rest Shift + W holds the front brakes for a burnout. Space cuts drive torque and locks the rear axle while held.

The [shared rear axle](raycast.js) models the rotational inertia of the driven wheels and driveline. Available traction depends on suspension load, tire grip, surface and sideways motion at the axle. For small corrections the tires reserve some grip for cornering, even under full power. That share grows when the rear unloads over a crest or the road gets slippery. As the rear slip angle grows, the tires transition to sliding friction. The calculation uses wheel motion and grip, independent of how long a steering key has been held.

A low-speed hill aid improves longitudinal traction on loose slopes. Torque beyond the tire budget spins the rear tires. The axle applies its longitudinal impulse at ground level, leaving the engine to solve steering, braking, lateral grip and chassis rotation. On lift the motor stops driving, the wheels shed excess speed and lateral grip returns. The friction curve and tire coefficients are game approximations.

The drift indicator uses measured sideslip and rear tire slip. It never sets wheel angles or throttle. Practice scoring counts only time spent sliding and links opposite slides across a neutral interval of up to 0.6 seconds.

## Tests

- `node tests/bay-engines.mjs` checks the adapters, wheelspin, grip, contact resets, repeated origin shifts and emergency braking after impacts.
- `node tests/bay-steering.mjs` checks overlapping keys, small steering corrections under power on dry pavement, wet pavement and a hill crest, direct control during slides, braking in turns, the slalom, lane changes and skidpads.
- `node tests/bay-drift.mjs` checks power slides, recovery, wheel rotation, standing burnouts, tire marks, smoke and sound.
- `node tests/bay-eight.mjs` drives three laps per engine at stock and 125% motor torque. The stock run uses a handbrake pull on approach to each crossing. The higher-torque run uses only W, A and D. The test measures actual drift time, track position, countersteering and speed across each change of side.
- `node tests/bay-practice.mjs` checks that the scoring panel reports the measured slides and resets after impacts.

The [original experiments](../tools/vehicle-bench/README.md) provide historical comparisons and sources.
