"""Run all experiments for the Group 9 PSO inverse-kinematics project.

    python main.py              # run everything (about 1 minute)
    python main.py --no-cell    # skip the factory cell (about 5 s)
    python main.py --targets 500 --seed 7

Outputs
    results/summary.json        accuracy numbers for Objective (i) and (ii)
    results/cell_summary.json   factory cell: cycle time, clearance, collisions
    results/*.png               figures for the report and slides
    dashboard/data.js           data for the interactive web dashboard
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np

from pso_ik import circle_path, joint_positions, line_path, solve_ik, track_path
from pso_ik.cell import OBSTACLES, SAFETY, simulate_cell
from pso_ik.config import A2, A3, D1, JOINT_LIMITS, PSO, SUCCESS_TOL_MM
from pso_ik.kinematics import limit_violation, random_reachable_targets

ROOT = Path(__file__).parent
RESULTS = ROOT / "results"
DASHBOARD = ROOT / "dashboard"

# Paths for Objective (ii); all points lie inside the reachable workspace (mm)
LINE = dict(start=[300.0, -150.0, 150.0], end=[250.0, 200.0, 50.0], n=50)
CIRCLE = dict(center=[300.0, 0.0, 150.0], radius=80.0, n=60)


def run_random_targets(n, rng):
    """Objective (i): solve IK for n random reachable targets."""
    targets, _ = random_reachable_targets(n, rng)
    results, t0 = [], time.perf_counter()
    for p in targets:
        results.append(solve_ik(p, rng=rng))
    elapsed = time.perf_counter() - t0
    errors = np.array([r.error for r in results])
    within_limits = np.array([limit_violation(r.theta)[0] == 0 for r in results])
    success = (errors <= SUCCESS_TOL_MM) & within_limits
    return targets, results, dict(
        n_targets=n,
        mean_error_mm=float(errors.mean()),
        median_error_mm=float(np.median(errors)),
        max_error_mm=float(errors.max()),
        success_rate_pct=float(100 * success.mean()),
        mean_iterations=float(np.mean([r.iterations for r in results])),
        mean_restarts=float(np.mean([r.restarts for r in results])),
        mean_time_ms=float(1000 * elapsed / n),
        meets_target=bool(errors.mean() <= 1.0 and success.mean() >= 0.95),
    )


def summarise_path(name, waypoints, track):
    return dict(
        name=name,
        n_waypoints=len(waypoints),
        rms_error_mm=track["rms"],
        max_error_mm=track["max_error"],
        max_joint_step_deg=track["max_joint_step"],
        meets_target=bool(track["rms"] <= 1.0),
    )


def save_figures(targets, results, paths):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    RESULTS.mkdir(exist_ok=True)
    errors = np.array([r.error for r in results])

    # 1. Convergence curve of a typical target
    fig, ax = plt.subplots(figsize=(6, 3.5))
    for r in results[:5]:
        ax.semilogy(np.maximum(r.history, 1e-4))
    ax.axhline(SUCCESS_TOL_MM, ls="--", c="k", lw=0.8, label="1 mm target")
    ax.set(xlabel="Iteration", ylabel="Best position error (mm)",
           title="PSO convergence (5 random targets)")
    ax.legend(); fig.tight_layout(); fig.savefig(RESULTS / "convergence.png", dpi=200); plt.close(fig)

    # 2. Error histogram
    fig, ax = plt.subplots(figsize=(6, 3.5))
    ax.hist(np.log10(np.maximum(errors, 1e-4)), bins=40, color="#3b6ea5")
    ax.axvline(0, ls="--", c="k", lw=0.8, label="1 mm")
    ax.set(xlabel="log10 position error (mm)", ylabel="Targets",
           title=f"Final error over {len(errors)} random targets")
    ax.legend(); fig.tight_layout(); fig.savefig(RESULTS / "error_histogram.png", dpi=200); plt.close(fig)

    # 3. Desired vs achieved paths in 3D
    fig = plt.figure(figsize=(9, 4))
    for i, (name, wp, tr) in enumerate(paths):
        ax = fig.add_subplot(1, 2, i + 1, projection="3d")
        ax.plot(*wp.T, "k--", lw=1, label="Desired")
        ax.plot(*tr["achieved"].T, "o", ms=2.5, c="#d1495b", label="Achieved")
        arm = joint_positions(tr["thetas"][len(wp) // 3])
        ax.plot(*arm.T, "-o", c="#3b6ea5", lw=3, ms=4, label="Arm")
        ax.set(title=f"{name}: RMS {tr['rms']:.4f} mm", xlabel="x", ylabel="y", zlabel="z")
        ax.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(RESULTS / "path_tracking.png", dpi=200); plt.close(fig)


def save_cell_figures(cell):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from mpl_toolkits.mplot3d.art3d import Poly3DCollection

    from pso_ik.kinematics import joint_positions_batch

    def box_faces(lo, hi):
        x0, y0, z0 = lo; x1, y1, z1 = hi
        v = np.array([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
                      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])
        idx = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]]
        return [v[i] for i in idx]

    colors = {"Pillar": "#d1495b", "Conveyor": "#888888", "Tray": "#e09f3e"}
    frames = np.array([f["t"] for f in cell["frames"]])
    phases = [f["ph"] for f in cell["frames"]]
    J = joint_positions_batch(frames)

    # 1. Cell layout with the PSO transfer path of part 1 and arm snapshots
    fig = plt.figure(figsize=(8, 6))
    ax = fig.add_subplot(projection="3d")
    for b in OBSTACLES:
        if b.name == "Floor":
            continue
        ax.add_collection3d(Poly3DCollection(box_faces(b.lo, b.hi), alpha=0.35,
                                             facecolor=colors[b.name], edgecolor="k", lw=0.3))
    first = [i for i, ph in enumerate(phases) if ph.startswith("Transfer")]
    first = first[: len(first) // len(cell["cycles"]) + 1] if first else []
    ee = J[first, 3]
    ax.plot(*ee.T, c="#2f6fb0", lw=2, label="End-effector path (PSO planned)")
    for i in first[:: max(1, len(first) // 5)]:
        ax.plot(*J[i].T, "-o", c="#2f6fb0", alpha=0.5, lw=3, ms=3)
    pk = np.array(cell["layout"]["pockets"])
    ax.scatter(*pk.T, c="#7b4fa0", s=12, label="Tray pockets")
    ax.scatter(*np.array(cell["layout"]["pick"]), c="k", s=30, marker="x", label="Pick point")
    ax.set(xlim=(-50, 500), ylim=(-300, 300), zlim=(0, 400), xlabel="x (mm)", ylabel="y (mm)", zlabel="z (mm)",
           title="Factory cell: PSO-planned transfer around the pillar (part 1)")
    ax.set_box_aspect((550, 600, 400))
    ax.view_init(elev=25, azim=-60)
    ax.legend(fontsize=8, loc="upper left")
    fig.tight_layout(); fig.savefig(RESULTS / "cell_layout.png", dpi=200); plt.close(fig)

    # 2. Clearance: direct move vs PSO path, and cycle time per part
    cyc = cell["cycles"]
    parts = [c["part"] for c in cyc]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 3.6))
    a1.bar(np.array(parts) - 0.2, [c["direct_min_clearance_mm"] for c in cyc], 0.4, color="#d1495b", label="Direct joint move")
    a1.bar(np.array(parts) + 0.2, [c["min_clearance_mm"] for c in cyc], 0.4, color="#2f6fb0", label="PSO planned path")
    a1.axhline(0, c="k", lw=0.8); a1.axhline(SAFETY, ls="--", c="k", lw=0.8)
    a1.set(xlabel="Part", ylabel="Minimum clearance (mm)", title="Below 0 = collision with the pillar")
    a1.legend(fontsize=8)
    a2.bar(parts, [c["cycle_time_s"] for c in cyc], color="#1a7f4b")
    a2.axhline(cell["summary"]["mean_cycle_time_s"], ls="--", c="k", lw=0.8, label="Mean")
    a2.set(xlabel="Part", ylabel="Cycle time (s)", title=f"{cell['summary']['parts_per_minute']:.1f} parts per minute")
    a2.legend(fontsize=8)
    fig.tight_layout(); fig.savefig(RESULTS / "cell_clearance_cycle_time.png", dpi=200); plt.close(fig)

    # 3. Planner convergence
    fig, ax = plt.subplots(figsize=(6, 3.5))
    for c in cyc[:6]:
        ax.semilogy(c["planner_history"], label=f"Part {c['part']}")
    ax.set(xlabel="Iteration", ylabel="Path cost (s + penalty)", title="PSO path planner convergence")
    ax.legend(fontsize=8); fig.tight_layout(); fig.savefig(RESULTS / "cell_planner_convergence.png", dpi=200); plt.close(fig)


def write_dashboard_data(summary, results, paths, cell=None):
    """Write dashboard/data.js (a JS file, so index.html opens without a server)."""
    def r(a, k=3):
        return np.round(np.asarray(a, float), k).tolist()

    data = dict(
        arm=dict(d1=D1, a2=A2, a3=A3, limits_deg=r(np.rad2deg(JOINT_LIMITS), 1)),
        pso=PSO,
        summary=summary,
        convergence=[r(res.history, 5) for res in results[:8]],
        errors=r([res.error for res in results], 5),
        paths=[dict(name=name, desired=r(wp, 2), achieved=r(tr["achieved"], 3),
                    thetas=r(tr["thetas"], 4), errors=r(tr["errors"], 5),
                    joints=[r(joint_positions(t), 2) for t in tr["thetas"]])
               for name, wp, tr in paths],
    )
    if cell is not None:
        data["cell"] = dict(
            summary=cell["summary"], layout=cell["layout"], frames=cell["frames"],
            cycles=[{k: v for k, v in c.items() if k not in ("planner_history", "transfer_vias")}
                    for c in cell["cycles"]],
            planner_history=[r(c["planner_history"], 4) for c in cell["cycles"][:6]],
        )
    DASHBOARD.mkdir(exist_ok=True)
    (DASHBOARD / "data.js").write_text("window.PSO_DATA = " + json.dumps(data) + ";\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--targets", type=int, default=300, help="number of random targets (default 300)")
    ap.add_argument("--seed", type=int, default=42, help="random seed for repeatable results")
    ap.add_argument("--no-plots", action="store_true", help="skip matplotlib figures")
    ap.add_argument("--no-cell", action="store_true", help="skip the factory cell simulation")
    args = ap.parse_args()
    rng = np.random.default_rng(args.seed)

    print(f"Objective (i): solving {args.targets} random targets ...")
    targets, results, s1 = run_random_targets(args.targets, rng)
    for k, v in s1.items():
        print(f"  {k:20s} {v:.4f}" if isinstance(v, float) else f"  {k:20s} {v}")

    print("Objective (ii): tracking line and circle paths ...")
    line = line_path(LINE["start"], LINE["end"], LINE["n"])
    circle = circle_path(CIRCLE["center"], CIRCLE["radius"], CIRCLE["n"])
    paths = [("Straight line", line, track_path(line, solve_ik, rng)),
             ("Circle", circle, track_path(circle, solve_ik, rng))]
    s2 = [summarise_path(n, wp, tr) for n, wp, tr in paths]
    for s in s2:
        print(f"  {s['name']:14s} RMS {s['rms_error_mm']:.4f} mm, max {s['max_error_mm']:.4f} mm, "
              f"largest joint step {s['max_joint_step_deg']:.2f} deg")

    summary = dict(seed=args.seed, objective_i=s1, objective_ii=s2)
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "summary.json").write_text(json.dumps(summary, indent=2))

    cell = None
    if not args.no_cell:
        print("Factory cell: 12 pick-and-place cycles around the pillar (about 40 s) ...")
        cell = simulate_cell(rng)
        cs = cell["summary"]
        print(f"  mean cycle time      {cs['mean_cycle_time_s']:.2f} s  ({cs['parts_per_minute']:.1f} parts/min)")
        print(f"  collision-free       {cs['collision_free_cycles']}/{cs['n_parts']} cycles, "
              f"min clearance {cs['min_clearance_mm']:.1f} mm")
        print(f"  direct joint moves   {cs['direct_moves_colliding']}/{cs['n_parts']} would hit the pillar "
              f"(up to {cs['direct_worst_penetration_mm']:.0f} mm deep)")
        print(f"  extra time for detour {cs['mean_detour_time_s']*1000:.0f} ms per cycle, "
              f"max IK error {cs['max_ik_error_mm']:.3f} mm")
        (RESULTS / "cell_summary.json").write_text(json.dumps(
            dict(summary=cs, cycles=[{k: v for k, v in c.items() if k != "planner_history"}
                                     for c in cell["cycles"]]), indent=2))

    write_dashboard_data(summary, results, paths, cell)
    if not args.no_plots:
        save_figures(targets, results, paths)
        if cell is not None:
            save_cell_figures(cell)
    print("Saved results/*.json, results/*.png and dashboard/data.js")
    print("Open dashboard/index.html in your browser to see the dashboard.")


if __name__ == "__main__":
    main()
