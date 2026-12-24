// Test JS fuori da HA: editor (schemi/copia-incolla/undo).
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
eval(readFileSync(path.join(frontend, "habix-editors.js"), "utf8"));
const E = globalThis.HabixCardEditors;


test("editor per tutti i 15 tipi di card", () => {
  assert.equal(Object.keys(E.editors).length, 30); // 15 Habix + 15 alias legacy
  for (const [tag, [schemaKey, cardType]] of Object.entries(E.editors)) {
    assert.ok(E.schemas[schemaKey], `${tag}: schema ${schemaKey} mancante`);
    assert.ok(cardType.startsWith("custom:habix-") || cardType.startsWith("custom:jarvis-"), tag);
    assert.ok(E.schemas[schemaKey].fields.length >= 1, tag);
  }
});

test("cleanConfig preserva chiavi complesse e rimuove vuoti/default", () => {
  const cleaned = E.cleanConfig("room", {
    type: "custom:habix-room-card", name: "Cucina", color: "",
    sub_entities: [{ entity_id: "light.x" }],
    tap_action: { action: "navigate", navigation_path: "/x" },
  });
  assert.deepEqual(cleaned.sub_entities, [{ entity_id: "light.x" }]);
  assert.deepEqual(cleaned.tap_action.action, "navigate");
  assert.equal("color" in cleaned, false);
});

test("copia/incolla: roundtrip e rifiuto type diverso", () => {
  const config = { type: "custom:habix-tabs-card", id: "t",
    tabs: [{ label: "A", card: { type: "markdown", content: "x" } }] };
  const text = E.serializeConfig(config);
  const ok = E.parsePastedConfig(text, "custom:habix-tabs-card");
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.config, config);
  const wrong = E.parsePastedConfig(text, "custom:habix-room-card");
  assert.equal(wrong.ok, false);
  assert.match(wrong.error, /altra card/);
  assert.equal(E.parsePastedConfig("non json", "custom:x").ok, false);
  assert.equal(E.parsePastedConfig("[1,2]", "custom:x").ok, false);
  // Senza type dichiarato: accettato (config parziale incollata a mano).
  assert.equal(E.parsePastedConfig('{"name":"Cucina"}',
    "custom:habix-room-card").ok, true);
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


test("incolla alias legacy jarvis normalizzato a habix", () => {
  const legacy = E.serializeConfig({ type: "custom:jarvis-tabs-card", id: "t" });
  const ok = E.parsePastedConfig(legacy, "custom:habix-tabs-card");
  assert.equal(ok.ok, true);
  assert.equal(ok.config.type, "custom:habix-tabs-card");
});

test("accent_style editor: Automatico/Neutra/Colorata/Originale/Classico", () => {
  for (const key of ["alarm", "welcome", "room", "person", "title"]) {
    const field = E.schemas[key].fields.find(f => f.name === "accent_style");
    assert.ok(field, key);
    assert.equal(field.default, "auto", key);
    assert.deepEqual(field.selector.select.options.map(o => o.value),
      ["auto", "neutra", "colorata", "originale", "classic"], key);
    assert.deepEqual(field.selector.select.options.map(o => o.label),
      ["Automatico (tema)", "Neutra", "Colorata", "Originale", "Classico"], key);
  }
  // Automatico = assente in configurazione; gli override restano.
  assert.equal("accent_style" in E.cleanConfig("room",
    { name: "Cucina", accent_style: "auto" }), false);
  for (const value of ["neutra", "colorata", "originale", "classic"])
    assert.equal(E.cleanConfig("room",
      { name: "Cucina", accent_style: value }).accent_style, value);
  // Retrocompatibilità: vecchio "habix" mostrato/salvato come colorata.
  assert.equal(E.editorData("room",
    { name: "Cucina", accent_style: "habix" }).accent_style, "colorata");
  assert.equal(E.cleanConfig("room",
    { name: "Cucina", accent_style: "habix" }).accent_style, "colorata");
  assert.equal(E.editorData("room", { name: "Cucina" }).accent_style, "auto");
});
