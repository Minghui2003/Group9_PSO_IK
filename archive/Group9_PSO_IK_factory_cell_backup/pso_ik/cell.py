"""Pick-and-place factory cell with an obstacle.

Layout (top view, robot base at the origin, all units mm):

            y
            ^
     tray   |   [ 3 x 4 pockets ]     place side   (y = +220)
            |
     base O-+------[ PILLAR ]------>  x            (guard post / camera mast)
            |
  conveyor  |  ===== parts arrive here =====       pick side    (y = -220)

Every cycle the arm picks a part from the conveyor and puts it in the next
free tray pocket. The pillar stands between the two stations, so a simple
"move all joints straight to the goal" motion would swing the arm through it.

PSO is used at two levels, both working only from forward kinematics:

1. Obstacle-aware IK: Equation (1) plus a collision penalty, so the joint
   solution for every pick/place point keeps the links clear of the pillar,
   conveyor and tray.
2. Path planning: a second PSO searches for two joint-space via points
   between the stations that give the shortest motion time with no collision.
"""
from dataclasses import dataclass

import numpy as np

from .config import A3, JOINT_LIMITS, PSO
from .kinematics import joint_positions_batch, limit_violation
from .pso import solve_ik
from .trajectory import line_path


# ---------------------------------------------------------------------------
# Cell layout
# ---------------------------------------------------------------------------
@dataclass
class Box:
    name: str
    lo: np.ndarray
    hi: np.ndarray
    gripper_ok: bool = False   # gripper tip may touch it (conveyor, tray)


LINK_RADIUS = 20.0    # links modelled as capsules of this radius (mm)
SAFETY = 10.0         # required free distance on top of the radius (mm)
GRIPPER_LEN = 60.0    # last part of the forearm that is the gripper (mm)

PART_H = 30.0                         # part height
CONVEYOR_TOP = 40.0
TRAY_TOP = 20.0
APPROACH = 80.0                       # approach / retreat height above a point

PICK = np.array([330.0, -220.0, CONVEYOR_TOP + PART_H])   # grip point on conveyor
TRAY_CENTER = np.array([260.0, 210.0])
TRAY_ROWS, TRAY_COLS, PITCH = 3, 4, 45.0

OBSTACLES = [
    Box("Pillar", np.array([290.0, -40.0, 0.0]), np.array([370.0, 40.0, 260.0])),
    Box("Conveyor", np.array([180.0, -270.0, 0.0]), np.array([480.0, -170.0, CONVEYOR_TOP]), True),
    Box("Tray", np.array([160.0, 150.0, 0.0]), np.array([360.0, 270.0, TRAY_TOP]), True),
    Box("Floor", np.array([-1000.0, -1000.0, -200.0]), np.array([1000.0, 1000.0, 0.0]), True),
]

# Motion limits used for cycle-time estimates
JOINT_VMAX = np.deg2rad(150.0)   # rad/s
JOINT_AMAX = np.deg2rad(500.0)   # rad/s^2
CART_VMAX = 300.0                # mm/s for straight approach/retreat moves
CART_AMAX = 2000.0               # mm/s^2
GRIP_TIME = 0.25                 # s to close or open the gripper

# Home pose (elbow up, facing +x). The first IK is pulled toward it, so the
# arm works facing the stations instead of reaching back over its head.
HOME = np.deg2rad(np.array([0.0, 60.0, -90.0]))

PLANNER = dict(swarm_size=40, max_iter=150, n_via=2, samples_per_seg=14,
               collision_weight=0.2, max_restarts=2)


def tray_pockets():
    """Place points (grip height) for the 12 tray pockets, row by row."""
    pts = []
    for r in range(TRAY_ROWS):
        for c in range(TRAY_COLS):
            x = TRAY_CENTER[0] + (c - (TRAY_COLS - 1) / 2) * PITCH
            y = TRAY_CENTER[1] + (r - (TRAY_ROWS - 1) / 2) * PITCH
            pts.append([x, y, TRAY_TOP + PART_H])
    return np.array(pts)


# ---------------------------------------------------------------------------
# Collision checking
# ---------------------------------------------------------------------------
_S = np.linspace(0.0, 1.0, 9)
_S_FORE = np.linspace(0.0, 1.0 - GRIPPER_LEN / A3, 7)


def _link_points(thetas):
    """Sample points along the upper arm and forearm: (N, M, 3), and a mask of
    which samples belong to the gripper zone."""
    J = joint_positions_batch(thetas)
    sh, el, ee = J[:, 1:2], J[:, 2:3], J[:, 3:4]
    upper = sh + _S[None, :, None] * (el - sh)
    fore = el + _S[None, :, None] * (ee - el)
    pts = np.concatenate([upper, fore], axis=1)
    # forearm samples beyond (1 - GRIPPER_LEN/A3) are the gripper
    grip = np.concatenate([np.zeros(len(_S), bool), _S > 1.0 - GRIPPER_LEN / A3])
    return pts, grip


def clearance(thetas, obstacles=OBSTACLES):
    """Smallest free distance (mm) between the arm surface and any obstacle,
    one value per row of thetas. Negative means the arm is inside it."""
    thetas = np.atleast_2d(thetas)
    pts, grip = _link_points(thetas)
    best = np.full(len(thetas), np.inf)
    for b in obstacles:
        q = pts[:, ~grip] if b.gripper_ok else pts
        # signed distance to the box: positive outside, negative inside
        e = np.maximum(b.lo - q, q - b.hi)
        d = np.linalg.norm(np.maximum(e, 0.0), axis=2) + np.minimum(e.max(axis=2), 0.0)
        best = np.minimum(best, d.min(axis=1) - LINK_RADIUS)
    return best


def collision_penalty(thetas, obstacles=OBSTACLES):
    """Penalty (mm) added to the PSO cost: how far each configuration is
    inside the safety zone. Zero when the arm is clear."""
    return np.maximum(SAFETY - clearance(thetas, obstacles), 0.0)


# ---------------------------------------------------------------------------
# Motion-time model
# ---------------------------------------------------------------------------
def trapezoid_time(dist, vmax, amax):
    """Time to travel `dist` from rest to rest with a trapezoidal speed profile."""
    dist = np.asarray(dist, float)
    t_tri = 2 * np.sqrt(dist / amax)
    t_trap = dist / vmax + vmax / amax
    return np.where(dist > vmax ** 2 / amax, t_trap, t_tri)


def joint_path_length(vertices):
    """Path length in joint space (largest joint motion per segment, rad).
    vertices: (..., K, 3)."""
    return np.abs(np.diff(vertices, axis=-2)).max(axis=-1).sum(axis=-1)


def sample_polyline(vertices, per_seg):
    """Sample a joint-space polyline. vertices (N, K, 3) -> (N, (K-1)*per_seg+1, 3)."""
    s = np.linspace(0, 1, per_seg, endpoint=False)[None, None, :, None]
    a, b = vertices[:, :-1, None, :], vertices[:, 1:, None, :]
    pts = (a + s * (b - a)).reshape(len(vertices), -1, 3)
    return np.concatenate([pts, vertices[:, -1:, :]], axis=1)


# ---------------------------------------------------------------------------
# Level 2: PSO path planner around the obstacle
# ---------------------------------------------------------------------------
def pso_minimize(fun, lo, hi, rng, swarm_size=40, max_iter=150, seeds=None):
    """Standard PSO (linear inertia 0.9 -> 0.4, c1 = c2 = 1.8) for any cost
    function fun: (N, D) -> (N,). Returns (best_x, best_f, history)."""
    p = PSO
    D = len(lo)
    span = hi - lo
    v_max = p["v_max_frac"] * span
    x = rng.uniform(lo, hi, size=(swarm_size, D))
    if seeds is not None:
        x[:len(seeds)] = seeds
    v = rng.uniform(-v_max, v_max, size=x.shape)
    f = fun(x)
    pbest, pbest_f = x.copy(), f.copy()
    g = np.argmin(f)
    gbest, gbest_f = x[g].copy(), f[g]
    history = [float(gbest_f)]
    for it in range(max_iter):
        w = p["w_start"] - (p["w_start"] - p["w_end"]) * it / max(1, max_iter - 1)
        r1, r2 = rng.random(x.shape), rng.random(x.shape)
        v = np.clip(w * v + p["c1"] * r1 * (pbest - x) + p["c2"] * r2 * (gbest - x), -v_max, v_max)
        x = x + v
        f = fun(x)
        imp = f < pbest_f
        pbest[imp], pbest_f[imp] = x[imp], f[imp]
        g = np.argmin(pbest_f)
        if pbest_f[g] < gbest_f:
            gbest, gbest_f = pbest[g].copy(), pbest_f[g]
        history.append(float(gbest_f))
    return gbest, float(gbest_f), history


def plan_transfer(theta_a, theta_b, rng, cfg=PLANNER):
    """Find via points so the joint path theta_a -> vias -> theta_b is
    collision-free and as fast as possible.

    Cost of a candidate path = motion time (s)
                               + w_c * total collision penalty (mm)
                               + joint-limit penalty
    """
    k, per = cfg["n_via"], cfg["samples_per_seg"]
    lo = np.tile(JOINT_LIMITS[:, 0], k)
    hi = np.tile(JOINT_LIMITS[:, 1], k)

    def build(x):
        vias = x.reshape(len(x), k, 3)
        return np.concatenate([np.repeat(theta_a[None, None], len(x), 0), vias,
                               np.repeat(theta_b[None, None], len(x), 0)], axis=1)

    def fun(x):
        verts = build(x)
        pts = sample_polyline(verts, per)
        pen = collision_penalty(pts.reshape(-1, 3)).reshape(len(x), -1).sum(axis=1)
        t = trapezoid_time(joint_path_length(verts), JOINT_VMAX, JOINT_AMAX)
        lim = limit_violation(x.reshape(-1, 3)).reshape(len(x), k).sum(axis=1)
        return t + cfg["collision_weight"] * pen + 1000.0 * lim

    # seed one particle with the direct path (vias on the straight line)
    direct = np.concatenate([theta_a + (j + 1) / (k + 1) * (theta_b - theta_a) for j in range(k)])
    best = None
    for _ in range(cfg["max_restarts"] + 1):
        x, f, hist = pso_minimize(fun, lo, hi, rng, cfg["swarm_size"], cfg["max_iter"], seeds=direct[None])
        verts = build(x[None])[0]
        path = sample_polyline(verts[None], per)[0]
        res = dict(vertices=verts, path=path, cost=f, history=hist,
                   time=float(trapezoid_time(joint_path_length(verts), JOINT_VMAX, JOINT_AMAX)),
                   min_clearance=float(clearance(path).min()))
        if best is None or (res["min_clearance"] >= SAFETY - 1e-6, -res["time"]) > \
                (best["min_clearance"] >= SAFETY - 1e-6, -best["time"]):
            best = res
        if best["min_clearance"] >= SAFETY - 1e-6:
            break
    return best


def direct_move(theta_a, theta_b, per=40):
    """Baseline: all joints move straight to the goal at the same time."""
    verts = np.stack([theta_a, theta_b])[None]
    path = sample_polyline(verts, per)[0]
    return dict(path=path, time=float(trapezoid_time(joint_path_length(verts[0]), JOINT_VMAX, JOINT_AMAX)),
                min_clearance=float(clearance(path).min()))


# ---------------------------------------------------------------------------
# Level 1: obstacle-aware PSO IK and straight approach moves
# ---------------------------------------------------------------------------
IK_PARAMS = dict(extra_cost=lambda th: 5.0 * collision_penalty(th), mu=20.0, min_runs=3)


def ik(point, rng, seed=None):
    return solve_ik(point, rng=rng, seed_theta=seed, params=IK_PARAMS)


def straight_move(p_from, p_to, theta_start, rng, n=8):
    """Vertical approach/retreat: track a straight line with PSO IK."""
    pts = line_path(p_from, p_to, n)
    thetas, errs, seed = [theta_start], [0.0], theta_start
    for p in pts[1:]:
        r = ik(p, rng, seed)
        thetas.append(r.theta); errs.append(r.error); seed = r.theta
    thetas = np.array(thetas)
    dist = np.linalg.norm(np.asarray(p_to) - np.asarray(p_from))
    return dict(path=thetas, errors=np.array(errs),
                time=float(trapezoid_time(dist, CART_VMAX, CART_AMAX)),
                min_clearance=float(clearance(thetas).min()))


# ---------------------------------------------------------------------------
# Full cell simulation
# ---------------------------------------------------------------------------
def simulate_cell(rng, n_parts=None, fps=25):
    """Run the whole pick-and-place job. Returns per-cycle statistics and an
    animation timeline (joint angles per frame)."""
    pockets = tray_pockets()
    n_parts = n_parts or len(pockets)
    up = np.array([0, 0, APPROACH])

    # IK for the fixed points (pick side)
    th_above_pick = ik(PICK + up, rng, seed=HOME).theta
    pick_down = straight_move(PICK + up, PICK, th_above_pick, rng)
    th_pick = pick_down["path"][-1]

    cycles, frames = [], []
    current = th_above_pick

    def add_frames(path, duration, phase, hold, placed):
        """Resample a joint path into animation frames with smooth easing."""
        n = max(2, int(np.ceil(duration * fps)))
        seg = np.linalg.norm(np.diff(path, axis=0), axis=1)
        s_path = np.concatenate([[0], np.cumsum(seg)])
        s_path = s_path / s_path[-1] if s_path[-1] > 0 else np.linspace(0, 1, len(path))
        u = np.linspace(0, 1, n)
        u = u * u * (3 - 2 * u)            # smoothstep: accelerate then brake
        for ui in u[1:]:
            th = np.array([np.interp(ui, s_path, path[:, j]) for j in range(3)])
            frames.append(dict(t=np.round(th, 4).tolist(), ph=phase, h=hold, n=placed))

    frames.append(dict(t=np.round(current, 4).tolist(), ph="Start", h=0, n=0))
    for k in range(n_parts):
        place = pockets[k]
        r_ap = ik(place + up, rng, seed=current)
        th_above_place = r_ap.theta
        place_down = straight_move(place + up, place, th_above_place, rng)

        transfer = plan_transfer(th_above_pick, th_above_place, rng)
        back = plan_transfer(th_above_place, th_above_pick, rng)
        direct_t = direct_move(th_above_pick, th_above_place)
        direct_b = direct_move(th_above_place, th_above_pick)

        steps = [
            ("Descend to pick", pick_down["path"], pick_down["time"], 0),
            ("Grip", np.stack([th_pick, th_pick]), GRIP_TIME, 1),
            ("Lift", pick_down["path"][::-1], pick_down["time"], 1),
            ("Transfer (PSO path)", transfer["path"], transfer["time"], 1),
            ("Descend to place", place_down["path"], place_down["time"], 1),
            ("Release", np.stack([place_down["path"][-1]] * 2), GRIP_TIME, 0),
            ("Retreat", place_down["path"][::-1], place_down["time"], 0),
            ("Return (PSO path)", back["path"], back["time"], 0),
        ]
        cycle_time = sum(s[2] for s in steps)
        for name, path, t, hold in steps:
            add_frames(path, t, name, hold, k + (1 if name in ("Release", "Retreat", "Return (PSO path)") else 0))

        all_paths = np.concatenate([s[1] for s in steps])
        ik_errs = np.concatenate([pick_down["errors"], place_down["errors"], [r_ap.error]])
        cycles.append(dict(
            part=k + 1,
            place=np.round(place, 1).tolist(),
            cycle_time_s=float(cycle_time),
            transfer_time_s=transfer["time"] + back["time"],
            direct_time_s=direct_t["time"] + direct_b["time"],
            min_clearance_mm=float(clearance(all_paths).min()),
            direct_min_clearance_mm=min(direct_t["min_clearance"], direct_b["min_clearance"]),
            max_ik_error_mm=float(ik_errs.max()),
            planner_history=transfer["history"],
            transfer_vias=np.round(transfer["vertices"], 4).tolist(),
        ))
        current = th_above_pick

    ct = np.array([c["cycle_time_s"] for c in cycles])
    summary = dict(
        n_parts=n_parts,
        mean_cycle_time_s=float(ct.mean()),
        parts_per_minute=float(60.0 / ct.mean()),
        total_time_s=float(ct.sum()),
        collision_free_cycles=int(sum(c["min_clearance_mm"] >= SAFETY - 1e-6 for c in cycles)),
        min_clearance_mm=float(min(c["min_clearance_mm"] for c in cycles)),
        direct_moves_colliding=int(sum(c["direct_min_clearance_mm"] < 0 for c in cycles)),
        direct_worst_penetration_mm=float(-min(c["direct_min_clearance_mm"] for c in cycles)),
        mean_detour_time_s=float(np.mean([c["transfer_time_s"] - c["direct_time_s"] for c in cycles])),
        max_ik_error_mm=float(max(c["max_ik_error_mm"] for c in cycles)),
    )
    layout = dict(
        obstacles=[dict(name=b.name, lo=b.lo.tolist(), hi=b.hi.tolist())
                   for b in OBSTACLES if b.name != "Floor"],
        pick=PICK.tolist(), pockets=pockets.tolist(), part_h=PART_H,
        link_radius=LINK_RADIUS, safety=SAFETY, fps=fps,
    )
    return dict(summary=summary, cycles=cycles, frames=frames, layout=layout)
