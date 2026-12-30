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


# ---------------------------------------------------------------- factory cell
from pso_ik.analytical import analytical_ik
from pso_ik.cell import APPROACH, HOME, PICK, SAFETY, clearance, direct_move, ik, plan_transfer, tray_pockets


def test_pso_matches_one_analytical_solution():
    rng = np.random.default_rng(3)
    target = forward_kinematics([0.5, 0.7, -0.9])
    res = solve_ik(target, rng=rng)
    sols = analytical_ik(target)
    assert len(sols) >= 1
    assert np.min(np.linalg.norm(sols - res.theta, axis=1)) < 0.01


def test_arm_through_pillar_is_detected():
    # base turned toward the pillar (+x), arm stretched out at pillar height
    assert clearance(np.array([0.0, 0.3, -0.3]))[0] < 0


def test_all_tray_pockets_are_reachable():
    up = np.array([0, 0, APPROACH])
    for p in tray_pockets():
        assert len(analytical_ik(p)) and len(analytical_ik(p + up))


def test_planned_transfer_avoids_pillar():
    rng = np.random.default_rng(4)
    up = np.array([0, 0, APPROACH])
    a = ik(PICK + up, rng, seed=HOME).theta
    b = ik(tray_pockets()[0] + up, rng, seed=a).theta
    assert direct_move(a, b)["min_clearance"] < 0          # straight move would collide
    assert plan_transfer(a, b, rng)["min_clearance"] >= SAFETY - 1e-6
