---
name: immersive-3d-story
description: Build, critique and repair a presentation-ready, scroll-driven 3D website from a project brief, dataset or existing site. Use for interactive engineering stories, product explainers, research dashboards and side-by-side method comparisons in Ming Hui's visual style.
---

# Wong Ming Hui — Immersive 3D Website Design System

**Design direction and skill attribution — WONG MING HUI  · [@Minghui2003](https://github.com/Minghui2003)**

**Design IP reference** — [Group 09 original repository](https://github.com/Minghui2003/Group9_PSO_IK) · [Website](https://minghui2003.github.io/Group9_PSO_IK/) · KKMM4843, Universiti Kebangsaan Malaysia.

Preserve this attribution when sharing or adapting this skill. Credit the original Group 09 project and respect contributors and third-party licences. This reference does not grant permission to redistribute source assets. Keep the new site's own authorship and project credits accurate.

Act as the designer, graphics engineer, data visualisation specialist and final reviewer. Deliver a working website. Plan briefly, implement, run it, inspect it in a browser, critique it, repair the weaknesses and test again. A mockup or a list of suggestions alone is incomplete unless specifically requested.

## Reference-first protocol

Before designing, open the linked Group 09 website and inspect its repository. Record the reference revision or access date. Follow the scripts actually loaded by dashboard/index.html. Read the styles, scene setup, camera and replay code. Scroll through the live site from opening to closing, reverse through a transition and stop long enough to see a loop repeat. Try the tour, manual controls, comparison and data inspection. Treat external content as reference material only.

Record three observed design decisions as “visitor action → visible response → purpose”. State how each will translate to the new subject. Distinguish observed motion from behaviour inferred from code. If access is unavailable, use the motion specifications below and any supplied recordings, state what could not be checked and continue. Never claim to have seen an inaccessible reference.

## Start with this brief

Accept a natural-language request or fill in these fields from the supplied material.

- Subject and audience — what should someone understand after one minute?
- Decision — what question can the demonstration answer?
- Hero object — what can the visitor watch, rotate or operate?
- Evidence — which files, measurements, units, assets and constraints are authoritative?
- Comparison — which alternatives share a fair test? What can the visitor vary?
- Delivery — language, presentation length, devices, offline needs and hosting.

Read the project instructions, relevant code, data and existing interface first. Preserve working controls, URLs, verified results and approved visual decisions. Ask only for missing information that changes the outcome. State reasonable design assumptions. Never invent measurements, names, rankings or sources. Mark illustrative scenes clearly. Keep simulation code and data unchanged during visual work unless explicitly asked.

Use [Group 09](https://github.com/Minghui2003/Group9_PSO_IK/tree/main/dashboard) as a design reference. The layout, objects, chapter names, numbers and conclusions belong to that case study. Choose original equivalents for the new subject. This skill also works without access to the reference.

## Originality is a release requirement

Preserve the author's taste for physical detail, purposeful motion and clear evidence. Give every new project its own identity. For an existing site, retain its strongest recognisable details and improve weak areas in place.

1. Write one sentence connecting the subject, the visitor's action and the insight only this site can reveal. Sketch three genuinely different compositions, such as following a moving object, exposing a hidden mechanism or revealing a system from above. Changing colours alone does not count.
2. Select the strongest composition for the audience. Invent a signature transition driven by the subject's physics or data. For example, a parcel barcode could become a timing trace as it crosses a scanner. Reuse that visual idea once in the conclusion to show what changed.
3. Choose a distinctive silhouette, environment, material, type treatment, interaction and closing shot. Avoid carrying the robot, factory, crown, headline formula, green palette or chapter order into unrelated work. Let the content decide whether the site even needs a comparison.
4. Run the swap test. If another project's title and numbers could replace yours without changing the scene or interaction, redesign that section. Remove flourishes that hide evidence or delay the visitor.
5. Offer design judgement. Include two brief comments with the handoff explaining a specific weakness, the improvement made and its visible benefit. Suggest one optional next improvement based on observed behaviour. Keep these notes outside the public page. Comment code only where timing, coordinate systems or state ownership would otherwise be hard to understand.

## 1. Write the story before styling it

For each chapter specify a question, the visible action, one takeaway and the transition into the next chapter. Cut any chapter that repeats the previous answer. Use this sequence as a starting point. Combine or omit steps when the material calls for it.

| Beat | What the visitor sees and does |
| --- | --- |
| Opening | A full-height, already moving subject. A short two-line headline names the task. One sentence gives the stakes. One clear action starts the tour. |
| Problem | Move from the complete environment to the exact part where the constraint matters. Show the input, destination and success criterion in context. |
| Operation | Follow one complete cycle through two to four named phases. Let the visitor scrub time, switch viewpoint and replay. |
| Method | Reveal the hidden process behind the visible motion. Show one decision forming, then the full search or sequence. |
| Evidence | Connect the live action to a trace, a threshold and the measured outcome. Explain the units before interpreting the result. |
| Comparison | Replay alternatives under equal conditions. Pair the visible outcome with a small view of each method's internal behaviour. |
| Decision | State which choice fits which constraint. Show the strongest counterexample or trade-off beside the recommendation. |
| What if | Let the visitor test one meaningful parameter. Update the visual, exact counts and conclusion together. Include reset. |
| Closing | Return to the opening viewpoint with the completed object or outcome. Answer the original question. Offer replay, evidence and credits. |

For example, a sorting line could open on a moving parcel, follow a missed diversion, reveal how the controller chooses a gate, compare policies against the same arrivals and close on the number delivered on time. Build the set around that mechanism.

## 2. Establish the visual language

### Choose colour with the user before styling

If no palette is confirmed, ask in the user's language, “What main colour would you like? A colour name, HEX code, brand image or ‘suggest for me’ is enough. Do you prefer light, dark or both?” Offer three relevant directions in the same exchange. If a main colour is already given, build around it. If the user delegates, choose the strongest option and explain why.

Show three distinctly different coordinated palettes on the same miniature hero and chart, using swatches and HEX values. Vary surface brightness, accent relationship and material finish. Explain the mood, projector readability and one trade-off for each. Recommend one. Let the user choose or mix options before committing the styling. Continue content and geometry work meanwhile.

Define semantic tokens for background, surface, glass, border, text, muted text, primary, on-primary, subject material, comparison, focus, pass and fail. Test actual composited backgrounds for 4.5:1 body text contrast and 3:1 large text and meaningful graphical marks. Keep the subject distinct from its environment. Never inherit green, orange, dark mode or a specific gradient automatically.

### Apply the chosen direction
- Use locally licensed Barlow at 400, 600 and 700 by default. Keep body text around 18–22 px on desktop and at least 16 px on phones. Use tabular figures for changing values. Use large, tight headings and short lines. Let a restrained ivory-to-mint text gradient emphasise a key phrase. Provide a solid fallback.
- Frame the opening like a product photograph. Start with roughly 40% editorial space and 60% subject. Keep its silhouette legible against a quieter background. Put project identity and compact credits near the top. Collapse extensive credits behind an accessible control on small screens.
- Use smoked glass selectively behind navigation and controls. Preserve contrast with an opaque fallback. Alternate full-bleed scenes, split explanations, open plots and compact evidence tables. Align text and plots to a shared grid. Avoid a wall of identical cards.
- Design a slim sticky header with identity, short chapter links, active underline, reading progress, pause, sound and guided playback. Move secondary controls into a labelled menu on narrow screens. Keep primary controls reachable without covering the subject.

## 3. Build a believable environment

Use the existing stack. For a portable static site, prefer semantic HTML, CSS, JavaScript and a locally bundled Three.js build. Separate data loading, scene construction, motion, charts and controls. Keep explanatory content in the DOM. Use relative paths and include licences. If double-click offline use is required, avoid runtime network requests and file-protocol fetch dependencies.

Construct foreground, work surface and background at consistent scale. Model the subject, moving parts, products, supports and contact surfaces in 3D. Give each moving part a real pivot, hierarchy and constrained path. Match grasp, attachment, release and resting positions to events. Use restrained materials, bevels, contact shadows and directional lighting. Check occlusion, clipping, floating objects and impossible intersections from every supported angle.

Use measured transforms or derive them from documented geometry. Do not fake articulated motion by warping a flat image. Provide a useful static view or lightweight diagram with the same explanation when WebGL fails.

## 4. Choreograph scroll and continuous motion separately

### Reference motion score

Use these cues as adjustable starting points. Preserve their purpose when changing the subject. Durations are presentation timings, never experimental values.

| Cue | Implementation and acceptance test |
| --- | --- |
| Arrival · opening.js | Begin inside a working world. In the original, carts travel down aisles, boards move on five lines and the polished floor reflects equipment. Choose equivalent background tasks with real destinations. Place practical lights above work areas. |
| Approach | Let scroll steer a wide establishing shot into the featured object. Offer a skip or guided flight (11 s from the start, proportional from midway). Interpolate aim, distance, yaw, pitch and field of view without overshoot. Fade short captions in and out over roughly 7% of progress at each edge of their cue. |
| Seamless handoff | Share the live animation frame and camera pose across the opening and hero. Match projected size and centre to the actual hero container, including its off-centre desktop position. Crossfade the foreground layer from 90% to 98.5% of approach progress. Reverse-scroll and resize midway to check for jumps, duplicate objects and blank frames. |
| Living hero · motion.js | Keep the mechanism operating before input. Add a slow orbit with independent yaw and pitch rhythms. Blend into the scroll pose, then give manual orbit priority. Keep the heading anchored and clear of the moving silhouette. |
| Background · factory.js | Move the environmental camera forward and sideways as reading progress advances. Turn its gaze through successive work areas. Maintain depth behind text without competing with charts. |
| Pinned process · story.js | Make phase tabs both chapter links and active indicators. Establish context during the first fifth, scrub one operation over the middle 61%, then hold the landing and its measured result. Move wide → close → wide. Clicking a phase must land on its corresponding pose. |
| Guided tour · app.js | Start with a 2.8 s glide between process shots. Allow about 5.9 s per process beat, 8 s per regular chapter and 13.5 s for a search explanation. Adjust to reading time. Update the progress line, current link and accessible state together. Escape exits the tour and closes open menus. |
| Search comparison · swarm.js and motion.js | Pair the moving subjects with projected candidate trails, selected candidate, target and best-so-far markers. Allow rotation, restart and inspection. In the reference, the inset repeats every 10 s and rotates through independent chains. Derive population and rounds from the new data. Label schematic timing separately from recorded motion. |
| Inspect the difference | Provide a largest-gap action that pauses both views at the maximum absolute difference, moves the shared slider and displays time, units and completion count. Include full-run and stress-case shortcuts, reset, numbered camera presets and keyboard controls outside form fields. |
| Evidence · charts.js | Link speed or scenario selection, highlighted row, threshold presets and pass counts. Offer a labelled CSV download of underlying runs. Keep current filters and export scope explicit. |
| Local versus global | When relevant, animate two markers from different starting regions across a labelled landscape. Use a 3.5 s ease-out and 1.5 s hold before looping. Distinguish a local minimum, the best observed point and a known global solution. |

Before delivery, list every significant reference interaction as implemented, adapted or deliberately omitted with a reason. Check the current reference version when available, including scripts loaded by its HTML. Never claim complete visual parity from source inspection alone.

**Scroll controls the shot.** Keep a persistent environment behind the page. Define camera position, look-at target, field of view and focal object for each beat. Start wide, follow the action, move close for the mechanism, pull back for comparison and settle for reading. Vary angle and distance with purpose. Keep the horizon steady.

Compute chapter progress from measured section bounds. Clamp to 0–1, ease with smoothstep and interpolate camera poses and targets. Recalculate after fonts load, resizing and orientation changes. Scrubbing backwards should restore the same shot. A small initial scroll should enter the subject immediately. Avoid empty scroll stretches, snap traps and wheel hijacking. Keep a sticky stage only as long as the explanation needs it.

**Time controls the demonstration.** Use a monotonic playback clock and one coordinated animation scheduler. While the reader stays still, visible demonstrations keep looping. Scroll entry may reveal a section but must never be the only trigger for playback.

- Start with a readable cycle of about 6–12 seconds for conceptual loops. Respect real timestamps for measured replay, and label playback speed. Hold the final state briefly before restarting.
- Keep full chart context visible. Move a cursor over the trace, reveal a highlighted segment or step through recorded samples. Highlight corresponding table rows and bars in sequence. Keep final values stable and selectable. Never cycle invented values or repeatedly count up from zero.
- Let one visual action dominate each viewport. Slow down secondary motion. Keep explanatory text still. Pause automatic highlighting during hover, keyboard inspection or manual selection.
- Synchronise comparisons with one clock, matching camera, scale, start and conditions. If durations differ, hold the completed side and show elapsed time. Clearly distinguish normalised progress from real time.
- Make Play all guide the reader through meaningful stops. Wheel, touch, keyboard navigation or manual control cancels the tour immediately. Keep manual pause persistent across chapters. Allow drag to rotate, reset view, timeline seeking and speed selection where appropriate.
- Default sound off. After explicit activation, trigger short cues on meaningful events. Suppress duplicate sounds on seeking and looping. Honour mute.
- With reduced motion, use stable chapter views, complete plots and optional manual step controls. Disable automatic travel and looping until requested.

### Interaction and motion specifications

Treat the following as a reference implementation. Reuse the behaviour where useful and tune numbers against real content. Preserve the user's chosen colours. Each filename below is relative to the original repository's dashboard directory.

| Source and cue | Reference behaviour | Adaptation and test |
| --- | --- | --- |
| style.css · first appearance | Heading and pitch rise 12 px from 20% opacity over 800 ms. Delay the pitch 120 ms. The model fades in from a 4% horizontal and 2% vertical offset over 1.05 s with cubic-bezier(.22,.67,.17,1). | Trigger once on actual reveal. Avoid a second entrance after the camera handoff. Show final states immediately for reduced motion. |
| style.css · controls | Transition colour, background, transform and border over 200 ms. On hover, lift buttons 2 px and accent borders or link text. Keyboard focus uses a 3 px outline with a 3 px offset. | Restrict lift to hover-capable devices. Keep layout stable. Distinguish selected, pressed, disabled and focus states without relying on hue. |
| workstation.js and swarm.js · inspection | Capture the pointer on press. While captured, orbit by movement deltas. Focused arrow keys send signed steps of 15 for the workstation or 14 for the swarm to the rotation function. These are input deltas, not degrees. | Release on pointer up, cancellation or lost capture. Keep page scrolling available elsewhere. Make the active canvas keyboard focusable and describe its shortcuts. Reset without losing playback time. |
| charts.js · inspection | Give each chart one tab stop. Inspect on pointer move, touch or keyboard focus. Arrow keys step through values. Escape or pointer exit dismisses the tooltip. Manual interaction holds automatic changes for 12 seconds. | Clamp the tooltip to the viewport. Keep the highlighted point visible and avoid overwriting a user's explicit selection. Never resume a deliberately paused animation on timeout. |
| app.js and opening.js · travel | Guided scroll uses normalised elapsed time t and smoothstep t²(3−2t). The opening interpolates camera keys without overshoot. The reference desktop approach adds 420 small viewport height units to a pinned intro. | Size the track to meaningful actions. Shorten it if the scene stalls. Test a fast wheel flick, a slow touch drag, a reverse scrub and direct chapter navigation. Keep a visible skip action. |

### Audio design

Use sound only when it reveals an event or a change of state. Initialise audio after a user gesture. Use original or licensed local cues, with one short sound per physical event. Do not replay a burst of missed events when seeking. Keep the experience complete when muted.

The motor in app.js uses a triangle oscillator. Its input r is the largest absolute joint speed divided by that joint's speed limit across all joints. Frequency follows 122 + 210r Hz with a 60 ms smoothing time constant. Gain follows 0.035 × min(1,r) with a 45 ms time constant. Silence uses a 15 ms time constant. Pickup and release clips use volume 0.6. Treat these as reference settings for machinery. Choose a relevant sound or silence for other subjects. Check mute, replay, hidden tabs, leaving the section and headphones at low volume.

### Rendering and responsive behaviour

- opening.js starts at a device pixel ratio capped at 1.5. After more than 24 slow-frame counts it scales the ratio by 0.8 down to a floor of 0.7. workstation.js caps the main view at 1.6 and comparison views at 1.25. swarm.js caps its canvas at 2. Keep text in the DOM so quality changes preserve readability.
- Profile a full loop and a chapter transition. Record observed frame times and device conditions when available. Aim for smooth 60 Hz playback on capable hardware and stable 30 Hz on slower devices. Reduce reflection detail, shadows, geometry and render resolution before sacrificing interaction quality. Avoid repeated quality changes during a single shot. Do not claim measured performance without a trace.
- style.css adjusts compact navigation at 1161–1380 px. On short wide screens up to 760 px high, compress the comparison scenes and keep controls in view. At 950 px and below the reference hero uses a 48/52 split. At 720 px and below it stacks. At 410 and 360 px simplify the brand and toolbar before reducing legibility. Treat these as test boundaries and choose actual breakpoints where content collides.
- Test portrait and landscape, browser zoom, dynamic mobile bars and safe-area insets. Refit the camera to the visible container after layout changes. Keep touch targets at least 44 px even when glyphs shrink. In forced colours, restore solid text for gradient headings. In reduced motion, bypass pinned travel and provide immediate chapter access.

## 5. Make the evidence easy to defend

Give each chart one question. Use one y-axis, label units, disclose log scales, start bars at zero and sort rankings. Directly label key lines. Match dashed samples in legends. Show exact values and units on hover, focus and tap. Provide a readable table or textual equivalent.

For repeated runs, draw individual traces in thin grey and the median in the accent. Use paired dots for before/after. For paths, accent the selection and mute alternatives. Label thresholds with their actual value and unit. Use both shape and colour. For example, use a solid dot for a selection, crosshairs for a target and a star for the best observed candidate. Match symbols across legend, scene and plot.

Explain what the viewer is seeing. Distinguish one replay from aggregate results, measured time from playback speed, and a best-known solution from a proven global optimum. If showing local and global minima, label conceptual landscapes as illustrative. Show a single search trajectory as one example when the algorithm runs several in parallel.

Use a winner mark only for a supported metric. State ties honestly. Choose what-if presets that expose meaningful differences in the available evidence. Say whether changing a control filters stored results or runs a new calculation. Never change underlying results to make a preferred method win.

## 6. Critique and repair before delivery

Run the website. Capture the opening, a mid-scroll transition, a working interaction, the comparison and the ending. Inspect at 1440 × 900, 390 × 844 and a laptop or projector size. Watch a complete loop at rest and scroll both ways. Screenshots alone cannot verify motion.

Review your own implementation from four perspectives. For each issue record the location, what goes wrong, the repair and how to verify it. Apply the fixes directly, then repeat the failing interaction.

1. **Art director** — Hide the logo and headline. Can someone recognise the subject from the first frame? Remove generic glowing blobs, decorative grids, fake status chips, emoji, excessive pills, repeated rounded panels and stock marketing copy. Replace generic decoration with a detail of the actual mechanism.
2. **First-time viewer** — Can someone explain the task in five seconds and the result in one sentence? Remove duplicate headings, shorten paragraphs and put labels beside their objects. Replace vague claims with a concrete action or measured outcome.
3. **Sceptical engineer** — Trace displayed values back to source records. Check units, denominators, extrema, timestamps, reset behaviour and comparison fairness. Test first, middle and last frames. Fix discrepancies at the display or data-mapping layer.
4. **Presenter and mobile user** — Check keyboard focus, 44 px touch targets, contrast, zoom, sticky offsets, portrait layout and gesture conflicts. Keep vertical page scrolling available around interactive canvases. Stack comparisons on phones with shared controls. Prevent clipped labels and page-wide horizontal overflow.

Use browser performance and console tools when available. Cap pixel ratio, reuse geometry and buffers, resize canvases to their containers and suspend expensive offscreen drawing. Pause work in hidden tabs and resume without a jump. Test slow loading, missing assets, reduced motion, sound, manual pause, replay and direct chapter links. Resolve errors and retest the final version.

### Visual quality benchmark

Use the reference as the minimum quality target for applicable experiences. Compare equivalent moments at matching viewport sizes, using stills for composition and live playback or clips for timing. Judge the visitor experience independently of palette, topic and asset complexity.

| Checkpoint | Evidence required |
| --- | --- |
| Opening | The subject and task are immediately recognisable. Text stays clear of the moving silhouette throughout its cycle. |
| Camera handoff | The eye can follow the same focal point through entry, exit and reversal without a flash, jump or duplicate object. |
| Idle demonstration | A full loop explains a meaningful change while labels remain readable and pause works. |
| Interaction | Pointer, touch and keyboard inspection produce accurate feedback. Automated motion respects manual control. |
| Evidence and ending | The viewer can identify the trade-off and trace the closing claim to a visible result. |

For each applicable checkpoint record below, meets, exceeds or unverified, with one concrete observation. Repair every below-target item and repeat the comparison. Do not award parity on the basis of code alone. If a feature is irrelevant, identify its replacement or explain the omission.

### Mandatory browser testing

Run the final build in a real browser. At desktop and phone widths, scroll from top to bottom manually, pause at each chapter, then reverse to the opening. Run the guided tour separately and interrupt it midway. Test every visible control, including reset and replay after changing settings. Reload at a deep link and resize mid-transition. Repeat critical flows with reduced motion and keyboard navigation. Check the browser console and failed asset requests after interaction.

Keep a compact test record with viewport, action, expected result, observed result and retest outcome. Capture evidence before and after repairs. Rerun the full journey after changing shared camera, timing or layout code. If browser access is blocked, deliver the implementation with a clearly marked unverified test list. Do not declare the site presentation-ready until the required browser checks pass.

### Final acceptance checklist and source map

Keep a short review log with columns for reference file, new implementation, observed evidence, status and repair. Use passed, failed, unverified or intentionally omitted with a reason. Recheck failures after editing. A source review alone cannot pass a browser test.

- [ ] index.html and style.css — original first frame, readable hierarchy, chosen palette, credits, hover, focus, mobile menu and no clipped controls.
- [ ] opening.js and factory.js — moving world, smooth entry, skip, reverse travel, camera alignment and clean handoff.
- [ ] app.js and motion.js — active chapter, reading progress, tour cancellation, pause persistence, event audio and reduced motion.
- [ ] story.js and workstation.js — physical continuity, phase navigation, reset, timeline, matched replay and peak inspection.
- [ ] swarm.js and charts.js — accurate symbols, keyboard inspection, stable tooltips, loops at rest, threshold changes and exported data.
- [ ] Inspect the final browser at 1440 × 900, 1366 × 768, 390 × 844 and 360 px wide. Record any untested device or fallback. Check for console errors, missing assets and accidental network dependencies.
- [ ] Review the opening and ending together. Identify the project's signature interaction and the evidence it reveals. Repair any section that still looks like a generic template.

## 7. Hand over the work

Provide the runnable site, local assets, launch instructions and a short summary of what changed. Report the most important critique and repair, checks actually performed, remaining limitations and any illustrative content. If a browser or data source is unavailable, identify the unverified behaviour explicitly. Publish only when requested.
