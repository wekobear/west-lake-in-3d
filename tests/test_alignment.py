"""Small deterministic cases. Run with python -m unittest discover -s tests."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

import numpy as np
import shapely as sh
from pyproj import Transformer

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from lake_buildings import sample
from lake_rasters import LOCAL_TO_DEG, grid, triangle_z
from lake_vectors import comparison, rings
from plan_westlake_fetch import local
from westlake_geo import CORE, SKYLINE


class TestGeometry(unittest.TestCase):
    def test_project_axes_and_pixel_centers(self):
        self.assertEqual(local(120.14, 30.245), (0, 0))
        shape, tr = grid(SKYLINE, 10)
        self.assertTrue(tr.a > 0 and tr.e < 0)
        corners = [(0, 0), (shape[1], shape[0])]
        for pixel in corners:
            ll = LOCAL_TO_DEG @ tr @ pixel
            np.testing.assert_allclose(local(*ll), tr @ pixel, atol=1e-6)
            self.assertTrue(SKYLINE[0] <= ll[0] <= SKYLINE[2] and SKYLINE[1] <= ll[1] <= SKYLINE[3])
        self.assertEqual(grid(CORE, 10)[0], (774, 770))
        utm = Transformer.from_crs(4326, 32651, always_xy=True)
        np.testing.assert_allclose(utm.transform(120.14, 30.245), [224782.998, 3349395.522], atol=.01)

    def test_nested_lake_and_island(self):
        # Exterior 10×10, island 6×6, nested lake 2×2, all winding the same way.
        g = rings([list(sh.box(d, d, 10-d, 10-d).exterior.coords) for d in (0, 2, 4)])
        self.assertAlmostEqual(g.area, 68)
        self.assertFalse(g.contains(sh.Point(3, 3)))
        self.assertTrue(g.contains(sh.Point(5, 5)))
        with self.assertRaises(ValueError):
            rings([[(0, 0), (1, 0), (1, 1)]])

    def test_loss_vs_gain(self):
        d = comparison(sh.box(0, 0, 10, 10), sh.box(2, 0, 11, 10))
        self.assertEqual([d[k] for k in ("lost", "gained", "xor")], [20, 10, 30])

    def test_no_interpolation_across_water(self):
        v = np.array([[0.,0,1], [10.,0,11], [0.,10,21], [10.,10,31]])
        z = triangle_z(v, np.array([[0,1,2]]), np.array([[2.,3.], [9.,9.]]))
        self.assertAlmostEqual(z[0], 9)
        self.assertTrue(np.isnan(z[1]))

    def test_cnbh_native_cells_and_shift(self):
        ds = Mock()
        data = np.full((5, 5), 24., dtype="float32")
        data[1:4, 1:4] = 14.
        ds.read.return_value = np.ma.masked_invalid(data)
        p = sh.box(1, 1, 4, 4)
        row = sample(ds, p)
        self.assertTrue(row["usable"])
        self.assertEqual(row["shift_range"], [14., 14.])
        data[1:3, 1:4] = np.nan
        ds.read.return_value = np.ma.masked_invalid(data)
        row = sample(ds, p)
        self.assertEqual(row["valid"], 3)
        self.assertFalse(row["usable"])


if __name__ == "__main__":
    unittest.main()
