# 3-DOF Robot Tray Loading with PSO and SA

**Group 09**<br>
WONG MING HUI (A202101)<br>
AHMAD NUR HAIKAL BIN AHMAD MALEKKI (A202944)<br>
ALIA NADHIRA BINTI ROSAFENDI (A203653)<br>
KKMM4843 AI in Manufacturing, Universiti Kebangsaan Malaysia

**Lecturers**<br>
PROF. MADYA IR. DR. RIZAUDDIN BIN RAMLI<br>
DR. NURHASYIMAH BINTI ABD AZIZ

## ▶ [Open the live 3D website](https://minghui2003.github.io/Group9_PSO_IK/)

<p align="center"><a href="https://minghui2003.github.io/Group9_PSO_IK/"><img src="docs/img/site_race.gif" width="900" alt="PSO and SA loading the same nine-slot tray side by side at 400 mm/s, played at four times speed. The PSO error trace stays lower. Click to open the website."></a></p>

Click the picture or the link. It opens in the browser on a laptop or a phone, with nothing to install. Press **Play all** at the top to play the whole project by itself.

A three-joint robot arm picks electronic components from one pickup point and loads a **3 × 3 tray**. Every 20 ms it must find the three joint angles that keep the gripper on its path. This project solves that with **Particle Swarm Optimisation (PSO)** and compares it with **Simulated Annealing (SA)** at three speeds.

> **Result:** both methods filled all nine slots within 1 mm at every speed. At 400 mm/s the worst PSO error was **0.110 mm** against 0.715 mm for SA, which is **84.6 % lower**. PSO took longer to solve at that speed, but both stayed far below the 20 ms limit.

| At 400 mm/s, 30 runs each | Worst error (mm) | Margin to 1 mm (mm) | Mean solve (ms) | Trays within 1 mm | Trays within 0.2 mm |
|---|---:|---:|---:|---:|---:|
| 👑 **PSO** | **0.110** | **0.890** | 0.682 | **30 / 30** | **30 / 30** |
| SA | 0.715 | 0.285 | **0.417** | **30 / 30** | 0 / 30 |

**Quick links:** [Live website](https://minghui2003.github.io/Group9_PSO_IK/) | [Python code](main.py) | [Solvers](pso_ik/tray_solvers.py) | [All recorded runs](results/tray_full.json) | [Proposal](docs/proposal/Group9_PSO_Proposal_names_filled.docx)

## What the website shows

| The robot workstation | How the swarm searches |
|---|---|
| [![Orange robot arm loading the tray, with playback controls and the live position error](docs/img/site_arm.jpg)](https://minghui2003.github.io/Group9_PSO_IK/dashboard/index.html#workstation) | [![Twenty particles closing in on one gripper target in 3D](docs/img/site_swarm.jpg)](https://minghui2003.github.io/Group9_PSO_IK/dashboard/index.html#swarm) |
| **PSO and SA side by side** | **What if the limit is tighter?** |
| [![Both arms at the same moment, each with its error trace](docs/img/site_compare.jpg)](https://minghui2003.github.io/Group9_PSO_IK/dashboard/index.html#compare) | [![At a 0.50 mm limit PSO passes 30 of 30 trays and SA passes 22 of 30](docs/img/site_limit.jpg)](https://minghui2003.github.io/Group9_PSO_IK/dashboard/index.html#decision) |

- Drag the workstation to rotate it, and choose the slot and speed to replay.
- Follow one particle, or all 20, as the swarm closes in on a target.
- Both arms run on the same clock, and can be paused, slowed down or sped up.
- The results section has the error chart, the full table and a download of all 180 runs.

---

## 1. Problem

An electronics workstation feeds components from one point into nine slots, each at a different distance. Can the arm move faster and still stay on its path?

**Objectives**

1. Develop and validate position-only inverse kinematics for a simulated three-joint arm that follows straight segments to all nine slots.
2. Compare PSO and SA on placement success, peak tracking error, solver time and tray motion time, and find the fastest tested speed that meets the 1 mm limit.

| Input | Value |
|---|---|
| Arm (assumed) | base height 100 mm, links 250 mm and 200 mm |
| Joints | base θ₁, shoulder θ₂, elbow θ₃ |
| Pickup point | (260, −100, 80) mm |
| Nine slots | x = 220, 260, 300 mm and y = 60, 100, 140 mm, at z = 80 mm |
| Path for each slot | lift 50 mm, transfer, lower, release, then return the same way |
| Commanded speeds | 100, 200 and 400 mm/s, with a 1200 mm/s² ramp |
| Control step | 20 ms (50 Hz) |
| Limit | error ≤ 1 mm along the whole path and at all nine slots |
| Budget | 260 poses per step, seeds 0–29, 30 runs per method and speed |

```
error   = distance between gripper (x, y, z) and target (x, y, z)      (mm)
gripper = forward kinematics of (θ₁, θ₂, θ₃)
budget  = 20 starting poses + 12 rounds × 20 poses = 260 poses per step
```

## 2. Methodology

<p align="center"><img src="docs/img/method_overview.png" width="900" alt="Ten steps in three stages. Plan: arm model, reach check, path. Search every 20 ms: next target, allowed angles, PSO or SA with 260 tries, move. Judge: repeat 30 seeds at three speeds, pass or fail at 1 mm, pick the best."></p>

### 2.1 What the AI has to solve

The path gives a gripper position. The motors need three joint angles. Finding the angles from the position is called **inverse kinematics**.

| Part of the problem | In this project |
|---|---|
| **What the AI chooses** | Three joint angles θ = (θ₁, θ₂, θ₃) |
| **What it minimises** | The distance in mm between the gripper and the target |
| **What it must respect** | Joint limits, motor speed and motor acceleration |
| **When it runs** | Once every 20 ms, for every point on the path |

The gripper position comes from the Denavit-Hartenberg arm model with $d_1 = 100$, $a_2 = 250$ and $a_3 = 200$ mm:

$$r = a_2\cos\theta_2 + a_3\cos(\theta_2+\theta_3)$$

$$x = r\cos\theta_1 \qquad y = r\sin\theta_1 \qquad z = d_1 + a_2\sin\theta_2 + a_3\sin(\theta_2+\theta_3)$$

The score of a pose, also called the objective function, is the straight-line distance to the target. Smaller is better:

$$f(\theta) = \sqrt{(x-x_t)^2 + (y-y_t)^2 + (z-z_t)^2}$$

### 2.2 Which angles the AI may try

A real motor cannot jump to any angle. Before each search, the code works out what every joint can reach in the next 20 ms, and the AI only searches inside that range.

| Limit | Base θ₁ | Shoulder θ₂ | Elbow θ₃ |
|---|---:|---:|---:|
| Joint range | −170° to 170° | 0° to 180° | −150° to 150° |
| Maximum speed | 150 °/s | 150 °/s | 200 °/s |
| Maximum acceleration | 600 °/s² | 600 °/s² | 800 °/s² |
| Search range around the predicted angle | ± 0.24° | ± 0.24° | ± 0.32° |

The search range is acceleration × (0.02 s)². It becomes smaller when a joint is close to its speed or angle limit. This keeps the motion within the motor limits and makes the search space small enough for 260 tries.

### 2.3 How PSO and SA search

<p align="center"><img src="docs/img/method_search.png" width="900" alt="One search step by step. PSO: remember, set the speed, move, slow down. SA: remember, try a nearby pose, accept or reject, cool down. Both repeat for 12 rounds."></p>

**PSO** updates every particle with these equations, where $p$ is the particle's own best pose, $g$ is the swarm's best pose, and $r_1$, $r_2$ are new random numbers from 0 to 1:

$$v \leftarrow w v + c_1 r_1 (p-\theta) + c_2 r_2 (g-\theta) \qquad \theta \leftarrow \theta + v$$

**SA** accepts a pose that is worse by $\Delta f$ with this probability, where $T$ is the temperature:

$$P = e^{-\Delta f / T}$$

Both methods start from the same 20 poses and use the same **260 tries**: 20 starting poses + 12 rounds × 20. The answer is the best pose found, which is not guaranteed to be the global optimum.

<p align="center"><img src="docs/img/site_convergence.jpg" width="900" alt="Best position error over 12 PSO rounds for 30 runs, with the median falling to 0.024 mm"></p>

This is the first 20 ms of the lift. The median PSO error falls to 0.024 mm after 12 rounds.

### 2.4 How the parameters were chosen

The values are **starting choices** from the proposal or by the group, with no recorded tuning before the main runs. We tested them afterwards in section 2.5.

| Parameter | Value | Where it comes from |
|---|---|---|
| **PSO** inertia w | 0.9 → 0.4 | First project proposal. The same range is used by Shi and Eberhart (1999). A high value explores and a low value refines. |
| **PSO** c₁ and c₂ | 1.5 and 1.5 | Low end of the 1.5 to 2.0 range in the first proposal. Equal values give both pulls the same weight. |
| **SA** start temperature | spread (standard deviation) of the 20 starting errors | Group choice. It adjusts itself to the size of the errors at each step. |
| **SA** cooling | × 0.7 each round | Group choice. After 12 rounds, about 1 % of the start temperature is left. |
| **SA** first step size | 0.25 of the search range | Group choice. |
| **SA** step multiplier | × 0.8 each round | Group choice. After 12 rounds, about 7 % of the first step is left. |
| **Both** population and rounds | 20 × 12 | Group choice. It is the same for both so that each gets 260 tries. |
| Control step | 20 ms (50 Hz) | Test condition in the proposal. The solver must finish within this time. |
| Error limit | 1 mm | Simulation tolerance in the proposal. |
| Speeds and seeds | 100, 200, 400 mm/s and 30 seeds | Test conditions in the proposal. |
| Arm size and motor limits | see 2.1 and 2.2 | Assumed values, not taken from a real robot. |

### 2.5 Are these the best parameters?

**Test 1: change one setting at a time.** The other settings stay the same, and every option still gets no more than 260 tries. Each bar is 30 trays, using different seeds from the main results.

<p align="center"><img src="docs/img/method_parameters.png" width="900" alt="Average peak error for five values of each PSO and SA setting. The project settings are in the middle range and are not the lowest in any panel."></p>

- **PSO** works better with fewer particles and more rounds, and with a lower inertia. The search range is already small, so refining matters more than exploring.
- **SA** works better with a lower start temperature and with steps that shrink more slowly.
- Our settings work, but **they are not the best ones** for either method.

**Test 2: tune both methods fairly.** Each method got the same tuning effort: 40 random settings, tested on 5 trays each. The best one from each was then run on 30 new trays, next to our settings and a plain random search with 260 tries.

| At 400 mm/s, 30 new trays | Average peak error (mm) | Worst error (mm) | Trays within 0.5 mm | Trays within 0.2 mm |
|---|---:|---:|---:|---:|
| 👑 **PSO, tuned** | **0.021** | **0.061** | **30 / 30** | **30 / 30** |
| PSO, our settings | 0.093 | 0.129 | **30 / 30** | **30 / 30** |
| SA, tuned | 0.216 | 0.252 | **30 / 30** | 7 / 30 |
| Random search | 0.440 | 0.508 | 29 / 30 | 0 / 30 |
| SA, our settings | 0.479 | 0.764 | 23 / 30 | 0 / 30 |

- **PSO wins with or without tuning.** Even our untuned PSO beats the tuned SA.
- **Our SA settings are weak.** They do slightly worse than random search, so the gap in section 3 is partly due to the SA settings. The tuned comparison is the fairer one.
- The main results in section 3 use our original settings, not the tuned ones.

| Tuned settings | Population × rounds | Other settings |
|---|---|---|
| PSO | 10 × 25 | w 0.575 → 0.494, c₁ = 1.55, c₂ = 1.54 |
| SA | 10 × 25 | first step 0.30, step × 0.948, start temperature 0.061 × spread, cooling × 0.632 |

### 2.6 How the best method is decided

The rules are applied in this order:

1. **Pass or fail.** All nine slots and the whole path must stay within 1 mm in all 30 runs.
2. **Fastest speed.** The method that passes at the higher speed is better.
3. **Worst error.** If both pass at the same speed, the smaller worst error wins, because it leaves more margin before a part is misplaced.
4. **Solver time.** The solver must finish within 20 ms. After that, faster is a bonus.

| Rule | PSO | SA | Better |
|---|---:|---:|---|
| 1. Trays passed | 90 / 90 | 90 / 90 | Tie |
| 2. Fastest speed passed | 400 mm/s | 400 mm/s | Tie |
| 3. Worst error at 400 mm/s | **0.110 mm** | 0.715 mm | **PSO** |
| 4. Mean solve time at 400 mm/s | 0.682 ms | **0.417 ms** | SA, but both are far below 20 ms |

**PSO is chosen** because of rule 3.

## 3. Results

### Worst tracking error

<p align="center"><img src="docs/img/site_results.jpg" width="900" alt="Worst error at 100, 200 and 400 mm/s. PSO 0.101, 0.132 and 0.110 mm. SA 0.509, 0.588 and 0.715 mm."></p>

| Speed (mm/s) | PSO worst (mm) | SA worst (mm) | PSO lower by | PSO solve (ms) | SA solve (ms) | Motion per tray (s) |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | **0.1006** | 0.5086 | 80.2 % | 0.4134 | 0.4156 | 59.80 |
| 200 | **0.1324** | 0.5879 | 77.5 % | 0.4072 | 0.4129 | 36.60 |
| 400 | **0.1098** | 0.7153 | **84.6 %** | 0.6823 | **0.4174** | **30.48** |

Each row covers 30 runs per method. All **180 trays** passed the 1 mm limit, which is **1,620 placements**. Motion time is the same for both methods because they follow the same path. It includes the returns but not gripping delays.

### If the limit is tighter

The same 400 mm/s runs, checked again with a smaller limit:

| Tracking limit | PSO trays passed | SA trays passed |
|---|---:|---:|
| 1.00 mm | 30 / 30 | 30 / 30 |
| 0.50 mm | **30 / 30** | 22 / 30 |
| 0.20 mm | **30 / 30** | 0 / 30 |

**Comments**
- **PSO** kept a much larger safety margin at every speed, so it is our choice when the tray needs tighter tracking.
- **SA** also meets the 1 mm limit, and it solved faster at 400 mm/s. Better SA settings reduce its error, but PSO still wins (section 2.5).
- **Speed:** 400 mm/s was the fastest speed tested, and both methods passed it. Short moves finish before reaching full speed.

## 4. Limits of this study

- The arm size and motor limits are assumed, and nothing was tested on real hardware.
- The model covers the (x, y, z) position only. Tool orientation and collisions are not included.
- Before real use, measure the gripping delay and check how the motors respond under load.

## 5. How to run

To see the website offline, download the repository and open [`dashboard/index.html`](dashboard/index.html). To run the simulation:

```bash
python -m pip install -r requirements.txt
python -m pytest            # check the model and solvers
python main.py --quick      # quick preview, seed 0 only
python main.py              # full comparison, 30 seeds, 180 trays
python export_tray.py       # check the replays and update the website data
python parameter_study.py   # optional: test other PSO and SA settings
```

Solver times depend on the computer. Errors are fixed by the seeds. The full run saves `results/pair_tray_full.json`. If that file is missing, the exporter uses the recorded [`results/tray_full.json`](results/tray_full.json), which also holds extra ACOR (continuous ant colony) runs that are not part of this comparison.

## 6. Repository layout

```
main.py                  tray path, PSO and SA comparison, saves the results
export_tray.py           checks the recorded runs and builds the website data
parameter_study.py       tests other PSO and SA settings (section 2.5)
pso_ik/                  arm model, joint limits, inverse kinematics and solvers
pso_ik/tray_solvers.py   the PSO and SA used in this comparison
tests/                   checks for the arm model, paths and solvers
results/                 recorded runs
dashboard/               the live 3D website (three.js)
docs/img/                pictures and clips used in this README
docs/figures/            source of the method diagrams
docs/proposal/           project proposal
```

## References

- Kennedy, J., & Eberhart, R. (1995). Particle swarm optimization. *Proceedings of ICNN'95*, 4, 1942–1948.
- Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. *Science*, 220(4598), 671–680.
- Shi, Y., & Eberhart, R. C. (1999). Empirical study of particle swarm optimization. *Proceedings of the 1999 Congress on Evolutionary Computation*, 3, 1945–1950.
- KKMM4843 AI in Manufacturing course materials, UKM.
- three.js (MIT licence) and the Barlow font (SIL Open Font License) for the 3D website.
