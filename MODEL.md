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

### Did both controllers land on the same starts?

The five-landing gap hides 69 starts where the outcome changed. Each controller flew the same 200 stress starts. Each start appears in one cell.

| Control (0.02) | Fuel saver landed | Fuel saver failed |
| --- | ---: | ---: |
| Landed | 122 | 37 |
| Failed | 32 | 9 |

An early crash can save fuel. To remove that effect, compare the fuel burned by the two controllers on each of the 122 starts where both landed. Fuel saver used less on all 122, averaging **64.9 kg saved per shared landing**. This comparison excludes the other 78 starts. Subtracting the averages in the last column of the earlier table would mix different sets of flights.

For reliability, the control landed on 37 starts that Fuel saver missed. Fuel saver recovered 32 others. That leaves five fewer landings in 200 attempts for Fuel saver, a drop of 2.5 percentage points for this training seed.

From the repository root with Node 24, run `node --test --test-name-pattern="same-budget comparison" learning.test.mjs`. The test retrains the control, flies both policies from the same starts and prints the four counts and the mean saving.

## Neural braking experiment

The neural policy sees height, vertical speed, deviation from a reference descent, fuel, absolute offset, absolute sideways speed, absolute tilt and a bias. A hidden layer of 12 tanh units feeds four outputs. Every 20 simulation steps the policy picks a braking and terminal speed pair from A through D. The feedback loop controls thrust and steering at each step. The final reward is the existing flight score at a fuel cost of 0.02, divided by 120. Earlier steps receive zero. The discount is 0.98.

- **Proximal policy optimization (PPO)** calculates discounted returns against a learned value baseline. It stores the old action probabilities, normalizes advantages and runs four shuffled passes with a 0.2 clip. A helpful action becomes more likely until the clipped objective stops rewarding further increases.
- **Discrete soft actor-critic (SAC)** learns a categorical policy and two critics. It sums over all four choices using the smaller predicted value and entropy temperature 0.08. This is a discrete adaptation of SAC.
- **Double deep Q-learning (DQN)** explores with a decreasing probability of random actions. The online network selects the next action. A slower target network estimates its value. This separation reduces the incentive to chase an overestimate.

SAC and DQN sample batches of 32 from up to 12,000 transitions. Target weights move 3% toward current weights per update. All networks use Adam. PPO uses only the current batch. Each round adds 64 flights. The 48 validation starts (52734) select by mean unscaled score, including the untrained checkpoint. Inference picks the highest output. Test seeds are 941297 and 721351.

| Training seed | PPO standard / stress | SAC standard / stress | Double DQN standard / stress |
| --- | --- | --- | --- |
| 4182 | 82 / 27 | 66 / 12 | 74 / 25 |
| 7312 | 77 / 29 | 72 / 29 | 79 / 28 |
| 9824 | 67 / 30 | 74 / 26 | 61 / 29 |

Each count is out of 200. Repeated seeds change training and reuse the same test sets. They measure training variability on one benchmark. The learning curve shows validation landings. The paths plot samples 48 test flights. The table uses all 200. Manual replay uses the chosen scenario. These numbers answer different questions.
