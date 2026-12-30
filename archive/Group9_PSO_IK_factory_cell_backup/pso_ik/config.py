"""Arm geometry, joint limits and PSO settings.

All lengths are in millimetres and all angles in radians (degrees in comments).
Change the numbers here once the group fixes the real arm dimensions; every
other module reads from this file.
"""
import numpy as np

# ---------------------------------------------------------------------------
# 3-DOF arm: base rotation (theta1), shoulder (theta2), elbow (theta3)
# ---------------------------------------------------------------------------
D1 = 100.0   # base height, mm (link 1 offset along z0)
A2 = 250.0   # upper arm length, mm (shoulder to elbow)
A3 = 200.0   # forearm length, mm (elbow to gripper / suction cup)

# Standard Denavit-Hartenberg table, one row per joint:
#   [theta_offset, d, a, alpha]
DH_TABLE = np.array([
    [0.0, D1, 0.0, np.pi / 2],   # joint 1: base rotation about z0
    [0.0, 0.0, A2, 0.0],         # joint 2: shoulder
    [0.0, 0.0, A3, 0.0],         # joint 3: elbow
])

# Joint limits [min, max] in radians
JOINT_LIMITS = np.deg2rad(np.array([
    [-170.0, 170.0],   # theta1 base
    [0.0, 180.0],      # theta2 shoulder
    [-150.0, 150.0],   # theta3 elbow
]))

# ---------------------------------------------------------------------------
# PSO settings (Table 2 of the proposal)
# ---------------------------------------------------------------------------
PSO = dict(
    swarm_size=30,       # about 30 particles
    max_iter=100,        # up to 100 iterations
    w_start=0.9,         # inertia weight decreases linearly 0.9 -> 0.4
    w_end=0.4,
    c1=1.8,              # cognitive coefficient (1.5 to 2.0)
    c2=1.8,              # social coefficient (1.5 to 2.0)
    penalty=1000.0,      # lambda in f = ||p_FK - p_target|| + lambda * P(theta)
    tol=0.01,            # stop early when error < tol (mm)
    v_max_frac=0.2,      # velocity clamp as fraction of each joint range
    max_restarts=2,      # re-run with a fresh swarm if error > success_tol
    success_tol=1.0,     # mm, same as SUCCESS_TOL_MM below
)

# Success criterion used for Objective (i)
SUCCESS_TOL_MM = 1.0
