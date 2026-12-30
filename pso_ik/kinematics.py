"""Denavit-Hartenberg forward kinematics for the 3-DOF arm."""
import numpy as np

from .config import DH_TABLE, JOINT_LIMITS


def dh_transform(theta, d, a, alpha):
    """4x4 homogeneous transform for one standard DH row."""
    ct, st = np.cos(theta), np.sin(theta)
    ca, sa = np.cos(alpha), np.sin(alpha)
    return np.array([
        [ct, -st * ca, st * sa, a * ct],
        [st, ct * ca, -ct * sa, a * st],
        [0.0, sa, ca, d],
        [0.0, 0.0, 0.0, 1.0],
    ])


def joint_positions(theta, dh=DH_TABLE):
    """Return the (4, 3) positions of base, shoulder, elbow and end-effector.

    Used for drawing the arm in plots and the dashboard.
    """
    T = np.eye(4)
    pts = [T[:3, 3].copy()]
    for i, (off, d, a, alpha) in enumerate(dh):
        T = T @ dh_transform(theta[i] + off, d, a, alpha)
        pts.append(T[:3, 3].copy())
    return np.array(pts)


def forward_kinematics(theta, dh=DH_TABLE):
    """End-effector point p_FK (x, y, z) in mm for joint angles theta (rad)."""
    return joint_positions(theta, dh)[-1]


def forward_kinematics_batch(thetas, dh=DH_TABLE):
    """Vectorised FK for an (N, 3) array of joint angles -> (N, 3) points.

    This closed form is the product of the three DH matrices above and is
    what the PSO uses, because it evaluates the whole swarm at once.
    """
    t1, t2, t3 = (thetas + dh[:, 0]).T          # add joint zero offsets (column 0)
    d1, a2, a3 = dh[0, 1], dh[1, 2], dh[2, 2]
    r = a2 * np.cos(t2) + a3 * np.cos(t2 + t3)          # reach in the arm plane
    z = d1 + a2 * np.sin(t2) + a3 * np.sin(t2 + t3)
    return np.stack([r * np.cos(t1), r * np.sin(t1), z], axis=1)


def limit_violation(thetas, limits=JOINT_LIMITS):
    """P(theta): total amount (rad) by which each row exceeds the joint limits."""
    thetas = np.atleast_2d(thetas)
    below = np.clip(limits[:, 0] - thetas, 0, None)
    above = np.clip(thetas - limits[:, 1], 0, None)
    return (below + above).sum(axis=1)


def random_reachable_targets(n, rng, limits=JOINT_LIMITS):
    """Sample n targets that are reachable within the joint limits.

    Joint angles are drawn uniformly inside the limits and passed through FK,
    so every target has at least one valid solution.
    """
    thetas = rng.uniform(limits[:, 0], limits[:, 1], size=(n, 3))
    return forward_kinematics_batch(thetas), thetas


def joint_positions_batch(thetas, dh=DH_TABLE):
    """Vectorised joint positions: (N, 3) angles -> (N, 4, 3) points
    [base, shoulder, elbow, end-effector]. Used for collision checking."""
    t1, t2, t3 = (thetas + dh[:, 0]).T
    d1, a2 = dh[0, 1], dh[1, 2]
    n = len(thetas)
    base = np.zeros((n, 3))
    shoulder = np.tile([0.0, 0.0, d1], (n, 1))
    r_e = a2 * np.cos(t2)
    elbow = np.stack([r_e * np.cos(t1), r_e * np.sin(t1), d1 + a2 * np.sin(t2)], axis=1)
    ee = forward_kinematics_batch(thetas, dh)
    return np.stack([base, shoulder, elbow, ee], axis=1)
