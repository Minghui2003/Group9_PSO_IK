"""Build an offline replay. Never change the measured timing data."""
import json
from pathlib import Path

import numpy as np

from main import PICKUP, SLOTS, tray_path, run_tray
from pso_ik.config import A2, A3, D1, CONTROL_DT, JOINT_ACC_MAX, JOINT_LIMITS, JOINT_VEL_MAX
from pso_ik.analytical import analytical_ik
from pso_ik.kinematics import forward_kinematics_batch
from pso_ik.tray_solvers import SIZE, ROUNDS, pso, anneal

ROOT = Path(__file__).parent


def first_lift():
    """Inspect the first PSO update (same vertical step at all three speeds)."""
    start = analytical_ik(PICKUP)[0]
    delta = np.minimum(JOINT_ACC_MAX * CONTROL_DT, JOINT_VEL_MAX) * CONTROL_DT
    low = np.maximum(JOINT_LIMITS[:, 0], start - delta)
    high = np.minimum(JOINT_LIMITS[:, 1], start + delta)
    target = tray_path(200)[0][1]
    def error(q):
        return np.linalg.norm(forward_kinematics_batch(q) - target, axis=1)

    frames, runs = [], []
    for seed in range(30):
        angles = np.random.default_rng(seed).uniform(low, high, (SIZE, 3))
        angles[0] = start
        trace = []
        pso(angles, error, low, high, np.random.default_rng([seed, 1]), trace)
        runs.append(np.minimum.accumulate([error(q).min() for q in trace]).tolist())
        if seed == 0:
            frames = [dict(angles=q.tolist(), positions=forward_kinematics_batch(q).tolist(),
                           costs=error(q).tolist()) for q in trace]
    # Replay the same first target and initial population, keeping accepted states and trials separate.
    sa = []
    initial = np.array(frames[0]["angles"])
    winner = anneal(initial, error, low, high, np.random.default_rng([0, 1]), sa)
    chain_frames = [dict(positions=frames[0]["positions"], costs=frames[0]["costs"])]
    for current, trial, accepted, temp in sa:
        chain_frames.append(dict(positions=forward_kinematics_batch(current).tolist(),
                                 costs=error(current).tolist(), accepted=accepted.tolist(),
                                 trials=forward_kinematics_batch(trial).tolist(), temperature=temp))
    return dict(target=target.tolist(), seed=0, frames=frames, convergence=runs,
                sa=chain_frames, sa_best=float(error(winner[None, :])[0]))


def export():
    source = ROOT / "results/pair_tray_full.json"
    if not source.exists():
        source = ROOT / "results/tray_full.json"
    report = json.loads(source.read_text())
    assert not report["preview"] and report["evaluations_per_tick"] == SIZE * (ROUNDS + 1)
    data = dict(arm=dict(d1=D1, a2=A2, a3=A3, control_hz=1/CONTROL_DT,
                         vel_max_deg=np.rad2deg(JOINT_VEL_MAX).tolist()),
                slots=np.array(SLOTS).tolist(), limit=report["tolerance_mm"],
                dt=CONTROL_DT, swarm=first_lift(), speeds={})
    for speed in (100, 200, 400):
        points, releases = tray_path(speed)
        run = dict(desired=points.round(8).tolist(), releases=releases)
        for method in ("PSO", "SA"):
            row = next(r for r in report["results"] if r["method"] == method and r["speed_mm_s"] == speed)
            assert [r["seed"] for r in row["runs"]] == list(range(30))
            assert np.isclose(row["motion_s"], (len(points)-1)*CONTROL_DT)
            replay = {}
            result = run_tray(method, points, releases, 0, replay)
            for key in ("placement_mm", "max_mm"):
                np.testing.assert_allclose(result[key], row["runs"][0][key], atol=1e-9)
            if method == "PSO":
                assert np.isclose(replay["errors"][1], data["swarm"]["convergence"][0][-1])
            else:
                assert np.isclose(replay["errors"][1], data["swarm"]["sa_best"])
            run[method] = dict(**replay, summary=row)
        data["speeds"][speed] = run
    content = json.dumps(data, allow_nan=False, separators=(",", ":"))
    (ROOT / "dashboard/tray.js").write_text("window.TRAY = " + content + ";\n", encoding="utf-8")
    print("Verified six matching replays from", source.name)


if __name__ == "__main__":
    export()
