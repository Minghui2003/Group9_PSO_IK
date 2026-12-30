"""Straight-line and circular pick-and-place paths (waypoints in mm)."""
import numpy as np


def line_path(start, end, n=50):
    """n evenly spaced waypoints from start to end."""
    s = np.linspace(0.0, 1.0, n)[:, None]
    return (1 - s) * np.asarray(start, float) + s * np.asarray(end, float)


def circle_path(center, radius, n=60, normal="z"):
    """n waypoints on a closed circle (horizontal by default)."""
    c = np.asarray(center, float)
    t = np.linspace(0.0, 2 * np.pi, n)
    if normal == "z":
        pts = np.stack([np.cos(t), np.sin(t), np.zeros_like(t)], axis=1)
    else:  # vertical circle in the x-z plane
        pts = np.stack([np.cos(t), np.zeros_like(t), np.sin(t)], axis=1)
    return c + radius * pts


def track_path(waypoints, solver, rng):
    """Solve IK at every waypoint, warm-starting from the previous answer."""
    thetas, achieved, errors, iters = [], [], [], []
    seed = None
    for p in waypoints:
        res = solver(p, rng=rng, seed_theta=seed)
        seed = res.theta
        thetas.append(res.theta)
        errors.append(res.error)
        iters.append(res.iterations)
    thetas = np.array(thetas)
    from .kinematics import forward_kinematics_batch
    achieved = forward_kinematics_batch(thetas)
    errors = np.array(errors)
    return dict(
        thetas=thetas,
        achieved=achieved,
        errors=errors,
        iterations=np.array(iters),
        rms=float(np.sqrt(np.mean(errors ** 2))),
        max_error=float(errors.max()),
        max_joint_step=float(np.rad2deg(np.abs(np.diff(thetas, axis=0)).max())),
    )
