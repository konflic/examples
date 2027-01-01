# Which vehicle controller fits Bay Drive?

## In-game comparison

Open the [proving ground](../../../bay-drive.html?city=proving) and click **Compare**. The [test driver](../../handling-test.js) runs the production vehicle code at 90 Hz, without traffic, driver reaction time, saved upgrades or camera smoothing. Each maneuver starts with a fresh car on level pavement. The [adapters](../../engines/README.md) keep each engine's own wheel and chassis solver. Bay Drive supplies the same steering input filter, drag and terrain integration for all four.

| Controller | 0–60 mph | 70–0 mph dry | 70–0 mph wet | 90° turn assist on | Assist off | Turn-in | Reversal |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bay Drive | 5.39 s | 46.6 m | 81.8 m | 9.3 m | 16.1 m | 67 ms | 133 ms |
| Jolt | 5.77 s | 45.5 m | 79.9 m | 10.1 m | 14.0 m | 56 ms | 111 ms |
| Rapier | 5.39 s | 45.6 m | 73.4 m | 10.2 m | 12.6 m | 56 ms | 111 ms |
| Cannon-es | 5.39 s | 45.5 m | 73.3 m | 9.9 m | 12.3 m | 44 ms | 111 ms |

The 90° test starts at 20 mph on dry pavement and holds W + D. It measures the forward displacement of the car's center until the direction of travel has changed by 90°. This accounts for a car sliding sideways while its nose already points down the new street. Corner assist reduces throttle as steering angle and lateral acceleration rise. Try **P → Corner assist** to compare the two results. Both runs use the same steering geometry.

The [drift test](../../../tests/bay-steering.mjs) starts at 30 mph on dry pavement with corner assist enabled. It holds W + D for two seconds and releases both keys. The second run adds a one-tick Space tap 0.16 s after turn-in. Entry times below start at turn-in and require more than 10° of outward sideslip with the rear axle sliding. The test also repeats in the opposite direction, on reduced grip and with assist disabled.

| Controller | Power entry | Peak angle | With tap | Peak angle |
| --- | ---: | ---: | ---: | ---: |
| Bay Drive | 0.83 s | 33° | 0.54 s | 31° |
| Jolt | 0.74 s | 33° | 0.59 s | 30° |
| Rapier | 0.82 s | 32° | 0.52 s | 32° |
| Cannon-es | 0.82 s | 32° | 0.52 s | 32° |

The sustained drift test starts at 35 mph and switches steering direction 0.83 s into the same handbrake turn. With W held, the car must stay sideways for eight seconds and take a wider line than when steering into the turn. Other runs test 0.16 s throttle lifts at 30 mph and reduced grip at 40 mph. All four controllers must recover within two seconds of releasing the controls. Eight seconds is the test duration. The game places no time limit on a drift.

A separate walking-speed check estimates the circle traced by the center of the outside front tire at full lock. The stock Bay Drive diameter fell from 12.48 m to 11.16 m. A 40 mph test holding W throughout a 400 ms right input and release reduced the extra heading change after release from 13.3° to 6.4°.

The steering test starts coasting at 40 mph. It holds right for 400 ms, left for 400 ms and releases for one second. Turn-in measures the time to reach 10°/s of yaw. Reversal measures the delay from pressing left to the car ceasing to rotate right. Each tick is about 11 ms. One tick of difference should carry little weight in choosing a controller.

In the original Bay Drive model, the front wheels took 289 ms to reach 90% lock and 211 ms to return to 10% at a steady 40 mph. The updated keyboard response takes 189 ms and 100 ms respectively. The car's yaw reversal time fell from 178 ms to 133 ms. Chase camera lag is reduced for small slip angles and remains damped in a slide.

For a braking reference, Car and Driver measured 70–0 mph in [153 ft (46.6 m) for the Mustang GT](https://www.caranddriver.com/reviews/a44892132/2024-ford-mustang-gt-test/) and [156 ft (47.5 m) for the GR86](https://www.caranddriver.com/reviews/a37322814/2022-toyota-gr86-drive/). The original stock car took just 32.3 m. These real-world figures guided dry brake force tuning. They do not validate steering feel or predict a specific production car's behavior. Wet tests simply scale tire grip to 55% and omit water depth and hydroplaning.

Run `node tests/bay-steering.mjs` from the repository root to reproduce the comparison and drive the course using automated steering. All four controllers cleared twelve slalom cones at 25 mph and ten double lane change gates at 40 mph. On the 40 m radius circles, each held the dry line at 40 mph (about 0.8 g) and the wet line at 30 mph (about 0.45 g). All ran outside the 44 m boundary at 40 mph on the wet surface. Run `node tests/bay-engines.mjs` for direct controller and reset checks.

## Original flat-road experiments

**Jolt was the only third-party controller in this test to produce a standing burnout.** A custom tire callback made powered slides easier to initiate but also harder to recover from. Bay Drive's own two-axle model now tracks rear wheel speed and shares grip between acceleration and cornering.

All three engines were fast enough for a single vehicle on a flat road. A rigid-body conversion would also require building and streaming colliders for streets, bridge decks, tunnel portals, parking ramps, traffic and destructible objects. That workload remains untested.

### Measurements

The benchmark ran in headless Chrome 159 on Linux. Each controller drove a 1,400 kg rear-drive box with a 2.78 m wheelbase, 1.84 m track, 0.36 m wheel radius, gravity of 9.81 m/s² and a 90 Hz step. Each setup targeted 8,750 N of rear drive force and a nominal grip coefficient of 1.15. Suspension, grip and brake settings have different meanings in each engine. These figures compare behavior under the stated setup. They cannot establish solver accuracy.

| Controller | Speed after 3 s | Held burnout¹ | Peak sideslip² | Rear tread during handbrake³ | Median step⁴ | Gzip⁵ |
|---|---:|---:|---:|---:|---:|---:|
| Cannon-es 0.20.0 | 18.47 m/s | 0 m/s | 1.80° | 0 m/s | 7.0 µs | 73 KiB |
| Rapier 3D compat 0.21.0 | 18.44 m/s | 0 m/s | 1.69° | 13.62 m/s | 8.7 µs | 1,607 KiB |
| Jolt Physics 1.1.2 | 17.28 m/s | 33.26 m/s | 1.40° | 0 m/s | 10.0 µs | 901 KiB |
| Jolt with custom tire coupling | 17.28 m/s | 33.23 m/s | 19.67° | 0 m/s | 19.8 µs | 901 KiB |

1. Rear tread speed above chassis speed after two seconds of full throttle with front brakes held. Chassis speeds were 0.06, 0.23, 0.00 and 0.03 m/s respectively. Jolt used one fixed gear with a flat motor torque curve. Its measured spin speed is setup dependent.
2. Peak angle between the nose and travel direction. Enter at 15 m/s and hold full gas and 0.13 rad front steering for 1.5 s. All four wheels maintained contact.
3. Average rear rotation converted to m/s after a separate 0.3 s handbrake pull in a bend. Rapier reports continued visual rotation even while applying brake force. Stopping distances from 15 m/s under full service brakes were 6.46, 8.55, 11.19 and 11.19 m respectively. Different brake impulse limits, force curves and load distributions affect these distances.
4. Median of nine batches of 540 steps following four warm-up batches, including JS control and telemetry. A single vehicle on a flat surface, no rendering, startup or city collision streaming. Timings vary with CPU load.
5. Node gzip of the distributed ESM entry, including embedded WASM when present. A bundler or external WASM build can change transfer size.

### Can the driver recover?

The [optional Jolt callback](jolt.mjs) reduces the available cornering force as the rear wheels spin. The maximum difference between rear tread and chassis speed in the powered turn rose from 4.95 to 13.11 m/s. **Two seconds after releasing both steering and throttle**, sideslip in this variant had grown to 38.40° and the car was still rotating at 0.57 rad/s. The other three setups returned to 0° at the displayed precision. Higher peak sideslip alone is a poor measure of controllability.

The [separate handbrake test](scenarios.mjs) began at 15 m/s with 0.3 s of steering, followed by 0.3 s of steering with the rear brake engaged. The benchmark then straightened the wheels and applied full throttle for 0.6 s. Peak angles were 2.93°, 2.71°, 1.81° and 5.90° in table order. All four setups settled after two seconds of coasting. Neither recovery test used countersteer.

## Adoption and developer reports

The [npm downloads API](https://github.com/npm/registry/blob/main/docs/download-counts.md) counted the following downloads over 2–31 December 2026. Package downloads include indirect dependencies and CI. GitHub stars are a snapshot from 1 January 2027. Neither measures player satisfaction. The developer reports below describe individual experiences.

| Package | 30-day downloads | GitHub stars | Latest npm release tested |
|---|---:|---:|---|
| [Rapier compat](https://api.npmjs.org/downloads/point/2026-12-02:2026-12-31/@dimforge%2Frapier3d-compat) | 106,409,870 | [6,707 core](https://github.com/dimforge/rapier) | 25 Sep 2026 |
| [Cannon-es](https://api.npmjs.org/downloads/point/2026-12-02:2026-12-31/cannon-es) | 1,532,016 | [2,111](https://github.com/pmndrs/cannon-es) | 12 Aug 2022 |
| [Jolt](https://api.npmjs.org/downloads/point/2026-12-02:2026-12-31/jolt-physics) | 176,334 | [14,022 core](https://github.com/jrouwe/JoltPhysics), [619 JS](https://github.com/jrouwe/JoltPhysics.js) | 21 Nov 2026 |

* [Cannon-es RaycastVehicle](https://pmndrs.github.io/cannon-es/docs/classes/RaycastVehicle.html) was easy to connect and small. Its [wheel update](https://github.com/pmndrs/cannon-es/blob/master/src/objects/RaycastVehicle.ts) derives rotation from travel or a custom sliding rate. A developer [proposed a fix](https://github.com/pmndrs/cannon-es/pull/215) for slow curb crossings launching the car. That matters for sidewalks but was outside the flat test.
* [Rapier's vehicle guide](https://www.rapier.rs/docs/user_guides/javascript/vehicle_controller/) describes its Bullet-derived raycast wheels. Its [rotation update](https://docs.rs/rapier3d/latest/src/rapier3d/control/ray_cast_vehicle_controller.rs.html#464-486) follows contact velocity. Powered drifts would still need separate wheel dynamics. A developer [reported straight-line braking behaving differently after turning](https://github.com/dimforge/rapier/issues/946). The issue links to fixes. The report alone does not establish that the current version is affected.
* [Jolt's wheel controller](https://jrouwe.github.io/JoltPhysicsDocs/5.7.0/class_wheeled_vehicle_controller.html) exposes slip curves, wheel inertia, drivetrain controls and a tire impulse callback. [This developer and maintainer exchange](https://github.com/jrouwe/JoltPhysics/discussions/1321) explains why fixing the friction limit changed wheelspin in an existing car. Budget time to calibrate tires, engine and gearing together. Jolt is the strongest candidate for a future full rigid-body conversion.

## Driving model implications

* **Breakaway and control.** [Stanford's drift research](https://ddl.stanford.edu/publications/thesis/dynamics-and-control-drifting-automobiles) describes rear saturation, yaw, steering and the influence of drive force on cornering. Torque can exceed what a loaded rear tire can transmit in a corner. Allocate longitudinal and lateral forces within the same grip envelope. Preserve countersteer and lift-off recovery, and test them in both directions.
* **Wheel rotation.** The [MathWorks combined-slip wheel model](https://www.mathworks.com/help/vdynblks/ref/combinedslipwheel2dof.html) balances drive, brake and tire reaction torque against inertia. Integrate excess torque at the driven axle and feed it back into tire force. Locked tires slide across moving ground, powered tires can spin at rest, and a freely rolling tire does neither.
* **Load and low speed.** [Longitudinal load transfer](https://openengineering.ca/race-vehicle-dynamics/reference/formulas.html) scales with acceleration and center-of-mass height divided by wheelbase. Keep suspension load and the existing axle bias. [PhysX slip parameters](https://nvidia-omniverse.github.io/PhysX/physx/latest/_api_build/structPxVehicleTireSlipParams.html) explain minimum speed denominators. Use tread speed relative to the road in m/s at a stop and regularize slip angles. [Chrono's tire models](https://api.chrono.projectchrono.org/wheeled_tire.html) illustrate the extra state and calibration data required for transient handling models.
* **Feedback.** [Izze Racing's tire temperature paper, p. 2](https://www.izzeracing.com/products/ewExternalFiles/Izze_Racing_White_Paper_Tire_Temperature.pdf) relates surface heating to friction force and sliding velocity. Use frictional work as a short-term intensity signal for smoke. A wheel lock at rest must stay quiet, and normal rolling must stay clean. This is a visual approximation without tire temperature or wear simulation.

## Reproduce

To reproduce the original experiments, copy this directory to a scratch location. Run the following in that copy with Node 24 and Chrome installed. Set the CHROME environment variable if its executable is elsewhere. The benchmark uses local modules routed into an isolated page. The game loads its own pinned copies on selection or comparison.

```sh
npm install --prefix . --ignore-scripts --no-save cannon-es@0.20.0 @dimforge/rapier3d-compat@0.21.0 jolt-physics@1.1.2 playwright@1.66.1
node browser.cjs
```
