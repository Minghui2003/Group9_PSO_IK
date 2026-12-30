# 3-DOF Robot Tray Loading with PSO and SA

**Group 09** · KKMM4843 AI in Manufacturing, Universiti Kebangsaan Malaysia<br>
WONG MING HUI (A202101)<br>
AHMAD NUR HAIKAL BIN AHMAD MALEKKI (A202944)<br>
ALIA NADHIRA BINTI ROSAFENDI (A203653)

**Lecturers**<br>
PROF. MADYA IR. DR. RIZAUDDIN BIN RAMLI<br>
DR. NURHASYIMAH BINTI ABD AZIZ

## ▶ [Open the live 3D website](https://minghui2003.github.io/Group9_PSO_IK/)

<p align="center"><a href="https://minghui2003.github.io/Group9_PSO_IK/"><img src="docs/img/tray.gif" width="900" alt="Orange arm transferring components from a fixed pickup to a nine-slot tray"></a></p>

[Watch the full tray replay (MP4)](docs/img/tray.mp4) · [Recorded results](results/tray_full.json) · [Proposal](docs/proposal/Group9_PSO_Proposal_names_filled.docx)

The animation redraws the recorded PSO joint angles at **400 mm/s**, seed 0, at 2× speed. The website lets you rotate the workstation and compare both arms on the same clock.

> **Result** — Both methods filled all nine slots at 400 mm/s within 1 mm. PSO reduced the worst tracking error by **84.6%** at that speed. SA took less computation time per step.

## What are we trying to solve?

An electronics workstation feeds components from one pickup point into a 3 × 3 tray. Each slot is a different distance away. Can the arm move faster and still stay on its path?

1. Develop and validate position-only inverse kinematics for a simulated three-joint arm following straight segments to all nine slots.
2. Compare particle swarm optimisation (PSO) and simulated annealing (SA) on placement success, peak tracking error, solver time and tray motion time. Find the fastest tested command that meets the 1 mm limit.

## How the simulation works

```mermaid
flowchart TD
    A["Set arm geometry and check reachability with analytical IK"] --> B["Select speed and seed"]
    B --> C["Plan nine cycles · lift, transfer, lower, release and return"]
    C --> D["Sample the next XYZ target every 20 ms"]
    D --> E["Bound joint angles by position, speed and acceleration"]
    E --> P["PSO · 20 particles share their best solution"]
    E --> S["SA · 20 chains cool independently"]
    P --> F["For each arm, apply its best pose and record XYZ error"]
    S --> F
    F --> G{"Tray motion complete?"}
    G -- No --> D
    G -- Yes --> H{"All speeds and seeds tested?"}
    H -- No --> B
    H -- Yes --> I["Compare tolerances, peak error and solver time"]
    classDef focus fill:#cefa65,color:#101b16,stroke:#cefa65
    classDef cell fill:#12271f,color:#effaf4,stroke:#75bc99
    class A,B,C,D,E,F,G,H cell
    class P,I focus
    style S fill:#ffc090,color:#101b16,stroke:#ffc090
```

**The search.** Each candidate contains base, shoulder and elbow angles. Forward kinematics gives the gripper position. The solver minimises its Euclidean distance from the target in millimetres. Each method gets 20 initial evaluations and 12 rounds of 20 more, or **260 evaluations per waypoint**.

| PSO | SA |
|---|---|
| Each particle remembers its own best pose and follows the swarm's best known pose. | Each chain tests a nearby pose. Early on it can accept a worse pose to explore. |
| The swarm shares information across particles. | As temperature falls, each chain becomes more selective. |

The best pose found is an estimate. Neither search guarantees the global optimum.

**The workstation.** The assumed base height is 100 mm and the links are 250 and 200 mm. Pickup is (260, −100, 80) mm. The nine destinations combine x = 220, 260, 300 with y = 60, 100, 140 at z = 80 mm. The lift is 50 mm. Motion uses a 1,200 mm/s² ramp, so short moves can finish below the commanded speed.

## Which method stayed closer?

Each row covers 30 matched seeds per method. Peak error is the largest recorded distance across the complete paths. A passing tray meets the tracking limit and all nine endpoint checks.

| Command | Motion per tray | PSO peak | SA peak | PSO mean solve | SA mean solve | Trays passed at 1 mm (PSO / SA) |
|---|---:|---:|---:|---:|---:|---:|
| 100 mm/s | 59.80 s | 0.1006 mm | 0.5086 mm | 0.4134 ms | 0.4156 ms | 30 / 30 |
| 200 mm/s | 36.60 s | 0.1324 mm | 0.5879 mm | 0.4072 ms | 0.4129 ms | 30 / 30 |
| 400 mm/s | 30.48 s | 0.1098 mm | 0.7153 mm | 0.6823 ms | 0.4174 ms | 30 / 30 |

**180 trays, 1,620 successful placements.** Both methods qualified at the fastest tested command. The motion schedule includes returns and excludes handling delays. Solver timing depends on the computer.

### What if the tolerance tightens?

Rechecking the same 400 mm/s runs gives a clearer reason to choose PSO.

| Tracking limit | PSO full trays | SA full trays |
|---|---:|---:|
| 1.00 mm | 30/30 | 30/30 |
| 0.50 mm | 30/30 | 22/30 |
| 0.20 mm | 30/30 | 0/30 |

**Recommendation** — Choose PSO for tighter tracking in this simulation. Before using the result on a real line, measure gripping delays and check motor response under load. The model covers XYZ position only. Tool orientation, collisions and hardware accuracy remain untested.

## Run the project

Open [dashboard/index.html](dashboard/index.html) from a downloaded copy for offline playback. Keep the dashboard folder together. To reproduce the simulation, run these commands from the repository root.

```bash
python -m pip install -r requirements.txt
python -m pytest
python main.py --quick
python main.py
python export_tray.py
```

```mermaid
flowchart LR
    A["Install and test"] --> B["Quick check · seed 0"]
    B --> C["Full run · seeds 0–29"]
    C --> D["pair_tray_full.json"]
    D --> E["export_tray.py"]
    E --> F["dashboard/tray.js"]
    F --> G["Open dashboard/index.html"]
    style C fill:#12271f,color:#effaf4,stroke:#75bc99
    style G fill:#cefa65,color:#101b16,stroke:#cefa65
```

The quick check writes a separate preview. The exporter verifies six seed-0 replays and uses the full pair file when available. Otherwise it reads the bundled [original experiment](results/tray_full.json), which also contains supplementary ACOR runs excluded from the comparison.

[Experiment driver](main.py) · [Solver code](pso_ik/tray_solvers.py) · [Replay exporter](export_tray.py) · [Tests](tests/)

