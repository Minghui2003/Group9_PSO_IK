"""Compare PSO and SA on one 3 x 3 tray. Run with --quick for a preview."""
import argparse
import json
from pathlib import Path
from time import perf_counter

import numpy as np

from pso_ik.analytical import analytical_ik
from pso_ik.config import (CONTROL_DT, JOINT_ACC_MAX, JOINT_LIMITS,
                           JOINT_VEL_MAX, SUCCESS_TOL_MM)
from pso_ik.kinematics import forward_kinematics_batch
from pso_ik.realtime import time_parameterise
from pso_ik.tray_solvers import solve, SIZE, ROUNDS

PICKUP = np.array([260., -100., 80.])
LIFT = np.array([0., 0., 50.])
SLOTS = [np.array([x, y, 80.]) for y in (60, 100, 140) for x in (220, 260, 300)]
RAMP = 1200  # assumed Cartesian acceleration in mm/s²


def tray_path(speed):
    """Lift, transfer, lower, release, then retrace the path to pickup."""
    points = [PICKUP]
    releases = []
    for slot in SLOTS:
        for end in (PICKUP + LIFT, slot + LIFT, slot):
            _, segment = time_parameterise(np.array([points[-1], end]), speed, acc=RAMP)
            points.extend(segment[1:])
        releases.append(len(points) - 1)
        for end in (slot + LIFT, PICKUP + LIFT, PICKUP):
            _, segment = time_parameterise(np.array([points[-1], end]), speed, acc=RAMP)
            points.extend(segment[1:])
    return np.array(points), releases


def run_tray(method, points, releases, seed, replay=None):
    # Start all arms at rest at the same known pickup pose.
    angles = analytical_ik(PICKUP)[0]
    velocity = np.zeros(3)
    start_rng = np.random.default_rng(seed)
    rng = np.random.default_rng([seed, 1])
    history = [angles]
    times = []

    for target in points[1:]:
        # What angles can the motors reach in the next 20 ms?
        change = JOINT_ACC_MAX * CONTROL_DT
        slow = np.maximum(-JOINT_VEL_MAX, velocity - change)
        fast = np.minimum(JOINT_VEL_MAX, velocity + change)
        low = np.maximum(JOINT_LIMITS[:, 0], angles + slow * CONTROL_DT)
        high = np.minimum(JOINT_LIMITS[:, 1], angles + fast * CONTROL_DT)
        if np.any(low > high):
            raise ValueError("No feasible joint step")
        prediction = angles + velocity * CONTROL_DT

        start = perf_counter()
        new = solve(method, target, low, high, prediction, start_rng, rng)
        times.append(perf_counter() - start)
        velocity = (new - angles) / CONTROL_DT
        angles = new
        history.append(angles)

    actual = forward_kinematics_batch(np.array(history))
    errors = np.linalg.norm(actual - points, axis=1)
    if replay is not None:
        replay.update(thetas=np.array(history).round(10).tolist(), errors=errors.tolist())
    placement = errors[releases]
    return dict(seed=seed, placement_mm=placement.tolist(),
                placed=int(sum(placement <= SUCCESS_TOL_MM)),
                max_mm=float(errors.max()), mean_solver_ms=float(np.mean(times) * 1000),
                late_ticks=int(sum(t > CONTROL_DT for t in times)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quick", action="store_true")
    parser.add_argument("--supplement", action="store_true", help="Include ACOR as a supplementary comparison")
    args = parser.parse_args()
    quick = args.quick
    speeds = {"Slow": 100, "Normal": 200, "Fast": 400}
    seeds = range(1 if quick else 30)
    methods = ["PSO", "SA"]
    if args.supplement:
        methods.append("ACOR")
    fastest = dict.fromkeys(methods)
    results = []
    for level, speed in speeds.items():
        points, releases = tray_path(speed)
        if any(len(analytical_ik(p)) == 0 for p in np.unique(points, axis=0)):
            raise ValueError("Unreachable waypoint")
        ticks = len(points) - 1
        peak = np.linalg.norm(np.diff(points, axis=0), axis=1).max() / CONTROL_DT
        for method in methods:
            runs = [run_tray(method, points, releases, seed) for seed in seeds]
            worst = max(r["max_mm"] for r in runs)
            complete = sum(r["placed"] == 9 for r in runs)
            if complete == len(runs) and worst <= SUCCESS_TOL_MM:
                fastest[method] = speed
            results.append(dict(method=method, level=level, speed_mm_s=speed, complete_trays=complete,
                                peak_reference_mm_s=float(peak), motion_s=ticks * CONTROL_DT, worst_mm=worst,
                                late_fraction=sum(r["late_ticks"] for r in runs) / (ticks * len(runs)),
                                runs=runs))
            print(f"{method} {speed} mm/s | {complete}/{len(runs)} complete | max {worst:.4f} mm", flush=True)

    output = Path(__file__).parent / "results" / ("tray_preview.json" if quick else "tray_full.json")
    if not args.supplement:
        output = output.with_name("pair_" + output.name)
    output.parent.mkdir(exist_ok=True)
    report = dict(preview=quick, evaluations_per_tick=SIZE * (ROUNDS + 1),
                  tolerance_mm=SUCCESS_TOL_MM, fastest_mm_s=fastest, results=results)
    output.write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    print("Fastest passing command (mm/s):", fastest)


if __name__ == "__main__":
    main()
