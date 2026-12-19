// Test JS fuori da HA: editor (schemi/copia-incolla/undo) e insights spesa.
// Eseguire: node --test "tests/js/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const frontend = path.join(root, "custom_components/jarvis_cards/frontend");

// Editor: HTMLElement finto, niente customElements -> solo logica pura.
globalThis.HTMLElement = class {};
eval(readFileSync(path.join(frontend, "jarvis-editors.js"), "utf8"));
const E = globalThis.JarvisCardEditors;

eval(readFileSync(path.join(frontend, "jarvis-shopping-insights.js"), "utf8"));
const I = globalThis.JarvisShoppingInsights;

test("editor per tutti i 15 tipi di card", () => {
  assert.equal(Object.keys(E.editors).length, 15);
  for (const [tag, [schemaKey, cardType]] of Object.entries(E.editors)) {
    assert.ok(E.schemas[schemaKey], `${tag}: schema ${schemaKey} mancante`);
    assert.ok(cardType.startsWith("custom:jarvis-"), tag);
    assert.ok(E.schemas[schemaKey].fields.length >= 1, tag);
  }
});

test("cleanConfig preserva chiavi complesse e rimuove vuoti/default", () => {
  const cleaned = E.cleanConfig("room", {
    type: "custom:jarvis-room-card", name: "Cucina", color: "",
    sub_entities: [{ entity_id: "light.x" }],
    tap_action: { action: "navigate", navigation_path: "/x" },
  });
  assert.deepEqual(cleaned.sub_entities, [{ entity_id: "light.x" }]);
  assert.deepEqual(cleaned.tap_action.action, "navigate");
  assert.equal("color" in cleaned, false);
  // notify vuoto di default: nessun destinatario inventato.
  const shopping = E.cleanConfig("shopping", {
    type: "custom:jarvis-shopping-card", entity: "todo.casa",
    notify_service: "", show_recurring: true, barcode_lookup: false,
    notify_services: ["notify.esempio"],
  });
  assert.equal("notify_service" in shopping, false);
  assert.equal("show_recurring" in shopping, false); // = default
  assert.equal("barcode_lookup" in shopping, false); // = default (opt-in)
  assert.deepEqual(shopping.notify_services, ["notify.esempio"]);
});

test("copia/incolla: roundtrip e rifiuto type diverso", () => {
  const config = { type: "custom:jarvis-tabs-card", id: "t",
    tabs: [{ label: "A", card: { type: "markdown", content: "x" } }] };
  const text = E.serializeConfig(config);
  const ok = E.parsePastedConfig(text, "custom:jarvis-tabs-card");
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.config, config);
  const wrong = E.parsePastedConfig(text, "custom:jarvis-room-card");
  assert.equal(wrong.ok, false);
  assert.match(wrong.error, /altra card/);
  assert.equal(E.parsePastedConfig("non json", "custom:x").ok, false);
  assert.equal(E.parsePastedConfig("[1,2]", "custom:x").ok, false);
  // Senza type dichiarato: accettato (config parziale incollata a mano).
  assert.equal(E.parsePastedConfig('{"name":"Cucina"}',
    "custom:jarvis-room-card").ok, true);
});

test("undo/redo editor", () => {
  const h = E.historyCreate();
  const a = { name: "A" }, b = { name: "B" }, c = { name: "C" };
  E.historyPush(h, a, b);
  E.historyPush(h, b, c);
  E.historyPush(h, c, c); // nessuna modifica: non spinge
  assert.deepEqual(E.historyUndo(h, c), b);
  assert.deepEqual(E.historyUndo(h, b), a);
  assert.equal(E.historyUndo(h, a), null);
  assert.deepEqual(E.historyRedo(h, a), b);
  // Nuova modifica dopo undo azzera il redo.
  E.historyPush(h, b, { name: "D" });
  assert.equal(E.historyRedo(h, { name: "D" }), null);
});

const DAY = 86400000;
const now = Date.parse("2026-12-19T08:00:00Z");
const daysAgo = n => new Date(now - n * DAY).toISOString();

test("previsione: confidenza dichiarata, niente date inventate", () => {
  const none = I.forecast([], now);
  assert.equal(none.confidence, "insufficiente");
  assert.equal(none.predictedAt, null);
  const two = I.forecast([daysAgo(14), daysAgo(7)], now);
  assert.equal(two.confidence, "insufficiente");
  assert.equal(two.predictedAt, null);
  const regular = I.forecast(
    [daysAgo(35), daysAgo(28), daysAgo(21), daysAgo(14), daysAgo(7)], now);
  assert.equal(regular.confidence, "alta");
  assert.equal(regular.intervalDays, 7);
  assert.equal(regular.daysUntil, 0);
  const irregular = I.forecast(
    [daysAgo(60), daysAgo(59), daysAgo(20), daysAgo(19)], now);
  assert.equal(irregular.confidence, "bassa");
});

test("ricorrenti: urgenza, frequenza, ultimi acquisti, esclusi attivi", () => {
  const history = {
    latte: { name: "Latte", added: [],
      purchases: [daysAgo(28), daysAgo(21), daysAgo(14), daysAgo(7)] },
    pane: { name: "Pane", added: [], purchases: [daysAgo(3), daysAgo(1)] },
    uova: { name: "Uova", added: [], purchases: [daysAgo(2)] },
  };
  const items = I.recurring(history, ["Formaggio", "Uova"], ["Pane"], now, 8);
  const names = items.map(i => i.name);
  assert.equal(names[0], "Latte"); // previsto oggi
  assert.ok(names.includes("Formaggio")); // ultimi acquisti senza storico
  assert.ok(names.includes("Uova")); // in ultimi acquisti
  assert.ok(!names.includes("Pane")); // già da comprare
  const formaggio = items.find(i => i.name === "Formaggio");
  assert.equal(formaggio.purchases, 0);
  assert.equal(formaggio.forecast.confidence, "insufficiente");
});

test("barcode: validazione e capability onesta", () => {
  assert.equal(I.normalizeBarcode("3017 6240 10701"), "3017624010701");
  assert.equal(I.normalizeBarcode("12345"), "");
  assert.equal(I.normalizeBarcode(""), "");
  const iosLike = I.barcodeCapability({
    isSecureContext: true, navigator: { mediaDevices: { getUserMedia() {} } },
  });
  assert.equal(iosLike.scan, false);
  assert.match(iosLike.reasons.join(" "), /BarcodeDetector/);
  const androidLike = I.barcodeCapability({
    isSecureContext: true, BarcodeDetector: class {},
    navigator: { mediaDevices: { getUserMedia() {} } },
  });
  assert.equal(androidLike.scan, true);
  const http = I.barcodeCapability({
    isSecureContext: false, BarcodeDetector: class {},
    navigator: { mediaDevices: { getUserMedia() {} } },
  });
  assert.equal(http.scan, false);
});
