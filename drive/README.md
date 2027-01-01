# Bay Drive

Bay Drive is a desktop game. It requires WebGPU, a keyboard and a mouse or trackpad. Serve the repository root over localhost or HTTPS and open [Bay Drive](../bay-drive.html) in a browser with hardware acceleration enabled.
For example, run `python3 -m http.server 8000 --bind 127.0.0.1` at the repository root and visit [the local game](http://127.0.0.1:8000/bay-drive.html). The runtime is self-contained. No API key, build step or external map service is required.

Choose a city, racing circuit or the [proving ground](../bay-drive.html?city=proving) on the opening screen. The game starts WebGPU and loads the world only after you choose. A direct link to a location skips the menu.

While driving, choose **Locations** or press **P** and use **City or circuit** to switch between [San Francisco](../bay-drive.html?city=sf), [Hong Kong](../bay-drive.html?city=hongkong), [Moscow](../bay-drive.html?city=moscow), [Paris](../bay-drive.html?city=paris) and [Dublin](../bay-drive.html?city=dublin). Each map covers a central area about 16.4 km square. Changing city loads only that city's map and starts a fresh trip with your saved car. Drive on the left in Dublin and Hong Kong. All five maps use mph.

All five maps include surface roads, elevated roads, tunnels and selected rail services. They use regional signs and building styles. Landmark shapes are approximate. Tuning garages, drift courses and custom suspension bridges are specific to San Francisco.

Drive with WASD or the arrow keys. Hold S or Down to slow down and reverse. Either Shift key operates the foot brake. Space or H pulls the handbrake. R returns the car to the last safe street, C cycles camera views, V toggles sound and P pauses. The pause menu shows the active renderer, starting points and a clickable citywide road map. The orange arrow shows the car’s heading. Fast travel resets the trip.

Press **M** or click the minimap to pause and open the map around your car. Scroll over the map to zoom at the pointer or use the + and − buttons. Drag to pan. **My car** recenters the map, **Full city** fits the entire area and M returns to driving.

With **Place waypoint** selected, click a road to plan a drive. Follow the cyan line and turn directions. The route follows shared road endpoints, observes mapped one-way directions and recalculates after a missed turn. **Clear route** removes it. The map in the pause menu defaults to **Fast travel**. Both maps have a selector in the upper left to change modes.

## Vehicle physics and proving ground

Choose a **Physics engine** on the opening screen, in **Locations** or after pressing **P**. The orange button marks the current engine. The browser remembers your choice. Bay Drive is the default. Jolt, Rapier and Cannon-es each run their own four-wheel vehicle controller, loaded only when selected or tested. They solve tire forces and chassis motion on a local flat surface. Bay Drive still handles slopes, terrain height, visible suspension movement and world collisions. See [controller details and licenses](engines/README.md) for the differences.

**Corner assist** starts enabled. It eases off the throttle for slow corners and brief steering corrections. A handbrake pull or roughly half a second of hard steering under power above 25 mph restores full torque for a slide. To keep full throttle throughout a turn, uncheck **Corner assist** in the pause menu. This setting is saved.

Choose any **Proving ground** station directly on the opening screen or in **Locations** to drive with your saved tune. Change engines in the upper left to restart the same exercise. **R** resets the car and cones. **M** opens the course map.

| Key | Exercise | What to try |
| --- | --- | --- |
| **1** | [Brake strip](../bay-drive.html?city=proving&station=1) | Hold W to 60 mph. Release W and hold Shift until stopped. Check the launch time, brake entry speed and stopping distance. |
| **2** | [Slalom](../bay-drive.html?city=proving&station=2) | Enter at 25 mph, pass the first cone on the right, then alternate. Check your time, hits and missed gates. |
| **3** | [Lane change](../bay-drive.html?city=proving&station=3) | Follow the green line at 40 mph. Compare how easily you can straighten the car after each steering reversal. |
| **4** | [Skidpads](../bay-drive.html?city=proving&station=4) | Follow each 40 m radius line at the same speed. Compare lateral acceleration and when the car runs wide. The blue surface uses 55% grip. The panel retains the duration and peak angle of your last drift until the next slide, impact or reset. |
| **5** | [Figure eight](../bay-drive.html?city=proving&station=5) | Approach the first bend at about 30 mph. Hold W + A to start a slide, then countersteer with D. Feather W to follow the yellow line. Switch sides at each crossing. The panel shows drift time and speed before and after each switch. |

**Compare** runs all four engines with identical timed inputs and stock tuning in separate simulations. The 90° turn column shows how much forward space the car uses with your current Corner assist setting. You can also see acceleration, braking distances and a chart of how quickly the car rotates after you steer, reverse and release. Click an engine name in the table to drive it. See [measurements and test methods](tools/vehicle-bench/README.md) for the controls and limitations.

## Racing circuits

Click the **checkered flag** to see all ten layouts and five cities. Pick a circuit to drive straight from its starting grid with your saved car and no street traffic. Only the selected venue is built. Return to the same menu to switch tracks or resume city driving.

[Monaco](../bay-drive.html?city=monaco) · [Monza](../bay-drive.html?city=monza) · [Silverstone](../bay-drive.html?city=silverstone) · [Montreal](../bay-drive.html?city=montreal) · [Spielberg](../bay-drive.html?city=spielberg) · [Spa](../bay-drive.html?city=spa) · [Hockenheim](../bay-drive.html?city=hockenheim) · [São Paulo](../bay-drive.html?city=interlagos) · [Melbourne](../bay-drive.html?city=melbourne) · [Baku](../bay-drive.html?city=baku)

The clock starts when you move. Complete the loop in the indicated direction to save a personal best in this browser and immediately begin another lap. Press **M** for the full course, target and personal best. **R** returns you to the grid. The target is the fastest of three clean automated runs from a standing start with the game's stock car. Flying laps also count for personal records.

The centerlines follow the reference lengths. Tight bends are smoothed, and very close parallel stretches are spaced apart for barriers and runoff. The driving surfaces are flat. The pits, grandstands, scenery and terrain beyond the barriers are stylized.

## Street time trials

Press **P**, choose a circuit under **Street time trials** and check its orange preview, target and personal best. Press **Race** to start a timed lap. Accelerate to start the clock and follow the orange line through the turns to the chequered finish. If you miss a turn, return to where you left the line. Press **R** to retry or **P → End trial** to resume free driving. Moving traffic and rail services pause during the event. Parked cars stay in place.

Each city has ten different street loops inspired by Monaco, Monza, Silverstone, Montreal, Spielberg, Spa-Francorchamps, Hockenheim, São Paulo, Melbourne and Baku. The loops use local intersections and may run against normal traffic during the closure. Their distances are within 14.5% of the reference lengths. Each target is the fastest clean time from a set of automated stock-car runs with the game’s driving model. Personal bests are saved per event in this browser.

## Graphics settings

Press **P** to switch **Real-time reflections** and **Dynamic shadows** independently. Both start enabled and are saved in this browser. Turning them off skips their rendering passes. In the tuning room both cars use studio lighting.

The [WebGPU lighting pass](lighting.js) samples nearby streets, traffic and sky for the paint, glass and fitted bodywork on both player cars. After the initial capture, it refreshes one cube face at a time. A 48 m shadow map follows the car, projects nearby vehicle shadows onto pavement and shades the player when passing under structures or trees. Buildings keep baked lighting. Their silhouettes use pitched roofs and stepped crowns where the footprint allows them. Close street fronts have shaped window bays, sills and framed entrances.

## Sliding and recovery

At 30–40 mph, steer into a bend and **tap Space** or **H** once. As the rear swings out, hold **W** and countersteer. For a right turn, start with **D** and switch to **A** when the drift display reaches about 20°. For a left turn, start with **A** and switch to **D**. The skidpad panel shows which keys to hold.

To **switch sides with throttle and steering**, hold your countersteering key and release **W** for about a quarter second. Press **W** again when the arrow appears. As the rear swings across, swap your countersteer from **A** to **D** or vice versa. The switch window lasts from 0.20 to 0.45 seconds after you lift. Shorter lifts let you widen the arc without changing sides.

You can also keep **W** down during the drift and tap **Space** or **H** again. Holding the key down engages the handbrake. Lifting off or braking during a switch cancels it.

Countersteering widens your line. Ease off the steering key to tighten it. Briefly lift and reapply **W** to adjust speed. To exit the drift, release both keys and let the car straighten. For a power slide without the handbrake, hold **W + A** or **W + D** above 25 mph. The trip display shows the angle between the nose and the travel direction during a drift. Press C three times from the chase view to watch the wheels from the rear quarter.

For a standing burnout with **Bay Drive** or **Jolt**, stop on pavement and hold **Shift + W** together. Release the brake to launch. At speed, Shift still slows the whole car. **Space** locks the rear wheels for a handbrake turn. Rapier and Cannon-es estimate wheel rotation from travel, so their wheels do not spin up at a standstill.

[The handling model](dynamics.js) uses separate front and rear slip angles, longitudinal load transfer and a shared limit for acceleration, braking and lateral grip at each axle. Power goes to the rear wheels. The handbrake locks those wheels while the front wheels can still steer. A short tap engages it for about a quarter second under power and up to half a second when coasting into a turn. Steering self-aligns during a slide to help with digital inputs. Excess torque spins the driven axle when the tires run out of grip. As they hook up again, the spinning wheels transfer momentum back into the car. The rev counter and engine note follow the extra tread speed. See the [vehicle engine comparison](tools/vehicle-bench/README.md) for the test results and sources.

Four tire contact heights drive [damped springs](suspension.js) for vertical motion, pitch and roll. Compression and rebound vary available grip, with travel limits at the arches and bumpers. Run `node tests/bay-suspension.mjs` to check the response to a single-wheel bump, acceleration, braking and cornering. Each wheel has an independent rolling speed and the inner front wheel steers more sharply. With sound enabled (**V**), tire scrub builds into a squeal as the car slides. The mix follows speed, front and rear slip angles, rear wheel lock and wheelspin. It uses filtered noise and a crossfaded mono [tire sample](tire-slide.wav) generated with Sound, loaded on first unmute. On pavement, sliding and wheelspin leave rubber and produce faceted smoke. Sustained friction builds a denser plume around both contact patches. The smoke uses a pool of 96 puffs and one draw call. Tire heating is a visual approximation. The tires do not wear out. On grass and open ground, rolling tires leave tracks that darken with slip and wheelspin. Asphalt skids and grass tracks share a fixed-size buffer and clear on a new drive. Low gear supplies extra torque uphill, and excess torque spins the driven wheels on loose slopes.

## Motor Works tuning garages

Styling and handling changes are available only on the orange Motor Works pad at street level in Mission Garage and Mission Bay Garage. Press **T** or tap the wrench on the pad to open the workshop. Elsewhere the same control opens the map. Choose a destination under **Tuning garages** to start a new drive on a pad. Drag the car to orbit, use the scroll wheel or + and − to zoom, or use the rotating arrow to start the turntable. Pick a category and select a part or step through the options with the left and right arrows.

The original Velo Sport coupe is the default. Press C four times from chase view for the Sport’s driver seat. The Blender model includes contoured seats, belts, door trim, pedals, a shifter and a steering wheel that follows the front wheels. The dash shows speed, engine revs and gear. The rearview mirror refreshes at 10 Hz only in this view. **Switch car** previews the same choices on the mid-engine Velo R. Each has its own bumper contours, deck attachment points and wheel offsets. The catalog offers 60 paint colors, 50 glass tints and 50 variants each of wheels, spoilers, bumper kits and stripe graphics. The parts are procedural variations on ten design families per category. Each bumper kit includes a chin spoiler, side skirts and a rear diffuser.

The two cars share the driving model. Appearance choices are cosmetic. Under **Handling**, tune grip, steering lock and motor torque from 70% to 130%. **Apply & drive** installs the build and saves it in this browser under `bay-drive.build.v1`. If storage is unavailable, the build lasts for the session. **Cancel** or Escape discards the preview. **Reset all** restores the selected model's factory setup in the preview.

Run `node tests/bay-tuning.mjs` to check catalog variations, wheel sizes, body clearances, stock restoration and handling adjustments.

## Drift courses

The three fictional circuits sit on the San Francisco map. Enter from the street, use the numbered map pins in Fast travel mode or select a course in the pause menu. The access lanes share the city's terrain and physics. Traffic stays on city streets.

| Map pin | Circuit | Length | Access |
| --- | --- | --- | --- |
| 1 | Mission Rock Oval | 385 m | Mission Rock Street near Oracle Park |
| 2 | Pier 80 Figure Eight | 1,083 m | East end of Cesar Chavez Street at Maryland Street |
| 3 | Candlestick Circuit | 1,496 m | Gilman Avenue |

Follow the arrows across the checkered line to start the clock. Drive through the crossover on the figure eight to complete both loops. Ordered checkpoints guard against shortcuts. Best times last until the page reloads. Run `node tests/bay-circuits.mjs` to check the connections, starts and lap counter.

## Bridges, tunnels and parking

The [road importer](tools/bores.py) checks for connected tunnel ways and crossings without junctions. [Road profiles](grades.js) adapt approaches to unbranched stretches of street and adjust the deck and tunnel elevations at crossings. Some tight approaches cannot fit full vertical clearance between nearby junctions. Run `node tests/bay-grades.mjs` to audit the five cities, exercise tunnel entries and verify race loops and navigation.

In San Francisco, press P and choose **Roads and parking**. The I-280 viaduct and Bay Bridge starts put you on elevated roads. The Broadway, Stockton and MacArthur starts put you inside the tunnels. Green EXIT arrows mark freeway branches. Guardrails follow the exposed deck edges, with openings where another road meets the deck. Other mapped bridge sections use a height profile that blends into the surrounding streets. The game uses a single four-lane Bay Bridge deck, a two-way Yerba Buena Tunnel and a fictional turnaround over the bay before the eastern edge of the playable map. Bridge heights, ramps, pillars and tunnel profiles are approximations. The second Broadway bore, tagged as under construction in the extract, is open in the game.

In Fast travel mode, blue P markers on the city map take you to the Mission or Mission Bay garage. You can also enter from 19th Street or Nelson Rising Lane. Each fictional garage has two basement floors, a street floor and two upper floors including the open roof. Green signs lead up and orange signs lead down. Take the other ramp at the end of the aisle to keep climbing or descending. Both ramps work in either direction. The display shows your current floor. Use R to return to the street.

Under **Rail crossings**, try 16th Street for Caltrain or Market Street for streetcars. Yellow marks on the minimap show nearby rail vehicles. Cable cars, streetcars, light rail and commuter trains shuttle along selected mapped tracks. Their appearance, stops and timing are illustrative. They have right of way. Traffic tries to yield and the player can collide with them.

Run `node tests/bay-levels.mjs` for garage entrances, ramp traversal, tunnel passages, vertical separation, ten freeway exits, both directions across the bridge, the island connection and rail motion.

### Garage architecture

The original garage models share a driving surface and a generated texture atlas. Mission has a sunset mural and a warm concrete arcade. Mission Bay has a folded screen and solar canopies. Design references include the [Tevy car park](https://tevy.dev/models/parking-garage), [Miami City View Garage](https://azahner.com/projects/iwamotoscott/), [Q-Park Mahler signs](https://www.alljobs.nl/projecten/q-park-mahler-amsterdam/) and [Mission murals](https://www.sftravel.com/article/guide-to-san-franciscos-mission-district-murals). The game builds the geometry locally. No third-party model downloads are required.

## City and rendering

The San Francisco map uses local meters east and south of 37.76° N, 122.44° W. The terrain is 16.384 km square. The street extract includes 2,145 km of centerlines, counting separate carriageways, and 171,257 simplified building footprints. It covers San Francisco and parts of its surroundings. Heights use mapped dimensions or floor counts where present and estimates elsewhere. Street furniture, shop names, parked vehicles and façades are illustrative. Parks mix mapped and generated trees. Near the player, the tiles include bay windows, striped awnings, street signs, benches, planters and storm drains. Look for red lanterns over Grant Avenue in Chinatown and palms along The Embarcadero.

The local traffic simulation maintains up to 64 moving vehicles from 32 original body designs, replenishing them on nearby streets. It follows mapped lanes, slows for turns and yields to nearer vehicles at crossings. Drivers use simplified right-of-way rules. Drivers follow the visible signal cycle, stop at stop signs and use brake lights and turn indicators. The simulated timing uses 14 seconds of green, 3 seconds of amber and 1 second of all red for each direction. There are no pedestrians. The car can leave the pavement. Steering response, lateral tire slip, acceleration, body roll and pitch run at a fixed timestep. Grip decreases away from mapped streets. Building edges, tree trunks, poles, parked cars, street furniture and bridge rails are solid. Impacts can push or spin traffic, shift parked cars, knock down street furniture or break a hydrant. Disturbed props reset when their tile unloads. Small decorative features are passable. Water and the outer map edge trigger recovery. This simulation is unsuitable for navigation.

The game initializes the Three.js WebGPU backend before downloading city and car data. If WebGPU is unavailable or the device disconnects, Retry reloads the selected city. The compressed city loads once. A module worker decodes the data, builds spatial indexes and generates 160 m tiles on demand. The driver gets full detail nearby, lower resolution terrain and façades further out, then a skyline out to 1.6 km. Different entry and exit distances limit rebuilding near boundaries. Frustum culling, a shared façade atlas, merged geometry, painted shadows and a bounded tile cache limit rendering costs. The renderer caps queued WebGPU frames, scales resolution during motion and limits redraws to 20 Hz while parked with moving traffic. The driving step runs at 90 Hz with bounded catch-up.

Roads use a weighted average of the neighboring elevation samples to smooth small ridges where streets meet. The tires and scenery follow the same triangles that appear on screen. The suspension absorbs quick changes in road angle, and the external cameras follow a smoothed horizon. Run `node tests/bay-ride.mjs` to measure pitch and roll over 200 road sections in each city at about 50 mph.

### Scenery

The tile worker draws paths, service lanes, rail alignments, lawns and parking areas from the secondary map layer. A temporary one-metre mask excludes roads, buildings and course approaches from procedural ground cover, parked cars and industrial yards. The worker snaps shelters to curbs near mapped bus stops. The secondary layer includes 11,440 mapped street items and access points plus 7,785 business locations that guide storefront categories. These are candidates for placement. The worker checks space along the curb, protects driveways and bus loading areas, then fills gaps with lamps, trees and furnishings appropriate to the adjacent shops or parks. Tree crowns narrow to fit neighboring building footprints or the tree is omitted. Bicycles, market stands, vegetation, overhead cables, ships, cranes, grandstands and their occupants are illustrative. They share tile geometry and use simpler shapes at distance. The ships and spectators are static.

The worker pairs street approaches before streaming tiles, carries the dash pattern around bends and places shared crosswalks on forks. Overhead wires follow short links and meet at shared endpoints. Tram rails are drawn over asphalt using the original track vertices. Run `node tests/bay-lines.mjs` to check surface junctions, contact wires and rail continuity.

Building façades use 16 styles with different floor heights, glazing, materials and trim. Each wall samples the terrain triangles along its length. Solid foundations step down in whole stories and keep window panels above grade. Run `node tests/bay-facades.mjs` to check every footprint against the driving surface.

Seven tree families combine with eight branching patterns to give 56 forms. Tree profiles vary by planting site and use a shared clearance check. Flat open plots near streets can hold shaded benches, outdoor tables or bike parking. Run `node tests/bay-scenery.mjs` to validate the secondary data, curb reservations, tree clearance, mesh attributes and trackside clearance.

Run `node tests/bay-sites.mjs` to check candidate curb groups for clearance. Run `node tests/bay-maps.mjs` for the other four cities or `node tests/bay-maps.mjs paris` for a single city. Each test drives nine starts, spawns traffic and runs the same junction, rail, façade and placement checks on that map. The worker and the player use [the same water outlines](water.js) for shoreline clearance and recovery. Run `node tests/bay-water.mjs` to check overlapping rings and shoreline margins.

## Data and assets

The optional vehicle controllers use the [Cannon-es MIT license](../vendor/cannon-es-0.20.0/LICENSE), [Jolt MIT license](../vendor/jolt-physics-1.1.2/LICENSE) and [Rapier Apache 2.0 license](../vendor/rapier3d-compat-0.21.0/LICENSE).

- Race routes use local OpenStreetMap roads and adapt the outlines and distances in [Tomislav Bacinger’s circuit data](https://github.com/bacinger/f1-circuits) under the [MIT license](tools/circuits.LICENSE). The routes are fictional and unofficial. The city-based route coordinates share the map databases’ ODbL terms.
- [Additional map databases](maps/) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), derived from BBBike extracts of [Dublin](https://download.bbbike.org/osm/bbbike/Dublin/), [Moscow](https://download.bbbike.org/osm/bbbike/Moscow/), [Paris](https://download.bbbike.org/osm/bbbike/Paris/) and the [Geofabrik Hong Kong extract](https://download.geofabrik.de/asia/china/hong-kong/). These databases are distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

- [City database](city.bin), [secondary map features](places.bin), [bridge, tunnel and rail data](levels.bin) and [road-adjusted terrain](height.bin) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), derived from [BBBike SanFrancisco](https://download.bbbike.org/osm/bbbike/SanFrancisco/) on 2026-12-31. The derivative databases are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The transformation is in [city.py](tools/city.py).
- Relief uses [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/). United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. See [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Bridge proportions draw on the Golden Gate Bridge, Highway and Transportation District's [design and construction statistics](https://www.goldengate.org/bridge/history-research/statistics-data/design-construction-stats/). The roadway follows mapped carriageways. The tower positions and suspension curves are approximations.
- The Velo Sport is an original Blender model. The optional Velo R adapts [Tevy’s Mid-Engine Supercar v2](https://tevy.dev/models/supercar) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The game uses repacked meshes, rescaled axles, custom materials, lighting, plates and tunable parts.
- [NVIDIA SimReady Assets](https://huggingface.co/datasets/nvidia/simready-assets), NVIDIA, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The traffic cone and rain-covered trash can were extracted from USD, welded, decimated in Blender, rescaled and recolored.
- Poly Haven [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01) and [Kloofendal 48d Partly Cloudy PureSky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) under [CC0](https://polyhaven.com/license). The sky was downsampled to 4096 pixels wide.
- Barlow Condensed Bold Italic by the Barlow Project Authors under the [SIL Open Font License](OFL.txt). Three.js r187 under the [MIT license](../vendor/three-0.187.0/LICENSE).
- Design references included [OpenGame’s Rainforest Sprint HUD](https://opengame.io/gui/set/rainforest-sprint), [Eteru's WebGL cloud effects](https://github.com/SunneV/Eteru-ThreeJS-VFX) and [hierarchical detail in 3D Tiles](https://cesium.com/learn/3d-tiling/tiler-data-formats/). No reference game art or Eteru shaders are shipped.

### Local architecture photographs

The five maps share a [district selection system](districts.js). Each district has a palette of twelve photographs. Neighboring districts share some source material and use different proportions of local housing, shops and office blocks. The districts are approximate areas around local landmarks. Each building uses a stable selection based on its location and height. The photos illustrate the city’s architecture. Individual addresses are approximate. Run `node tests/bay-districts.mjs` to validate all image bounds, credit entries and material selections against the building footprints in each district.

The game loads local photographs on demand and packs them into one 2048 px atlas per city. The same geometry uses procedural materials while the photos load. See the [photographs, authors and license terms](fronts/README.md).

## Rebuilding the packed assets

Keep downloads outside the repository. Set `ROOT` to the absolute repository root. The map recipe uses Python with osmium, NumPy, Pillow, scipy and Shapely 2.1 or later. The exporter excludes underground buildings and removes footprints touching low shoreline cells or mapped inland water. It trims surface footprints against the full road and bridge widths. Run `python3 drive/tools/clearance.py` from the repository root to recheck the packaged map. From the data directory run

```sh
curl -fLO https://download.bbbike.org/osm/bbbike/SanFrancisco/SanFrancisco.osm.pbf
mv SanFrancisco.osm.pbf sf.pbf
for x in 653 654 655 656; do
    for y in 1582 1583 1584; do
        curl -fL "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/$x/$y.png" -o "$x-$y.png"
    done
done
python3 "$ROOT/drive/tools/city.py" "$ROOT/drive"
python3 "$ROOT/drive/tools/places.py" "$ROOT/drive"
python3 "$ROOT/drive/tools/bores.py" SanFrancisco sf.pbf
```

For the additional cities, run the following in a separate data directory. [regions.py](tools/regions.py) defines each projection, fetches elevation tiles and assembles river outlines including islands. The staged build releases the map reader before trimming footprints.

```sh
for place in Dublin Moscow Paris; do
    curl -fL "https://download.bbbike.org/osm/bbbike/$place/$place.osm.pbf" -o "$place.pbf"
done
curl -fL https://download.geofabrik.de/asia/china/hong-kong/hong-kong-latest.osm.pbf -o HongKong.pbf
python3 "$ROOT/drive/tools/regions.py"
for place in Dublin HongKong Moscow Paris; do
    python3 "$ROOT/drive/tools/city.py" "$ROOT/drive/maps/$place" "$place" --stage
    python3 "$ROOT/drive/tools/clearance.py" "$ROOT/drive/maps/$place" "$place-footprints.json"
    python3 "$ROOT/drive/tools/bores.py" "$place" "$place.pbf"
done
```

The live extract changes over time. [places.py](tools/places.py) writes gzip-compressed JSON with tagged ways and bus stops in whole metres, except for rail paths at decimetre precision. The levels file contains bridge layers keyed by street index, original tunnel polylines, rail routes, connected underground ways and inferred crossings. Rebuild it alongside the city file. The city file is gzip-compressed JSON with arrays of streets, buildings, parks and trees. Street positions are decimeters. Polygon coordinates are quarter meters. The terrain file is a gzipped row-major array of signed little-endian 16-bit differences in decimeters, 2049 × 2049 at 8 m spacing.

Rebuild street races after changing the maps. Save [f1-circuits.geojson](https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson) outside the repository. For each of `sf`, `hongkong`, `moscow`, `paris` and `dublin`, run the two commands below from the repository root. Set `OUT` to the city folder containing `levels.bin`. The route builder simplifies and rotates each outline and searches for a closed street path through nearby intersections. The benchmark driver attempts three paces per candidate and rejects failed runs. It runs the 90 Hz vehicle simulation with terrain, parking and structural barriers, without streaming decorative scenery.

```sh
node drive/tools/street-races.mjs "$CITY" "$WORK/f1-circuits.geojson" "$WORK/$CITY.candidates"
node drive/tools/drive-laps.mjs "$CITY" "$WORK/$CITY.candidates" "$OUT/races.json"
```

For standalone circuits, run `node drive/tools/rings.mjs "$WORK/f1-circuits.geojson"` to rebuild the centerlines and time them. After a handling change, run `node drive/tools/rings.mjs` to re-time the existing circuits and `node drive/tools/drive-laps.mjs "$CITY"` for each city. This retains the route geometry and personal record keys.

From the repository root run `blender -b --factory-startup --python drive/tools/car.py` for the coupe. For the props use Python with usd-core and Blender on PATH. Download both `simready_usd/payloads/geometries.usd` files from the NVIDIA dataset revision `c87614185fef57102b9c9dc1d44b5fa7a2a5d844`, from `construction_trafficCone_doubleBand_b01` and `cleaning_trashCan_rainCover_a01` respectively. Pass those two paths in that order to `python3 drive/tools/props.py`.

To rebuild the Velo R from [Tevy’s LOD0 mesh](https://tevy.dev/models/supercar/v2/lod0.glb), run the following from the repository root. Only the offline converter needs Meshoptimizer.

```sh
WORK=$(mktemp -d)
curl -fL https://tevy.dev/models/supercar/v2/lod0.glb -o "$WORK/supercar.glb"
npm install --ignore-scripts --prefix "$WORK" meshoptimizer@0.25.0
NODE_PATH="$WORK/node_modules" node drive/tools/supercar.mjs "$WORK/supercar.glb"
```

Run `node tests/bay-drive.mjs` to check the packaged geography, starts, grade response, bridge, steering and collisions. Run `node tests/bay-drift.mjs` to check drift entry, recovery, burnouts, braking, tire tracks and wheel animation. Run `node tests/bay-rings.mjs` to check circuit selection, track geometry, collision walls, lap gates and personal records.

### Streaming and visibility

The loader follows the current street for up to four seconds of travel plus 32 m, prioritizes exits using steering input, and includes the other nearby turns. Off road it extrapolates the travel direction. The worker discards superseded requests. The running readiness counters in `World.readiness` measure driving time with both the current tile and the projected position 1.25 seconds ahead at full detail.

The worker records the exact bounds and index span of each building and street object. The renderer compacts visible indices without splitting the tile into per-object draws. It tests the current camera against up to 40 opaque wall silhouettes, keeping objects that cross any edge of the occluded region. Tapered towers cannot serve as rectangular occluders. Run `node tests/bay-streaming.mjs` for the boundary and route checks.

City groves use the land-use mask and reserve room for roads, paths, water, buildings and street furniture. The tile worker batches the new trees in 32 m groups for visibility testing. Trunks in driving range have individual collisions. More distant trees use simpler crowns at the same planting locations. Run `node tests/bay-scenery.mjs` to check spacing, crown clearance and geometry budgets.

The [circuit woods](track-woods.js) and proving ground use different mixes of trees, rocks and shrubs. Each circuit sector shares one index buffer across distances. Beyond 310 m from the sector boundary the renderer skips the detailed roadside growth. Beyond 640 m it keeps the tallest stands, track and structures. Changing distance adjusts the draw range without rebuilding geometry.


### Moving traffic

Traffic selects through routes only. At load time it removes dead ends and their feeder lanes from the directed road graph, with a separate width check for buses and trucks. The player can still explore every road. The vehicle catalog and procedural geometry are in [vehicles.js](vehicles.js). Moving vehicles have individually rolling tires and open wheel arches. Parked cars use two simpler versions of the same shapes. Four tire contact samples on the triangulated road mesh determine chassis pitch, roll and wheel offsets. [traffic.js](traffic.js) selects connected road segments, blends lane offsets through junctions and advances the local fleet independently of camera visibility. [fleet.js](fleet.js) shares static colors and uploads only the visible transforms and indices in one draw. Traffic is local to the current drive, so distant vehicles are recycled. Run `node tests/bay-signals.mjs` for traffic controls and impacts. Run `node tests/bay-traffic.mjs` to simulate all nine starts and check movement, spacing, model variety and impacts.
