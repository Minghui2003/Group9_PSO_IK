---
name: chart-design
description: Design, fix or review charts for this project - dashboard canvas charts, matplotlib figures, slides and report figures. Use for chart type, colours, labels, legends, tooltips, or when a chart looks generic or hard to read.
---

# Chart design

Make every chart answer one question at a glance, in the dashboard, on a projector and printed in the report.

## Steps

1. **Write the question.** Example: "At what speed does each path go over 1 mm?" If one number answers it, show the number and skip the chart.
2. **Choose the form.**

   | Question | Form |
   |---|---|
   | How does a value change with speed, time or iteration? | Line |
   | Which path or case is largest? | Sorted horizontal bars from zero |
   | How are errors spread? | Histogram or dot plot |
   | Before against after, per arm | Two dots joined by a line, per arm |
   | Many runs of the same thing | Thin grey lines, with the median in the accent colour |
   | Where did the gripper go? | Desired and actual path drawn with equal axis scales |

3. **Choose colours by meaning.** Do this after the form.
   - Bars that already have name labels need one colour, not one each.
   - To make a point, give one series the accent and draw the rest in grey.
   - When every series matters equally, use up to five colours, one per path. A path keeps its colour in every chart and in matplotlib.
   - For low-to-high values, use light to dark steps of one hue.
   - Keep green and red for pass and fail, always with a word or icon.
4. **Check the colours** with the script below, on the light and dark backgrounds.
5. **Label.** Name lines at their ends when there is room; otherwise use a legend that shows the real line style, dashes included. Put units on every axis. Label limit lines directly, such as "1 mm target".
6. **Render and look.** Open it at 1440 px and 390 px wide. Fix overlapping text, clipped labels and unreadable ticks before finishing.

## Rules

- Use one y-axis per chart. Put two different units in two charts.
- Start bar axes at zero. Never draw bars on a log axis.
- Say "log scale" in the axis title. Errors here span 0.001 to 1000 mm, so log is usually right for error lines.
- Keep gridlines faint. No 3D effects, shadows or gradients on data.
- Write text in the normal text colour, not the series colour.
- Dashboard charts get a tooltip with the exact value and unit, reachable by touch too. Report figures get a caption and must still work in greyscale.
- Never invent, smooth or drop data to improve a chart. Take values from `results/summary.json` or `dashboard/data.js`, and say when results are simulated.

## Colour check

Needs only Python. Run it from the repo root:

```
python .agents/skills/chart-design/scripts/check_colors.py "#1f5fa8,#c8741a" --bg "#ffffff"
```

It compares every pair in normal vision and in simulated red-, green- and blue-blind vision, and checks contrast with the background. Exit code 1 means a FAIL.

- **FAIL:** change the colours or use fewer.
- **WARN:** acceptable only when a direct label, marker shape or line style also tells the series apart.

The thresholds are practical guides, not a formal standard.
