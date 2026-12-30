"""Closed-form (analytical) IK of this specific arm, used only to VALIDATE the
PSO answers: it is the ground truth that checks the PSO solutions and counts
how many valid configurations (elbow up/down, front/back) each target has.
It only exists because this arm is simple; PSO works from FK alone.
"""
import numpy as np

from .config import JOINT_LIMITS, D1, A2, A3
from .kinematics import forward_kinematics_batch, limit_violation


def analytical_ik(target, limits=JOINT_LIMITS):
    """All closed-form solutions (up to 4) that lie inside the joint limits.

    theta1 has two options (facing the target, or facing away and reaching
    back over the top), and the elbow has two (up and down).
    Returns an (k, 3) array, possibly empty if the point is unreachable.
    """
    x, y, z = target
    sols = []
    for t1, sign_r in [(np.arctan2(y, x), 1.0), (np.arctan2(y, x) + np.pi, -1.0)]:
        r = sign_r * np.hypot(x, y)
        s = z - D1
        c3 = (r * r + s * s - A2 * A2 - A3 * A3) / (2 * A2 * A3)
        if abs(c3) > 1 + 1e-9:
            continue
        c3 = np.clip(c3, -1, 1)
        for t3 in (np.arccos(c3), -np.arccos(c3)):
            t2 = np.arctan2(s, r) - np.arctan2(A3 * np.sin(t3), A2 + A3 * np.cos(t3))
            th = np.array([t1, t2, t3])
            th = (th + np.pi) % (2 * np.pi) - np.pi     # wrap to [-pi, pi)
            if limit_violation(th)[0] < 1e-9:
                sols.append(th)
    sols = np.array(sols).reshape(-1, 3)
    if len(sols):   # drop duplicates (e.g. target on the z axis)
        keep = [0]
        for i in range(1, len(sols)):
            if np.min(np.linalg.norm(sols[keep] - sols[i], axis=1)) > 1e-6:
                keep.append(i)
        sols = sols[keep]
        assert np.allclose(forward_kinematics_batch(sols), target, atol=1e-6)
    return sols
