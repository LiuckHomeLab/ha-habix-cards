// Test stili Habix fuori da HA: B colorata (accent_style: habix/colorata,
// parità render «Home B · stati e Stanze»), A neutra, risoluzione da tema
// (variabile CSS / nome tema) e classico invariato senza tema Habix.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const frontend = path.join(root, "custom_components/jarvis_cards/frontend");

class FakeShadow {
  constructor() { this.innerHTML = ""; this._els = {}; }
  querySelector(sel) {
    if (!this._els[sel])
      this._els[sel] = { addEventListener() {}, innerHTML: "" };
    return this._els[sel];
  }
  querySelectorAll() { return []; }
}
// Variabile tema simulata: i test la impostano prima di creare la card.
globalThis.__habixCssVar = "";
globalThis.getComputedStyle = () => ({
  getPropertyValue: (name) =>
    name === "--habix-accent-style" ? globalThis.__habixCssVar : "",
});
globalThis.HTMLElement = class {
  constructor() { this.style = {}; }
  attachShadow() { this.shadowRoot = new FakeShadow(); return this.shadowRoot; }
  addEventListener() {}
  dispatchEvent() {}
};
globalThis.window = globalThis;
globalThis.location = { search: "", href: "http://localhost/" };
globalThis.customElements = { get: () => true, define: () => {} };

eval(readFileSync(path.join(frontend, "habix-generic-cards.js"), "utf8") +
  "\n;globalThis.__HabixAlarmCard = HabixAlarmCard;" +
  "\n;globalThis.__jgAccentStyle = jgAccentStyle;");
eval(readFileSync(path.join(frontend, "habix-home-cards.js"), "utf8") +
  "\n;globalThis.__HabixRoomCard = HabixRoomCard;" +
  "\n;globalThis.__HabixWelcomeCard = HabixWelcomeCard;" +
  "\n;globalThis.__HabixPersonCard = HabixPersonCard;" +
  "\n;globalThis.__HabixTitleCard = HabixTitleCard;" +
  "\n;globalThis.__jcAccentStyle = jcAccentStyle;");

function alarmHtml(state, config = {}) {
  const card = new globalThis.__HabixAlarmCard();
  card.setConfig({ entity: "alarm_control_panel.casa", name: "Allarme",
    accent_style: "habix", ...config });
  card.hass = {
    user: { id: "u1", is_admin: true },
    states: { "alarm_control_panel.casa": {
      state,
      attributes: { friendly_name: "Allarme casa", default_admins: true,
        partitions: [{ number: 1, armed: state !== "disarmed" },
                     { number: 2, armed: state !== "disarmed" },
                     { number: 13, armed: state !== "disarmed" }],
        lines_total: 8, lines_open: 0 },
    } },
  };
  return card.shadowRoot.innerHTML;
}

test("Allarme Habix B disarmato: tile 48 verde petrolio, scudo barrato, Arma", () => {
  const html = alarmHtml("disarmed");
  assert.match(html, /class="habix-accent"/);
  assert.match(html, /\.habix-accent \.shield,\.habix-neutra \.shield\{width:48px;height:48px;flex:0 0 48px;border-radius:14px;/);
  assert.match(html, /\.habix-accent \.shield ha-icon,\.habix-neutra \.shield ha-icon\{--mdc-icon-size:28px\}/);
  assert.match(html, /background:#1f6f63/);
  assert.match(html, /icon="mdi:shield-off-outline"/);
  assert.match(html, /<span class="st">Disarmato<\/span> · partizioni libere · 8 linee chiuse/);
  assert.match(html, /class="toggle arm"[^>]*>Arma</);
  // Testi a capo, mai tagliati con ellipsis in stile Habix.
  assert.match(html, /\.habix-accent \.name,\.habix-neutra \.name\{font-size:14px;white-space:normal;/);
  assert.match(html, /\.habix-accent \.detail,\.habix-neutra \.detail\{font-size:12\.5px;[^}]*overflow-wrap:anywhere\}/);
});

test("Allarme Habix B armato: tile bordeaux, lucchetto, Disarma", () => {
  const html = alarmHtml("armed_away");
  assert.match(html, /background:#8f3d46/);
  assert.match(html, /icon="mdi:shield-lock"/);
  assert.match(html, /<span class="st">Armato<\/span> · partizioni 1·2·13 · 8 linee chiuse/);
  assert.match(html, /class="toggle disarm"[^>]*>Disarma</);
});

test("Allarme Habix B in allarme reale: tile rossa, scudo di avviso", () => {
  const html = alarmHtml("triggered");
  assert.match(html, /background:#c62828/);
  assert.match(html, /icon="mdi:shield-alert"/);
  assert.match(html, /<span class="st">ALLARME<\/span>/);
  assert.match(html, /class="toggle disarm"[^>]*>Disarma</);
});

test("Allarme classico invariato: niente tile Habix, scudo 40px", () => {
  const html = alarmHtml("disarmed", { accent_style: undefined });
  assert.doesNotMatch(html, /id="alarmCard" class="habix-accent"/);
  assert.match(html, /\.shield\{width:40px;height:40px;/);
  assert.match(html, /white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
});

function roomHtml(color, config = {}) {
  const card = new globalThis.__HabixRoomCard();
  card.setConfig({ name: "Stanza", icon: "mdi:sofa", color,
    entity: "climate.stanza", accent_style: "habix",
    sub_entities: [{ entity_id: "light.piantana", color: "green" }],
    ...config });
  card.hass = { states: {
    "climate.stanza": { state: "heat",
      attributes: { current_temperature: 21.3 } },
    "light.piantana": { state: "on", attributes: { friendly_name: "Piantana" } },
  } };
  return card.shadowRoot.innerHTML;
}

test("Stanze Habix B: tinte attenuate del render, geometria invariata", () => {
  // Cucina rossa, Soggiorno/Bagno blu, Camera viola (valori del render).
  const cucina = roomHtml("red");
  assert.match(cucina, /\.habix-accent b\{color:#f5f5f5\}/);
  assert.match(cucina, /\.habix-accent \.temp\{color:var\(--habix-room-temp-color,#d99aa1\);opacity:1\}/);
  assert.match(cucina, /\.habix-accent \.big\{background:var\(--habix-room-circle-background,rgba\(143,61,70,\.38\)\);/);
  const soggiorno = roomHtml("yellow");
  assert.match(soggiorno, /\.habix-accent \.temp\{color:var\(--habix-room-temp-color,#9fc3dd\);opacity:1\}/);
  assert.match(soggiorno, /\.habix-accent \.big\{background:var\(--habix-room-circle-background,rgba\(47,95,127,\.42\)\);/);
  const camera = roomHtml("purple");
  assert.match(camera, /\.habix-accent \.temp\{color:var\(--habix-room-temp-color,#c4b7e6\);opacity:1\}/);
  assert.match(camera, /\.habix-accent \.big\{background:var\(--habix-room-circle-background,rgba\(91,74,138,\.42\)\);/);
  // Sotto-pulsante attivo pieno sobrio (verde petrolio) e forma classica.
  assert.match(soggiorno, /class="sub on"[^>]*style="--rgb:31,111,99;--fg:#1f6f63"/);
  assert.match(soggiorno, /\.habix-accent \.sub\.on\{background:var\(--fg\);color:#fff\}/);
  assert.match(soggiorno, /aspect-ratio:1\/1;min-height:132px/);
  assert.match(soggiorno, /\.room\{padding:16px 52px 16px 16px;/);
  assert.match(soggiorno, /21,3 °C/);
});

test("Stanza classica invariata: colori pieni originali, niente tinte B", () => {
  const html = roomHtml("red", { accent_style: undefined });
  assert.doesNotMatch(html, /class="room habix-accent"/);
  assert.match(html, /b\{display:block;font-size:18px;color:#ef5350;/);
  assert.match(html, /\.big\{[^}]*background:rgba\(244,67,54,\.2\);color:#ef5350\}/);
});

// ------------------------------------------------- risoluzione da tema
test("risoluzione stile: esplicito vince, poi variabile CSS, poi nome tema", () => {
  const host = {};
  const cases = [
    // [config, cssVar, themeName, atteso]
    [{ accent_style: "habix" }, "neutra", "Habix Neutra", "colorata"],
    [{ accent_style: "colorata" }, "neutra", "Habix Neutra", "colorata"],
    [{ accent_style: "neutra" }, "colorata", "Habix Colorata", "neutra"],
    [{ accent_style: "classic" }, "neutra", "Habix Neutra", "classic"],
    [{ accent_style: "originale" }, "colorata", "Habix Colorata", "originale"],
    [{ accent_style: "auto" }, "originale", "Habix Colorata", "originale"],
    [{}, "", "Habix Originale", "originale"],
    [{ accent_style: "auto" }, "neutra", "Habix Colorata", "neutra"],
    [{ accent_style: "auto" }, "colorata", "Habix Neutra", "colorata"],
    [{}, "neutra", "default", "neutra"],
    [{ accent_style: "auto" }, "", "Habix Neutra", "neutra"],
    [{}, "", "Habix Colorata", "colorata"],
    [{ accent_style: "auto" }, "", "default", "classic"],
    [{}, "", undefined, "classic"],
    [{ accent_style: "sconosciuto" }, "neutra", "Habix Neutra", "classic"],
    [{ accent_style: "auto" }, '"neutra"', "default", "neutra"],
  ];
  for (const resolve of [globalThis.__jcAccentStyle,
                         globalThis.__jgAccentStyle]) {
    for (const [config, cssVar, themeName, expected] of cases) {
      globalThis.__habixCssVar = cssVar;
      const hass = themeName ? { themes: { theme: themeName } } : {};
      assert.equal(resolve(host, config, hass), expected,
        JSON.stringify({ config, cssVar, themeName }));
    }
  }
  globalThis.__habixCssVar = "";
});

test("Allarme A neutra: tile grigia 48x48, stato e pulsante per stato", () => {
  const disarmato = alarmHtml("disarmed", { accent_style: "neutra" });
  assert.match(disarmato, /id="alarmCard" class="habix-neutra"/);
  assert.match(disarmato,
    /\.habix-neutra \.shield\{color:var\(--habix-tile-icon-color,#d7dade\);\s*background:var\(--habix-tile-background,#232527\)\}/);
  assert.match(disarmato, /\.habix-accent \.shield,\.habix-neutra \.shield\{width:48px;height:48px;/);
  assert.match(disarmato, /icon="mdi:shield-off-outline"/);
  assert.match(disarmato, /<span class="st">Disarmato<\/span>/);
  assert.match(disarmato, /class="toggle arm"[^>]*>Arma</);
  const armato = alarmHtml("armed_away", { accent_style: "neutra" });
  assert.match(armato, /icon="mdi:shield-lock"/);
  assert.match(armato, /<span class="st">Armato<\/span>/);
  assert.match(armato, /class="toggle disarm"[^>]*>Disarma</);
});

test("Allarme auto da tema e ridisegno al cambio tema; classic vince", () => {
  globalThis.__habixCssVar = "neutra";
  const card = new globalThis.__HabixAlarmCard();
  card.setConfig({ entity: "alarm_control_panel.casa", name: "Allarme" });
  const hass = (theme) => ({
    user: { id: "u1", is_admin: true }, themes: { theme },
    states: { "alarm_control_panel.casa": { state: "disarmed",
      attributes: { friendly_name: "Allarme casa", default_admins: true } } },
  });
  card.hass = hass("Habix Neutra");
  assert.match(card.shadowRoot.innerHTML, /class="habix-neutra"/);
  globalThis.__habixCssVar = "colorata";
  card.hass = hass("Habix Colorata");
  assert.match(card.shadowRoot.innerHTML, /class="habix-accent"/);
  globalThis.__habixCssVar = "";
  card.hass = hass("default");
  assert.doesNotMatch(card.shadowRoot.innerHTML,
    /id="alarmCard" class="habix-(accent|neutra)"/);
  // Override classico esplicito: il tema Neutra non lo tocca.
  globalThis.__habixCssVar = "neutra";
  const classic = alarmHtml("disarmed", { accent_style: "classic" });
  assert.doesNotMatch(classic, /id="alarmCard" class="habix-(accent|neutra)"/);
  globalThis.__habixCssVar = "";
});

test("Stanza A neutra: nome bianco, temp grigia, cerchio grigio, sub neutro", () => {
  const html = roomHtml("red", { accent_style: "neutra" });
  assert.match(html, /class="room habix-neutra"/);
  assert.match(html, /\.habix-neutra b\{color:var\(--primary-text-color,#f5f5f5\)\}/);
  assert.match(html, /\.habix-neutra \.temp\{color:var\(--secondary-text-color,#a8adb3\);opacity:1\}/);
  assert.match(html, /\.habix-neutra \.big\{background:rgba\(120,128,136,\.28\);/);
  assert.match(html, /color:var\(--habix-tile-icon-color,#d7dade\)\}/);
  assert.match(html, /\.habix-neutra \.sub\.on\{background:var\(--habix-badge-background,#3a3d40\);/);
  assert.match(html, /aspect-ratio:1\/1;min-height:132px/);
});

function welcomeHtml(config = {}, themeName) {
  const card = new globalThis.__HabixWelcomeCard();
  card.setConfig({ name: "Mario", weather_entity: "weather.casa",
    buttons: [
      { name: "Basculante", icon: "mdi:garage", color: "green",
        entity_id: "cover.basculante", state_entity: "cover.basculante" },
      { name: "Spesa", icon: "mdi:folder", color: "orange",
        badge_entity: "todo.casa" }],
    ...config });
  card.hass = {
    themes: themeName ? { theme: themeName } : undefined,
    states: {
      "weather.casa": { state: "fog", attributes: { temperature: 3.1 } },
      "cover.basculante": { state: "closed",
        attributes: { friendly_name: "Basculante", is_closed: true } },
      "todo.casa": { state: "2", attributes: { friendly_name: "Casa" } },
    },
  };
  return card.shadowRoot.querySelector("#card").innerHTML;
}

test("Welcome A neutra: tile grigia, icona chiara, punto stato, badge neutro", () => {
  const html = welcomeHtml({ accent_style: "neutra" });
  assert.match(html, /class="wrap habix-neutra"/);
  assert.match(html, /\.habix-neutra \.scene \.ic\{border:0;/);
  assert.match(html, /background:var\(--habix-tile-background,#232527\);/);
  assert.match(html, /color:var\(--habix-tile-icon-color,#d7dade\);/);
  assert.match(html, /class="dot" style="background:#34d399"/);
  assert.match(html, /\.habix-neutra \.scene \.bdg\{/);
  assert.match(html, /background:var\(--habix-badge-background,#3a3d40\);/);
  assert.match(html, /<span class="bdg">2<\/span>/);
  // Sottopannello Scene come B.
  assert.match(html, /\.habix-accent \.scenes,\.habix-neutra \.scenes\{/);
  assert.match(html, /background:var\(--habix-scene-panel-background,#202124\);/);
});

test("Welcome auto: tema Colorata = B, nessun tema = classico", () => {
  globalThis.__habixCssVar = "colorata";
  assert.match(welcomeHtml({}, "Habix Colorata"), /class="wrap habix-accent"/);
  globalThis.__habixCssVar = "";
  const classic = welcomeHtml({}, "default");
  assert.doesNotMatch(classic, /class="wrap habix-(accent|neutra)"/);
  assert.doesNotMatch(classic, /class="dot"/);
  globalThis.__habixCssVar = "originale";
  const originale = welcomeHtml({}, "Habix Originale");
  assert.match(originale, /class="wrap habix-originale"/);
  assert.doesNotMatch(originale, /class="dot"/);
  assert.match(originale, /--rgb:76,175,80;--fg:#66bb6a/);
  globalThis.__habixCssVar = "";
});

function personHtml(config = {}, state = "home") {
  const card = new globalThis.__HabixPersonCard();
  card.setConfig({ entity: "person.mario", ...config });
  card.hass = { states: { "person.mario": { state,
    attributes: { friendly_name: "Mario Rossi" } } } };
  return card.shadowRoot.innerHTML;
}

test("Persona A neutra: bordo e badge neutri, casa e fuori", () => {
  for (const state of ["home", "not_home"]) {
    const html = personHtml({ accent_style: "neutra" }, state);
    assert.match(html, /class="person habix-neutra/);
    assert.match(html,
      /\.habix-neutra \.avatar\{border:2px solid var\(--habix-person-border-color,#3a3d40\);/);
    assert.match(html, /\.habix-neutra \.badge,\.habix-neutra\.away \.badge\{/);
    assert.match(html, /background:var\(--habix-badge-background,#3a3d40\);/);
  }
});

test("Titolo: A bordo grigio, B gradiente, ridisegna al cambio tema", () => {
  const card = new globalThis.__HabixTitleCard();
  card.setConfig({ name: "Stanze", subtitle: "Piano terra" });
  globalThis.__habixCssVar = "neutra";
  card.hass = { themes: { theme: "Habix Neutra" }, states: {} };
  assert.match(card.shadowRoot.innerHTML, /class="t habix-neutra"/);
  assert.match(card.shadowRoot.innerHTML,
    /\.t\.habix-neutra\{border-left:3px solid var\(--habix-title-border-color,#3a3d40\);/);
  globalThis.__habixCssVar = "colorata";
  card.hass = { themes: { theme: "Habix Colorata" }, states: {} };
  assert.match(card.shadowRoot.innerHTML, /class="t habix-accent"/);
  assert.match(card.shadowRoot.innerHTML, /border-image:linear-gradient\(/);
  globalThis.__habixCssVar = "";
  card.hass = { themes: { theme: "default" }, states: {} };
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="t habix-(accent|neutra)"/);
});
