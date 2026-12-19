# Ultimate Racing

An original browser-based arcade racing game with dependency-free 3D rendering. It uses WebGL when available and a software 3D renderer when WebGL is blocked. The game includes styled vehicles, procedural roadside scenery, lighting, weather overlays, checkpoint gates, automatic or manual gears, and synthesized Web Audio.

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Choose a mode and press **Start engine** or **Enter**. Audio starts after a user interaction, as required by browser autoplay rules.

## Game modes

- **Free Roam:** explore without a timer and collect checkpoints.
- **Time Trial:** reach 2,000 metres before time expires.
- **Drift Challenge:** hold **Space** and steer to build drift score before time expires.
- **Speed Challenge:** reach 85% of your vehicle's top speed.
- **Checkpoint Race:** pass five checkpoints before time expires.

Checkpoints award 100 points and can extend time in timed modes. Rain reduces grip. Sunset, night, rain, and fog change the presentation.

## Garage and progression

The garage contains 9 cars and a fighter jet with distinct performance characteristics. Cosmetic options for paint, finish, rims, body kit, and spoiler are free and visibly change the vehicle. Engine, brake, suspension, and tyre upgrades cost money and improve performance.

Races award money and XP. Money, XP, driver level, points, unlocks, and customization are saved in your browser profile. The fighter jet costs 1,000 checkpoint points. **Owner unlock** remains a local cheat that unlocks everything on this device and is not GitHub authentication.

## Controls

- **W / Up arrow:** throttle
- **S / Down arrow:** brake
- **A / D or Left / Right arrows:** steer
- **Space:** handbrake and drift
- **C:** switch chase, hood, and cinematic cameras
- **X:** toggle automatic and manual transmission
- **Shift / Ctrl:** upshift or downshift in manual mode
- **M:** mute or unmute
- **Enter:** start or restart

Touch controls appear on touch devices and small screens.

## Tests

The physics, modes, customization, progression, garage, and unlock logic tests use Node's built-in test runner:

```bash
node --test tests/logic.test.js
```

See `ROADMAP.md` for the current architecture and later development phases.
