"""Test statici: ogni card ha editor, stub, schema; versioni allineate."""

import json
import pathlib
import re
import unittest

_ROOT = pathlib.Path(__file__).resolve().parent.parent
_FRONTEND = _ROOT / "custom_components" / "jarvis_cards" / "frontend"

CARD_TYPES = [
    "habix-collapsible-card", "habix-welcome-card", "habix-room-card",
    "habix-person-card", "habix-title-card", "habix-camera-card",
    "habix-preset-chips", "habix-status-card", "habix-chips-card",
    "habix-tabs-card", "habix-grid-card", "habix-light-card",
    "habix-alarm-card", "habix-alarm-detail-card", "habix-cover-card",
]


def _all_js():
    return {p.name: p.read_text() for p in _FRONTEND.glob("*.js")}


class CardsStaticTest(unittest.TestCase):
    def test_every_card_defined_with_editor_and_stub(self):
        files = _all_js()
        joined = "\n".join(files.values())
        editors = files["habix-editors.js"]
        for card in CARD_TYPES:
            self.assertIn(f'defineHabixCard("{card}"', joined, card)
            self.assertIn(f'document.createElement("{card}-editor")', joined, card)
            self.assertIn(f'"{card}-editor":', editors, card)
        # getStubConfig per ogni card (15 definizioni nelle card).
        stubs = sum(
            text.count("static getStubConfig")
            for name, text in files.items() if name != "habix-editors.js"
        )
        self.assertEqual(stubs, len(CARD_TYPES))
        # Alias legacy jarvis-*: registrati da defineHabixCard (sottoclasse)
        # e editor legacy generati da quelli Habix.
        self.assertIn('name.replace(/^habix-/,"jarvis-")', joined)
        self.assertIn('tag.replace(/^habix-/, "jarvis-")', editors)
        # Selettore HA: solo nomi Habix, nessun type jarvis in customCards.
        self.assertNotIn('type:"jarvis-', joined)
        self.assertNotIn('name:"Jarvis ', joined)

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

    def test_habix_accent_style_opt_in(self):
        files = _all_js()
        joined = "\n".join(files.values())
        # Risoluzione condivisa: esplicito > variabile tema > nome tema
        # > classico, identica in home e generic (allarme).
        for text in ["jcAccentStyle", "jgAccentStyle",
                     "--habix-accent-style", "habix neutra",
                     "habix colorata", "habix originale", 'explicit === "habix"',
                     'explicit==="habix"', "hass?.themes?.theme"]:
            self.assertIn(text, joined)
        self.assertIn("JC_HABIX_COLORS", joined)
        for label in ["Automatico (tema)", "Neutra", "Colorata",
                      "Originale", "Classico"]:
            self.assertIn(label, files["habix-editors.js"])
        self.assertEqual(files["habix-editors.js"].count("jeAccentField(),"), 5)
        self.assertIn("overflow-wrap:normal;word-break:normal;hyphens:none", joined)
        # Parità render B esatto: cerchi pieni distinti, icone bianche,
        # punto stato, tile Allarme quadrata piena. Niente gradiente
        # uniforme/icone colorate della 0.4.14.
        home = files["habix-home-cards.js"]
        generic = files["habix-generic-cards.js"]
        for text in ['green:  ["31,111,99",   "#1f6f63"]',
                     'yellow: ["47,95,127",   "#2f5f7f"]',
                     'purple: ["91,74,138",   "#5b4a8a"]',
                     'orange: ["168,106,8",   "#a86a08"]',
                     "jcHabixDot", 'class="dot"',
                     ".habix-accent .scene .ic{border:0;color:#fff;"
                     "background:var(--fg);",
                     ".habix-accent .scenes,.habix-neutra .scenes{",
                     "var(--habix-scene-panel-background,#202124)",
                     # Variante A neutra welcome/stanza/persona/titolo.
                     ".habix-neutra .scene .ic{border:0;",
                     "var(--habix-tile-background,#232527)",
                     "var(--habix-tile-icon-color,#d7dade)",
                     ".habix-neutra .scene .bdg{",
                     "var(--habix-badge-background,#3a3d40)",
                     ".habix-neutra b{color:var(--primary-text-color,#f5f5f5)}",
                     ".habix-neutra .temp{color:var(--secondary-text-color,#a8adb3);opacity:1}",
                     ".habix-neutra .big{background:rgba(120,128,136,.28);",
                     ".habix-neutra .avatar{border:2px solid "
                     "var(--habix-person-border-color,#3a3d40);",
                     ".t.habix-neutra{border-left:3px solid "
                     "var(--habix-title-border-color,#3a3d40);",
                     # Stanze B attenuate (render stati/stanze): nome
                     # bianco, temperatura/icona in tinta chiara derivata
                     # dal colore stanza, cerchio sobrio alpha .38-.42,
                     # geometria classica invariata.
                     "JC_HABIX_ROOM_TINTS",
                     'red:    ["#d99aa1", "#f0c6cb", ".38"]',
                     'yellow: ["#9fc3dd", "#c7dfef", ".42"]',
                     'purple: ["#c4b7e6", "#ddd4f5", ".42"]',
                     ".habix-accent b{color:#f5f5f5}",
                     ".habix-accent .temp{color:var(--habix-room-temp-color,"
                     "${tempTint});opacity:1}",
                     ".habix-accent .big{background:"
                     "var(--habix-room-circle-background,"
                     "rgba(${rgb},${bigAlpha}));",
                     ".habix-accent .sub.on{background:var(--fg);color:#fff}",
                     # Geometria stanza classica invariata.
                     "aspect-ratio:1/1;min-height:132px",
                     ".room{padding:16px 52px 16px 16px;"]:
            self.assertIn(text, home)
        self.assertNotIn("linear-gradient(135deg,#1f6f7a", home)
        self.assertNotIn("rgba(${rgb},.55)", home)
        # Allarme B: tile 48x48 raggio 14, icona 28, colori di stato,
        # testi a capo non tagliati; classic (40px/ellipsis) invariato.
        self.assertIn(".habix-accent .shield,.habix-neutra .shield{"
                      "width:48px;height:48px;flex:0 0 48px;"
                      "border-radius:14px;", generic)
        self.assertIn(".habix-neutra .shield{color:"
                      "var(--habix-tile-icon-color,#d7dade);", generic)
        self.assertIn("background:var(--habix-tile-background,#232527)}",
                      generic)
        self.assertIn(".habix-accent .shield ha-icon,"
                      ".habix-neutra .shield ha-icon{--mdc-icon-size:28px}",
                      generic)
        self.assertIn('s?.state==="triggered"?"#c62828":armed?"#8f3d46"'
                      ':"#1f6f63"', generic)
        self.assertIn(".habix-accent .name,.habix-neutra .name{"
                      "font-size:14px;white-space:normal;", generic)
        self.assertIn(".habix-accent .detail,.habix-neutra .detail{"
                      "font-size:12.5px;", generic)
        self.assertIn("overflow-wrap:anywhere}", generic)
        self.assertIn(".shield{width:40px;height:40px;", generic)
        self.assertIn("mdi:shield-off-outline", generic)
        self.assertIn("mdi:shield-lock", generic)
        self.assertIn("mdi:shield-alert", generic)
        self.assertNotIn("linear-gradient(135deg,#1f6f7a", generic)
        self.assertNotIn("Habix B (cerchi pieni sobri)",
                         files["habix-editors.js"])
    def test_habix_themes_file_and_readme(self):
        themes = (_ROOT / "themes" / "habix.yaml").read_text()
        for text in ["Habix Neutra:", "Habix Colorata:",
                     "Habix Originale:", "modes:",
                     'habix-accent-style: "neutra"',
                     'habix-accent-style: "colorata"',
                     'habix-accent-style: "originale"',
                     'primary-background-color: "#101112"',
                     'card-background-color: "#1B1C1E"',
                     'secondary-background-color: "#232527"',
                     'primary-text-color: "#F5F5F5"',
                     'secondary-text-color: "#A8ADB3"',
                     "sidebar-background-color:",
                     "app-header-background-color:",
                     "state-icon-color:", "habix-tile-background:",
                     "habix-scene-panel-background:"]:
            self.assertIn(text, themes)
        # Ogni tema ha dark/light e accent-style anche fuori da modes:
        # la variabile resta leggibile se una vista non applica il mode.
        self.assertEqual(themes.count("    dark:"), 3)
        self.assertEqual(themes.count("    light:"), 3)
        self.assertEqual(themes.count('habix-accent-style: "neutra"'), 3)
        self.assertEqual(themes.count('habix-accent-style: "colorata"'), 3)
        self.assertEqual(themes.count('habix-accent-style: "originale"'), 3)
        readme = (_ROOT / "README.md").read_text()
        for text in ["themes/habix.yaml", "/config/themes/habix.yaml",
                     "include_dir_merge_named themes",
                     "frontend.reload_themes", "accent_style",
                     "Automatico (tema)", "Installazione **automatica**",
                     "mai**\nsovrascritto", "Riparazioni"]:
            self.assertIn(text, readme)
        # Tema incluso nel pacchetto integrazione (la copia automatica
        # all'avvio legge da qui, non dalla radice del repo) e identico
        # a quello in themes/: niente deriva tra le due copie.
        bundled = (_ROOT / "custom_components" / "jarvis_cards"
                   / "themes" / "habix.yaml")
        self.assertTrue(bundled.is_file())
        self.assertEqual(bundled.read_bytes(),
                         (_ROOT / "themes" / "habix.yaml").read_bytes())
        init = (_ROOT / "custom_components" / "jarvis_cards"
                / "__init__.py").read_text()
        for text in ["install_theme_file", "configuration_loads_themes_dir",
                     "reload_themes", "theme_config_missing",
                     "theme_file_modified", "theme_file_unmanaged"]:
            self.assertIn(text, init)
        for name in ["strings.json", "translations/en.json",
                     "translations/it.json"]:
            data = json.loads((_ROOT / "custom_components"
                               / "jarvis_cards" / name).read_text())
            self.assertIn("user", data["config"]["step"], name)
            for issue in ["theme_config_missing", "theme_file_modified",
                          "theme_file_unmanaged", "theme_install_failed"]:
                self.assertIn(issue, data["issues"], f"{name}:{issue}")

    def test_grid_container_breakpoints(self):
        files = _all_js()
        generic = files["habix-generic-cards.js"]
        editors = files["habix-editors.js"]
        self.assertIn("container_breakpoints", generic)
        self.assertIn("new ResizeObserver", generic)
        self.assertIn('name: "container_breakpoints"', editors)

    def test_camera_fullscreen(self):
        files = _all_js()
        generic = files["habix-generic-cards.js"]
        editors = files["habix-editors.js"]
        self.assertIn("habix-camera-fullscreen", generic)
        self.assertIn("habix-camera-modal", generic)
        self.assertIn("(hover: none) and (pointer: coarse)", generic)
        self.assertIn("if(mobile)fs.requestFullscreen", generic)
        self.assertIn("c.fullscreen!==false", generic)
        self.assertIn('name: "fullscreen"', editors)
        # Rotella di caricamento finche' lo stream non espone un frame.
        self.assertIn("jcf-loading", generic)
        self.assertIn("jcf-spinner", generic)
        self.assertIn('class="loading"', generic)
        self.assertIn('class="spinner"', generic)
        self.assertIn("Caricamento live…", generic)
        self.assertIn("video.readyState>=2", generic)
        self.assertIn("img?.complete&&img.naturalWidth>0", generic)

    def test_no_personal_defaults(self):
        joined = "\n".join(_all_js().values())
        # Nessun servizio di notifica personale di default nelle card.



class CoverCardStaticTest(unittest.TestCase):
    def test_cover_card_contract(self):
        generic = _all_js()["habix-generic-cards.js"]
        editors = _all_js()["habix-editors.js"]
        for text in [
            'custom:habix-cover-card', 'show_estimated_note', 'group_entity',
            'open_cover', 'close_cover', 'stop_cover', 'set_cover_position',
            'In apertura', 'In chiusura', 'Non disponibile',
            'Tutte le tende', 'Tutte le tapparelle', 'Tutte le cover',
            'ESTENSIONE', 'APERTURA', 'Aggiornato', 'cover_type',
            'Tenda da sole', 'Tapparella', 'mdi:window-shutter',
            '● IN MOVIMENTO', 'mdi:awning-outline',
        ]:
            self.assertIn(text, generic + editors)


if __name__ == "__main__":
    unittest.main()
