# Simulation contract

A two-dimensional vertical rocket descends in Earth gravity toward a fixed platform. Position x is positive right. Body tilt is measured clockwise from upright. At zero tilt, the feet are 6 m below the centre of mass, 3 m on either side. The pad extends from x = −8 m to +8 m. The main engine is 5 m below the centre of mass. The nozzle can vector thrust up to 8° either side of the body. Two fixed opposing jets at the top assist rotation. The left jet exhausts to the left and pushes right. Tilt and gimbal are independent. A positive gimbal points the thrust to the right, so its exhaust points left.

Training scores full simulated flights. A feedback policy maps the current observation to control commands. Cross-entropy search samples weight vectors, keeps high returns and updates a distribution over weights. Validation selects the checkpoint. Final evaluation uses different starting conditions. The physics, policy features, reward constants and contact margins are teaching assumptions. The model stops at first ground contact without simulating leg compression, bounce or post-contact motion.

## What the 3D view represents

The four illustrated legs project onto two contact positions in the plane of motion. The deck stays level. Changing the camera does not add lateral motion in depth or change the controller. The altitude tape measures clearance beneath the lowest foot. The training path chart plots centre height relative to an upright landing, so a tilted vehicle can touch down above the zero line. Exhaust, reflections and smoke are visual effects. The projected path reuses the remaining simulated samples, including future gusts. It is a replay aid, not a forecast available to the controller.

## How each decision works

Every 0.05 s the controller observes the centre position, velocity, body angle, spin, wind acceleration and remaining fuel. The structure is hand designed. The ten numbers controlling its response are learned from full-flight returns.

| Weights | What they control |
| --- | --- |
| Braking, gain, sink | Choose a desired downward speed from height. Compare it with the actual descent speed to set thrust. |
| Position, velocity, wind | Combine horizontal error, drift and measured wind into a target lean. |
| Turn, damping | Correct the difference between target and actual lean and resist spin. |
| Vector, assist | Divide steering between the main engine gimbal and a side jet. |

For height h above the upright contact position, desired downward speed is √(2 × braking × h + sink²). The throttle accounts for mass and thrust direction. Dry mass is 9,000 kg. The engine produces up to 220 kN. Each side jet produces up to 4 kN with a lever arm of 4 m. Only one side jet fires at a time. If a step would require more fuel than remains, the model scales all thrust commands together.

Forces use newtons and angles use radians. Let T be main thrust, S be left minus right thrust, a be tilt, g be gimbal and m be mass including fuel.

```text
horizontal acceleration = (T sin(a + g) + S cos(a)) / m + wind
vertical acceleration   = (T cos(a + g) - S sin(a)) / m - 9.81
angular acceleration    = (4 S - 5 T sin(g)) / (12.3 m)
fuel use in kg/s        = T / 2550 + |S| / 1200
```

The integrator holds acceleration constant within each step. If clearance crosses zero, a binary search refines the contact time. Both feet must project onto the deck. Absolute speeds must be at most 2.5 m/s vertical and 1.25 m/s lateral. Tilt and spin must stay within 6° and 10°/s at contact. The table reports the first failed check in that order. The replay shows every failed check. A flight can also stop after 25 seconds, beyond ±200 m horizontal position, above 250 m or past 90° tilt.

The CSV records the command for the interval starting at each sample. The last row retains the last applied command. Height refers to the centre, while clearance measures the gap below the lowest point. Wind is a prescribed horizontal acceleration. There is no drag, sensor noise, thrust lag, moving deck, three-dimensional motion or real spacecraft calibration.

## Reward and training

A landing earns 120 points. Timeout, tumbling and leaving the flight area score −160 before deductions. A failed contact earns zero before deductions. The score subtracts the following terms from every outcome.

```text
2 |offset| + 5 |lateral speed| + 3 |vertical speed|
+ |tilt in degrees| + 0.4 |spin in degrees/s|
+ fuel penalty × kg burned + 0.6 × steering effort
```

Effort integrates the sum of side-jet fractions and absolute gimbal in radians over time. On/off rules use four fixed speed limits, with full thrust when descent is too fast. Side jets and the nozzle correct tilt. This controller never trains. The continuous starter uses deliberately weak gains. It demonstrates the initial failure mode and is not an optimized classical baseline.

For each of 32 generations, cross-entropy search samples 32 bounded candidate weight vectors from a diagonal Gaussian. All candidates fly the same 12 new starts in that generation. The best seven by mean score determine the next mean and update the spread. This gives 12,288 training flights, excluding validation. The candidate mean at each generation and the starter fly 48 fixed validation cases (seed 52734). Highest mean validation reward selects the winner. The curve shows the fraction landed, so a flat curve can still hide changes in fuel use or touchdown quality.

## Held-out flights

Each controller flies the same two evaluation sets. Standard (seed 941297) samples horizontal offsets within ±34 m, centre heights 86 to 154 m, lateral speeds within ±4 m/s, descent speeds 14 to 27 m/s, tilt within ±15°, steady wind within ±0.65 m/s², gust amplitudes up to 0.7 m/s² and 720 to 1,000 kg of fuel. Stress (seed 721351) multiplies those offsets by 1.45, lateral speeds by 1.6, descent speeds by 1.22, steady wind by 2, gusts by 1.8 and fuel by 0.83. Each set contains 200 starts. Manual flights have no effect on these results.

| Controller | Standard landed | Stress landed | Standard mean kg | Stress mean kg |
| --- | ---: | ---: | ---: | ---: |
| On/off rules | 34 | 17 | 584 | 590 |
| Starter | 0 | 0 | 351 | 344 |
| Generation 10 | 134 | 68 | 605 | 600 |
| Trained, generation 32 | 200 | 165 | 571 | 572 |
| Fuel saver | 199 | 154 | 470 | 477 |

The primary training seed was 3825. Two independent training repeats with seeds 2795 and 6183 landed 200 and 198 standard flights, then 159 and 157 stress flights respectively. The primary run missed 35 stress landings. Excess tilt accounted for 27, hard contact for seven and sideways drift for one. Perfect results on one standard sample do not guarantee a landing on a new start.

## What happens when fuel costs more?

Both fine-tunes start at the trained controller with the same seed (7813), narrower search spread, 16 generations and 6,144 training flights. Only the reward penalty per kg changes. Each evaluation uses the same stress cases.

| Fuel penalty | Selected generation | Standard landed | Stress landed | Stress kg per attempt | Stress kg per landing, successes only |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.02 | 14 | 200 | 159 | 542.2 | 541.9 |
| 0.25 | 9 | 199 | 154 | 477.3 | 481.3 |

Mean fuel across attempts can reward a crash that ends a flight early. The saving also appears when counting only successful flights, though the successful subsets differ. The higher penalty saved about 12% per stress attempt and reduced success by 2.5 percentage points in this paired experiment. This comparison uses one fine-tuning seed. Use the trained controller when landing reliability is the priority.
