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
    "jarvis-alarm-card", "jarvis-alarm-detail-card", "jarvis-shopping-card",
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
        # getStubConfig per ogni card (15 definizioni nelle card).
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

    def test_no_personal_defaults(self):
        joined = "\n".join(_all_js().values())
        # notify senza default personale (solo esempi nei testi);
        # lookup barcode solo opt-in.
        self.assertIsNone(re.search(
            r"notify_services?\s*[:=][^\n]*famiglia", joined))
        shopping = _all_js()["jarvis-shopping-card.js"]
        self.assertIn("this._config.barcode_lookup===true", shopping)


if __name__ == "__main__":
    unittest.main()
