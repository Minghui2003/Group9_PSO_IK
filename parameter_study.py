"""Check the PSO and SA settings by changing them and loading the tray again.

Every setting uses the same 260 poses per 20 ms step, at 400 mm/s.

1. Change one setting at a time and keep the others as they are (30 trays each).
2. Give both methods the same tuning effort: 40 random settings, 5 trays each.
3. Run the first settings, the best tuned settings and the final settings on 30 new trays.

The final settings are the tuned ones with rounded numbers. The main program uses them.
The seeds here are different from the seeds 0-29 used for the main results.
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

import main
from pso_ik.kinematics import forward_kinematics_batch

BUDGET = 260
SPEED = 400
ONE_BY_ONE = range(1000, 1030)
TUNING = range(2000, 2005)
CONFIRM = range(3000, 3030)

# The settings the project started with. results/tray_full.json was recorded with them.
PSO = dict(size=20, w_start=0.9, w_end=0.4, c1=1.5, c2=1.5)
SA = dict(size=20, step=0.25, shrink=0.8, temp=1.0, cooling=0.7)

# The settings now used in pso_ik/tray_solvers.py
FINAL = dict(PSO=dict(size=10, w_start=0.6, w_end=0.5, c1=1.5, c2=1.5),
             SA=dict(size=10, step=0.3, shrink=0.95, temp=0.06, cooling=0.6))

PSO_CHANGES = dict(
    size=[dict(size=n) for n in (10, 13, 20, 26, 52)],
    inertia=[dict(w_start=a, w_end=b) for a, b in
             ((0.9, 0.9), (0.9, 0.4), (0.7, 0.7), (0.7, 0.2), (0.4, 0.4))],
    pull=[dict(c1=c, c2=c) for c in (0.5, 1.0, 1.5, 2.0, 2.5)],
    balance=[dict(c1=a, c2=b) for a, b in ((2.5, 0.5), (2.0, 1.0), (1.5, 1.5), (1.0, 2.0), (0.5, 2.5))],
)
SA_CHANGES = dict(
    size=[dict(size=n) for n in (10, 13, 20, 26, 52)],
    step=[dict(step=s) for s in (0.05, 0.1, 0.25, 0.5, 1.0)],
    shrink=[dict(shrink=s) for s in (0.6, 0.7, 0.8, 0.9, 1.0)],
    temp=[dict(temp=t) for t in (0.01, 0.1, 0.3, 1.0, 3.0)],
    cooling=[dict(cooling=c) for c in (0.3, 0.5, 0.7, 0.8, 0.9)],
)


def pso(angles, error, low, high, rng, rounds, w_start, w_end, c1, c2):
    velocity = np.zeros_like(angles)
    personal = angles.copy()
    scores = error(personal)
    best = personal[scores.argmin()].copy()
    for step in range(rounds):
        inertia = w_start - (w_start - w_end) * step / (rounds - 1)
        memory = rng.random(angles.shape) * (personal - angles)
        social = rng.random(angles.shape) * (best - angles)
        velocity = inertia * velocity + c1 * memory + c2 * social
        angles = np.clip(angles + velocity, low, high)
        current = error(angles)
        improved = current < scores
        personal[improved] = angles[improved]
        scores[improved] = current[improved]
        best = personal[scores.argmin()].copy()
    return best


def anneal(angles, error, low, high, rng, rounds, step, shrink, temp, cooling):
    scores = error(angles)
    best, best_error = angles[scores.argmin()].copy(), scores.min()
    temperature = max(float(scores.std()) * temp, 1e-9)
    step_size = step * (high - low)
    for _ in range(rounds):
        trial = np.clip(angles + rng.normal(size=angles.shape) * step_size, low, high)
        trial_scores = error(trial)
        increase = np.maximum(trial_scores - scores, 0)
        accept = rng.random(len(scores)) < np.exp(-increase / temperature)
        angles[accept] = trial[accept]
        scores[accept] = trial_scores[accept]
        winner = scores.argmin()
        if scores[winner] < best_error:
            best, best_error = angles[winner].copy(), scores[winner]
        temperature *= cooling
        step_size = step_size * shrink
    return best


def load_tray(job):
    """Load one tray with the given settings and return its errors."""
    method, settings, seed = job
    settings = dict(settings)
    size = settings.pop("size", BUDGET)
    rounds = BUDGET // size - 1

    def solve(_, target, low, high, prediction, start_rng, rng):
        def error(angles):
            return np.linalg.norm(forward_kinematics_batch(angles) - target, axis=1)
        angles = start_rng.uniform(low, high, (size, 3))
        angles[0] = np.clip(prediction, low, high)
        if method == "Random":
            return angles[error(angles).argmin()]
        return dict(PSO=pso, SA=anneal)[method](angles, error, low, high, rng, rounds, **settings)

    main.solve = solve
    points, releases = main.tray_path(SPEED)
    replay = {}
    run = main.run_tray(method, points, releases, seed, replay)
    return run["max_mm"], float(np.mean(replay["errors"]))


def summarise(pool, method, settings, seeds):
    runs = list(pool.map(load_tray, [(method, settings, s) for s in seeds]))
    peak = np.array([r[0] for r in runs])
    return dict(method=method, settings=settings, trays=len(runs),
                mean_error_mm=float(np.mean([r[1] for r in runs])),
                mean_peak_mm=float(peak.mean()), worst_mm=float(peak.max()),
                within_mm={str(t): int((peak <= t).sum()) for t in (1.0, 0.5, 0.2)})


def random_settings(method, rng):
    size = int(rng.choice([10, 13, 20, 26, 52]))
    if method == "PSO":
        w = np.sort(rng.uniform(0.2, 0.95, 2))[::-1]
        return dict(size=size, w_start=w[0], w_end=w[1], c1=rng.uniform(0.3, 2.5), c2=rng.uniform(0.3, 2.5))
    return dict(size=size, step=10 ** rng.uniform(-1.3, 0), shrink=rng.uniform(0.4, 1.0),
                temp=10 ** rng.uniform(-2, 0.5), cooling=rng.uniform(0.3, 0.95))


def study():
    # This file must give the same trays as the real solvers, for both the first and the final settings.
    results = Path(__file__).parent / "results"
    recorded = [(json.loads((results / name).read_text()), settings) for name, settings in
                (("tray_full.json", dict(PSO=PSO, SA=SA)), ("pair_tray_full.json", FINAL))]
    report = dict(speed_mm_s=SPEED, poses_per_step=BUDGET, first=dict(PSO=PSO, SA=SA), final=FINAL,
                  one_by_one=[], tuning={}, confirm=[])
    with ProcessPoolExecutor() as pool:
        for record, settings in recorded:
            for method in ("PSO", "SA"):
                row = next(r for r in record["results"] if r["method"] == method and r["speed_mm_s"] == SPEED)
                for seed in (0, 1):
                    peak = load_tray((method, settings[method], seed))[0]
                    assert np.isclose(peak, row["runs"][seed]["max_mm"], atol=1e-9)
        print("The first and final settings repeat the recorded trays")

        for method, base, changes in (("PSO", PSO, PSO_CHANGES), ("SA", SA, SA_CHANGES)):
            for name, options in changes.items():
                for change in options:
                    result = summarise(pool, method, base | change, ONE_BY_ONE)
                    report["one_by_one"].append(dict(setting=name, change=change, **result))
                    print(method, name, change, f"mean peak {result['mean_peak_mm']:.4f} mm", flush=True)

        finalists = [("PSO", "first", PSO), ("SA", "first", SA), ("Random", "random search", {}),
                     ("PSO", "final", FINAL["PSO"]), ("SA", "final", FINAL["SA"])]
        for method in ("PSO", "SA"):
            rng = np.random.default_rng(9)
            tried = [summarise(pool, method, random_settings(method, rng), TUNING) for _ in range(40)]
            tried.sort(key=lambda r: r["mean_peak_mm"])
            report["tuning"][method] = tried
            finalists.append((method, "tuned", tried[0]["settings"]))
        for method, label, settings in finalists:
            result = summarise(pool, method, settings, CONFIRM)
            report["confirm"].append(dict(label=label, **result))
            print(method, label, settings, f"mean peak {result['mean_peak_mm']:.4f}, worst {result['worst_mm']:.4f} mm", flush=True)

    output = Path(__file__).parent / "results/parameter_study.json"
    output.write_text(json.dumps(report, indent=1), encoding="utf-8")
    print("Saved", output.name)


if __name__ == "__main__":
    study()
