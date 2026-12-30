---
name: simulation-code
description: Where the Group 9 PSO IK Python project + dashboard lives, its scope (line/circle + extensions A and C), placeholder arm dims and current results
metadata:
  type: project
  modified: 2026-12-04T06:18:55.917Z
---

Python project `Group9_PSO_IK` at C:\Users\pc\Documents\Group9_PSO_IK on Ming Hui's laptop (LAPTOP-L25I13IL), master copy in /mnt/project-files/Group9_PSO_IK/. No git repo.

Scope decided 4 Dec 2026 by Ming Hui: focus ONLY on circle and straight-line paths; vertical motion / factory cell dropped (backup kept at C:\Users\pc\Documents\Group9_PSO_IK_factory_cell_backup and /mnt/project-files/Group9_PSO_IK_factory_cell_backup). Chose extensions A + C as "industry-real" difficulty:
- A (pso_ik/realtime.py): 5 paths (line, flat circle, 35° tilted circle, edge-of-reach circle, line 60 mm past base); 50 Hz PSO per tick, search box limited by joint speed 150/150/200 °/s and accel 600/600/800 °/s². Max speed within 1 mm: line 650, circles 400, line past base 150 mm/s.
- C (pso_ik/robustness.py): Monte Carlo build errors (link length + encoder offsets) + 0.01° noise; PSO calibration (6 params, 15 measured poses) at ±1 mm/±0.1°: circle RMS 1.55 → 0.10 mm.
- Objectives (seed 42): mean error 0.046 mm, success 99.7%, line/circle RMS 0.008 mm.
- Arm dims are PLACEHOLDERS: d1=100, a2=250, a3=200 mm; limits θ1 ±170°, θ2 0–180°, θ3 ±150°. Edit pso_ik/config.py.
- PSO: 30 particles, 100 iter, w 0.9→0.4, c1=c2=1.8, λ=1000, up to 2 restarts if error > 1 mm.
- main.py ~45 s (--quick ~10 s; don't run --quick on the laptop without restoring full data.js after). Remote tools can't write .vscode, so config ships as vscode-config/.
- Bug fixed: forward_kinematics_batch now applies DH theta offsets (column 0).

**Why:** report and slides should quote these numbers; extensions A and C are beyond the proposal objectives, present them as extensions.
**How to apply:** rerun main.py after any config change and update report numbers. See [[proposal-status]].
