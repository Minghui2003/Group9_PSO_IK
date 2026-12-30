"""Three ways to minimise the same gripper position error."""
import numpy as np

from .kinematics import forward_kinematics_batch

SIZE = 20
ROUNDS = 12


def solve(method, target, low, high, prediction, start_rng, rng):
    def error(angles):
        return np.linalg.norm(forward_kinematics_batch(angles) - target, axis=1)

    # The same random fractions and constant-speed prediction for every method.
    angles = start_rng.uniform(low, high, (SIZE, 3))
    angles[0] = np.clip(prediction, low, high)
    if method == "PSO":
        return pso(angles, error, low, high, rng)
    if method == "SA":
        return anneal(angles, error, low, high, rng)
    if method == "ACOR":
        return acor(angles, error, low, high, rng)
    raise ValueError(method)


def anneal(angles, error, low, high, rng, trace=None):
    # Run 20 independent searches together. Each keeps its own current pose.
    scores = error(angles)
    best = angles[scores.argmin()].copy()
    best_error = scores.min()
    temperature = max(float(scores.std()), 1e-9)  # same units as error (mm)
    step_size = 0.25 * (high - low)

    for _ in range(ROUNDS):
        trial = np.clip(angles + rng.normal(size=angles.shape) * step_size, low, high)
        trial_scores = error(trial)
        increase = np.maximum(trial_scores - scores, 0)
        accept = rng.random(len(scores)) < np.exp(-increase / temperature)
        angles[accept] = trial[accept]
        scores[accept] = trial_scores[accept]
        if trace is not None:
            trace.append((angles.copy(), trial.copy(), accept.copy(), temperature))

        winner = scores.argmin()
        if scores[winner] < best_error:
            best = angles[winner].copy()
            best_error = scores[winner]
        temperature *= 0.7
        step_size *= 0.8
    return best


def acor(angles, error, low, high, rng):
    scores = error(angles)
    weights = np.exp(-0.5 * (np.arange(SIZE) / (0.2 * SIZE))**2)
    probabilities = weights / weights.sum()
    for _ in range(ROUNDS):
        parents = angles[scores.argsort()]
        centres = parents[rng.choice(SIZE, SIZE, p=probabilities)]
        distances = np.abs(centres[:, None, :] - parents)
        spread = 0.85 * distances.sum(axis=1) / (SIZE - 1)
        children = rng.normal(centres, spread)
        children = np.clip(children, low, high)
        angles = np.vstack((angles, children))
        scores = np.concatenate((scores, error(children)))
        keep = scores.argsort()[:SIZE]
        angles, scores = angles[keep], scores[keep]
    return angles[0]


def pso(angles, error, low, high, rng, trace=None):
    velocity = np.zeros_like(angles)
    personal = angles.copy()
    scores = error(personal)
    best = personal[scores.argmin()].copy()

    if trace is not None:
        trace.append(angles.copy())
    for step in range(ROUNDS):
        inertia = 0.9 - 0.5 * step / (ROUNDS - 1)
        memory = rng.random(angles.shape) * (personal - angles)
        social = rng.random(angles.shape) * (best - angles)
        velocity = inertia * velocity + 1.5 * memory + 1.5 * social
        angles = np.clip(angles + velocity, low, high)

        if trace is not None:
            trace.append(angles.copy())
        current = error(angles)
        improved = current < scores
        personal[improved] = angles[improved]
        scores[improved] = current[improved]
        best = personal[scores.argmin()].copy()
    return best
