import numpy as np
import pytest

from main import PICKUP, SLOTS, tray_path, run_tray
from pso_ik import tray_solvers


def test_nine_releases_and_return():
    points, releases = tray_path(400)
    np.testing.assert_allclose(points[releases], SLOTS)
    np.testing.assert_allclose(points[[0, -1]], [PICKUP, PICKUP])
    assert all(any(np.allclose(p, PICKUP) for p in points[a:b])
               for a, b in zip(releases, releases[1:]))


@pytest.mark.parametrize("method", ["PSO", "SA", "ACOR"])
def test_equal_budget_and_reproducibility(method, monkeypatch):
    calls = []
    fk = tray_solvers.forward_kinematics_batch

    def count(angles):
        calls.append(len(angles))
        return fk(angles)

    monkeypatch.setattr(tray_solvers, "forward_kinematics_batch", count)
    points = tray_path(100)[0][:12]
    first = run_tray(method, points, [11], 0)
    assert sum(calls) == 11 * 260
    assert first["max_mm"] < 1
    assert first["placement_mm"] == run_tray(method, points, [11], 0)["placement_mm"]
