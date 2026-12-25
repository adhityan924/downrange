# Flight review

Use the entire flight surface as a perspective viewport. Follow the OrbitWatch composition with a dark sky, illuminated vehicle, floating instruments, cyan paths, amber engine light and a fine time ruler. The renderer presents a planar simulation from multiple 3D viewpoints. Keep all numerical claims tied to the original samples. Use a separate analysis workspace for comparing controllers.

```mermaid
flowchart LR
  S[Seeded start and gusts] --> F[Fixed step flight]
  F --> O[Position, velocity, angle and fuel]
  O --> P[Feedback policy]
  P --> A[Throttle, gimbal and side jets]
  A --> F
  F --> R[Episode reward]
  R --> C[Cross entropy policy search]
  C --> V[Validation selection]
  V --> W[Saved or session policy]
  W --> P
  W --> E[Separate evaluation flights]
  F --> L[Flight samples]
  E --> T[200 flight score table]
  E --> G[48 sampled flight paths]
  L --> I[Selected replay sample]
  I --> B[3D scene and camera]
  I --> H[Telemetry and trace cursor]
  L --> D[CSV download]
```

A flight is generated from its starting state. The browser can replay every sample without retraining. Training runs in a worker separate from rendering. Only a completed fit can replace the session model. No policy or flight is uploaded.

## Boundaries

The same `web/flight.mjs` integrates each flight for offline training, browser training and replay. Replays and the path plot request full frames. The plot retains every fourth frame and the final sample of each flight. The trainer in `web/search.mjs` needs the terminal state, fuel use and effort. The offline entry point `train.mjs` writes `web/policies.json`. Browser training in `web/worker.mjs` returns its results to the open tab and leaves the saved file intact.

`web/app.mjs` owns the clock and flight selection. `web/scene.mjs` and `web/charts.mjs` draw from the same sample. Switching the camera or chart preserves flight time. A new scenario or controller starts a fresh replay. The opening preview is the only automatic seek. `web/training.mjs` keeps the selected checkpoint separate from the best controller. Cancel stops the worker. A failed fit leaves saved controllers available. Missing policy data shows a load error.

## Rendering and comparison

The WebGL scene shares a single renderer across five camera positions. The booster and platform are local geometry in `booster.mjs` and `deck.mjs`. The horizon and plume modules use the flight sample for sea lighting, smoke and thrust. Switching views reuses the same vehicle, deck and flight. In `paths.mjs` the flown and projected segments meet at the playhead. A changed flight replaces the geometry. The 3D view requires WebGL and shows a startup message when a context is unavailable.

The [training plot](docs/training.jpg) uses `ensemble.mjs` to replay the first 48 held-out starts for the selected generation. Cyan means landed and coral means failed. This sample is separate from the 48 validation cases in the learning curve. Moving the generation slider changes both charts. The 200-flight table always compares the named controllers. Use **Fly checkpoint** to replay the selected generation on the current scenario.

## Browser verification

The [original view](docs/before.jpg) and [updated flight deck](docs/flight.jpg) use the same flight model. The local suite passed 21 tests, including geometry, nozzle rotation, trajectory seeking and sampled outcomes. The browser checks covered all five views, orbit keys, timeline seeking, all four trace channels, dismissal and reopening of the landing checks, training cancellation and checkpoint replay.

The [coastal replay](docs/flight.jpg) reached the deck at 13.22 s with all five checks passing. [Starter](docs/starter.jpg) missed at 7.37 s. A custom −15° start with 210 kg of fuel ended in a hard landing with no remaining fuel. Both training penalties in the [controlled comparison](MODEL.md) were exercised in the browser. Flying the selected fuel saver checkpoint gave a 10.42 s landing. Flight page widths matched the 320, 390, 768 and 1280 pixel viewports.

The exported coastal CSV matched the previous export byte for byte across 266 samples. A separate Python calculation checked all 265 intervals against the equations, including the partial last step. Position, speed, tilt and spin agreed within 0.000002 in their exported units. The final mass difference was about 0.000015 kg, within the rounding allowance for six-decimal timestamps and fuel readings. This checks internal consistency only.

## Interaction details

Four small plots share the full simulated time window. Each plot includes zero and scales independently to its own range. A white dot follows the selected instant. Curves are computed once per simulation. Short desktop windows hide these plots to keep the playback controls clear. The linked flight trace remains available.

## Optical camera change

The outgoing viewpoint dissolves over 380 ms. The renderer captures the current flight sample before switching lenses. This keeps the horizon continuous and leaves playback controls and numeric readings sharp. Another camera choice discards the previous frame. Reduced motion shows the result immediately.

## Neural guidance

```mermaid
flowchart LR
  O[Flight observations] --> N[Policy network at 1 Hz]
  N --> M[One of four braking profiles]
  M --> F[Feedback at 20 Hz]
  F --> S[Shared flight simulator]
  S --> O
  S --> R[Terminal reward]
  R --> L[PPO or discrete SAC or Double DQN]
  L --> N
  L --> V[Validation selection]
  V --> B[Standard and stress tests]
```

The command line and browser worker call the same learner. Replay loads saved inference weights. Retraining replaces only the current session result. The neural run selector changes the training method and hides the fuel control, which applies to the cross-entropy fine-tune.
