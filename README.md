# Ultimate Racing

An original browser-based arcade racing game with dependency-free 3D rendering. It uses WebGL when available and a software 3D renderer when WebGL is blocked. The game includes styled vehicles, procedural roadside scenery, lighting, weather overlays, checkpoint gates, automatic or manual gears, and synthesized Web Audio.

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. The opening menu provides **Play Free Roam**, **Garage**, **Career**, and **Settings**. Free Roam City now uses a coordinate-based 10000000 × 10000000 metre world with 12 connected districts, a connected road grid, streamed procedural buildings, moving pedestrians and traffic, traffic lights, a minimap, and coordinate-based discoveries. Audio starts after a user interaction, as required by browser autoplay rules.

## Graphics

The WebGL path now uses specular highlights, view-dependent reflections, procedural surface variation, a bounded cached detail-texture path, continuous solar lighting, gradual rain and fog transitions, exposure and tone mapping, detailed procedural vehicle and city geometry, round procedural wheels, road wear, puddles, and animated 3D rain with ground splashes. High quality can render an optional single-sun depth shadow map when the browser supports depth textures; contact shadows remain the fallback, and the software renderer keeps its matching contact-shadow path. Procedural six-face environment reflections and height-based ambient occlusion are also connected to the quality presets. The jet supports takeoff, smooth pitch and banked turning, independent Q/E strafing, afterburner and air-brake speed control, climb, descent, landing, visible landing gear, and coordinated aircraft attitude. Wheels use matched radius and steering geometry, while sustained throttle builds a progressive acceleration boost. The Settings bar includes persisted Low, Medium, and High graphics presets plus a continuous time-of-day slider and optional day/night cycle. This is a focused realism upgrade, not a full photorealistic AAA engine; the new shadow path still needs real-browser visual and performance validation, while SSAO, reflection probes, screen-space reflections, and authored high-resolution texture assets remain future work.

## Game modes

- **Free Roam:** explore without a timer and collect checkpoints.
- **Time Trial:** reach 2,000 metres before time expires.
- **Drift Challenge:** hold **Space** and steer to build drift score before time expires.
- **Speed Challenge:** reach 85% of your vehicle's top speed.
- **Checkpoint Race:** pass five checkpoints before time expires.

## City activities and landmarks

The activity menu includes Street Race, Highway Race, Drift Competition, Police Pursuit, Delivery Mission, Taxi Mission, Driving School, and Collection Challenge. Objectives have real timers, checkpoints, distance/speed/drift tasks, rewards, and one-time completion handling. The city also includes petrol stations with fuel use/refuelling, dealership discounts, parking toggles, enterable building interiors, tunnels, a bridge, a roundabout, highway signage, police patrols, parked cars, and recoverable road incidents. AI traffic uses varied catalogue vehicle models at 1:1 scale, including cars from your garage, with detailed nearby models and lightweight distant LOD. Traffic contact stops the player, and generated building footprints are kept off roads. Press **E** or **Interact** near a landmark.

Checkpoints award 100 points and can extend time in timed modes. Rain reduces grip. Sunset, night, rain, and fog change the presentation.

## Garage and progression

The garage contains 154 vehicles across hypercars, supercars, JDM, muscle, luxury, hot-hatch, and SUV classes, plus the fighter jet. Each entry has a procedural real-world-inspired body plan, performance stats, price, drivetrain, handling trim, and engine sound profile. Body, grille, headlight, taillight, wheel, and number-plate variations are generated from vehicle-specific design data; these are not licensed scan meshes. Cosmetic options for paint, metallic/gloss/pearlescent/matte finishes, rims, tint, livery, interior, body kit, and spoiler are free and visibly change the vehicle. Engine, brake, suspension, tyre, and exhaust upgrades cost money and improve performance or presentation. Regular vehicles can be purchased with race money; dealerships provide a 10% discount, and the fighter jet costs 1,000 checkpoint points.

Each vehicle has a distinct 0–100 km/h target and a realistic top-speed estimate. Reference figures from [TimeTo100](https://timeto100.com/) are marked `reference`; other targets are estimates, not verified research for every variant. Hold **Space** and steer to drift with visible rear-wheel slip. Hold **S** at a standstill to reverse; releasing **S** immediately stops backward motion.

Races award money and XP. Money, XP, driver level, points, unlocks, and customization are saved in your browser profile. The fighter jet costs 1,000 checkpoint points. **Owner unlock** remains a local cheat that unlocks everything on this device and is not GitHub authentication.

## Career, discoveries, and photography

The driver profile tracks distance, driving time, races, wins, drag victories, best times, vehicles owned, favourite car, highest class, reputation, discoveries, and achievement completion. Twenty-five hidden locations award money and XP as you drive past them. Achievements and rotating daily/weekly challenges provide additional rewards and can be claimed from the career panel. Damage can be repaired with in-game money.

Use **Photo Mode** to stop the car, orbit the camera, zoom, adjust field of view, hide the HUD, and change weather or time of day. Drag Race is also available as a standalone time attack mode.

## On foot, stores, and navigation

Press **F** to exit a regular car and walk with **WASD**: **W/S** walk forward/backward, **A/D** turn, **Q/E** strafe, and the mouse looks around. Press **F** near the parked car to enter it again. **Shift** sprints and consumes stamina, which regenerates while walking. **Space** jumps, **E** talks to nearby pedestrians or opens a nearby store, **G** or left-click fires the equipped weapon, **R** reloads, **1/2/3** equips owned pistols/SMGs/rifles, and **I** opens the inventory. Gun stores sell weapons and ammunition; supermarkets sell ammunition and energy packs that restore stamina and health. The city also has groceries, supermarkets, hypermarkets, convenience stores, bakeries, butchers, fishmongers, delis, liquor and health-food shops, farmers markets, department stores, home-improvement/electronics/office-supply big-box shops, warehouse clubs, discount and outlet stores, bookshops, pharmacies, toy, pet, jewelry, and sporting-goods shops, boutiques, concept and flagship stores, furniture and appliance showrooms, thrift/consignment/pawn shops, pop-ups, mall kiosks, and duty-free shops. Food and drinks go into the inventory and can be used to restore stamina or health; equipment upgrades permanently improve maximum stats or progression, and collectibles award reputation. Stores now extend throughout the map: every district has multiple map-listed shops, and deterministic real shops stream into nearby city blocks as you drive or walk. Each store links to a nearby building door; press **E** on foot to enter a collision-enabled interior with aisles, shelves, a seller, and an exit door. Food and drinks go into the inventory and can be used to restore stamina or health, while running, trail, and racing shoes permanently improve stamina and progression. European-style road rules apply throughout Free Roam: right-side lanes for the player and AI traffic, district and major-road speed limits, roadside signs, wrong-side/overspeed warnings, and money fines. The minimap shows these stores and lets you click a store or map point to set a destination. A dashed 3D guidance line, destination beacon, distance, and cardinal direction remain active after entering a car and are saved with the profile; **Tab** or the **Map** button expands the map. A **Full screen** button uses the browser fullscreen API. Pedestrians patrol sidewalks rather than road lanes and can be talked to; combat is arcade hit detection without gore. The driving HUD is limited to speed, money, RPM, and vehicle health, and is hidden while on foot.

## Controls

- **W / Up arrow:** throttle; pitch down/descend while flying the jet
- **S / Down arrow:** brake; hold at a stop to reverse, release to stop; pitch up while flying the jet
- **A / D or Left / Right arrows:** steer; bank and turn the jet while flying
- **Q / E:** strafe left/right in flight and on foot; when a store or pedestrian is nearby, **E** talks/opens it instead
- **Space:** handbrake and drift; alternate jet climb
- **Shift / Ctrl:** afterburner / air-brake in flight; upshift / downshift in manual car mode
- **F:** enter/exit a regular car; toggle jet flight and landing gear while driving the jet
- **On foot:** **W/S** forward/back, **A/D** turn, **Q/E** strafe, mouse look, **Shift** sprint, **Space** jump, **E** talk/store when nearby, **G**/left-click fire, **R** reload, **1/2/3** equip, **I** inventory/use items
- **Minimap:** **Tab** or **Map** expands it; click a store icon or map point to set persistent directions and a 3D guidance line
- **Full screen:** use the **Full screen** button
- **Touch devices:** automatic phone/iPad mode with overlaid steering, turquoise throttle, right-side actions, a More panel for secondary controls, and canvas look on foot
- **G / R in the jet:** fire the 250-round cannon or launch a missile; empty weapons reload automatically
- **C:** switch chase, hood, cinematic, and cockpit cameras
- **E while driving:** interact with nearby petrol, dealership, parking, or enterable-building landmarks
- **X:** toggle automatic and manual transmission
- **M:** mute or unmute
- **Enter:** start or restart

Phones, iPads, Android devices, and other touch devices automatically switch to an overlaid touch layout inspired by the uploaded references: steering arrows at the bottom left, a large turquoise **Go** pedal at the bottom right, and right-side actions. **More** opens secondary controls for weapons, jumping, strafing, sprinting, inventory, camera, and fullscreen. Touch callouts, text selection, copy menus, and accidental duplicated throttle feedback are disabled; pedals remain active until release even if the finger moves. Desktop browsers keep keyboard and mouse controls even in narrow windows. On foot, drag the game canvas to look around.

## Tests

The physics, modes, customization, progression, garage, unlock, open-world city, road rules, on-foot gameplay, building interiors, stores, combat, navigation, device detection, jet controls, weapon reloads, steering, and 3D rain tests use Node's built-in test runner:

```bash
node --test tests/*.test.js
```

See `ROADMAP.md` for the current architecture and later development phases.
