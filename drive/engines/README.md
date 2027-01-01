# Bay Drive vehicle controllers

The adapters load one external controller on demand. The comparison tool can load all three. No package manager, CDN or build step is required to play.

| Distribution | Runtime copied from the npm package | Local license |
| --- | --- | --- |
| [cannon-es 0.20.0](https://www.npmjs.com/package/cannon-es/v/0.20.0) | `dist/cannon-es.js` | [MIT](../../vendor/cannon-es-0.20.0/LICENSE) |
| [@dimforge/rapier3d-compat 0.21.0](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.21.0) | `dist/rapier.mjs`, served as `rapier.js` with its embedded WebAssembly | [Apache 2.0](../../vendor/rapier3d-compat-0.21.0/LICENSE) |
| [jolt-physics 1.1.2](https://www.npmjs.com/package/jolt-physics/v/1.1.2) | `dist/jolt-physics.wasm.js` and `dist/jolt-physics.wasm.wasm` | [MIT](../../vendor/jolt-physics-1.1.2/LICENSE) |

The runtime files are byte-for-byte copies. Each vehicle uses a 1,400 kg chassis, 2.78 m wheelbase, 1.84 m track, 0.36 m tire radius and rear-wheel drive. Actual steering and tire impulses come from each engine's own four-wheel controller. At 90 Hz, Bay Drive passes the current forward, lateral and yaw velocities into a small, level physics scene. It feeds changes from slopes, drag and object impacts back on the next step. The game still resolves terrain height, visual suspension travel and contacts with the world. The adapters cannot simulate jumping or rollover on city geometry.

The [original experiments](../tools/vehicle-bench/README.md) used isolated flat-road settings. In the game, Cannon and Rapier limit straight-line forces by wheel load and adjust brake requests during lateral slides. These two controllers derive wheel rotation from travel, so a standing burnout will not spin up the wheels. Jolt uses the standard tire model and a fixed gear in each direction. It runs three internal steps per tick to reduce drift on long straights. Its individual wheel speeds can diverge from road speed.

Run `node tests/bay-engines.mjs` to check the native adapters, including resets, repeated origin shifts and emergency braking after high-speed impacts. Run `node tests/bay-steering.mjs` to drive the proving ground with all four choices.
