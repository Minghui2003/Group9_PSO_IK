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

**Quick links:** [Live website](https://minghui2003.github.io/Group9_PSO_IK/) | [Python code](main.py) | [Solvers](pso_ik/tray_solvers.py) | [All recorded runs](results/tray_full.json) | [Tray video (MP4)](docs/img/tray.mp4) | [Proposal](docs/proposal/Group9_PSO_Proposal_names_filled.docx)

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

## 2. Method

```mermaid
flowchart LR
    A["Plan the path<br/>for nine slots"] --> B["Next target<br/>every 20 ms"]
    B --> C["Angles the motors<br/>can reach in time"]
    C --> P["<b>PSO</b><br/>20 particles share<br/>their best pose"]
    C --> S["<b>SA</b><br/>20 chains cool<br/>on their own"]
    P --> F["Move the arm and<br/>record the error"]
    S --> F
    F -->|"until the tray is full"| B
    classDef step fill:#12271f,color:#effaf4,stroke:#75bc99
    classDef pso fill:#cefa65,color:#101b16,stroke:#cefa65
    classDef sa fill:#ffc090,color:#101b16,stroke:#ffc090
    class A,B,C,F step
    class P pso
    class S sa
```

Each method controls its own arm. Both get the same path, motor limits, starting poses and number of tries.

| | PSO | SA |
|---|---|---|
| **Idea** | A swarm that shares information | Separate searches that slowly settle |
| **Each round** | Each particle moves towards its own best pose and the swarm's best pose | Each chain tries a nearby pose and sometimes accepts a worse one |
| **Over 12 rounds** | Inertia falls from 0.9 to 0.4 | Temperature × 0.7 and step size × 0.8 each round |

Both return the best pose found, which is not guaranteed to be the global optimum.

<p align="center"><img src="docs/img/site_convergence.jpg" width="900" alt="Best position error over 12 PSO rounds for 30 runs, with the median falling to 0.024 mm"></p>

This is the first 20 ms of the lift. The median PSO error falls to 0.024 mm after 12 rounds.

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
- **SA** also meets the 1 mm limit, and it solved faster at 400 mm/s.
- **Speed:** 400 mm/s was the fastest speed tested, and both methods passed it. Short moves finish before reaching full speed.

## 4. Watch one full tray

<p align="center"><img src="docs/img/tray.gif" width="900" alt="Orange arm moving components from the pickup point to all nine slots"></p>

The arm redraws the recorded PSO joint angles at 400 mm/s, seed 0, played at 2× speed. [Watch the MP4](docs/img/tray.mp4).

## 5. Limits of this study

- The arm size and motor limits are assumed, and nothing was tested on real hardware.
- The model covers the (x, y, z) position only. Tool orientation and collisions are not included.
- Before real use, measure the gripping delay and check how the motors respond under load.

## 6. How to run

To see the website offline, download the repository and open [`dashboard/index.html`](dashboard/index.html). To run the simulation:

```bash
python -m pip install -r requirements.txt
python -m pytest            # check the model and solvers
python main.py --quick      # quick preview, seed 0 only
python main.py              # full comparison, 30 seeds, 180 trays
python export_tray.py       # check the replays and update the website data
```

Solver times depend on the computer. Errors are fixed by the seeds. The full run saves `results/pair_tray_full.json`. If that file is missing, the exporter uses the recorded [`results/tray_full.json`](results/tray_full.json), which also holds extra ACOR (continuous ant colony) runs that are not part of this comparison.

## 7. Repository layout

```
main.py                  tray path, PSO and SA comparison, saves the results
export_tray.py           checks the recorded runs and builds the website data
pso_ik/                  arm model, joint limits, inverse kinematics and solvers
pso_ik/tray_solvers.py   the PSO and SA used in this comparison
tests/                   checks for the arm model, paths and solvers
results/                 recorded runs
dashboard/               the live 3D website (three.js)
docs/img/                pictures and clips used in this README
docs/proposal/           project proposal
```

## References

- Kennedy, J., & Eberhart, R. (1995). Particle swarm optimization. *Proceedings of ICNN'95*, 4, 1942–1948.
- Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. *Science*, 220(4598), 671–680.
- KKMM4843 AI in Manufacturing course materials, UKM.
- three.js (MIT licence) and the Barlow font (SIL Open Font License) for the 3D website.
