#!/usr/bin/env python3
"""Test visuali Habix: baseline approvate, diff prima di ogni release.

Comandi:
  check            renderizza e confronta con le baseline (default).
                   Non modifica mai le baseline. Exit 1 se diff/errori.
  render           solo screenshot in out/actual (nessun confronto).
  update-baseline  promuove gli screenshot correnti a baseline.
                   Comando esplicito e separato: richiede --yes e va
                   usato solo dopo aver guardato il report HTML.
  list             elenca gli scenari.

Selezione: --only gruppo[,gruppo] oppure --scenario nome[,nome].
Gruppi: cards, panel-shortcuts, panel-suite, widget.

Root dei repo (default: fratelli nel workspace; in CI si passano i path
dei checkout): --cards-root, --shortcuts-root, --suite-root,
--confirm-root, oppure variabili HABIX_*_ROOT.

Report: out/report.html + out/report.json, screenshot in out/actual,
immagini diff in out/diff. Baseline versionate in baselines/.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import shutil
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import scenarios as scen  # noqa: E402
from diffing import compare  # noqa: E402

BASELINES = HERE / "baselines"
DEFAULT_TOLERANCE = {"channel_delta": 24, "max_ratio": 0.001}


def default_roots() -> dict[str, Path]:
    # HERE = <cards>/tests/visual; i repo fratelli stanno nel workspace.
    cards = HERE.parent.parent
    workspace = cards.parent
    return {
        "cards": cards,
        "shortcuts": workspace / "ha-habix-shortcuts",
        "suite": workspace / "ha-jarvis-setup",
        "confirm": workspace / "ha-habix-confirm",
    }


def resolve_roots(args: argparse.Namespace) -> dict[str, Path]:
    roots = default_roots()
    for key in roots:
        env = os.environ.get(f"HABIX_{key.upper()}_ROOT")
        cli = getattr(args, f"{key}_root", None)
        if cli:
            roots[key] = Path(cli)
        elif env:
            roots[key] = Path(env)
    return roots


def select(args: argparse.Namespace) -> list[dict]:
    chosen = scen.SCENARIOS
    if args.only:
        groups = {g.strip() for g in args.only.split(",") if g.strip()}
        unknown = groups - set(scen.GROUPS)
        if unknown:
            raise SystemExit(f"gruppi sconosciuti: {sorted(unknown)}; "
                             f"validi: {scen.GROUPS}")
        chosen = [s for s in chosen if s["group"] in groups]
    if args.scenario:
        names = {n.strip() for n in args.scenario.split(",") if n.strip()}
        chosen = [s for s in chosen if s["name"] in names]
        missing = names - {s["name"] for s in chosen}
        if missing:
            raise SystemExit(f"scenari sconosciuti: {sorted(missing)}")
    return chosen


def manifest_path() -> Path:
    return BASELINES / "manifest.json"


def load_manifest() -> dict:
    if manifest_path().exists():
        return json.loads(manifest_path().read_text())
    return {"baselines": {}}


def write_manifest(manifest: dict) -> None:
    BASELINES.mkdir(parents=True, exist_ok=True)
    manifest_path().write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False,
                   sort_keys=True) + "\n")


def render_all(selected: list[dict], roots: dict[str, Path],
               actual_dir: Path) -> dict[str, list[str]]:
    from render import Renderer
    errors: dict[str, list[str]] = {}
    with Renderer(roots) as renderer:
        for scenario in selected:
            out = actual_dir / f"{scenario['name']}.png"
            try:
                errors[scenario["name"]] = renderer.render(scenario, out)
            except Exception as exc:  # noqa: BLE001 - riportato nel report
                errors[scenario["name"]] = [f"render fallito: {exc}"]
            print(f"  render {scenario['name']}"
                  f"{' ERRORI: ' + '; '.join(errors[scenario['name']]) if errors[scenario['name']] else ''}")
    return errors


def write_report(out_dir: Path, results: list[dict], command: str) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "command": command,
        "fixed_now": scen.FIXED_NOW,
        "total": len(results),
        "ok": sum(1 for r in results if r["status"] == "ok"),
        "failed": sum(1 for r in results if r["status"] != "ok"),
        "results": results,
    }
    (out_dir / "report.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n")

    def img(rel: str | None, label: str) -> str:
        if not rel:
            return f"<figure><figcaption>{label}</figcaption><p>—</p></figure>"
        return (f'<figure><figcaption>{label}</figcaption>'
                f'<img src="{html.escape(rel)}" loading="lazy"></figure>')

    rows = []
    for r in results:
        status = r["status"]
        badge = "✅" if status == "ok" else "❌"
        detail = (f"pixel diversi {r.get('diff_pixels', 0)}/"
                  f"{r.get('total_pixels', 0)} "
                  f"({r.get('ratio', 0) * 100:.3f}%), "
                  f"delta max {r.get('max_delta', 0)}")
        if r.get("js_errors"):
            detail += "<br>Errori JS: " + html.escape(
                "; ".join(r["js_errors"]))
        rows.append(f"""
<section class="{'ok' if status == 'ok' else 'fail'}">
 <h2>{badge} {html.escape(r['name'])}
  <small>{html.escape(r['group'])} · {html.escape(status)}</small></h2>
 <p>{detail}</p>
 <div class="imgs">
  {img(r.get('baseline_rel'), 'Baseline approvata')}
  {img(r.get('actual_rel'), 'Corrente')}
  {img(r.get('diff_rel'), 'Diff (rosso = diverso)')}
 </div>
</section>""")
    page = f"""<!doctype html><html lang="it"><head><meta charset="utf-8">
<title>Test visuali Habix — {html.escape(command)}</title>
<style>
body{{font-family:system-ui,sans-serif;background:#101112;color:#f5f5f5;
 margin:24px}} section{{background:#1b1c1e;border:1px solid
 rgba(255,255,255,.09);border-radius:16px;padding:16px;margin:16px 0}}
section.fail{{border-color:#f87171}} h2 small{{opacity:.6;font-size:14px}}
.imgs{{display:flex;gap:16px;flex-wrap:wrap}} figure{{margin:0}}
figcaption{{opacity:.7;font-size:13px;margin-bottom:6px}}
img{{max-width:460px;width:100%;border:1px solid rgba(255,255,255,.15);
 border-radius:8px;background:#222}}
</style></head><body>
<h1>Test visuali Habix — {html.escape(command)}</h1>
<p>{summary['ok']}/{summary['total']} ok · istante congelato
 {html.escape(scen.FIXED_NOW)} · dati fittizi</p>
{''.join(rows)}
</body></html>"""
    (out_dir / "report.html").write_text(page)


def cmd_check(args: argparse.Namespace) -> int:
    selected = select(args)
    roots = resolve_roots(args)
    out_dir = Path(args.out)
    actual_dir = out_dir / "actual"
    diff_dir = out_dir / "diff"
    print(f"check: {len(selected)} scenari")
    errors = render_all(selected, roots, actual_dir)
    results = []
    for scenario in selected:
        name = scenario["name"]
        tol = {**DEFAULT_TOLERANCE, **scenario.get("tolerance", {})}
        baseline = BASELINES / f"{name}.png"
        actual = actual_dir / f"{name}.png"
        diff = diff_dir / f"{name}.png"
        result = compare(baseline, actual, diff_out=diff, **tol)
        status = result.status
        if errors.get(name) and status == "ok":
            status = "js-errors"
        results.append({
            "name": name, "group": scenario["group"], "status": status,
            **result.to_dict(),
            "js_errors": errors.get(name, []),
            "baseline_rel": (f"../../baselines/{name}.png"
                             if baseline.exists() else None),
            "actual_rel": f"actual/{name}.png" if actual.exists() else None,
            "diff_rel": f"diff/{name}.png" if diff.exists() else None,
        })
        mark = "ok " if status == "ok" else "FAIL"
        print(f"  [{mark}] {name}: {status} "
              f"diff={result.ratio * 100:.3f}%")
    write_report(out_dir, results, "check")
    failed = [r for r in results if r["status"] != "ok"]
    print(f"report: {out_dir / 'report.html'}")
    if failed:
        print(f"{len(failed)} scenari da guardare. Se il cambiamento è "
              f"voluto e approvato: update-baseline --yes")
        return 1
    print("tutti gli scenari coincidono con le baseline")
    return 0


def cmd_render(args: argparse.Namespace) -> int:
    selected = select(args)
    roots = resolve_roots(args)
    out_dir = Path(args.out)
    errors = render_all(selected, roots, out_dir / "actual")
    results = [{"name": s["name"], "group": s["group"],
                "status": "js-errors" if errors.get(s["name"]) else "ok",
                "js_errors": errors.get(s["name"], []),
                "actual_rel": f"actual/{s['name']}.png"}
               for s in selected]
    write_report(out_dir, results, "render")
    print(f"report: {out_dir / 'report.html'}")
    return 1 if any(errors.values()) else 0


def cmd_update_baseline(args: argparse.Namespace) -> int:
    if not args.yes:
        print("update-baseline richiede --yes: prima guarda il report di "
              "'check' (out/report.html) e approva le differenze.")
        return 2
    selected = select(args)
    roots = resolve_roots(args)
    out_dir = Path(args.out)
    actual_dir = out_dir / "actual"
    print(f"update-baseline: {len(selected)} scenari")
    errors = render_all(selected, roots, actual_dir)
    broken = {k: v for k, v in errors.items() if v}
    if broken:
        print(f"baseline NON aggiornate: errori JS/render in "
              f"{sorted(broken)}")
        return 1
    manifest = load_manifest()
    changed = []
    for scenario in selected:
        name = scenario["name"]
        actual = actual_dir / f"{name}.png"
        baseline = BASELINES / f"{name}.png"
        digest = hashlib.sha256(actual.read_bytes()).hexdigest()
        old = manifest["baselines"].get(name, {})
        if old.get("sha256") != digest or not baseline.exists():
            changed.append(name)
        BASELINES.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(actual, baseline)
        manifest["baselines"][name] = {
            "group": scenario["group"], "sha256": digest,
            "approved": date.today().isoformat(),
            "fixed_now": scen.FIXED_NOW,
        }
    write_manifest(manifest)
    print(f"baseline aggiornate: {changed or 'nessuna (già allineate)'}")
    print("ricordati di committare baselines/ insieme alla modifica")
    return 0


def cmd_list(args: argparse.Namespace) -> int:
    for scenario in select(args):
        baseline = BASELINES / f"{scenario['name']}.png"
        print(f"{scenario['group']:<16} {scenario['name']:<28} "
              f"{'baseline ok' if baseline.exists() else 'BASELINE MANCANTE'}")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command")
    for name, func in (("check", cmd_check), ("render", cmd_render),
                       ("update-baseline", cmd_update_baseline),
                       ("list", cmd_list)):
        p = sub.add_parser(name)
        p.add_argument("--only", help="gruppi separati da virgola")
        p.add_argument("--scenario", help="scenari separati da virgola")
        p.add_argument("--out", default=str(HERE / "out"))
        for key in ("cards", "shortcuts", "suite", "confirm"):
            p.add_argument(f"--{key}-root")
        if name == "update-baseline":
            p.add_argument("--yes", action="store_true",
                           help="conferma esplicita di approvazione")
        p.set_defaults(func=func)
    args = parser.parse_args(argv)
    if not getattr(args, "func", None):
        args = parser.parse_args(["check", *(argv or [])])
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
