"""Extension C: robustness to build errors and noise, and PSO calibration.

A real arm is never exactly the drawing:
  * link lengths (d1, a2, a3) are off by a fraction of a millimetre to a few mm,
  * each joint encoder has a zero offset (the "0 degrees" mark is slightly off),
  * every reading has a little random noise.

The controller plans with the NOMINAL model, but the motors move the REAL
arm, so the real path drifts from the planned one. This module measures that
drift with Monte Carlo simulation (many randomly built arms), then uses PSO a
second time, as a calibration tool: from a few measured poses (e.g. taken
with a laser tracker or a touch probe) the swarm identifies the real link
lengths and offsets, and the arm is re-planned with the calibrated model.
"""
import numpy as np

from .config import DH_TABLE, PSO
from .kinematics import forward_kinematics_batch
from .pso import solve_ik

# Error levels for the Monte Carlo sweep: (link length sigma mm, joint offset sigma deg)
LEVELS = [(0.0, 0.0), (0.25, 0.025), (0.5, 0.05), (1.0, 0.1), (2.0, 0.2), (3.0, 0.3)]
NOISE_DEG = 0.01          # encoder noise on every reading (deg, 1 sigma)
MEAS_NOISE_MM = 0.05      # measuring-device noise during calibration (mm)
N_CALIB_POSES = 15


def random_arm(rng, sigma_len, sigma_off_deg, dh=DH_TABLE):
    """A 'real' arm: the nominal DH table plus random build errors."""
    true = dh.copy()
    true[0, 1] += rng.normal(0, sigma_len)        # d1
    true[1, 2] += rng.normal(0, sigma_len)        # a2
    true[2, 2] += rng.normal(0, sigma_len)        # a3
    true[:, 0] += np.deg2rad(rng.normal(0, sigma_off_deg, 3))   # encoder zero offsets
    return true


def execute(thetas_cmd, true_dh, rng, noise_deg=NOISE_DEG):
    """Where the real arm actually goes when given the commanded angles."""
    noisy = thetas_cmd + np.deg2rad(rng.normal(0, noise_deg, thetas_cmd.shape))
    return forward_kinematics_batch(noisy, true_dh)


def monte_carlo(paths, rng, n_arms=200, levels=LEVELS):
    """paths: list of (name, waypoints, commanded thetas from the nominal model).
    Returns, for every error level, the distribution of RMS path error."""
    out = []
    for sl, so in levels:
        rms = {name: [] for name, _, _ in paths}
        for _ in range(n_arms):
            arm = random_arm(rng, sl, so)
            for name, wp, th in paths:
                e = np.linalg.norm(execute(th, arm, rng) - wp, axis=1)
                rms[name].append(float(np.sqrt(np.mean(e ** 2))))
        out.append(dict(sigma_len_mm=sl, sigma_offset_deg=so,
                        per_path={k: dict(mean=float(np.mean(v)), p95=float(np.percentile(v, 95)),
                                          within_0_5mm=float(100 * np.mean(np.array(v) <= 0.5)),
                                          within_1mm=float(100 * np.mean(np.array(v) <= 1.0)))
                                  for k, v in rms.items()}))
    return out


# ---------------------------------------------------------------------------
# PSO calibration
# ---------------------------------------------------------------------------
CAL_BOUNDS = np.array([5.0, 5.0, 5.0, 1.0, 1.0, 1.0])   # +- mm for d1,a2,a3 ; +- deg for offsets


def dh_from_params(x, dh=DH_TABLE):
    """x = [dd1, da2, da3, off1, off2, off3] (mm, mm, mm, deg, deg, deg)."""
    m = dh.copy()
    m[0, 1] += x[0]; m[1, 2] += x[1]; m[2, 2] += x[2]
    m[:, 0] += np.deg2rad(x[3:6])
    return m


def calibrate(true_dh, rng, n_poses=N_CALIB_POSES, swarm=40, iters=200):
    """Identify the 6 error parameters with PSO from n_poses measured points.

    The arm is sent to n_poses random joint angles; a measuring device reads
    where the gripper really is (with MEAS_NOISE_MM noise). PSO then finds the
    parameters whose model best explains those readings:
        minimise  RMS || FK(theta_i ; params) - p_measured_i ||
    """
    from .config import JOINT_LIMITS
    lo_j, hi_j = JOINT_LIMITS[:, 0], JOINT_LIMITS[:, 1]
    th = rng.uniform(lo_j + 0.2, hi_j - 0.2, size=(n_poses, 3))
    meas = execute(th, true_dh, rng) + rng.normal(0, MEAS_NOISE_MM, (n_poses, 3))

    def fit(X):   # (N, 6) -> (N,)
        out = np.empty(len(X))
        for i, x in enumerate(X):
            out[i] = np.sqrt(np.mean(np.sum((forward_kinematics_batch(th, dh_from_params(x)) - meas) ** 2, axis=1)))
        return out

    lo, hi = -CAL_BOUNDS, CAL_BOUNDS
    span = hi - lo
    vmax = PSO["v_max_frac"] * span
    x = rng.uniform(lo, hi, size=(swarm, 6)); x[0] = 0.0      # one particle = nominal model
    v = rng.uniform(-vmax, vmax, size=x.shape)
    f = fit(x); pb, pbf = x.copy(), f.copy()
    g = np.argmin(f); gb, gbf = x[g].copy(), f[g]
    hist = [float(gbf)]
    for it in range(iters):
        w = PSO["w_start"] - (PSO["w_start"] - PSO["w_end"]) * it / (iters - 1)
        r1, r2 = rng.random(x.shape), rng.random(x.shape)
        v = np.clip(w * v + PSO["c1"] * r1 * (pb - x) + PSO["c2"] * r2 * (gb - x), -vmax, vmax)
        x = np.clip(x + v, lo, hi)
        f = fit(x)
        imp = f < pbf; pb[imp], pbf[imp] = x[imp], f[imp]
        g = np.argmin(pbf)
        if pbf[g] < gbf:
            gb, gbf = pb[g].copy(), pbf[g]
        hist.append(float(gbf))
    return dh_from_params(gb), gb, hist


def true_params(true_dh, dh=DH_TABLE):
    d = true_dh - dh
    return np.array([d[0, 1], d[1, 2], d[2, 2], *np.rad2deg(d[:, 0])])


def calibration_study(paths, rng, n_arms=20, level=(1.0, 0.1)):
    """For n_arms random arms: path error before and after PSO calibration."""
    rows, hist0 = [], None
    for k in range(n_arms):
        arm = random_arm(rng, *level)
        cal_dh, est, hist = calibrate(arm, rng)
        if hist0 is None:
            hist0 = hist
        row = dict(arm=k + 1, param_error_before=np.abs(true_params(arm)).tolist(),
                   param_error_after=np.abs(true_params(arm) - est).tolist())
        for name, wp, th_nom in paths:
            before = np.linalg.norm(execute(th_nom, arm, rng) - wp, axis=1)
            th_cal, seed = [], th_nom[0]
            for p, s0 in zip(wp, th_nom):
                r = solve_ik(p, rng=rng, seed_theta=s0, params=dict(dh=cal_dh, max_restarts=1))
                th_cal.append(r.theta)
            after = np.linalg.norm(execute(np.array(th_cal), arm, rng) - wp, axis=1)
            row[name] = dict(before=float(np.sqrt(np.mean(before ** 2))),
                             after=float(np.sqrt(np.mean(after ** 2))))
        rows.append(row)
    names = [n for n, _, _ in paths]
    summary = {n: dict(before_mean=float(np.mean([r[n]["before"] for r in rows])),
                       after_mean=float(np.mean([r[n]["after"] for r in rows])),
                       before_max=float(np.max([r[n]["before"] for r in rows])),
                       after_max=float(np.max([r[n]["after"] for r in rows])))
               for n in names}
    return dict(level=dict(sigma_len_mm=level[0], sigma_offset_deg=level[1]),
                n_arms=n_arms, rows=rows, summary=summary, history=hist0)
