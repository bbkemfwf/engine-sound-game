# Known issues

Severity follows the blueprint: blocker prevents startup/progress, critical causes save loss or a repeatable core failure, major makes a feature materially unusable, and minor is polish or low-impact debt.

## Critical

- No save-schema version, migration, or backup exists. `game.js#loadProfile` validates selected fields but does not comprehensively validate nested data. Corrupt or older saves can therefore produce inconsistent progression state. Reproduce by writing malformed nested values to `engine-profile` and reloading. Fix is scheduled with the save-reliability milestone; no data loss was observed in the automated baseline.

## Major

- The main loop and both physics paths clamp delta time to `0.05` seconds but do not use a fixed-step accumulator. After a long frame stall, simulation time is discarded rather than subdivided. Reproduce by calling `logic.updateState` or `city.updateState` with a large delta and comparing elapsed progress.
- Road-mode collision response can apply speed/damage repeatedly while the vehicle remains beyond the collision threshold because there is no contact cooldown. City building collisions similarly apply damage on each overlapping update. Traffic has a cooldown, but other contact paths do not share one.
- Renderer lifecycle is incomplete: there is no `dispose` or WebGL context-loss handler, and both renderers reach into `window.CityEngine` for scene data. Repeated context or scene transitions need a lifecycle test before advanced rendering is added.
- Traffic and pedestrians use simplified road-axis movement and wrapping rather than a complete lane graph. Following, density, incidents, police pursuit, and recovery are implemented, but full lane changing, junction reservation, pedestrian route planning, and deterministic AI validation remain unfinished.
- Vehicle designs are data-driven procedural interpretations, not licensed real-world scan meshes or fully authored interiors. Fuel, suspension, and damage use simplified gameplay approximations.

## Minor / staged limitations

- Quality presets now control contact shadows, reflections, rain density, and texture-cache budget; advanced material response remains procedural rather than a complete physically based texture pipeline. True shadow maps, ambient occlusion, reflection probes, and screen-space reflections remain unimplemented.
- Audio has one master mute rather than category volumes; one-shot effects create audio nodes per event rather than using a bounded pool.
- Weather and time are manually selected presets rather than gradually blended simulations.
- Browser startup, FPS, GPU memory, console/network errors, and uncoached usability playtests have not been measured in this sandbox. Node tests and renderer mocks are substitute checks, not a manual playtest.
- Championships, online multiplayer, online leaderboards, and major content expansion remain future gated work, not placeholder features.
