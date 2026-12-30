"""Run all experiments for the Group 9 PSO inverse-kinematics project.

    python main.py                 # everything (about 1 minute)
    python main.py --quick         # fewer speeds / arms (about 15 s)
    python main.py --targets 500 --seed 7

Experiments
    Objective (i)   random targets: mean error and success rate
    Objective (ii)  straight line and flat circle: RMS path error
    Extension A     5 paths (incl. tilted, edge-of-reach, line past the base)
                    tracked in real time under joint speed/acceleration limits;
                    fastest speed that stays within 1 mm for each path
    Extension C     build errors + encoder noise (Monte Carlo), then PSO
                    calibration of the arm and the error after calibration

Outputs
    results/summary.json        all numbers
    results/*.png               figures for the report and slides
    dashboard/data.js           data for the interactive web dashboard
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np

from pso_ik import solve_ik, track_path
from pso_ik.config import (A2, A3, D1, JOINT_ACC_MAX, JOINT_LIMITS, JOINT_VEL_MAX, PSO,
                           CONTROL_DT, SUCCESS_TOL_MM)
from pso_ik.kinematics import limit_violation, random_reachable_targets
from pso_ik.realtime import speed_sweep
from pso_ik.robustness import LEVELS, calibration_study, monte_carlo
from pso_ik.trajectory import PATHS, make_path

ROOT = Path(__file__).parent
RESULTS = ROOT / "results"
DASHBOARD = ROOT / "dashboard"
OBJ2_PATHS = ["Straight line", "Flat circle"]
ANIM_SPEEDS = [100, 200, 300, 400, 500, 600]      # speeds stored for the dashboard animation


# ---------------------------------------------------------------------------
# Objective (i) and (ii)
# ---------------------------------------------------------------------------
def run_random_targets(n, rng):
    targets, _ = random_reachable_targets(n, rng)
    results, t0 = [], time.perf_counter()
    for p in targets:
        results.append(solve_ik(p, rng=rng))
    elapsed = time.perf_counter() - t0
    errors = np.array([r.error for r in results])
    within_limits = np.array([limit_violation(r.theta)[0] == 0 for r in results])
    success = (errors <= SUCCESS_TOL_MM) & within_limits
    return results, dict(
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


def run_objective_ii(rng):
    out = []
    for name, n in zip(OBJ2_PATHS, (50, 60)):
        wp = make_path(PATHS[name], n)
        tr = track_path(wp, solve_ik, rng)
        out.append((name, wp, tr))
    return out


# ---------------------------------------------------------------------------
# Figures
# ---------------------------------------------------------------------------
def save_figures(results, obj2, sweep, mc, cal):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    RESULTS.mkdir(exist_ok=True)
    errors = np.array([r.error for r in results])
    colors = ["#2f6fb0", "#d1495b", "#1a7f4b", "#e09f3e", "#7b4fa0"]

    # Objective (i): convergence + histogram
    fig, ax = plt.subplots(figsize=(6, 3.5))
    for r in results[:5]:
        ax.semilogy(np.maximum(r.history, 1e-4))
    ax.axhline(SUCCESS_TOL_MM, ls="--", c="k", lw=0.8, label="1 mm target")
    ax.set(xlabel="Iteration", ylabel="Best position error (mm)", title="PSO convergence (5 random targets)")
    ax.legend(); fig.tight_layout(); fig.savefig(RESULTS / "convergence.png", dpi=200); plt.close(fig)

    fig, ax = plt.subplots(figsize=(6, 3.5))
    ax.hist(np.log10(np.maximum(errors, 1e-4)), bins=40, color="#3b6ea5")
    ax.axvline(0, ls="--", c="k", lw=0.8, label="1 mm")
    ax.set(xlabel="log10 position error (mm)", ylabel="Targets", title=f"Final error over {len(errors)} random targets")
    ax.legend(); fig.tight_layout(); fig.savefig(RESULTS / "error_histogram.png", dpi=200); plt.close(fig)

    # Objective (ii): desired vs achieved
    from pso_ik.kinematics import joint_positions
    fig = plt.figure(figsize=(9, 4))
    for i, (name, wp, tr) in enumerate(obj2):
        ax = fig.add_subplot(1, 2, i + 1, projection="3d")
        ax.plot(*wp.T, "k--", lw=1, label="Desired")
        ax.plot(*tr["achieved"].T, "o", ms=2.5, c="#d1495b", label="Achieved")
        ax.plot(*joint_positions(tr["thetas"][len(wp) // 3]).T, "-o", c="#3b6ea5", lw=3, ms=4, label="Arm")
        ax.set(title=f"{name}: RMS {tr['rms']:.4f} mm", xlabel="x", ylabel="y", zlabel="z")
        ax.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(RESULTS / "path_tracking.png", dpi=200); plt.close(fig)

    # Extension A: the five paths in 3D
    fig = plt.figure(figsize=(6.5, 5))
    ax = fig.add_subplot(projection="3d")
    for (name, spec), c in zip(PATHS.items(), colors):
        ax.plot(*make_path(spec, 200).T, c=c, lw=2, label=name)
    ax.scatter([0], [0], [0], c="k", s=30, marker="s", label="Robot base")
    ax.set(xlabel="x (mm)", ylabel="y (mm)", zlabel="z (mm)", title="Test paths")
    ax.legend(fontsize=7, loc="upper left"); fig.tight_layout()
    fig.savefig(RESULTS / "paths_3d.png", dpi=200); plt.close(fig)

    # Extension A: max error vs speed, and max speed per path
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 3.8), gridspec_kw=dict(width_ratios=[1.4, 1]))
    for (name, t), c in zip(sweep.items(), colors):
        a1.semilogy([r["speed"] for r in t["rows"]], [max(r["max_mm"], 1e-3) for r in t["rows"]], "-o", ms=3, c=c, label=name)
    a1.axhline(1.0, ls="--", c="k", lw=0.8)
    a1.set(xlabel="Path speed (mm/s)", ylabel="Max tracking error (mm)", title="Error grows once a joint hits its limit")
    a1.legend(fontsize=7)
    names = list(sweep)
    a2.barh(names, [sweep[n]["max_speed"] for n in names], color=colors)
    a2.invert_yaxis()
    a2.set_xlim(0, max(sweep[n]["max_speed"] for n in names) * 1.15)
    a2.set(xlabel="Fastest speed within 1 mm (mm/s)", title="Maximum tracking speed")
    for i, n in enumerate(names):
        a2.text(sweep[n]["max_speed"] + 10, i, str(sweep[n]["max_speed"]), va="center", fontsize=8)
    fig.tight_layout(); fig.savefig(RESULTS / "speed_limits.png", dpi=200); plt.close(fig)

    # Extension A: joint speeds of the hardest path, just below and above its limit
    hard = "Line past the base"
    vmax = sweep[hard]["max_speed"]
    rows = {r["speed"]: r for r in sweep[hard]["rows"]}
    show = [s for s in (vmax, vmax + 100) if s in rows]
    fig, axs = plt.subplots(1, len(show), figsize=(5 * len(show), 3.4), squeeze=False)
    for ax, s in zip(axs[0], show):
        r = rows[s]
        for j, c in enumerate(colors[:3]):
            ax.plot(r["_t"], np.rad2deg(r["_res"]["omega"][:, j]), c=c, label=f"θ{j + 1}")
        lim = np.rad2deg(JOINT_VEL_MAX[0])
        ax.axhline(lim, ls="--", c="k", lw=0.8); ax.axhline(-lim, ls="--", c="k", lw=0.8)
        ax.set(xlabel="Time (s)", ylabel="Joint speed (°/s)",
               title=f"{hard} at {s} mm/s: max error {r['max_mm']:.2f} mm")
        ax.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(RESULTS / "joint_speeds.png", dpi=200); plt.close(fig)

    # Extension C: error vs build-error level, and calibration
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 3.8))
    x = [f"±{m['sigma_len_mm']} mm\n±{m['sigma_offset_deg']}°" for m in mc]
    for name, c in zip(OBJ2_PATHS, colors):
        a1.plot(x, [m["per_path"][name]["mean"] for m in mc], "-o", c=c, label=f"{name} (mean)")
        a1.plot(x, [m["per_path"][name]["p95"] for m in mc], "--", c=c, alpha=0.6, label=f"{name} (worst 5%)")
    a1.axhline(0.5, ls=":", c="k", lw=0.8); a1.axhline(1.0, ls="--", c="k", lw=0.8)
    a1.set(xlabel="Build error (1 sigma): link length / joint offset", ylabel="RMS path error (mm)",
           title="Uncalibrated arm: error vs build quality")
    a1.tick_params(axis="x", labelsize=7); a1.legend(fontsize=7)
    arms = [r["arm"] for r in cal["rows"]]
    name = "Flat circle"
    a2.bar(np.array(arms) - 0.2, [r[name]["before"] for r in cal["rows"]], 0.4, color="#d1495b", label="Before calibration")
    a2.bar(np.array(arms) + 0.2, [r[name]["after"] for r in cal["rows"]], 0.4, color="#2f6fb0", label="After PSO calibration")
    a2.axhline(1.0, ls="--", c="k", lw=0.8)
    a2.set(xlabel="Simulated arm", ylabel="RMS circle error (mm)",
           title=f"±{cal['level']['sigma_len_mm']} mm, ±{cal['level']['sigma_offset_deg']}° build error")
    a2.set_xticks(arms)
    a2.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(RESULTS / "robustness_calibration.png", dpi=200); plt.close(fig)


# ---------------------------------------------------------------------------
# Dashboard data
# ---------------------------------------------------------------------------
def r_(a, k=3):
    return np.round(np.asarray(a, float), k).tolist()


def write_dashboard_data(summary, results, sweep, mc, cal):
    anim = {}
    for name, t in sweep.items():
        anim[name] = {}
        for row in t["rows"]:
            if row["speed"] in ANIM_SPEEDS:
                res = row["_res"]
                step = max(1, len(row["_t"]) // 400)       # keep the file small
                anim[name][str(row["speed"])] = dict(
                    dt=CONTROL_DT * step,
                    desired=r_(row["_wp"][::step], 1), thetas=r_(res["thetas"][::step], 4),
                    errors=r_(res["errors"][::step], 3), omega=r_(np.rad2deg(res["omega"][::step]), 1))
    data = dict(
        arm=dict(d1=D1, a2=A2, a3=A3, limits_deg=r_(np.rad2deg(JOINT_LIMITS), 1),
                 vel_max_deg=r_(np.rad2deg(JOINT_VEL_MAX), 0), acc_max_deg=r_(np.rad2deg(JOINT_ACC_MAX), 0),
                 control_hz=round(1 / CONTROL_DT)),
        pso=PSO, summary=summary,
        convergence=[r_(res.history, 5) for res in results[:8]],
        errors=r_([res.error for res in results], 5),
        paths={name: make_path(spec, 200).round(1).tolist() for name, spec in PATHS.items()},
        anim=anim,
        sweep={n: [dict(speed=r["speed"], max_mm=round(r["max_mm"], 4), rms_mm=round(r["rms_mm"], 4))
                   for r in t["rows"]] for n, t in sweep.items()},
        max_speed={n: t["max_speed"] for n, t in sweep.items()},
        mc=mc,
        cal=dict(level=cal["level"], summary=cal["summary"], history=r_(cal["history"], 4),
                 rows=[{k: v for k, v in r.items()} for r in cal["rows"]]),
    )
    DASHBOARD.mkdir(exist_ok=True)
    (DASHBOARD / "data.js").write_text("window.PSO_DATA = " + json.dumps(data) + ";\n")


# ---------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--targets", type=int, default=300, help="number of random targets (default 300)")
    ap.add_argument("--seed", type=int, default=42, help="random seed for repeatable results")
    ap.add_argument("--quick", action="store_true", help="fewer speeds and arms, for a fast check")
    ap.add_argument("--no-plots", action="store_true", help="skip matplotlib figures")
    args = ap.parse_args()
    rng = np.random.default_rng(args.seed)
    t_start = time.perf_counter()

    print(f"Objective (i): solving {args.targets} random targets ...")
    results, s1 = run_random_targets(args.targets, rng)
    print(f"  mean error {s1['mean_error_mm']:.4f} mm, success {s1['success_rate_pct']:.1f} %, "
          f"{s1['mean_time_ms']:.1f} ms per target")

    print("Objective (ii): straight line and flat circle ...")
    obj2 = run_objective_ii(rng)
    s2 = [dict(name=n, n_waypoints=len(wp), rms_error_mm=tr["rms"], max_error_mm=tr["max_error"],
               meets_target=bool(tr["rms"] <= 1.0)) for n, wp, tr in obj2]
    for s in s2:
        print(f"  {s['name']:14s} RMS {s['rms_error_mm']:.4f} mm")

    print("Extension A: real-time tracking with joint speed limits ...")
    speeds = tuple(range(100, 701, 100)) if args.quick else tuple(range(50, 1001, 50))
    sweep = speed_sweep(rng, speeds=speeds)
    sA = {}
    for name, t in sweep.items():
        best = [r for r in t["rows"] if r["speed"] == t["max_speed"]]
        sA[name] = dict(max_speed_mm_s=t["max_speed"],
                        peak_joint_speed_pct_at_max=best[0]["peak_speed_pct"] if best else None,
                        rows=[{k: v for k, v in r.items() if not k.startswith("_")} for r in t["rows"]])
        print(f"  {name:22s} fastest speed within 1 mm: {t['max_speed']:4d} mm/s")

    print("Extension C: build errors, noise and PSO calibration ...")
    c_paths = [(n, wp, tr["thetas"]) for n, wp, tr in obj2]
    mc = monte_carlo(c_paths, rng, n_arms=50 if args.quick else 200)
    for m in mc:
        c = m["per_path"]["Flat circle"]
        print(f"  ±{m['sigma_len_mm']:4.2f} mm, ±{m['sigma_offset_deg']:5.3f}°: circle RMS mean {c['mean']:.3f} mm, "
              f"worst 5% {c['p95']:.3f} mm, {c['within_0_5mm']:.0f} % of arms within 0.5 mm")
    cal = calibration_study(c_paths, rng, n_arms=5 if args.quick else 20)
    for n, s in cal["summary"].items():
        print(f"  calibration, {n:13s}: RMS {s['before_mean']:.3f} mm -> {s['after_mean']:.3f} mm")

    summary = dict(seed=args.seed, objective_i=s1, objective_ii=s2,
                   extension_a=sA, extension_c=dict(monte_carlo=mc, calibration=dict(
                       level=cal["level"], summary=cal["summary"], n_arms=cal["n_arms"])))
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "summary.json").write_text(json.dumps(summary, indent=2))
    write_dashboard_data(summary, results, sweep, mc, cal)
    if not args.no_plots:
        save_figures(results, obj2, sweep, mc, cal)
    print(f"Done in {time.perf_counter() - t_start:.0f} s. Saved results/summary.json, results/*.png and dashboard/data.js")
    print("Open dashboard/index.html in your browser to see the dashboard.")


if __name__ == "__main__":
    main()
