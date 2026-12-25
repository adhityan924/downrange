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

**Could an early crash explain the fuel savings?** In a separate experiment, I gave both controllers the same fine-tuning budget and changed only the fuel penalty. On the 122 stress starts where both landed, Fuel saver used 64.9 kg less on average. [Reproduce the paired comparison](MODEL.md#did-both-controllers-land-on-the-same-starts) to see why a net loss of five landings hides 69 changes in outcome.

## Can a neural network learn when to brake?

Open **Training**, choose **PPO** in the learning curve menu and compare generation 0 with 32. The validation result changes from 0 to 17 landings out of 48. Select **Fly checkpoint** to see one flight. Change to **Double DQN** or **Discrete SAC** and train again with the same seed. Switch between Standard and Stress, then inspect the most common failure.

![PPO training with a validation curve and held-out trajectories](docs/neural-training.jpg)

Once a second, each network chooses one of four braking profiles. The same steering controller runs 20 times a second underneath it. I included a fixed version of each profile to measure what changing modes buys us. Each network gets the same 2,048 starting situations. I selected the highest mean validation reward, then tested that checkpoint with exploration off.

| Braking policy | Standard / 200 | Stress / 200 | What changes during training |
| --- | ---: | ---: | --- |
| Fixed A | 67 | 26 | Always choose the slowest approach |
| Fixed B, C or D | 0 each | 0 each | Always choose a faster approach |
| PPO | 82 | 27 | Adjust probabilities using recent flights, with a clipped objective |
| Discrete SAC | 66 | 12 | Use two return estimates and an incentive to keep exploring |
| Double DQN | 74 | 25 | Learn the value of each mode from replayed decisions |

These are seed 4182 results. Across **three training seeds**, PPO landed 67 to 82 standard flights, SAC 66 to 74 and DQN 61 to 79. The ranges overlap. The more flexible cross-entropy controller still landed most often here. It trains on six times as many flights and tunes steering too, so this experiment cannot tell us which algorithm is best in general.

Start with [the four actions and observations](web/guidance.mjs), follow [one update](web/learn.mjs), and inspect [all three training seeds](MODEL.md#neural-braking-experiment). [Reproduction tests](guidance.test.mjs) rerun the training and check the saved outcomes.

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


To regenerate the neural guidance experiments run `node train-guidance.mjs` with Node 24. This uses the same physics as the browser. Run `node --test` to verify saved results.
