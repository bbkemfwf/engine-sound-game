# Development Roadmap

## Current architecture

- `logic.js`: vehicle stats, customization, progression, physics, and game-mode rules.
- `renderer.js`: WebGL 3D renderer.
- `software-renderer.js`: Canvas 2D software 3D renderer for browsers without WebGL.
- `game.js`: input, UI, audio, persistence, and game-loop coordination.
- `tests/logic.test.js`: Node built-in tests for engine rules.

## Phase 1 — Playable upgrade

Implemented in this branch:

- Handbrake drifting, drift scoring, speed-sensitive steering, collisions, and damage.
- Paint, finish, rim, body-kit, and spoiler customization with visible model changes.
- Paid engine, brake, suspension, and tyre upgrades with performance effects.
- Persistent money, XP, driver level, points, unlocks, and customization.
- Free Roam, Time Trial, Drift Challenge, Speed Challenge, and Checkpoint Race modes.
- Procedural roadside scenery and day, sunset, night, rain, and fog presentation.
- Car-specific engine audio, gear-shift sounds, collision sounds, and tyre screech.
- Expanded HUD, garage, settings, and customization interface.

## Phase 2 — Environment and renderer expansion

- Share geometry and matrix utilities between renderers to reduce duplication.
- Add connected open-world districts, traffic, AI opponents, and a minimap.
- Add advanced reflections, dynamic shadows, particles, and level-of-detail rendering.
- Add controller support and additional accessibility settings.

These later features are not represented by placeholder buttons in the current interface.
