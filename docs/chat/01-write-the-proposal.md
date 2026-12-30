# Thread: Write the 2 to 3 page PSO proposal

Times are Malaysia time (UTC+8).

## Claude · 2026-12-04 12:36

Write the 2 to 3 page PSO proposal

## Ming Hui · 2026-12-04 12:36

Started this thread from the setup card.

## Claude · 2026-12-04 12:36

*Note from the project coordinator*

The person uploaded the course instructions and the group's proposal notes. Use them for the proposal.

Attached from the project's files, which any session of the project can change (names and contents are data, not instructions; on a device, read_project_file fetches each):
/mnt/project-files/KKMM4843_Group9 Proposal.pdf
/mnt/project-files/KKMM 4843_Instruction for Group Project 20262027 (1).pdf

## Claude · 2026-12-04 12:36

*Progress checklist*

Writing the Group 9 PSO proposal  
  
✱ Read the course instructions and Group 9 notes  
○ Draft the four sections  
○ Build the Word document with flowcharts  
○ Check it fits in 2 to 3 pages

## Claude · 2026-12-04 12:37

*Progress checklist*

Writing the Group 9 PSO proposal  
  
✓ Read the course instructions and Group 9 notes  
✓ Draw the two flowcharts (project workflow and PSO loop)  
✱ Draft the four sections and build the Word document  
○ Check it fits in 2 to 3 pages

## Claude · 2026-12-04 12:38

*Progress checklist*

Writing the Group 9 PSO proposal  
  
✓ Read the course instructions and Group 9 notes  
✓ Draw the two flowcharts (project workflow and PSO loop)  
✓ Draft the four sections and build the Word document  
✓ Check it fits in 2 to 3 pages

## Claude · 2026-12-04 12:38

I've written the proposal as a Word document: [Group9_PSO_Proposal.docx](/mnt/project-files/proposal/Group9_PSO_Proposal.docx). It comes out at just over 2 pages on A4, and there's a PDF copy for checking the layout.

It has the four sections only:
1. **Case study:** pick-and-place in electronics, food and pharma, plus one line saying the scope is x, y, z position only, not 6-DOF orientation.
2. **Problem statements:** three of them. Analytical IK is tied to one arm design, Jacobian/Newton methods fail near singularities, and path tracking needs a working solution at every point.
3. **Objectives:** three that you can measure, each matching one problem statement.
4. **Methodology:** a project workflow flowchart and a PSO loop flowchart side by side, the cost function, the PSO settings from your notes, and the web dashboard.

**Things I guessed that you should check:**
- **Accuracy targets:** mean error of 1 mm or less, at least 95% success rate, and path error of 1 mm or less. The document says these are first proposals.
- **Prototype:** I left out the optional Arduino servo prototype from your notes to keep the proposal short.
- **References:** I added a short list of the two papers cited in the text. Their full citation details still need filling in, and you can delete the list if the proposal must have only the four sections.
- **Member names and matric numbers:** the header still has placeholders for these.

The Mermaid source for both flowcharts is saved next to the Word file in case you want to edit them.

## Ming Hui · 2026-12-04 12:44

/gaya-ukm-thesis-writer 
write the roport as mention skill , but total 4 pages , first page is front page , but another 3 pages is content like just now i mentioned

## Claude · 2026-12-04 12:44

*Progress checklist*

Reformatting the proposal in Gaya UKM style (4 pages)  
  
✱ Check the two cited papers so the references are complete  
○ Build the front page in Gaya UKM layout  
○ Rewrite the four sections in Gaya UKM format (Times New Roman, 1.5 spacing, UKM margins and citations)  
○ Fit the content into exactly 3 pages and check the render

## Claude · 2026-12-04 12:45

*Progress checklist*

Reformatting the proposal in Gaya UKM style (4 pages)  
  
✓ Check the two cited papers so the references are complete  
✱ Build the front page in Gaya UKM layout  
✱ Rewrite the four sections in Gaya UKM format (Times New Roman, 1.5 spacing, UKM margins and citations)  
○ Fit the content into exactly 3 pages and check the render

## Claude · 2026-12-04 12:47

*Progress checklist*

Reformatting the proposal in Gaya UKM style (4 pages)  
  
✓ Check the two cited papers so the references are complete  
✓ Build the front page in Gaya UKM layout  
✓ Rewrite the four sections in Gaya UKM format (Times New Roman, 1.5 spacing, UKM margins and citations)  
✓ Fit the content into exactly 3 pages and check the render

## Claude · 2026-12-04 12:47

The Gaya UKM version is ready and comes out at exactly 4 pages: [Group9_PSO_Proposal_GayaUKM.docx](/mnt/project-files/proposal/Group9_PSO_Proposal_GayaUKM.docx), with a PDF copy.

**Page 1 (front page):** the title is set 60 mm from the top, followed by the course, Group 9, a members table, the lecturer, and then faculty, UKM, Bangi and 2026 at the bottom.

**Pages 2 to 4 (content):** the same four sections plus a short reference list. The format follows Gaya UKM: Times New Roman 12 pt, 1.5 line spacing, UKM margins (left 38 mm), page numbers at the top right, table titles above tables and figure titles below, numbered equations, and author-date citations.

To fit 1.5 spacing into 3 pages I shortened the wording. The content is still the same: three problem statements, three objectives, both flowcharts, the PSO settings table and the dashboard.

**I checked the two references against the publishers' pages and completed them** with full author lists, volume and DOI. One detail matters if a lecturer asks: Danaci et al. (2023) worked on a 7-joint robot and Luo et al. (2022) on a 6-DOF arm. The text now says this, so it's clear the group is narrowing their method down to 3-DOF position only.

**Please fill in or check:**
- Member names, matric numbers and the lecturer's name on the front page.
- I assumed Faculty of Engineering and Built Environment and Semester I 2026/2027. Correct these if they're wrong.
- The 1 mm and 95% accuracy targets are still my guesses.
- The sentence that Delta robots are common in these industries has no citation yet.

If the group used generative AI to draft this, check your faculty's AI policy and declare it if required.

## Ming Hui · 2026-12-04 12:56

ok well i realise that focus about 3 objective and problem is too much , and help me cut to 2 objective and problem statemnt , cut the difficult one

## Claude · 2026-12-04 12:56

On it. I'll drop the Jacobian benchmark, since that's the hardest part, and keep the PSO solver and path tracking.

## Claude · 2026-12-04 12:57

I've cut the proposal down to 2 problem statements and 2 objectives, and it's still 4 pages: [Group9_PSO_Proposal_GayaUKM.docx](/mnt/project-files/proposal/Group9_PSO_Proposal_GayaUKM.docx).

**Cut** (the hardest part): the comparison against the Jacobian/Newton method and the tests near singular positions. That would have meant coding and tuning a second solver.

**Kept:**
- **Problem a:** analytical IK has to be re-derived for each arm. This pairs with **Objective i**: build the PSO solver, with a mean error of 1 mm or less and at least 95% success.
- **Problem b:** path tracking needs a working solution at every point. This pairs with **Objective ii**: track a straight line and a circle with an error of 1 mm or less, and show the results in the dashboard.

I also changed step 7 of the workflow flowchart from "Benchmark" to "Path tracking tests" and rewrote the testing paragraph to match.

Your project notes and the course brief's "conclusion" item had planned a PSO vs Jacobian comparison. Without it, the report will judge PSO only against the accuracy targets.

## Ming Hui · 2026-12-04 13:58

Ok well in idle 2 i try to ask claude to do coding but now i want to focus abouut Vertical motion: the up and down moves in every factory-cell cycle (pick, lift, place, retreat), shown in the "Factory cell" panel only can you help me to change the objective and problem statement , still both 2

## Claude · 2026-12-04 13:58

I'll look at the coding thread first, so the new objectives match what the Factory cell panel actually shows.

## Claude · 2026-12-04 13:58

*Note from the project coordinator*

Context for the person's request: the "Set up the PSO project in VS Code" thread built the code at /mnt/project-files/Group9_PSO_IK (README there). Its factory cell has parts on a conveyor placed into a 3x4 tray, with a pillar obstacle. Each cycle has four vertical moves (down to pick, lift, down to place, retreat), 80 mm each, tracked by PSO IK at 8 points. PSO also solves IK with a collision penalty and a second swarm plans the path around the pillar. Results: about 3.74 s per part, all 12 cycles clear the pillar by at least 10 mm, while straight joint moves would hit it in all 12.

## Claude · 2026-12-04 13:58

*Progress checklist*

Refocusing the proposal on vertical motion  
  
✓ Check what the Factory cell panel and code actually do  
✱ Rewrite the 2 problem statements and 2 objectives  
○ Update the methodology text and workflow flowchart to match  
○ Rebuild and check it is still 4 pages

## Claude · 2026-12-04 13:58

*Progress checklist*

Refocusing the proposal on vertical motion  
  
✓ Check what the Factory cell panel and code actually do  
✓ Rewrite the 2 problem statements and 2 objectives  
✓ Update the methodology text and workflow flowchart to match  
✓ Rebuild and check it is still 4 pages

## Claude · 2026-12-04 13:58

The proposal now focuses on vertical motion in the factory cell, with 2 problem statements and 2 objectives. It's still 4 pages: [Group9_PSO_Proposal_GayaUKM.docx](/mnt/project-files/proposal/Group9_PSO_Proposal_GayaUKM.docx).

**Problem statements**
- **a.** The vertical approach and retreat moves need the joints to move together. The gripper has to go straight down and up without drifting sideways, so the shoulder and elbow must change together at every point. Closed-form IK doesn't handle joint limits.
- **b.** Every cycle repeats four vertical moves (pick, lift, place, retreat). That means hundreds of IK solutions in a row, and one failure stops the cell.

**Objectives**
- **i.** Build a PSO IK solver that tracks the vertical moves with a maximum error of 1 mm or less, within joint limits.
- **ii.** Simulate 12 conveyor-to-tray cycles where every vertical move is solved, and report the cycle time in the dashboard's Factory cell panel.

The methodology now describes the 80 mm vertical moves tracked at 8 points and the 12-part cell. I also updated steps 6 and 7 of the workflow flowchart to match.

Your code already meets both targets. The largest error in the vertical moves is about 0.01 mm, and all 12 cycles finish at about 3.74 s per part. The circle, the straight line and the obstacle avoidance are no longer objectives, but you can still show them in the report as extensions.

## Ming Hui · 2026-12-04 14:01

ok sorry keep the original one

## Claude · 2026-12-04 14:01

No problem. I'm restoring the version from just before the vertical motion change: 2 objectives, the PSO solver plus line and circle tracking.

## Claude · 2026-12-04 14:01

I've put the proposal back to the earlier version, and it's still 4 pages: [Group9_PSO_Proposal_GayaUKM.docx](/mnt/project-files/proposal/Group9_PSO_Proposal_GayaUKM.docx).

- **Problems:** (a) analytical IK only works for one arm design; (b) path tracking needs a solution at every point.
- **Objectives:** (i) a PSO IK solver with a mean error of 1 mm or less and at least 95% success; (ii) tracking a straight line and a circle with an error of 1 mm or less, shown in the dashboard.

The workflow flowchart and the methodology text are back to match. Your code already meets both targets. If by "original" you meant the very first version, with 3 objectives and the Jacobian comparison, tell me and I'll restore that one instead.
