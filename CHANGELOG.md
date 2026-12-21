# Changelog

## Unreleased — Build 34 European road rules and building stores

- Added map-wide right-side driving rules, district and major-road speed limits, roadside signs, wrong-side/overspeed warnings, and profile-money fines.
- Corrected AI traffic to use right-hand lanes throughout the road grid.
- Linked stores to nearby building doors with enter/exit physics, collision-enabled aisles and shelves, seller NPCs, interior rendering, and safe outdoor save restoration.
- Expanded food catalogs and added running, trail, and racing shoe upgrades with real stamina/XP effects.
- Added road-rule, AI-lane, fine-integration, interior-physics, seller-shopping, and upgrade tests; all 133 tests pass.

## Unreleased — Build 33 reliable iPad touch buttons

- Disabled iPad Safari text callouts, selection magnifiers, copy/cut menus, and touch highlighting on game controls.
- Hardened pointer capture and release handling so driving pedals do not stick when fingers move or leave a button.
- Kept action-button clicks working and ensured the touch layout contains one throttle control; refreshed Build 33 assets.
- Added callout/copy and single-throttle regression coverage; all 124 tests pass.

## Unreleased — Build 32 reference-inspired phone controls

- Added an overlaid phone/iPad layout with bottom-left steering arrows, a large turquoise Go pedal, and right-side actions based on the uploaded references.
- Added a More/Close panel for secondary weapons, jumping, strafing, sprinting, inventory, camera, and fullscreen controls without removing existing touch functionality.
- Kept automatic touch detection and desktop keyboard/mouse behavior unchanged; added layout regression coverage. All 123 tests pass.

## Unreleased — Build 31 phone and iPad controls

- Added automatic phone, iPad, Android, and touch-device detection with explicit touch versus keyboard modes.
- Added responsive touch driving, walking, strafing, sprinting, jumping, weapon, interaction, vehicle, inventory, map, camera, and fullscreen controls.
- Added touch-drag canvas look while preserving mouse-look and keyboard controls on computers.
- Added device-detection and mode-switching tests; all 122 tests pass.

## Unreleased — Build 30 map-wide streamed stores

- Added deterministic shop generation throughout city blocks as the player explores, instead of relying only on fixed store locations.
- Added a map-wide directory with a 3×3 set of real shops in each of the 12 districts, with stable IDs and working minimap navigation.
- Validated streamed store positions against roads, sidewalks, building footprints, and existing named stores; retained real catalogs and interactions.
- Added district coverage, placement, determinism, travel-streaming, and interaction tests; all 116 tests pass.

## Unreleased — Build 29 stores, inventory, and persistent navigation

- Added real catalogs for 35 additional store formats, with unique sidewalk locations and working purchases.
- Added usable food/drink consumables, permanent stat and progression upgrades, collectible reputation rewards, and inventory use controls.
- Added a saved destination with a dashed 3D guidance line, destination beacon, distance, and cardinal direction that continues while driving.
- Kept the driving HUD limited to speed, money, RPM, and vehicle health; restored clear WASD walking controls and reliable E-key interaction.
- Added store-layout, inventory, upgrade, collectible, and navigation regression coverage; all 114 tests pass.

## Unreleased — Build 28 mouse on-foot controls and streamlined HUD

- Added mouse-look walking with WASD strafing, gravity-based jumping, and **1/2/3** weapon equip hotkeys.
- Added an expandable minimap with working pointer input, store navigation, and a real fullscreen button.
- Limited the driving HUD to speed, money, RPM, and vehicle health; hid the instrument panel while on foot.
- Added jump and strafe regression coverage; all 111 tests pass.

## Unreleased — Build 27 on-foot city gameplay

- Added F-style vehicle exit/entry with a separate parked car, on-foot WASD movement, sprint stamina, health, and persistent player state.
- Added weapon inventory, pistol/SMG/rifle purchases, ammunition reserves, reloading, gun stores, supermarkets, and energy packs.
- Added arcade pedestrian combat with segment-based hit detection, pedestrian dialogue, and non-graphic elimination.
- Added clickable minimap store markers and distance/direction navigation, plus player/store/navigation meshes in both renderers.
- Constrained pedestrians to sidewalk segments, including streaming and intersection behavior; added seven on-foot regression tests.

## Unreleased — Build 26 jet controls and automatic weapon reloads

- Added smooth jet pitch and banked turning, independent Q/E strafing, Shift afterburner, Ctrl air-brake, and visible aircraft attitude in both renderers.
- Added a 250-round cannon magazine with automatic reload after the final shot.
- Added automatic missile-rack reloads when all six missiles are exhausted; landing also reloads both weapons.
- Added ammo/reload HUD readouts, touch controls, and context-sensitive jet input without changing normal car controls.
- Added jet-control, aircraft-attitude, cannon-capacity, and automatic-reload regression tests.

## Unreleased — Build 25 reverse, jet weapons, and expanded world

- Hold **S** at a standstill to reverse; releasing it stops backward motion and restores the correct lights and gear display.
- Improved steering with speed-sensitive, grip-limited yaw while preserving handbrake drifting.
- Added jet cannon and missile projectiles, impact effects, traffic stun, ammunition, landing reloads, keyboard controls, touch controls, and HUD status in both renderers.
- Expanded the coordinate world to 10000000 × 10000000 metres, rescaled landmarks and activities, distributed parked vehicles, and preserved versioned save-position remapping.
- Added reverse, steering, weapon, impact, reload, and world regression coverage.

## Unreleased — Build 24 realistic driving and huge world

- Braking at standstill now stops without reverse; handbrake drifting adds visible rear-wheel slip.
- Added distinct 0–100 km/h and top-speed targets for all 154 vehicles, with reference and estimate sources tracked separately.
- Expanded the world to 100000 × 100000 metres with streamed agents, distributed activities, versioned save remapping, and AI LOD.
- Filtered generated building footprints against roads and added regression coverage; all 94 tests pass.

## Unreleased — Build 23 gameplay refinements

- Improved wheel radius, rolling geometry, brake-caliper behavior, and steering direction.
- Added varied 1:1 AI vehicle models, including owned-car selections, and full stops on traffic contact.
- Added progressive throttle acceleration and coordinated jet nose/body turning.
- Resized the city and all dependent layouts to 1000 × 1000 metres with legacy save-position remapping.
- Added focused gameplay regression tests; all 91 tests pass.

## Unreleased — vehicle and city expansion

- Expanded the catalogue to 154 vehicles with varied body and lighting/grille designs, drivetrains, and handling trims.
- Added animated wheels, steering, body movement, lights, exhaust, damage, interiors, cockpit camera, and expanded customization.
- Added fixed-step drivetrain/grip/ABS/traction physics and collision cooldowns.
- Added eight city activities, police/incidents/parked traffic, fuel, dealership discounts, parking, enterable buildings, tunnels, bridge, roundabout, and highway landmarks.

## Unreleased — atmosphere and shadow milestone

- Added continuous solar palettes, persisted time-of-day controls, and an optional day/night cycle.
- Added gradual rain/fog intensity transitions that affect lighting, visibility, surface grip, puddles, and 3D rain density.
- Added cached procedural six-face environment reflections with safe unsupported-WebGL fallback.
- Added an optional high-quality single-sun depth shadow pass with capability detection, rain/shadow filtering, cleanup, and contact-shadow fallback.
- Added atmosphere, environment, shadow lifecycle, matrix, and renderer integration tests.

## Unreleased — blueprint Phase 1

- Added validated graphics/physics configuration with persisted Low, Medium, and High presets and an optional live debug overlay.
- Added WebGL capability detection and a bounded procedural texture cache with mipmaps, filtering metadata, eviction, and graceful fallback.
- Connected quality presets to real contact-shadow, reflection, rain-density, and texture-budget behavior in both renderers.
- Unified exposure/tone-mapping inputs and made the physics delta limit configurable without changing the default.

## Unreleased — blueprint baseline

- Recorded the known-good `main` revision, architecture map, renderer contract, save schema, input paths, game modes, known issues, and sandbox measurements in `BASELINE.md`.
- Added local rollback tag `blueprint-baseline-df9b64` for `e05f2fe5aa5bbbfa061bc179fa36c504a0ce5f63`.
- Added architecture contract tests and established the sequential blueprint milestones. No gameplay or rendering behavior was changed in this checkpoint.

## Build 20 — graphics overhaul

- Added shared material, geometry, lighting, vehicle-mesh, and road-mesh modules.
- Upgraded WebGL and Canvas fallback shading, procedural details, contact shadows, wet surfaces, and 3D rain.
- Merged through PR #18; baseline revision is `e05f2fe5aa5bbbfa061bc179fa36c504a0ce5f63`.
