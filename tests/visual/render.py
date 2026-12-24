"""Rendering screenshot con hass simulato, derivato da readme-renders.

Determinismo (locale vs CI):
- orologio congelato all'istante dello scenario (page.clock);
- font testuali bundle (Liberation Sans subset) forzati ovunque tranne
  icone MDI (font bundle) ed emoji;
- animazioni/transizioni CSS disattivate, caret nascosto;
- locale it-IT, timezone Europe/Rome, deviceScaleFactor fisso;
- last_changed degli stati fissato dallo scenario.
"""
from __future__ import annotations

import base64
import json
import re
from pathlib import Path

from playwright.sync_api import sync_playwright

import scenarios as scen
import widgets

HERE = Path(__file__).parent
ASSETS = HERE / "assets"


def _b64(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode()


def _base_html() -> str:
    mdi_font = _b64(ASSETS / "mdi.woff2")
    sans = _b64(ASSETS / "LiberationSans-Regular.woff2")
    sans_bold = _b64(ASSETS / "LiberationSans-Bold.woff2")
    return f"""<!doctype html><html lang="it"><head><meta charset="utf-8">
<style>
@font-face{{font-family:"Material Design Icons";
 src:url(data:font/woff2;base64,{mdi_font}) format("woff2");font-weight:400}}
@font-face{{font-family:"HabixTestSans";
 src:url(data:font/woff2;base64,{sans}) format("woff2");font-weight:400}}
@font-face{{font-family:"HabixTestSans";
 src:url(data:font/woff2;base64,{sans_bold}) format("woff2");font-weight:600 900}}
:root{{
 --primary-color:#03a9f4; --accent-color:#ff9800;
 --primary-text-color:#f5f5f5; --secondary-text-color:#a8adb3;
 --disabled-text-color:#6f6f6f; --divider-color:rgba(255,255,255,.09);
 --card-background-color:#1b1c1e; --ha-card-background:#1b1c1e;
 --primary-background-color:#101112; --secondary-background-color:#232527;
 --ha-card-border-radius:18px; --ha-card-border-width:1px;
 --ha-card-border-color:rgba(255,255,255,.09);
 --ha-card-box-shadow:none;
 --error-color:#db4437; --warning-color:#ffa600; --success-color:#43a047;
 --info-color:#039be5; --state-icon-color:#44739e;
 --state-active-color:#fdd835; --rgb-primary-color:3,169,244;
 --rgb-accent-color:255,152,0; --rgb-primary-text-color:245,245,245;
 --rgb-secondary-text-color:168,173,179; --rgb-card-background-color:27,28,30;
 --rgb-error-color:219,68,55; --rgb-warning-color:255,166,0;
 --rgb-success-color:67,160,71; --rgb-info-color:3,155,229;
 --paper-item-icon-color:#44739e; --mdc-theme-primary:#03a9f4;
 --input-fill-color:rgba(255,255,255,.08);
 --ha-font-family-body:"HabixTestSans",sans-serif;
}}
*{{box-sizing:border-box;caret-color:transparent!important;
 animation:none!important;transition:none!important;
 scroll-behavior:auto!important}}
body{{margin:0;background:#101112;color:#f5f5f5;
 font-family:"HabixTestSans",sans-serif;-webkit-font-smoothing:antialiased}}
/* Font di test ovunque: i pannelli dichiarano system-ui, le card Roboto.
   Le icone MDI restano sul loro font (regola più specifica sotto). */
body, body *:not(.mdi){{font-family:"HabixTestSans","Noto Color Emoji",sans-serif}}
#stage{{padding:16px}}
#stage.panel{{padding:0}}
#stage.widget{{padding:0;background:transparent}}
ha-card{{display:block;background:var(--ha-card-background);
 border-radius:var(--ha-card-border-radius);
 border:1px solid var(--ha-card-border-color);color:var(--primary-text-color)}}
ha-icon{{display:inline-flex;align-items:center;justify-content:center;
 width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);
 font-size:var(--mdc-icon-size,24px);line-height:1;flex:none}}
ha-state-icon,ha-svg-icon{{display:inline-flex}}
mwc-button,ha-button,ha-icon-button{{display:inline-flex;align-items:center;
 gap:6px;padding:6px 12px;border-radius:18px;cursor:pointer}}
ha-switch{{display:inline-block;width:40px;height:24px;border-radius:12px;
 background:#555;position:relative;vertical-align:middle}}
ha-switch[checked]{{background:var(--primary-color)}}
ha-textfield,ha-select,ha-combo-box{{display:block;
 background:rgba(255,255,255,.08);border-radius:4px 4px 0 0;
 padding:10px 12px;min-height:48px}}
ha-menu-button{{display:inline-flex;width:44px;height:44px;align-items:center;
 justify-content:center;font-size:22px;cursor:pointer;flex:none}}
</style></head><body><div id="stage"></div>
<script>
class HaIcon extends HTMLElement{{
 static get observedAttributes(){{return ["icon"]}}
 constructor(){{super();this.attachShadow({{mode:"open"}});}}
 connectedCallback(){{this._r()}} attributeChangedCallback(){{this._r()}}
 _r(){{const i=this.getAttribute("icon")||"";
  const name=i.replace(/^mdi:/,"");
  const cp=(window.__mdi||{{}})[name];
  const ch=cp?String.fromCodePoint(parseInt(cp,16)):"\\uFFFD";
  this.shadowRoot.innerHTML='<style>'
   +':host{{display:inline-flex;align-items:center;justify-content:center}}'
   +'.mdi{{font-family:"Material Design Icons";'
   +'font-size:var(--mdc-icon-size,24px);line-height:1;font-style:normal}}'
   +'</style><span class="mdi">'+ch+'</span>';}}
}}
customElements.define("ha-icon",HaIcon);
class HaStateIcon extends HTMLElement{{
 connectedCallback(){{const i=this.getAttribute("icon")||"mdi:help-circle";
  this.innerHTML='<ha-icon icon="'+i+'"></ha-icon>';}}
}}
customElements.define("ha-state-icon",HaStateIcon);
class HaMenuButton extends HTMLElement{{
 constructor(){{super();this._narrow=false;}}
 set hass(v){{}} set narrow(v){{this._narrow=!!v;this._r();}}
 connectedCallback(){{this._r();}}
 _r(){{this.textContent=this._narrow?"\\u2630":"";}}
}}
customElements.define("ha-menu-button",HaMenuButton);
// Stub loadCardHelpers: crea le card figlie reali (custom:*) e inoltra hass.
window.loadCardHelpers = async () => ({{
 createCardElement(cfg) {{
  const type=(cfg&&cfg.type)||"";
  let el;
  if (type.startsWith("custom:")) {{
   el=document.createElement(type.slice(7));
  }} else {{
   el=document.createElement("div");
   el.textContent=(cfg&&(cfg.content||cfg.title))||type;
   el.style.cssText="padding:12px;color:#f5f5f5";
  }}
  if (el.setConfig) {{ try {{ el.setConfig(cfg); }} catch(e) {{
   window.__errors.push("createCardElement "+type+": "+e.message); }} }}
  let hass=null;
  Object.defineProperty(el,"_visHass",{{get:()=>hass,set:(v)=>hass=v}});
  return el;
 }},
}});
window.__errors=[];
window.addEventListener("error",e=>window.__errors.push(String(e.message)));
</script>
</body></html>"""


_MOUNT_JS = """(spec) => {
  const states = {};
  for (const [id, s] of Object.entries(spec.states || {})) {
    states[id] = {entity_id: id, state: String(s.state ?? "on"),
      attributes: s.attributes || {},
      last_changed: s.last_changed || spec.last_changed,
      last_updated: s.last_changed || spec.last_changed,
      context: {id: "visual-test"}};
  }
  const hass = {
    states, entities: {}, devices: {}, areas: {},
    user: {name: "Mario", is_admin: true, id: "u1"},
    language: "it",
    locale: {language: "it", number_format: "comma_decimal",
      time_format: "24", date_format: "DMY", first_weekday: "monday",
      time_zone: "Europe/Rome"},
    config: {unit_system: {temperature: "°C", length: "km"},
      time_zone: "Europe/Rome", location_name: "Casa"},
    themes: {darkMode: true, theme: spec.theme_name || "default"},
    callService: async () => ({}),
    callWS: async (msg) => {
      const ws = spec.ws || {};
      if (msg && msg.type in ws) return structuredClone(ws[msg.type]);
      return {};
    },
    connection: {subscribeMessage: async () => (() => {}),
      subscribeEvents: async () => (() => {}),
      sendMessagePromise: async (msg) => {
        const ws = spec.ws || {};
        return (msg && msg.type in ws) ? structuredClone(ws[msg.type]) : {};
      }},
    formatEntityState: (s) => s.state,
    formatEntityAttributeValue: (s, a) => String(s.attributes[a] ?? ""),
  };
  window.__hass = hass;
  // Variabili CSS del tema simulato (es. --habix-accent-style) su :root,
  // come farebbe Home Assistant applicando il tema alla pagina/vista.
  for (const [name, value] of Object.entries(spec.css_vars || {}))
    document.documentElement.style.setProperty(name, value);
  const stage = document.getElementById("stage");
  stage.className = spec.kind === "panel" ? "panel" : "";
  const el = document.createElement(spec.tag);
  if (spec.card_width) {
    // Wrapper contenitore: le unità cqw delle card (icona stanza,
    // welcome) si risolvono sulla larghezza reale della card, non sul
    // viewport PC da 1100px.
    const wrap = document.createElement("div");
    wrap.style.width = spec.card_width + "px";
    wrap.style.maxWidth = "100%";
    wrap.style.margin = "0 auto";
    wrap.style.containerType = "inline-size";
    wrap.appendChild(el);
    stage.appendChild(wrap);
  } else {
    stage.appendChild(el);
  }
  window.__el = el;
  if (spec.narrow !== undefined) el.narrow = spec.narrow;
  if (el.setConfig && spec.config) el.setConfig(spec.config);
  el.hass = hass;
  // Card figlie create via loadCardHelpers: inoltra hass in profondità.
  const forward = (root) => {
    root.querySelectorAll("*").forEach((n) => {
      if ("_visHass" in n) { try { n.hass = hass; } catch (e) {} }
      if (n.shadowRoot) forward(n.shadowRoot);
    });
  };
  window.__forwardHass = () => forward(document);
}"""


def panel_tag(js_path: Path) -> str:
    """Tag pannello versionato (es. habix-shortcuts-panel-0-1-4) dal JS."""
    m = re.search(r'PANEL_TAG\s*=\s*"([^"]+)"', js_path.read_text())
    if not m:
        raise ValueError(f"PANEL_TAG non trovato in {js_path}")
    return m.group(1)


class Renderer:
    """Un browser per tutta la run; una pagina per scenario."""

    def __init__(self, roots: dict[str, Path]):
        self.roots = roots
        self._pw = None
        self._browser = None
        self._base = _base_html()
        self._mdi = (ASSETS / "mdi-map.json").read_text()

    def __enter__(self):
        self._pw = sync_playwright().start()
        self._browser = self._pw.chromium.launch()
        return self

    def __exit__(self, *exc):
        if self._browser:
            self._browser.close()
        if self._pw:
            self._pw.stop()

    def _js_path(self, scenario: dict, rel: str) -> Path:
        group = scenario["group"]
        root_key = {"cards": "cards", "panel-shortcuts": "shortcuts",
                    "panel-suite": "suite"}[group]
        return self.roots[root_key] / rel

    def render(self, scenario: dict, out: Path) -> list[str]:
        """Screenshot dello scenario in out; ritorna errori JS raccolti."""
        kind = scenario["kind"]
        if kind == "widget":
            # minWidth/minHeight in *_info.xml (250x110dp) sono il minimo
            # dichiarato; una cella 4x2 reale su telefono è più grande e
            # il layout (altezze fisse + spacer a peso) è pensato per
            # quella. Lo scenario dichiara la dimensione reale simulata.
            width = scenario.get("width", 350)
            height = scenario.get("height", 155)
        else:
            width = scenario.get("width", 420)
            height = scenario.get("height", 900)
        ctx = self._browser.new_context(
            viewport={"width": width, "height": height},
            device_scale_factor=2, locale="it-IT",
            timezone_id="Europe/Rome", reduced_motion="reduce")
        page = ctx.new_page()
        try:
            page.clock.install(time=scen.FIXED_NOW)
            # Origine fittizia: su about:blank localStorage è negato e
            # card come collapsible/tabs lo leggono in setConfig.
            page.route("http://habix-visual.test/**",
                       lambda route: route.fulfill(
                           content_type="text/html", body=self._base))
            page.goto("http://habix-visual.test/", wait_until="load")
            page.add_script_tag(content=f"window.__mdi = {self._mdi};")
            page.evaluate(
                "document.fonts.load('24px \"Material Design Icons\"')")
            if kind == "widget":
                body = widgets.widget_html(
                    self.roots["confirm"], scenario["widget"]["layout"],
                    scenario["widget"]["texts"])
                page.evaluate("""([body, w, h]) => {
                  const stage = document.getElementById("stage");
                  stage.className = "widget";
                  stage.style.width = w + "px";
                  stage.style.height = h + "px";
                  stage.innerHTML = body;
                  const root = stage.firstElementChild;
                  root.style.width = "100%";
                  root.style.height = "100%";
                }""", [body, width, height])
            else:
                for rel in scenario["js"]:
                    page.add_script_tag(
                        path=str(self._js_path(scenario, rel)))
                spec = dict(scenario)
                if scenario.get("tag_from_js"):
                    spec["tag"] = panel_tag(
                        self._js_path(scenario, scenario["js"][0]))
                spec["last_changed"] = scen.LAST_CHANGED
                page.evaluate(_MOUNT_JS, spec)
            page.wait_for_timeout(700)
            if kind != "widget":
                # Seconda assegnazione hass: molte card/pannelli
                # ridisegnano solo al cambio; poi setup opzionale.
                page.evaluate("""() => {
                  if (window.__el) window.__el.hass = {...window.__hass};
                  if (window.__forwardHass) window.__forwardHass();
                }""")
                page.wait_for_timeout(400)
                if scenario.get("setup_js"):
                    page.evaluate(
                        "(code) => { const el = window.__el;"
                        " const hass = window.__hass; eval(code); }",
                        scenario["setup_js"])
                    page.wait_for_timeout(500)
            # Font di test anche negli shadow DOM (system-ui/Roboto
            # dichiarati da pannelli/card non sono deterministici in CI).
            page.evaluate("""() => {
              const css = '*:not(.mdi){font-family:"HabixTestSans",'
                + '"Noto Color Emoji",sans-serif!important}';
              const walk = (root) => {
                root.querySelectorAll("*").forEach((n) => {
                  if (n.shadowRoot) {
                    if (!n.shadowRoot.querySelector("style[data-vis-font]")) {
                      const s = document.createElement("style");
                      s.dataset.visFont = "1";
                      s.textContent = css;
                      n.shadowRoot.appendChild(s);
                    }
                    walk(n.shadowRoot);
                  }
                });
              };
              walk(document);
            }""")
            page.wait_for_timeout(150)
            page.evaluate("document.fonts.ready.then(() => true)")
            errors = page.evaluate("window.__errors")
            out.parent.mkdir(parents=True, exist_ok=True)
            if kind == "widget":
                page.locator("#stage").screenshot(
                    path=str(out), omit_background=True)
            elif kind == "panel":
                page.screenshot(path=str(out))
            else:
                page.locator("#stage").screenshot(path=str(out))
            return list(errors)
        finally:
            ctx.close()
