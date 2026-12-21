# Known issues

Severity follows the blueprint: blocker prevents startup/progress, critical causes save loss or a repeatable core failure, major makes a feature materially unusable, and minor is polish or low-impact debt.

## Critical

- No save-schema version, migration, or backup exists. `game.js#loadProfile` validates selected fields but does not comprehensively validate nested data. Corrupt or older saves can therefore produce inconsistent progression state. Reproduce by writing malformed nested values to `engine-profile` and reloading. Fix is scheduled with the save-reliability milestone; no data loss was observed in the automated baseline.

## Major

- The main loop and both physics paths clamp frame delta time to `0.05` seconds before subdividing it into fixed 1/60-second steps. Longer stalls are still discarded rather than caught up, so elapsed simulation time can fall behind wall-clock time after a long stall.
- Road, traffic, incident, boundary, and building contacts use cooldowns, but collision response remains simplified. Off-road abrasion intentionally applies continuous damage while the vehicle remains off the road.
- Renderer lifecycle is incomplete: there is no `dispose` or WebGL context-loss handler, and both renderers reach into `window.CityEngine` for scene data. Repeated context or scene transitions need a lifecycle test before advanced rendering is added.
- Traffic and pedestrians use simplified road-axis movement and wrapping rather than a complete lane graph. Following, density, incidents, police pursuit, and recovery are implemented, but full lane changing, junction reservation, pedestrian route planning, and deterministic AI validation remain unfinished.
- Vehicle designs are data-driven procedural interpretations, not licensed real-world scan meshes or fully authored interiors. Fuel, suspension, and damage use simplified gameplay approximations.
- On-foot combat uses arcade segment hit detection and simple pedestrian behavior; it has no gore, enemy gun AI, or realistic ballistics.

## Minor / staged limitations

- Quality presets control contact shadows, optional high-quality single-sun depth shadows, procedural cube-map reflections, procedural ambient occlusion, rain density, and texture-cache budget. Advanced material response remains procedural rather than a complete physically based texture pipeline. SSAO, reflection probes, screen-space reflections, and authored high-resolution assets remain unimplemented. The depth-shadow path has mock and lifecycle tests but has not been visually validated in a real browser here.
- Audio has one master mute rather than category volumes; one-shot effects create audio nodes per event rather than using a bounded pool.
- Weather and time now use gradual transitions and continuous solar palettes. Snow, windshield droplets, and localized weather cells remain future work.
- Store interiors use local room collision and seller interactions rather than full architectural interiors. The navigation line is a straight-line guide, not a road-following route planner.
- Browser startup, FPS, GPU memory, console/network errors, and uncoached usability playtests have not been measured in this sandbox. Node tests and renderer mocks are substitute checks, not a manual playtest.
- Acceleration figures are gameplay targets: reference values from TimeTo100 are marked separately, while other vehicles use estimates rather than independently verified research for every variant. The 10,000 km world uses streaming and AI LOD, but real-browser performance still needs measurement.
- Championships, online multiplayer, online leaderboards, and major content expansion remain future gated work, not placeholder features.
