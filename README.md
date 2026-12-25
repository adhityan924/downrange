# Downrange

**Can a booster learn to land in a crosswind?** I wanted to see why a landing failed, then change one decision and fly the exact same approach again. Downrange pairs a browser-based training lab with a 3D flight replay.

[Fly the demo](https://adhityan924.github.io/downrange/web/) · [Two-minute tour](GUIDE.md) · [How the model learns](MODEL.md) · [Architecture](DESIGN.md)

![A simulated booster on final approach above an offshore platform](docs/flight.jpg)

## Try the same descent three ways

1. **Watch a landing.** In Flight, leave Coastal approach and Trained selected. Press Play. At touchdown, check where the feet landed and how fast the rocket was moving.
2. **Change the controller.** Choose On/off rules, then Jump to outcome. The booster reaches the pad but tilts too far. Starter misses by 17.2 m. Trained finishes 9 cm from the center.
3. **See learning happen.** In Training, drag Generation from 0 to 10 to 32. Choose Fly checkpoint to replay any saved controller. Switch the results table to Stress to see how each behaves in harder conditions.
4. **Run your own experiment.** Fine-tune twice with the same seed and change only the fuel penalty. Compare successful landings as well as fuel burned. An early crash can look cheap.

## How the rocket learns

A controller turns observations into steering and thrust 20 times a second. The rule-based version switches the engine on or off. The learning version adjusts thrust smoothly using ten weights. Each generation, 32 candidates face the same 12 starts. The seven best scores guide the next generation. Training changes the weights **between** flights. During a flight the controller reacts to the changing state with fixed weights.

This is reinforcement learning by direct policy search using the cross-entropy method. A separate validation set selects a checkpoint. The two test sets below each have 200 unseen starts.

| Controller | Standard landings | Stress landings | Mean stress fuel per attempt |
| --- | ---: | ---: | ---: |
| On/off rules | 34 | 17 | 590 kg |
| Hand-set starter | 0 | 0 | 344 kg |
| Generation 10 | 134 | 68 | 600 kg |
| Trained, generation 32 | 200 | 165 | 572 kg |
| Fuel saver | 199 | 154 | 477 kg |

I would choose Trained for reliability on these test sets. Fuel saver uses 95 kg less per stress attempt but loses 11 landings. The starter is deliberately weak. These comparisons do not establish that learning beats all classical controllers.

## What to study in the code

| Question | Implementation |
| --- | --- |
| How do forces turn into motion? | [Fixed-step JavaScript simulation](web/flight.mjs) with a shared contact test |
| How does the controller improve? | [Seeded search](web/search.mjs) across 12,288 training flights, plus separate validation |
| How does the screen stay responsive? | [Web Worker](web/worker.mjs) for training and [Three.js](web/scene.mjs) for replay |

## Run locally

```sh
python3 -m http.server 3011 --bind 127.0.0.1 --directory web
```

Open [localhost](http://127.0.0.1:3011/) in a WebGL browser. No install or API key is required. With Node 24, run `node --test`. To regenerate the saved comparisons, run `node train.mjs` and repeat the tests.

The physics is two-dimensional and ends at first contact. All vehicle parameters are educational assumptions. This is a simulated experiment with no flight-hardware interface. [References and third-party licenses](REFERENCES.md).

