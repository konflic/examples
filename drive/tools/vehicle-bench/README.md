# Bay Drive handling measurements

## Turning radius

Run `node tests/bay-turns.mjs` from the repository root. The test drives a full circle in each direction on the [dry skidpad](../../../bay-drive.html?city=proving&station=4) with the stock car at full steering lock. It pulses W to maintain speed and gives the car one second to settle before measuring. The center radius uses distance traveled divided by change in travel direction. The curb radius uses the swept width and depth of the outside front tire path, including half the stock tire width. These are physics measurements. Bodywork and wheel mesh offsets can differ.

| Speed | Center radius | Outer tire radius | Lateral acceleration |
| --- | ---: | ---: | ---: |
| 2 mph | 4.20 m | 5.75 m | 0.02 g |
| 10 mph | 4.26 m | 5.80 m | 0.48 g |
| 20 mph | 8.15 m | 9.49 m | 1.00 g |
| 30 mph | 18.45 m | 19.63 m | 1.00 g |
| 40 mph | 33.19 m | 34.31 m | 0.98 g |
| 47 mph | 46.07 m | 47.15 m | 0.98 g |

[Ford’s Mustang specifications, page 17](https://resource.digitaldealer.com.au/pdf/196051578565543888c1e7d069238317.pdf#page=17) list an 11.5 m curb-to-curb turning diameter for the GT Fastback. Half that diameter gives a 5.75 m parking radius. [Car and Driver’s 2024 Mustang GT test](https://www.caranddriver.com/reviews/a44892132/2024-ford-mustang-gt-test/) measured 0.99 g on a 300 ft diameter skidpad (45.72 m radius). These two measurements guide the speed-dependent steering range. The table shows left turns with the stock Jolt setup. The game car has its own mass, geometry and tires.

The in-game panel estimates the circle through three recent positions over 0.4 seconds. Measurements settle in a steady turn. A straight line, impact or stop clears the readings.

## Steering response and braking

The [test driver](../../handling-test.js) runs the production vehicle code at 90 Hz with stock tuning, a fresh car for each maneuver and no traffic or driver reaction time.

The 90° test starts at 20 mph on dry pavement and holds W + D. It measures the forward displacement of the car's center until the direction of travel has changed by 90°. This accounts for a car sliding sideways while its nose already points down the new street.

The steering test starts coasting at 40 mph. It holds right for 400 ms, left for 400 ms and releases for one second. Turn-in measures the time to reach 10°/s of yaw. Reversal measures the delay from pressing left to the car ceasing to rotate right. Stock turn-in takes about 56 ms, reversal 78 ms and the full-power 90° maneuver uses 19.6 m of forward space. To see the commanded wheel angle during a drive, watch **Steer** on the proving ground. Each tick is about 11 ms.

For a braking reference, Car and Driver measured 70–0 mph in [153 ft (46.6 m) for the Mustang GT](https://www.caranddriver.com/reviews/a44892132/2024-ford-mustang-gt-test/) and [156 ft (47.5 m) for the GR86](https://www.caranddriver.com/reviews/a37322814/2022-toyota-gr86-drive/). Bay Drive takes 45.3 m dry and 79.8 m wet with stock settings. The real-world figures give context for the dry result. They do not validate steering feel or predict a specific production car's behavior. The wet pad uses a fixed 55% surface factor and omits water depth and hydroplaning.

Run `node tests/bay-steering.mjs` from the repository root for driving checks and `node tests/bay-engines.mjs` for direct controller and reset checks.

## Figure eight

Run `node tests/bay-eight.mjs` to check the stock 683 m figure eight. The test driver approaches the first bend with a 38 mph target. At 95 m it steers left for 15 ticks, taps Space once for 27 ticks (0.30 s), then countersteers with power and returns to following the guide with W, A and D. The car enters the slide maneuver at about 40 mph. The longest unbroken drift lasts 1.89 s after release, with a peak sideslip of 25.3°. It regains grip before the crossover. The maximum distance from the guide over the complete lap is 3.90 m.

## Original flat-road experiments

These historical experiments compare isolated controllers before Bay Drive's drivetrain and steering changes. The game now ships only the Jolt controller described [here](../../engines/README.md).

**Jolt was the only third-party controller in this experiment to produce a standing burnout.** A custom tire callback made powered slides easier to initiate but also harder to recover from.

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

To reproduce the original experiments, copy this directory to a scratch location. Run the following in that copy with Node 24 and Chrome installed. Set the CHROME environment variable if its executable is elsewhere. The benchmark uses local modules routed into an isolated page. The game loads a pinned copy of Rapier after location selection.

```sh
npm install --prefix . --ignore-scripts --no-save cannon-es@0.20.0 @dimforge/rapier3d-compat@0.21.0 jolt-physics@1.1.2 playwright@1.66.1
node browser.cjs
```
