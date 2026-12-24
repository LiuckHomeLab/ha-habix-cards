// Test stile Habix B (accent_style: habix) Allarme/Stanze fuori da HA:
// parità render approvato «Home B · stati e Stanze», classico invariato.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const frontend = path.join(root, "custom_components/jarvis_cards/frontend");

class FakeShadow {
  constructor() { this.innerHTML = ""; }
  querySelector() { return { addEventListener() {} }; }
  querySelectorAll() { return []; }
}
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
  "\n;globalThis.__HabixAlarmCard = HabixAlarmCard;");
eval(readFileSync(path.join(frontend, "habix-home-cards.js"), "utf8") +
  "\n;globalThis.__HabixRoomCard = HabixRoomCard;");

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
  assert.match(html, /\.habix-accent \.shield\{width:48px;height:48px;flex:0 0 48px;border-radius:14px;/);
  assert.match(html, /\.habix-accent \.shield ha-icon\{--mdc-icon-size:28px\}/);
  assert.match(html, /background:#1f6f63/);
  assert.match(html, /icon="mdi:shield-off-outline"/);
  assert.match(html, /<span class="st">Disarmato<\/span> · partizioni libere · 8 linee chiuse/);
  assert.match(html, /class="toggle arm"[^>]*>Arma</);
  // Testi a capo, mai tagliati con ellipsis in stile Habix.
  assert.match(html, /\.habix-accent \.name\{font-size:14px;white-space:normal;/);
  assert.match(html, /\.habix-accent \.detail\{font-size:12\.5px;[^}]*overflow-wrap:anywhere\}/);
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
  assert.match(cucina, /\.habix-accent \.temp\{color:#d99aa1;opacity:1\}/);
  assert.match(cucina, /\.habix-accent \.big\{background:rgba\(143,61,70,\.38\);color:#f0c6cb\}/);
  const soggiorno = roomHtml("yellow");
  assert.match(soggiorno, /\.habix-accent \.temp\{color:#9fc3dd;opacity:1\}/);
  assert.match(soggiorno, /\.habix-accent \.big\{background:rgba\(47,95,127,\.42\);color:#c7dfef\}/);
  const camera = roomHtml("purple");
  assert.match(camera, /\.habix-accent \.temp\{color:#c4b7e6;opacity:1\}/);
  assert.match(camera, /\.habix-accent \.big\{background:rgba\(91,74,138,\.42\);color:#ddd4f5\}/);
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
