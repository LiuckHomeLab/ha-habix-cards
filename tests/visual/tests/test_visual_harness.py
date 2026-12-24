"""Test dell'harness stesso (senza browser): diff, widget XML, scenari.

Esecuzione: python3 -m unittest discover -s tests/visual/tests -v
Richiede Pillow (requirements.txt); senza, i test diff sono saltati.
"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import scenarios as scen  # noqa: E402
import widgets  # noqa: E402

try:
    from PIL import Image
    from diffing import compare
    HAS_PIL = True
except ImportError:
    HAS_PIL = False


@unittest.skipUnless(HAS_PIL, "Pillow non installata")
class TestDiff(unittest.TestCase):
    def _png(self, path, size=(40, 30), color=(20, 20, 20, 255)):
        Image.new("RGBA", size, color).save(path)
        return path

    def test_identical_ok(self):
        with tempfile.TemporaryDirectory() as tmp:
            a = self._png(Path(tmp) / "a.png")
            b = self._png(Path(tmp) / "b.png")
            result = compare(a, b)
            self.assertEqual(result.status, "ok")
            self.assertEqual(result.diff_pixels, 0)

    def test_small_delta_within_tolerance(self):
        with tempfile.TemporaryDirectory() as tmp:
            a = self._png(Path(tmp) / "a.png")
            b = self._png(Path(tmp) / "b.png", color=(30, 20, 20, 255))
            result = compare(a, b, channel_delta=24)
            self.assertEqual(result.status, "ok")
            self.assertEqual(result.max_delta, 10)

    def test_big_change_is_diff_and_writes_diff_image(self):
        with tempfile.TemporaryDirectory() as tmp:
            a = self._png(Path(tmp) / "a.png")
            b = self._png(Path(tmp) / "b.png", color=(240, 240, 240, 255))
            diff = Path(tmp) / "diff.png"
            result = compare(a, b, diff_out=diff)
            self.assertEqual(result.status, "diff")
            self.assertEqual(result.ratio, 1.0)
            self.assertTrue(diff.exists())

    def test_size_mismatch_always_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            a = self._png(Path(tmp) / "a.png", size=(40, 30))
            b = self._png(Path(tmp) / "b.png", size=(40, 31))
            self.assertEqual(compare(a, b).status, "size-mismatch")

    def test_missing_baseline(self):
        with tempfile.TemporaryDirectory() as tmp:
            b = self._png(Path(tmp) / "b.png")
            self.assertEqual(
                compare(Path(tmp) / "nope.png", b).status,
                "missing-baseline")


class TestScenarios(unittest.TestCase):
    def test_names_unique_and_groups_known(self):
        names = [s["name"] for s in scen.SCENARIOS]
        self.assertEqual(len(names), len(set(names)))
        for s in scen.SCENARIOS:
            self.assertIn(s["group"], scen.GROUPS)

    def test_cover_matrix_complete(self):
        names = {s["name"] for s in scen.SCENARIOS}
        for kind in ("awning", "shutter"):
            for pos in (0, 65, 100):
                self.assertIn(f"cover-{kind}-{pos}", names)


    def test_theme_matrix_complete(self):
        names = {s["name"] for s in scen.SCENARIOS}
        for style in ("neutra", "colorata", "originale"):
            for card in ("welcome", "stanza", "persona", "titolo"):
                for suffix in ("pc", "mobile"):
                    self.assertIn(f"tema-{style}-{card}-{suffix}", names)
            for state in ("disarmato", "armato"):
                for suffix in ("pc", "mobile"):
                    self.assertIn(
                        f"tema-{style}-allarme-{state}-{suffix}", names)
        themed = [s for s in scen.SCENARIOS
                  if s["name"].startswith("tema-")]
        self.assertEqual(len(themed), 36)
        for s in themed:
            # Stile dal tema, non da accent_style in configurazione.
            self.assertNotIn("accent_style", s["config"], s["name"])
            self.assertIn(s["theme_name"],
                          ("Habix Neutra", "Habix Colorata",
                           "Habix Originale"), s["name"])
            self.assertIn(s["width"], (390, 1100), s["name"])

    def test_widget_scenarios_have_texts(self):
        for s in scen.SCENARIOS:
            if s["kind"] == "widget":
                self.assertTrue(s["widget"]["texts"])


class TestWidgets(unittest.TestCase):
    def _fake_confirm(self, tmp: str) -> Path:
        root = Path(tmp)
        (root / "app/src/main/res/layout").mkdir(parents=True)
        (root / "app/src/main/res/drawable").mkdir(parents=True)
        (root / "app/src/main/res/xml").mkdir(parents=True)
        (root / "app/src/main/res/layout/widget_x.xml").write_text(
            '<LinearLayout xmlns:android='
            '"http://schemas.android.com/apk/res/android"'
            ' android:orientation="vertical"'
            ' android:background="@drawable/bg"'
            ' android:paddingStart="12dp">'
            '<TextView android:id="@+id/title"'
            ' android:layout_width="match_parent"'
            ' android:layout_height="22dp" android:text="Caricamento"'
            ' android:textSize="19sp" android:textStyle="bold"'
            ' android:textColor="#F5F5F5" android:maxLines="1"'
            ' android:ellipsize="end" /></LinearLayout>')
        (root / "app/src/main/res/drawable/bg.xml").write_text(
            '<shape xmlns:android='
            '"http://schemas.android.com/apk/res/android">'
            '<corners android:radius="20dp" />'
            '<solid android:color="#1B1C1E" />'
            '<stroke android:width="1dp" android:color="#2AFFFFFF" />'
            '</shape>')
        (root / "app/src/main/res/xml/widget_x_info.xml").write_text(
            '<appwidget-provider xmlns:android='
            '"http://schemas.android.com/apk/res/android"'
            ' android:minWidth="250dp" android:minHeight="110dp" />')
        return root

    def test_layout_parsed_and_text_replaced(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = self._fake_confirm(tmp)
            html = widgets.widget_html(root, "widget_x.xml",
                                       {"title": "Umido e secco"})
            self.assertIn("Umido e secco", html)
            self.assertNotIn("Caricamento", html)
            self.assertIn("background:#1B1C1E", html)
            self.assertIn("border-radius:20px", html)
            self.assertIn("font-size:19px", html)

    def test_widget_size_from_info(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = self._fake_confirm(tmp)
            self.assertEqual(
                widgets.widget_size(root, "widget_x_info.xml"), (250, 110))

    def test_color_alpha(self):
        self.assertEqual(widgets._color("#2AFFFFFF"),
                         "rgba(255,255,255,0.165)")
        self.assertEqual(widgets._color("#1B1C1E"), "#1B1C1E")


if __name__ == "__main__":
    unittest.main()
