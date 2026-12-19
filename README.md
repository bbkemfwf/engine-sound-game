# Engine Sound Game

An original browser-based arcade driving game inspired by engine sound simulators. It uses dependency-free 3D rendering with styled cars, lighting, fog, checkpoint gates, automatic or manual gears, and synthesized Web Audio engine sound. WebGL is used when available, with a software 3D renderer for browsers that block it.

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Press **Start engine** or **Enter** to begin. Audio starts after a user interaction, as required by browser autoplay rules.

## Cars and owner mode

The garage contains 9 cars and a fighter jet with distinct top speeds, acceleration, and handling. The first car is available by default. Each checkpoint awards 100 points; the fighter jet costs 1,000 points and stays unlocked in your browser profile. Use **Owner unlock** to unlock everything on this device; the setting is stored locally and is not GitHub authentication.

## Controls

- **W / Up arrow:** throttle
- **S / Down arrow:** brake
- **A / D or Left / Right arrows:** steer
- **C:** switch chase, hood, and cinematic cameras
- **X:** toggle automatic and manual transmission
- **Shift / Ctrl:** upshift or downshift in manual mode
- **M:** mute or unmute
- **Enter:** start or restart

Touch controls appear on touch devices and small screens. Checkpoints add 15 seconds and 100 points; leaving the road slows the car and drains time faster.

## Tests

The physics, gear, garage, and unlock logic tests use Node's built-in test runner:

```bash
node --test tests/logic.test.js
```
