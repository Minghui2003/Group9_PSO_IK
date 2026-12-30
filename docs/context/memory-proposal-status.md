---
name: proposal-status
description: Status and location of the Group 9 PSO 2-3 page proposal Word document, and its open placeholders
metadata:
  type: project
---

First draft of the official proposal written 4 Dec 2026: /mnt/project-files/proposal/Group9_PSO_Proposal.docx (+ .pdf, Mermaid sources flow1.mmd, flow2.mmd). About 2.2 pages A4, Arial 10.5pt.

Choices made (not yet confirmed by the group):
- Measurable targets: mean position error <= 1 mm, success rate >= 95%, RMS path error <= 1 mm (marked in doc as initial proposals).
- 4 Dec 2026 (final): 2 problems + 2 objectives. Problems: (a) analytical IK is arm-specific; (b) path tracking needs a solution at every waypoint. Objectives: (i) DH model + PSO IK solver, mean error <= 1 mm, success >= 95%; (ii) straight-line + circular path tracking, RMS <= 1 mm, shown in web dashboard. Jacobian benchmark DROPPED as too difficult. Ming Hui briefly tried a vertical-motion/factory-cell focus, then reverted to this; factory cell/obstacles are extensions only.
- Python (NumPy) primary, MATLAB optional cross-check. Optional Arduino servo prototype from the group notes was left out of the proposal.
- Short "References cited" list (Danaci 2023, Luo 2022) added after the 4 sections; citations still need full details.

Gaya UKM version (4 Dec 2026, requested by Ming Hui): /mnt/project-files/proposal/Group9_PSO_Proposal_GayaUKM.docx (+ .pdf). Exactly 4 pages: page 1 front page, pages 2-4 the 4 sections + references. Times New Roman 12, 1.5 spacing, UKM margins 30/25/38/25 mm, author-date citations. This is now the main version.
Verified references: Danaci, Nguyen, Harman & Pagan 2023, Applied Sciences 13(7): 4515 (7-joint Baxter, full pose); Luo, Chu, Li & He 2022, Frontiers in Neurorobotics 16: 791796 (6-DOF). Both are higher-DOF than our 3-DOF arm.
Assumed on front page: Faculty of Engineering and Built Environment, Bangi, Semester I 2026/2027.

Open placeholders: member names, matric numbers and lecturer's name on the front page.

**Why:** later threads (report, slides, simulation) should reuse these targets so the report matches the proposal.
**How to apply:** check this before setting accuracy targets or writing the report's objectives. See [[project-overview]].
