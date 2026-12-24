"""Test installazione automatica temi Habix (fuori da HA)."""

import importlib.util
import pathlib
import sys
import tempfile
import unittest

_ROOT = pathlib.Path(__file__).resolve().parent.parent
_MODULE = (
    _ROOT / "custom_components" / "jarvis_cards" / "theme_install.py"
)
_spec = importlib.util.spec_from_file_location("theme_install", _MODULE)
theme_install = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = theme_install
_spec.loader.exec_module(theme_install)


class ThemeInstallTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.config = pathlib.Path(self._tmp.name)
        self.source = self.config / "source.yaml"
        self.source.write_bytes(b"Habix Neutra:\n  primary-color: red\n")
        self.dest = self.config / "themes" / "habix.yaml"

    def tearDown(self):
        self._tmp.cleanup()

    def install(self):
        return theme_install.install_theme_file(self.config, self.source)

    def test_creates_folder_and_managed_file(self):
        result = self.install()
        self.assertEqual(result.status, "created")
        self.assertTrue(result.changed)
        content = self.dest.read_bytes()
        self.assertTrue(content.startswith(b"# Managed by Habix Cards"))
        self.assertTrue(content.endswith(self.source.read_bytes()))
        self.assertEqual(
            theme_install._managed_body(content), self.source.read_bytes()
        )

    def test_idempotent_no_rewrite_no_backup(self):
        self.install()
        before = self.dest.stat()
        result = self.install()
        self.assertEqual(result.status, "unchanged")
        self.assertFalse(result.changed)
        self.assertEqual(self.dest.stat().st_mtime_ns, before.st_mtime_ns)
        self.assertEqual(list(self.dest.parent.glob("*.bak-*")), [])

    def test_managed_old_version_updated_with_backup(self):
        self.dest.parent.mkdir(parents=True)
        old = theme_install.managed_theme_content(b"Vecchio tema:\n")
        self.dest.write_bytes(old)
        result = self.install()
        self.assertEqual(result.status, "updated")
        self.assertIsNotNone(result.backup)
        self.assertEqual(result.backup.read_bytes(), old)
        self.assertTrue(self.dest.read_bytes().endswith(
            self.source.read_bytes()))

    def test_exact_manual_copy_migrates_with_backup(self):
        self.dest.parent.mkdir(parents=True)
        self.dest.write_bytes(self.source.read_bytes())
        result = self.install()
        self.assertEqual(result.status, "updated")
        self.assertEqual(result.backup.read_bytes(),
                         self.source.read_bytes())
        self.assertTrue(self.dest.read_bytes().startswith(
            b"# Managed by Habix Cards"))

    def test_unmanaged_file_never_overwritten(self):
        self.dest.parent.mkdir(parents=True)
        mine = b"Mio tema:\n  primary-color: blue\n"
        self.dest.write_bytes(mine)
        result = self.install()
        self.assertEqual(result.status, "blocked_unmanaged")
        self.assertTrue(result.blocked)
        self.assertEqual(self.dest.read_bytes(), mine)
        self.assertEqual(list(self.dest.parent.glob("*.bak-*")), [])

    def test_modified_managed_file_never_overwritten(self):
        self.install()
        modified = self.dest.read_bytes() + b"# mia modifica\n"
        self.dest.write_bytes(modified)
        # Anche con sorgente nuova, la modifica utente vince.
        self.source.write_bytes(b"Habix Neutra:\n  primary-color: green\n")
        result = self.install()
        self.assertEqual(result.status, "blocked_modified")
        self.assertEqual(self.dest.read_bytes(), modified)

    def test_symlink_never_replaced(self):
        self.dest.parent.mkdir(parents=True)
        target = self.config / "mio-tema.yaml"
        target.write_bytes(b"Mio tema:\n")
        self.dest.symlink_to(target)
        result = self.install()
        self.assertEqual(result.status, "blocked_unmanaged")
        self.assertTrue(self.dest.is_symlink())
        self.assertEqual(target.read_bytes(), b"Mio tema:\n")

    def test_only_habix_yaml_touched(self):
        self.dest.parent.mkdir(parents=True)
        other = self.dest.parent / "altro.yaml"
        other.write_bytes(b"Altro:\n")
        self.install()
        self.assertEqual(other.read_bytes(), b"Altro:\n")

    def test_bundled_theme_matches_repo_theme(self):
        bundled = theme_install.bundled_theme_path()
        self.assertTrue(bundled.is_file())
        self.assertEqual(
            bundled.read_bytes(),
            (_ROOT / "themes" / "habix.yaml").read_bytes(),
        )


class ConfigurationLoadsThemesTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.config = pathlib.Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def check(self, text):
        (self.config / "configuration.yaml").write_text(text)
        return theme_install.configuration_loads_themes_dir(self.config)

    def test_include_dir_merge_named(self):
        self.assertTrue(self.check(
            "frontend:\n  themes: !include_dir_merge_named themes\n"))
        self.assertTrue(self.check(
            "default_config:\n\nfrontend:\n"
            "  themes: !include_dir_merge_named ./themes/\n"))
        self.assertTrue(self.check(
            'frontend:\n  themes: !include_dir_merge_named "themes"\n'))

    def test_missing_or_wrong_forms(self):
        self.assertFalse(self.check("default_config:\n"))
        self.assertFalse(self.check("frontend:\n"))
        self.assertFalse(self.check(
            "frontend:\n  themes: !include themes.yaml\n"))
        self.assertFalse(self.check(
            "frontend:\n  themes: !include_dir_merge_list themes\n"))
        self.assertFalse(self.check(
            "frontend:\n  themes: !include_dir_merge_named altri-temi\n"))
        self.assertFalse(self.check(
            "frontend:\n  themes:\n    Mio tema:\n"
            "      primary-color: red\n"))
        self.assertFalse(self.check(
            "# frontend:\n#   themes: !include_dir_merge_named themes\n"))

    def test_frontend_included_file(self):
        (self.config / "frontend.yaml").write_text(
            "themes: !include_dir_merge_named themes\n")
        self.assertTrue(self.check("frontend: !include frontend.yaml\n"))

    def test_missing_configuration_file(self):
        self.assertFalse(
            theme_install.configuration_loads_themes_dir(self.config))


if __name__ == "__main__":
    unittest.main()
