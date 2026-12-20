# Ultimate Racing baseline audit

## Phase 0 checkpoint

- Known-good revision: `e05f2fe5aa5bbbfa061bc179fa36c504a0ce5f63` (PR #18 merge).
- Development branch: `vibe/blueprint-baseline-df9b64`.
- Local rollback tag: `blueprint-baseline-df9b64`.
- The tag is intentionally local; the remote `main` and existing branches were not changed.
- Untouched baseline result: 47 tests passed with `node --test tests/*.test.js`.
- Phase 0 result after adding the architecture contracts: 50/50 tests passed with the same command.
- Test environment: Node.js 22.24.0 in the Linux sandbox. No browser executable or browser automation package is available, so real browser startup, FPS, GPU memory, console output, and manual playtests are not claimed.

## Module and dependency map

| Module | Responsibility | Dependencies / public entry point |
| --- | --- | --- |
| `vehicles.js` | Vehicle catalogue, model presets, sound profiles | `VehicleData.VEHICLES`, `MODEL_PRESETS`, `SOUND_PROFILES`, `createModel` |
| `career.js` | Driver profile, discoveries, achievements, challenges, repairs | `CareerData`; also spread into `EngineLogic` |
| `logic.js` | Vehicle rules, physics, modes, purchases, progression | Depends on `VehicleData` and `CareerData`; exports `EngineLogic` |
| `materials.js` | Shared material IDs | `GameMaterials.MATERIALS` |
| `geometry.js` | Shared mesh primitives and material-tagged vertices | Depends on `GameMaterials`; exports `Geometry` |
| `lighting.js` | Day, sunset, night, rain and fog lighting values | `GameLighting.getLighting`, `PALETTES` |
| `rain.js` | Animated 3D rain and splash geometry | Depends on `GameMaterials`; exports `RainEngine.addRain` |
| `vehicle-mesh.js` | Shared procedural car and jet meshes | Depends on `Geometry` and `GameMaterials`; exports `VehicleMesh.build` |
| `road-mesh.js` | Shared road-mode environment mesh | Depends on `Geometry`, `GameMaterials`, and `RainEngine`; exports `RoadMesh.build` |
| `city.js` | Coordinate city, districts, streaming, entities, collisions, cameras, city mesh | Depends on `CareerData`, `RainEngine`, `Geometry`, and `GameMaterials`; exports `CityEngine` |
| `renderer.js` | WebGL renderer and GPU buffers | Depends on shared geometry/material/mesh/lighting modules; exports `EngineRenderer.create` |
| `software-renderer.js` | Canvas 2D software 3D fallback | Same conceptual scene inputs as WebGL; exports `EngineSoftwareRenderer.create` |
| `game.js` | Browser entry point, input, DOM UI, audio, persistence, main loop | Reads `window.EngineLogic`, renderer factories, and `window.CityEngine` |

The simulation does not require a canvas: `logic.js`, `career.js`, `city.js`, and the mesh builders can be exercised with Node tests. `game.js` is the only module that directly coordinates DOM, audio, storage, and `requestAnimationFrame`.

## Renderer contract and fallback

- Construction: `EngineRenderer.create(canvas, logic)` or `EngineSoftwareRenderer.create(canvas, logic)`.
- WebGL construction requests `webgl`, then `experimental-webgl`; it returns `null` if unavailable.
- The software constructor requests a 2D canvas context and returns `null` if unavailable.
- `game.js` tries WebGL first, replaces the canvas with a software canvas when necessary, and disables starting if neither renderer can be created.
- Frame contract: `renderer.render(state, input, cameraMode, now)`.
- `state` contains the selected car, mode, physics/flight values, weather, time of day, customization, photo values, and optionally `state.city`.
- `input` contains `throttle`, `brake`, `left`, `right`, and `handbrake`.
- `cameraMode` is `0` chase, `1` hood, `2` cinematic, or `3` photography.
- Both renderers currently read `window.CityEngine` for city camera and mesh data. This is a known contract coupling to remove in a later renderer-interface milestone.
- There is currently no explicit `update`, `dispose`, or context-loss lifecycle method. GPU buffers are created by the WebGL constructor and updated by `render`.

## Save format and storage keys

### `engine-profile`

JSON object created by `logic.createProfile()` and merged by `game.js#loadProfile`.

- Economy/progression: `points`, `jetUnlocked`, `money`, `xp`, `level`, `ownedVehicles`, `carPaints`, `customization`.
- Customization: `paint`, `finish`, `rims`, `spoiler`, `bodyKit`, `engine`, `brakes`, `suspension`, `tyres`.
- Career: `distance`, `drivingTime`, `races`, `wins`, `dragWins`, `timeTrials`, `cleanRaces`, `bestSpeed`, `bestDragTime`, `bestLapTime`, `discovered`, `favouriteCar`, `highestClass`, `achievements`, `reputation`, `damage`, `dailyDate`, `weeklyDate`, `dailyBaselines`, `weeklyBaselines`, `challengeClaims`.
- City position is added when saving an active city: `cityPosition: { x, z, heading }`.
- There is no schema version, migration function, or backup copy. Loading handles malformed JSON by returning a fresh profile and validates selected top-level fields, but nested saved values are not comprehensively validated or clamped.

### `engine-owner-mode`

String `true` or `false`; read at startup and written by the owner-unlock control. Reset removes this key and `engine-profile` after confirmation.

## Input and UI paths

- Keyboard driving: **W/Up** throttle, **S/Down** brake, **A/D or Left/Right** steering, **Space** handbrake.
- Keyboard actions: **Enter** start/restart, **C** camera, **F** jet flight, **X** transmission, **Shift/Ctrl** manual gear changes, **M** mute.
- Photography: **A/D or Left/Right** orbit while photo mode is active; zoom and FOV range controls are in the UI.
- Touch/pointer: elements with `data-control` drive the same input flags; menu, garage, career, settings, purchases, upgrades, repairs, weather, time, and reset controls use DOM event listeners.
- Window blur and document visibility reset driving input; visibility change also clears the previous frame timestamp.

## Game modes and presentation states

- Modes: `free-roam`, `time-trial`, `drift-challenge`, `speed-challenge`, `checkpoint-race`, `drag-race`.
- Weather: `clear`, `rain`, `fog`.
- Time: `day`, `sunset`, `night`.
- Cameras: chase, hood, cinematic, and photography.
- Transmission: automatic or manual. Jet flight and landing gear are separate state.

## Baseline measurements

One Node.js sample on the known-good revision:

| Measurement | Result |
| --- | --- |
| Untouched full automated suite | 47/47 passed; approximately 0.65 seconds wall time |
| Phase 0 full automated suite | 50/50 passed after adding three architecture contract tests |
| Module loading plus initial state/city/mesh construction | 23.06 ms |
| Average city mesh plus vehicle mesh rebuild over 20 iterations | 2.87 ms |
| Comet vehicle mesh | 5,016 vertices |
| Road-mode mesh | 7,206 vertices |
| Streamed city mesh | 10,950 vertices |
| Node process sample | RSS 66,465,792 bytes; heap used 18,692,896 bytes |

These are sandbox microbenchmarks, not browser frame-rate or memory promises. A reference-machine browser profile is still required for pages 83–86.

## Blueprint inventory and sequence

The uploaded blueprint contains 100 numbered pages plus its operating instruction. It explicitly requires sequential acceptance gates rather than implementing every page simultaneously.

- Pages 1–4: product promise, player experiences, core loop, design pillars. Existing modes and progression provide a partial foundation; uncoached playtests remain required.
- Pages 5–10: repository/module/renderer/configuration/workflow audit. This report covers the baseline; central configuration and renderer lifecycle work remain in Phase 1.
- Pages 11–23: materials, textures, lighting, shadows, reflections, AO, image quality, sky, vehicle identity, geometry, paint, wheels, and customisation. Existing procedural foundations are present; missing advanced systems remain staged graphics work.
- Pages 24–32: physics audit, power, steering, suspension, surface grip, drifting, drivetrains, braking, and collisions. Existing arcade physics is the baseline for Phase 5.
- Pages 33–50: streaming, districts, roads, buildings, props, highways, landmarks, navigation, pedestrians, traffic, incidents, LOD, and AI validation. The coordinate city exists; advanced topology and AI validation remain Phase 6 work.
- Pages 51–66: game modes, championships, career, challenges, economy, garage, profile, saves, HUD, onboarding, and accessibility. Existing modes/career are preserved; missing depth and migration work remains Phase 7.
- Pages 67–74: audio architecture, engine/tyre/environment audio, music, weather, day/night, and visual effects. Existing synthesized audio and weather are the baseline for later polish.
- Pages 75–81: multiplayer feasibility/prototype/lobbies/integrity/leaderboards, content pipeline, and expansion. These are gated future projects; multiplayer is not promised or enabled by this baseline.
- Pages 82–91: test strategy, performance, frame pacing, resource lifecycle, compatibility, regression, usability, triage, release, and maintenance. Automated baseline exists; browser and manual evidence remain required.
- Pages 92–100: Phases 0–8. Phase 0 is this checkpoint; Phase 1 is the next implementation milestone; later phases remain gated by their acceptance criteria.

## Known baseline defects and limitations

See `KNOWN_ISSUES.md` for severity, reproduction notes, and ownership. No known baseline test failure was found.
