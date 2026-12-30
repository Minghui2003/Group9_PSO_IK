# Group 9: PSO inverse kinematics for a 3-DOF arm

UKM course KKMM4843 (AI in Manufacturing) group project. Particle Swarm Optimisation (PSO) finds the joint angles θ1 (base), θ2 (shoulder), θ3 (elbow) that place the gripper at a point (x, y, z). `README.md` has the code layout, method and results.

## Status: draft, to be finalised here

Everything in this repo is a **draft** made with Claude: proposal, code, dashboard and results. Ming Hui has not confirmed the project yet. The goal now is to review it, improve it, and finalise it.

- Treat the scope, objectives, methods, accuracy targets, arm dimensions, dashboard and proposal text as open to change. Look for weaknesses and suggest improvements.
- Start with a review of the whole repo against the course brief. Give Ming Hui a short list of what to keep, fix and improve, most important first, sized to the deadlines.
- Ming Hui decides changes to the topic, objectives or scope: recommend one option and wait for their answer. Fix bugs and polish directly, and say what changed.
- When Ming Hui confirms something, record it under "Confirmed" below, so later sessions know it is settled.
- Keep the proposal, code, results, slides and report consistent: a change in one is carried through to the others.

### Confirmed

Nothing yet.

## Deadlines (from the course brief)

- **4 Jan 2027, 1–3 pm:** presentation, 10 min + 5 min Q&A. Every member must present. Slides are not started.
- **11 Jan 2027:** report, at least 15 pages, submitted in UKMFolio. Sections: Introduction, Literature Review, AI method used, Simulation examples, Conclusion, References; source code may go in an appendix. Not started.

## Draft choices so far (4 Dec 2026)

The current draft is built on these. They are the starting point and can be changed. They are newer than `docs/context/project-instructions-original.md`.

- Two objectives: (i) PSO IK solver with mean error ≤ 1 mm and success ≥ 95 %; (ii) straight-line and circular path tracking with RMS error ≤ 1 mm, shown in the dashboard. Claude guessed the 1 mm and 95 % targets.
- The Jacobian/Newton benchmark was dropped when Ming Hui asked to cut the most difficult objective.
- Paths are lines and circles only. Ming Hui dropped the factory cell and vertical motion; the old version is in `archive/`.
- Two extensions beyond the proposal: A, joint speed and acceleration limits at 50 Hz (`pso_ik/realtime.py`); C, build errors with PSO calibration (`pso_ik/robustness.py`).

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

- `docs/proposal/Group9_PSO_Proposal_names_filled.docx`: latest proposal draft, with member and lecturer names. The `GayaUKM` files have the same text with blank names; `Group9_PSO_Proposal.docx` is the earliest version, with 3 objectives.
- `docs/chat/`: earlier conversations with Claude. Read these when you need the reason behind a decision. File paths starting with `/mnt/project-files/` in them map to this repo: `Group9_PSO_IK/` is the root and `proposal/` is `docs/proposal/`. "idle 2" means the coding thread.
- `docs/context/memory-*.md`: Claude's saved notes from 4 Dec, kept as a record. This file is newer.
