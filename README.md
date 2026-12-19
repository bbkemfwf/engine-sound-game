# Engine Sound Game

An original browser-based arcade driving game inspired by engine sound simulators. It uses a canvas road, checkpoint racing, automatic or manual gears, and synthesized Web Audio engine sound. No external assets or runtime dependencies are required.

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Press **Start engine** or **Enter** to begin. Audio starts after a user interaction, as required by browser autoplay rules.

## Controls

- **W / Up arrow:** throttle
- **S / Down arrow:** brake
- **A / D or Left / Right arrows:** steer
- **X:** toggle automatic and manual transmission
- **Shift / Ctrl:** upshift or downshift in manual mode
- **M:** mute or unmute
- **Enter:** start or restart

Touch controls appear on touch devices and small screens. Checkpoints add 15 seconds; leaving the road slows the car and drains time faster.

## Tests

The physics and gear logic tests use Node's built-in test runner:

```bash
node --test tests/logic.test.js
```
