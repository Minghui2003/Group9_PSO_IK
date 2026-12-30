# Group 9 – PSO Inverse Kinematics for a 3-DOF Pick-and-Place Arm

KKMM4843 Artificial Intelligence in Manufacturing, Semester I 2026/2027.

Particle Swarm Optimisation (PSO) finds the joint angles (θ1 base, θ2 shoulder,
θ3 elbow) that place the gripper at a target point (x, y, z). Position only;
orientation is out of scope. The project focuses on **straight-line and circular
paths**, made harder in two industrial ways:

- **Extension A – real-time tracking with motor limits.** Every joint has a
  maximum speed and acceleration, and the controller must solve IK at 50 Hz.
  How fast can each path be followed within 1 mm?
- **Extension C – build errors and calibration.** A real arm is never exactly
  the drawing. How much does the path drift, and can PSO calibrate it back?

## Folder layout

```
Group9_PSO_IK/
├── main.py                 runs everything (Objective i, ii, Extension A, C)
├── requirements.txt
├── vscode-config/          VS Code settings; rename to .vscode (optional)
├── pso_ik/
│   ├── config.py           arm size, joint limits, motor limits, PSO settings  <- edit here
│   ├── kinematics.py       DH forward kinematics, joint-limit penalty P(θ)
│   ├── pso.py              PSO IK solver, Eq. (1) cost and Eq. (2) velocity update
│   ├── trajectory.py       the 5 test paths (lines and circles), basic tracking
│   ├── realtime.py         Extension A: 50 Hz tracking under speed/acceleration limits
│   ├── robustness.py       Extension C: build errors, noise, PSO calibration
│   └── analytical.py       closed-form IK, only used to check the PSO answers
├── tests/test_pso_ik.py    11 checks (pytest)
├── results/                summary.json + figures for the report (generated)
└── dashboard/              interactive web dashboard (index.html, app.js, data.js)
```

## Setup in VS Code (Windows)

1. Install Python 3.10 or newer from python.org (tick "Add python.exe to PATH").
2. In VS Code: **File > Open Folder** and pick `Group9_PSO_IK`.
3. Open a terminal (**Terminal > New Terminal**) and run:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

If PowerShell blocks `activate`, run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.

## Run

```powershell
python main.py            # everything, about 1 minute
python main.py --quick    # fewer speeds and arms, about 15 s
python -m pytest          # run the tests
```

Then open `dashboard/index.html` in your browser (double-click it).

Optional: rename `vscode-config` to `.vscode` so VS Code uses the `.venv`
Python automatically and **F5** runs `main.py`.

## The five test paths

| Path | Why it is there |
|---|---|
| Straight line | Objective (ii) – (300,−150,150) → (250,200,50) mm |
| Flat circle | Objective (ii) – centre (300,0,150), radius 80 mm |
| Tilted circle (35°) | gluing / deburring around a sloped part: all three joints work together |
| Edge-of-reach circle | radius 100 mm, far side at 96 % of the arm's reach: hard IK region |
| Line past the base | passes 60 mm from the base axis: the base has to spin very fast |

## Results (seed 42)

**Objectives (proposal)**

| Measure | Result | Target |
|---|---|---|
| Mean position error, 300 random targets | 0.046 mm | ≤ 1 mm |
| Success rate | 99.7 % | ≥ 95 % |
| Straight line RMS path error | 0.008 mm | ≤ 1 mm |
| Flat circle RMS path error | 0.008 mm | ≤ 1 mm |

**Extension A – fastest speed that keeps the max error within 1 mm**

| Path | Max speed |
|---|---|
| Straight line | 650 mm/s |
| Flat circle | 400 mm/s |
| Tilted circle (35°) | 400 mm/s |
| Edge-of-reach circle | 400 mm/s |
| Line past the base | 150 mm/s |

Above these speeds a joint saturates (usually the base θ1 or the elbow θ3) and
the arm falls behind the path; the error jumps from 0.01 mm to tens of mm.
The line past the base is ~4× slower than a normal line even though it is
straight: close to the base axis a small sideways move needs a large base
rotation (θ1 speed ≈ v / distance from the axis).

**Extension C – build errors** (Monte Carlo, 200 arms per level, encoder noise 0.01°)

| Build error (1σ) link / offset | Circle RMS, mean | Worst 5 % | Arms within 0.5 mm |
|---|---|---|---|
| 0 / 0° | 0.09 mm | 0.09 mm | 100 % |
| ±0.25 mm / ±0.025° | 0.46 mm | 0.78 mm | 62 % |
| ±0.5 mm / ±0.05° | 0.84 mm | 1.50 mm | 17 % |
| ±1 mm / ±0.1° | 1.69 mm | 3.09 mm | 5 % |
| ±2 mm / ±0.2° | 3.45 mm | 6.46 mm | 1 % |

**PSO calibration** (±1 mm / ±0.1° arms, 20 arms, 15 measured poses each,
measuring noise 0.05 mm): circle RMS **1.55 mm → 0.10 mm**, line RMS
**1.51 mm → 0.09 mm**. A second PSO with 6 unknowns (Δd1, Δa2, Δa3 and three
encoder offsets) finds the real arm's parameters from the measured points, and
the path is re-planned with the calibrated model.

Figures in `results/`: `convergence.png`, `error_histogram.png`,
`path_tracking.png`, `paths_3d.png`, `speed_limits.png`, `joint_speeds.png`,
`robustness_calibration.png`.

## Method notes

- **Arm model**: standard DH table in `config.py`. Dimensions (d1 = 100,
  a2 = 250, a3 = 200 mm) are placeholders until the group fixes the real arm.
- **Cost (Eq. 1)**: f(θ) = ‖p_FK(θ) − p_target‖ + λ·P(θ), with λ = 1000 and
  P(θ) the total joint-limit violation in radians.
- **PSO (Eq. 2, Table 2)**: 30 particles, up to 100 iterations, inertia weight
  falling linearly 0.9 → 0.4, c1 = c2 = 1.8, velocity clamped to 20 % of each
  joint range, early stop below 0.01 mm. If a run ends above 1 mm (about 4 %
  of targets) the swarm restarts, up to 2 times.
- **Real-time tracking (A)**: the path is timed with a trapezoidal speed
  profile (3000 mm/s² ramp) and sampled at 50 Hz. At each tick the PSO may only
  search the box of angles each motor can reach in 0.02 s given its current
  speed, its max speed (150/150/200 °/s) and max acceleration (600/600/800 °/s²);
  particles are clipped to that box, a third start near the predicted angle,
  and 60 iterations are allowed (a fixed time budget per tick).
- **Build errors (C)**: a "real" arm = nominal DH + random link-length errors
  (Δd1, Δa2, Δa3) + encoder zero offsets on all three joints; every reading
  also gets 0.01° noise. The controller plans with the nominal model; the
  error is measured on the real arm.
- **Calibration (C)**: 15 random poses are "measured" (e.g. laser tracker,
  0.05 mm noise); PSO (40 particles, 200 iterations) minimises the RMS
  difference between the model's FK and the measurements over the 6 unknowns,
  within ±5 mm and ±1°.
- **Validation**: `analytical.py` gives the exact closed-form solutions; tests
  check that the PSO answer matches one of them and that every path point is
  reachable.
