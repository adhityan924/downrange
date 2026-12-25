# Downrange

Train a small feedback controller to return a simulated reusable booster to an offshore landing platform. Compare the same descent before and after learning. Inspect engine effort, nozzle direction, tilt, fuel use and what happened at first contact.

![Trained booster descending toward the pad, with altitude, attitude and thrust readings](docs/flight.jpg)

## Run locally

In this folder run `python3 -m http.server 3011 --bind 127.0.0.1 --directory web`. Open [Downrange](http://127.0.0.1:3011/). Use a browser with WebGL enabled. Stop the server with Control-C. The bundled policies run without a network connection, API key, build or package installation.

## Explore the descent

The opening view pauses 10 seconds into the coastal approach. Choose **Restart** to watch the entire descent. Each camera uses the same simulation clock.

| Camera | What to look for |
| --- | --- |
| [Chase](docs/flight.jpg) | Compare the engine plume with the commanded thrust and the altitude tape. |
| [Onboard](docs/onboard.jpg) | Look down the hull at deck alignment. This view hides trajectory lines. |
| [Pad](docs/pad.jpg) | Follow the nozzle and legs from deck height. |
| [Orbit](docs/orbit.jpg) | Drag the view or focus the Orbit button and press the arrow keys. |
| [Wide](docs/wide.jpg) | Compare the cyan path already flown with the dashed amber continuation computed from this same run. |

Open [Flight trace](docs/trace.jpg) to inspect vertical speed, thrust, tilt or fuel. Click the chart to seek, or focus the timeline and use the arrow keys to step through samples. **Jump to outcome** shows all [landing checks](docs/touchdown.jpg). Close the checks to inspect the final position. At contact the engine cuts out and the panel retains the last command.

## Try a two-minute demo

1. Press **Play**. The trained booster lands 9 cm from the centre of the pad. Choose **Starter**, **Wide** and **Jump to outcome**. The [same approach fails](docs/starter.jpg) 17.2 m left of centre. Check the tilt trace and the five landing limits.
2. Open [Training](docs/training.jpg). The path plot shows the first 48 flights from the selected test set. The table covers all 200. Move the generation slider and select **Fly checkpoint**. For a harder case, switch to **Low fuel** or change the initial angle, velocity and gust strength in **Edit start**.
3. In Training, leave the seed at 7813, set the penalty per kg to 0.02 and train 6,144 flights. Compare **My controller** with **Fuel saver** under **Stress**. Both started with the same trained weights. Increasing the fuel penalty to 0.25 saved 65 kg per attempt on average and cost five successful landings in 200 trials. See the [comparison](docs/comparison.jpg) and [experiment details](MODEL.md).

The worker runs entirely in the browser. Reloading clears custom settings and the latest fine-tune. **Export CSV** saves the current flight, including all samples before and after the playhead. The [phone layout](docs/mobile.jpg) puts instruments below the replay.

## Reproduce

Use Node 24 for the offline checks. Run `node --test` in this directory. To deliberately reproduce the saved policy checkpoints run `node train.mjs` and rerun the tests. No external data is needed. All flights are simulated. This is a teaching model with invented vehicle parameters. It is unsuitable for flight operations.

See [interface and architecture](DESIGN.md), [physics and learning method](MODEL.md) and [research references](REFERENCES.md).
