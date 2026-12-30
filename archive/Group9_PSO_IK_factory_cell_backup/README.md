# Group 9 – PSO Inverse Kinematics for a 3-DOF Pick-and-Place Arm

KKMM4843 Artificial Intelligence in Manufacturing, Semester I 2026/2027.

Particle Swarm Optimisation (PSO) finds the joint angles (θ1 base, θ2 shoulder,
θ3 elbow) that place the gripper at a target point (x, y, z). Position only;
orientation is out of scope.

## Folder layout

```
Group9_PSO_IK/
├── main.py                 run all experiments (Objective i and ii)
├── requirements.txt
├── vscode-config/          VS Code settings; rename to .vscode (optional)
├── pso_ik/
│   ├── config.py           arm dimensions, joint limits, PSO parameters  <- edit here
│   ├── kinematics.py       DH forward kinematics, joint-limit penalty P(θ)
│   ├── pso.py              PSO IK solver, Eq. (1) cost and Eq. (2) velocity update
│   ├── trajectory.py       straight-line and circle paths, path tracking
│   ├── cell.py             factory cell: layout, collision check, PSO path planner, cycle time
│   └── analytical.py       closed-form IK, only used to check the PSO answers
├── tests/test_pso_ik.py    quick checks (pytest)
├── results/                summary.json + figures for the report (generated)
└── dashboard/              interactive web dashboard (index.html, app.js, cell.js, data.js)
```

## Setup in VS Code (Windows)

1. Install Python 3.10 or newer from python.org (tick "Add python.exe to PATH").
2. In VS Code: **File > Open Folder** and pick `Group9_PSO_IK`.
3. Install the recommended Python extension when VS Code asks.
4. Open a terminal (**Terminal > New Terminal**) and run:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

If PowerShell blocks `activate`, run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.

## Run

```powershell
python main.py            # about 1 minute (factory cell takes most of it)
python main.py --no-cell  # about 5 seconds
python -m pytest          # run the tests
```

Optional: rename the `vscode-config` folder to `.vscode`. VS Code will then use the
`.venv` Python automatically, show the tests in the Testing panel, and **F5**
will run "Run all experiments (main.py)".

`main.py` prints the results, saves figures in `results/`, and writes
`dashboard/data.js`. Then open `dashboard/index.html` in your browser (double-click
it, or right-click > "Open with Live Server").

Options: `python main.py --targets 500 --seed 7 --no-plots --no-cell`

## Current results (seed 42, 300 random targets)

| Measure | Result | Proposal target |
|---|---|---|
| Mean position error | 0.046 mm | ≤ 1 mm |
| Success rate (error ≤ 1 mm, within joint limits) | 99.7 % | ≥ 95 % |
| Straight-line RMS path error | 0.0078 mm | ≤ 1 mm |
| Circle RMS path error | 0.0077 mm | ≤ 1 mm |

## Factory cell with an obstacle

`pso_ik/cell.py` simulates a real pick-and-place job: parts arrive on a conveyor
(y = −220 mm) and the arm puts them one by one into a 3 × 4 tray (y ≈ +210 mm).
A pillar (a guard post or camera mast, 80 × 80 × 260 mm) stands between the two
stations at x = 290–370 mm.

PSO is used at two levels, both from forward kinematics only:

1. **Obstacle-aware IK.** The IK cost gets a collision penalty:
   f(θ) = ‖p_FK − p_target‖ + λ·P(θ) + 5·C(θ) + μ·‖θ − θ_prev‖.
   C(θ) is how far the arm is inside the 10 mm safety zone around any obstacle
   (links are modelled as 20 mm-radius capsules; the gripper tip may touch the
   conveyor and tray). μ = 20 makes the swarm pick the arm configuration
   nearest the previous pose, so the arm does not flip to "reach back over its
   head" solutions.
2. **PSO path planner.** For every transfer and return move, a second swarm
   (40 particles, 150 iterations) searches for 2 joint-space via points.
   Path cost = motion time (trapezoidal joint profile, 150°/s, 500°/s²)
   + 0.2 × total collision penalty along 14 samples per segment.

Each cycle: descend to pick → grip → lift → transfer (planned) → descend to
place → release → retreat → return (planned). Vertical moves track a straight
line with PSO IK at 8 waypoints.

### Cell results (seed 42)

| Measure | Result |
|---|---|
| Mean cycle time | 3.74 s per part (16.0 parts/min) |
| Collision-free cycles (PSO paths) | 12 / 12, min clearance 10.0 mm |
| Direct "all joints straight to goal" moves | 12 / 12 hit the pillar, up to 57 mm deep |
| Extra time for the detour | about 1 ms per cycle |
| Largest IK error at pick/place points | 0.010 mm |

The detour costs almost no time because the base joint θ1 has the longest
move anyway; PSO lifts the shoulder and folds the elbow during that rotation,
so the arm passes over the pillar without slowing the cycle.

Figures: `results/cell_layout.png`, `results/cell_clearance_cycle_time.png`,
`results/cell_planner_convergence.png`. Change the layout (pillar size, tray
position, speeds) at the top of `pso_ik/cell.py`.

## Method notes

- **Arm model**: standard DH table in `config.py`. Dimensions (d1 = 100,
  a2 = 250, a3 = 200 mm) are placeholders until the group fixes the real arm.
- **Cost (Eq. 1)**: f(θ) = ‖p_FK(θ) − p_target‖ + λ·P(θ), with λ = 1000 and
  P(θ) the total joint-limit violation in radians.
- **PSO (Eq. 2, Table 2)**: 30 particles, up to 100 iterations, inertia weight
  falling linearly from 0.9 to 0.4, c1 = c2 = 1.8, velocity clamped to 20 % of
  each joint range. Stops early once the error is below 0.01 mm.
- **Restarts**: a single run sometimes gets stuck in a local minimum (about
  4 % of targets). If the error is still above 1 mm, the swarm is restarted
  with fresh random particles, up to 2 times. Mention this in the report.
- **Random targets** are made by passing random in-limit joint angles through
  FK, so every target is reachable.
- **Path tracking** warm-starts each waypoint: a third of the swarm starts
  near the previous waypoint's solution, so the arm stays on the same
  elbow branch and moves smoothly (largest joint step about 3° between
  waypoints).
