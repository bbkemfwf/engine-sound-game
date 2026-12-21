# Development Roadmap

## Current architecture

- `logic.js`: vehicle stats, customization, progression, physics, and game-mode rules.
- `city.js`: coordinate-based open-world physics, 12 districts, road grid, streamed procedural scenery, pedestrians, traffic, police, incidents, landmarks, discoveries, and city cameras.
- `activities.js`: playable city races, missions, training, pursuit, and collection objectives.
- `landmarks.js`: petrol, dealership, parking, tunnel, bridge, roundabout, building, and highway landmark data and queries.
- `materials.js` and `geometry.js`: shared material IDs and mesh primitives for both renderers.
- `vehicle-mesh.js` and `road-mesh.js`: shared detailed procedural vehicle and environment geometry.
- `lighting.js`: shared day, sunset, night, rain, fog, exposure, and tone-mapping values.
- `config.js`: validated graphics/physics preferences and quality presets.
- `capabilities.js` and `textures.js`: WebGL capability detection and bounded texture caching.
- `renderer.js`: WebGL 3D renderer.
- `software-renderer.js`: Canvas 2D software 3D renderer for browsers without WebGL.
- `game.js`: input, UI, audio, persistence, and game-loop coordination.
- `device-input.js`: phone, iPad, Android, and touch-device detection with explicit touch/keyboard mode application.
- `tests/logic.test.js`: Node built-in tests for engine rules.

## Phase 1 — Playable upgrade

Implemented in this branch:

- Handbrake drifting, drift scoring, speed-sensitive steering, collisions, and damage.
- A 154-vehicle collection with distinct procedural body plans, design metadata, classes, prices, performance stats, drivetrains, handling trims, and sound profiles.
- Money-based vehicle purchases and the existing 1,000-point fighter jet unlock.
- Paint, finish, rim, body-kit, and spoiler customization with visible model changes.
- Paid engine, brake, suspension, and tyre upgrades with performance effects.
- Persistent money, XP, driver level, points, unlocks, and customization.
- Free Roam, Time Trial, Drift Challenge, Speed Challenge, and Checkpoint Race modes.
- Procedural roadside scenery and day, sunset, night, rain, and fog presentation.
- Car-specific engine audio, gear-shift sounds, collision sounds, and tyre screech.
- Expanded HUD, garage, settings, and customization interface.
- Persistent driver statistics, 25 discoverable locations, achievements, rotating daily/weekly challenges, repair costs, and photography mode with orbit, zoom, and FOV controls.
- Standalone Drag Race time attack with personal best tracking.
- Opening main menu with Play, Garage, Career, and Settings actions.
- Free Roam City with a 10000000 × 10000000 metre coordinate world, 12 connected districts, streamed procedural buildings, moving pedestrians and traffic, traffic lights, a minimap, persistent city position, and coordinate-based discovery gates.

## Realistic driving and world scaling

- Hold **S** at a standstill to reverse and release it to stop; handbrake steering produces visible rear-wheel slip.
- Every catalogue vehicle has a distinct 0–100 km/h target and top-speed estimate. Reference and estimated sources are tracked separately.
- Generated building footprints are filtered against road geometry, and distant AI agents use lightweight LOD to keep the 10,000 km world streamed and playable.

## Gameplay refinements

- Matched wheel radius, organized rolling geometry, fixed brake calipers, and steering direction aligned with the vehicle.
- AI traffic uses varied catalogue models and owned-car selections at 1:1 scale; contact stops the player.
- Sustained throttle builds a progressive acceleration boost in road and city physics.
- The city, roads, discoveries, landmarks, and activities use a playable 10000000 × 10000000 metre layout with versioned save-position remapping and streamed population.

## Vehicle and city expansion

- Animated wheel spin and front steering, body roll/pitch, steering wheel, brake/indicator lights, exhaust pulses, visible damage, and cockpit view.
- Fixed-step road and city physics with drivetrain-specific traction, blended wet/off-road grip, weight transfer, ABS, traction control, and collision cooldowns.
- Gloss and pearlescent paint, window tint, liveries, interior options, number plates, and paid exhaust upgrades with audio/visual effects.
- Eight playable city activities with objective state, timers, rewards, HUD status, world beacons, and minimap markers.
- Police patrols and pursuit, parked vehicles, recoverable incidents, dynamic traffic density, petrol/refuelling, dealership discounts, parking, enterable interiors, tunnels, bridge, roundabout, and highway signage.

## Vehicle gameplay

- Reverse driving with an R gear display and cumulative career distance.
- Jet takeoff, smooth WASD pitch and banked turning, independent Q/E strafing, Shift afterburner, Ctrl air-brake, landing, visible landing gear, and animated aircraft attitude.
- Jet cannon and missile weapons with projectiles, impact effects, traffic stun, a 250-round cannon, six-missile racks, automatic empty-weapon reloads, landing reloads, and keyboard/touch controls.
- Grip-limited, speed-sensitive steering in road and city physics.
- Retracted landing gear stays attached to the jet, with a separate ground-level shadow during flight.
- Round procedural tires and rims in both renderers.

## On-foot gameplay

- F-style vehicle exit/entry with a separate parked car, mouse-look WASD movement, gravity jumping, sprint stamina, health, weapon hotkeys, and persistent inventory/position saves.
- Automatic phone/iPad touch-mode detection with reference-inspired overlaid steering, turquoise throttle, right-side actions, a More panel for secondary controls, canvas look, reliable press/release input, disabled iOS callouts/copy selection, and unchanged keyboard/mouse mode on computers.
- European-style right-side player and AI lanes, district/major-road speed limits, roadside signs, warning timers, and profile-money fines throughout Free Roam.
- Building-linked store doors with local interior physics, shelf/aisle collision, seller NPCs, expanded food catalogs, running/trail/racing shoe upgrades, and safe outdoor save restoration.
- Pistol, SMG, and rifle inventory with magazines, reserve ammunition, reloading, gun stores, supermarkets, and energy packs.
- Data-driven catalogs for grocery, supermarket, hypermarket, convenience, specialty food/drink, farmers market, department, home-improvement/electronics/office-supply big-box, warehouse/discount/outlet, specialty retail (including jewelry and sporting goods), boutique/concept/flagship, furniture/appliance showroom, thrift/consignment/pawn, pop-up, kiosk, and duty-free stores.
- Map-wide shop coverage in every district plus deterministic streamed shops in nearby city blocks, with cached placement, sidewalk/building validation, stable IDs, real interactions, and minimap navigation.
- Usable food/drink consumables, permanent stamina/health/XP/reputation upgrades, collectible items, and persistent inventory rendering.
- Arcade pedestrian combat with segment-based hits, dialogue, and non-graphic elimination; pedestrians stay on sidewalks during movement and streaming.
- Expandable clickable minimap with working pointer input, unique sidewalk store markers, distance and cardinal-direction navigation, a saved destination, a dashed 3D guidance line and beacon in both renderers, a fullscreen button, and a driving-only speed/money/RPM/health HUD.
- Player, store, shot, and destination meshes in both renderers.

## Graphics foundation

- PBR-inspired WebGL lighting with specular highlights, Fresnel reflections, procedural surface variation, weather-aware fog, and tone mapping.
- Detailed procedural vehicle parts, architectural details, contact shadows, road wear, puddles, and animated 3D rain with ground splashes in city and road modes.
- Software-renderer specular shading and matching geometry improvements.
- Blueprint Phase 1 adds validated graphics/physics preferences, persisted quality presets, a debug overlay, capability detection, a bounded texture cache, and real low/medium/high effects in both renderers.
- Reflection probes, SSAO, screen-space reflections, and high-resolution texture assets remain later work; optional single-sun depth shadows have capability detection and fallback.

## Phase 2 — Environment and renderer expansion

- Share remaining matrix and level-of-detail utilities between renderers to reduce duplication.
- Replace procedural body plans with hand-crafted high-detail models for featured vehicles.
- Add connected open-world districts, AI highway traffic, traffic lights, and a minimap.
- Add drag championships, detailed cockpits, garage empire themes, world events, and advanced damage visuals.
- Add advanced reflections, dynamic shadows, particles, and level-of-detail rendering.
- Add controller support and additional accessibility settings.

These later features are not represented by placeholder buttons in the current interface.
