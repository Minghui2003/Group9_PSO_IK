"""Extension A: real-time path tracking with joint speed and acceleration limits.

A real controller runs at a fixed rate (here 50 Hz). Every tick it must send
the motors a new joint command, and each motor can only change its speed so
fast. So at every tick the PSO may only search the small box of joint angles
the motors can actually reach in one period:

    theta_prev + omega_prev*dt +- (limits from max speed and max acceleration)

If the path asks for more than that (too fast, or a sharp turn of the base
when the path passes close to it), the arm falls behind and the tracking
error grows. Sweeping the path speed shows the fastest speed at which each
path can still be followed within 1 mm: the number a process engineer needs.
"""
import numpy as np

from .config import (CONTROL_DT, HOME, JOINT_ACC_MAX, JOINT_LIMITS, JOINT_VEL_MAX,
                     PATH_ACC, SUCCESS_TOL_MM)
from .kinematics import forward_kinematics_batch
from .pso import solve_ik
from .trajectory import PATHS, make_path

TICK_PARAMS = dict(clip_to_bounds=True, max_restarts=0, max_iter=60)
TOL_MM = SUCCESS_TOL_MM


def time_parameterise(dense, speed, dt=CONTROL_DT, acc=PATH_ACC):
    """Sample a dense polyline at the controller rate, moving along it with a
    trapezoidal speed profile (start and stop at rest, cruise at `speed`)."""
    seg = np.linalg.norm(np.diff(dense, axis=0), axis=1)
    s_pts = np.concatenate([[0.0], np.cumsum(seg)])
    L = s_pts[-1]
    t_acc = speed / acc
    if acc * t_acc ** 2 > L:                    # never reaches cruise speed
        t_acc = np.sqrt(L / acc)
        speed = acc * t_acc
    d_acc = 0.5 * acc * t_acc ** 2
    T = 2 * t_acc + (L - 2 * d_acc) / speed
    t = np.arange(0.0, T + dt, dt)
    s = np.where(t < t_acc, 0.5 * acc * t ** 2,
         np.where(t < T - t_acc, d_acc + speed * (t - t_acc),
                  L - 0.5 * acc * np.clip(T - t, 0, None) ** 2))
    s = np.clip(s, 0, L)
    pts = np.stack([np.interp(s, s_pts, dense[:, j]) for j in range(3)], axis=1)
    return t, pts


def track_realtime(waypoints, rng, dt=CONTROL_DT, vel_max=JOINT_VEL_MAX, acc_max=JOINT_ACC_MAX):
    """Follow timed waypoints with PSO, one solve per controller tick, never
    exceeding the joint speed and acceleration limits."""
    # start at rest on the first point, in the elbow-up configuration
    th = solve_ik(waypoints[0], rng=rng, seed_theta=HOME, params=dict(mu=20.0, min_runs=3)).theta
    om = np.zeros(3)
    thetas, omegas = [th], [om]
    for p in waypoints[1:]:
        v_lo = np.maximum(-vel_max, om - acc_max * dt)
        v_hi = np.minimum(vel_max, om + acc_max * dt)
        box = np.stack([np.maximum(JOINT_LIMITS[:, 0], th + v_lo * dt),
                        np.minimum(JOINT_LIMITS[:, 1], th + v_hi * dt)], axis=1)
        box[:, 0] = np.minimum(box[:, 0], box[:, 1])
        new = solve_ik(p, rng=rng, seed_theta=np.clip(th + om * dt, box[:, 0], box[:, 1]),
                       params=TICK_PARAMS, limits=box).theta
        om = (new - th) / dt
        th = new
        thetas.append(th); omegas.append(om)
    thetas, omegas = np.array(thetas), np.array(omegas)
    achieved = forward_kinematics_batch(thetas)
    err = np.linalg.norm(achieved - waypoints, axis=1)
    acc = np.diff(omegas, axis=0) / dt
    return dict(
        thetas=thetas, achieved=achieved, errors=err, omega=omegas,
        rms=float(np.sqrt(np.mean(err ** 2))), max_error=float(err.max()),
        peak_speed_pct=(100 * np.abs(omegas).max(axis=0) / vel_max).tolist(),
        peak_acc_pct=(100 * np.abs(acc).max(axis=0) / acc_max).tolist() if len(acc) else [0, 0, 0],
        ok=bool(err.max() <= TOL_MM),
    )


def speed_sweep(rng, speeds=tuple(range(50, 1001, 50)), paths=PATHS, dense_n=600):
    """Track every path at every speed. Returns a table and the fastest speed
    that keeps the maximum error within 1 mm for each path."""
    table = {}
    for name, spec in paths.items():
        dense = make_path(spec, dense_n)
        rows = []
        for v in speeds:
            t, wp = time_parameterise(dense, v)
            res = track_realtime(wp, rng)
            rows.append(dict(speed=v, duration_s=float(t[-1]), rms_mm=res["rms"],
                             max_mm=res["max_error"], ok=res["ok"],
                             peak_speed_pct=res["peak_speed_pct"], peak_acc_pct=res["peak_acc_pct"],
                             _res=res, _t=t, _wp=wp))
        passing = [r["speed"] for r in rows if r["ok"]]
        table[name] = dict(rows=rows, max_speed=max(passing) if passing else 0)
    return table
