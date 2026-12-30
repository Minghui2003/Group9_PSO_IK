"""Particle Swarm Optimisation solver for position-only inverse kinematics.

Each particle is a candidate theta = [theta1, theta2, theta3]. The swarm
minimises Equation (1) of the proposal, extended with an optional smoothness
term for path tracking:

    f(theta) = ||p_FK(theta) - p_target|| + lambda * P(theta) + mu * ||theta - theta_prev||

and particle velocities follow Equation (2):

    v <- w v + c1 r1 (pbest - theta) + c2 r2 (gbest - theta)

Three PSO variants are available (choose with params={"variant": ...}):

  "standard"      inertia weight falls linearly from w_start to w_end
                  (Shi & Eberhart 1998).
  "constriction"  Clerc-Kennedy constriction factor chi = 0.7298 with
                  c1 = c2 = 2.05, which guarantees convergence without
                  a velocity clamp tuned by hand (Clerc & Kennedy 2002).
  "adaptive"      inertia weight is set per particle from how far it is
                  from the global best, and the worst half of the swarm
                  is re-scattered when the best error stops improving
                  (stagnation detection).
"""
from dataclasses import dataclass, field

import numpy as np

from .config import JOINT_LIMITS, PSO
from .kinematics import forward_kinematics_batch, limit_violation


@dataclass
class IKResult:
    theta: np.ndarray          # best joint angles found (rad)
    error: float               # position error ||p_FK - p_target|| (mm)
    iterations: int            # iterations actually run (all restarts)
    history: list = field(default_factory=list)  # best error per iteration
    swarm_history: list = field(default_factory=list)  # particle positions/costs per iteration
    restarts: int = 0          # how many times the swarm was re-initialised
    evaluations: int = 0       # number of cost-function evaluations (FK calls)
    cost: float = 0.0          # final value of the full cost function f


def cost(thetas, target, penalty, theta_prev=None, mu=0.0, extra=None, dh=None):
    """Equation (1) for every particle in an (N, 3) array.

    extra: optional function thetas -> (N,) extra penalty.
    dh:    optional DH table to use instead of the nominal one (for example a
           calibrated model of a real arm).
    Returns (f, err) where err is the pure position error in mm.
    """
    p_fk = forward_kinematics_batch(thetas) if dh is None else forward_kinematics_batch(thetas, dh)
    err = np.linalg.norm(p_fk - target, axis=1)
    f = err + penalty * limit_violation(thetas)
    if extra is not None:
        f = f + extra(thetas)
    if theta_prev is not None and mu > 0:
        f = f + mu * np.linalg.norm(thetas - theta_prev, axis=1)
    return f, err


def solve_ik(target, rng=None, seed_theta=None, params=None, limits=JOINT_LIMITS):
    """Run the PSO, restarting with a fresh swarm if it gets stuck.

    PSO can converge early to a local minimum (for example the wrong elbow
    branch against a joint limit). If the error after one run is above the
    success tolerance, the swarm is re-initialised, up to `max_restarts`
    times, and the best run is kept. `history` holds every iteration of all
    runs back to back so the convergence plot shows the restarts.

    seed_theta: previous solution when tracking a path. A third of the swarm
    starts near it, and if params["mu"] > 0 the smoothness term pulls the
    answer toward it so the arm takes the shortest joint motion.

    params["min_runs"] > 1 always runs the swarm that many times and keeps the
    run with the lowest total cost; the cell uses this so that, out of the
    several valid arm configurations, the one closest to the previous pose
    is chosen reliably.
    """
    p = dict(PSO, **(params or {}))
    rng = rng if rng is not None else np.random.default_rng()
    best, history, swarm_history, total_iter, evals = None, [], [], 0, 0
    extra = p.get("extra_cost")

    def good(r):   # reached the target, inside the limits and collision-free
        return r.error <= p["success_tol"] and (extra is None or extra(r.theta[None])[0] == 0)

    attempt = 0
    for attempt in range(p["max_restarts"] + p.get("min_runs", 1)):
        res = _pso_run(target, rng, seed_theta, p, limits)
        history += res.history
        swarm_history += res.swarm_history
        total_iter += res.iterations
        evals += res.evaluations
        # prefer a successful run; among those, the lowest total cost f
        if best is None or (good(res), -res.cost) > (good(best), -best.cost):
            best = res
        if good(best) and attempt + 1 >= p.get("min_runs", 1):
            break
    return IKResult(theta=best.theta, error=best.error, iterations=total_iter,
                    history=history, swarm_history=swarm_history, restarts=attempt,
                    evaluations=evals, cost=best.cost)


def _pso_run(target, rng, seed_theta, p, limits, use_seed=True):
    """One PSO run."""
    target = np.asarray(target, dtype=float)
    variant = p.get("variant", "standard")
    mu = p.get("mu", 0.0) if seed_theta is not None else 0.0
    extra = p.get("extra_cost")
    dh = p.get("dh")
    clip = p.get("clip_to_bounds", False)   # keep particles inside `limits`

    n, lo, hi = p["swarm_size"], limits[:, 0], limits[:, 1]
    span = hi - lo
    v_max = p["v_max_frac"] * span

    if variant == "constriction":
        c1 = c2 = 2.05
        phi = c1 + c2
        chi = 2.0 / abs(2.0 - phi - np.sqrt(phi * phi - 4 * phi))   # 0.7298
    else:
        c1, c2, chi = p["c1"], p["c2"], 1.0

    # --- initialise swarm -------------------------------------------------
    x = rng.uniform(lo, hi, size=(n, 3))
    if seed_theta is not None and use_seed:
        k = max(1, n // 3)
        x[:k] = seed_theta + rng.normal(0, 0.02 * span, size=(k, 3))
        x[0] = seed_theta
    if clip:
        x = np.clip(x, lo, hi)
    v = rng.uniform(-v_max, v_max, size=(n, 3))

    f, err = cost(x, target, p["penalty"], seed_theta, mu, extra, dh)
    evals = n
    pbest, pbest_f, pbest_err = x.copy(), f.copy(), err.copy()
    g = np.argmin(f)
    gbest, gbest_f, gbest_err = x[g].copy(), f[g], float(err[g])
    history = [gbest_err]
    swarm_history = [dict(theta=x.copy(), cost=f.copy(), best=float(gbest_f))]
    stall, last_best = 0, gbest_f

    # --- main loop --------------------------------------------------------
    it = 0
    for it in range(1, p["max_iter"] + 1):
        r1, r2 = rng.random((n, 3)), rng.random((n, 3))
        if variant == "constriction":
            v = chi * (v + c1 * r1 * (pbest - x) + c2 * r2 * (gbest - x))
        else:
            if variant == "adaptive":
                # particles far from gbest explore (high w), close ones exploit
                d = np.linalg.norm((x - gbest) / span, axis=1)
                d = d / (d.max() + 1e-12)
                w = (p["w_end"] + (p["w_start"] - p["w_end"]) * d)[:, None]
            else:
                w = p["w_start"] - (p["w_start"] - p["w_end"]) * (it - 1) / max(1, p["max_iter"] - 1)
            v = w * v + c1 * r1 * (pbest - x) + c2 * r2 * (gbest - x)       # Eq. (2)
        v = np.clip(v, -v_max, v_max)
        x = x + v
        if clip:
            x = np.clip(x, lo, hi)

        f, err = cost(x, target, p["penalty"], seed_theta, mu, extra, dh)              # Eq. (1)
        evals += n
        improved = f < pbest_f
        pbest[improved], pbest_f[improved], pbest_err[improved] = x[improved], f[improved], err[improved]
        g = np.argmin(pbest_f)
        if pbest_f[g] < gbest_f:
            gbest, gbest_f, gbest_err = pbest[g].copy(), pbest_f[g], float(pbest_err[g])
        history.append(gbest_err)
        swarm_history.append(dict(theta=x.copy(), cost=f.copy(), best=float(gbest_f)))

        # adaptive variant: re-scatter the worst half after 10 stalled iterations
        if variant == "adaptive":
            stall = stall + 1 if gbest_f > last_best - 1e-6 else 0
            last_best = min(last_best, gbest_f)
            if stall >= 10 and gbest_err > p["success_tol"]:
                worst = np.argsort(pbest_f)[n // 2:]
                x[worst] = rng.uniform(lo, hi, size=(len(worst), 3))
                v[worst] = rng.uniform(-v_max, v_max, size=(len(worst), 3))
                pbest[worst] = x[worst]
                pbest_f[worst], pbest_err[worst] = cost(x[worst], target, p["penalty"], seed_theta, mu, extra, dh)
                evals += len(worst)
                stall = 0

        if gbest_err < p["tol"] and limit_violation(gbest)[0] == 0 and \
                (extra is None or extra(gbest[None])[0] == 0):
            break

    return IKResult(theta=gbest, error=gbest_err, iterations=it, history=history,
                    swarm_history=swarm_history,
                    evaluations=evals, cost=float(gbest_f))
