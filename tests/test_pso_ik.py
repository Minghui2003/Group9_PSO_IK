"""Basic checks. Run with:  python -m pytest"""
import numpy as np

from pso_ik import circle_path, forward_kinematics, forward_kinematics_batch, solve_ik, track_path
from pso_ik.config import A2, A3, D1
from pso_ik.kinematics import limit_violation


def test_fk_home_position():
    # theta = 0: arm stretched straight out along x at base height
    assert np.allclose(forward_kinematics([0, 0, 0]), [A2 + A3, 0, D1])


def test_fk_arm_straight_up():
    assert np.allclose(forward_kinematics([0, np.pi / 2, 0]), [0, 0, D1 + A2 + A3], atol=1e-9)


def test_batch_fk_matches_dh_product():
    rng = np.random.default_rng(0)
    th = rng.uniform(-np.pi, np.pi, size=(20, 3))
    expected = np.array([forward_kinematics(t) for t in th])
    assert np.allclose(forward_kinematics_batch(th), expected)


def test_limit_violation_zero_inside():
    assert limit_violation(np.array([0.0, 1.0, 0.0]))[0] == 0


def test_pso_reaches_target():
    rng = np.random.default_rng(1)
    target = forward_kinematics([0.4, 0.9, -0.6])
    res = solve_ik(target, rng=rng)
    assert res.error < 1.0
    assert limit_violation(res.theta)[0] == 0


def test_circle_tracking_rms():
    rng = np.random.default_rng(2)
    wp = circle_path([300, 0, 150], 80, n=20)
    assert track_path(wp, solve_ik, rng)["rms"] < 1.0


# ---------------------------------------------------------------- validation
from pso_ik.analytical import analytical_ik
from pso_ik.config import CONTROL_DT, JOINT_VEL_MAX
from pso_ik.realtime import time_parameterise, track_realtime
from pso_ik.robustness import calibrate, random_arm, true_params
from pso_ik.trajectory import PATHS, make_path


def test_pso_matches_one_analytical_solution():
    rng = np.random.default_rng(3)
    target = forward_kinematics([0.5, 0.7, -0.9])
    res = solve_ik(target, rng=rng)
    sols = analytical_ik(target)
    assert len(sols) >= 1
    assert np.min(np.linalg.norm(sols - res.theta, axis=1)) < 0.01


def test_all_paths_are_reachable():
    for spec in PATHS.values():
        for p in make_path(spec, 40):
            assert len(analytical_ik(p)) > 0


# ---------------------------------------------------------------- extension A
def test_slow_circle_tracked_within_limits():
    rng = np.random.default_rng(5)
    _, wp = time_parameterise(make_path(PATHS["Flat circle"], 300), 150.0)
    res = track_realtime(wp, rng)
    assert res["max_error"] < 1.0
    assert np.all(np.abs(res["omega"]) <= JOINT_VEL_MAX + 1e-9)   # never above motor speed


def test_too_fast_near_base_falls_behind():
    rng = np.random.default_rng(6)
    _, wp = time_parameterise(make_path(PATHS["Line past the base"], 300), 400.0)
    assert track_realtime(wp, rng)["max_error"] > 1.0


# ---------------------------------------------------------------- extension C
def test_calibration_recovers_build_errors():
    rng = np.random.default_rng(7)
    arm = random_arm(rng, 1.0, 0.1)
    _, est, _ = calibrate(arm, rng)
    err = np.abs(true_params(arm) - est)
    assert np.all(err[:3] < 0.2)      # link lengths within 0.2 mm
    assert np.all(err[3:] < 0.05)     # offsets within 0.05 deg
