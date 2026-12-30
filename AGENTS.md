# Group 9: PSO inverse kinematics for a 3-DOF arm

UKM course KKMM4843 (AI in Manufacturing) group project. Particle Swarm Optimisation (PSO) finds the joint angles θ1 (base), θ2 (shoulder), θ3 (elbow) that place the gripper at a point (x, y, z). `README.md` has the code layout, method and results.

## Deadlines and state (as of 30 Dec 2026)

- **4 Jan 2027, 1–3 pm:** presentation, 10 min + 5 min Q&A. Every member must present. Slides are not started.
- **11 Jan 2027:** report, at least 15 pages, submitted in UKMFolio. Sections: Introduction, Literature Review, AI method used, Simulation examples, Conclusion, References; source code may go in an appendix. Not started.
- **Done:** proposal, simulation, dashboard.

## Decisions by Ming Hui (4 Dec 2026)

These override `docs/context/project-instructions-original.md`, which was written for the proposal stage.

- Two objectives: (i) PSO IK solver with mean error ≤ 1 mm and success ≥ 95 %; (ii) straight-line and circular path tracking with RMS error ≤ 1 mm, shown in the dashboard.
- The Jacobian/Newton benchmark is dropped as too difficult.
- Paths are lines and circles only. The factory cell and vertical motion were removed; the old version is in `archive/`.
- Two additions, which go beyond the proposal and are presented as extensions: A, joint speed and acceleration limits at 50 Hz (`pso_ik/realtime.py`); C, build errors with PSO calibration (`pso_ik/robustness.py`).
- The proposal needs no change to match the code.

## Working rules

- Scope claims to position (x, y, z); orientation and 6-DOF are out of scope.
- Follow `docs/brief/KKMM4843_group_project_instructions.pdf` for anything submitted. The proposal uses Gaya UKM format (Times New Roman 12, 1.5 spacing, author-date citations).
- Quote numbers from `results/summary.json`. After changing `pso_ik/config.py` or the solver, run the full `python main.py` and update every quoted number.
- `python main.py --quick` overwrites `results/` and `dashboard/data.js` with reduced data. Run the full version before committing.
- Run `python -m pytest`; it covers `tests/` only, not `archive/`.
- Explain things to Ming Hui in simple English.

## Open points

- Arm dimensions (d1 = 100, a2 = 250, a3 = 200 mm) and joint limits are placeholders until the group fixes the real arm.
- About 4 % of targets need a swarm restart (up to 2). Mention this in the report.
- The brief asks for suggested improvements. `docs/brief/Group9_original_proposal_notes.pdf` lists adaptive PSO, obstacle/energy penalties and PSO + ANN.
- The two cited papers used higher-DOF arms: Danaci et al. 2023 (7-joint Baxter), Luo et al. 2022 (6-DOF). The project narrows their approach to 3-DOF position only.

## Where to look

- `docs/proposal/Group9_PSO_Proposal_FINAL_names_filled.docx`: current proposal, with member and lecturer names. The `GayaUKM` files have the same text with blank names; `Group9_PSO_Proposal.docx` is the first draft with 3 objectives.
- `docs/chat/`: earlier conversations with Claude. Read these when you need the reason behind a decision. File paths starting with `/mnt/project-files/` in them map to this repo: `Group9_PSO_IK/` is the root and `proposal/` is `docs/proposal/`. "idle 2" means the coding thread.
- `docs/context/memory-*.md`: Claude's saved notes from 4 Dec, kept as a record. This file is newer.
