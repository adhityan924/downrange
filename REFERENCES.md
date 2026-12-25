# Further reading and credits

- [Lunar Lander RL studio](https://github.com/suryanshxharma/lunar-lander) inspired replaying early and late policies and testing how reward choices change behavior.
- [Gymnasium LunarLander](https://gymnasium.farama.org/environments/box2d/lunar_lander/) has main and side engines, contact state and fuel penalties. [Stable-Baselines3](https://github.com/DLR-RM/stable-baselines3) is an alternative framework for training neural policies.
- [Rocket recycling](https://github.com/jiupinjia/rocket-recycling) and [RLRocketGym](https://github.com/riveSunder/RLRocketGym) illustrate rocket-shaped bodies and reusable booster landing tasks.
- [The Cross Entropy Method for Fast Policy Search](https://cdn.aaai.org/ICML/2003/ICML03-068.pdf) describes reward-based policy search. Downrange uses an original implementation of this approach with a small structured controller. This keeps training reproducible on a laptop under the local dependency constraints. It uses neither PPO nor a pretrained neural network.

The flight code, model parameters, scene and UI are original. The project has no NASA or SpaceX affiliation and contains no proprietary flight data. The WebGL renderer reuses the locally bundled Three.js r160 module under its [MIT license](web/assets/three.LICENSE.txt). The typeface is [Geist](web/assets/geist.LICENSE.txt).
