"""Test statici: ogni card ha editor, stub, schema; versioni allineate."""

import json
import pathlib
import re
import unittest

_ROOT = pathlib.Path(__file__).resolve().parent.parent
_FRONTEND = _ROOT / "custom_components" / "jarvis_cards" / "frontend"

CARD_TYPES = [
    "jarvis-collapsible-card", "jarvis-welcome-card", "jarvis-room-card",
    "jarvis-person-card", "jarvis-title-card", "jarvis-camera-card",
    "jarvis-preset-chips", "jarvis-status-card", "jarvis-chips-card",
    "jarvis-tabs-card", "jarvis-grid-card", "jarvis-light-card",
    "jarvis-alarm-card", "jarvis-alarm-detail-card",
]


def _all_js():
    return {p.name: p.read_text() for p in _FRONTEND.glob("*.js")}


class CardsStaticTest(unittest.TestCase):
    def test_every_card_defined_with_editor_and_stub(self):
        files = _all_js()
        joined = "\n".join(files.values())
        editors = files["jarvis-editors.js"]
        for card in CARD_TYPES:
            self.assertIn(f'customElements.define("{card}"', joined, card)
            self.assertIn(f'document.createElement("{card}-editor")', joined, card)
            self.assertIn(f'"{card}-editor":', editors, card)
        # getStubConfig per ogni card (14 definizioni nelle card).
        stubs = sum(
            text.count("static getStubConfig")
            for name, text in files.items() if name != "jarvis-editors.js"
        )
        self.assertEqual(stubs, len(CARD_TYPES))

    def test_versions_aligned(self):
        manifest = json.loads(
            (_ROOT / "custom_components" / "jarvis_cards" / "manifest.json")
            .read_text())
        const = (_ROOT / "custom_components" / "jarvis_cards" / "const.py").read_text()
        version = re.search(r'VERSION = "([^"]+)"', const).group(1)
        self.assertEqual(manifest["version"], version)
        self.assertTrue((_ROOT / f"RELEASE-{version}.md").exists(),
                        f"manca RELEASE-{version}.md")
        # Ogni file frontend è registrato in CARD_URLS (cache ?v=VERSION).
        for name in _all_js():
            self.assertIn(f'"/jarvis_cards/{name}"', const, name)

    def test_grid_container_breakpoints(self):
        files = _all_js()
        generic = files["jarvis-generic-cards.js"]
        editors = files["jarvis-editors.js"]
        self.assertIn("container_breakpoints", generic)
        self.assertIn("new ResizeObserver", generic)
        self.assertIn('name: "container_breakpoints"', editors)

    def test_camera_fullscreen(self):
        files = _all_js()
        generic = files["jarvis-generic-cards.js"]
        editors = files["jarvis-editors.js"]
        self.assertIn("jarvis-camera-fullscreen", generic)
        self.assertIn("requestFullscreen", generic)
        self.assertIn("c.fullscreen!==false", generic)
        self.assertIn('name: "fullscreen"', editors)

    def test_no_personal_defaults(self):
        joined = "\n".join(_all_js().values())
        # Nessun servizio di notifica personale di default nelle card.


if __name__ == "__main__":
    unittest.main()
