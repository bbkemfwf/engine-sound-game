# Ultimate Racing

An original browser-based arcade racing game with dependency-free 3D rendering. It uses WebGL when available and a software 3D renderer when WebGL is blocked. The game includes styled vehicles, procedural roadside scenery, lighting, weather overlays, checkpoint gates, automatic or manual gears, and synthesized Web Audio.

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. The opening menu provides **Play Free Roam**, **Garage**, **Career**, and **Settings**. Free Roam City now uses a coordinate-based 10 km × 10 km world with 12 connected districts, a connected road grid, streamed procedural buildings, moving pedestrians and traffic, traffic lights, a minimap, and coordinate-based discoveries. Audio starts after a user interaction, as required by browser autoplay rules.

## Graphics

The WebGL path now uses specular highlights, view-dependent reflections, procedural surface variation, a bounded cached detail-texture path, weather-aware fog, exposure and tone mapping, detailed procedural vehicle and city geometry, round procedural wheels, contact shadows, road wear, puddles, and animated 3D rain with ground splashes. The jet supports takeoff, climb, descent, landing, and visible landing gear. The software fallback includes additional vehicle detail, contact shadows, specular shading, and matching 3D rain. The Settings bar includes persisted Low, Medium, and High graphics presets; they change contact shadows, reflections, rain density, and texture budget in both renderers. This is a focused realism upgrade, not a full photorealistic AAA engine; true shadow maps, ambient occlusion, reflection probes, and high-resolution texture assets remain future work.

## Game modes

- **Free Roam:** explore without a timer and collect checkpoints.
- **Time Trial:** reach 2,000 metres before time expires.
- **Drift Challenge:** hold **Space** and steer to build drift score before time expires.
- **Speed Challenge:** reach 85% of your vehicle's top speed.
- **Checkpoint Race:** pass five checkpoints before time expires.

Checkpoints award 100 points and can extend time in timed modes. Rain reduces grip. Sunset, night, rain, and fog change the presentation.

## Garage and progression

The garage contains 94 vehicles across hypercars, supercars, JDM, muscle, luxury, hot-hatch, and SUV classes, plus the fighter jet. Each entry has a distinct procedural body plan, performance stats, price, and engine sound profile. The data-driven `vehicles.js` architecture supports expansion beyond 100 vehicles. Cosmetic options for paint, finish, rims, body kit, and spoiler are free and visibly change the vehicle. Engine, brake, suspension, and tyre upgrades cost money and improve performance. Regular vehicles can be purchased with race money; the fighter jet costs 1,000 checkpoint points.

Races award money and XP. Money, XP, driver level, points, unlocks, and customization are saved in your browser profile. The fighter jet costs 1,000 checkpoint points. **Owner unlock** remains a local cheat that unlocks everything on this device and is not GitHub authentication.

## Career, discoveries, and photography

The driver profile tracks distance, driving time, races, wins, drag victories, best times, vehicles owned, favourite car, highest class, reputation, discoveries, and achievement completion. Twenty-five hidden locations award money and XP as you drive past them. Achievements and rotating daily/weekly challenges provide additional rewards and can be claimed from the career panel. Damage can be repaired with in-game money.

Use **Photo Mode** to stop the car, orbit the camera, zoom, adjust field of view, hide the HUD, and change weather or time of day. Drag Race is also available as a standalone time attack mode.

## Controls

- **W / Up arrow:** throttle; descend while flying the jet
- **S / Down arrow:** brake; hold at standstill to reverse, or ascend while flying the jet
- **A / D or Left / Right arrows:** steer; move sideways while flying the jet
- **Space:** handbrake and drift; alternate jet ascent
- **F:** toggle jet flight and landing gear
- **C:** switch chase, hood, and cinematic cameras
- **X:** toggle automatic and manual transmission
- **Shift / Ctrl:** upshift or downshift in manual mode
- **M:** mute or unmute
- **Enter:** start or restart

Touch controls appear on touch devices and small screens.

## Tests

The physics, modes, customization, progression, garage, unlock, open-world city, and 3D rain tests use Node's built-in test runner:

```bash
node --test tests/logic.test.js tests/city.test.js tests/graphics.test.js tests/jet-rendering.test.js tests/rain.test.js
```

See `ROADMAP.md` for the current architecture and later development phases.
