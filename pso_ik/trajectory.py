"""Straight-line and circular paths (waypoints in mm) and basic tracking."""
import numpy as np

from .kinematics import forward_kinematics_batch


def line_path(start, end, n=50):
    """n evenly spaced waypoints from start to end."""
    s = np.linspace(0.0, 1.0, n)[:, None]
    return (1 - s) * np.asarray(start, float) + s * np.asarray(end, float)


def circle_path(center, radius, n=60, normal="z", tilt_deg=0.0):
    """n waypoints on a closed circle.

    normal="z": horizontal circle; tilt_deg rotates its plane about the y axis
    (a tilted circle, e.g. gluing around the rim of a sloped part).
    normal="x": vertical circle in the x-z plane.
    """
    c = np.asarray(center, float)
    t = np.linspace(0.0, 2 * np.pi, n)
    if normal == "z":
        a = np.deg2rad(tilt_deg)
        u = np.array([np.cos(a), 0.0, np.sin(a)])
        v = np.array([0.0, 1.0, 0.0])
    else:
        u = np.array([1.0, 0.0, 0.0])
        v = np.array([0.0, 0.0, 1.0])
    return c + radius * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v)


# Paths used in the project. The first two are Objective (ii); the other three
# are the harder cases of Extension A.
PATHS = {
    "Straight line": dict(kind="line", start=[300.0, -150.0, 150.0], end=[250.0, 200.0, 50.0]),
    "Flat circle": dict(kind="circle", center=[300.0, 0.0, 150.0], radius=80.0),
    "Tilted circle (35°)": dict(kind="circle", center=[280.0, 0.0, 200.0], radius=80.0, tilt_deg=35.0),
    "Edge-of-reach circle": dict(kind="circle", center=[330.0, 0.0, 100.0], radius=100.0),
    "Line past the base": dict(kind="line", start=[60.0, -250.0, 280.0], end=[60.0, 250.0, 280.0]),
}


def make_path(spec, n):
    if spec["kind"] == "line":
        return line_path(spec["start"], spec["end"], n)
    return circle_path(spec["center"], spec["radius"], n, tilt_deg=spec.get("tilt_deg", 0.0))


def track_path(waypoints, solver, rng):
    """Solve IK at every waypoint, warm-starting from the previous answer
    (no speed limits; Objective ii)."""
    thetas, errors, iters = [], [], []
    seed = None
    for p in waypoints:
        res = solver(p, rng=rng, seed_theta=seed)
        seed = res.theta
        thetas.append(res.theta)
        errors.append(res.error)
        iters.append(res.iterations)
    thetas = np.array(thetas)
    errors = np.array(errors)
    return dict(
        thetas=thetas,
        achieved=forward_kinematics_batch(thetas),
        errors=errors,
        iterations=np.array(iters),
        rms=float(np.sqrt(np.mean(errors ** 2))),
        max_error=float(errors.max()),
        max_joint_step=float(np.rad2deg(np.abs(np.diff(thetas, axis=0)).max())),
    )
